---
name: pst3-interrogate
description: "Use for \"interrogate\", \"adversarial review\", \"multi-model review\", \"challenge this\", \"stress test this code\", \"find blind spots\", or \"tear this apart\". Adversaries try to break a change or design, and only findings proven by a run survive."
disable-model-invocation: true
---

# Interrogate

In T3 Code, read [the T3 adapter](../pst3-pstack-harness/t3.md) once per session before you follow this skill. It maps the Cursor names in pstack skills to T3 Code.

Adversaries try to break a change or a design. A finding survives only when a run proves it. Report the findings. Do not apply fixes.

## Frame

The scope is what the user names. Otherwise it is the branch diff from its merge base with the base branch, through the working tree. State the intent with the **pst3-in-your-own-words** skill, from the user's message, the commits, and the PR description. Ask the user when the intent is unclear.

## Fan out

Run Phase A steps 3 and 4 and Phase B of the **pst3-arena** skill, with four changes. Read the `interrogate reviewers` line in `~/.pstack/models.md` in place of `arena runners`. Each adversary writes repros, so it is a seat that edits and gets its own checkout from the Seats section of the T3 adapter. A new worktree starts at your current commit and leaves out uncommitted edits, so first snapshot the scope into a commit. The snapshot starts from `HEAD` and adds only the scope's paths from the working tree, so other untracked files stay out. It never touches your branch, index or working tree. Run it with `bash` from the repo root. `<id>` names this run and must be new, and the paths are the scope's files or folders. With the default scope, they are the files `git diff --name-only <merge-base>` lists, plus any untracked file the user named.

```sh
set -euo pipefail
id=<id>
paths=(<scope paths>)
ref="refs/pstack/scratch/$id"
git rev-parse --verify -q 'HEAD^{commit}' >/dev/null \
  || { echo "interrogate: HEAD has no commit, so no snapshot" >&2; exit 1; }
git submodule foreach --quiet --recursive \
  'test -z "$(git status --porcelain)" || echo "not covered, dirty submodule: $displaypath"' >&2
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"
git read-tree HEAD
git add -A -- "${paths[@]}"
tree=$(git write-tree)
unset GIT_INDEX_FILE
snap=$(git commit-tree -p HEAD -m "interrogate snapshot $id" "$tree")
git update-ref "$ref" "$snap" ""
echo "$snap"
```

Start adversaries only when the script exits 0, and use the SHA it prints as `<snap>`. On any other exit, stop and report the error. A repo with no commit yet is not supported. The script lists each dirty submodule, and the snapshot leaves out uncommitted changes inside one, so report those submodules as not covered.

Name `<snap>` in each brief. Each adversary runs `git switch -c <id>-<seat>-<attempt> <snap>` in its checkout first, and confirms `git rev-parse HEAD` prints `<snap>`. The adversary is the only one that creates that branch. A retry uses the next attempt number. Start each adversary as a general-purpose agent.

Clean up when every adversary has reported, and also when the run stops early. Run `git update-ref -d refs/pstack/scratch/<id> <snap>`. Then delete each `<id>-<seat>-<attempt>` branch once its worktree is released, with `git branch -D`. A branch whose worktree a live thread still owns stays, and so does the snapshot it points at. Tell the user which branches remain, because they hold the scope's files in git history until deleted.

In place of the arena task and rationale, give each adversary the scope, the intent, and this brief:

> Break this change. Prove each finding with a run against the real code, such as a failing test, a repro script, or command output that shows the wrong behavior. For a design or plan, run a prototype or probe the current tree. Keep repros in your own worktree. Report each finding with a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run. That covers style, naming, structure, and risks that need a future change to matter. No findings is a valid result.

## Verify

Verify each finding per arena Phase F by rerunning its command. Keep a finding when the output shows the failure and the failure breaks the intent. Drop the rest. Merge findings that share a root cause.

Skip arena Phases C, D, and E. Adversaries find different failures, so the verdict keeps every verified finding, not one adversary's list.

## Output

- **Intent**: the restatement.
- **Findings**: for each verified finding, the command, its output, how it breaks the intent, and the adversaries that found it. Say "no verified findings" when none survive.
- **Dropped**: for each adversary, the count of dropped findings and why.
