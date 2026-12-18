# Where pstack and T3 Code meet

Written 2026-12-08. Goal: map each pstack step that T3 Code can do better, decide how pstack reaches T3's tools, and list what is still unverified. The decisions it follows are in [DECISIONS.md](../DECISIONS.md). Nothing here is built yet. The engine and API it relies on are in [t3-workflows-api.md](t3-workflows-api.md). The earlier host survey is in [t3-code.md](t3-code.md).

## How pstack reaches T3

pstack skills use Cursor names, and one adapter maps them: `adapters/t3.md`, shipped in the `pst3-pstack-harness` skill that [PLAN.md](../PLAN.md) step 1 builds. Every skill reads it, in every provider ([decision 8](../DECISIONS.md)). This repository has no other adapter and no support outside T3 ([decision 13](../DECISIONS.md)).

`t3.md` holds three kinds of rows:

- **Base rows.** A Cursor name and the session's own tool for it, with no provider's tool named, such as `Task` to "your session's subagent tool". These cover subagents, questions, plans, file tools, paths, models and transcripts.
- **Mappings.** A pstack step and the T3 tool that does it, such as "PR status wait" to `watch_pull_request`.
- **Overrides.** A step that has to behave differently in T3, such as babysit not polling. The generator applies these to the fork's output. `upstream/pstack/` stays untouched.

A lint in `scripts/generate.mjs` checks that each tool `t3.md` names exists in T3's current tool list.

## The map

Ordered by value. "Override" marks a step where a mapping alone isn't enough.

| pstack skill or playbook | What it does today | In T3 | Kind |
| --- | --- | --- | --- |
| **Babysit**, **Shipping** | Polls GitHub with `scripts/watch-pr`, wakes with `/loop` or a watcher subagent | Register `watch_pull_request` and end the turn. Read with `pull_request_read`, diagnose with `ci_logs`, rerun flakes with `ci_rerun`, reply with `pull_request_respond`. Link each PR with `link_pull_request`. | Override. T3 forbids sleep loops and `--watch` for PR waits, so today's watcher breaks a host rule. |
| **Opening a PR** | `gh pr create` | `pull_request_create`, which links the PR to the thread | Mapping |
| **Arena**, **interrogate**, **swarm** | `Agent` subagents, `environment: "cloud"` becomes a plain worktree | A Claude workflow for the Claude seats when the thread runs ultracode. Otherwise the provider's subagent tool for a same-provider seat that doesn't edit, and `delegate_task` for another provider or for edits, with `isolation: "worktree"`, so each editing child is a visible thread on its own branch ([decision 14](../DECISIONS.md)). Seats from the models rule ([decision 2](../DECISIONS.md)). | Mapping |
| **Autonomous run**, **autopilot-full**, **autopilot-stack** | Cursor `/loop` and Automations, skipped outside Cursor | Event waits use PR watches. A single timed prompt uses `schedule_task`. Multi-stage work that must survive a restart becomes a T3 workflow, only when you ask for one. | Override for the wake-up step |
| **Session pickup**, **recall**, **show-me-your-work** audit | Read `.jsonl` transcripts for this workspace | `t3_thread_search` and `t3_thread_read` across threads, including delegated children. `t3_thread_handoff` moves a thread to a linked machine. | Mapping |
| **Pause safely**, **worktree cleanup** | `git worktree` audit script | `t3_worktree_list` and `t3_worktree_status` show which worktrees T3 manages and which thread owns each. Cleanup keeps those it doesn't own. | Mapping |
| **Teach**, **ketchup**, **statechart**, **reflect** | HTML files or text | `html_preview`, then `html_render` inline. A file only when you ask for something to share. | Mapping |
| **Visual parity**, **prototype**, `control-ui` | External browser tooling | `preview_*` for the shared browser, `device_*` for simulators. Only when the task asks for browser or device work. | Mapping |
| **make-bot-ui** | Cursor Automations webhook, skipped outside Cursor | A T3 workflow `webhook()` trigger keeps its secret in a server path, or the page launches a thread through `/mcp` | Override. Covers the Bot UI stretch goal in [FEATURES.md](../FEATURES.md). |
| **setup-pstack** | Detects models from the `Agent` tool schema | `orchestrator_capabilities` lists providers, models and options, including `ultracode` and `effort`. Setup writes `~/.pstack/models.md` with `<provider>/<model> <effort>` values ([decision 15](../DECISIONS.md)). | Override for the detect and write steps |
| Any step that needs a key or token | Ask in chat, or skip | `request_secret` | Mapping |
| **Multi-phase plan**, **autopilot-stack**, **arena**, **swarm** | No link between the threads of one run | `t3_thread_group` puts a run's threads in one sidebar group. Reuse the group that `t3_thread_list` shows for the run, or make one with a new UUID and the run's goal as its name. Delegated children don't join on their own, so the parent groups them. Skip when the Thread groups Labs setting is off. | Mapping |

Only the base rows apply to the principle skills, the writing skills (unslop, technical-writing, no-prose), tdd, architect, typescript-best-practices, why, how, sharpen, reframe and correct.

## Claude workflow or T3 workflow

The two overlap. This is the rule the adapter will state.

- **Claude workflow** (the `Workflow` tool, which ultracode turns on by default) for work you start and watch in one sitting: reviews, audits, design bakeoffs, migrations. Fast fan-out, control flow based on results, Claude models only, ends with the session.
- **T3 workflow** for work that must survive a restart, waits on PRs or people, runs on a schedule or webhook, or must never repeat a side effect. Only on an explicit request, because T3 asks agents to start workflows only when asked. [Decision 17](../DECISIONS.md) later made a playbook that ships a T3 workflow count as that request.
- **Both** when a long T3 run has heavy stages. A workflow `agent` step starts a Claude thread, and [decision 3](../DECISIONS.md) decides whether that thread gets ultracode.

When ultracode is on, pstack's fan-out skills (swarm, interrogate, arena, review) run as Claude workflows for their Claude seats. The models rule maps straight onto `agent({model, effort})`.

## Not verified yet

1. A T3 workflow `agent` step accepting `{id: "ultracode", value: true}` in its `model.options`. The T3 docs show the options format with `reasoningEffort`. `delegate_task` lists `ultracode` as a Claude option, so this is likely.
2. A Claude `Workflow` subagent calling T3 tools such as `delegate_task`. The workflow reference says workflow agents can reach the session's MCP tools, and T3 tells children not to start subagents. Matters only once panels have a non-Claude seat.
3. `watch_pull_request` waking a thread that ended its turn mid-babysit, end to end.
4. `t3_thread_search` finding a delegated child's thread for session pickup.
5. `t3_thread_group` grouping a `delegate_task` child. T3 doesn't group delegated tasks, subagents or workflow steps on its own (`docs/user/thread-sidebar.md`), and its docs don't say whether a parent can group one by hand.

Step 0 of the plan ran these on 2026-12-11. The results are in [PLAN.md](../PLAN.md#open-checks).

## Order of work

See [PLAN.md](../PLAN.md).
