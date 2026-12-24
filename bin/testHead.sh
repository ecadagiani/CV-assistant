#!/bin/sh
# Plays the browser tests that draw the head in 3D: the CI has no graphics card, and leaves them out. When they pass, the
# commit gets the status "Head tests (local)", which its pull request shows.
#
#   npm run test_head    once the commit is pushed: GitHub gives a status only to a commit that it knows
set -e
if [ -n "$(git status --porcelain client contract)" ]; then
  echo 'test_head: commit client/ and contract/ first, the status speaks for a commit' >&2
  exit 1
fi
commit=$(git rev-parse HEAD)
gh api "repos/{owner}/{repo}/commits/$commit" --silent # fails now, not after the tests, when it is not pushed
npm run test:e2e --workspace client -- e2e/head
gh api "repos/{owner}/{repo}/statuses/$commit" --silent \
  -f state=success -f context='Head tests (local)' -f description='Played on a computer with npm run test_head'
echo "test_head: $commit has its status"
