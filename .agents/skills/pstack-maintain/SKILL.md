---
name: pstack-maintain
description: "Maintainer audit for the pstack-t3 repository. Diffs upstream pstack since upstream/UPSTREAM and T3 Code since adapters/T3CODE, sorts each change into a finding that names the adapter row, override or pin to change, posts the report as a comment on the sync PR or the T3 tool drift issue, and drafts a PR that carries each upstream change into its override. Use for 'audit upstream', 'run pstack-maintain', 'what changed upstream or in T3', or before merging a sync PR."
---

# pstack-maintain

**You audit what changed under this fork since it was last checked, and tell the maintainer exactly what to change.**

This skill is development tooling for this repository, like the scripts in `scripts/`. It never ships in `dist`. [PLAN.md](../../../docs/PLAN.md) step 9 defines it, and [DECISIONS.md](../../../docs/DECISIONS.md) holds the rules a finding must respect. Read decisions 4, 6, 10 and 16 before you sort anything.

Run every command from the repository root. Leave the current checkout as you found it: never edit, commit or switch branches in it. Draft carries in a separate worktree outside it.

## 1. Gather the facts

1. Run `git fetch origin`, so `origin/sync/upstream` is current.
2. Find the open sync PR: `gh pr view sync/upstream --json number,url,state,headRefOid`. Only an `OPEN` PR counts. Find the open drift issue: `gh issue list --state open --label t3-tool-drift --json number,url`.
3. Run `node scripts/maintain.mjs`. If the maintainer has a local T3 Code clone, add `--t3code-remote <path>` to skip the network fetch. With an open sync PR, the script compares against the upstream commit that PR syncs to. Otherwise it compares against upstream's `main`.
4. Read the whole output. Its header names the cache folders that hold upstream's new copy and T3 Code's history. Read files there when a fact needs more context.

The script reuses `scripts/sync-upstream.mjs` and `scripts/check-t3-tools.mjs`. Don't repeat their checks. `node scripts/generate.mjs --check` already fails on a Cursor term with no adapter row, a broken link, a skill name clash and a stale pin. The weekly drift issue already lists tools T3 added or removed. Your job is the judgment those checks can't make.

## 2. Sort each fact into a finding

Each finding names the file to change, the row, override or pin in it, and the change to make. Quote the upstream or T3 text the finding rests on. A change you can't settle without the maintainer's judgment becomes an open question, not a finding.

**Kind 1: a new upstream skill.** Read its files in upstream's new copy. Name each step that uses a Cursor-only feature or a Cursor tool. For each, say whether an existing adapter row in `adapters/t3.md` already maps it, or what row or override it needs. Follow decision 16: a rule only this skill uses goes in an override, and a rule several skills use goes in the adapter.

**Kind 2: a change to a file an override replaces.** The facts show upstream's diff and the pin to set. Decide whether the override can take the change as written. A wording or step change that doesn't touch a T3 rule can be carried. A change to a step the override rewrote for T3 needs a judgment call, so it becomes an open question. Name the override, the pin, and the section of [OVERRIDES.md](../../../docs/OVERRIDES.md) to update if the override's summary changes.

**Kind 3: a change to a file with no override that adds a Cursor-only step.** The facts list added lines that use a Cursor name, and every other changed file. Read each changed file's diff, not only the flagged lines, since a Cursor-only step can be described without any listed name. For each new step that breaks in T3, name the adapter row that covers it, a new row to add, or an override to create, following decision 16.

**Kind 4: a T3 tool added, removed, or changed in its parameters or description.** For a tool added or removed, take the drift report's entry and name the change: a row in `adapters/t3.md`, a line in `adapters/t3-tools.txt`, or a line in `adapters/t3-tools-skipped.txt` with a reason. For a changed tool, read the change in T3's history with `git -C <cache> diff <from> <to> -- <file>`. Find every row and override line that names the tool, for example with a search for the tool name in backticks across `adapters/t3.md` and `overrides/`. Say whether each still holds. A tool in `adapters/t3-tools-skipped.txt` is not a new tool. When one changes, quote the reason the skipped list gives, which the facts show, and say whether it still holds. For example, `t3_workflow` stays skipped only while T3 hides it from threads.

**Kind 5: a T3 change that may make an open check's fallback unneeded.** Read the [open checks](../../../docs/PLAN.md#open-checks) whose result is Fail or Not run. For each, look in T3's history for a change to what the check tests: the tool descriptions from kind 4, and the server files the facts point to. An example is `t3_thread_search` no longer skipping subagent threads. When you find one, the finding says to rerun the check, and names the step, override or row that drops its fallback if the check passes. Never mark a check as passed yourself.

When the T3 findings are settled, add a last finding: set `commit:` in `adapters/T3CODE` to the T3 commit you checked, once the findings above are applied. Upstream's pin moves when the sync PR merges, so it needs no finding.

## 3. Write and post the report

Write the report in Markdown. Its first line is exactly `<!-- pstack:maintain-report -->`. Then:

- One line that names both ranges, upstream `<from>..<to>` and T3 Code `<from>..<to>`, and the date.
- A section per kind with findings, in the order above. Leave out a kind with none, and say so in one line at the end.
- `Open questions`, if any.
- `Draft carries`, which links the PR from step 4 once it exists.

Post the upstream findings, kinds 1 to 3, on the open sync PR. Post the T3 findings, kinds 4 and 5, on the open drift issue. When only one of them is open, post the whole report there. When neither is open, post nothing, show the report in the thread, and say that nowhere was open to post it.

Never write the PR or issue body. `sync-upstream.yml` and `t3-tools.yml` rewrite those on every run. Post a comment of your own, and on later runs edit that comment in place:

1. Find your earlier comment, one with the marker that your own account wrote. Get your login with `gh api user --jq .login`, then run `gh api repos/{owner}/{repo}/issues/<number>/comments --paginate --jq '.[] | select(.user.login == "<login>" and (.body | startswith("<!-- pstack:maintain-report -->"))) | .id'`. A PR's comments use the same issues endpoint. Never edit a marker comment someone else wrote: post your own.
2. With an id, edit it: `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -F body=@<report file>`. Without one, post it: `gh pr comment <number> --body-file <report file>` or `gh issue comment <number> --body-file <report file>`.
3. Keep the comment's URL for step 4.

Write the report file in the scratch or temporary folder, never in the checkout.

## 4. Draft the carries

Do this only when the sync PR is open and kind 2 has a change you could carry without a judgment call. Upstream's own diff of each overridden file is already on the sync PR, in the comment `sync-upstream.yml` posts.

1. Make a worktree outside the checkout on a new branch off the sync branch: `git worktree add -B maintain/carry-<to7> <temp folder>/carry origin/sync/upstream`, where `<to7>` is the first 7 characters of the upstream commit.
2. In that worktree, edit each override to take upstream's change. Keep every T3 rule the override holds. Set its pin in `overrides/pins.json` to the hash from the facts. Update the override's section in `docs/OVERRIDES.md` if its summary changed.
3. Run `node scripts/generate.mjs --check` and `node --test scripts/*.test.mjs` in the worktree. Both must pass. If one fails and the fix needs judgment, drop that override from the draft, and add it to the open questions instead.
4. Commit with the message `fix: carry upstream <to7> into overrides`, then push the branch.
5. Open a draft PR against the sync branch: `gh pr create --draft --base sync/upstream --head maintain/carry-<to7>`. Its body lists each carried override and links the report comment. If that PR already exists from an earlier run, push with `--force-with-lease` and edit its body.
6. Remove the worktree with `git worktree remove`.

Never merge the draft, and never push to `sync/upstream` itself. The sync workflow rewrites that branch each Monday, so a draft based on an older sync commit is stale. Draft it again on the next run.

Edit the report comment so `Draft carries` links the PR.

## 5. Finish

Check that `git status` in the checkout shows nothing your run added, and that `git worktree list` shows no worktree you made. Then give the maintainer one line per posted comment and draft PR, with its link, and the open questions.
