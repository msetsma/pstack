#!/usr/bin/env node
// Build dist/ from upstream/pstack/ and adapters/t3.md: the flat `skills/` folder that `npx skills` installs
// (docs/PLAN.md, step 1a). scripts/publish-dist.sh publishes it to the dist branch.
// The dist output may differ from upstream's own harness output (docs/DECISIONS.md, decision 10).
// Usage: node scripts/generate.mjs           build and lint dist/, then write it
//        node scripts/generate.mjs --check   build and lint dist/, write nothing
//        node scripts/generate.mjs --pstack <dir> --adapter <file> [--overrides <dir>]   lint the dist output of a test copy, write nothing

import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve as absolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: { check: { type: "boolean" }, pstack: { type: "string" }, adapter: { type: "string" }, overrides: { type: "string" } },
});
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// A test copy (--pstack) writes nothing.
const TEST_COPY = args.pstack !== undefined;
const PSTACK = TEST_COPY ? absolute(args.pstack) : join(ROOT, "upstream", "pstack");
const T3_ADAPTER = args.adapter ? absolute(args.adapter) : join(ROOT, "adapters", "t3.md");
// The T3 tool names the adapter may use. It sits next to the adapter, so a test copy brings its own.
const T3_TOOLS = join(dirname(T3_ADAPTER), "t3-tools.txt");
// Files that replace an upstream file in dist, at the same pstack-relative path (docs/DECISIONS.md, decision 4).
// A test copy uses no overrides unless it passes its own.
const OVERRIDES = args.overrides ? absolute(args.overrides) : TEST_COPY ? undefined : join(ROOT, "overrides");
const PINS = "pins.json";
const SKILLS = join(PSTACK, "skills");
const DIST = join(ROOT, "dist");
const HARNESS_SKILL = "pstack-harness";
const GUIDE = "docs/guide";
const UPSTREAM_GITHUB = "https://github.com/cursor/plugins";
const LINK = /\]\(([^)\s]+)\)/g;
// A snake_case name in backticks, such as `watch_pull_request`, or a family, such as `preview_*`.
const TOOL_NAME = /`([a-z][a-z0-9]*(?:_[a-z0-9]+)*(?:_\*|(?:_[a-z0-9]+)))`/g;

const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: "`AskQuestion`", re: /AskQuestion/ },
  { key: "todolist", re: /\btodo ?list\b/i },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /poteto-agent/ },
  { key: "comment-sicko", re: /comment-sicko/ },
  { key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
  { key: "`environment: \"cloud\"`", re: /environment: "(cloud|local)"/ },
  { key: "cloud_base_branch", re: /cloud_base_branch/ },
  { key: "`run_in_background: true`", re: /run_in_background/ },
  { key: "`resume`", re: /`resume`/ },
  { key: "`file_attachments`", re: /file_attachments/ },
  { key: "claude-", re: /\bclaude-[a-z]+-\d/ },
  { key: "grok-", re: /\bgrok-\d/ },
  { key: "gpt-", re: /\bgpt-\d/ },
  { key: "inherit-parent", re: /inherit-parent/ },
  { key: "pstack-models.mdc", re: /pstack-models\.mdc/ },
  { key: ".cursor/skills/", re: /\.cursor\/skills/ },
  { key: "~/.cursor/plugins/", re: /\.cursor\/plugins|\.cursor-plugin/ },
  { key: ".cursor/rules/", re: /\.cursor\/rules|always-applied rule/ },
  { key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects/ },
  { key: "Cursor-only features", re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/ },
];
const ROUTE_KEY = "Run another pstack skill";
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// The flat install drops the `pstack:` prefix, so a skill named like a built-in command or bundled skill of a
// provider pstack is verified on would clash with it (docs/DECISIONS.md, decision 5).
const RESERVED_NAMES = new Set([
  // Claude Code
  "add-dir", "agents", "bug", "clear", "code-review", "compact", "config", "context", "cost", "doctor", "exit", "export",
  "help", "hooks", "ide", "init", "login", "logout", "loop", "mcp", "memory", "model", "permissions", "plugin",
  "pr-comments", "release-notes", "resume", "review", "rewind", "run", "schedule", "security-review", "simplify",
  "skills", "status", "statusline", "todos", "usage", "vim",
  // Codex
  "approvals", "diff", "feedback", "mention", "new", "quit", "undo",
]);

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
    if (!SKILL_NAME.test(skill) || skill.length > 64) problems.push(`skills/${skill} is not lowercase words joined by hyphens, at most 64 characters`);
  }
  const adapter = readFileSync(T3_ADAPTER, "utf8");
  for (const [key, using] of users) {
    if (!adapter.includes(key)) problems.push(`T3 adapter has no row for ${key}, used by ${using.join(", ")}`);
  }
  problems.push(...unknownTools(adapter));
  for (const [path, entry] of overrides.files) {
    problems.push(...unknownTools(entry.bytes.toString("utf8")).map((problem) => problem.replace("T3 adapter", `overrides/${path}`)));
  }
  problems.push(...overrides.problems);
  for (const skill of skills) {
    if (RESERVED_NAMES.has(skill)) problems.push(`skills/${skill} clashes with a provider's built-in /${skill} once the pstack: prefix is gone`);
  }
  if (skills.includes(HARNESS_SKILL)) problems.push(`skills/${HARNESS_SKILL} clashes with the generated skill that holds the adapter and guide`);
  return problems;
}

// Every T3 tool the adapter names must be in T3's tool list. The first cell of a table row holds a Cursor
// name, such as `file_attachments`, so only the rest of the adapter is checked.
function unknownTools(adapter) {
  const known = readFileSync(T3_TOOLS, "utf8").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  const t3Text = adapter.split("\n").map((line) => (line.startsWith("|") ? line.split("|").slice(2).join("|") : line)).join("\n");
  const named = new Set([...t3Text.matchAll(TOOL_NAME)].map(([, name]) => name));
  const exists = (name) => (name.endsWith("_*") ? known.some((tool) => tool.startsWith(name.slice(0, -1))) : known.includes(name));
  return [...named].filter((name) => !exists(name)).map((name) => `T3 adapter names \`${name}\`, which is not in t3-tools.txt`);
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

// Where a pstack file lands in the flat install: skills keep their folder, and the rest moves into the harness skill.
function flat(path) {
  return path === "skills" || path.startsWith("skills/") ? path : `skills/${HARNESS_SKILL}/${path}`;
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
`;
}

// The flat `skills/` folder for `npx skills`. The CLI copies each skill's own folder only, so every link
// that leaves a skill has to land in another shipped skill, and a link to anything else fails the build.
function renderDist(classes) {
  const copies = [...walk(SKILLS), ...walk(join(PSTACK, "agents")), ...walk(join(PSTACK, GUIDE)), join(PSTACK, "README.md"), join(PSTACK, "LICENSE")];
  const files = new Map(copies.map((path) => [relative(PSTACK, path).split("\\").join("/"), file(path)]));
  for (const [path, entry] of overrides.files) files.set(path, { ...entry });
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
      entry.bytes = Buffer.from(text);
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
if (TEST_COPY || args.check) {
  console.log(`${skills.length} skills pass the dist checks.`);
} else {
  // dist/ is not committed. scripts/publish-dist.sh publishes it to the dist branch.
  write(DIST, dist.files);
  console.log(`dist/: ${skills.length} skills, ${wrapped} SKILL.md files with the adapter line`);
}
