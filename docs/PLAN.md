# Plan

The goal is in [FEATURES.md](FEATURES.md), and the [decisions](DECISIONS.md) set the rules. Each step ends in a check that passes or fails. A step starts only after every step it depends on passes.

## Order

```
0 ── 1a ── 1b ── 1c ── 2 ─┬─ 3 ── 5 ── 7
                          ├─ 4
                          ├─ 6
                          └─ 8 ── 9

10 runs last, after 0 to 9
```

Steps on different branches after step 2 don't depend on each other and can run in parallel. Step 5 needs the models file from step 3. Step 7 needs the delegation rules from step 5. Step 9 needs the T3 tool reader from step 8.

## Recording checks

A scripted check runs in CI or from `node scripts/generate.mjs --check`. A manual check, such as one that needs a live T3 thread, is run by whoever opens the step's PR. That person writes the result in the PR description: the date, pass or fail, and a link to the thread or run that shows it. A step's PR doesn't merge without that record.

## Steps

0. **Spike the open checks.** Run each check in [Open checks](#open-checks) once, before the step it gates. Record each result in the table there. Where a check fails, or can't run on the test machine, the step it gates uses that check's fallback.
   Check: every open check has a recorded result, and every failed or not-run check names the fallback its step will use.

1a. **One adapter, flat `skills` output.** Write `adapters/t3.md` with the base rows: each Cursor name that `adapters/codex.md` and upstream's Claude Code adapter map, restated with no provider's tool names ([decision 8](DECISIONS.md)). Add a `dist` output to `scripts/generate.mjs`: a flat `skills/` folder with a `pstack-harness` skill that holds the adapter, guide, README, agents and guide images. Rewrite each link that leaves a skill to point there, and point every skill's adapter line at `t3.md`. Leave the existing outputs in place for now.
   Check: the generator fails on a Cursor term with no row, on any broken relative link and on a clashing skill name. Each failure has a test fixture that triggers it.

1b. **Publish and install.** Publish the `dist` output to a `dist` branch, so the CLI never finds the copies under `upstream/pstack/skills`.
   Check: `npx skills add` from the `dist` branch, run with a throwaway `HOME`, installs every skill. On a host where each provider is enabled, with the old pstack plugins removed, Claude, Codex and Antigravity threads in T3 each list the skills by their short names, and poteto mode reads its adapter through the link. `npx skills update -g` picks up a new commit.

1c. **Remove the old outputs.** Remove the `plugins/` trees, both marketplace files, `adapters/codex.md` and the per-harness generator code ([decision 13](DECISIONS.md)). Make `dist` the generator's only output.
   Check: `node scripts/generate.mjs --check` passes, and the step 1b install check still passes from a fresh `dist` commit.

2. **Add the T3 rows.** Add the mapping rows and overrides from the [map](research/t3-pstack-map.md) to `adapters/t3.md`. Add the generator lint that fails on a T3 tool name that doesn't exist.
   Check: `node scripts/generate.mjs --check` passes, and fails on a test copy with a misspelled T3 tool name. A fresh T3 thread answers `poteto-help` and names T3 tools where the adapter maps them. An Antigravity thread reaches a mapped tool through `tool_call`.

3. **Setup in T3.** `/setup-pstack` reads `orchestrator_capabilities`, asks the questions in [FEATURES.md](FEATURES.md#setup-asks-about-each-users-providers), and writes `~/.pstack/models.md` in the format of [decision 15](DECISIONS.md). The adapter row for the models rule points every provider at that file. A child on another host can't read the parent's file, so the parent passes its provider, model and effort in `delegate_task`'s target. The parent always passes effort, because a model with no effort runs at its default.
   Check: every value written is a provider and model that `orchestrator_capabilities` lists, at `xhigh` or below. On a host with one provider, panels get same-vendor seats and say so. With a second provider configured, a panel seat runs there. A rerun keeps the user's choices.

4. **PR loop.** Override babysit, shipping and opening-a-PR so PR waits use `watch_pull_request`, status uses `pull_request_read`, and CI uses `ci_logs` and `ci_rerun`. No polling loops.
   Check: on a real PR, babysit registers a watch, ends its turn, wakes on a check result, and never merges without approval.

5. **Delegation.** Run arena, interrogate and swarm seats as a Claude workflow when the thread runs ultracode. The workflow runs the seats the parent's own subagent tool could run. The parent starts every other seat itself with `delegate_task`, beside the workflow, until the open check below shows that a child started from a workflow agent reports back to the run. Otherwise follow [decision 14](DECISIONS.md): the provider's subagent tool for a same-provider seat that doesn't edit, and `delegate_task` for another provider or for edits, with `isolation: "worktree"`. Group the run's threads with `t3_thread_group`. Apply the deep-mode policy from setup.
   Check: one swarm run's editing children are visible threads, each on its own branch from the expected commit. A heavy-role child gets ultracode only when the parent has it on.

6. **Continuity.** Session pickup, recall and the show-me-your-work audit use `t3_thread_search` and `t3_thread_read`. Worktree cleanup keeps worktrees T3 manages for a live thread.
   Check: pickup resumes a known thread, including a delegated child. Cleanup leaves a live thread's worktree in place.

7. **Automation.** Port autonomous run, autopilot and the `benny` pack to T3 workflows and `schedule_task`. Start with the multi-phase plan playbook as the pilot.
   Check: starting twice with one key makes one run. A server restart mid-run resumes without repeating a side effect. A failed agent step pauses and resumes. With T3 workflows off in Labs, the playbook asks the user to turn them on and starts no run.
   The benny workflow is merged, but its end-to-end check moves to [Later](#later). The rest of this step's open checks run in step 10.

8. **Drift checks.** Add the scheduled T3 tool check from [FEATURES.md](FEATURES.md#staying-current-with-upstream-pstack-and-t3).
   Check: removing a real tool name from a test copy of T3's list opens an issue that names the broken row.

9. **Maintainer audit.** Add a `pstack-maintain` skill as development tooling for this repository, like the scripts in `scripts/`. The skill lives in the repository's own `.agents/skills/pstack-maintain/`, which Codex, OpenCode and Antigravity read. Claude reads `.claude/skills/`, so `.claude/skills/pstack-maintain/SKILL.md` is a stub with the same name and description, and its body says to read the `.agents/skills` copy. It is a stub and not a symlink, because a Windows checkout with `core.symlinks` off turns a symlink into a text file. Both folders sit outside `upstream/` and `overrides/`, so the generator never reads them and the skill never ships in `dist`. Record the T3 Code commit the adapter was last checked against in `adapters/T3CODE`, as `upstream/UPSTREAM` records upstream's. The skill diffs upstream pstack since `upstream/UPSTREAM` and T3 Code since `adapters/T3CODE`, and sorts each change into one of these kinds:
   - a new upstream skill
   - a change to a file that `overrides/` replaces
   - a change to a file with no override that adds a Cursor-only step
   - a T3 tool added, removed, or changed in its parameters or description
   - a T3 change that may make an open check's fallback unneeded

   A tool in `adapters/t3-tools-skipped.txt` is not a new tool. When one changes its parameters or description, the report quotes the reason the skipped list gives for it, so the maintainer can check whether that reason still holds. One example is `t3_workflow`, if T3 starts offering it to threads.
   For each finding, the report names the adapter row, override or pin to change, and what the change is. The report goes on the open sync PR or the `T3 tool drift` issue, in a comment of its own, never in the PR or issue body, because `sync-upstream.yml` and `t3-tools.yml` rewrite those bodies on every run. The skill finds its earlier comment by a marker line and edits it. It reuses `sync-upstream.mjs` and `check-t3-tools.mjs`, and doesn't repeat their checks. A maintainer runs it by hand.

   Overrides hold their steps' full T3 text (decision 16), so every upstream change to an overridden file has to be carried into its override. For each such change, the skill drafts the carry: on a new branch off the sync PR's branch, it edits the override to take upstream's change, sets the pin to the new hash, runs `node scripts/generate.mjs --check`, and opens a PR against the sync branch that links the report. It never merges, and it never edits the sync branch itself. A change it can't carry without a judgment call goes in the report as an open question, not in the draft.

   `sync-upstream.yml` also posts, with no agent and no secret, one comment on the sync PR with upstream's diff of each overridden file that changed, under the override's path. It finds its earlier comment by a marker line and edits it.
   Check: a Claude thread and a Codex thread opened in this repository each list `pstack-maintain` and run it. On a test copy, one planted change of each kind appears in the report with its file and the row, override or pin to change. A planted upstream change to an overridden file gets a draft PR whose override takes the change and whose pin matches, and `generate.mjs --check` passes on it. The run leaves the current checkout's `git status` clean. The generated `dist/` has no `pstack-maintain` folder. A sync run that changes an overridden file gets one diff comment, updated in place on the next run.

10. **Live test pass.** Run every live check that steps 0 to 9 left open, in one pass. Until then, an open live check doesn't block other work. Benny's end-to-end check is not part of this pass. It is in [Later](#later).
   - Step 3: the one-provider and rerun checks, and an interrogate or arena run that picks its own seats from `~/.pstack/models.md`.
   - Step 5: the ultracode check with the parent's ultracode on. Only the off case has run.
   - Step 7: the restart, failed agent step and Labs-off checks, and one autopilot run end to end on a test repository with stacked PRs.
   - Step 7: a workflow started in a folder T3 doesn't know registers the project first.
   - Step 9: a sync run with a real upstream change to an overridden file. If upstream has none yet, this check stays open and the rest of the pass can finish.
   - [Open checks](#open-checks): each row whose result is "Not run".

   Check: each item above has a date, pass or fail, and a link in this step's PR. Each failure has a fix or a named fallback.

## Later

- Bot UI without Grok Bot, after step 7.
- Bundle deslop, an idea in [FEATURES.md](FEATURES.md#bundle-deslop).
- Benny's end-to-end check, deferred from step 7. It needs a control skill and a feature map. Run `setup-benny`, then a triage run on a test tracker issue.

## Open checks

These come from the [map](research/t3-pstack-map.md#not-verified-yet). Step 0 runs each one and fills in its result. If a check fails, the gated step uses the fallback instead of stopping. A check that can't run on the test machine is recorded as Not run with the reason, and its step uses the fallback too. Every fallback uses only what T3 already ships ([decision 6](DECISIONS.md)).

| Check | Gates | Fallback if it fails | Result |
| --- | --- | --- | --- |
| Codex in a T3 thread lists the skills from `~/.agents/skills` and gets T3's tools. | 1b for Codex | [Decision 5](DECISIONS.md) drops Codex, and step 1b skips it. | Pass, 2026-12-13, on a Windows host. A fresh Codex thread listed a test skill placed in `~/.agents/skills`. It lists T3's tools, including `delegate_task`, `watch_pull_request` and `orchestrator_capabilities`. |
| Antigravity in a T3 thread lists the skills from `~/.agents/skills` and gets T3's tools. | 1b for Antigravity | Add `antigravity` to the install's `-a` list. The `skills` CLI then links each skill into `~/.gemini/config/skills`, which Antigravity's `agy-customizations` docs name as its global skill folder. Step 1b checks that this works. | Fail, 2026-12-13, on a Windows host. A fresh Antigravity thread did not list the test skill. Its docs name `~/.gemini/config/` and the workspace `.agents/skills/` as its skill folders. It has five T3 tools directly and lists `tool_search` and `tool_call` for the rest, which the probe didn't call. Step 1b uses the fallback. |
| A `delegate_task` child on another provider can read `~/.pstack/models.md`. | 3 for cross-provider children | The parent resolves the child's role from the file and passes the provider, model and effort in `delegate_task`'s target. | Pass, 2026-12-13. A Codex child and an Antigravity child, each started by `delegate_task` from a Claude parent, printed a marker file placed at `~/.pstack/models.md`. The parent ran on the Mac host. The children and the marker file were on the Windows host. A child reads the file on its own host, so a child on another host uses the fallback. |
| `watch_pull_request` wakes a thread that ended its turn. | 4 | Babysit uses `schedule_task` to start a check-in at a fixed interval. Each check-in reads `pull_request_read` once and ends its turn. | Pass, 2026-12-11. The thread that opened PR #7 watched it and ended its turn. When the PR's check passed, T3 started a new run in that thread with no user message. |
| A T3 workflow `agent` step accepts `ultracode` in its model options. | 5 for workflow children | Heavy-role children that need ultracode run through `delegate_task`, which lists `ultracode` as a Claude option. | Pass, 2026-12-11. Workflow run `cf9de93f` ran an `agent` step with `model: {instanceId: "claudeAgent", model, options: [{id: "ultracode", value: true}]}`. The step's Claude session received the "Ultracode is on" notice. |
| `t3_thread_group` can group a `delegate_task` child. | 5's grouping | Skip grouping for delegated children, as [decision 11](DECISIONS.md) does when Labs is off. The parent lists its children's thread links in its own thread. | Pass, 2026-12-11. `t3_thread_group` put a Claude `delegate_task` child and its parent in one new group, and `t3_thread_list` shows the group on both. |
| A Claude workflow subagent can call T3 tools. Matters only when a panel mixes vendors. | 5 for mixed-vendor panels | The parent runs the Claude seats in the workflow and starts the other vendors' seats itself with `delegate_task`. | Pass, 2026-12-15, reported by the maintainer from their own T3 run. No thread link is recorded. It shows only that workflow agents can call T3 tools. Whether a child one starts reports back is the next check. |
| A `delegate_task` child started from a Claude workflow agent returns its task id, thread link and final result to the run. | 5 for seats started inside a workflow | The parent starts every delegated seat itself from its own thread, beside the workflow, and records each child. | Not run. |
| `t3_thread_search` finds a delegated child's thread. | 6 | The parent records each child's thread id from the `delegate_task` result in its own thread. Pickup reads the parent with `t3_thread_read` and follows those ids. Or pickup lists the parent's children with `t3_thread_list` and `includeSubagents`, which returns each child's `parentThreadId`. | Fail, 2026-12-11. A search for the child's exact title found nothing. The tool's description says search skips subagent threads, and a delegated child is one. Step 6 uses the fallback. |
