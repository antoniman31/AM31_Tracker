# Reste à faire

## Prochain pas
- Lot 0 : Antoni exécute les trois essais (`lot0/PROTOCOLE.md`) et renvoie les chiffres. Rien d'autre avant.
- Vérifier dans la doc officielle : quotas Apps Script (compte gmail.com), runtime V8, GmailApp, ContentService, API La Poste Suivi v2, webhooks Discord, clasp (dernière version).

## Lots
1. Parseur Amazon + Sheet + Discord minimal + compteur « mails non reconnus » (alerte Discord au-delà d'un seuil). Texte brut des mails non reconnus gardé dans un onglet dédié de la Sheet (décision du 15/12/2026), pour rejouer un parseur corrigé ; jamais copié tel quel dans les fixtures publiques. Un parseur qui ne reconnaît pas un mail lève une erreur au lieu de deviner ; les non reconnus sont rejoués à chaque nouvelle version du parseur. Statuts en suite linéaire (commandé, en préparation, expédié, en transit, en cours de livraison, livré) : un mail arrivé en désordre est historisé sans faire reculer l'état ; annulation et colis bloqué sont des états à part.
2. Import des 60 jours (la corbeille se vide à 30 jours : mails plus anciens manquants, attendu).
3. Parseurs transporteurs et marchands (Chronopost, Pickup, Mondial Relay, Paack, FedEx, Fnac, AliExpress, eBay, générique), dans l'ordre des volumes réels vus à l'import. Table de transporteurs en données (motif du n° de suivi, correspondance des statuts vers le vocabulaire commun) lue par la détection générique ; les parseurs spécifiques restent en code. Date limite de retrait « officielle » (mail) ou « estimée » (affichée différemment dans la PWA).
4. API La Poste Suivi v2 + fréquence adaptative (6 h / 3 h / 1 h / 20 min / jamais).
5. Alertes (commande bloquée à 5 j, colis bloqué à 7 j, rappel veille de date limite), résumé de 8 h, fusion Amazon. Alerte Discord « urgent » sur tentative de livraison échouée (colis envoyé en relais). Le résumé de 8 h inclut les colis en retard, pas seulement ceux du jour.
6. PWA (sections, cartes, ajout manuel, réglages, hors ligne).

## Questions ouvertes
- Jeton dans l'URL (Apps Script n'expose pas les en-têtes) : à confirmer au lot 0.
- CORS / redirection de la web app depuis GitHub Pages : lot 0 (a).
- AliExpress : lequel des deux numéros est le bon : après test.
- eBay : aucun mail réel disponible.

## Hors v1
Regroupement par relais, bouton partager, suivi des retours et remboursements Amazon, événement Google Agenda, « Coller un mail » dans la PWA pour un cas non reconnu.
