#!/bin/sh
# Installs Colloquium from the folder it is given into an empty configuration beside other plugins and settings,
# replaces an older version and takes it out again.  sh tests/install.sh <folder of the release or the checkout>
set -eu
from=$(cd "$1" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export CLAUDE_CONFIG_DIR="$work/a home/.claude"
skills=$CLAUDE_CONFIG_DIR/skills
ours=$skills/colloquium

others() {
  (cd "$CLAUDE_CONFIG_DIR" && find . -path ./skills/colloquium -prune -o -type f -print | sort | while read -r file; do cksum "$file"; done)
}

mkdir -p "$skills/other/.claude-plugin" "$CLAUDE_CONFIG_DIR/plugins/store"
echo '{ "name": "other", "version": "1.0.0" }' > "$skills/other/.claude-plugin/plugin.json"
echo '{ "theme": "dark" }' > "$CLAUDE_CONFIG_DIR/settings.json"
echo '{ "mode": "quiet" }' > "$CLAUDE_CONFIG_DIR/plugins/store/colloquium.json"
before=$(others)

sh "$from/install.sh"
for file in .claude-plugin/plugin.json hooks/hooks.json hooks/register.js; do cmp "$from/$file" "$ours/$file"; done

echo old > "$ours/hooks/register.js"
echo old > "$ours/hooks/gone.js"
sh "$from/install.sh"
cmp "$from/hooks/register.js" "$ours/hooks/register.js"
test ! -e "$ours/hooks/gone.js"
if sh "$ours/install.sh"; then echo "The installed copy replaced itself" >&2; exit 1; fi
test -f "$ours/hooks/register.js"
test "$before" = "$(others)"

sh "$ours/install.sh" uninstall
test ! -e "$ours"
test "$before" = "$(others)"
sh "$from/install.sh" uninstall

mkdir "$ours"
echo mine > "$ours/notes"
if sh "$from/install.sh"; then echo "A foreign folder was replaced" >&2; exit 1; fi
if sh "$from/install.sh" uninstall; then echo "A foreign folder was deleted" >&2; exit 1; fi
test "$(cat "$ours/notes")" = mine
echo "Installed, replaced and taken out; everything else is as it was"
