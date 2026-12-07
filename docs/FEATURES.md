# Planned features

The T3 Code edition is the priority. Provider packages exist today. T3 integration is planned. The [research](research/t3-code.md) records the host checks and references. The [plan](PLAN.md) defines the acceptance checks.

## T3 Code edition

A user can invoke pstack in a provider thread and use the T3 capabilities appropriate to the playbook. Keep provider skill discovery, the upstream sync and standalone use working.

- **Workflows.** When the user asks for a durable workflow, poteto mode can select a suitable named definition. Start with one bounded playbook. Show its run, progress, output and recovery after interruption.
- **Delegation.** Select eligible panel seats from the live provider catalog. Preserve requested models, report unavailable seats, and isolate edits in T3-managed worktrees.
- **Continuity.** Use thread search and read for pickup, environment handoff for moving a conversation, and PR watches for work waiting on checks or review.
- **Automation and verification.** Route scheduled prompts, credentials, visual replies, requested browser work and device checks to the host capabilities documented in the research. Verify each mapping before advertising it.

## Bot UI without Grok Bot

### Goal

`/ps:bot-ui` (upstream `make-bot-ui`) builds a page whose buttons start agent work, and it runs in Claude Code and T3 Code.

### Today

- The skill wakes a Grok Bot through a Cursor Automations webhook routine. It creates the routine with `update_state`, then asks the user to copy a webhook URL and sender key from the Cursor routine panel.
- Both adapters skip Cursor Automations steps, so the skill has nothing to call outside Cursor.

### Options to compare

- Claude Code: a page that calls a cloud routine through its API trigger, or a local server that starts `claude -p` with the button's JSON as data.
- T3 Code: a page that starts a scheduled task or sends a prompt to a thread through the T3 tools.
- Keep the upstream rules either way. The sender key stays on the server, never in the browser or chat, and the agent treats the POST body as untrusted data.

### Done when

- A button click on the generated page starts an agent run in Claude Code, without Cursor.
- The key never appears in the page source, chat, or skill text.
- The upstream skill stays unchanged. The fork ships its own skill or an adapter section.

## Short names in every harness

### Goal

Installing pstack installs the short names in [commands.md](commands.md), such as `/ps:go` for `/pstack:poteto-mode`. No separate script and no files copied into `~/.claude/skills`. Plugin updates keep them current.

### Today

- The plugin is named `pstack` and ships only the upstream skill names, so Claude Code shows `/pstack:<skill>`.
- T3 Code names every plugin skill `<plugin>:<skill>`, so a plugin named `ps` with a skill named `go` shows as `$ps:go` in T3 and `/ps:go` in Claude Code. See [research/t3-code.md](research/t3-code.md#skill-names-in-the-composer).

### Proposed change

1. Name the plugin `ps`, or ship a second plugin named `ps` beside `pstack`.
2. Have `scripts/generate.mjs` emit one skill per row of commands.md under its short name, so `go` holds the `poteto-mode` skill.
3. Update cross-references between skills, which use upstream names such as `poteto-mode`.

### Open questions

- Rename `pstack` to `ps`, or keep both? A rename changes the install command and breaks `/pstack:*` for current users.
- Does Codex have an equivalent of `disable-model-invocation`, so it never starts a short-name skill on its own? Its app-server already lists plugin skills with the plugin prefix, so a `ps` plugin shows `$ps:go` ([research](research/t3-code.md#skill-names-in-the-composer)).
- Should `/ps:epic` stay the short name for `figure-it-out`?

### Done when

- After `/plugin install`, `/ps:go <goal>` runs `poteto-mode` in Claude Code, checked in a live run.
- T3 Claude and Codex threads list the `ps:` names, checked in a live run.
- A plugin update needs no extra step.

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
