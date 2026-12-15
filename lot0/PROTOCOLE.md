# Lot 0 — protocole des essais

Essais jetables. Aucun contenu de mail ne doit être collé dans le chat : seulement les chiffres demandés.
Fuseau : le manifeste `appsscript.json` fixe `Europe/Paris`.

## Préparation (une fois)
1. script.google.com > Nouveau projet « AM31 lot0 ».
2. Paramètres du projet > cocher « Afficher le fichier manifeste appsscript.json » ; remplacer son contenu par `lot0/appsscript.json`.
3. Créer trois fichiers de script et coller `a_webapp.js`, `b_corbeille.js`, `c_temps.js`. Enregistrer.

## (a) Web app en GET depuis GitHub Pages
1. Lancer `creerJeton` (autorisations demandées au premier lancement). Lire le jeton dans Paramètres > Propriétés du script ; ne pas le coller dans le chat.
2. Déployer > Nouveau déploiement > Application Web > Exécuter en tant que : moi ; Accès : tout le monde. Copier l'URL `…/exec`.
3. Activer GitHub Pages (Settings > Pages > branche de travail ou `main`, dossier `/docs`), ouvrir `…/lot0/` sur le S26 et sur le PC.
4. Presser les trois boutons. Remplir :

| Essai | Statut | Redirigé | Corps | Erreur CORS ? |
|---|---|---|---|---|
| GET avec jeton | | | | |
| GET sans jeton | | | | |
| POST text/plain avec jeton | | | | |

### (a bis) Jeton dans le corps d'un POST
1. Dans l'éditeur Apps Script, remplace le code de `a_webapp.js` par la nouvelle version du dépôt (le `doPost` change). Déployer > Gérer les déploiements > crayon > Version : « Nouvelle version » > Déployer. L'URL `/exec` reste la même.
2. Sur la page, presser les deux nouveaux boutons et remplir :

| Essai | Statut | Corps | Erreur CORS ? |
|---|---|---|---|
| POST jeton dans le corps (URL sans jeton) | | | |
| POST corps sans jeton | | | |

Attendu : le premier répond `ok: true` avec `source: corps` ; le second répond `ok: false`. Si le premier est refusé, `doPost` ne lit pas le corps comme prévu : note-le tel quel.

Mesurer aussi la durée (S26 et PC) et si une déconnexion Google change quelque chose.

## (b) La corbeille
Lancer `essaiCorbeille`, copier les cinq lignes du journal d'exécution (compteurs seulement). Attendu à vérifier : la ligne `in:trash` compte-t-elle des fils, et `in:anywhere` ≥ la recherche sans corbeille ?

## (c) Temps d'un passage
Lancer `essaiTemps` puis `essaiPassageVide` (3 fois chacun). Noter dans le journal : fils, messages lus, ms de recherche, ms de lecture, ms par message, « lecture complète » vrai/faux. Noter aussi dans Exécutions la durée totale affichée par Google.
Le passage vide doit rester sous 5 s ; si `essaiTemps` dépasse 60 s, le découpage en reprises du §5.1 devient obligatoire.

## À me renvoyer
Les trois tableaux/lignes, sans contenu de mail ni jeton ni URL de déploiement. Je les restitue tels quels et on décide.

## À vérifier dans la doc officielle (je m'en charge avant le lot 1)
Quotas Apps Script compte gmail.com, `access` du manifeste de web app (`ANYONE_ANONYMOUS` supposé), runtime V8, GmailApp, ContentService.
