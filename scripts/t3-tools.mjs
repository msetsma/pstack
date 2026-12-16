// T3 tool names: how the adapter and overrides name them, how adapters/t3-tools.txt lists them, and how
// T3 Code's source declares them. scripts/generate.mjs and scripts/check-t3-tools.mjs share this.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// A snake_case name in backticks, such as `watch_pull_request`, or a family, such as `preview_*`.
export const TOOL_NAME = /`([a-z][a-z0-9]*(?:_[a-z0-9]+)*(?:_\*|(?:_[a-z0-9]+)))`/g;

// Lines of t3-tools.txt under a `# Not tools:` heading are option ids, not tools. A later heading ends that section.
const NOT_TOOLS = /^#\s*Not tools\b/i;

export function readToolList(path) {
  const tools = [];
  const notTools = [];
  let section = tools;
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("#")) section = NOT_TOOLS.test(line) ? notTools : tools;
    else if (line) section.push(line);
  }
  return { tools, notTools };
}

// The text of an adapter or override that may name T3 tools. The first cell of a table row holds a Cursor
// name, such as `file_attachments`, so it is blanked.
function t3Lines(text) {
  return text.split("\n").map((line) => (line.startsWith("|") ? line.split("|").slice(2).join("|") : line));
}

export function namedTools(text) {
  return new Set(t3Lines(text).flatMap((line) => [...line.matchAll(TOOL_NAME)].map(([, name]) => name)));
}

// Each line that names `name`, as { line, text }, with the line number counted from 1.
export function linesNaming(text, name) {
  const raw = text.split("\n");
  return t3Lines(text)
    .map((line, index) => ({ line: index + 1, text: raw[index].trim(), names: [...line.matchAll(TOOL_NAME)].map(([, found]) => found) }))
    .filter(({ names }) => names.includes(name))
    .map(({ line, text: rowText }) => ({ line, text: rowText }));
}

// Whether `name`, a tool or a `family_*`, is among `known`.
export function exists(name, known) {
  return name.endsWith("_*") ? [...known].some((tool) => tool.startsWith(name.slice(0, -1))) : known.has(name);
}

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// T3 Code's source, read where the T3 server declares its MCP tools: `Tool.make("name", ...)` in
// apps/server/src/mcp, or `Tool.make(CONSTANT, ...)` and `name: CONSTANT` with the constant exported as a string
// there or in packages/shared/src. Test files declare fake tools, so they are skipped.
const DECLARING = ["apps/server/src/mcp"];
const CONSTANTS = ["apps/server/src/mcp", "packages/shared/src"];
const SOURCE = /\.ts$/;
const TEST = /\.test\.ts$/;

export function sourceTools(t3code) {
  const read = (dirs) =>
    dirs.flatMap((dir) => walk(join(t3code, dir))).filter((path) => SOURCE.test(path) && !TEST.test(path)).map((path) => readFileSync(path, "utf8"));
  const constants = new Map(
    read(CONSTANTS).flatMap((text) => [...text.matchAll(/export const ([A-Z][A-Z0-9_]*)\s*=\s*"([a-z][a-z0-9_]*)"/g)].map(([, key, value]) => [key, value])),
  );
  const tools = new Set();
  for (const text of read(DECLARING)) {
    for (const [, name] of text.matchAll(/Tool\.make\(\s*"([a-z][a-z0-9_]*)"/g)) tools.add(name);
    for (const [, ref] of text.matchAll(/(?:Tool\.make\(|\bname:)\s*((?:[A-Za-z]\w*\.)?[A-Z][A-Z0-9_]*)\b/g)) {
      const value = constants.get(ref.split(".").pop());
      if (value) tools.add(value);
    }
  }
  return tools;
}
