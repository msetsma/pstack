#!/usr/bin/env node
// Write docs/commands.md from docs/diagrams/assets/commands.js.
// Usage: node scripts/build-commands-md.mjs [--check]

import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('docs/diagrams/assets/commands.js', root), 'utf8');
const commandGroups = runInNewContext(source + '\ncommandGroups;');

const intro = `# Short command names

pstack's command names come from upstream, and Claude Code adds the plugin name in front of each one. You type \`/pstack:poteto-mode\` for the command you use most. This page gives every user-facing pstack skill a short name under a \`ps\` prefix, such as \`/ps:go\`, next to its full pstack command.

The \`ps:\` prefix keeps the short names apart from Claude Code's built-in commands, so \`/ps:help\` doesn't collide with \`/help\`. Best-practice skills use \`/ps:bp-<language>\`, such as \`/ps:bp-typescript\`.

These names are a plan. The plugin doesn't ship them yet. [Planned features](FEATURES.md#short-names-in-every-harness) tracks the work. Until then, use the full commands, such as \`/pstack:poteto-mode\` in Claude Code or \`$poteto-mode\` in Codex.

This file is generated from [docs/diagrams/assets/commands.js](diagrams/assets/commands.js). Edit that file, then run \`node scripts/build-commands-md.mjs\`.
`;

const tables = commandGroups.map(group => [
  `## ${group.title}`,
  '',
  '| Short | Full pstack command | What it does |',
  '| --- | --- | --- |',
  ...group.commands.map(c => `| \`/ps:${c.short}\` | \`/pstack:${c.skill}\` | ${c.does} |`),
].join('\n'));

const markdown = [intro.trimEnd(), ...tables].join('\n\n') + '\n';
const target = new URL('docs/commands.md', root);

if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== markdown) {
    console.error('docs/commands.md is stale. Run node scripts/build-commands-md.mjs.');
    process.exit(1);
  }
} else {
  writeFileSync(target, markdown);
}
