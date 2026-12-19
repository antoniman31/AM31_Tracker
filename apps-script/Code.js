// Point d'entrée du lot 1 : passage() lit les nouveaux mails Amazon, met la Sheet à jour et notifie
// Discord. Secrets : propriétés du script (Paramètres du projet > Propriétés du script), jamais dans
// le dépôt. DISCORD_WEBHOOK obligatoire ; FENETRE_JOURS (défaut 3) facultatif.
var BUDGET_PASSAGE_MS_ = 4 * 60 * 1000; // quota Apps Script : 6 min par exécution (doc officielle)
var MAX_MAILS_PAR_PASSAGE_ = 30;
var LIMITE_MESSAGE_DISCORD_ = 1900; // Discord refuse plus de 2000 caractères (doc officielle)

function prop_(nom, defaut) {
  var v = PropertiesService.getScriptProperties().getProperty(nom);
  return v === null || v === undefined ? defaut : v;
}

function jsonProp_(nom, defaut) {
  try { return JSON.parse(prop_(nom, '')) || defaut; } catch (e) { return defaut; }
}

// Envoie les lignes au webhook ; retourne celles qui n'ont pas pu partir (gardées pour le prochain passage).
function envoyerDiscord_(lignes) {
  if (!lignes.length) return [];
  var url = prop_('DISCORD_WEBHOOK', null);
  if (!url) { Logger.log('DISCORD_WEBHOOK absent des propriétés du script : notifications gardées en attente.'); return lignes; }
  var paquets = grouperMessages(lignes, LIMITE_MESSAGE_DISCORD_), envoyes = 0;
  for (var i = 0; i < paquets.length; i++) {
    var ok = false;
    for (var essai = 0; essai < 2 && !ok; essai++) {
      var rep = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({ content: paquets[i], allowed_mentions: { parse: [] } }) });
      var code = rep.getResponseCode();
      if (code === 204 || code === 200) { ok = true; break; }
      if (code === 429) { // limite de débit : on attend retry_after (secondes, plafonné) puis un seul nouvel essai
        var attente = 1;
        try { attente = Math.min(Number(JSON.parse(rep.getContentText()).retry_after) || 1, 5); } catch (e) { /* corps non JSON */ }
        Utilities.sleep(Math.ceil(attente * 1000));
      } else { Logger.log('Discord a répondu ' + code + ' : ' + rep.getContentText().slice(0, 200)); break; }
    }
    if (!ok) return paquets.slice(i).join('\n').split('\n'); // reste à envoyer
    envoyes++;
  }
  return [];
}

function passage() {
  var verrou = LockService.getScriptLock();
  if (!verrou.tryLock(10000)) { Logger.log('Un autre passage est en cours : celui-ci est abandonné.'); return; }
  var debut = Date.now();
  var file = jsonProp_('FILE_DISCORD', []); // notifications non parties au passage précédent
  try {
    var ss = classeur_();
    var traites = idsTraites_(ss);
    var mails = lireNouveauxMails_(traites, Number(prop_('FENETRE_JOURS', '3')), MAX_MAILS_PAR_PASSAGE_);
    // Passage sans nouveauté : aucune écriture, il doit rester très court.
    if (!mails.length && !file.length) { Logger.log('Passage : rien de nouveau (' + (Date.now() - debut) + ' ms).'); return; }
    var premierPassage = Object.keys(traites).length === 0; // Sheet vide : on importe l'historique sans le notifier
    var etat = chargerEtat_(ss);
    var jourCourant = jourParis(debut);
    var messages = [], evenements = [], traitesNouveaux = [], nonReconnus = [], erreurs = [];

    mails.forEach(function (m) {
      if (Date.now() - debut > BUDGET_PASSAGE_MS_) return; // le reste sera repris au prochain passage
      var jour = jourParis(m.ms), resultat = 'ok', type = '';
      try {
        var parse = parseAmazon({ from: m.from, subject: m.subject, jourReception: jour, body: m.body });
        type = parse.type;
        if (parse.type === 'ignore') {
          resultat = 'ignore';
        } else if (parse.type === 'non_reconnu') {
          resultat = 'non_reconnu';
          // Texte brut gardé seulement pour les non reconnus, pour rejouer le parseur après correction.
          nonReconnus.push([jour, adresseDe_(m.from), m.subject, parse.raison || '', m.body.slice(0, 5000)]);
        } else {
          var cle = cleCommande('Amazon', parse.numeroCommande);
          var existant = etat.commandes[cle];
          var plan = planifierMail(parse, existant ? existant.commande : null, { jourReception: jour, idMessage: m.id });
          etat.commandes[cle] = { commande: plan.commande, ligne: existant ? existant.ligne : null, modifiee: true };
          evenements.push([jour, cle, m.id, plan.evenement.type, plan.evenement.statut || '', plan.evenement.nbArticles]);
          if (plan.notification) messages.push(formaterNotification(plan.notification, jourCourant));
        }
      } catch (e) {
        resultat = 'erreur : ' + e.message;
        erreurs.push('Erreur sur un mail (' + m.subject.slice(0, 60) + ') : ' + e.message);
      }
      traitesNouveaux.push([m.id, jour, type, resultat]);
    });

    // Premier passage : un seul message de bilan au lieu d'une ligne par mail de l'historique.
    if (premierPassage) {
      var nbCommandes = Object.keys(etat.commandes).filter(function (k) { return etat.commandes[k].modifiee; }).length;
      messages = [formaterPremierPassage(traitesNouveaux.length, nbCommandes)];
    }

    // Écritures d'abord, notifications ensuite : un échec Discord ne doit pas faire rejouer les mails.
    sauverEtat_(ss, etat, jourCourant);
    ajouterLignes_(ss, 'evenements', evenements);
    ajouterLignes_(ss, 'nonReconnus', nonReconnus);
    ajouterLignes_(ss, 'traites', traitesNouveaux);
    SpreadsheetApp.flush();

    var maintenant = Date.now();
    var recents = jsonProp_('NON_RECONNUS_24H', []).concat(nonReconnus.map(function (l) { return { expediteur: l[1], ms: maintenant }; }))
      .filter(function (n) { return n.ms > maintenant - 24 * 3600 * 1000; });
    var alerte = expediteursAAlerter(recents, maintenant, jsonProp_('ALERTES', {}));
    var props = PropertiesService.getScriptProperties();
    props.setProperty('NON_RECONNUS_24H', JSON.stringify(recents));
    props.setProperty('ALERTES', JSON.stringify(alerte.alertes));

    var aEnvoyer = file.concat(messages, erreurs, alerte.aAlerter.map(formaterAlerteNonReconnus));
    props.setProperty('FILE_DISCORD', JSON.stringify(envoyerDiscord_(aEnvoyer).slice(-100)));
    Logger.log('Passage : ' + mails.length + ' mail(s), ' + messages.length + ' notification(s), ' + (Date.now() - debut) + ' ms.');
  } catch (e) {
    Logger.log('Échec du passage : ' + e.message);
    try { envoyerDiscord_(['Échec du passage Apps Script : ' + e.message]); } catch (e2) { /* Discord aussi en panne : le journal reste */ }
    throw e;
  } finally {
    verrou.releaseLock();
  }
}

// À lancer une fois à la main : remplace d'éventuels anciens déclencheurs par un passage toutes les 10 min.
function installerDeclencheur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'passage') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('passage').timeBased().everyMinutes(10).create();
  Logger.log('Déclencheur installé : passage() toutes les 10 minutes.');
}

// Dit si la configuration est complète, sans jamais afficher de valeur secrète.
function verifierConfiguration() {
  Logger.log('DISCORD_WEBHOOK : ' + (prop_('DISCORD_WEBHOOK', null) ? 'présent' : 'ABSENT (Paramètres du projet > Propriétés du script)'));
  Logger.log('SHEET_ID : ' + (prop_('SHEET_ID', null) ? 'présent' : 'absent (sera créée au premier passage)'));
}
