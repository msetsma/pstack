# Running pstack in T3 Code

Reviewed 2026-12-06 against the installed T3 CLI, the tools exposed to this Codex thread, and T3's public documentation.

The [pstack and T3 map](t3-pstack-map.md) lists, skill by skill, where pstack should use T3 tools.

## Decisions

The decisions this survey led to are in [DECISIONS.md](../DECISIONS.md). The survey's first take, to keep separate provider packages as the entry points, was replaced by decision 7.

## Skill names in the composer

Checked 2026-12-07 against t3code `9e6c499`, T3 Nightly 0.1.15, and `codex app-server` 0.143. Paths below are in the [t3code repository](https://github.com/pingdotgg/t3code).

- **Typing a skill.** `$` opens the skill picker and `/` opens the command menu, which lists skills too. Picking either inserts `$name`. This works the same for every provider. (`apps/web/src/composer-logic.ts`)
- **Plugin skills always carry the plugin prefix.** T3 names a plugin skill `<plugin>:<skill>`, so a skill shipped inside the pstack plugin is `$pstack:go`, never `$go`. Skills in plain skill folders keep their bare folder name. (`apps/server/src/provider/Drivers/ClaudeSkills.ts`)
- **Claude provider.** T3 scans `~/.claude/skills`, the project's `.claude/skills`, synced skills and installed plugins itself. On send it rewrites `$go args` to `/go args`, and Claude Code expands it. A test install of personal short-name skills appeared in T3's cached Claude command list as `go`, `ps-help` and `swarm`. That install was removed. (`ClaudeSkillDispatch.ts`, `~/.t3/caches/claudeAgent.json`)
- **Codex provider.** T3 asks the Codex app-server for `skills/list`. It returns `~/.agents/skills/*` and the plugin's `pstack:*` skills. It never sees `~/.claude/skills`, so the short names don't exist in Codex threads yet.
- **`disable-model-invocation`.** T3 doesn't hide these skills. It only matters when one message names several skills: the earlier user-only ones get a pointer to their file, because Claude's Skill tool refuses them.
- **No alias feature.** T3's only skill setting is `disabledSkills` in `~/.t3/userdata/settings.json`, which hides skills. Nothing installs a skill or defines an alias. [Tools and skills](https://t3.codes/docs/tools)

So a bare `$go` in T3 needs a skill outside the plugin, in each provider's own folder: `~/.claude/skills/` for Claude and `~/.agents/skills/` for Codex. T3 mirrors whatever each provider sees. A short name shipped inside the plugin carries the plugin name. This finding led to [decision 7](../DECISIONS.md): install with `npx skills` into each provider's folder, which drops the prefix.

Not yet checked: a live `$go` run in a T3 Claude thread, and whether Codex has a setting like `disable-model-invocation` that stops it from starting a short-name skill on its own.

## T3 workflows and playbooks

[t3-workflows-api.md](t3-workflows-api.md) explains how T3 workflows run. The [pstack and T3 map](t3-pstack-map.md) lists which T3 tool each playbook uses. Both replace the notes this page held on 2026-12-06.

## Evidence on this host

- The installed CLI reported `v0.1.15-nightly.20261206.5812`. Labs Workflows was enabled. The CLI exposed start, show, resume, signal and cancel, and the server answered the read-only workflow list request. This review did not execute a workflow or measure its cost.
- The live tool catalog included delegates, thread search/read/handoff, environment links, PR watches, CI tools, scheduling, HTML rendering, browser/device tools and secret requests. Tool discovery establishes availability. End-to-end behavior, including Claude skill discovery and workflow recovery, remains an implementation acceptance check.
- `node scripts/generate.mjs --check` passed for the existing provider packages. The [implementation plan](../PLAN.md) specifies the checks for the T3 integration.
