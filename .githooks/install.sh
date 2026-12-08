#!/bin/sh
# Installs in the clone's shared hooks folder a post-checkout hook that runs .githooks/post-checkout of the tree just
# checked out. Git looks for hooks in the checkout that runs the command, so the hook of a new worktree is reached
# through this wrapper, whatever branch the main checkout is on.
set -e
hook="$(git rev-parse --git-path hooks)/post-checkout"
if [ -e "$hook" ] && ! grep -q '\.githooks/post-checkout' "$hook"; then
  echo "install.sh: $hook already exists and is not ours, left as is" >&2
  exit 0
fi
mkdir -p "$(dirname "$hook")"
cat > "$hook" <<'HOOK'
#!/bin/sh
# Installed by .githooks/install.sh: runs the post-checkout hook of the tree just checked out, when it has one
[ -x .githooks/post-checkout ] && exec .githooks/post-checkout "$@"
exit 0
HOOK
chmod +x "$hook"
