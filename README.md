<p><img src="docs/icon.png" alt="pstack icon" width="96" /></p>

# pstack for T3 Code

This repository packages [pstack](https://github.com/cursor/plugins/tree/main/pstack), by [poteto](https://x.com/poteto), for [T3 Code](https://t3.codes). This repository adds a T3 adapter, T3 versions of the few skill files that need them, a generator that builds one flat `skills/` folder for every provider in T3, and a weekly sync from upstream.

Read [upstream's README](./upstream/pstack/README.md) for what pstack does and how to use it. [FEATURES.md](./docs/FEATURES.md) says what T3 users get, [DECISIONS.md](./docs/DECISIONS.md) holds the decisions, and [PLAN.md](./docs/PLAN.md) orders the work.

## Install

```bash
npx skills add msetsma/pstack-t3#dist -g -a claude-code codex opencode antigravity --skill '*' -y
npx skills update -g
```

This installs every skill into each provider's own skill folder from the `dist` branch, which CI rebuilds on every push to `main`. If you installed the earlier Claude Code or Codex plugin from this repository, remove it first, so the same skills don't load twice.

Skills have no plugin prefix, so you type `/poteto-mode` in every provider. [pstack commands](./docs/commands.md) lists each command and what it does.

## Layout

| Path | What it is |
| --- | --- |
| `upstream/pstack/` | A verbatim copy of `cursor/plugins/pstack`. Never edit it by hand. |
| `upstream/UPSTREAM` | The upstream commit that `upstream/pstack/` matches. |
| `adapters/t3.md` | The T3 adapter. It maps each Cursor name in the skills to T3 Code. |
| `overrides/` | T3 versions of upstream files, such as `skills/setup-pstack/SKILL.md`. Each replaces the upstream file at the same path in `dist/`. `overrides/pins.json` pins each one to the sha256 of the upstream file it replaced. [OVERRIDES.md](./docs/OVERRIDES.md) says what each one changes and why. |
| `t3-workflows/` | T3 workflow files, such as `pstack-multi-phase-plan.ts`. They ship in the `pstack-harness` skill, and a playbook copies one into `~/.t3/workflows/` when the user asks for a run that survives a restart. |
| `adapters/t3-tools.txt` | T3's tool names. The generator fails when `t3.md` names a T3 tool that is not in it. |
| `adapters/t3-tools-skipped.txt` | T3 tools that no skill uses, each with the reason. The drift check does not report them as new. |
| `scripts/sync-upstream.mjs` | Replaces `upstream/pstack/` with upstream at a ref. |
| `scripts/generate.mjs` | Builds `dist/`, the flat `skills/` folder, and lints it. `dist/` is not committed. |
| `scripts/map.mjs` | Builds `map.html`, a page that shows how each skill file reaches T3: overridden, mapped by adapter rows, or shipped as written. It links each Cursor name to its adapter row, shows each override's summary and a git-style diff against upstream, and indexes the T3 tools. `map.html` is not committed. |
| `scripts/cursor-terms.mjs` | The Cursor names a skill can use. The generator's lint and the map share it. |
| `scripts/t3-tools.mjs` | Reads T3 tool names from the adapter, `adapters/t3-tools.txt` and T3 Code's source. The generator and the drift check share it. |
| `scripts/check-t3-tools.mjs` | Compares the tools the adapter, `overrides/` and `t3-tools.txt` name with the tools a T3 Code checkout declares. `.github/workflows/t3-tools.yml` runs it weekly and keeps one issue with its report. |
| `scripts/publish-dist.sh` | Commits the generated `dist/` to the `dist` branch when it changed. `.github/workflows/publish-dist.yml` runs it on every push to `main`. |

[Decision 10](./docs/DECISIONS.md) keeps `upstream/pstack/` verbatim.

## Maintain

```bash
node scripts/sync-upstream.mjs        # or: node scripts/sync-upstream.mjs <ref>
node scripts/generate.mjs
node scripts/generate.mjs --check     # what CI runs. It writes nothing
node scripts/map.mjs                  # writes map.html. Open it in a browser
```

The generator fails when a skill uses a Cursor name that `adapters/t3.md` has no row for, and when `t3.md` names a T3 tool that `adapters/t3-tools.txt` doesn't list. Fix the adapter or the list, then generate again. It also fails when upstream changes a file that `overrides/` replaces. Carry the change into the override, then set its pin to the hash the error names.

Every Monday, the `sync upstream` workflow syncs, checks that `dist/` still builds, and opens or updates a PR on the `sync/upstream` branch. Merging it republishes the `dist` branch. For it to open PRs, turn on **Settings > Actions > General > Allow GitHub Actions to create and approve pull requests**.

Every Monday, the `T3 tool drift` workflow checks the T3 tools named here against T3 Code's `main` branch. It keeps one open issue, titled `T3 tool drift`. The issue lists each row that names a tool T3 dropped, and new T3 tools to consider. A new tool goes in `adapters/t3-tools.txt`, with a row in `adapters/t3.md`, when a skill uses it. Otherwise it goes in `adapters/t3-tools-skipped.txt` with the reason. The workflow closes the issue once nothing is left to report. To check against a local T3 Code checkout, run `node scripts/check-t3-tools.mjs --t3code <dir>`.

## License

MIT, the same as upstream. See [LICENSE](./LICENSE).
