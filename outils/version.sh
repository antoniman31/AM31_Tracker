#!/bin/sh
# docs/version.js n'est pas dans le dépôt : la CI l'écrit avant les tests et la publication (à lancer soi-même en local).
set -e
cd "$(dirname "$0")/.."
printf "// Généré par outils/version.sh : ne pas modifier à la main.\nwindow.VERSION = { commit: '%s', date: '%s' };\n" \
  "$(git log -1 --abbrev=7 --format=%h)" "$(TZ=Europe/Paris date '+%d/%m/%Y %H:%M')" > docs/version.js
