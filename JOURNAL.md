# Journal

### Cadrage et squelette — 15/12/2026

Dépôt créé selon la procédure « nouveau dépôt » : `CLAUDE.md` (bloc commun copié depuis `BLOC.md` de `regles-communes`, vérifié identique par `diff`), README, JOURNAL, RESTE-A-FAIRE.

Décisions d'Antoni : alerte « commande bloquée » à 5 jours ; copier-coller dans l'éditeur Apps Script pour le lot 0, puis clasp (≥ 3.2.0, Node ≥ 20, version à revérifier) dès le lot 1 ; fixtures fournies lot par lot, texte collé et anonymisé.

Plan révisé après discussion : import des 60 jours avancé juste après le lot 1 ; compteur de « mails non reconnus » avec alerte Discord dès le lot 1 ; PWA repoussée en dernier (v1 utilisable avec Sheet + Discord).

Lot 0 : scripts d'essai écrits, **pas encore exécutés**.

### Mails non reconnus — 15/12/2026

Recherche d'idées sur des projets open source (extraits de recherche seulement, dépôts non lus) : pas de remise en cause de l'architecture. Décision d'Antoni : garder le texte brut des mails non reconnus, et seulement ceux-là, dans la Sheet privée.

### Idées issues de projets open source — 15/12/2026

Lecture de cinq READMEs (code, licences et dates de dernier commit non vérifiés ; idées seulement). Retenu par Antoni : rejeu automatique des mails non reconnus, statuts linéaires, date limite officielle ou estimée, alerte urgente sur livraison ratée, table de transporteurs en données dès le lot 3. Écarté : compter seulement les colis du jour (piège observé ailleurs).

### Lot 0 (a) — web app en GET depuis GitHub Pages — 15/12/2026

Mesuré par Antoni sur Galaxy S26 Ultra (Chrome Beta), depuis `antoniman31.github.io`, une mesure par bouton.

| Essai | Statut | Redirigé | Hôte final | Corps | Durée |
|---|---|---|---|---|---|
| GET avec jeton | 200 | oui | script.googleusercontent.com | ok: true + heure en +01:00 | 1306 ms |
| GET sans jeton | 200 | oui | script.googleusercontent.com | ok: false, erreur: refus | 1062 ms |
| POST text/plain avec jeton (dans l'URL) | 200 | oui | script.googleusercontent.com | ok: true, longueur: 5 | 1103 ms |

Aucune erreur CORS. Le refus passe par le corps JSON, pas par un statut HTTP. Non testé : PC, session Google déconnectée, heure d'été, jeton dans le corps du POST. Décision d'Antoni : tester le jeton dans le corps d'un POST `text/plain` avant de le retenir.

### Lot 0 (a bis) — jeton dans le corps d'un POST — 15/12/2026

Mesuré par Antoni sur S26 (Chrome Beta), une mesure par bouton, après redéploiement d'une nouvelle version (un premier essai avait atteint l'ancien code : la réponse n'avait pas le champ `source`).

| Essai | Statut | Corps | Durée |
|---|---|---|---|
| POST jeton dans le corps (URL sans jeton) | 200 | ok: true, source: corps | 973 ms |
| POST corps sans jeton (URL sans jeton) | 200 | ok: false, erreur: refus | 1042 ms |

Aucune erreur CORS. Décision : le jeton voyage dans le corps d'un POST `text/plain`, jamais dans l'URL ; la PWA utilise POST pour toutes ses requêtes. Non testé : PC, session Google déconnectée, corps volumineux.

Piège noté : après une modification du code, la web app sert l'ancienne version tant qu'on n'a pas fait Déployer > Gérer les déploiements > Nouvelle version.

### Lot 0 (b) et (c) — corbeille et temps d'un passage — 15/12/2026

Mesuré par Antoni dans l'éditeur Apps Script, compte gmail.com, une exécution par essai (trois pour le passage vide).

**(b) Corbeille** (fils, plafond de 500 non atteint) :

| Recherche | Fils | Durée |
|---|---|---|
| `in:trash newer_than:30d`, tous expéditeurs | 448 | 394 ms |
| `in:trash`, expéditeurs connus | 35 | 104 ms |
| `in:anywhere`, expéditeurs connus, 30 jours | 40 | 96 ms |
| Sans corbeille, expéditeurs connus, 30 jours | 5 | 88 ms |
| `in:trash in:spam`, expéditeurs connus | 0 | 54 ms |

`GmailApp.search` voit la corbeille. Sans elle, 35 fils sur 40 seraient manqués (87,5 %, calcul sur ces mesures). Le spam n'est pas vérifié : la dernière requête est un ET, presque toujours vide.

**(c) Temps d'un passage** : 60 jours, 44 fils, 49 messages, 190 718 octets ; recherche 160 ms, lecture 8 224 ms (168 ms par message), lecture complète ; environ 9 s en tout. Passage vide (recherche sur 1 h) : 92, 98 et 271 ms, 0 fil, exécution sous 1 s. Ordre de grandeur de la recherche seule : 144 passages × 271 ms ≈ 39 s par jour, contre 5 400 s de quota (estimation, hors lecture de la Sheet et appels La Poste, à mesurer au lot 1).

Décision d'Antoni : copier-coller dans l'éditeur Apps Script pour le lot 1, plutôt que clasp (autorisation « Testing » expirant au bout de 7 jours, Node ≥ 22, nouvelle dépendance). À réévaluer quand les fichiers seront nombreux.

### Lot 1, début : statuts et contrôle des fixtures — 15/12/2026

Sans mails Amazon réels pour l'instant, démarrage par ce qui n'en dépend pas, tests d'abord.
- `apps-script/statuts.js` : suite linéaire (commandé, expédié, en livraison, tentative échouée, à retirer, retrait impossible, livré) ; annulé et livré sont finaux ; un statut inconnu lève une erreur. 12 tests, vus échouer (module absent) puis passer.
- `test/fixtures.test.js` : refuse toute fixture contenant une adresse mail hors domaines autorisés ou un numéro de téléphone. Vu échouer avec une fixture volontairement mauvaise (supprimée), puis passer. Limite : ne détecte ni nom, ni adresse postale, ni n° de commande réel.
- `node --test test/` ne marche pas avec Node 22 ; la commande correcte est `node --test`.

Pas encore fait : fixtures et parseur Amazon (en attente des mails anonymisés), Sheet, Discord, passage. Rien n'a tourné sur Apps Script ni sur le S26 pour le lot 1.

### Lot 1 : parseur Amazon, type « Commandé » — 15/12/2026

Premier mail réel d'Antoni (« Commandé : … », reçu le 30/11/2026), collé dans la conversation puis réécrit en fixture anonymisée (`test/fixtures/amazon/commande.txt`) : nom, ville, adresse mail, n° de commande et articles remplacés par des valeurs factices ; le caractère invisible U+202B devant le n° de commande est conservé exprès.

Pièges relevés dans ce mail : la frise Commandé / Expédié / En cours de livraison / Livré figure dans tous les mails (on ne s'en sert pas pour le statut) ; « Articles enregistrés et offres similaires » sont des suggestions, pas des articles commandés ; le titre d'article apparaît en version complète puis tronquée ; les prix ont un format irrégulier (`1898€` et `18.98€`), non parsés ; « Livraison prévue demain » est relatif au jour de réception, calculé en heure de Paris par l'appelant.

- `apps-script/parsers/amazon.js` : type « commande » (n° de commande, articles, livraison prévue) ; expéditeur vérifié au domaine exact `amazon.fr` et à la liste d'adresses ; objet inconnu ou n° absent : « non reconnu » ; jamais de statut deviné.
- `apps-script/dates.js` : `ajouterJours` sur des dates AAAA-MM-JJ, sans fuseau.
- 8 tests (dont 7 pour le parseur), vus échouer (module absent) puis passer ; 22 tests au total, tous verts sous Node 22.

Limites : un seul mail réel, un seul article. Les mails à plusieurs articles et les autres objets (expédié, livré, retrait, annulation…) ne sont pas testés. La conversion « jour de réception en heure de Paris » vit dans Gmail.js (pas encore écrit) : les changements d'heure restent à tester là. Rien n'a tourné sur Apps Script.

### Lot 1 : parseur Amazon, types « Commandé » (3 formes) et « Expédié » — 15/12/2026

Trois mails réels supplémentaires d'Antoni (un « Commandé » avec date absolue, un « Commandés » à 5 articles, un « Expédié »), collés dans la conversation puis réécrits en fixtures anonymisées (`commande_date_absolue.txt`, `commande_multi.txt`, `expedie.txt`) avec des numéros de commande factices, cohérents entre le « Commandés » et l'« Expédié » du même ordre.

Ce que ces mails ont appris :
- trois formes de date de livraison : « demain », « 5 novembre » (sans année), « le mercredi » ; une forme inconnue ne produit pas de date, le texte brut est gardé (`livraisonBrute`) ;
- **expédition partielle** : l'« Expédié » ne liste que 1 article sur les 5 de la commande ; une commande peut donc avoir plusieurs colis, et rien dans le texte ne distingue les colis (l'identifiant d'expédition est dans les liens, non vus) ;
- la liste d'articles commence à « Consulter ou modifier cette commande » (Commandé) ou « Suivez le colis » (Expédié), et le bloc de suggestions s'appelle « Articles enregistrés… » ou « Offres liées… » ;
- objets : guillemets « » (Commandé) ou droits `"` (Expédié) ; adresse d'expéditeur sans nom d'affichage dans l'Expédié ;
- le total d'un « Expédié » est celui du colis, pas de la commande.

- `apps-script/dates.js` : `prochainJourSemaine` et `jourMoisVersISO` en plus de `ajouterJours`, tous purs (sans fuseau).
- `apps-script/parsers/amazon.js` : « Commandé » et « Expédié » partagent la même analyse ; le statut vient de l'objet, jamais de la frise.
- 9 tests ajoutés, vus échouer (8 échecs) puis passer ; 31 tests au total, verts sous Node 22. Contrôle manuel : aucune donnée réelle n'est dans le dépôt.

Hypothèses non confirmées : « Arrive le mercredi » reçu un mercredi est lu comme le mercredi suivant (+7 j) ; « Arrive le mercredi » désigne bien une date unique. Limites : un seul mail réel par forme ; rien n'a tourné sur Apps Script.

### Lot 1 : parseur Amazon, « Mise à jour de la date de livraison estimée » — 15/12/2026

Mail réel d'Antoni (précommande, nouvelle date en février 2027), réécrit en fixture anonymisée (`maj_date.txt`, n° de commande factice).

Ce que ce mail a appris :
- expéditeur `no-reply@amazon.fr` (adresse déjà autorisée) ;
- date complète « Livré maintenant le jeudi 18 février 2027 » (jour de la semaine + année), après le préfixe « Livré maintenant » ; le jour de la semaine est vérifié contre la date, une incohérence donne `livraisonPrevue: null` et garde le texte brut ;
- ni « Vendu par » ni « État » dans les articles, **pas de ligne « Total »** : la liste d'articles aspirait le pied de page comme second article (défaut vu par les tests, corrigé) ;
- le n° de commande est aussi dans l'objet (repli si le corps ne l'a pas) ;
- ce mail ne change pas l'état : `statut: null`, l'appelant ne doit pas notifier un changement de statut (et ne pas passer `null` à `appliquer`, qui lèverait « statut inconnu »).

- `apps-script/dates.js` : `nomJourSemaine`, `jourMoisAnneeVersISO` ajoutés. `apps-script/parsers/amazon.js` : type `date_modifiee`.
- 5 tests ajoutés, vus échouer (5 échecs) ; après le premier code, 2 échecs restaient (le pied de page aspiré), corrigés ; 36 tests au total, verts sous Node 22. Contrôle manuel : aucune donnée réelle dans le dépôt.

Limites : un seul mail réel de ce type, une seule direction (date repoussée) ; une date avancée n'a pas été vue. Rien n'a tourné sur Apps Script.

### Lot 1 : parseur Amazon, mail « Livraison » — 15/12/2026

Mail réel d'Antoni (livraison de 2 articles d'une commande), réécrit en fixture anonymisée (`livre.txt`, n° de commande factice, titres repris des fixtures précédentes).

Ce que ce mail a appris :
- **l'objet est « Livraison : … »**, pas « Livré : » comme dans le cahier des charges ; les deux formes sont reconnues, la seconde reste non vue sur un mail réel ;
- expéditeur `order-update@amazon.fr` ;
- les articles sont des titres consécutifs, sans prix, sans « Vendu par » ni version tronquée ; il n'y a pas de ligne « Total » et la liste finit sur « Retourner ou remplacer… » : la règle des titres a changé (un titre est gardé sauf s'il est la version tronquée par « ... » du précédent) et la fin de liste reconnaît « info icon », « Retourner ou remplacer », « Comment s'est déroulée » ;
- « Livré aujourd'hui » donne `livreLe` = jour du mail en heure de Paris (champ utile à l'archivage après 3 jours) ;
- **colis multiples confirmé** : cette livraison (souris + chargeur) est une autre expédition que celle de l'« Expédié » (l'ordinateur) de la même commande : une commande Amazon a bien plusieurs colis, sans identifiant de colis dans le texte des mails.

- `apps-script/parsers/amazon.js` : type `livre`, champ `livreLe`.
- 6 tests ajoutés (dont 1 garde-fou : « Livraison prévue pour aujourd'hui » n'est pas une livraison, déjà vert avant le code) ; 5 échecs avant le code, 42 tests verts après, sous Node 22. Contrôle manuel : aucune donnée réelle dans le dépôt.

Limites : un seul mail réel de ce type ; une livraison avec photo ou en point relais n'a pas été vue ; rien n'a tourné sur Apps Script.

### Décisions de cadrage du lot 1 — 15/12/2026

- **Modèle de données** : une ligne par commande Amazon, statut par article (choix d'Antoni parmi : une ligne par commande, par colis, par article). Raison : plusieurs colis par commande observés, sans identifiant de colis dans les mails.
- **Retrait en point relais repoussé** : Antoni n'a pas de point de collecte près de chez lui et n'en utilise presque jamais ; les parseurs et fonctions de retrait attendent un vrai mail (l'alerte « non reconnu » le signalera). Le cahier des charges mentionne pourtant des mails Pickup, Mondial Relay et retrait Amazon « relevés en décembre 2026 » : la fréquence réelle n'a pas été précisée.
- Recherche d'une base publique de mails Amazon FR : rien de fiable trouvé (signalements d'arnaque et pages de suivi seulement, extraits lus sans les pages).
- Prochaine reprise : Antoni retrouve des mails « Tentative de livraison », « Livraison prévue pour aujourd'hui », « Article annulé », « Commande annulée » ; suite possible du lot 1 sans nouveau mail (formatage Discord, ou modèle de la Sheet), au choix d'Antoni.

### Lot 1 : parseur Amazon, annulations, tentative et livraison du jour (mails lus dans la boîte) — 15/12/2026

Antoni a autorisé la lecture de sa boîte via le connecteur Gmail. Quatre mails retrouvés et lus (seuls ceux-là), réécrits en fixtures anonymisées : `annule_article.txt` (2026), `commande_annulee.txt` (2024), `tentative.txt` (2023), `livraison_aujourdhui.txt` (2025).

Ce qu'ils ont appris :
- **annulation 2026** : objet « Article annulé avec succès : … », mais le corps annonce l'annulation de **toute la commande** ; texte converti depuis du HTML (puces `* `, prix en `EUR`, n° de commande sur la ligne suivante) ;
- **annulation 2024** : « Votre commande a été annulée », texte brut à lignes de `=====`, `Commande n°404-…` **sans espace**, titre suivi d'un lien ASIN entre parenthèses, « Vendu par … Raison de l'annulation » collés ;
- **tentative de livraison** (2023, La Poste) : le lien de suivi du texte contient `orderingShipmentId` et `packageId` : **l'identifiant du colis existe dans le texte brut** de certains mails (champ `expeditionId`, null sinon) ; il pourrait un jour distinguer les colis d'une commande, sans changer la décision « une ligne par commande, statut par article » ;
- **livraison prévue pour aujourd'hui** (jan. 2025) : apostrophe typographique `’` dans l'objet ; aucun mail de ce type en 2026 dans la boîte : le format actuel n'est pas connu ;
- expéditeur `modification-commande@amazon.fr` vu dans la boîte (mail « Article annulé », 2023, corps non lu) : ajouté à la liste autorisée ;
- aucune tentative de livraison ni livraison du jour en 2026 dans la boîte (les deux fixtures sont de 2023 et 2025) : formats peut-être périmés.

- `apps-script/parsers/amazon.js` : types `annule`, `tentative`, `livraison_aujourdhui` ; n° de commande sous trois formes ; liens, puces, prix en EUR, séparateurs de pied de page ignorés ; table `STATUT_PAR_TYPE_`.
- 7 tests ajoutés, vus échouer (7 échecs) ; l'ancien garde-fou « Livraison prévue pour aujourd'hui n'est pas reconnu » est remplacé par « n'est jamais pris pour une livraison effectuée » (le type est maintenant connu) ; 49 tests verts sous Node 22. Contrôle manuel : aucune donnée réelle dans le dépôt.

**Risque ouvert, important** : les fixtures viennent soit d'un copier-coller de l'écran (mails de 2026 collés par Antoni), soit du texte converti par le connecteur Gmail. `GmailApp.getPlainBody()` dans Apps Script peut produire un texte différent pour les mails HTML. Rien n'a été testé avec la vraie sortie d'Apps Script : à faire en lançant un petit script qui journalise `getPlainBody()` d'un vrai mail (avec les données personnelles remplacées) et en le comparant aux fixtures.

### Texte réel de getPlainBody() et mails Amazon refaits — 16/12/2026
- Le connecteur Gmail de la session refuse de lire les mails de la corbeille (« sensible ou suspect ») ; contournement : script `lot0/d_extraction.js` lancé par Antoni, qui journalise le texte réel de `getPlainBody()` (liens, adresses, téléphones et codes masqués ; noms et n° de commande remplacés). Deux passages : 12 mails de transporteurs (Chronopost, FedEx, Pickup, Mondial Relay), 14 mails Amazon des 90 derniers jours.
- Constat : le texte réel diffère de celui d'un copier-coller ou du connecteur (puces `* `, prix `EUR` sur la ligne suivante, `N° de commande` puis le numéro sur la ligne d'après, `[image: …]`, `<lien>`).
- Nouvelles fixtures `test/fixtures/amazon/reel/` (11 fichiers, titres et adresses factices) et `test/amazon_reel.test.js` (12 tests). Quatre tests ont échoué avant le code, pour la bonne raison : « En cours de livraison », promo Amazon, mails `pickup-point`, lien entre chevrons.
- Parseur : nouveau type `en_livraison` (expéditeur `shipment-tracking`, objet « En cours de livraison : », créneau « 15:15 - 16:15 » lu) ; promotion « Inclus avec votre commande » ignorée ; `pickup-point@amazon.fr` accepté (non reconnu en attendant le lot 3, donc visible) ; liens `<https://…>` ignorés ; ligne « Si vous souhaitez nous indiquer où laisser votre colis » = pied de page. 61 tests verts.
- Limites : annulation, tentative de livraison, mise à jour de date et livraison du jour n'ont aucun mail récent ; leurs tests restent sur des fixtures plus anciennes (textes copiés ou convertis), non vérifiés sur le vrai `getPlainBody()`.
- Relais : 4 mails de retrait en 9 jours (Pickup/Colissimo-Amazon, FedEx consigne, Mondial Relay, Pickup/Chronopost) ; le retrait revient au plan du lot 3.

### Logique, messages Discord et alerte « non reconnus » (lot 1, parties pures) — 16/12/2026
- `apps-script/Logique.js` : `planifierMail(mail, commande, ctx)`, une ligne par commande, statut par article, statut de commande = le moins avancé des articles non annulés, mail en désordre sans recul ni notification (l'événement est gardé), mise à jour de date notifiée seulement si la date change, annulation sans liste = toute la commande. Limite : deux articles de même titre fusionnent.
- `apps-script/Discord.js` : une ligne par colis (`Amazon : titre, commandé → expédié (livraison prévue 08/12)`), titre coupé à 45 caractères, « et N autres », « (2 sur 5) », créneau du jour, date avec année seulement si elle diffère.
- `apps-script/Alertes.js` : 3 mails non reconnus d'un même expéditeur en 24 h, une seule alerte par expéditeur et par 24 h ; horodatages en millisecondes.
- 95 tests verts. Les tests ont d'abord échoué (modules absents, champ `avant` absent) ; trois mutations du code (écrasement de date, annulation totale, alerte répétée) font échouer au moins un test.
- Reste du lot 1 : `Sheet.js`, `Gmail.js`, `Code.js` (colle Google, vérifié seulement par `node --check` puis par un vrai passage d'Antoni).

### Câblage Apps Script du lot 1 (Sheet, Gmail, Code) — 16/12/2026
- Fichiers : `Lignes.js` (commande ↔ ligne, tolère les corrections à la main et les dates converties par Sheets), `Sheet.js` (Sheet créée au premier lancement, 5 onglets, texte brut forcé), `Gmail.js` (`in:anywhere`, corps lus seulement pour les mails pas encore traités), `Code.js` (`passage()` sous verrou, budget de 4 min, écritures avant notifications, file d'attente Discord en cas d'échec, alerte « non reconnus »), `dates.js` : `jourParis` (changements d'heure testés, sans Intl).
- Doc officielle lue le 16/12/2026 : Discord (contenu ≤ 2000 caractères, 204 sans `wait`, 429 avec `retry_after`), `Lock.tryLock` (booléen), `UrlFetchApp` `muteHttpExceptions` (faux par défaut). Non vérifié : nombre maximal de fils de `GmailApp.search` (la doc n'en donne pas), d'où 50 fils par passage.
- Piège corrigé : Apps Script charge les fichiers dans l'ordre de l'éditeur ; une constante lue au chargement (`var x = autreFichier`) vaut « undefined » si l'autre fichier vient après. Les dépendances de `amazon.js`, `Logique.js` et `Lignes.js` sont maintenant résolues à l'appel ; `test/passage.test.js` charge les fichiers dans trois ordres différents.
- `test/passage.test.js` : passage de bout en bout avec de faux services Google en mémoire (11 tests). Cinq mutations de `Code.js` font échouer au moins un test. Ces faux services ne prouvent rien sur le vrai comportement de Google : seul un passage réel le fait. 121 tests verts.

### Premier passage silencieux — 16/12/2026
- Décidé par Antoni (absent, au travail) : le tout premier passage (onglet « Mails traités » vide) importe l'historique sans notifier chaque mail ; un seul message de bilan part (`formaterPremierPassage`). Les erreurs et l'alerte « non reconnus » restent annoncées. 124 tests verts.
- Deux tests existants de `test/passage.test.js` attendaient une notification par mail dès le premier passage : ils ont été réécrits pour le nouveau comportement voulu (bilan seul, puis notification normale au passage suivant), sans baisser leur exigence.
- Essai à blanc (11 mails au format réel dans le vrai code, faux services Google) : Sheet à 5 onglets, 17 ms, mails ignorés et non reconnus aux bons endroits, notifications dans l'ordre des dates. Ne prouve rien sur le vrai Google.


### Maquette de la PWA — 19/12/2026

`docs/maquette/index.html` : maquette jetable (colis factices, aucune requête réseau) pour choisir entre deux présentations, A « cartes » et B « liste compacte », en clair et sombre. Mesuré par script (Playwright, 390×844) : aucune cible tactile sous 48 px, aucune requête réseau, aucune erreur JS ; contrastes calculés, tous ≥ 4,5:1 pour le texte. Non vérifié sur le S26. Aucun code de la vraie PWA avant l'accord d'Antoni.

### Maquette : variante A retenue, photo d'article — 19/12/2026

Antoni garde la variante A et veut la photo de l'article. Vignette factice de 64 px ajoutée aux cartes Amazon dans `docs/maquette/` (aucune image, aucune requête ; mesuré : 0 cible sous 48 px, 0 requête, 0 erreur JS). Source réelle de l'image non tranchée : voir RESTE-A-FAIRE.md.

### Dérogation « rien qui piste » pour les images — 19/12/2026

Antoni choisit de charger les images de contenu (photos d'articles, logos de transporteurs) depuis leur serveur d'origine, sans modifier le bloc commun. Écrite comme dérogation datée dans la section propre à ce dépôt de `CLAUDE.md`. Elle contredit la phrase « ce bloc l'emporte » : signalé à Antoni avant d'écrire, il a confirmé. Images seulement, vignette neutre en repli. Le bloc commun n'a pas été comparé à `origin/main` : `CLAUDE.md` n'y existe pas encore (PR #1 non fusionnée).

### Site : ajout manuel des colis — 22/12/2026

Demandé par Antoni avant le premier passage réel, donc avant l'ordre prévu des lots. Choix : stockage sur le téléphone, formulaire court, statut, modification, suppression, lien de suivi. Icônes Material Symbols Rounded (Apache 2.0) copiées en SVG. Mesuré dans Chromium (390×844, clair et sombre) : aucune requête externe, aucune erreur JS, aucune cible sous 48 px, aucun texte contrôlé sous 4,5:1, pas de débordement à la largeur équivalente à 200 %. Non vérifié sur le S26.

### Site installable et hors ligne — 22/12/2026

Icône choisie par Antoni : « colis » (blanc sur bleu). Manifeste, service worker réseau d'abord avec repli sur le cache. Vu dans Chromium : aucune erreur d'installabilité, rechargement et ajout d'un colis avec le serveur coupé. Non vérifié sur le S26.

### Site : compte à rebours, scan, archive — 22/12/2026

Après comparaison (descriptions de Deliveries, AfterShip, PackageMate ; écrans non vus), Antoni choisit la liste en compte à rebours, le transporteur deviné, l'archive des livrés et le scan de code-barres (`BarcodeDetector` du navigateur, aucune bibliothèque). Vu dans Chromium avec caméra factice et lecteur simulé : la lecture réelle n'est pas vérifiée.

### Site : mélange compte à rebours et frise — 22/12/2026

Quatre maquettes en images montrées à Antoni (il ne veut plus de schémas ASCII) : il choisit le mélange 1+2, version « barre fine ». Barre de 4 segments sous chaque colis, bouton d'ajout réduit à un « + », titres de section en petites capitales.

### CI, contrôles navigateur et logo AM.31 — 22/12/2026

Après le point sur les règles non respectées : CI à deux niveaux (versions d'actions reprises de `game-library`, playwright 1.63.0 figé sans `package.json`), test navigateur `e2e/ui.js` dans le dépôt (vu échouer sur l'ancien logo et sur un texte pâli exprès). Vrai logo AM.31 copié de `game-library` (trois masques, double appui).

### Site : design A « couleurs transporteur » et fonctions des applis Deliveries — 22/12/2026

Antoni choisit la maquette A, les fonctions de Deliveries (Junecloud et oRRs), la note, le n° de commande, la photo et le rappel de retrait. Les groupes et le compte à rebours de l'écran précédent sont retirés, leurs tests avec. Nouveaux tests vus échouer sur l'ancien code (8 sur 8). Contrôles navigateur passés en clair et sombre, avec un colis par transporteur. Non vérifié sur le S26.

### Site : mails Amazon collés ou partagés — 22/12/2026

Choix d'Antoni. Le parseur du script est copié dans `docs/mail/`. Tests vus échouer (6 sur 6). Corrigé au passage : le texte d'un partage partait dans l'adresse vers le serveur de GitHub ; le service worker le sert maintenant depuis le cache. 17TRACK écarté pour l'instant (200 numéros une seule fois).

### Site : onze ajouts (filtre, lien perso, prix, retour, garantie, sélection, glissement, statistiques, rappels, raccourci) — 22/12/2026

Choisis par Antoni sur maquette, codés d'un bloc à sa demande. Tests de logique vus échouer (8 sur 8). Non vérifié sur le S26.

### Site : quatre affichages et fiche à onglets — 22/12/2026

Choix d'Antoni sur maquettes : les quatre affichages, et la fiche « A + B » (en-tête coloré, onglets). Les actions secondaires de la fiche passent dans le menu ; l'historique devient la liste des quatre étapes (les contrôles navigateur suivent ce changement). La première carte n'est plus mise en avant.

### Site : colis dans IndexedDB et fin des versions mélangées — 22/12/2026

Sur le S26, l'import de 824 colis échouait (« stockage plein ») et deux versions se mélangeaient. Cause supposée du premier : localStorage partagé avec game-library sur la même adresse. Colis passés dans IndexedDB avec transfert vérifié des anciens ; le service worker redemande chaque fichier au serveur. Deux contrôles navigateur ajoutés et vus échouer avant correction.

### Site : l'action du glissement écrite derrière la carte — 22/12/2026

Demandé par Antoni ; la maquette le montrait et le code l'avait oublié. Contrôle navigateur vu échouer avant.

### Site : ordre des livrés, désarchivage, tout supprimer — 22/12/2026

Demandé par Antoni. Livrés classés par date de livraison (dernier passage à « livré »), la plus récente en haut ; désarchiver un livré reprend le statut d'avant ; suppression de tous les colis en deux écrans. Tests vus échouer (3 sur 3).

### Site : catégorie au toucher de l'icône, plus de catégories, noms sur deux lignes — 22/12/2026

Demandé par Antoni, après maquette. Catégories ajoutées d'après les univers les plus achetés en ligne selon la Fevad (chaussures, beauté, jouets, sport, électroménager, alimentation), plus bricolage, animaux et auto (choix libre). La carte n'est plus un seul bouton : un bouton transparent la couvre et l'icône a le sien. Contrôles vus échouer avant.

### Site : 42 catégories, ajout et modification en panneau du bas — 22/12/2026

Demandé par Antoni : les catégories de sa capture Deliveries, fusionnées avec les 16 (Électronique gardée sous « High-tech »), triées par ordre alphabétique, « Autre » en dernier.

### Site : noms sur deux lignes aussi dans Livrés — 22/12/2026

### Site : Réglages en onglet, fiche à onglets, croix de fermeture, menu en panneau du bas — 22/12/2026

Demandé par Antoni, après maquette pour les onglets et les Réglages. Rien ne s'archive, ne s'efface ni ne se remplit tout seul par défaut ; l'effacement des archives demande confirmation avec le nombre. Le contrôle « tout supprimer » compte désormais les cartes sur l'écran En cours (les cartes cachées derrière Réglages faussaient le compte). Les fenêtres sont vérifiées : croix présente en haut à droite même après défilement.

### Site : Réglages en accordéon — 22/12/2026

### Site : achats retirés, statistiques par année, catégories en onglets — 22/12/2026

Demandé par Antoni : plus de prix, de total, de retour, de remboursement ni de garantie (les valeurs saisies disparaissent à la prochaine écriture du colis ; l'export d'avant les garde). Le n° de commande reste, déplacé dans l'onglet « Colis » : il évite les doublons des mails collés. Statistiques en panneau du bas, par année, trois onglets. Choix de catégorie : « Fréquentes », Mode, Maison, Tech, Loisirs, Divers.

Catégorie « Cœur » retirée (doublon de « Favori » pour Antoni) : les colis classés dedans passent en « Favori ».

### Site : listes déroulantes remplacées par des fiches du bas — 22/12/2026

Demandé par Antoni. Les listes restent dans la page, cachées : elles gardent la valeur et le code les écoute comme avant. La catégorie ouvre le choix à onglets ; les autres, une liste de boutons. Contrôle ajouté : aucune liste déroulante visible, vu échouer avant.

### Site : catégories LEGO, Le Petit Vapoteur, Holy, Fnac — 22/12/2026

Demandé par Antoni. LEGO dans « Loisirs », les trois enseignes dans un onglet « Boutiques ».

### Site : catégorie Funko Pop — 22/12/2026

Demandée par Antoni pour ses figurines et objets de collection.

### Site : catégories Figurines et Objets de collection — 22/12/2026

Demandées par Antoni. La version précédente (Funko Pop) avait été poussée avec un test d'ordre alphabétique en échec : seul le contrôle navigateur conditionnait le commit. Ordre corrigé ; les deux suites conditionnent le commit.

### Site : sept catégories d'après les anciens colis — 22/12/2026

Câbles et chargeurs, Coques et protections, Piles et batteries, Montres et bracelets, Domotique et réseau, Rétro et modding, Courrier et papiers. Proposées d'après les noms des colis, choisies par Antoni.

### Site : une catégorie par console — 22/12/2026

Jeux Xbox Series X, Xbox One, Switch 2, Switch et Accessoires gaming, dans un onglet « Jeux » avec « Jeux vidéo » (autres supports) et « Rétro et modding ».

### Site : sept catégories inutilisées retirées — 22/12/2026

Arrivant, Partant, Épicerie fine, Fleurs, Pêche, Peinture et Professionnel : aucun colis, retirées à la demande d'Antoni.

### Site : Cuisine, Stockage, Décoration — 22/12/2026

Règle d'Antoni : une nouvelle catégorie seulement à partir de 10 colis.

### Site : onglet « Catégories » dans les statistiques — 22/12/2026

Classement (10 puis tout), grands groupes, n° 1 de chaque année, évolution d'une catégorie au toucher. Contrôle ajouté : les « Fréquentes » suivent un import.

### Site : dates modifiables depuis « Modifier » — 22/12/2026

Onglet « Dates » (date d'ajout et date de chaque étape atteinte), pour corriger tout ce que la fiche affiche. Rien n'est ajouté sur la fiche, à la demande d'Antoni. Une date future est refusée.

### Site : barre des cartes en segments nommés — 22/12/2026

Variante D choisie par Antoni parmi six : quatre segments (Cmd, Expédié, Livraison ou Retrait, Livré), l'étape en cours en gras. Elle remplace la barre avec camion. En grille, seuls les segments ; en liste, pas de barre.

### Site : noms des étapes centrés, « Cmdé » — 22/12/2026

### Site : de l'air autour de la barre des cartes — 22/12/2026

### Site : statut écrit une seule fois sur les cartes — 22/12/2026

En grandes et petites cartes il n'apparaît que sous les segments ; en liste et en grille, faute de noms sous la barre, il reste à côté du transporteur.

### Site : date du jour retirée de l'en-tête — 22/12/2026

### Site : textes de l'interface raccourcis — 22/12/2026

22 libellés raccourcis ou supprimés (tableau avant/après validé par Antoni). Les messages d'erreur ne changent pas.

### Site : textes collés au bord des boutons — 22/12/2026

Catégories : marge intérieure et retour à la ligne. Bandeau « Annuler » : le bouton n'est plus écrasé. Le contrôle navigateur exige 6 px entre texte et bord de chaque bouton visible, aussi sur 360 px avec le plus grand texte.

### Site : onglet « Jeux » réuni à « Tech » — 22/12/2026

Les consoles, le rétro et les accessoires gaming sont dans « Tech », dans le choix de catégorie comme dans les statistiques « Par grand groupe ».

### Site : catégories « Fréquentes » sur les 12 derniers mois — 22/12/2026

Calculées sur la date d'ajout (jour de Paris), et non plus sur tout l'historique.

### Site : sous-catégories et quatre colonnes — 22/12/2026

Intertitres dans Maison, Tech et Loisirs. Quatre colonnes sur un téléphone, trois avec un texte agrandi ; le contrôle navigateur refuse un mot coupé.

Contrôle en échec chez GitHub (police plus large, « Médicaments » coupé) : traits d'union invisibles dans les mots longs, et contrôle local avec des lettres élargies.

### Site : onglets des catégories de A à Z — 22/12/2026

« Fréquentes » reste en premier.

### Site : icônes des catégories revues — 22/12/2026

17 icônes remplacées après un tableau avant/après ; les quatre consoles ont désormais chacune la sienne.

### Site : icône du Petit Vapoteur — 22/12/2026

Cigarette électronique dessinée à la main (variante « stylo » choisie par Antoni), dérogation notée dans CLAUDE.md.

### Site : cartes en carton et une vue par onglet — 22/12/2026

Carton avec ruban et filet aux couleurs de marque du transporteur, carton gris et coche pour un colis livré. Les teintes d'écriture par transporteur sont dérivées de ces couleurs. Vue des cartes réglable séparément pour En cours et Livrés. Sources des couleurs : officielles pour Amazon et l'orange Colissimo, Pantone de la charte converti pour Mondial Relay, sites tiers pour le reste.

### Site : fiche en carton avec ruban — 22/12/2026

### Site : Statistiques dans « À propos », rubrique « Plus » retirée — 22/12/2026

### Site : Réglages en tuiles et fiches du bas harmonisées — 22/12/2026

Les Réglages sont sept tuiles en carton sans ruban, chacune ouvre sa fiche par le bas et dit la valeur en cours. Toutes les fiches du bas (ajout, modification, menu, choix, catégories, statistiques, réglages) mettent leur contenu dans le même carton.

### Site : feuilles du bas entières en carton, onglets en bas, fermeture au toucher dehors — 22/12/2026

La hauteur suit le contenu. La croix, « Annuler », le retour du téléphone et le toucher en dehors ferment ; une saisie modifiée demande confirmation. La fiche d'un colis a aussi ses onglets en bas.

### Site : plus de défilement derrière une feuille ouverte — 22/12/2026

### Site : en-tête et barre du bas en carton, fiche à étiquette détachable — 22/12/2026

### Site : fond en étiquette posée, boutons crème et sélection brun cuir, réglage « Couleur » retiré — 22/12/2026

Le thème clair ou sombre ne change plus que le fond ; cartes, fiches et boutons gardent leurs couleurs.

### Site : icône de l'appli en carton avec ruban — 22/12/2026

### Site : logo sur une étiquette à talon, étiquette sombre de la couleur du fond — 22/12/2026

### Site : écarts aux règles communes corrigés — 22/12/2026

Effacement automatique seulement après export, logo à l'accent sur étiquette crème, tailles en jetons, erreurs en une phrase, contrôles du focus et de la version, Playwright 1.66.1.

### Version écrite à la publication, site publié par la CI — 23/12/2026

`docs/version.js` sort du dépôt ; la CI le génère et publie `docs/` sur Pages après les contrôles, depuis `main` seulement.

### Site : carton plus sombre en mode sombre — 23/12/2026

Cartes (livrés compris), en-tête, barre du bas, fiches et feuilles ; le mode clair ne change pas. La barre d'état suit.

### Site : logo à la couleur du carton, étiquette sombre en mode sombre — 23/12/2026

### Site : fiche d'un colis reprise (carte en grand, panneaux en carton, onglets comme la barre du bas) — 23/12/2026

### Site : actions de la fiche en ronds sur un carton — 23/12/2026

### Site : sur la fiche, le nom va jusqu'au bord de la carte — 23/12/2026

### Site : vue Liste, date avec le transporteur, « livré » plus en double ; nom sur une seule ligne dans les quatre affichages — 23/12/2026

### Site : petites cartes, nom jusqu'au menu et date sur la ligne du transporteur — 23/12/2026

### Reste à faire mis à jour : esthétique terminée, choix des API de suivi — 23/12/2026

### Site : compte à rebours en pastille sur l'icône des colis en cours — 23/12/2026

### Nom de l'appli : AM31_Tracker partout, étiquette d'expédition en en-tête sur les trois onglets — 23/12/2026

### Site : en vue liste, le compte à rebours passe au bout de la ligne du nom (il débordait de la carte) — 23/12/2026

### Site : le compte à rebours passe en grand à droite de la date (grandes cartes) et à côté de l'icône (grille) — 23/12/2026

### Site : mode sombre en kraft foncé, texte crème et étiquettes en papier kraft ; clair en kraft et papier, même grain de carton — 23/12/2026

### Site : sur la fiche, le compte à rebours passe à droite de la date, comme en grandes cartes — 23/12/2026

### Site : toutes les barres d'onglets en intercalaires de carton — 23/12/2026

### Site : la fiche ne répète plus le statut ni la barre à segments — 23/12/2026

### Site : en-tête accroché qui s'amincit en défilant, toucher le nom remonte en haut — 23/12/2026

### Site : l'en-tête se réduit au rythme du défilement — 23/12/2026

### Site : audit d'accessibilité (données conservées, zoom fort, rebours lu en mots, titres d'écran, encoche) — 23/12/2026

### Site : fiche, « Détail du colis » en haut au lieu du nom répété — 23/12/2026

### Site : sur écran large, la navigation devient un rail à gauche, « Ajouter » en tête — 23/12/2026

### Site : grandes cartes et fiche, nom sur deux lignes et date en plus petit — 23/12/2026

### Site : cartes sans languette de scotch, il ne reste que le ruban — 23/12/2026

### Site : petites cartes, le compte à rebours devant la date — 23/12/2026

### Site : petites cartes, pastilles alignées au bout de la ligne — 23/12/2026

### Site : cartes sans bouton « ⋮ », compte à rebours à droite en grille — 23/12/2026

### Site : fiche, onglet Notes sans bloc « Modifier » — 23/12/2026

### Site : fiche, onglets Infos et Notes réunis — 23/12/2026

### Site : fiche livrée, date à droite et sans ligne vide sous un nom court — 23/12/2026

### Site : jour des dates sur deux chiffres, année sur deux chiffres hors année en cours — 23/12/2026

### Site : mois avec une majuscule partout — 23/12/2026

### Site : pastilles « J- » de même largeur dans les quatre vues — 23/12/2026

### Site : À propos, la date à la ligne sous la version — 23/12/2026

### Suivi : reste à faire mis à jour après les retouches du soir — 23/12/2026

### Site : essai du suivi 17TRACK dans la fiche — 24/12/2026

Cadre isolé vers `extcall.17track.net`, affiché d'office (choix d'Antoni), sans script tiers. Contrôle navigateur vu échouer puis passer, avec un faux cadre. Le vrai cadre, chargé depuis le conteneur, reçoit un contrôle anti-robot (403) : affichage réel non vérifié.

### Site : bouton Amazon vers la commande elle-même — 24/12/2026

Amazon refuse l'affichage dans un cadre : quand le numéro de commande est connu, « Ma commande » ouvre sa page. Contrôle vu échouer puis passer.

### Site : bouton Amazon vers la page de suivi — 24/12/2026

`progress-tracker/package?itemId=x&orderId=…` ouvre le suivi avec le seul numéro de commande (essayé par Antoni sur son S26). Remplace « Ma commande ». Contrôle vu échouer puis passer.

### Site : case « Commande en plusieurs colis » — 24/12/2026

Sur son S26, le suivi direct échoue pour une commande en plusieurs colis. Case à cocher (Amazon) : le bouton « Détails » ouvre alors la commande, et la fiche le signale. Contrôles vus échouer puis passer.

### Site : « Détails » pour les vieilles commandes Amazon — 24/12/2026

Sur le S26, le suivi ne s'ouvre plus pour les commandes d'avant septembre. Un colis Amazon livré depuis plus de 90 jours ouvre la commande. Contrôle vu échouer puis passer.

### Site : « plusieurs colis » visible sur les cartes — 24/12/2026

En toutes lettres en grandes cartes, pastille sur la vignette dans les trois autres vues (choix d'Antoni). Contrôle vu échouer puis passer.

### Cartes : icône « pile » pour les commandes en plusieurs colis — 24/12/2026

Material Symbols `stacks` (choix d'Antoni parmi six). Contrôle vu échouer puis passer.

### Fiche : étapes cochables, point relais et « Retiré » — 24/12/2026

Demande d'Antoni : on touche une étape, une feuille du bas demande où (à partir de la livraison) puis quand ; la date s'affiche à côté ; une étape cochée propose de changer la date ou de revenir. Les boutons « Statut » et « Marquer livré » de la fiche sont retirés. Le contrôle des icônes prenait « rgb(148, 89, 0) » pour du transparent : corrigé. Contrôles vus échouer puis passer.

### Site : textes resserrés et précisés — 24/12/2026

Relecture demandée par Antoni, tableau avant/après validé. En point relais, la modification et le glissement disent maintenant « retirer » (oubli de la PR 44). Les nouveaux libellés d'onglets des statistiques débordaient à 360 px : anciens gardés.

### Étapes : « Point relais » précoché pour Mondial Relay — 24/12/2026

Demande d'Antoni : toujours à retirer. Mondial Relay livre aussi à domicile (sources tierces), d'où précoché et modifiable (son choix). Contrôle vu échouer puis passer.


### Étapes : lieu de livraison retenu et appliqué tout de suite — 24/12/2026

Signalé par Antoni sur Mondial Relay : « Point relais » sans date n'enregistrait rien. Le choix est désormais gardé sur le colis et appliqué au toucher ; Mondial Relay affiche « À retirer » / « Retiré » dès le départ. Contrôles vus échouer puis passer.

### Étapes : le lieu n'est demandé qu'une fois — 24/12/2026

Demande d'Antoni : la feuille « Livré » / « Retiré » ne redemande pas « Où ? » quand le lieu est déjà choisi. Contrôle vu échouer puis passer. Ajouté aussi le cas d'un colis déjà livré passé en point relais (il passait déjà).


### Site : icône de l'appli sans ruban, grand colis — 24/12/2026

Choix d'Antoni (carton seul, colis grand), après retrait de la languette des cartes. Contrôle des pixels vu échouer puis passer.

### Suivi : README et reste à faire remis à jour — 24/12/2026

Demande d'Antoni. Le README disait encore que rien n'avait tourné sur le S26 ; les sections du 24/12 du reste à faire sont regroupées sous « Site ». Essai « Suivre le colis » (commande en un colis) confirmé sur le S26, cadre 17TRACK vu.

### Site : pointillés sous l'en-tête retirés — 24/12/2026

Demande d'Antoni ; celui d'« À propos » reste (son choix). Contrôle vu échouer puis passer.

### Site : moins d'espace sous l'en-tête — 24/12/2026

Choix d'Antoni (40 px au lieu de 56, mesurés dans Chromium). Contrôle vu échouer puis passer.

### Site : barre de défilement masquée, chevron du côté caché — 24/12/2026

Demande d'Antoni : la barre d'Android traversait les filtres. Variante C1 : petit chevron au bord, non cliquable (trop étroit pour 48 px), seulement du côté où il reste des boutons. Sur les filtres, les années et les onglets. Contrôle vu échouer puis passer.

### Site : police du titre en Courier Prime — 24/12/2026

Choix d'Antoni (variante C). Fichier latin gras (19 348 octets) et licence copiés du paquet npm @fontsource/courier-prime dans `docs/polices/`, mis en cache hors ligne. Contrôle vu échouer puis passer.

### Site : animation de l'en-tête réparée — 24/12/2026

Signalé par Antoni. Depuis les chevrons, les filtres sautaient de 12 px de côté au retour de l'en-tête et les chevrons disparaissaient d'un coup. Contrôle vu échouer puis passer.

### Site : filtres qui disparaissaient d'un coup au défilement — 24/12/2026

Vidéo d'Antoni. Depuis les chevrons, au chargement, l'en-tête mesurait les filtres encore cachés (hauteur 0). Contrôle avec rechargement de la page, vu échouer puis passer ; les précédents ne rechargeaient jamais.

### Suivi : tests du S26 par Antoni — 24/12/2026

Confirmés : étapes cochables et retour, point relais et « Retiré », Mondial Relay en relais d'office, commande en plusieurs colis, « Détails » après trois mois, chevrons des filtres, animation de l'en-tête, titre en Courier Prime, nouvelle icône, mode avion, export, partage vers l'appli. Pas testé : scan.

### Suivi : suite des tests du S26 par Antoni — 24/12/2026

Confirmés : les quatre affichages, gestes, ancien colis passé en relais, barre de sélection, liens « Suivre », photo, mail Amazon collé. Pas testé : rappel agenda.

### Site : photos cadrées dans la vignette — 24/12/2026

Capture d'Antoni : une jaquette en hauteur débordait de la vignette et cachait la date. La photo reste dans sa case ; un écran « Cadrer la photo » (variante A, glisser) s'ouvre à l'ajout d'une photo non carrée et depuis les boutons « Cadrer ». Seul le cadrage est enregistré. Contrôles vus échouer puis passer.

### Site : catégorie visible sur les photos — 24/12/2026

Choix d'Antoni : petit carré au coin bas droit de la vignette, et bouton « Catégorie » sur la photo agrandie. Contrôle vu échouer puis passer.

### Site : photos en bonne qualité — 24/12/2026

Signalé par Antoni : les affiches étaient réduites à 240 px. Limite portée à 1200 px, qualité 0,9 (son affiche de 365×547 : 13 Ko avant, 60 Ko à sa taille, mesuré). Les photos déjà ajoutées sont à remettre. Contrôle vu échouer puis passer.

### Site : toucher dehors ferme toutes les fenêtres, croix sur la photo — 24/12/2026

Demande d'Antoni. La photo, la fiche (sur PC) et « Vider » se ferment comme les feuilles ; la croix de la photo est dans son coin. Contrôle vu échouer puis passer.

### Site : raccourci « Coller un mail » — 24/12/2026

Choix d'Antoni parmi quatre : une seule place restait (Chrome Android en montre trois, dont les réglages du site). Si la lecture du presse-papiers est refusée, l'appli dit de toucher « Coller ». Contrôle vu échouer puis passer.

### Site : « Ajouter » se replie en « + » au défilement — 25/12/2026

Demande d'Antoni : texte de retour dès qu'on remonte. Écran étroit seulement. Contrôle vu échouer puis passer.

### Site : « Ajouter » synchronisé avec l'en-tête — 25/12/2026

Signalé par Antoni : les deux animations ne l'étaient pas. Le bouton suit la progression de l'en-tête, au rythme du doigt ; son texte revient tout en haut, et non plus dès qu'on remonte. Contrôle vu échouer puis passer.

### Site : intertitres par arrivée dans « En cours » — 25/12/2026

Choix d'Antoni sur image. « Cette semaine » couvre les six prochains jours. Affichés seulement avec le tri par date. Contrôles vus échouer puis passer.

### Site : liste vide avec dessin — 25/12/2026

Choix d'Antoni, sans phrase d'explication à sa demande : dessin, « Aucun colis », bouton « Ajouter » au milieu. Contrôle vu échouer puis passer.

### Site : fiche à côté de la liste sur grand écran — 25/12/2026

Choix d'Antoni, à partir de 960 px de large. Cliquer une autre carte change de fiche ; Échap ou un clic à côté la ferme, comme les autres fenêtres. Contrôle vu échouer puis passer.

### Site : carton au marron d'Amazon — 25/12/2026

Choix d'Antoni sur image : icône et carton du thème clair passent de #c29a66 / #b98d58 à #edba81, relevé sur sa capture. Le thème sombre ne change pas. Contrôle vu échouer puis passer.

### Site : barre de notification à la teinte du carton à grain — 25/12/2026

Signalé par Antoni : la barre, en aplat, jurait avec l'en-tête à grain. Elle prend la teinte moyenne mesurée du rendu (#d9a96f en clair, #6a4922 en sombre), et le grain reste. Contrôle vu échouer puis passer.

### Règles communes mises à jour — 27/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit ee8accc), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 8e29dc6), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 6b69281), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit f2010d7), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 38eb022), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit a8da7ca), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit aa58eae), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 53cb549), par la propagation automatique.

### Règles communes mises à jour — 01/01/2027

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 34a7f45), par la propagation automatique.
