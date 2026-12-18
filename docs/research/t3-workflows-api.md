# How T3 Code runs workflows, and how you reach them

Checked 2026-12-07 against t3code `7fe2ee3` (main) and the installed CLI `v0.1.15-nightly.20261207.5864`. Paths are in the [t3code repository](https://github.com/pingdotgg/t3code). This page explains the moving parts. [DECISIONS.md](../DECISIONS.md) holds the pstack decisions that depend on them.

## Two things called "workflow"

T3 shows two unrelated kinds of workflow, and pstack has to keep them apart.

| | T3 workflow | Claude workflow |
| --- | --- | --- |
| Lives in | `~/.t3/workflows/*.ts`, or the folder in `T3CODE_WORKFLOWS` | A `.js` script that Claude Code's `Workflow` tool writes in the session |
| Runs on | The T3 server, on Effect's `effect/workflow` engine | The provider process, inside one thread |
| Survives a restart | Yes. Each step's result sits in the server's SQLite journal | No |
| API | `T3.workflow`, `step`, `agent`, `ask`, `Effect.all` | `agent()`, `parallel()`, `pipeline()`, `phase()` |
| T3's part | Loads, runs, schedules and shows it | Renders its progress in the thread (`orchestration-v2/Adapters/claudeWorkflowProgress.ts`) and stops it with `t3_workflow_stop` |
| Turned on by | Settings, Labs, Workflows (`"workflowsEnabled": true`) | The user asking for a workflow in a Claude thread |

The rest of this page covers T3 workflows.

## The picture

```mermaid
flowchart LR
  subgraph clients[Clients]
    web[Web and desktop app]
    cli["t3 CLI on the host"]
    outside["Outside agents<br/>Claude Code, Codex, ChatGPT"]
    hook[Webhook senders]
  end

  subgraph server[T3 server]
    ws["WebSocket RPC<br/>effect/rpc"]
    mcp["/mcp endpoint<br/>t3_workflow, t3_thread_*"]
    http["Hook routes<br/>secret in the path"]
    svc[Workflows service]
    engine["Workflow engine<br/>replays the body"]
    journal[("SQLite journal<br/>runs, steps, store")]
    loader["File loader<br/>watches ~/.t3/workflows"]
    triggers["Triggers<br/>every, daily, issues, PRs"]
  end

  subgraph work[Work a run starts]
    threads["Agent threads<br/>Claude, Codex, OpenCode"]
    trackers["Issue tracker and git host"]
    people["Questions in Needs you"]
  end

  web --> ws --> svc
  cli --> mcp
  outside --> mcp
  mcp --> svc
  hook --> http --> svc
  triggers --> svc
  loader --> engine
  svc --> engine
  engine <--> journal
  engine --> threads
  engine --> trackers
  engine --> people
```

## The ways in

All of them land on one `Workflows` service (`apps/server/src/workflows/Workflows.ts`). It exposes `start`, `signal`, `answer`, `withdraw`, `resume`, `cancel`, `get`, `list`, `about`, `stored`, `storeSet` and `storeDelete`. Each client below is a different transport and permission check in front of it.

| Client | Transport | Auth | Notes |
| --- | --- | --- | --- |
| Web and desktop app | WebSocket, `effect/rpc` (`apps/server/src/ws.ts`) | The app's session | Internal API. The Workflows page streams run lists from it. Not documented for outside use. |
| `t3` CLI | MCP over HTTP to `<origin>/mcp` | Mints a full-access session for itself, revokes it on exit | Reads the live server's origin from `~/.t3/userdata/server-runtime.json`. Every `t3 workflow` subcommand is one `t3_workflow` tool call (`apps/server/src/cli/workflow.ts`, `cli/thread.ts`). Fails if the server is not running. |
| Outside agents | Same `/mcp` endpoint | OAuth, or a pairing code from `t3 auth pairing create` | Workflow actions need Full access. Can subscribe to workflow events over MCP Events. [Outside agents](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md) |
| An agent inside a T3 thread | Its own MCP tools, then the CLI | The thread's session | `t3_workflow` is hidden from threads (`EnabledWhen: hiddenFromThreads` in `mcp/toolkits/workflow/tools.ts`). An agent in a thread starts or reads runs by running `t3 workflow ...` in its shell. |
| Webhooks | Plain HTTP POST to a hook path | The secret inside the path | `t3 workflow hooks` prints the paths. Retries with a delivery header start no second run. Bodies over 1 MiB and more than 60 runs a minute are refused. |
| Triggers | In-process | None | `every`, `daily`, `issues.opened`, `pullRequests.opened`. Tracker triggers poll about once a minute. |

So the CLI and outside agents use the same API. If a script works with `t3 workflow`, an MCP client can make the same call.

### CLI to MCP mapping

`t3_workflow` takes an `action` and the fields that action needs.

| CLI | `t3_workflow` call |
| --- | --- |
| `t3 workflow start <name> --input '<json>' --key <k>` | `{action: "start", workflow, input, idempotencyKey}` |
| `t3 workflow list [--status s] [--tag t] [--subject u]` | `{action: "list", status, tag, subject}` |
| `t3 workflow show <run>` | `{action: "read", runId}` returns the run and its steps |
| `t3 workflow resume <run>` | `{action: "resume", runId}` |
| `t3 workflow cancel <run> --reason r` | `{action: "cancel", runId, reason}` |
| `t3 workflow questions [--kind k]` | `{action: "questions", kind}` |
| `t3 workflow signal '<json>' --run <id> --wait <name>` | `{action: "signal", runId, wait, value, signalId}` |
| `t3 workflow signal '<json>' --workflow <n> --channel <c>` | `{action: "signal", workflow, channel, value}` |
| `t3 workflow withdraw --run <id> --wait <name>` | `{action: "withdraw", runId, wait, reason}` |
| `t3 workflow hooks` | `{action: "hooks"}` |
| `t3 workflow store list / set / delete` | `store`, `store_set`, `store_delete` with `key` and `value` |

Add `--json` to any CLI command to get the tool's result as JSON.

## What a run is

A definition is a `(name, version)` pair registered by `T3.workflow(name, options, body)` in a file the loader picked up. A run is one execution of a definition, named by its key. Starting again with the same key returns the same run, across versions.

The engine runs the body from the top every time the run wakes up. Each named primitive (`step`, `agent`, `ask`, `wait`, `sleep`, `invoke`, `pullRequests.wait`) looks up its name in the journal. A stored result comes back without running again. A missing one runs and gets stored. That is why the body must be deterministic between calls, why every name must be unique in the run, and why a changed body needs a new `version` while old runs finish.

```mermaid
stateDiagram-v2
  [*] --> running: start, trigger, webhook, invoke
  running --> waiting: agent, ask, wait, sleep, PR wait, pool queue
  waiting --> running: agent done, answer, signal, timeout
  running --> paused: step or agent failed
  paused --> running: resume, or resumeAfter for code steps
  running --> completed: body returned
  running --> stopped: stop(reason)
  running --> skipped: skip(reason)
  running --> cancelled: cancel
  waiting --> cancelled: cancel
  paused --> cancelled: cancel
```

`onEnd` runs once after completed, stopped, skipped or cancelled. It does not run on pause. A paused code step retries itself after 5, 20 and 80 minutes. A paused agent step waits for a person.

## What a body can do

Globals are `T3`, `Effect`, `Schema`, `Option`, `Duration` and `Schedule`. Never import `effect`.

| Need | Call | Where |
| --- | --- | --- |
| Run code once and keep the result | `step(name, {returns, retry?}, effect)`, or `step.try` to get failure as data | Body |
| Run an agent in a T3 thread | `agent(name, {brief, project or thread, returns?, model?, workspace?, environment?, timeout?, quiet?})`, or `agent.try` | Body |
| Ask a person | `ask(name, {title, choices, kind?, timeout?})` returns `Option<{choice, reason?}>` | Body |
| Wait for an outside event | `wait(name, {returns, timeout?, channel?})`, woken by `signal` | Body |
| Wait on a PR | `pullRequests.wait(name, pr, {until: "checks" or "merged" or "closed"})` | Body |
| Sleep for days | `sleep(name, "2 days")` | Body |
| Run steps side by side | `Effect.all([...], {concurrency: n})` | Body |
| Call another workflow and wait | `invoke(name, definition, payload)` | Body |
| Start another workflow and move on | `start(definition, payload, {key})` | `step` or `onEnd` |
| Cap concurrent work | `within(pool, {limit}, body)`, or `concurrency: n` on the definition | Body |
| Keep state between runs | `store.entry(key, Schema)`, `store.transaction` | `step` or `onEnd` |
| Read and write issues and PRs | `issues.*`, `pullRequests.*` | `step` or `onEnd` |
| End on purpose | `stop(reason)`, `skip(reason)` | Body |

An `agent` step opens an ordinary thread, hidden from the sidebar, on the provider and model you pass or the project default. The step finishes when the agent submits data that fits `returns`, or when its turn ends if there is no `returns`. Use a `worktree` workspace whenever two agents may edit one repo at once. The full reference is the [t3-workflows skill](https://github.com/pingdotgg/t3code/blob/main/skills/t3-workflows/SKILL.md).

## A minimal round trip

```ts
// ~/.t3/workflows/hello.ts
const { workflow, agent, ask, stop, title } = T3;

workflow(
  "hello",
  { version: 1, payload: Schema.Struct({ project: Schema.String }) },
  Effect.fn(function* ({ project }) {
    yield* title("Hello");
    const read = yield* agent("summarize", {
      project,
      brief: "Summarize this repository in three sentences. Change nothing.",
      returns: Schema.Struct({ summary: Schema.String }),
    });
    const ok = yield* ask("keep", { title: read.value.summary, choices: ["keep", "drop"] });
    if (Option.isNone(ok) || ok.value.choice === "drop") return yield* stop("dropped");
    return read.value;
  }),
);
```

```sh
t3 workflow start hello --input '{"project":"."}' --key hello/1 --json
t3 workflow questions                       # shows the "keep" question
t3 workflow signal '{"choice":"keep"}' --run <run> --wait keep
t3 workflow show <run>                      # completed, with the summary as its result
```

Not run on this host. On 2026-12-07 `t3 workflow list` returned no runs and `~/.t3/workflows/` was empty.

## What this means for pstack

- **The playbooks use neither kind today.** They fan out with subagents inside the thread, and that work dies with the thread. A T3 workflow version of a playbook would be a `.ts` file in `~/.t3/workflows/`, not a change to a skill.
- **A thread can start a T3 workflow run, but only through the shell.** pstack in a T3 thread would call `t3 workflow start ...` and then read the run with `t3 workflow show --json`. No MCP tool is offered to the thread for it.
- **Agent steps start without a pstack skill loaded.** Each `agent` step gets only its `brief` and project. Its brief has to name the skill to run, such as `/pst3-poteto-mode`, the same way a subagent kickoff does. The `npx skills` install makes the skill available to every provider.
- **Keys keep restarts safe.** Derive the key from the task, such as `plan/<issue>/`, so a second start returns the running plan instead of a duplicate.
- **The host has to stay up.** Runs only advance while the server that started them is online.

These feed step 7 of the [plan](../PLAN.md), the T3 workflow pilot.
