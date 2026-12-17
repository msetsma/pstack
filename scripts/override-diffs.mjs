#!/usr/bin/env node
// Print the sync PR comment that shows upstream's diff of each file an override replaces (docs/PLAN.md, step 9).
// .github/workflows/sync-upstream.yml runs it after the sync, before it commits, so `git diff <base>` shows what the
// sync changed. The comment's first line is MARKER, so the workflow finds and edits its earlier comment.
// Usage: node scripts/override-diffs.mjs [--base <ref>] [--root <dir>]
// It prints the comment and exits 0. When no file an override replaces changed, the comment says so in one line.

import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const MARKER = "<!-- pstack:override-diffs -->";
const NONE = "No file that an override replaces changed in this sync.";
// GitHub refuses a comment over 65,536 characters. Diffs past this budget are named but not shown.
const BUDGET = 60000;

const { values: args } = parseArgs({ options: { base: { type: "string" }, root: { type: "string" } } });
const ROOT = args.root ? resolve(args.root) : join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = args.base ?? "HEAD";

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function fence(text) {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map(([run]) => run.length));
  return "`".repeat(longest + 1);
}

const overrides = walk(join(ROOT, "overrides"))
  .map((path) => relative(join(ROOT, "overrides"), path).split("\\").join("/"))
  .filter((path) => path !== "pins.json")
  .sort();
const sections = [];
let used = 0;
for (const path of overrides) {
  const diff = execFileSync("git", ["-c", "core.autocrlf=false", "diff", "--no-color", BASE, "--", `upstream/pstack/${path}`], { cwd: ROOT, encoding: "utf8" });
  if (!diff) continue;
  const hunks = diff.slice(Math.max(0, diff.indexOf("\n@@") + 1));
  const marks = fence(hunks);
  const shown = used + hunks.length <= BUDGET;
  if (shown) used += hunks.length;
  sections.push(
    `### \`overrides/${path}\``,
    "",
    shown ? [`${marks}diff`, hunks.trimEnd(), marks].join("\n") : `Too long to show here. Run \`git diff origin/main -- upstream/pstack/${path}\` on this branch.`,
    "",
  );
}
const body = [
  MARKER,
  sections.length
    ? "Upstream changed these files, which `overrides/` replaces. Carry each change into its override, then set its pin in `overrides/pins.json` to the hash `generate.mjs --check` prints. The `pstack-maintain` skill drafts these carries."
    : NONE,
  "",
  ...sections,
];
console.log(body.join("\n").trimEnd());
