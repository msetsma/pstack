#!/usr/bin/env node
// Build the installable outputs from upstream/pstack/: one plugin tree per agent harness in plugins/,
// and the flat `skills/` folder in dist/ that `npx skills` installs (docs/PLAN.md, step 1a).
// Port of cursor/plugins scripts/generate-pstack-harness-trees.mjs, extended to several harnesses.
// The claude-code tree starts from upstream's harness/pstack/claude-code/. Fork additions may change it (docs/DECISIONS.md, decision 10).
// Usage: node scripts/generate.mjs [--check]
//        node scripts/generate.mjs --pstack <dir> --adapter <file>   lint the dist output of a test copy, write nothing

import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve as absolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: { check: { type: "boolean" }, pstack: { type: "string" }, adapter: { type: "string" } },
});
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// A test copy (--pstack) builds only the dist output and writes nothing.
const TEST_COPY = args.pstack !== undefined;
const PSTACK = TEST_COPY ? absolute(args.pstack) : join(ROOT, "upstream", "pstack");
const T3_ADAPTER = args.adapter ? absolute(args.adapter) : join(ROOT, "adapters", "t3.md");
const SKILLS = join(PSTACK, "skills");
const OUT = join(ROOT, "plugins");
const DIST = join(ROOT, "dist");
const HARNESS_SKILL = "pstack-harness";
const GUIDE = "docs/guide";
const COMMAND = "node scripts/generate.mjs";
const UPSTREAM_GITHUB = "https://github.com/cursor/plugins";
const FORK_GITHUB = "https://github.com/msetsma/pstack";
const LINK = /\]\(([^)\s]+)\)/g;
const upstreamManifest = () => readFileSync(join(PSTACK, "plugin.json"));

const HARNESSES = TEST_COPY ? [] : [
  {
    tree: "claude-code",
    label: "Claude Code",
    adapterSource: join(PSTACK, "docs/harness/claude-code.md"),
    adapterPath: "docs/harness/claude-code.md",
    extras: {},
    manifests: () => ({ "plugin.json": upstreamManifest(), ".claude-plugin/plugin.json": upstreamManifest() }),
  },
  {
    tree: "codex",
    label: "Codex",
    adapterSource: join(ROOT, "adapters/codex.md"),
    adapterPath: "docs/harness/codex.md",
    extras: { "assets/logo.png": join(PSTACK, "assets/logo.png") },
    manifests: (contentHash) => ({ ".codex-plugin/plugin.json": codexManifest(contentHash) }),
  },
];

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
    // Cursor runs a skill by its folder name; Claude Code and Codex list it by its frontmatter `name`, so the two must match.
    const frontmatter = readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const name = frontmatter.match(/^name:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
    if (name !== skill) problems.push(`skills/${skill}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
    if (!SKILL_NAME.test(skill) || skill.length > 64) problems.push(`skills/${skill} is not lowercase words joined by hyphens, at most 64 characters`);
  }
  const adapters = [...HARNESSES.map(({ label, adapterSource }) => ({ label, source: adapterSource })), { label: "T3", source: T3_ADAPTER }];
  for (const { label, source } of adapters) {
    const adapter = readFileSync(source, "utf8");
    for (const [key, using] of users) {
      if (!adapter.includes(key)) problems.push(`${label} adapter has no row for ${key}, used by ${using.join(", ")}`);
    }
  }
  for (const skill of skills) {
    if (RESERVED_NAMES.has(skill)) problems.push(`skills/${skill} clashes with a provider's built-in /${skill} once the pstack: prefix is gone`);
  }
  if (skills.includes(HARNESS_SKILL)) problems.push(`skills/${HARNESS_SKILL} clashes with the generated skill that holds the adapter and guide`);
  return problems;
}

// The pstack-relative path that a relative link in `from` points at, if that path exists in upstream or the tree.
function resolve(from, href, files) {
  const target = href.replace(/[#?].*/, "");
  if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return undefined;
  const path = posix.join(posix.dirname(from), target).replace(/\/$/, "");
  return existsSync(join(PSTACK, path)) || has(files, path) ? path : undefined;
}

function has(files, path) {
  return files.has(path) || [...files.keys()].some((key) => key.startsWith(`${path}/`));
}

function codexManifest(contentHash) {
  const upstream = JSON.parse(upstreamManifest().toString("utf8"));
  const manifest = {
    name: upstream.name,
    version: `${upstream.version}+codex.${contentHash}`,
    description: upstream.description,
    author: upstream.author,
    homepage: FORK_GITHUB,
    repository: FORK_GITHUB,
    license: upstream.license,
    keywords: upstream.keywords,
    skills: "./skills/",
    interface: {
      displayName: "pstack",
      shortDescription: "Rigorous agent workflows: playbooks, principles, and review panels.",
      longDescription: upstream.description,
      developerName: upstream.author.name,
      category: "Coding",
      capabilities: ["Interactive", "Read", "Write"],
      websiteURL: `${UPSTREAM_GITHUB}/tree/main/pstack`,
      defaultPrompt: ["$poteto-mode fix this bug: repro first, then fix and verify.", "$poteto-help which skill fits my task?"],
      logo: "./assets/logo.png",
    },
  };
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

function contentHash(files) {
  const hash = createHash("sha256");
  for (const path of [...files.keys()].sort()) hash.update(path).update("\0").update(files.get(path).bytes).update("\0");
  return hash.digest("hex").slice(0, 8);
}

function rewriteLinks(files) {
  for (const [path, entry] of files) {
    if (!path.endsWith(".md")) continue;
    const text = entry.bytes.toString("utf8").replace(LINK, (link, href) => {
      const target = resolve(path, href, files);
      if (!target || target.split("/")[0] === ".." || has(files, target)) return link;
      const kind = statSync(join(PSTACK, target)).isDirectory() ? "tree" : "blob";
      return `](${UPSTREAM_GITHUB}/${kind}/main/pstack/${target}${href.slice(href.search(/[#?]|$/))})`;
    });
    entry.bytes = Buffer.from(text);
  }
}

function render(harness, classes) {
  // Skills read the adapter, the guide, and the README at runtime, so the harness never fetches them.
  const copies = [...walk(SKILLS), ...walk(join(PSTACK, "agents")), ...walk(join(PSTACK, GUIDE)), join(PSTACK, "README.md")];
  const files = new Map(copies.map((path) => [relative(PSTACK, path).split("\\").join("/"), file(path)]));
  files.set(harness.adapterPath, file(harness.adapterSource));
  const line =
    `In ${harness.label}, read [the ${harness.label} adapter](../../${harness.adapterPath}) once per session before you follow this skill. ` +
    `It maps the Cursor names in pstack skills to ${harness.label}.`;
  for (const [skill, { wrap }] of classes) {
    const entry = files.get(`skills/${skill}/SKILL.md`);
    if (wrap) entry.bytes = Buffer.from(entry.bytes.toString("utf8").replace(/^(# .*)\n+/m, `$1\n\n${line}\n\n`));
  }
  files.set("LICENSE", file(join(PSTACK, "LICENSE")));
  for (const [path, source] of Object.entries(harness.extras)) files.set(path, file(source));
  rewriteLinks(files);
  const hash = contentHash(files);
  for (const [path, bytes] of Object.entries(harness.manifests(hash))) files.set(path, { bytes, executable: false });
  return files;
}

// A harness installs only its tree, so a relative link that works from pstack/ has to work inside the tree too.
function danglingLinks(harness, files) {
  const dangling = [];
  for (const [path, entry] of files) {
    if (!path.endsWith(".md")) continue;
    for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK)) {
      const target = resolve(path, href, files);
      if (target && !has(files, target)) dangling.push(`plugins/${harness.tree}/${path} links to ${href}, which is not in the tree`);
    }
  }
  return dangling;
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

function treeReadme() {
  const trees = HARNESSES.map((h) => `- \`${h.tree}/\`: ${h.label}. Adapter: \`${h.adapterPath}\`.`).join("\n");
  return `# Generated plugin trees

This folder is generated from \`upstream/pstack/\` and \`adapters/\`. Do not edit it by hand.

${trees}

Each tree leaves out the rest of \`pstack/\`, such as \`automations\`. A relative link to a pstack file that a tree leaves out points at that file on GitHub \`main\` in cursor/plugins instead.

After syncing upstream or editing an adapter, run \`${COMMAND}\` from the repository root and commit the result.
`;
}

function checkDrift(rendered) {
  const onDisk = new Map(existsSync(OUT) ? walk(OUT).map((path) => [relative(OUT, path).split("\\").join("/"), file(path)]) : []);
  const drifted = [...new Set([...rendered.keys(), ...onDisk.keys()])].sort().filter((path) => {
    const [want, have] = [rendered.get(path), onDisk.get(path)];
    // Windows cannot store the executable bit, so compare it only where the filesystem keeps it.
    const modeDiffers = process.platform !== "win32" && want?.executable !== have?.executable;
    return !want || !have || !want.bytes.equals(have.bytes) || modeDiffers;
  });
  for (const path of drifted.slice(0, 20)) console.log(`plugins/${path}`);
  if (drifted.length > 0) {
    console.log(`plugins/ is out of date. Run \`${COMMAND}\` and commit the result.`);
    process.exit(1);
  }
  console.log("plugins/ is up to date.");
}

function write(out, rendered) {
  rmSync(out, { recursive: true, force: true });
  for (const [path, { bytes, executable }] of rendered) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), bytes);
    chmodSync(join(out, path), executable ? 0o755 : 0o644);
  }
}

const classes = new Map(skills.map((skill) => [skill, classify(skill)]));
const problems = lint(classes);
const rendered = new Map([["README.md", { bytes: Buffer.from(treeReadme()), executable: false }]]);
for (const harness of HARNESSES) {
  const files = render(harness, classes);
  problems.push(...danglingLinks(harness, files));
  for (const [path, entry] of files) rendered.set(`${harness.tree}/${path}`, entry);
}
const dist = renderDist(classes);
problems.push(...dist.problems);
for (const problem of problems) console.log(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);

const wrapped = [...classes.values()].filter(({ wrap }) => wrap).length;
if (TEST_COPY) {
  console.log(`${skills.length} skills pass the dist checks.`);
} else if (args.check) {
  checkDrift(rendered);
} else {
  write(OUT, rendered);
  // dist/ is not committed. Step 1b of docs/PLAN.md publishes it to the dist branch.
  write(DIST, dist.files);
  console.log(`${HARNESSES.length} trees and dist/, ${skills.length} skills, ${wrapped} SKILL.md files with the adapter line`);
}
