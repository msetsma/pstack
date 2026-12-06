# Generated plugin trees

This folder is generated from `upstream/pstack/` and `adapters/`. Do not edit it by hand.

- `claude-code/`: Claude Code. Adapter: `docs/harness/claude-code.md`.
- `codex/`: Codex. Adapter: `docs/harness/codex.md`.

Each tree leaves out the rest of `pstack/`, such as `automations`. A relative link to a pstack file that a tree leaves out points at that file on GitHub `main` in cursor/plugins instead.

After syncing upstream or editing an adapter, run `node scripts/generate.mjs` from the repository root and commit the result.
