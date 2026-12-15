<p><img src="docs/icon.png" alt="pstack icon" width="96" /></p>

# pstack for Claude Code and Codex

This repository packages [pstack](https://github.com/cursor/plugins/tree/main/pstack), by [poteto](https://x.com/poteto), for Claude Code and Codex. The skills are upstream's, unchanged. This repository adds a Codex adapter, a generator that builds one plugin per harness, and a weekly sync from upstream.

Read [upstream's README](./upstream/pstack/README.md) for what pstack does and how to use it.

## Plans for T3 Code

This fork is becoming a [T3 Code](https://t3.codes) package only. The Claude Code and Codex plugins below work until [PLAN.md](./docs/PLAN.md) step 1 replaces them. [FEATURES.md](./docs/FEATURES.md) says what users get, [DECISIONS.md](./docs/DECISIONS.md) holds the decisions, and [PLAN.md](./docs/PLAN.md) orders the work.

## Install

### T3 Code (preview)

```bash
npx skills add msetsma/pstack#dist -g -a claude-code codex opencode antigravity --skill '*' -y
npx skills update -g
```

This installs every skill into each provider's own skill folder from the `dist` branch, which CI rebuilds on every push to `main`. Remove the Claude Code and Codex plugins below first, so the same skills don't load twice. [PLAN.md](./docs/PLAN.md) step 1b tracks the checks still open for this install.

### Claude Code

```bash
/plugin marketplace add msetsma/pstack
/plugin install pstack@msetsma-pstack
```

Claude Code prefixes plugin commands, so `/poteto-mode` is `/pstack:poteto-mode`. Run `/pstack:setup-pstack` once to choose models. It writes `~/.claude/rules/pstack-models.md`.

[Short command names](./docs/commands.md) lists each command and what it does.

### Codex

```bash
codex plugin marketplace add msetsma/pstack
```

Then enable the plugin in `~/.codex/config.toml`, or from the plugin list in Codex:

```toml
[plugins."pstack@msetsma-pstack"]
enabled = true
```

Codex invokes skills with `$`, so `/poteto-mode` is `$poteto-mode`. Run `$setup-pstack` once to choose models. It writes `~/.codex/pstack-models.md`.

## How the Codex version differs

The [Codex adapter](./adapters/codex.md) maps each Cursor name in the skills to Codex. The main differences:

- Subagents are default Codex subagents. A Codex plugin cannot ship custom agents, so `poteto-agent` and `comment-sicko` run as default subagents that read their agent file first.
- Codex runs only OpenAI models. Review panels such as `arena` and `interrogate` keep their size, but every seat runs an OpenAI model, so they lose the vendor diversity they have in Cursor.
- Steps that need a Cursor-only feature, such as Bugbot, Automations, or cloud agents, are skipped with a one-line note. The Claude Code adapter does the same.

## Layout

| Path | What it is |
| --- | --- |
| `upstream/pstack/` | A verbatim copy of `cursor/plugins/pstack`. Never edit it by hand. |
| `upstream/UPSTREAM` | The upstream commit that `upstream/pstack/` matches. |
| `adapters/codex.md` | The Codex adapter. The Claude Code adapter comes from upstream. |
| `scripts/sync-upstream.mjs` | Replaces `upstream/pstack/` with upstream at a ref. |
| `scripts/generate.mjs` | Builds `plugins/claude-code/` and `plugins/codex/`. |
| `plugins/` | Generated plugin trees. Never edit them by hand. |
| `scripts/publish-dist.sh` | Commits the generated `dist/` to the `dist` branch when it changed. `.github/workflows/publish-dist.yml` runs it on every push to `main`. |
| `.claude-plugin/marketplace.json` | Claude Code marketplace. It points at `plugins/claude-code`. |
| `.agents/plugins/marketplace.json` | Codex marketplace. It points at `plugins/codex`. |

`upstream/pstack/` stays verbatim. The generated `plugins/` trees may differ from upstream's own harness output.

## Maintain

```bash
node scripts/sync-upstream.mjs        # or: node scripts/sync-upstream.mjs <ref>
node scripts/generate.mjs
node scripts/generate.mjs --check     # what CI runs
```

The generator fails when a skill uses a Cursor name that an adapter has no row for. Add the row to that adapter, then generate again.

Every Monday, the `sync upstream` workflow syncs, regenerates, and opens or updates a PR on the `sync/upstream` branch. For it to open PRs, turn on **Settings > Actions > General > Allow GitHub Actions to create and approve pull requests**.

## License

MIT, the same as upstream. See [LICENSE](./LICENSE).
