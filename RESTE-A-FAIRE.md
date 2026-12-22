# Reste à faire

## Site (demandé le 22/12/2026)
- Antoni : essayer sur le S26 (ajout, statut, suppression, export/import, liens « Suivre » par transporteur, non vérifiés).
- Antoni : sur le S26, scanner une vraie étiquette (câblage testé avec un lecteur simulé seulement) et vérifier le transporteur proposé.
- Antoni : sur le S26, installer l'appli depuis Chrome, puis la rouvrir en mode avion.
- Mise à jour automatique du suivi (demandée par Antoni) : impossible depuis le téléphone seul (clé La Poste secrète, statuts Amazon par mail). Passe par le script Google (lots 1 et 4), puis synchro du site avec la Sheet.

## Site : repris de Deliveries, pas fait (22/12/2026)
- Antoni : copier un vrai mail Amazon depuis Gmail sur le S26 et le coller ; dire ce qui est mal lu. Non vérifié : ce que Gmail laisse copier ou partager. Limite : une commande en plusieurs colis suit le mail le plus avancé.
- À vérifier sur le S26 : glissement des cartes (sans gêner le défilement ni le retour Android), alarme du rappel de retrait dans l'agenda, raccourci par appui long sur l'icône (réinstaller l'appli).
- À vérifier sur le S26 : les quatre affichages avec de vrais noms longs, la fiche à onglets.
- À vérifier sur le S26 : les colis saisis avant sont toujours là, et l'import des 824 colis passe.
- Thème, affichage et date d'export restent dans localStorage, partagé avec game-library : si la réserve est saturée, ils peuvent ne pas être mémorisés.
- Demande le script Google : suivi automatique et historique des transporteurs, notifications, synchro PC / téléphone, import des commandes.
- Impossible en PWA : widget d'écran d'accueil, montre. Carte écartée (positions et fonds de carte d'un tiers).
- À vérifier sur le S26 : « Partager vers AM31 » (réinstaller l'appli), appui long, fichier agenda, partage, photo, coller depuis le presse-papiers.

## Reprise : par où recommencer (mis à jour le 22/12/2026)
État : PR #1 (brouillon, non fusionnée) contient le lot 0, le parseur Amazon, le code Apps Script du lot 1 et tout le site (`docs/`), publié depuis la branche de la PR. Rien n'a encore tourné chez Google. La PR #2 (règles communes) crée aussi `CLAUDE.md`, `JOURNAL.md` et `RESTE-A-FAIRE.md` : conflit à résoudre sur la seconde fusionnée.
0. **Antoni** : exporter les colis, vérifier le site sur le S26, puis donner le « go » de fusion de la PR #1 ; ensuite repointer Pages sur `main`, dossier `/docs`.
1. **Antoni** : premier passage réel. Créer le projet Apps Script, coller les fichiers de `apps-script/` (ordre indifférent, dont `parsers/amazon.js`) et le manifeste `apps-script/appsscript.json` ; ajouter `DISCORD_WEBHOOK` dans Paramètres du projet > Propriétés du script (jamais dans le chat) ; lancer `verifierConfiguration`, puis `passage` (autoriser Gmail, Sheets, requêtes externes), puis `installerDeclencheur`. Attendu : une Sheet à 5 onglets (URL dans le journal) et un seul message Discord de bilan (« Premier passage : N mail(s) lu(s)… »), l'historique n'étant pas notifié ligne par ligne ; les changements suivants sont notifiés normalement (fenêtre de lecture : 3 jours). Coller ici le journal d'exécution ou l'erreur éventuelle.
2. **Claude** : corriger d'après ce premier passage réel (c'est la première fois que le câblage tourne chez Google), puis afficher la liste « à vérifier sur le S26 ou le PC » du lot 1.
3. **Antoni, quand l'un de ces mails arrive** : annulation, tentative de livraison, mise à jour de date, livraison du jour. Relancer `extraireMailsAmazon` (`lot0/d_extraction.js`) et coller le journal : ces 4 types ne sont pas revérifiés sur le vrai `getPlainBody()`.
4. **Claude, lot 2** : import des 60 jours, découpé en plusieurs passages (budget de 4 min), fenêtre `FENETRE_JOURS` à élargir.
5. Après la fusion : retirer `lot0/` et `docs/lot0/` dans une PR séparée, en gardant `d_extraction.js` déplacé dans un dossier d'outils.
6. **Claude, lot 3** : fixtures anonymisées des transporteurs d'après le journal du 16/12/2026 (Chronopost ×4 types, FedEx ×4, Pickup/Chronopost, Pickup/Colissimo-Amazon, Mondial Relay), puis Paack, Fnac, AliExpress, eBay ; parseurs de retrait en relais ; table de transporteurs en données.
7. **À vérifier dans la doc officielle** : nombre maximal de fils de `GmailApp.search` (non documenté, 50 par passage en attendant) ; La Poste Suivi v2 (URL de base, points d'accès, `X-Okapi-Key`, nombre de numéros par appel, format de réponse : inaccessibles sans connexion) ; version actuelle de `clasp` si on l'adopte.
8. **En début de session** : `git fetch origin` puis relire le bloc « Règles communes » de `CLAUDE.md` sur `origin/main` ; sauvegarder (exporter la Sheet) avant toute opération destructive.

## Contexte détaillé du lot 1
- Lot 0 terminé (voir JOURNAL). Retirer `lot0/` et `docs/lot0/` avant ou pendant le lot 1, et désactiver Pages s'il n'est plus utile, ou le garder pour la PWA.
- Lot 1 : parseur Amazon fait pour 7 types (Commandé, Expédié, Mise à jour de la date, Livraison, Annulation, Tentative de livraison, Livraison prévue pour aujourd'hui), d'après 10 mails réels (6 collés par Antoni, 4 lus dans sa boîte via le connecteur Gmail). **Fait le 16/12/2026** : vrai texte de `getPlainBody()` relevé, fixtures Amazon refaites au format réel (`test/fixtures/amazon/reel/`), type `en_livraison` ajouté. **Reste** : annulation, tentative, mise à jour de date et livraison du jour non revérifiées sur le vrai `getPlainBody()` (aucun mail récent) ; renvoyer le script d'extraction quand un de ces mails arrive. Retrait en point relais : voir « Retrait en point relais » (lot 3).
- **Décidé le 15/12/2026 (modèle de données, lot 1)** : une ligne de la Sheet par commande Amazon, avec le statut de chaque article (une commande peut avoir plusieurs colis, vu sur le « Expédié » partiel et la livraison de 2 articles ; les mails n'ont pas d'identifiant de colis). Conséquences : rattachement par n° de commande puis titre d'article (titres complets identiques entre mails, vérifié sur les exemples) ; `appliquer` joue article par article ; statut de la commande = le moins avancé des articles non annulés ; un message Discord par mail qui change quelque chose, avec les articles concernés ; limite : deux articles de même titre dans une commande ne se distinguent pas.
- Spam : résolu le 15/12/2026, l'aide Gmail (support.google.com/mail/answer/7190) dit que `in:anywhere` inclut Spam et Corbeille. Le 0 fil de l'essai (b) venait de `in:trash in:spam`, un ET.
- API La Poste Suivi v2 : page produit lue avec un navigateur headless (15/12/2026) : version 2, API publique, couvre courrier suivi, Colissimo et Chronopost, statut harmonisé, dernier statut + historique par numéro, offre Freemium gratuite, 10 appels/seconde. **Non lu** (onglets Documentation et Swagger inaccessibles sans connexion) : URL de base, endpoints, usage de `X-Okapi-Key`, nombre de n° par appel, format exact de la réponse, conditions d'inscription. À demander à Antoni avant le lot 4 ; ne rien supposer.
- Tester un corps POST plus gros (liste de colis, ajout multi-champs), sur PC et avec une session Google déconnectée.
- Doc officielle, lue le 15/12/2026 : quotas gmail.com confirmés (déclencheurs 90 min/jour, exécution 6 min, URL Fetch 20 000/jour, lecture/écriture d'e-mails 20 000/jour) ; `webapp.access` accepte `ANYONE_ANONYMOUS` ; V8 sans `fetch`, `URL`, `crypto`, modules ES, champs privés `#x` ni champs statiques de classe. clasp : Node ≥ 22 (pas 20), dernière version et avis de traversée de chemin non trouvés, client OAuth par défaut désactivé le 01/03/2027 (projet Google Cloud perso nécessaire, autorisation « Testing » qui expire en 7 jours : argument pour le copier-coller). **À revérifier** : détails de l'API La Poste Suivi v2 (voir ci-dessus), limites de débit Discord, syntaxe complète de `GmailApp.search`.

## Lots
1. Parseur Amazon + Sheet + Discord minimal + compteur « mails non reconnus » (alerte Discord au-delà d'un seuil). Texte brut des mails non reconnus gardé dans un onglet dédié de la Sheet (décision du 15/12/2026), pour rejouer un parseur corrigé ; jamais copié tel quel dans les fixtures publiques. Un parseur qui ne reconnaît pas un mail lève une erreur au lieu de deviner ; les non reconnus sont rejoués à chaque nouvelle version du parseur. Statuts en suite linéaire (commandé, en préparation, expédié, en transit, en cours de livraison, livré) : un mail arrivé en désordre est historisé sans faire reculer l'état ; annulation et colis bloqué sont des états à part.
2. Import des 60 jours (la corbeille se vide à 30 jours : mails plus anciens manquants, attendu).
3. Parseurs transporteurs et marchands (Chronopost, Pickup, Mondial Relay, Paack, FedEx, Fnac, AliExpress, eBay, générique), dans l'ordre des volumes réels vus à l'import. Table de transporteurs en données (motif du n° de suivi, correspondance des statuts vers le vocabulaire commun) lue par la détection générique ; les parseurs spécifiques restent en code. Date limite de retrait « officielle » (mail) ou « estimée » (affichée différemment dans la PWA).
4. API La Poste Suivi v2 + fréquence adaptative (6 h / 3 h / 1 h / 20 min / jamais).
5. Alertes (commande bloquée à 5 j, colis bloqué à 7 j, rappel veille de date limite), résumé de 8 h, fusion Amazon. Alerte Discord « urgent » sur tentative de livraison échouée (colis envoyé en relais). Le résumé de 8 h inclut les colis en retard, pas seulement ceux du jour.
6. PWA (sections, cartes, ajout manuel, réglages, hors ligne). Réglages › À propos : logo AM.31 teinté à l'accent, en bouton ≥ 48 px, double clic qui alterne entre la couleur de l'appli et le bleu d'origine, sans requête réseau ni lien, avant « Fait par AntoniMan31/Claude Code » + version. Le refus par jeton arrive en HTTP 200 avec `ok: false` : lire `ok`. Prévoir un état de chargement (~1,1 à 1,3 s par appel mesuré).

## Questions ouvertes
- Jeton : décidé le 15/12/2026, dans le corps d'un POST `text/plain` (testé sur S26), jamais dans l'URL. Apps Script n'expose pas les en-têtes. Toutes les requêtes de la PWA, lecture comprise, passent donc en POST ; `doGet` reste sans données.
- CORS / redirection : résolu pour GET et POST `text/plain` sur S26 (lot 0 a). Non testé sur PC ni avec une session Google déconnectée.
- AliExpress : lequel des deux numéros est le bon : après test.
- eBay : aucun mail réel disponible.

## Retrait en point relais : remis dans le plan (lot 3), décidé le 16/12/2026
Le 15/12/2026, Antoni pensait n'en recevoir jamais ; le journal du dump `getPlainBody()` montre 4 mails de relais en 9 jours (Colissimo-Amazon via Pickup le 07/12, FedEx consigne le 08/12, Mondial Relay le 09/12, Chronopost via Pickup le 15/12). À faire au lot 3 : parseurs Pickup, Mondial Relay, FedEx consigne et Amazon « prêt à être retiré » / « Rappel : Retirez… » / « Le retrait n'est plus possible » ; carte « relais » (horaires, « ouvert maintenant », lien Google Maps) ; section PWA « À retirer » ; rappel la veille de la date limite ; « colis à retirer » dans le résumé de 8 h. Statuts `a_retirer` et `retrait_impossible` déjà dans `statuts.js` (testés). Le mail Pickup « Votre colis AMAZON est arrivé en relais » contient le n° Colissimo (`6Y…`) : utile pour la fusion Amazon du lot 5. À ignorer : le marketing Mondial Relay (`servicecommunication@e-mail.mondialrelay.fr`) et « Vérification de compte FedEx ». Aucune base publique de mails Amazon FR trouvée en ligne (recherche du 15/12/2026 : seulement des signalements d'arnaque, non fiables comme fixtures).

## Hors v1
Regroupement par relais, bouton partager, suivi des retours et remboursements Amazon, événement Google Agenda, « Coller un mail » dans la PWA pour un cas non reconnu.


## Photo de l'article sur la carte (décidé le 19/12/2026, lot 6)

Variante A de la maquette retenue, avec une miniature carrée de 64 px à gauche (première photo de la commande, « +N » s'il y a plusieurs articles). **Tranché le 19/12/2026** : image chargée directement depuis le serveur d'origine, par dérogation datée écrite dans `CLAUDE.md` (ce dépôt seulement, bloc commun inchangé, toute image de contenu affiché). Non vérifié : que le HTML des mails contienne l'URL de l'image (`getPlainBody()` ne donne que `[image: …]`) et que ces liens ne expirent pas. La maquette n'utilise que des vignettes factices, sans requête.
