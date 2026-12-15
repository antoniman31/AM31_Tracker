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
