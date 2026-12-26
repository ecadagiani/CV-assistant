#!/bin/sh
# Replaces the instructions of the AI agents at the root, which git ignores, with their copies from the private docs/.
#
#   npm run sync_agent_rules    npm run pull_docs runs it too
set -e
if [ ! -d docs/.claude ]; then
  echo 'sync_agent_rules: docs/ is empty, run npm run pull_docs' >&2
  exit 1
fi
for path in .claude/rules .claude/skills .cursor/rules .cursor/skills .cursor/hooks .cursor/hooks.json .github/instructions .github/skills; do
  rm -rf "$path"
  [ -e "docs/$path" ] || continue
  mkdir -p "$(dirname "$path")"
  cp -R "docs/$path" "$path"
done
