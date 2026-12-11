# Plan

Goal: [pstack for T3 Code](FEATURES.md), following the [decisions](DECISIONS.md), installed with one `npx skills` command, with every Cursor-only pstack feature running on a T3 feature. Each step ends in a check that passes or fails. A step starts only after the one before it passes.

## Steps

1. **One adapter, flat `skills` output.** Write `adapters/t3.md` with the base rows: each Cursor name that `adapters/codex.md` and upstream's Claude Code adapter map, restated with no provider's tool names ([decision 8](DECISIONS.md)). Make `dist` the only output of `scripts/generate.mjs`: a flat `skills/` folder with a `pstack-harness` skill that holds the adapter, guide, README, agents and guide images. Rewrite each link that leaves a skill to point there, and point every skill's adapter line at `t3.md`. Remove the `plugins/` trees, both marketplace files, `adapters/codex.md` and the per-harness generator code ([decision 13](DECISIONS.md)). Publish to a `dist` branch, so the CLI never finds the copies under `upstream/pstack/skills`.
   Check: the generator fails on a Cursor term with no row, on any broken relative link and on a clashing skill name. `npx skills add` from the `dist` branch, run with a throwaway `HOME`, installs every skill. Claude lists them, and poteto mode reads its adapter through the link. `npx skills update -g` picks up a new commit.

2. **Add the T3 rows.** Add the mapping rows and overrides from the [map](research/t3-pstack-map.md) to `adapters/t3.md`. Add the generator lint that fails on a T3 tool name that doesn't exist.
   Check: `node scripts/generate.mjs --check` passes. A fresh T3 thread answers `poteto-help` and names T3 tools where the adapter maps them.

3. **Setup in T3.** `/setup-pstack` reads `orchestrator_capabilities`, asks the questions in [FEATURES.md](FEATURES.md#setup-asks-about-each-users-providers), and writes `~/.pstack/models.md` in the format of [decision 15](DECISIONS.md). The adapter row for the models rule points every provider at that file.
   Check: every value written is a provider and model that `orchestrator_capabilities` lists, at `xhigh` or below. On a host with one provider, panels get same-vendor seats and say so. With a second provider configured, a panel seat runs there. A rerun keeps the user's choices.

4. **PR loop.** Override babysit, shipping and opening-a-PR so PR waits use `watch_pull_request`, status uses `pull_request_read`, and CI uses `ci_logs` and `ci_rerun`. No polling loops.
   Check: on a real PR, babysit registers a watch, ends its turn, wakes on a check result, and never merges without approval.

5. **Delegation.** Run arena, interrogate and swarm seats as a Claude workflow when the thread runs ultracode. Otherwise follow [decision 14](DECISIONS.md): the provider's subagent tool for a same-provider seat that doesn't edit, and `delegate_task` for another provider or for edits, with `isolation: "worktree"`. Group the run's threads with `t3_thread_group`. Apply the deep-mode policy from setup.
   Check: one swarm run's editing children are visible threads, each on its own branch from the expected commit. A heavy-role child gets ultracode only when the parent has it on.

6. **Continuity.** Session pickup, recall and the show-me-your-work audit use `t3_thread_search` and `t3_thread_read`. Worktree cleanup keeps worktrees T3 manages for a live thread.
   Check: pickup resumes a known thread, including a delegated child. Cleanup leaves a live thread's worktree in place.

7. **Automation.** Port autonomous run, autopilot and the `benny` pack to T3 workflows and `schedule_task`. Start with the multi-phase plan playbook as the pilot.
   Check: starting twice with one key makes one run. A server restart mid-run resumes without repeating a side effect. A failed agent step pauses and resumes. With T3 workflows off in Labs, the playbook still runs in the thread.

8. **Drift checks.** Add the scheduled T3 tool check from [FEATURES.md](FEATURES.md#staying-current-with-upstream-pstack-and-t3).
   Check: removing a real tool name from a test copy of T3's list opens an issue that names the broken row.

## Later

- Bot UI without Grok Bot, after step 7.
- Bundle deslop, an idea in [FEATURES.md](FEATURES.md#bundle-deslop).

## Open checks

These come from the [map](research/t3-pstack-map.md#not-verified-yet) and gate the step named.

- A T3 workflow `agent` step accepts `ultracode` in its model options. Gates step 5 for workflow children.
- `watch_pull_request` wakes a thread that ended its turn. Gates step 4.
- `t3_thread_search` finds a delegated child's thread. Gates step 6.
- A Claude workflow subagent can call T3 tools. Matters only when a panel mixes vendors.
- `t3_thread_group` can group a `delegate_task` child. Gates step 5's grouping.
- Codex in a T3 thread lists the skills from `~/.agents/skills` and gets T3's tools. Gates step 1 for Codex, and shows whether the base rows read right outside Claude. Codex is on for the test machine as of 2026-12-11, so this can run.
- A `delegate_task` child on another provider can read `~/.pstack/models.md`. Gates step 3 for cross-provider children.
