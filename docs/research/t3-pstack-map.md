# Where pstack and T3 Code meet

Written 2026-12-08. Goal: map each pstack step that T3 Code can do better, decide how pstack reaches T3's tools, and record the decisions made so far. Nothing here is built yet. The engine and API it relies on are in [t3-workflows-api.md](t3-workflows-api.md). The earlier host survey is in [t3-code.md](t3-code.md).

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| 1 | Each user's providers, models and limits come from `/setup-pstack`, never from these docs or the adapter. In T3, setup reads `orchestrator_capabilities` and asks what to use and what to avoid. | Users have different providers and accounts. One place decides. |
| 2 | Panels use whatever seats setup recorded. With no second vendor, they run same-vendor seats and report that the vendor check did not run. | A panel stays useful on any single provider. |
| 3 | A provider's deep mode, such as Claude's `ultracode`, is a setup choice. The default turns it on for a child only when the parent has it on and the child's role is heavy. | Cost stays tied to an explicit opt-in. The option exists only on providers that offer it. |
| 4 | Reach T3 through one adapter file, not edits to each skill. | Skills already read their harness adapter once per session. Upstream skill text stays verbatim. |
| 5 | The first version is verified on Claude threads. Other providers work by design but stay unverified until someone runs them. | Claude is the provider available to test on. |
| 6 | Never change T3, and never depend on a T3 PR, issue or discussion landing. Use only what T3 ships. | The fork can't steer T3's roadmap. Shared-skill requests there were closed as not planned. |
| 7 | Install with `npx skills` into each provider's own skill folder, from a flat `dist` branch the generator writes. Rejected: a T3-level MCP server, `--plugin-dir` in T3 launch arguments, and a T3 `skillRoots` setting. | The goal is one install and one update command, not T3-level files. `npx skills` reaches Claude, Codex and OpenCode with no T3 change. |
| 8 | The flat install shares one copy of each skill across providers, so the adapter line chooses at run time: the Claude Code adapter in Claude Code, the Codex adapter in Codex, and `t3.md` as well when T3's tools are present. | A per-provider adapter line baked into `SKILL.md` would be wrong for every other provider reading the same file. |
| 9 | Name workflows by origin: "T3 workflow" for `~/.t3/workflows` files the T3 server runs, "Claude workflow" for Claude Code's `Workflow` tool and ultracode. Never "durable workflow". | Readers know where each one runs from its name. |
| 10 | `upstream/pstack/` stays verbatim. The generated `plugins/` trees may differ from upstream's harness output. | Fork additions, such as bundled skills and short names, live in the generator, never in upstream files. |
| 11 | Bundle skills pstack runs from other Cursor plugins, starting with `deslop` from `cursor-team-kit`, synced verbatim with their license. | They aren't Cursor-specific, and pstack's playbooks call them before each commit. |
| 12 | Put a run's threads in one T3 thread group when the Labs setting is on. Skip quietly when it's off. | The sidebar shows a run as one unit. Delegated children need the parent to group them. |
| 13 | `poteto-agent` and `comment-sicko` don't ship in the flat install. In T3, a playbook spawns them with `delegate_task` and a brief whose first line says to read `worker.md`. | The `skills` CLI installs skills only, not subagents. |

For decision 3, heavy roles are the models rule lines `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb` and `judgment and prose`. `swarm workers` and verification runs stay off. A parent reads its own setting from `inheritedOptions` in the `orchestrator_capabilities` result (inferred, not tested).

## How pstack reaches T3

pstack skills use Cursor names, and each harness adapter maps them. The plan adds `adapters/t3.md`, shipped in the `pstack-harness` skill that [PLAN.md](../PLAN.md) step 1 builds. Skills read it when the session has `orchestrator_capabilities`. Outside T3 nothing changes.

`t3.md` holds two kinds of rows:

- **Mappings.** A pstack step and the T3 tool that does it, such as "PR status wait" to `watch_pull_request`.
- **Overrides.** A step that has to behave differently in T3, such as babysit not polling. The generator applies these to the fork's output. `upstream/pstack/` stays untouched.

A lint in `scripts/generate.mjs` checks that each tool `t3.md` names exists in T3's current tool list.

## The map

Ordered by value. "Override" marks a step where a mapping alone isn't enough.

| pstack skill or playbook | What it does today | In T3 | Kind |
| --- | --- | --- | --- |
| **Babysit**, **Shipping** | Polls GitHub with `scripts/watch-pr`, wakes with `/loop` or a watcher subagent | Register `watch_pull_request` and end the turn. Read with `pull_request_read`, diagnose with `ci_logs`, rerun flakes with `ci_rerun`, reply with `pull_request_respond`. Link each PR with `link_pull_request`. | Override. T3 forbids sleep loops and `--watch` for PR waits, so today's watcher breaks a host rule. |
| **Opening a PR** | `gh pr create` | `pull_request_create`, which links the PR to the thread | Mapping |
| **Arena**, **interrogate**, **swarm** | `Agent` subagents, `environment: "cloud"` becomes a plain worktree | `delegate_task` with `isolation: "worktree"` for edits, so each child is a visible thread on its own branch. Seats from the models rule (decision 2). | Mapping |
| **Autonomous run**, **autopilot-full**, **autopilot-stack** | Cursor `/loop` and Automations, skipped outside Cursor | Event waits use PR watches. A single timed prompt uses `schedule_task`. Multi-stage work that must survive a restart becomes a T3 workflow, only when you ask for one. | Override for the wake-up step |
| **Session pickup**, **recall**, **show-me-your-work** audit | Read `.jsonl` transcripts for this workspace | `t3_thread_search` and `t3_thread_read` across threads, including delegated children. `t3_thread_handoff` moves a thread to a linked machine. | Mapping |
| **Pause safely**, **worktree cleanup** | `git worktree` audit script | `t3_worktree_list` and `t3_worktree_status` show which worktrees T3 manages and which thread owns each. Cleanup keeps those it doesn't own. | Mapping |
| **Teach**, **ketchup**, **statechart**, **reflect** | HTML files or text | `html_preview`, then `html_render` inline. A file only when you ask for something to share. | Mapping |
| **Visual parity**, **prototype**, `control-ui` | External browser tooling | `preview_*` for the shared browser, `device_*` for simulators. Only when the task asks for browser or device work. | Mapping |
| **make-bot-ui** | Cursor Automations webhook, skipped outside Cursor | A T3 workflow `webhook()` trigger keeps its secret in a server path, or the page launches a thread through `/mcp` | Override. Covers the Bot UI stretch goal in [FEATURES.md](../FEATURES.md). |
| **setup-pstack** | Detects models from the `Agent` tool schema | `orchestrator_capabilities` lists providers, models and options, including `ultracode` and `effort` | Override for the detect step |
| Any step that needs a key or token | Ask in chat, or skip | `request_secret` | Mapping |
| **Multi-phase plan**, **autopilot-stack**, **arena**, **swarm** | No link between the threads of one run | `t3_thread_group` puts a run's threads in one sidebar group. Reuse the group that `t3_thread_list` shows for the run, or make one with a new UUID and the run's goal as its name. Delegated children don't join on their own, so the parent groups them. Skip when the Thread groups Labs setting is off. | Mapping |

No change for the principle skills, the writing skills (unslop, technical-writing, no-prose), tdd, architect, typescript-best-practices, why, how, sharpen, reframe and correct.

## Claude workflow or T3 workflow

The two overlap. This is the rule the adapter will state.

- **Claude workflow** (the `Workflow` tool, which ultracode turns on by default) for work you start and watch in one sitting: reviews, audits, design bakeoffs, migrations. Fast fan-out, control flow based on results, Claude models only, ends with the session.
- **T3 workflow** for work that must survive a restart, waits on PRs or people, runs on a schedule or webhook, or must never repeat a side effect. Only on an explicit request, because T3 asks agents to start workflows only when asked.
- **Both** when a long T3 run has heavy stages. A workflow `agent` step starts a Claude thread, and decision 4 decides whether that thread gets ultracode.

When ultracode is on, pstack's fan-out skills (swarm, interrogate, arena, review) run as Claude workflows for their Claude seats. The models rule maps straight onto `agent({model, effort})`.

## Not verified yet

1. A T3 workflow `agent` step accepting `{id: "ultracode", value: true}` in its `model.options`. The T3 docs show the options format with `reasoningEffort`. `delegate_task` lists `ultracode` as a Claude option, so this is likely.
2. A Claude `Workflow` subagent calling T3 tools such as `delegate_task`. The workflow reference says workflow agents can reach the session's MCP tools, and T3 tells children not to start subagents. Matters only once panels have a non-Claude seat.
3. `watch_pull_request` waking a thread that ended its turn mid-babysit, end to end.
4. `t3_thread_search` finding a delegated child's thread for session pickup.
5. `t3_thread_group` grouping a `delegate_task` child. T3 doesn't group delegated tasks, subagents or workflow steps on its own (`docs/user/thread-sidebar.md`), and its docs don't say whether a parent can group one by hand.

Each is one short run. Run them before the matching row ships.

## Order of work

See [PLAN.md](../PLAN.md).
