// T3 tool names: how the adapter and overrides name them, how adapters/t3-tools.txt lists them, and how
// T3 Code's source declares them. scripts/generate.mjs and scripts/check-t3-tools.mjs share this.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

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

// The text of a file that may name T3 tools. In the adapter, the first cell of a table row holds a Cursor name,
// such as `file_attachments`, so `cursorColumn` blanks it. An override's tables have no Cursor column.
function t3Lines(text, { cursorColumn }) {
  return text.split("\n").map((line) => (cursorColumn && line.startsWith("|") ? line.split("|").slice(2).join("|") : line));
}

export function namedTools(text, { cursorColumn = false } = {}) {
  return new Set(t3Lines(text, { cursorColumn }).flatMap((line) => [...line.matchAll(TOOL_NAME)].map(([, name]) => name)));
}

// Each line that names `name`, as { line, text }, with the line number counted from 1.
export function linesNaming(text, name, { cursorColumn = false } = {}) {
  const raw = text.split("\n");
  return t3Lines(text, { cursorColumn })
    .map((line, index) => ({ line: index + 1, text: raw[index].trim(), names: [...line.matchAll(TOOL_NAME)].map(([, found]) => found) }))
    .filter(({ names }) => names.includes(name))
    .map(({ line, text: rowText }) => ({ line, text: rowText }));
}

// Whether `name`, a tool or a `family_*`, is among `known`.
export function exists(name, known) {
  return name.endsWith("_*") ? [...known].some((tool) => tool.startsWith(name.slice(0, -1))) : known.has(name);
}

// T3 Code's source is not laid out as this reader expects. The drift check exits 2 on it, so a broken checkout or a
// T3 refactor is never reported as removed tools.
export class SourceLayoutError extends Error {}

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// TypeScript with its comments removed. Strings and template literals are kept, so `//` in a URL stays.
export function stripComments(source) {
  let out = "";
  for (let i = 0; i < source.length; ) {
    const char = source[i];
    if (char === '"' || char === "'" || char === "`") {
      let end = i + 1;
      while (end < source.length && source[end] !== char) end += source[end] === "\\" ? 2 : 1;
      out += source.slice(i, end + 1);
      i = end + 1;
    } else if (source.startsWith("//", i)) {
      while (i < source.length && source[i] !== "\n") i += 1;
    } else if (source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      const comment = source.slice(i, end === -1 ? source.length : end + 2);
      out += comment.replace(/[^\n]/g, "");
      i = end === -1 ? source.length : end + 2;
    } else {
      out += char;
      i += 1;
    }
  }
  return out;
}

// Where T3's server declares its MCP tools. A tool is `Tool.make(<name>, ...)` or, for the tools it registers on the
// MCP server itself, `new McpSchema.Tool({ name: <name>, ... })`. <name> is a string, a constant defined in the same
// file, or a constant imported from a relative path or from @t3tools/shared. Test files declare fake tools.
const DECLARING = "apps/server/src/mcp";
const SHARED = "packages/shared";
const TEST = /\.test\.ts$/;
const STRING = String.raw`(?<quote>["'])(?<literal>[a-z][a-z0-9_]*)\k<quote>`;
const REF = String.raw`(?:${STRING}|(?<ref>(?:[A-Za-z_$][\w$]*\.)?[A-Za-z_$][\w$]*))`;
const REGISTRATIONS = [
  { pattern: new RegExp(String.raw`\bTool\.make\(\s*${REF}`, "g"), forwards: false },
  // The server also re-registers each Tool.make tool as `new McpSchema.Tool({ name: tool.name })`. A name read from a
  // lowercase value, such as `tool.name`, forwards a tool declared elsewhere, so it adds none.
  { pattern: new RegExp(String.raw`\bnew\s+(?:McpSchema\.)?Tool\(\s*\{\s*name\s*:\s*${REF}`, "g"), forwards: true },
];
const VALUE = /(?:^|\.)[a-z][\w$]*$/;
const CONSTANT = new RegExp(String.raw`\b(?<exported>export\s+)?const\s+(?<key>[A-Za-z_$][\w$]*)\s*(?::\s*[\w$.<>]+\s*)?=\s*${STRING}`, "g");
// A program with far fewer tools than the list names is a layout this reader does not know, not a mass removal.
const MIN_SHARE = 0.5;

function sharedEntry(t3code, specifier) {
  const sub = specifier.slice(`@t3tools/shared/`.length);
  const manifest = join(t3code, SHARED, "package.json");
  if (!existsSync(manifest)) return undefined;
  const target = JSON.parse(readFileSync(manifest, "utf8")).exports?.[`./${sub}`];
  const path = typeof target === "string" ? target : (target?.import ?? target?.default ?? target?.types);
  return typeof path === "string" ? join(t3code, SHARED, path) : undefined;
}

function moduleFile(t3code, from, specifier) {
  if (specifier.startsWith(".")) return resolve(dirname(from), specifier);
  if (specifier.startsWith("@t3tools/shared/")) return sharedEntry(t3code, specifier);
  return undefined;
}

// A module's string constants, its named imports and its namespace imports, each resolved to a file.
function parseModule(path) {
  const text = stripComments(readFileSync(path, "utf8"));
  const local = new Map();
  const exported = new Map();
  for (const { groups } of text.matchAll(CONSTANT)) {
    local.set(groups.key, groups.literal);
    if (groups.exported) exported.set(groups.key, groups.literal);
  }
  const named = [];
  const namespaces = [];
  for (const [, names, specifier] of text.matchAll(/\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    for (const part of names.split(",").map((entry) => entry.trim().replace(/^type\s+/, "")).filter(Boolean)) {
      const [imported, alias = imported] = part.split(/\s+as\s+/).map((entry) => entry.trim());
      named.push({ alias, imported, specifier });
    }
  }
  for (const [, alias, specifier] of text.matchAll(/\bimport\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*["']([^"']+)["']/g)) {
    namespaces.push({ alias, specifier });
  }
  return { text, local, exported, named, namespaces };
}

// The text of a call from its opening parenthesis at `open` to the one that closes it, with strings skipped.
function balanced(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' || char === "'" || char === "`") {
      let end = i + 1;
      while (end < text.length && text[end] !== char) end += text[end] === "\\" ? 2 : 1;
      i = end;
    } else if (char === "(") depth += 1;
    else if (char === ")" && --depth === 0) return text.slice(open, i + 1);
  }
  return text.slice(open);
}

export function sourceTools(t3code, { listed = [] } = {}) {
  return new Set(sourceDeclarations(t3code, { listed }).keys());
}

// Each tool T3 Code declares, mapped to the text of its declaring call, such as `Tool.make("x", { ... })` with its
// comments removed. A change to that text is a change to the tool's description or parameters, unless the call names
// a schema or description declared elsewhere.
export function sourceDeclarations(t3code, { listed = [] } = {}) {
  const root = join(t3code, DECLARING);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new SourceLayoutError(`${DECLARING} is not in ${t3code}`);
  const modules = new Map();
  const load = (path) => {
    if (!modules.has(path)) modules.set(path, existsSync(path) ? parseModule(path) : undefined);
    return modules.get(path);
  };
  const exportedFrom = (from, specifier, key) => {
    const path = moduleFile(t3code, from, specifier);
    return path ? load(path)?.exported.get(key) : undefined;
  };
  const tools = new Map();
  const unresolved = [];
  for (const path of walk(root).filter((file) => file.endsWith(".ts") && !TEST.test(file))) {
    const module = load(path);
    const resolveRef = (ref) => {
      const [first, second] = ref.split(".");
      if (second !== undefined) {
        const namespace = module.namespaces.find(({ alias }) => alias === first);
        return namespace ? exportedFrom(path, namespace.specifier, second) : undefined;
      }
      if (module.local.has(first)) return module.local.get(first);
      const imported = module.named.find(({ alias }) => alias === first);
      return imported ? exportedFrom(path, imported.specifier, imported.imported) : undefined;
    };
    for (const { pattern, forwards } of REGISTRATIONS) {
      for (const { 0: match, index, groups: { literal, ref } } of module.text.matchAll(pattern)) {
        const name = literal ?? resolveRef(ref);
        if (name && (!forwards || !tools.has(name))) tools.set(name, balanced(module.text, index + match.indexOf("(")));
        else if (!(forwards && VALUE.test(ref))) unresolved.push(`${relative(t3code, path).split("\\").join("/")}: ${ref}`);
      }
    }
  }
  if (unresolved.length > 0) throw new SourceLayoutError(`cannot resolve the tool name in ${unresolved.join(", ")}`);
  if (tools.size < listed.length * MIN_SHARE) {
    throw new SourceLayoutError(`${DECLARING} declares ${tools.size} tools, fewer than half of the ${listed.length} the list names`);
  }
  return tools;
}
