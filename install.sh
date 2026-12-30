#!/bin/sh
# Puts Colloquium into the folder from which Claude Code loads your own plugins, or takes it out again.
#   sh install.sh              installs it, or replaces the version that is there
#   sh install.sh uninstall    takes it out
# Nothing else is written: no settings, no list of plugins. The mode you chose stays.
set -eu

FILES='.claude-plugin/plugin.json hooks/hooks.json hooks/register.js install.sh LICENSE'

fail() {
  echo "Colloquium: $1" >&2
  exit 1
}

main() {
  from=$(cd "$(dirname "$0")" && pwd -P)
  config=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
  folder=$config/skills/colloquium
  if [ -e "$folder" ] && ! grep -q '"name": "colloquium"' "$folder/.claude-plugin/plugin.json" 2>/dev/null; then
    fail "$folder holds something else, so it stays as it is"
  fi

  case ${1:-install} in
    install)
      if [ -d "$folder" ] && [ "$from" = "$(cd "$folder" && pwd -P)" ]; then
        fail "this is the installed one; run install.sh from the release or from your checkout"
      fi
      # The new version is whole before the old one goes
      new=$config/colloquium-new
      rm -rf "$new"
      for file in $FILES; do
        mkdir -p "$new/$(dirname "$file")"
        cp "$from/$file" "$new/$file"
      done
      mkdir -p "$config/skills"
      rm -rf "$folder"
      mv "$new" "$folder"
      echo "Colloquium is installed in $folder"
      echo "New sessions have it. In a session that is already open, type /reload-plugins"
      ;;
    uninstall)
      [ -e "$folder" ] || { echo "Colloquium is not installed in $folder"; exit 0; }
      cd "$config"
      rm -rf "$folder"
      echo "Colloquium is taken out of $folder"
      echo "In a session that is still open, type /reload-plugins"
      ;;
    *) fail "say install or uninstall, not $1" ;;
  esac
}

# On one line, since uninstall also deletes this file
main "$@"; exit
