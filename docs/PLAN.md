# Plan for pstack in T3 Code

Reviewed 2026-12-06. The provider packages and upstream sync are in place. The current milestone is a T3-aware pstack run. See the [feature scope](FEATURES.md) and [research evidence](research/t3-code.md).

## Delivery order

1. **Establish the entry points.** Keep the generated Claude Code and Codex packages. Add T3 routing to the generator inputs and document how a thread selects it. Check help and poteto mode in fresh T3 threads on both providers. Resolve a referenced playbook and worker file in each. Check standalone invocation and run the existing generator drift check.
2. **Prove one durable playbook.** Pilot the multi-phase planning playbook with a versioned workflow definition, a named agent step and a review decision. An explicit workflow request starts it. An ordinary planning request stays in the current thread. Check the resulting plan against the same playbook requirements in both cases. Start twice with one key and verify one run. Interrupt after a completed step, resume, and verify a single final plan. Record provider usage and behavior when Workflows is disabled.
3. **Restore cross-provider reviews.** Route eligible seats through T3 delegation. Exercise one Codex and one Claude seat, verify the returned provider/model identities, collect both findings and test an unavailable seat. For writing tasks, verify each isolated checkout starts at the expected commit. Keep the user's model defaults until they choose overrides.
4. **Connect the remaining playbooks.** Verify pickup against a known thread, handoff on a linked environment, and a PR watch that wakes the parent. Check a scheduled prompt on an online host, an inline HTML reply, and requested browser and device checks on supported targets. Exercise the private secret prompt with a disposable value. Track missing prerequisites per integration.
5. **Expand workflow coverage.** Port the next playbook only after the pilot passes. For unattended queue work, demonstrate restart, cancellation, bounded concurrency, and recovery from a failed child without repeating a side effect. Preserve each playbook's stop and merge conditions.

## Existing packaging work

The notes below record the original standalone packaging investigation. Paths, proposed mappings, optional CLI panels and phase numbers in those notes are historical. Use the delivery order above for new work, the [README](../README.md) for current install commands, and the [generator](../scripts/generate.mjs) for the actual layout.

### Findings

#### Upstream source of truth

- pstack lives at `cursor/plugins/pstack` (v0.15.51, last change 2026-12-05). It has 60+ skills, 2 agents (`poteto-agent`, `comment-sicko`), the guide, and the `benny` automation pack, which only runs on Cursor.
- `poteto/plugins` is a GitHub fork of `cursor/plugins`. Its `main` is 0 commits ahead and 791 behind. Its `add-agent-compatibility-plugin` branch is 0 ahead and 866 behind. It holds nothing that upstream lacks. **Do not fork from it. Fork from `cursor/plugins`.**

#### Claude Code support already exists upstream

- `pstack/docs/harness/claude-code.md` is an adapter. The agent reads it once per session. It maps Cursor names to Claude Code names: tools, subagent fields, models, paths, and Cursor-only features.
- `scripts/generate-pstack-harness-trees.mjs` builds `harness/pstack/claude-code/` from `pstack/`. It does these things:
  - It copies skills, agents, the guide, the adapter, the README and the LICENSE.
  - It writes `plugin.json` and `.claude-plugin/plugin.json`.
  - It adds one line after the H1 of each SKILL.md that uses a Cursor name: "read the adapter first".
  - It changes relative links to files left out of the tree into GitHub URLs.
  - It fails when a skill uses a Cursor term (from the `TERMS` regex list) that the adapter has no row for. This is the lint that keeps the adapter complete.
  - `--check` is the CI drift gate (`.github/workflows/validate-plugins.yml`).
- `.claude-plugin/marketplace.json` at the repo root points `pstack` at `./harness/pstack/claude-code`.
- Install: `/plugin marketplace add cursor/plugins`, then `/plugin install pstack@cursor-plugins`.
- The generator has one tree, but its names (`TREE`, `harness-trees`) expect more. A Codex tree fits the existing design.

#### Codex plugin format (checked on this machine, `~/.codex`)

- Plugin manifest: `.codex-plugin/plugin.json`. It has `name`, `version`, `skills: "./skills/"` and an `interface` block (`displayName`, `shortDescription`, `category`, `capabilities`, `defaultPrompt`, `logo`, and others). Examples: caveman, superpowers.
- Marketplace: `.agents/plugins/marketplace.json` at the repo root. Each plugin has `source: {source: "local", path}` and a `policy` block. Codex also reads Claude-style `.claude-plugin/marketplace.json` repos (`claude-plugins-official` is installed as a marketplace here).
- Config: `[marketplaces.<name>] source_type = "git"`, then `[plugins."<plugin>@<marketplace>"] enabled = true` in `~/.codex/config.toml`.
- Skills follow the Agent Skills spec (`SKILL.md` with frontmatter). pstack skills already follow it: the generator checks that `name` equals the folder name.
- Global instructions: `~/.codex/AGENTS.md`. Sessions: `~/.codex/sessions/` (rollout `.jsonl`).
- The caveman Codex plugin ships `agents/*.md` in Claude format. It is not confirmed that Codex loads them.

### Plan

#### Phase 0: standalone repo that syncs from upstream (decided)

Layout of the new repo (`<user>/pstack`):

```
upstream/pstack/            verbatim copy of cursor/plugins/pstack. Never edit by hand.
upstream/UPSTREAM           upstream commit SHA and sync date
adapters/codex.md           our Codex adapter (the Claude adapter comes from upstream)
scripts/sync-upstream.mjs   sparse-fetches cursor/plugins at a ref and replaces upstream/pstack/
scripts/generate.mjs        multi-harness port of generate-pstack-harness-trees.mjs
plugins/claude-code/        generated
plugins/codex/              generated
.claude-plugin/marketplace.json     pstack -> ./plugins/claude-code
.agents/plugins/marketplace.json    pstack -> ./plugins/codex
.github/workflows/          generate --check on PRs, and a weekly sync that opens a PR
```

1. Create the repo. Run `sync-upstream` at upstream `main` (currently `ab87fbc`).
2. Skill text stays verbatim. All changes go into the adapters and the generator, so a sync never conflicts.
3. The weekly Action runs sync, then generate, then opens a PR. If a new upstream Cursor term has no row in an adapter, generate fails and the PR shows the failure. That is the signal to update the adapter.
4. Links that leave the tree point at `cursor/plugins` on GitHub, as they do upstream.
5. Later, the Codex adapter and the generator change can still go upstream as a manual PR to `cursor/plugins`.

#### Phase 1: make the generator multi-harness

1. Change `generate-pstack-harness-trees.mjs` from one `TREE`/`ADAPTER` to a list of harness specs:
   `{ tree, adapter, manifests: [{path, build}], extraFiles, marketplace }`.
2. The Claude Code spec gives byte-identical output to today. Prove it with `--check` against the current committed tree before any Codex work.
3. Each adapter gets its own `TERMS` coverage check. A Cursor term with no row in the Codex adapter fails the build, in the same way as for Claude Code.
4. The adapter line after the H1 points at that tree's adapter.

#### Phase 2: Codex tree

1. Write `pstack/docs/harness/codex.md` (adapter). Draft of the mapping (verify each row against current Codex docs and the CLI first):

   | Cursor | Codex |
   | --- | --- |
   | `Task` | Codex subagents (`spawn_agent`, then wait). When there are no subagents, do the work inline and say so. |
   | `AskQuestion` | Ask in plain text. Use `request_user_input` where the session offers it. |
   | todolist | `update_plan` |
   | Run another pstack skill | Read `<pstack>/skills/<name>/SKILL.md`. Tell the user to type `$<name>` or `/<name>` (check which). |
   | `generalPurpose`, `poteto-agent`, `comment-sicko` | A default subagent whose brief starts with "Read `<pstack>/agents/<name>.md` and follow it", unless Codex custom agents (`~/.codex/agents/*.toml`) are confirmed. |
   | `readonly: true` | Brief says "do not edit files". Check `git status` afterward. |
   | `environment: "cloud"` | `git worktree add` with a named branch, or skip. |
   | Claude, Gemini or Grok model slugs | Omit `model`. The run uses the session model, and the reply says so. See phase 3 for cross-vendor panels. |
   | `pstack-models.mdc` | `~/.codex/pstack-models.md`, pointed to from `~/.codex/AGENTS.md` |
   | `.cursor/skills/`, `.cursor/rules/` | `.agents/skills/` or `~/.codex/skills/`, and `AGENTS.md` |
   | Transcripts | `~/.codex/sessions/**/rollout-*.jsonl` |
   | Bugbot, Automations, cloud agents | Skip with one line, as in the Claude adapter |

2. The generator emits `harness/pstack/codex/` with `.codex-plugin/plugin.json` (with an `interface` block) and the skills, agents, guide and adapter.
3. Add `.agents/plugins/marketplace.json` at the repo root with `pstack` pointing at `./harness/pstack/codex`.
4. Change the `setup-pstack` section of the Codex adapter to detect Codex models (`gpt-5.5` and the efforts it supports) and write the rule file.
5. Add a smoke test to CI: run `codex exec` with the plugin installed and a prompt that runs `/setup-pstack --dry-run` or `poteto-help`. Do the same for Claude with `claude -p`. This needs API secrets, so it runs only on a manual dispatch.

#### Phase 3 (optional): cross-vendor panels

`arena`, `interrogate` and `swarm` work best with models from different vendors. In a single harness, a panel has only that vendor's models. The adapter can map a panel entry from another vendor to a headless CLI call:

- From Claude Code: a `gpt-*` entry runs `codex exec --model ... "<brief>"`.
- From Codex: a `claude-*` entry runs `claude -p --model opus "<brief>"`.

Gate this on the CLI being on `PATH`. If it is not, drop the entry and say so.

#### Phase 4 (optional): other harnesses

A plain Agent Skills tree (`harness/pstack/agent-skills/`) for `npx skills add <fork>/pstack`. That covers OpenCode, Gemini CLI, Kiro, Junie and others. Each needs only a small adapter (subagent and todo tool names).

### Verification

- `node scripts/generate-pstack-harness-trees.mjs --check` passes. The Claude tree is byte-identical to upstream after phase 1.
- Claude Code: `/plugin marketplace add <fork>`, then install, then `/pstack:poteto-help` responds and `/pstack:setup-pstack` writes `~/.claude/rules/pstack-models.md`.
- Codex: add the fork as a marketplace in `config.toml`, then enable `pstack@<marketplace>`. A new session lists the pstack skills, `poteto-mode` runs one bug-fix playbook on a toy repo, and it spawns a subagent.
- Upstream sync: a dry-run merge of `upstream/main` gives no conflicts outside generated trees.

### Decisions

1. Fork shape: a standalone `pstack` repo that syncs `pstack/` from `cursor/plugins` (phase 0).
2. Scope for v1: Claude Code and Codex. The generic Agent Skills tree is phase 4.
3. Cross-vendor panels are a later phase (phase 3).
4. `benny` and the other Cursor-only material stay out of the generated trees, as upstream does.

### Verify before phase 2

- The Codex subagent tool names, and whether plugin `agents/` or `~/.codex/agents/*.toml` custom agents load.
- Codex skill invocation syntax (`$name` or `/name`).
- Whether Codex needs `.agents/plugins/marketplace.json`, or whether reading `.claude-plugin/marketplace.json` is enough.
