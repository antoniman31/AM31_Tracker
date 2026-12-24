# AM31_Tracker

Suivi de colis maison pour remplacer l'appli Deliveries. Gmail (Apps Script) → Google Sheet → Discord + PWA. Aucune connexion au compte Amazon.

## État actuel (15/12/2026)

Phase de démarrage : squelette du dépôt et essais du lot 0 (`lot0/`, `docs/lot0/`). Aucun code de production, aucun test de parseur. Rien n'a encore tourné sur Apps Script ni sur le S26.

Plan et ordre des lots : voir « Règles propres à ce dépôt » dans `CLAUDE.md`. Suite : `RESTE-A-FAIRE.md`. Histoire : `JOURNAL.md`.

## Site (ajout manuel)

`docs/` : PWA installable, hors ligne. Toucher l'icône change la catégorie (56 catégories, onglets « Fréquentes » et six thèmes) ou agrandit la photo ; les noms s'arrêtent à deux lignes. Statistiques (tout ou une année ; résumé, temps, transporteurs, catégories). Aucun suivi des achats (prix, retours, garanties). Ajout, modification (onglets Colis, Livraison, Note, Dates), menu et catégories s'ouvrent en panneau par le bas, avec une croix fixe en haut à droite. Aucune liste déroulante : chaque choix ouvre une fiche du bas. Les cartes de la liste et la fiche sont en carton avec un ruban aux couleurs du transporteur (gris et coche pour un colis livré) ; En cours et Livrés gardent chacun leur vue. Les feuilles du bas sont entièrement en carton, à la hauteur de leur contenu, onglets en bas (la fiche d'un colis aussi) ; croix ou toucher en dehors les ferme, avec confirmation si une saisie est modifiée. En-tête, barre du bas, cartes et fiches sont en carton ; les boutons sont crème, le choix actif brun cuir. Le thème clair ou sombre change le fond (une étiquette posée) et le carton, plus sombre en mode sombre. Réglages est un onglet de tuiles, chacune ouvrant sa fiche : apparence, liste, gestes, valeurs par défaut, archivage et effacement automatiques (coupés par défaut ; une archive n'est effacée que si le dernier export la contient), sauvegarde. Onglet Livrés du plus récent au plus ancien ; désarchiver un colis livré le remet en cours. Réglages : suppression de tous les colis en deux confirmations. La fiche d'un colis avec numéro (hors Amazon) affiche le suivi de 17TRACK dans un cadre isolé (à vérifier sur le S26 : depuis le conteneur de développement, 17TRACK répond par un contrôle anti-robot). Cartes au ruban du transporteur en quatre affichages (grandes, petites, liste, grille), fiche à onglets Suivi / Infos, vues En cours / Livrés, recherche, tri, catégories, détail avec historique des statuts, menu (appui long) : modifier, archiver, agenda (.ics), partager, supprimer avec annulation. Un mail Amazon collé ou partagé s'enregistre seul et met à jour la même commande (`docs/mail/` est la copie du parseur du script, un test impose qu'elle soit identique). Ajout aussi par texte collé, « Partager vers AM31 », scan de code-barres ou saisie. Note, n° de commande, photo réduite, date limite de retrait, lien de suivi personnel. Filtre par transporteur, sélection multiple, glissement (archiver, livré), statistiques, rappel de retrait dans l'agenda, rappel de sauvegarde après 30 jours, raccourci « Ajouter ». Colis enregistrés sur l'appareil seulement (IndexedDB), export et import dans Réglages ; aucune mise à jour automatique.

Le site est publié par la CI après une fusion dans `main` (Pages, source « GitHub Actions »), qui écrit `docs/version.js` au passage ; en local, lancer `sh outils/version.sh` avant les tests.

## Contrôles

`node --test` (sans dépendance) et `node e2e/ui.js` (Playwright : contraste, zones tactiles, logo, hors ligne, zoom). La CI (`.github/workflows/ci.yml`) lance les premiers à chaque PR, le second sauf si la PR ne touche que des `.md`.
