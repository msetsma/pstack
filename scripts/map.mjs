#!/usr/bin/env node
// Build map.html: a page that shows how each pstack skill file reaches T3. It reads the same inputs as
// scripts/generate.mjs and builds dist/ with it, so the page matches what ships, except that it leaves out the
// `pst3-` name prefix. Otherwise every mention of a skill would show as a change.
// Usage: node scripts/map.mjs                       write map.html at the repository root
//        node scripts/map.mjs --out <file>          write the page somewhere else
//        node scripts/map.mjs --json                print the page's data instead
//        node scripts/map.mjs --pstack <dir> --adapter <file> [--overrides <dir>] [--notes <file>]   map a test copy

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve as absolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { TERMS } from "./cursor-terms.mjs";
import { namedTools as allNamed, readToolList } from "./t3-tools.mjs";

const { values: args } = parseArgs({
  options: { pstack: { type: "string" }, adapter: { type: "string" }, overrides: { type: "string" }, notes: { type: "string" }, out: { type: "string" }, json: { type: "boolean" } },
});
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const TEST_COPY = args.pstack !== undefined;
const PSTACK = TEST_COPY ? absolute(args.pstack) : join(ROOT, "upstream", "pstack");
const ADAPTER = args.adapter ? absolute(args.adapter) : join(ROOT, "adapters", "t3.md");
const OVERRIDES = args.overrides ? absolute(args.overrides) : TEST_COPY ? undefined : join(ROOT, "overrides");
// What each override changes and why, one `## <path>` section per override. A test copy has none unless it passes one.
const NOTES = args.notes ? absolute(args.notes) : TEST_COPY ? undefined : join(ROOT, "docs", "OVERRIDES.md");
const OUT = args.out ? absolute(args.out) : join(ROOT, "map.html");

// Option ids such as `thought_level` look like tool names, and t3-tools.txt lists them apart, so the map drops them.
const NOT_TOOLS = new Set(readToolList(join(dirname(ADAPTER), "t3-tools.txt")).notTools);
const namedTools = (text) => new Set([...allNamed(text)].filter((name) => !NOT_TOOLS.has(name)));
// The line generate.mjs adds under the title of every skill it wraps. A hunk of only this line is the generator's.
const ADAPTER_LINE = /^In T3 Code, read \[the T3 adapter\]/;
const posixPath = (path) => path.split("\\").join("/");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// The generator is the one source of what ships, so the map builds dist/ with it rather than repeating its rules.
function buildDist() {
  const out = mkdtempSync(join(tmpdir(), "pstack-map-"));
  const pass = TEST_COPY ? ["--pstack", PSTACK, "--adapter", ADAPTER, ...(OVERRIDES ? ["--overrides", OVERRIDES] : [])] : [];
  const run = spawnSync(process.execPath, [join(HERE, "generate.mjs"), ...pass, "--prefix", "", "--out", out], { encoding: "utf8" });
  if (run.status !== 0) {
    rmSync(out, { recursive: true, force: true });
    throw new Error(`generate.mjs failed, so there is no dist to map:\n${run.stdout}${run.stderr}`);
  }
  return out;
}

// Adapter table rows, each with its section heading. The first cell is the Cursor name or pstack step.
function adapterRows(text) {
  const rows = [];
  let section = "";
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    if (!line.startsWith("|") || /^\|\s*-/.test(line) || /^\|\s*-/.test(lines[index + 1] ?? "")) return;
    const [cursor, ...rest] = line.slice(1, line.endsWith("|") ? -1 : undefined).split(/(?<!\\)\|/).map((cell) => cell.trim());
    const t3 = rest.join(" | ");
    rows.push({ id: rows.length, line: index + 1, section, cursor, t3, tools: [...namedTools(t3)] });
  });
  return rows;
}

function termsIn(text) {
  const found = [];
  const lines = text.split("\n");
  for (const term of TERMS) {
    const at = lines.flatMap((line, index) => (term.re.test(line) ? [index + 1] : []));
    if (at.length > 0) found.push({ key: term.key, lines: at });
  }
  return found;
}

// Line diff by longest common subsequence. Skill files are a few hundred lines, so n*m is small.
function diff(before, after) {
  const a = before.split("\n");
  const b = after.split("\n");
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { ops.push(["=", a[i++]]); j++; }
    else if (i < a.length && (j === b.length || lcs[i + 1][j] >= lcs[i][j + 1])) ops.push(["-", a[i++]]);
    else ops.push(["+", b[j++]]);
  }
  return ops;
}

// Group the diff into git-style hunks with 3 lines of context. Each hunk names its line ranges, the heading it sits
// under in the shipped file, the Cursor names it drops and the T3 tools it adds.
function hunks(ops, shipped, context = 3) {
  const at = [];
  let oldNo = 0;
  let newNo = 0;
  for (const [op] of ops) {
    at.push([oldNo, newNo]);
    if (op !== "+") oldNo++;
    if (op !== "-") newNo++;
  }
  const groups = [];
  ops.forEach(([op], index) => {
    if (op === "=") return;
    const last = groups.at(-1);
    if (last && index - last[1] - 1 <= 2 * context) last[1] = index;
    else groups.push([index, index]);
  });
  const headings = headingsOf(shipped);
  return groups.map(([first, last]) => {
    const from = Math.max(0, first - context);
    const to = Math.min(ops.length, last + context + 1);
    const slice = ops.slice(from, to);
    const text = (sign) => slice.filter(([op]) => op === sign).map(([, line]) => line).join("\n");
    const [removed, added] = [text("-"), text("+")];
    const before = namedTools(removed);
    return {
      from,
      to,
      old: [at[from][0] + 1, slice.filter(([op]) => op !== "+").length],
      new: [at[from][1] + 1, slice.filter(([op]) => op !== "-").length],
      heading: headings.findLast((heading) => heading.line <= at[first][1] + 1)?.text ?? "",
      add: slice.filter(([op]) => op === "+").length,
      del: slice.filter(([op]) => op === "-").length,
      dropped: TERMS.filter(({ re }) => re.test(removed) && !re.test(added)).map(({ key }) => key),
      tools: [...namedTools(added)].filter((name) => !before.has(name)),
      generated: slice.filter(([op]) => op !== "=").every(([op, line]) => op === "+" && (line === "" || ADAPTER_LINE.test(line))),
    };
  });
}

// Markdown headings with their line numbers, skipping fenced code, where a `#` line is a comment.
function headingsOf(text) {
  let fenced = false;
  return text.split("\n").flatMap((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    return !fenced && /^#{1,6} /.test(line) ? [{ line: index + 1, text: line.replace(/^#+ /, "") }] : [];
  });
}

// docs/OVERRIDES.md: a `## <path>` section per override, with a `Why:` line and a bullet per change.
function readNotes() {
  const notes = new Map();
  if (!NOTES || !existsSync(NOTES)) return notes;
  let note;
  for (const line of readFileSync(NOTES, "utf8").split("\n")) {
    if (line.startsWith("## ")) notes.set(line.slice(3).trim(), (note = { why: "", changes: [] }));
    else if (note && line.startsWith("Why: ")) note.why = line.slice(5).trim();
    else if (note && line.startsWith("- ")) note.changes.push(line.slice(2).trim());
  }
  return notes;
}

function mapFiles(dist, rows, headings) {
  const notes = readNotes();
  const overridden = new Set(OVERRIDES && existsSync(OVERRIDES) ? walk(OVERRIDES).map((path) => posixPath(relative(OVERRIDES, path))) : []);
  const rowsFor = (key) => {
    const named = rows.filter((row) => row.cursor.includes(key));
    return (named.length > 0 ? named : rows.filter((row) => row.t3.includes(key))).map((row) => row.id);
  };
  return walk(join(PSTACK, "skills"))
    .map((path) => posixPath(relative(PSTACK, path)))
    .filter((path) => path.endsWith(".md"))
    .sort()
    .map((path) => {
      const upstream = readFileSync(join(PSTACK, path), "utf8");
      const shipped = readFileSync(join(dist, path), "utf8");
      const override = overridden.has(path);
      const terms = termsIn(override ? shipped : upstream).map((term) => ({ ...term, rows: rowsFor(term.key) }));
      // Adapter sections an override links to by name, such as "Seats step 2", "the Seats section" or "the Models rows".
      const sections = override ? headings.filter((name) => new RegExp(`\\b${name} (section|step \\d|rows?)`).test(shipped)) : [];
      const kind = override ? "overridden" : terms.length > 0 ? "mapped" : "untouched";
      const ops = override ? diff(upstream, shipped) : undefined;
      return {
        path,
        skill: path.split("/")[1],
        kind,
        terms,
        sections,
        text: kind === "mapped" ? upstream : undefined,
        diff: ops,
        hunks: override ? hunks(ops, shipped) : undefined,
        note: override ? (notes.get(path) ?? null) : undefined,
        tools: override ? [...namedTools(shipped)] : [],
      };
    });
}

// Decision 16: an adapter row or section that only one override uses belongs in that override. Flag each one.
function flagSingleUse(files) {
  const users = new Map();
  const use = (key, path) => users.set(key, new Set([...(users.get(key) ?? []), path]));
  for (const file of files) {
    file.terms.forEach((term) => term.rows.forEach((id) => use(`row:${id}`, file.path)));
    file.sections.forEach((name) => use(`section:${name}`, file.path));
  }
  return files.map((file) => {
    if (file.kind !== "overridden") return file;
    const single = (key) => users.get(key).size === 1;
    return {
      ...file,
      flags: {
        rows: [...new Set(file.terms.flatMap((term) => term.rows))].filter((id) => single(`row:${id}`)),
        sections: file.sections.filter((name) => single(`section:${name}`)),
      },
    };
  });
}

function upstreamCommit() {
  const file = join(dirname(PSTACK), "UPSTREAM");
  return existsSync(file) ? (readFileSync(file, "utf8").match(/^commit: (\w+)/m)?.[1] ?? "") : "";
}

const dist = buildDist();
try {
  const adapter = readFileSync(ADAPTER, "utf8");
  const rows = adapterRows(adapter);
  const headings = [...adapter.matchAll(/^## (.+)$/gm)].map(([, name]) => name.trim());
  const data = {
    upstream: upstreamCommit(),
    terms: TERMS.map(({ key, re }) => ({ key, source: re.source, flags: re.flags })),
    rows,
    files: flagSingleUse(mapFiles(dist, rows, headings)),
  };
  if (args.json) {
    process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
  } else {
    const page = readFileSync(join(HERE, "map-ui.html"), "utf8").replace("/*DATA*/null", () => JSON.stringify(data).replaceAll("</", "<\\/"));
    writeFileSync(OUT, page);
    const count = (kind) => data.files.filter((file) => file.kind === kind).length;
    const flagged = data.files.filter((file) => file.flags && file.flags.rows.length + file.flags.sections.length > 0).map((file) => file.path);
    if (flagged.length > 0) console.warn(`Adapter rows or sections only one override uses (decision 16): ${flagged.join(", ")}`);
    const missing = data.files.filter((file) => file.note === null).map((file) => file.path);
    if (NOTES && missing.length > 0) console.warn(`No summary in ${posixPath(relative(ROOT, NOTES))} for: ${missing.join(", ")}`);
    console.log(`${posixPath(relative(process.cwd(), OUT)) || OUT}: ${data.files.length} files, ${count("overridden")} overridden, ${count("mapped")} mapped by ${rows.length} adapter rows`);
  }
} finally {
  rmSync(dist, { recursive: true, force: true });
}
