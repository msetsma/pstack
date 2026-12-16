#!/usr/bin/env node
// Compare the T3 tools that adapters/t3.md, overrides/ and adapters/t3-tools.txt name with the tools T3 Code's
// source declares (docs/PLAN.md, step 8). .github/workflows/t3-tools.yml runs it weekly against T3 Code's main
// branch and opens an issue with its report. Tools in adapters/t3-tools-skipped.txt were triaged and no skill uses
// them, so they are never reported as new.
// Usage: node scripts/check-t3-tools.mjs --t3code <dir> [--root <dir>]
// It prints a Markdown report when a row names a tool T3 no longer has, or T3 has a tool the list lacks, and
// prints nothing when both match. It exits 1 when a row or list entry is broken, 0 when none is, and 2 when it cannot
// read T3 Code's source or this repo. On 2 it prints nothing to stdout, so no report is mistaken for a clean one.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve as absolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { exists, linesNaming, namedTools, readToolList, SourceLayoutError, sourceTools } from "./t3-tools.mjs";

const LIST = "adapters/t3-tools.txt";
const SKIPPED = "adapters/t3-tools-skipped.txt";
const ADAPTER = "adapters/t3.md";
const CANNOT_CHECK = 2;

// Any failure to read T3 Code or this repo exits 2, never 1, so the workflow can tell it from a broken row.
process.on("uncaughtException", (error) => {
  console.error(error instanceof SourceLayoutError ? `T3 Code's source is not laid out as expected: ${error.message}` : error.stack);
  process.exit(CANNOT_CHECK);
});

const { values: args } = parseArgs({ options: { t3code: { type: "string" }, root: { type: "string" } } });
if (!args.t3code) {
  console.error("Usage: node scripts/check-t3-tools.mjs --t3code <dir> [--root <dir>]");
  process.exit(CANNOT_CHECK);
}
const ROOT = args.root ? absolute(args.root) : join(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// The adapter and each Markdown override, by repo-relative path.
function namingFiles() {
  const overrides = join(ROOT, "overrides");
  const paths = [ADAPTER];
  if (existsSync(overrides)) paths.push(...walk(overrides).filter((path) => path.endsWith(".md")).map((path) => relative(ROOT, path).split("\\").join("/")));
  return paths.map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8"), cursorColumn: path === ADAPTER }));
}

const { tools: listed, notTools } = readToolList(join(ROOT, LIST));
const skipped = existsSync(join(ROOT, SKIPPED)) ? readToolList(join(ROOT, SKIPPED)).tools : [];
const t3 = sourceTools(absolute(args.t3code), { listed });
const files = namingFiles();

// A name a row uses that T3 does not declare. Option ids under the list's `Not tools` heading are not tools.
const named = new Set(files.flatMap(({ text, cursorColumn }) => [...namedTools(text, { cursorColumn })]));
const broken = [...named].filter((name) => !notTools.includes(name) && !exists(name, t3)).sort();
const stale = listed.filter((name) => !t3.has(name) && !broken.includes(name)).sort();
const staleSkipped = skipped.filter((name) => !t3.has(name)).sort();
const added = [...t3].filter((name) => !listed.includes(name) && !skipped.includes(name)).sort();

const report = [];
if (broken.length > 0) {
  report.push("## Broken rows", "", "These rows name a T3 tool that T3 Code no longer declares. Map each to the tool that replaced it, or remove the row.", "");
  for (const name of broken) {
    report.push(`- \`${name}\`, named by:`);
    for (const { path, text, cursorColumn } of files) {
      for (const { line, text: row } of linesNaming(text, name, { cursorColumn })) report.push(`  - \`${path}:${line}\`: ${row}`);
    }
  }
  report.push("");
}
if (stale.length > 0) {
  report.push("## Stale list entries", "", `\`${LIST}\` lists these, but T3 Code no longer declares them. Remove them from the list.`, "");
  report.push(...stale.map((name) => `- \`${name}\``), "");
}
if (staleSkipped.length > 0) {
  if (stale.length === 0) report.push("## Stale list entries", "");
  report.push(`\`${SKIPPED}\` lists these, but T3 Code no longer declares them. Remove them from it.`, "");
  report.push(...staleSkipped.map((name) => `- \`${name}\``), "");
}
if (added.length > 0) {
  report.push("## New T3 tools to consider", "", `T3 Code declares these, but neither \`${LIST}\` nor \`${SKIPPED}\` lists them. Add each to the list, and map it in \`adapters/t3.md\`, where a skill would use it. Otherwise add it to \`${SKIPPED}\` with the reason.`, "");
  report.push(...added.map((name) => `- \`${name}\``), "");
}

if (report.length > 0) console.log(report.join("\n").trimEnd());
else console.error(`T3 Code declares every tool ${LIST} and ${SKIPPED} list, and no other.`);
process.exit(broken.length > 0 || stale.length > 0 || staleSkipped.length > 0 ? 1 : 0);
