# Planned features

The T3 Code edition is the priority. Provider packages exist today. T3 integration is planned. The [research](research/t3-code.md) records the host checks and references. The [plan](PLAN.md) defines the acceptance checks.

## T3 Code edition

A user can invoke pstack in a provider thread and use the T3 capabilities appropriate to the playbook. Keep provider skill discovery, the upstream sync and standalone use working.

- **Workflows.** When the user asks for a durable workflow, poteto mode can select a suitable named definition. Start with one bounded playbook. Show its run, progress, output and recovery after interruption.
- **Delegation.** Select eligible panel seats from the live provider catalog. Preserve requested models, report unavailable seats, and isolate edits in T3-managed worktrees.
- **Continuity.** Use thread search and read for pickup, environment handoff for moving a conversation, and PR watches for work waiting on checks or review.
- **Automation and verification.** Route scheduled prompts, credentials, visual replies, requested browser work and device checks to the host capabilities documented in the research. Verify each mapping before advertising it.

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
