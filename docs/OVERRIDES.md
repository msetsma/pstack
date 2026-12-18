# Overrides

Each file in `overrides/` replaces the upstream file at the same path. This page says what each one changes and why. `scripts/map.mjs` shows each summary above that file's diff, and its test fails when an override has no section here. When you change an override, update its section.

## automations/benny/FOR_AGENTS.md

Why: upstream's intent doc describes two Cursor Automations on a Slack channel. In T3 benny is one T3 workflow on the project's tracker issues.

- Restates the intent for tracker issues: one run per new issue, triage then repro, one comment per half, posted by the run.
- Moves user configuration to `.agents/benny/`, and sends the agent to `setup-benny` and the adapter's benny section.

## automations/benny/README.md

Why: upstream's setup steps point Cursor at the pack and enable a Cursor plugin.

- Sets benny up in T3: turn on workflows, ask the agent to set it up, keep configuration in `.agents/benny/`, and test with a harmless issue.

## automations/benny/skills/setup-benny/SKILL.md

Why: upstream copies the pack into `.cursor/automations/`, enables pstack in `.cursor/settings.json`, and creates two Cursor Automations with `/automate`. None of these exist in T3.

- Checks that T3 workflows are on and that pstack is installed globally, in place of the copy and the project-scoped plugin.
- Keeps configuration in `.agents/benny/`, with no `slack` section, and asks for report labels and T3 models in place of Slack channels and Cursor slugs.
- Installs `t3-workflows/pstack-benny.ts` as `~/.t3/workflows/pstack-benny-<repo>.ts` and fills its `SETUP`, in place of `/automate`.
- Replaces the Slack thread-safety test with an issue test: one run, at most one comment per half, and no agent writes.

## skills/arena/SKILL.md

Why: upstream starts its runners and judge with Cursor's `Task` tool and reads Cursor's models rule.

- Reads `arena runners` and `arena cross-judge pool` from `~/.pstack/models.md`, not `~/.cursor/rules/pstack-models.mdc`.
- Resolves each runner and the judge with Seats step 2 of the T3 adapter. This replaces upstream's slug fallbacks and its family rules by prefix.
- A runner writes its candidate, so it gets its own worktree from the Seats section. Every runner starts from a named SHA and creates its own branch.
- Starts every runner before waiting on any, as the Seats section says, and notes each runner's thread link. Upstream spawns them in one message with `run_in_background`.
- The judge's vendor goes by the model's maker, so an Antigravity seat on a Claude model counts as Claude.

## skills/interrogate/SKILL.md

Why: upstream copies uncommitted changes into each adversary's worktree. A T3 worktree starts at the current commit and leaves them out.

- Reads `interrogate reviewers` from `~/.pstack/models.md`.
- Adds a script that snapshots the scope into a commit at `refs/pstack/scratch/<id>`, with a temporary index. It never touches your branch, index or working tree. It reports dirty submodules as not covered.
- Each adversary creates its own branch from the snapshot SHA and checks that `HEAD` matches it.
- Adds cleanup: delete the snapshot ref and each adversary branch once its worktree is free, and tell the user which branches remain.

## skills/poteto-mode/playbooks/autonomous-run.md

Why: upstream wakes the run with Cursor's `/loop` and a watcher subagent. T3 wakes a thread itself, and its wakes survive a server restart, so the run needs no T3 workflow (decision 17 applies only to a playbook that ships one).

- Replaces step 2's wake mechanism: `watch_pull_request` for a PR, the `delegate_task` result's wait for a child, `t3_background_wait` for a background command, and `schedule_task` for any other event and the heartbeat.
- Bans sleep loops, `--watch` flags, watcher subagents and `task_status` polls.
- Without those tools, keeps working in the turn and says that nothing will wake the run.
- Adds step 7: unwatch each PR and delete each heartbeat when the run ends.

## skills/poteto-mode/playbooks/autopilot-full.md

Why: upstream runs each owner as a Cursor cloud agent and audits them with an hourly `/loop`. In T3 the whole playbook runs as a T3 workflow, which survives a restart, waits on PRs and people, and pauses on a stuck agent.

- Runs the playbook as the `pstack-autopilot` T3 workflow from `t3-workflows/` with `mode: "full"`, by decision 17. The run is the root: it asks for the go, starts one owner per PR in its own worktree, has a separate verifier check each head, loops blockers back to the owner, and has the owner merge what cleared.
- Step 1's operator-kept PRs go in as `operatorGated`, and stop at merge-ready.
- Owners are agents in their own worktrees, not cloud agents. Their decision trail lives in their branch or thread, since the run is the root's store.
- The engine replaces step 6's hourly audit: time and idle limits, and a pause for each stuck or failed agent.
- `t3 workflow cancel` is step 7's stop.

## skills/poteto-mode/playbooks/autopilot-stack.md

Why: it runs autopilot-full without merging, so in T3 it starts the same workflow.

- Starts `pstack-autopilot` with `mode: "stack"`. Nothing merges, each PR stops at verified, and an item that depends on one other item branches from it.
- The no-merge rule reaches every agent through its brief, since there are no loop ticks.

## skills/poteto-mode/playbooks/babysit.md

Why: upstream waits for a PR with a polling watcher. T3 wakes the thread when a check or review changes.

- Reads status, checks and review threads with `pull_request_read`, logs with `ci_logs`, and reruns a flake with `ci_rerun`.
- Defines merge-ready. Reads the review decision with `gh` or `origin`, because `pull_request_read` doesn't report it.
- Waits with `watch_pull_request`, then ends the turn. Falls back to `schedule_task`, then to a report and a stop.
- Bans sleep loops, `--watch` flags and watcher subagents. The `watch-pr` script runs only with `--status-only`.
- Replies to review threads with `pull_request_respond`. Unwatches and deletes check-ins when the babysit ends.
- Never merges or arms auto-merge.

## skills/poteto-mode/playbooks/multi-phase-plan.md

Why: upstream ends at the plan, and a Cursor run that carries it on dies with the chat. In T3 the plan can run as a T3 workflow, which survives a restart and waits for the operator's go and each merge.

- Adds step 6: once step 1 says a plan is needed, run the plan as the `pstack-multi-phase-plan` T3 workflow from `t3-workflows/`, which ships in the harness skill. The user doesn't ask for it (decision 17).
- Starts it as the adapter's Workflows section says, which needs T3 workflows on and never falls back to the thread. It names the planner and builder roles and the key `plan/<slug>/`, so a second start returns the same run.
- The workflow plans, asks for the go, builds each PR in its own worktree once the PRs it depends on merge, and never merges.

## skills/poteto-mode/playbooks/opening-a-pr.md

Why: upstream opens a PR "through the run's PR tool", which in Cursor is its built-in PR tool. The override names T3's PR tool in place.

- Names `pull_request_create` as T3's PR tool, with `base` for a stacked PR and `head` for a branch in another worktree.
- Links a PR opened any other way with `link_pull_request`.

## skills/poteto-mode/playbooks/session-pickup.md

Why: upstream finds the prior session in Cursor's local transcript files.

- Finds the prior trail in this project's T3 threads: `t3_thread_read` by id, or `t3_thread_list` with `includeSubagents: true`, paged to the end. `t3_thread_search` only ranks candidates.
- Says how to find delegated and subagent children, including children on another host.
- Reads the commands a thread ran with `view: "activity"`, and says how to page it to the start.

## skills/poteto-mode/playbooks/shipping.md

Why: upstream merges with `gh` or `origin` and waits with a polling script.

- Reads with `pull_request_read`, and merges with `pull_request_merge` and `expectedHeadSha` set to the head the verdict covers.
- Changes a base with `gh` or `origin`, because `pull_request_update` can't, then confirms it with a read.
- Merges only after the user approves landing in this session. A babysit, an autopilot tick or a green check is not approval.
- Never passes `auto` to `pull_request_merge`, because auto-merge lands heads that no verdict covers.
- Waits with `watch_pull_request`, then ends the turn. Falls back to `schedule_task`. Bans sleep loops, `--watch` and `/loop`.

## skills/poteto-mode/playbooks/worktree-cleanup.md

Why: upstream's audit sees only Cursor chats, and it removes worktrees with `--force` and `rm -rf`.

- Runs the bundled `worktree-audit.sh` with the repo named, and reads paths from `git worktree list --porcelain -z`.
- Builds a map of which T3 threads use each worktree, and defines a live thread. Never removes a worktree a live thread uses.
- Compares paths in one canonical form, because T3 gives backslash paths on Windows and git gives forward slashes.
- Removes only clean worktrees. Leaves `wip` and `scratch` worktrees to the user, and records each candidate's HEAD, branch and files first.
- Checks each path again right before removing it. Never uses `--force` or `rm -rf`.

## skills/poteto-mode/scripts/worktree-audit.sh

Why: upstream splits `git worktree list` output on spaces, so a path with a space breaks.

- Reads worktree paths NUL-terminated from `git worktree list --porcelain -z`.
- Searches transcripts with `rg -0 -F` and `xargs -0`, so paths match literally and stay whole.

## skills/recall/SKILL.md

Why: upstream reads Cursor's transcript files under `~/.cursor/projects/`.

- Your chat history is this project's T3 threads. Lists them all with `t3_thread_list`, paged to the end, and keeps those updated in the window.
- Gives each subagent a slice of threads by id. `t3_thread_search` only ranks, and never drops a thread.
- Reads the commands a thread ran with `view: "activity"`.
- Cites a thread by its `link`, not a transcript UUID.

## skills/setup-pstack/SKILL.md

Why: upstream writes a Cursor rule from the slugs Cursor's `Task` tool accepts. T3 runs several providers, and all of them read one file.

- Detects providers, models and effort options with `orchestrator_capabilities`, and keeps providers that can run a child task.
- Writes `~/.pstack/models.md` with `<provider>/<model> <effort>` values, not `~/.cursor/rules/pstack-models.mdc`.
- Converts a models rule from an earlier Cursor, Claude or Codex install. When more than one exists, it asks which to start from. This replaces upstream's migrations of old slugs.
- Asks which providers to use and avoid, the budget, and how children get deep mode (`ultracode`).
- Sets defaults by model family and maps each family to a provider in use. Says what a panel does when a family has none.
- Offers the verification skills by reading their `SKILL.md`, not by slash command.

## skills/show-me-your-work/SKILL.md

Why: the end-of-run audit reads Cursor's transcript.

- Reads this run's T3 thread, and each delegated child's, in the `activity` view.
- The reviewer on another vendor's model reads those threads, not a transcript.

## skills/swarm/SKILL.md

Why: upstream starts cloud workers with Cursor's `Task` tool.

- Reads `swarm workers` from `~/.pstack/models.md`, and resolves it with Seats step 2 of the T3 adapter.
- Starts every worker before waiting on any, as the Seats section says. A worker that writes or checks out SHAs gets its own worktree. A worker that only reads doesn't.
- Names an exact base SHA in each brief. Each writer creates its own branch from it.
