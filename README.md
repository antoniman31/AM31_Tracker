# AM31_Tracker

Suivi de colis maison pour remplacer l'appli Deliveries. Gmail (Apps Script) → Google Sheet → Discord + PWA. Aucune connexion au compte Amazon.

## État actuel (15/12/2026)

Phase de démarrage : squelette du dépôt et essais du lot 0 (`lot0/`, `docs/lot0/`). Aucun code de production, aucun test de parseur. Rien n'a encore tourné sur Apps Script ni sur le S26.

Plan et ordre des lots : voir « Règles propres à ce dépôt » dans `CLAUDE.md`. Suite : `RESTE-A-FAIRE.md`. Histoire : `JOURNAL.md`.

## Site (ajout manuel)

`docs/` : saisie manuelle des colis (liste en compte à rebours avec barre d'avancement, ajouter, scanner un code-barres si le navigateur le permet, transporteur proposé d'après le numéro, changer le statut, modifier, supprimer, archive des livrés, lien de suivi, export et import). Colis enregistrés sur l'appareil seulement, aucune mise à jour automatique. Installable (PWA) et utilisable hors ligne. Après un commit du site, lancer `outils/version.sh` puis commiter `docs/version.js`.

## Contrôles

`node --test` (sans dépendance) et `node e2e/ui.js` (Playwright : contraste, zones tactiles, logo, hors ligne, zoom). La CI (`.github/workflows/ci.yml`) lance les premiers à chaque PR, le second sauf si la PR ne touche que des `.md`.
