# Reste à faire

## Prochain pas
- Lot 0 terminé (voir JOURNAL). Retirer `lot0/` et `docs/lot0/` avant ou pendant le lot 1, et désactiver Pages s'il n'est plus utile, ou le garder pour la PWA.
- Lot 1 : parseur Amazon fait pour « Commandé » (3 formes de date, plusieurs articles) et « Expédié » (3 mails réels + 1). « Mise à jour de la date » fait (1 mail réel, date repoussée). « Livraison : » (livré) fait (1 mail réel). Reste à recevoir d'Antoni, un par un : Livraison prévue aujourd'hui, Article annulé, Commande annulée, prêt à retirer, Rappel : Retirez…, retrait impossible, Tentative de livraison.
- **À décider (modèle de données, lot 1)** : une commande Amazon peut être expédiée en plusieurs colis (« Expédié » partiel vu le 15/12/2026) alors que les mails n'ont pas d'identifiant de colis. Confirmé par la livraison du 15/12/2026 (souris + chargeur, distincte de l'expédition de l'ordinateur, même commande). Une ligne de la Sheet par commande, par colis (clé : commande + articles expédiés), ou par article ? À trancher avec Antoni avant d'écrire la Sheet.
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

## Hors v1
Regroupement par relais, bouton partager, suivi des retours et remboursements Amazon, événement Google Agenda, « Coller un mail » dans la PWA pour un cas non reconnu.
