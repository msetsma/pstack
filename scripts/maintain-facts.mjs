// The facts behind a pstack-maintain report (docs/PLAN.md, step 9), read from two copies of upstream pstack and two
// copies of T3 Code's source. scripts/maintain.mjs fetches the copies and prints these facts. The pstack-maintain
// skill sorts them into findings. Nothing here decides a finding: a fact names a file, a tool or a line to look at.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { TERMS } from "./cursor-terms.mjs";
import { readToolList, sourceDeclarations, stripComments } from "./t3-tools.mjs";

const PINS = "pins.json";
// A line that names Cursor outright may add a Cursor-only step that no term catches.
const CURSOR_WORD = { key: "Cursor", re: /\bCursor\b/ };
// Where T3 Code declares its tools and the schemas and descriptions those declarations name.
const T3_DEFINING = ["apps/server/src/mcp", "packages/shared/src", "packages/contracts/src"];
// How many steps of named schemas a tool's fingerprint follows, such as a tool's input and the structs it names.
const DEPTH = 2;

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function files(dir) {
  return new Map(walk(dir).map((path) => [relative(dir, path).split("\\").join("/"), path]));
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function skillNames(all) {
  return new Set([...all.keys()].map((path) => path.match(/^skills\/([^/]+)\/SKILL\.md$/)?.[1]).filter(Boolean));
}

// The lines of `after` that `before` lacks, counted as a multiset, so a moved line is not added.
function addedLines(before, after) {
  const counts = new Map();
  for (const line of before.split("\n")) counts.set(line, (counts.get(line) ?? 0) + 1);
  return after.split("\n").flatMap((text, index) => {
    const left = counts.get(text) ?? 0;
    if (left > 0) {
      counts.set(text, left - 1);
      return [];
    }
    return [{ line: index + 1, text }];
  });
}

// A unified diff of two files, from its first hunk, so the temporary paths in its header don't show.
export function unifiedDiff(before, after) {
  const args = ["diff", "--no-index", "--no-color", "--", before ?? "/dev/null", after ?? "/dev/null"];
  const { stdout } = spawnSync("git", ["-c", "core.autocrlf=false", ...args], { encoding: "utf8" });
  const start = stdout.indexOf("\n@@");
  return start === -1 ? stdout : stdout.slice(start + 1);
}

// Upstream facts for kinds 1 to 3: new skills, changes to files an override replaces, and Cursor names added to files
// with no override. `oldDir` and `newDir` are each a copy of upstream's `pstack/` folder.
export function upstreamFacts({ oldDir, newDir, root }) {
  const before = files(oldDir);
  const after = files(newDir);
  const overridesDir = join(root, "overrides");
  const pinsPath = join(overridesDir, PINS);
  const pins = existsSync(pinsPath) ? JSON.parse(readFileSync(pinsPath, "utf8")) : {};
  const overridden = new Set([...files(overridesDir).keys()].filter((path) => path !== PINS));

  const oldSkills = skillNames(before);
  const newSkills = skillNames(after);
  const changed = [...new Set([...before.keys(), ...after.keys()])]
    .filter((path) => !before.has(path) || !after.has(path) || sha256(before.get(path)) !== sha256(after.get(path)))
    .sort();

  const overrides = changed.filter((path) => overridden.has(path)).map((path) => ({
    path,
    pin: pins[path],
    hash: after.has(path) ? sha256(after.get(path)) : undefined,
    diff: unifiedDiff(before.get(path), after.get(path)),
  }));
  const unpinned = changed.filter((path) => !overridden.has(path));
  const cursorLines = unpinned
    .filter((path) => path.endsWith(".md") && after.has(path))
    .map((path) => {
      const old = before.has(path) ? readFileSync(before.get(path), "utf8") : "";
      const lines = addedLines(old, readFileSync(after.get(path), "utf8"))
        .map((entry) => ({ ...entry, terms: [...TERMS, CURSOR_WORD].filter(({ re }) => re.test(entry.text)).map(({ key }) => key) }))
        .filter(({ terms }) => terms.length > 0);
      return { path, lines };
    })
    .filter(({ lines }) => lines.length > 0);

  return {
    newSkills: [...newSkills].filter((name) => !oldSkills.has(name)).sort(),
    removedSkills: [...oldSkills].filter((name) => !newSkills.has(name)).sort(),
    overrides,
    cursorLines,
    otherChanged: unpinned,
  };
}

// The reason adapters/t3-tools-skipped.txt gives for each tool: the comment lines above its group of names.
export function skippedReasons(path) {
  const reasons = new Map();
  if (!existsSync(path)) return reasons;
  let comment = [];
  let inNames = false;
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("#")) {
      if (inNames) comment = [];
      inNames = false;
      comment.push(line.replace(/^#\s?/, ""));
    } else if (line) {
      inNames = true;
      reasons.set(line, comment.join(" "));
    } else if (!inNames) {
      comment = [];
    }
  }
  return reasons;
}

// Each top-level `const` in the files that declare T3's tools and schemas, mapped to its statement's text.
function definitions(t3code) {
  const index = new Map();
  const declaring = /^(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=/gm;
  for (const path of T3_DEFINING.flatMap((dir) => walk(join(t3code, dir)))) {
    if (!path.endsWith(".ts") || path.endsWith(".test.ts")) continue;
    const text = stripComments(readFileSync(path, "utf8"));
    for (const match of text.matchAll(declaring)) {
      const statement = statementAt(text, match.index);
      index.set(match[1], index.has(match[1]) ? `${index.get(match[1])}\n${statement}` : statement);
    }
  }
  return index;
}

// A statement from `start` to its `;`, or to the next blank line or top-level declaration, with brackets balanced.
function statementAt(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' || char === "'" || char === "`") {
      let end = i + 1;
      while (end < text.length && text[end] !== char) end += text[end] === "\\" ? 2 : 1;
      i = end;
    } else if ("([{".includes(char)) depth += 1;
    else if (")]}".includes(char)) depth -= 1;
    else if (depth === 0 && (char === ";" || /^\n(?:\n|export\b|const\b|function\b|import\b|type\b|interface\b)/.test(text.slice(i, i + 12)))) {
      return text.slice(start, i + 1).trim();
    }
  }
  return text.slice(start).trim();
}

// Code with each string's contents blanked, so a word in a description is not taken for a name.
function withoutStrings(text) {
  return text.replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
}

// A tool's declaration and the text of each schema or constant it names, followed DEPTH steps. Only capitalized
// names count: a lowercase `const`, such as `check`, is too common a name to match to one definition.
function fingerprint(declaration, index) {
  const parts = new Map([["declaration", declaration]]);
  let frontier = [declaration];
  for (let step = 0; step < DEPTH; step += 1) {
    const next = [];
    for (const text of frontier) {
      for (const [name] of withoutStrings(text).matchAll(/\b[A-Z][\w$]*\b/g)) {
        if (parts.has(name) || !index.has(name)) continue;
        parts.set(name, index.get(name));
        next.push(index.get(name));
      }
    }
    frontier = next;
  }
  return parts;
}

// T3 facts for kind 4: each tool the list or the skipped list names whose declaration, or a schema or description
// that declaration names, changed between `oldTree` and `newTree`. Tools added or removed are check-t3-tools.mjs's.
export function t3Facts({ oldTree, newTree, root }) {
  const listed = readToolList(join(root, "adapters", "t3-tools.txt")).tools;
  const reasons = skippedReasons(join(root, "adapters", "t3-tools-skipped.txt"));
  const before = sourceDeclarations(oldTree, { listed });
  const after = sourceDeclarations(newTree, { listed });
  const beforeIndex = definitions(oldTree);
  const afterIndex = definitions(newTree);
  return [...listed, ...reasons.keys()]
    .filter((name) => before.has(name) && after.has(name))
    .sort()
    .map((name) => {
      const old = fingerprint(before.get(name), beforeIndex);
      const now = fingerprint(after.get(name), afterIndex);
      const parts = [...new Set([...old.keys(), ...now.keys()])].filter((part) => old.get(part) !== now.get(part));
      return { name, parts, skipped: reasons.get(name) };
    })
    .filter(({ parts }) => parts.length > 0);
}
