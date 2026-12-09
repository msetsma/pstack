# Decisions

These decisions shape how pstack runs on T3 Code. [FEATURES.md](FEATURES.md) says what users get, [PLAN.md](PLAN.md) orders the work, and the [pstack and T3 map](research/t3-pstack-map.md) maps each skill to T3's tools. Change a decision here first, then update those pages.

Facts about one user's setup, such as which providers they pay for, don't belong here. `/setup-pstack` asks for them and writes them to that user's config.

| # | Decision | Why |
| --- | --- | --- |
| 1 | Each user's providers, models and limits come from `/setup-pstack`, never from these docs or the adapter. In T3, setup reads `orchestrator_capabilities` and asks what to use and what to avoid. | Users have different providers and accounts. One place decides. |
| 2 | Panels use whatever seats setup recorded. With no second vendor, they run same-vendor seats and report that the vendor check did not run. | A panel stays useful on any single provider. |
| 3 | A provider's deep mode, such as Claude's `ultracode`, is a setup choice. The default turns it on for a child only when the parent has it on and the child's role is heavy. | Cost stays tied to an explicit opt-in. The option exists only on providers that offer it. |
| 4 | Reach T3 through one adapter file, `adapters/t3.md`. It maps pstack steps to T3 tools, and it lists overrides for the few steps that must behave differently in T3, which the generator applies to its output. | Skills already read their harness adapter once per session. Upstream skill text stays verbatim. |
| 5 | The first version is verified on Claude threads. Other providers work by design but stay unverified until someone runs them. | Claude is the provider available to test on. |
| 6 | Never change T3, and never depend on a T3 PR, issue or discussion landing. Use only what T3 ships. | The fork can't steer T3's roadmap. Shared-skill requests there were closed as not planned. |
| 7 | Install with `npx skills` into each provider's own skill folder, from a flat `dist` branch the generator writes. Rejected: a T3-level MCP server, `--plugin-dir` in T3 launch arguments, and a T3 `skillRoots` setting. | The goal is one install and one update command, not T3-level files. `npx skills` reaches Claude, Codex and OpenCode with no T3 change. |
| 8 | The flat install shares one copy of each skill across providers, so the adapter line chooses at run time: the Claude Code adapter in Claude Code, the Codex adapter in Codex, and `t3.md` as well when T3's tools are present. | A per-provider adapter line baked into `SKILL.md` would be wrong for every other provider reading the same file. |
| 9 | Name workflows by origin: "T3 workflow" for `~/.t3/workflows` files the T3 server runs, "Claude workflow" for Claude Code's `Workflow` tool and ultracode. Never "durable workflow". | Readers know where each one runs from its name. |
| 10 | `upstream/pstack/` stays verbatim. The generated `plugins/` trees may differ from upstream's harness output. | Fork additions, such as bundled skills and short names, live in the generator, never in upstream files. |
| 11 | Put a run's threads in one T3 thread group when the Labs setting is on. Skip quietly when it's off. | The sidebar shows a run as one unit. Delegated children need the parent to group them. |
| 12 | `poteto-agent` and `comment-sicko` don't ship in the flat install. In T3, a playbook spawns them with `delegate_task` and a brief whose first line says to read `worker.md`. | The `skills` CLI installs skills only, not subagents. |

For decision 3, heavy roles are the models rule lines `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb` and `judgment and prose`. `swarm workers` and verification runs stay off. A parent reads its own setting from `inheritedOptions` in the `orchestrator_capabilities` result (inferred, not tested).
