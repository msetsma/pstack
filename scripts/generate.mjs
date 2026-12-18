#!/usr/bin/env node
// Build dist/ from upstream/pstack/ and adapters/t3.md: the flat `skills/` folder that `npx skills` installs
// (docs/PLAN.md, step 1a). scripts/publish-dist.sh publishes it to the dist branch.
// The dist output may differ from upstream's own harness output (docs/DECISIONS.md, decision 10).
// Usage: node scripts/generate.mjs           build and lint dist/, then write it
//        node scripts/generate.mjs --check   build and lint dist/, write nothing
//        node scripts/generate.mjs --prefix <text>   ship skills under another name prefix, such as "" for none
//        node scripts/generate.mjs --pstack <dir> --adapter <file> [--overrides <dir>]   lint the dist output of a test copy, write nothing

import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve as absolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { TERMS } from "./cursor-terms.mjs";
import { exists, namedTools, readToolList } from "./t3-tools.mjs";

const { values: args } = parseArgs({
  options: { check: { type: "boolean" }, pstack: { type: "string" }, adapter: { type: "string" }, overrides: { type: "string" }, out: { type: "string" }, prefix: { type: "string", default: "pst3-" } },
});
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// A test copy (--pstack) writes nothing, unless --out names a folder for its dist.
const TEST_COPY = args.pstack !== undefined;
const PSTACK = TEST_COPY ? absolute(args.pstack) : join(ROOT, "upstream", "pstack");
const T3_ADAPTER = args.adapter ? absolute(args.adapter) : join(ROOT, "adapters", "t3.md");
// The T3 tool names the adapter may use. It sits next to the adapter, so a test copy brings its own.
const T3_TOOLS = join(dirname(T3_ADAPTER), "t3-tools.txt");
// Files that replace an upstream file in dist, at the same pstack-relative path (docs/DECISIONS.md, decision 4).
// A test copy uses no overrides unless it passes its own.
const OVERRIDES = args.overrides ? absolute(args.overrides) : TEST_COPY ? undefined : join(ROOT, "overrides");
const PINS = "pins.json";
// T3 workflow files a playbook installs in ~/.t3/workflows/ (docs/PLAN.md, step 7). They ship in the harness skill.
// A test copy ships none.
const T3_WORKFLOWS = TEST_COPY || !existsSync(join(ROOT, "t3-workflows")) ? undefined : join(ROOT, "t3-workflows");
const T3_WORKFLOWS_PATH = "t3-workflows";
const SKILLS = join(PSTACK, "skills");
const DIST = args.out ? absolute(args.out) : join(ROOT, "dist");
const HARNESS_SKILL = "pstack-harness";
const GUIDE = "docs/guide";
const AUTOMATIONS = "automations";
const UPSTREAM_GITHUB = "https://github.com/cursor/plugins";
const LINK = /\]\(([^)\s]+)\)/g;

const ROUTE_KEY = "Run another pstack skill";
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Every skill ships as `<prefix><name>` (docs/DECISIONS.md, decision 18). Upstream, the adapter and the overrides keep
// upstream's names, and the generator adds the prefix to its output.
const PREFIX = args.prefix;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function file(path) {
  return { bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 };
}

const skills = readdirSync(SKILLS).filter((name) => existsSync(join(SKILLS, name, "SKILL.md")));

function shippedName(skill) {
  return `${PREFIX}${skill}`;
}

// Add the prefix wherever shipped text names a skill to type or open: `/how`, **how** and `<skills>/how/`. A bare
// `how` stays, because it can be an ordinary word. The adapter says how to read one.
function prefixNames(text) {
  const names = [...skills, HARNESS_SKILL].join("|");
  return text
    .replace(new RegExp(`(?<![\\w.>:/-])/(${names})(?![\\w/-]|\\.\\w)`, "g"), (_, name) => `/${shippedName(name)}`)
    .replace(new RegExp(`\\*\\*(${names})\\*\\*`, "g"), (_, name) => `**${shippedName(name)}**`)
    .replace(new RegExp(`((?<!pstack/)\\bskills/|<skills>/|\`\\.\\./)(${names})(?=[/"\`])`, "g"), (_, before, name) => `${before}${shippedName(name)}`);
}

function classify(skill) {
  const dir = join(SKILLS, skill);
  const others = skills.filter((name) => name !== skill).join("|");
  const route = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
  const linksToSkill = (line, name) => line.includes(`(../${name}/`);
  const namesBareSkill = (line) =>
    [...line.matchAll(route)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));
  const usesCursorNames = new Set();
  for (const path of walk(dir).filter((path) => path.endsWith(".md"))) {
    const text = readFileSync(path, "utf8");
    for (const term of TERMS) if (term.re.test(text)) usesCursorNames.add(term.key);
    if (text.split("\n").some(namesBareSkill)) usesCursorNames.add(ROUTE_KEY);
  }
  const text = readFileSync(join(dir, "SKILL.md"), "utf8");
  const wrap = usesCursorNames.size > 0 && /^# /m.test(text);
  return { usesCursorNames, wrap };
}

function lint(classes) {
  const problems = [];
  const users = new Map();
  for (const [skill, { usesCursorNames, wrap }] of classes) {
    if (usesCursorNames.size > 0 && !wrap) problems.push(`skills/${skill}/SKILL.md uses Cursor names but has no H1`);
    for (const key of usesCursorNames) users.set(key, [...(users.get(key) ?? []), skill]);
    // Cursor runs a skill by its folder name; T3's providers list it by its frontmatter `name`, so the two must match.
    const frontmatter = readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const name = frontmatter.match(/^name:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
    if (name !== skill) problems.push(`skills/${skill}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
    if (!SKILL_NAME.test(skill) || shippedName(skill).length > 64) problems.push(`skills/${shippedName(skill)} is not lowercase words joined by hyphens, at most 64 characters`);
  }
  const adapter = readFileSync(T3_ADAPTER, "utf8");
  for (const [key, using] of users) {
    if (!adapter.includes(key)) problems.push(`T3 adapter has no row for ${key}, used by ${using.join(", ")}`);
  }
  problems.push(...unknownTools(adapter, { cursorColumn: true }));
  for (const [path, entry] of overrides.files) {
    problems.push(...unknownTools(entry.bytes.toString("utf8")).map((problem) => problem.replace("T3 adapter", `overrides/${path}`)));
  }
  problems.push(...overrides.problems);
  if (skills.includes(HARNESS_SKILL)) problems.push(`skills/${HARNESS_SKILL} clashes with the generated skill that holds the adapter and guide`);
  return problems;
}

// Every T3 tool the adapter or an override names must be in T3's tool list. The first cell of an adapter table row
// holds a Cursor name, such as `file_attachments`, so the adapter is checked without it.
function unknownTools(adapter, { cursorColumn = false } = {}) {
  const { tools, notTools } = readToolList(T3_TOOLS);
  const known = new Set([...tools, ...notTools]);
  return [...namedTools(adapter, { cursorColumn })].filter((name) => !exists(name, known)).map((name) => `T3 adapter names \`${name}\`, which is not in t3-tools.txt`);
}

// Each override is pinned to the sha256 of the upstream file it replaces. When upstream changes that file, the
// build fails until someone carries the change into the override and updates the pin.
function readOverrides() {
  const files = new Map();
  const problems = [];
  if (!OVERRIDES || !existsSync(OVERRIDES)) return { files, problems };
  const pinsPath = join(OVERRIDES, PINS);
  const pins = existsSync(pinsPath) ? JSON.parse(readFileSync(pinsPath, "utf8")) : {};
  for (const path of walk(OVERRIDES).map((full) => relative(OVERRIDES, full).split("\\").join("/")).filter((path) => path !== PINS)) {
    files.set(path, file(join(OVERRIDES, path)));
    const upstream = join(PSTACK, path);
    if (!existsSync(upstream)) {
      problems.push(`overrides/${path} replaces upstream/pstack/${path}, which does not exist`);
    } else if (!pins[path]) {
      problems.push(`overrides/${path} has no pin in overrides/${PINS}. Pin it to ${sha256(upstream)}`);
    } else if (pins[path] !== sha256(upstream)) {
      problems.push(`upstream/pstack/${path} changed since overrides/${path} was written. Carry the change into the override, then pin it to ${sha256(upstream)}`);
    }
  }
  for (const path of Object.keys(pins)) {
    if (!files.has(path)) problems.push(`overrides/${PINS} pins ${path}, which has no override`);
  }
  return { files, problems };
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function has(files, path) {
  return files.has(path) || [...files.keys()].some((key) => key.startsWith(`${path}/`));
}

// Where a pstack file lands in the flat install: each skill's folder gets the prefix, and the rest moves into the
// harness skill.
function flat(path) {
  if (path === "skills") return path;
  return path.startsWith("skills/") ? `skills/${shippedName(path.slice("skills/".length))}` : `skills/${shippedName(HARNESS_SKILL)}/${path}`;
}

function harnessSkill() {
  return `---
name: ${HARNESS_SKILL}
description: Shared files for the pstack skills in T3 Code, such as the T3 adapter, the guide, the README and the agent files. Other pstack skills link here. Use it only when one of them sends you to a file in it.
---

# pstack harness

This skill holds the files that the other pstack skills share. It does no task of its own.

- [The T3 adapter](t3.md) maps the Cursor names in pstack skills to T3 Code. Every pstack skill reads it once per session.
- [The pstack README](../../README.md) and [the guide](../../${GUIDE}/README.md).
- [The agent files](../../agents/), which a playbook gives a subagent to read.
${existsSync(join(PSTACK, AUTOMATIONS, "benny")) ? `- [The benny pack](../../${AUTOMATIONS}/benny/README.md), which triages new tracker issues and reproduces confirmed bugs. To set it up, follow its \`skills/setup-benny/SKILL.md\`.\n` : ""}${T3_WORKFLOWS ? `- [The T3 workflow files](../../${T3_WORKFLOWS_PATH}/), which a playbook copies into \`~/.t3/workflows/\` when the user asks for a run that survives a restart.\n` : ""}`;
}

// The flat `skills/` folder for `npx skills`. The CLI copies each skill's own folder only, so every link
// that leaves a skill has to land in another shipped skill, and a link to anything else fails the build.
function renderDist(classes) {
  // Automation packs, such as benny, ship in the harness skill. Their SKILL.md files are instructions a T3 workflow's
  // agents read, not skills the CLI installs.
  const automations = existsSync(join(PSTACK, AUTOMATIONS)) ? walk(join(PSTACK, AUTOMATIONS)) : [];
  const copies = [...walk(SKILLS), ...walk(join(PSTACK, "agents")), ...walk(join(PSTACK, GUIDE)), ...automations, join(PSTACK, "README.md"), join(PSTACK, "LICENSE")];
  const files = new Map(copies.map((path) => [relative(PSTACK, path).split("\\").join("/"), file(path)]));
  if (T3_WORKFLOWS) {
    for (const path of walk(T3_WORKFLOWS)) files.set(`${T3_WORKFLOWS_PATH}/${relative(T3_WORKFLOWS, path).split("\\").join("/")}`, file(path));
  }
  // An override replaces the text, not the mode: a script stays executable when upstream ships it so.
  for (const [path, entry] of overrides.files) files.set(path, { ...entry, executable: entry.executable || files.get(path)?.executable === true });
  files.set(`skills/${HARNESS_SKILL}/SKILL.md`, { bytes: Buffer.from(harnessSkill()), executable: false });
  files.set(`skills/${HARNESS_SKILL}/t3.md`, file(T3_ADAPTER));
  const line =
    `In T3 Code, read [the T3 adapter](../${HARNESS_SKILL}/t3.md) once per session before you follow this skill. ` +
    `It maps the Cursor names in pstack skills to T3 Code.`;
  for (const [skill, { wrap }] of classes) {
    const entry = files.get(`skills/${skill}/SKILL.md`);
    if (wrap) entry.bytes = Buffer.from(entry.bytes.toString("utf8").replace(/^(# .*)\n+/m, `$1\n\n${line}\n\n`));
  }
  const problems = [];
  const out = new Map();
  for (const [path, entry] of files) {
    if (path.endsWith(".md")) {
      const text = entry.bytes.toString("utf8").replace(LINK, (link, href) => {
        const target = href.replace(/[#?].*/, "");
        if (!target || target.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(target)) return link;
        const suffix = href.slice(target.length);
        const to = posix.join(posix.dirname(path), target).replace(/\/$/, "");
        if (has(files, to)) {
          const moved = posix.relative(posix.dirname(flat(path)), flat(to)) || ".";
          return `](${moved}${target.endsWith("/") ? "/" : ""}${suffix})`;
        }
        if (!to.startsWith("../") && existsSync(join(PSTACK, to))) {
          const kind = statSync(join(PSTACK, to)).isDirectory() ? "tree" : "blob";
          return `](${UPSTREAM_GITHUB}/${kind}/main/pstack/${to}${suffix})`;
        }
        problems.push(`dist/${flat(path)} links to ${href}, which does not exist`);
        return link;
      });
      const named = /^skills\/[^/]+\/SKILL\.md$/.test(path) ? text.replace(/^name:.*$/m, `name: ${shippedName(path.split("/")[1])}`) : text;
      entry.bytes = Buffer.from(prefixNames(named));
    } else if (path.startsWith(`${T3_WORKFLOWS_PATH}/`)) {
      entry.bytes = Buffer.from(prefixNames(entry.bytes.toString("utf8")));
    }
    out.set(flat(path), entry);
  }
  return { files: out, problems };
}

function write(out, rendered) {
  rmSync(out, { recursive: true, force: true });
  for (const [path, { bytes, executable }] of rendered) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), bytes);
    chmodSync(join(out, path), executable ? 0o755 : 0o644);
  }
}

const overrides = readOverrides();
const classes = new Map(skills.map((skill) => [skill, classify(skill)]));
const dist = renderDist(classes);
const problems = [...lint(classes), ...dist.problems];
for (const problem of problems) console.log(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);

const wrapped = [...classes.values()].filter(({ wrap }) => wrap).length;
if (args.check || (TEST_COPY && !args.out)) {
  console.log(`${skills.length} skills pass the dist checks.`);
} else {
  // dist/ is not committed. scripts/publish-dist.sh publishes it to the dist branch.
  write(DIST, dist.files);
  console.log(`dist/: ${skills.length} skills, ${wrapped} SKILL.md files with the adapter line`);
}
