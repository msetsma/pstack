# Planned features

Status: planned. No work has started.

Decisions (2026-12-06):

- Feature 2, the T3 Code edition, is the priority. Feature 1 is dropped unless the research shows that T3 Code still needs native Claude Code or Codex skill text.
- If T3 Code can load pstack without the Claude Code and Codex plugins, the T3 Code edition replaces them.
- `poteto-mode` may start workflows on its own.

## 1. Native skill text for each harness (dropped)

Dropped on 2026-12-06 in favor of feature 2. Kept for reference in case the T3 Code research shows that the provider plugins are still needed.

### Goal

Each generated plugin reads as if it were written for its harness. No Cursor terms remain in the skill text, and the agent does not have to translate names at runtime.

### Today

- The generator copies upstream skill text unchanged.
- It adds one line after the H1 of 23 skills: "In <harness>, read the <harness> adapter once per session before you follow this skill."
- The agent reads `docs/harness/<harness>.md` and maps each Cursor name while it works. Examples: `Task` to `Agent` or `spawn_agent`, `generalPurpose` to `general-purpose`, `~/.cursor/rules/pstack-models.mdc` to `~/.claude/rules/pstack-models.md`.
- Costs: an extra file read each session, agents that sometimes miss a mapping, and skills that look foreign to the harness.

### Proposed change

- Rewrite the skill text at build time, one rule set per harness. Example rules:
  - Claude Code: `Task` becomes `Agent`. `AskQuestion` becomes `AskUserQuestion`. `subagent_type: generalPurpose` becomes `subagent_type: "general-purpose"`. `/poteto-mode` becomes `/pstack:poteto-mode`.
  - Codex: `Task` becomes `spawn_agent` and `wait_agent`. A todo list becomes `update_plan`. `/poteto-mode` becomes `$poteto-mode`. The `.cursor/rules/` and `.cursor/skills/` paths become their Codex equivalents.
- Remove the adapter line from the skills. Delete each adapter, or keep a short one only for rules that text replacement cannot express.
- Replace the "adapter has a row for every term" lint with "no Cursor term is left in the generated output". The build fails when upstream adds a term that no rule covers.

### Design questions

- Many mappings are not one-word swaps:
  - Subagent fields change shape. `readonly: true` becomes a different `subagent_type` plus a line in the brief. `environment: "cloud"` becomes a worktree.
  - Model slugs become a `model` and `effort` pair.
  - Steps that need Cursor-only features (Bugbot, Automations, cloud agents) need their own rules.
  
  Decide which of these become phrase-level rewrites and which become rewritten sections.
- Plain English words such as "Task" or "todo list" can also be ordinary prose. Rules must match the term in context (backticks, tool-call shapes) so they do not mangle prose.
- The Claude Code plugin stops being byte-identical to upstream's `harness/pstack/claude-code/`. Replace that check with snapshot tests of the rewrite rules, plus a rendered diff in every sync PR.
- Upstream rewording can make a rule stop matching. The "no Cursor term left" lint catches this. Decide whether a sync PR that fails the lint still opens. Today's sync workflow opens it and puts the failure in the PR body.

### Done when

- The generated plugins contain no Cursor tool names, field names, paths, or slugs.
- No skill tells the agent to read an adapter.
- The Claude Code and Codex smoke tests from the README still pass: the skills list, `poteto-help` answers, and the `comment-sicko` subagent spawns.

## 2. T3 Code edition

### Goal

The main reason for this repository is to give pstack a T3 Code spin. T3 Code is the user's main harness. It has its own skills and a workflow feature, and pstack should use them natively, not run as a Claude Code or Codex plugin that happens to load inside T3 Code.

### Research first

Do not build until these questions are answered. The answers go in `docs/research/t3-code.md`.

Priority order. The user uses all of T3 Code, so the research covers all of it, in this order:

1. Workflows. They are the most complex part and matter most.
2. General integration with the T3 Code system: skills, threads, delegation, and how pstack runs inside T3 Code at all.
3. The rest of the list below.

Questions that decide the shape of the work:

- **Is a provider plugin needed?** T3 Code runs Claude Code and Codex underneath. Find out whether T3 Code can give skills to those providers itself, or whether a Claude Code or Codex plugin is still needed to load pstack's skills. If no provider plugin is needed, the T3 Code edition replaces `plugins/claude-code/` and `plugins/codex/`, and the adapters go with them.
- **Can a skill start a workflow?** T3 Code allows the Workflow tool when "the user invoked a skill or slash command whose instructions tell you to call Workflow". Confirm that a `poteto-mode` instruction to start a workflow meets that rule, including when `poteto-mode` picks the playbook itself.

1. **Skills.** How T3 Code finds, packages, and invokes skills. File format, install paths, and namespacing. Whether a plugin or marketplace mechanism exists, or skills come only from the underlying provider (Claude Code or Codex).
2. **Workflows.** How the workflow feature works: script format, the `agent()`, `parallel()`, `pipeline()` and `phase()` APIs, saved and named workflows, resume, and costs. Find where saved workflows live and how a user runs one by name.
3. **Cross-provider delegation.** How `delegate_task` and `orchestrator_capabilities` work, which providers and models a child can run, and what settings it can pass.
4. **Threads, worktrees and handoff.** Thread launch, worktree threads, handoff, and reading another thread's transcript.
5. **PRs and scheduling.** `watch_pull_request`, `link_pull_request`, `ci_logs`, `ci_rerun`, and `schedule_task`.
6. **Visual and verification tools.** `html_preview`, `html_render`, `preview_*`, and `request_secret`.
7. **Where the docs are.** Find T3 Code's public docs or source for each item above. The candidates below come only from tool descriptions seen in a T3 Code session, so confirm each one.

### Candidate mappings to test

Each idea maps a pstack feature onto a T3 Code feature seen in a T3 Code session. Each is a hypothesis until the research confirms it.

| pstack feature | T3 Code candidate |
| --- | --- |
| `arena`, `interrogate`, and `swarm` panels. In Claude Code or Codex alone, these lose vendor diversity. | `delegate_task` children on different providers (Claude, Codex, others) in one panel. This would bring back real multi-vendor panels, deferred as phase 3 in the plan. |
| `poteto-mode` playbooks, especially multi-step ones such as `autopilot-full`, `autopilot-stack`, `hillclimb`, and `multi-phase-plan` | Saved T3 Code workflows that run the playbook phases with `phase()` and `pipeline()`, so they can resume and show progress in `/workflows`. |
| `environment: "cloud"` workers | Worktree threads or `delegate_task` with `isolation: "worktree"`. |
| `babysit` and `shipping` playbooks | `watch_pull_request`, `ci_logs`, and `ci_rerun`, without a polling loop. |
| Cursor Automations, `benny`, and overnight runs (Claude Code and Codex skip these today) | `schedule_task` and scheduled cloud agents. |
| `SendToUser` secret requests (skipped today) | `request_secret`. |
| `ketchup`, `teach`, and `statechart` visuals | `html_preview` and `html_render`. |
| `create-verification-skill` and `visual-parity` | `preview_*` browser tools and device tools. |
| `session-pickup` and `recall` | `t3_thread_read` and `t3_thread_search`. |

### Possible deliverables, after research

- A T3 Code edition of pstack that replaces the Claude Code and Codex plugins, if T3 Code can load the skills itself. If it cannot, a T3 Code layer on top of one provider plugin.
- A set of saved T3 Code workflows that implement the main `poteto-mode` playbooks. `poteto-mode` starts the right workflow itself when a playbook calls for one.
- A T3 Code adapter, or T3 Code wording in the skills, for the tools that have T3 Code equivalents (see the table above).
