#!/usr/bin/env bash
# Build the static site and publish dist/ to the gh-pages branch (GitHub Pages serves its root).
# Uses this repo's `origin` remote and your normal git credentials. Pass extra `git push` options
# through GIT_PUSH_OPTS if needed.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

REMOTE_URL="$(git remote get-url origin)"
NAME="$(git config user.name || echo 'Deploy')"
EMAIL="$(git config user.email || echo 'deploy@localhost')"
SHA="$(git rev-parse --short HEAD 2>/dev/null || echo 'local')"

npm run build
touch dist/.nojekyll

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -R dist/. "$TMP/"
cd "$TMP"
git init -q -b gh-pages
git config user.name "$NAME"
git config user.email "$EMAIL"
git add -A
git commit -q -m "Deploy ${SHA}"
# shellcheck disable=SC2086
git push -f ${GIT_PUSH_OPTS:-} "$REMOTE_URL" gh-pages:gh-pages
echo "Deployed ${SHA} to gh-pages."
