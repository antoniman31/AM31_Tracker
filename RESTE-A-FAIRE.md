# Reste à faire

## Site (mis à jour le 23/12/2026, soir)
Les retouches de design du 23/12 sont fusionnées et publiées (détail dans `JOURNAL.md`).
- **Antoni**, avant tout : exporter les colis (Réglages › Sauvegarde › Exporter) ; ils ne sont que sur le téléphone.
- **Antoni**, sur le S26 : les quatre affichages (noms longs, pastilles « J- », dates), appui long sur une carte (seul accès au menu depuis la liste), fiche à deux onglets et colis livré, en-tête qui rétrécit, Réglages › À propos, colis présents, mode avion après installation, gestes, « Partager vers AM31_Tracker », scan d'une vraie étiquette, export et import, liens « Suivre » (non vérifiés), rappel de retrait dans l'agenda, appui long sur l'icône, photo, coller depuis le presse-papiers.
- **Antoni**, sur le PC : rail de navigation à gauche, clic droit sur une carte.
- Connu, non corrigé : « Mes commandes » coupé en « commande / s » sur la fiche à 360 px de large ; le test des zones sûres de la barre du bas est faible (il vise une règle CSS remplacée par une autre).
- **Antoni** : copier un vrai mail Amazon depuis Gmail et le coller dans le site ; dire ce qui est mal lu (une commande en plusieurs colis suit le mail le plus avancé).
- Thème, affichage et date d'export restent dans localStorage, partagé avec game-library : si la réserve est saturée, ils peuvent ne pas être mémorisés.
- Demande le script Google : suivi automatique, historique des transporteurs, notifications, synchro PC / téléphone, import des commandes.
- Impossible en PWA : widget d'écran d'accueil, montre. Carte écartée (positions et fonds de carte d'un tiers).

## API de suivi (décidé par Antoni le 23/12/2026)
- La Poste Suivi v2 (courrier suivi, Colissimo, Chronopost), plus un service multi-transporteurs gratuit en secours. Aucune ne suit Amazon.
- Antoni crée les comptes et les clés, guidé pas à pas ; clés dans les propriétés du script, jamais dans le chat.
- Après le premier passage du script (lot 4). Avant d'ajouter le service multi-transporteurs : vérifier son quota et ses transporteurs sur sa page officielle, puis écrire dans `CLAUDE.md` une dérogation datée à « rien qui piste » (il recevra les numéros de colis).
- Pistes relevées le 23/12/2026, à revérifier : FedEx Track API (100 000 appels par jour d'après sa page, prix non indiqué), Trace (200 recherches par mois d'après le vendeur), Ship24 (10 colis par mois d'après une recherche) ; offres DHL et UPS non vérifiées (pages officielles bloquées).

## Reprise : par où recommencer (mis à jour le 23/12/2026)
État : lot 0, parseur Amazon, code Apps Script du lot 1 et site (`docs/`) sont sur `main`. Rien n'a encore tourné chez Google : le premier passage (point 1) passe avant tout le reste.
0. Quand Antoni est devant le PC, il écrit « je suis au PC » : le guider une étape à la fois.
1. **Antoni** : premier passage réel. Créer le projet Apps Script, coller les fichiers de `apps-script/` (ordre indifférent, dont `parsers/amazon.js`) et le manifeste `apps-script/appsscript.json` ; ajouter `DISCORD_WEBHOOK` dans Paramètres du projet > Propriétés du script (jamais dans le chat) ; lancer `verifierConfiguration`, puis `passage` (autoriser Gmail, Sheets, requêtes externes), puis `installerDeclencheur`. Attendu : une Sheet à 5 onglets (URL dans le journal) et un seul message Discord de bilan (« Premier passage : N mail(s) lu(s)… »), l'historique n'étant pas notifié ligne par ligne ; les changements suivants sont notifiés normalement (fenêtre de lecture : 3 jours). Coller ici le journal d'exécution ou l'erreur éventuelle.
2. **Claude** : corriger d'après ce premier passage réel (c'est la première fois que le câblage tourne chez Google), puis afficher la liste « à vérifier sur le S26 ou le PC » du lot 1.
3. **Antoni, quand l'un de ces mails arrive** : annulation, tentative de livraison, mise à jour de date, livraison du jour. Relancer `extraireMailsAmazon` (`lot0/d_extraction.js`) et coller le journal : ces 4 types ne sont pas revérifiés sur le vrai `getPlainBody()`.
4. **Claude, lot 2** : import des 60 jours, découpé en plusieurs passages (budget de 4 min), fenêtre `FENETRE_JOURS` à élargir.
5. **Claude** : retirer `lot0/`, `docs/lot0/` et `docs/maquette/` (encore publiés avec le site) dans une PR séparée, en gardant `d_extraction.js` déplacé dans un dossier d'outils.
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

## Suivi 17TRACK dans la fiche (essai du 24/12/2026)

- Vérifier sur le S26 que le cadre s'affiche avec un vrai numéro. S'il reste vide ou bloqué, retirer le cadre et sa dérogation.
- Gratuité du cadre non annoncée par 17TRACK.

## Bouton « Suivre le colis » Amazon (24/12/2026)

- Suivi direct vérifié par Antoni sur le S26 (commande en un colis) ; il échoue en plusieurs colis, d'où la case à cocher, à vérifier sur le S26.
- Plus tard : suivi 17TRACK à ses couleurs (quota gratuit à relever sur api.17track.net).

## Vieilles commandes Amazon (24/12/2026)

- Vérifier sur le S26 qu'un colis livré depuis plus de 90 jours affiche « Détails » ; la limite réelle d'Amazon n'est pas connue.

## « Plusieurs colis » sur les cartes (24/12/2026)

- Vérifier sur le S26 la mention et la pastille dans les quatre affichages.

## Étapes cochables (24/12/2026)

- Vérifier sur le S26 : cocher une étape, choisir une date au calendrier, point relais puis « Retiré », revenir à une étape.
- « Suivre le colis » (commande en un colis) confirmé par Antoni sur le S26.


## Icône de l'appli (24/12/2026)

- Vérifier sur le S26 que la nouvelle icône apparaît (Android peut tarder à la remplacer).
