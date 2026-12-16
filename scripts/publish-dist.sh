#!/usr/bin/env bash
# Publish dist/ to the dist branch that `npx skills add msetsma/pstack-t3#dist` installs (docs/PLAN.md, step 1b).
# Run `node scripts/generate.mjs` first. Commits only when dist/ changed, so `npx skills update -g`
# sees a new commit exactly when a skill changed.
# Usage: scripts/publish-dist.sh [remote]   (default remote: origin)
set -euo pipefail

remote="${1:-origin}"
root="$(git rev-parse --show-toplevel)"
source_sha="$(git -C "$root" rev-parse --short HEAD)"
branch=dist
orphan="publish-dist-$$"

if [ ! -d "$root/dist/skills" ]; then
  echo "dist/skills is missing. Run node scripts/generate.mjs first." >&2
  exit 1
fi

work="$(mktemp -d)"
cleanup() {
  git -C "$root" worktree remove --force "$work" 2>/dev/null || true
  rm -rf "$work"
  git -C "$root" branch -D "$orphan" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if git -C "$root" fetch --quiet "$remote" "$branch" 2>/dev/null; then
  git -C "$root" worktree add --quiet --detach "$work" FETCH_HEAD
else
  git -C "$root" worktree add --quiet --detach "$work"
  git -C "$work" checkout --quiet --orphan "$orphan"
fi

git -C "$work" rm -rfq --ignore-unmatch .
git -C "$work" clean -fdxq
cp -R "$root/dist/." "$work/"
git -C "$work" add -A

if git -C "$work" rev-parse --verify --quiet HEAD >/dev/null && git -C "$work" diff --cached --quiet; then
  echo "dist branch already matches dist/."
  exit 0
fi

git -C "$work" commit --quiet -m "chore: publish dist from ${source_sha}"
git -C "$work" push --quiet "$remote" "HEAD:refs/heads/$branch"
echo "Published dist from ${source_sha} to $remote/$branch."
