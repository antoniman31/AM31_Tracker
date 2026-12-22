#!/bin/sh
# Pages sert la branche sans étape de build : la version est écrite ici, après le commit du code qu'elle désigne.
set -e
cd "$(dirname "$0")/.."
printf "// Généré par outils/version.sh : ne pas modifier à la main.\nwindow.VERSION = { commit: '%s', date: '%s' };\n" \
  "$(git log -1 --format=%h)" "$(TZ=Europe/Paris date '+%d/%m/%Y %H:%M')" > docs/version.js
