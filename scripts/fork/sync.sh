#!/bin/bash
# Merges upstream T3 Code into this fork, checks the result, and pushes it to the fork's main.
# Run it from a checkout used for nothing else: a failed merge or check resets the checkout.
#
#   scripts/fork/sync.sh             merge, check, push, start an app build
#   scripts/fork/sync.sh --dry-run   merge and check, then put the checkout back
set -uo pipefail

UPSTREAM_URL=https://github.com/pingdotgg/t3code.git
FORK_REMOTE=${FORK_REMOTE:-fork}
BRANCH=${FORK_BRANCH:-fork-main}
REPO=${FORK_REPO:-siddnikh/t3code}
APP_WORKFLOW=.github/workflows/fork-app.yml
CATALOGS=apps/web/src/i18n/translations
dry_run=false
[ "${1:-}" = "--dry-run" ] && dry_run=true

cd "$(dirname "$0")/../.." || exit 1

say() { echo "$(date '+%F %T') $*"; }
fail() {
  say "FAILED: $*"
  command -v osascript >/dev/null &&
    osascript -e "display notification \"$*\" with title \"T3 Code fork sync failed\"" >/dev/null 2>&1
  exit 1
}

# `vp` rewrites the lockfile's own pnpm entry on some machines.
git checkout -q -- pnpm-lock.yaml
[ -z "$(git status --porcelain)" ] || fail "The checkout has uncommitted changes"
[ "$(git branch --show-current)" = "$BRANCH" ] || fail "The checkout is not on $BRANCH"

git fetch -q "$UPSTREAM_URL" main || fail "Could not fetch upstream"
upstream=$(git rev-parse FETCH_HEAD)
git fetch -q "$FORK_REMOTE" main || fail "Could not fetch the fork"
published=$(git rev-parse FETCH_HEAD)
git merge -q --ff-only "$published" || fail "The fork's main has commits that are not in this checkout"

start=$(git rev-parse HEAD)
if git merge-base --is-ancestor "$upstream" HEAD; then
  if [ "$start" = "$published" ]; then
    say "Already up to date with upstream ${upstream:0:9}"
    exit 0
  fi
  # Local commits, or a merge whose push failed: check and push them now.
fi
undo() {
  git merge --abort 2>/dev/null
  git reset -q --hard "$start"
}

say "Merging $(git rev-list --count HEAD.."$upstream") upstream commits"
if ! git merge -q --no-edit -m "Merge upstream T3 Code ${upstream:0:9} [skip ci]" "$upstream"; then
  # Both sides add translations at the same spot. They are keyed, so keep every key.
  for file in $(git diff --name-only --diff-filter=U -- "$CATALOGS"); do
    node scripts/fork/merge-catalog.mjs "$file" && vp fmt "$file" >/dev/null && git add "$file"
  done
  conflicts=$(git diff --name-only --diff-filter=U | tr '\n' ' ')
  if [ -n "$conflicts" ]; then
    undo
    fail "Merge conflicts in: $conflicts"
  fi
  git commit -q --no-verify --no-edit || { undo; fail "Could not commit the merge"; }
fi

step() {
  say "$1"
  shift
  "$@" || { undo; fail "$* did not pass"; }
}
step "Installing" vp i
step "Checking" vp run check
step "Testing" vp test run apps/server/src/environmentWidgets.test.ts \
  apps/web/src/components/chat/chatWidgetSlots.test.ts \
  apps/web/src/chatWidgets packages/shared/src/chatWidgetDocument.test.ts
git checkout -q -- pnpm-lock.yaml

if $dry_run; then
  undo
  say "Dry run passed for upstream ${upstream:0:9}; nothing pushed"
  exit 0
fi
git push -q --no-verify "$FORK_REMOTE" "$BRANCH:main" || fail "Could not push to the fork"
say "Pushed the fork at $(git rev-parse --short HEAD) with upstream ${upstream:0:9}"

# Upstream's workflows need its paid runners and secrets. Turn off any that arrived with this merge.
gh api --paginate "repos/$REPO/actions/workflows?per_page=100" \
  --jq ".workflows[] | select(.state == \"active\" and .path != \"$APP_WORKFLOW\") | .id" |
  while read -r id; do gh api -X PUT "repos/$REPO/actions/workflows/$id/disable" >/dev/null; done
node scripts/fork/brand.mjs --check || fail "The fork is pushed, but its app needs new branding edits"
gh workflow run "$(basename "$APP_WORKFLOW")" -R "$REPO" --ref main >/dev/null ||
  fail "The fork is pushed, but its app build did not start"
say "Started an app build"
