# Running pstack in T3 Code

Reviewed 2026-12-06 against the installed T3 CLI, the tools exposed to this Codex thread, and T3's public documentation.

Explore the [playbook flowcharts and principle map](../diagrams/index.html).

## Decisions

Keep the provider packages as the entry points. This thread loaded `$pstack:poteto-mode` from the Codex plugin cache. T3 documents installing skill files into provider skill directories and managing their visibility in T3. A plugin is one distribution option. We found no documented T3 marketplace that installs one namespaced pstack bundle across providers. A shared source tree can still generate both packages. Check skill discovery and bundled file resolution in a fresh thread for each supported provider before changing distribution. [Skills settings](https://t3.codes/docs/tools) · [T3 workflow skill installation](https://t3.codes/docs/workflows)

Give pstack a T3-specific execution path when the host exposes the corresponding tools. A standalone Codex instruction to skip PR watching or collapse a review panel to one vendor would discard capabilities available here. The parent owns routing. It must pass each child a self-contained brief and files that the child can read on its target environment. [Delegation](https://github.com/pingdotgg/t3code/blob/main/docs/user/subagents.md) · [Host routing rules](https://github.com/pingdotgg/t3code/blob/main/packages/provider-core/src/server/orchestrationInstructions.ts)

## Durable workflows

The server loads versioned TypeScript definitions from `~/.t3/workflows/` or `T3CODE_WORKFLOWS` when Workflows is enabled in Labs. Define a named workflow with `T3.workflow`. Use named `step` and `agent` calls for work, `Effect.all` for concurrent branches, and `ask` for a decision. Sequence steps in the workflow function. The proposed `phase()`, `parallel()`, and `pipeline()` are unsuitable as the contract for this implementation. [Authoring reference](https://github.com/pingdotgg/t3code/blob/main/skills/t3-workflows/SKILL.md)

Start a named definition with `t3 workflow start <name> --input <json> --key <key>`. Track its run in the Workflows view or with `t3 workflow show <run>`. Completed steps have checkpoints. A failed agent step can pause for resume. Give external writes idempotency keys or reconcile the destination before retrying. Keep old definition versions available for unfinished runs. Agent steps use the target provider account. Cap fan-out and record actual provider usage before estimating the cost of a playbook. The host must be online to advance runs. [Workflow lifecycle](https://t3.codes/docs/workflows) · [Provider accounts](https://github.com/pingdotgg/t3code/blob/main/docs/user/README.md)

This host instructs agents to use a workflow only when asked. A request to run a workflow can leave the choice of playbook to pstack. Invoking generic poteto mode alone does not convey that request. Keep ordinary playbook routing available when Workflows is disabled. [Orchestration instructions](https://github.com/pingdotgg/t3code/blob/main/packages/provider-core/src/server/orchestrationInstructions.ts)

## Capabilities by playbook

| Playbook or task | T3 integration and operating conditions |
| --- | --- |
| Arena, interrogate, swarm | Discover eligible providers, models and options with `orchestrator_capabilities`. This environment advertised Codex, Claude and OpenCode as cross-provider child targets. Verify the model behind each seat before claiming vendor diversity. Use `delegate_task` for those seats, background work or an isolated checkout. Follow the returned continuation. Report unavailable requested models. [Delegation](https://github.com/pingdotgg/t3code/blob/main/docs/user/subagents.md) |
| Concurrent edits, pickup, recall | A delegated child with `isolation: "worktree"` receives committed parent state. A separate top-level worktree thread requires a request for a new thread. Search and read threads for context. Use environment links and handoff when the user wants the same thread on another machine. A worktree supplies checkout isolation on its host. [Host routing rules](https://github.com/pingdotgg/t3code/blob/main/packages/provider-core/src/server/orchestrationInstructions.ts) |
| Babysit and shipping | Link each PR, inspect its checks and reviews, diagnose CI failures with `ci_logs`, and rerun appropriate checks with `ci_rerun`. The parent registers `watch_pull_request` when it needs a wake-up. Preserve the playbook's merge authorization. [Source control](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md) |
| Overnight tasks and Benny | Schedule a single prompt with `schedule_task`. Consider a durable workflow for multistage work with persisted progress. Check the host's uptime, trigger, delivery and provider access before claiming parity with a specific Cursor automation. [Scheduling](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md) · [Workflow triggers](https://t3.codes/docs/workflows) |
| Teach, ketchup, statechart | Pass HTML to `html_preview`, then display it with `html_render`. Export an actual file when the request is for a shareable asset. [Visual replies](https://github.com/pingdotgg/t3code/blob/main/docs/user/html-renders.md) |
| Visual parity and verification | For requested browser work, inspect `preview_status` and use the shared browser. For device work, discover an available device before promising a run. For ordinary code verification, drive the project's existing checks. [Browser](https://github.com/pingdotgg/t3code/blob/main/docs/user/browser.md) · [Devices](https://github.com/pingdotgg/t3code/blob/main/docs/user/devices.md) |
| Credentials needed for a task | Use `request_secret` when only the user can supply the value. Keep the value out of prompts, child briefs and reports. [Secret handling](https://github.com/pingdotgg/t3code/blob/main/docs/user/secrets.md) |

## Evidence on this host

- The installed CLI reported `v0.1.15-nightly.20261206.5812`. Labs Workflows was enabled. The CLI exposed start, show, resume, signal and cancel, and the server answered the read-only workflow list request. This review did not execute a workflow or measure its cost.
- The live tool catalog included delegates, thread search/read/handoff, environment links, PR watches, CI tools, scheduling, HTML rendering, browser/device tools and secret requests. Tool discovery establishes availability. End-to-end behavior, including Claude skill discovery and workflow recovery, remains an implementation acceptance check.
- `node scripts/generate.mjs --check` passed for the existing provider packages. The [implementation plan](../PLAN.md) specifies the checks for the T3 integration.
