#!/usr/bin/env node
// Print the facts a pstack-maintain report is built from (docs/PLAN.md, step 9): what changed in upstream pstack since
// upstream/UPSTREAM, and in T3 Code since adapters/T3CODE. The pstack-maintain skill reads this output and sorts it
// into findings. It writes nothing in this checkout: upstream's new copy and T3 Code go to a cache folder under the
// system's temporary folder, which it keeps so the skill can read upstream's new files and T3's history there.
// Usage: node scripts/maintain.mjs [--upstream-ref <ref>] [--t3-ref <ref>] [--t3code-remote <url or path>]
//   --upstream-ref  cursor/plugins ref to compare with. Default: the commit the open sync PR's branch,
//                   origin/sync/upstream, syncs to, or else main. Finding the open PR needs gh.
//   --t3-ref        pingdotgg/t3code ref to compare with. Default: main.
//   --t3code-remote where to fetch T3 Code from, such as a local clone. Default: GitHub.
// A test copy passes folders instead: --root <repo> --upstream-old <dir> --upstream-new <dir> --t3-old <dir> --t3-new <dir>.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { t3Facts, upstreamFacts } from "./maintain-facts.mjs";

const { values: args } = parseArgs({
  options: Object.fromEntries(
    ["root", "upstream-ref", "t3-ref", "t3code-remote", "upstream-old", "upstream-new", "t3-old", "t3-new"].map((name) => [name, { type: "string" }]),
  ),
});
const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const ROOT = args.root ? resolve(args.root) : join(SCRIPTS, "..");
const T3_REMOTE = args["t3code-remote"] ?? "https://github.com/pingdotgg/t3code.git";
const T3_PATHS = ["apps/server/src/mcp", "packages/shared", "packages/contracts"];
const CACHE = join(tmpdir(), "pstack-maintain");
const SYNC_BRANCH = "origin/sync/upstream";

const git = (cwd, ...rest) => execFileSync("git", ["-c", "core.autocrlf=false", ...rest], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const pinned = (path) => readFileSync(path, "utf8").match(/^commit: (\S+)$/m)?.[1];

// The sync branch counts only while its PR is open: a merged or closed PR leaves the branch behind, stale.
function syncPrOpen() {
  const found = spawnSync("gh", ["pr", "list", "--head", "sync/upstream", "--state", "open", "--json", "number", "--jq", "length"], { cwd: ROOT, encoding: "utf8" });
  if (found.error || found.status !== 0) {
    throw new Error(`gh could not list the open sync PR: ${found.error?.message ?? found.stderr.trim()}. Pass --upstream-ref to skip this lookup.`);
  }
  return Number(found.stdout.trim()) > 0;
}

function defaultUpstreamRef() {
  const found = spawnSync("git", ["rev-parse", "--verify", "-q", SYNC_BRANCH], { cwd: ROOT, encoding: "utf8" });
  if (found.status !== 0 || !syncPrOpen()) return "main";
  return git(ROOT, "show", `${SYNC_BRANCH}:upstream/UPSTREAM`).match(/^commit: (\S+)$/m)[1];
}

// Upstream pstack at `ref`, through sync-upstream.mjs, in a cache folder kept so the skill can read the new files.
function upstreamAt(ref) {
  mkdirSync(CACHE, { recursive: true });
  const out = mkdtempSync(join(CACHE, "upstream-"));
  execFileSync(process.execPath, [join(SCRIPTS, "sync-upstream.mjs"), ref, "--out", out], { stdio: ["ignore", "ignore", "inherit"] });
  return { dir: join(out, "upstream", "pstack"), commit: pinned(join(out, "upstream", "UPSTREAM")) };
}

// T3 Code's tool and schema folders at `ref`, from a shallow fetch into the cache repository.
function t3At(repo, ref) {
  git(repo, "fetch", "-q", "--depth", "1", T3_REMOTE, ref);
  const sha = git(repo, "rev-parse", "FETCH_HEAD");
  const tree = join(CACHE, "trees", sha);
  if (!existsSync(join(tree, T3_PATHS[0]))) {
    mkdirSync(tree, { recursive: true });
    git(repo, `--work-tree=${tree}`, "checkout", sha, "--", ...T3_PATHS);
  }
  return { tree, sha };
}

function t3Repo() {
  const repo = join(CACHE, "t3code");
  if (!existsSync(join(repo, ".git"))) {
    mkdirSync(repo, { recursive: true });
    git(repo, "init", "-q");
  }
  return repo;
}

// check-t3-tools.mjs's report on the new copy: tools T3 added or removed, and rows that name a removed one.
function toolDrift(tree) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(SCRIPTS, "check-t3-tools.mjs"), "--t3code", tree, "--root", ROOT], { encoding: "utf8" });
  if (status !== 0 && status !== 1) throw new Error(`check-t3-tools.mjs could not run: ${stderr.trim()}`);
  return stdout.trim();
}

function fence(text) {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map(([run]) => run.length));
  return "`".repeat(longest + 1);
}

function renderUpstream(facts) {
  const out = ["## Upstream pstack", "", "### Kind 1: new upstream skills", ""];
  out.push(...(facts.newSkills.length ? facts.newSkills.map((name) => `- \`skills/${name}\``) : ["None."]));
  if (facts.removedSkills.length) out.push("", "Removed upstream:", ...facts.removedSkills.map((name) => `- \`skills/${name}\``));
  out.push("", "### Kind 2: changes to files an override replaces", "");
  if (!facts.overrides.length) out.push("None.");
  for (const { path, pin, hash, diff } of facts.overrides) {
    out.push(`#### \`overrides/${path}\``, "");
    out.push(hash ? `Pin in \`overrides/pins.json\`: \`${pin}\`. Upstream's new hash: \`${hash}\`.` : "Upstream removed this file.");
    const marks = fence(diff);
    out.push("", `${marks}diff`, diff.trimEnd(), marks, "");
  }
  out.push("", "### Kind 3: Cursor names added to files with no override", "");
  if (!facts.cursorLines.length) out.push("None.");
  for (const { path, lines } of facts.cursorLines) {
    out.push(`- \`upstream/pstack/${path}\``, ...lines.map(({ line, text, terms }) => `  - line ${line} (${terms.join(", ")}): ${text.trim()}`));
  }
  out.push("", "Other changed files with no override, to read for a Cursor-only step no name catches:", "");
  out.push(...(facts.otherChanged.length ? facts.otherChanged.map((path) => `- \`upstream/pstack/${path}\``) : ["None."]));
  return out;
}

function renderT3({ drift, changed, server }) {
  const out = ["", "## T3 Code", "", "### Kind 4: T3 tools", "", "From `scripts/check-t3-tools.mjs`:", ""];
  // Its headings sit under this section's, so they drop to the next level.
  out.push(drift.replace(/^## /gm, "#### ") || "No tool added or removed, and no row names a missing tool.", "");
  out.push("Tools whose declaration, or a schema or description it names, changed:", "");
  if (!changed.length) out.push("None.");
  for (const { name, parts, skipped } of changed) {
    out.push(`- \`${name}\`: ${parts.map((part) => `\`${part}\``).join(", ")}`);
    if (skipped !== undefined) out.push(`  - In \`adapters/t3-tools-skipped.txt\`, because: ${skipped}`);
  }
  out.push("", "### Kind 5: T3 changes to read against the open checks", "");
  if (server === undefined) out.push("No history in a test copy.");
  else out.push(`${server.count} files under \`apps/server/src\` changed. List them with \`${server.command}\`, and read the ones an open check in \`docs/PLAN.md\` depends on.`);
  return out;
}

function readUpstream(header) {
  if (args["upstream-old"]) return upstreamFacts({ oldDir: resolve(args["upstream-old"]), newDir: resolve(args["upstream-new"]), root: ROOT });
  const now = upstreamAt(args["upstream-ref"] ?? defaultUpstreamRef());
  header.push(`Upstream: cursor/plugins \`${pinned(join(ROOT, "upstream", "UPSTREAM"))}\` (upstream/UPSTREAM) to \`${now.commit}\`. New copy: \`${now.dir}\`.`);
  return upstreamFacts({ oldDir: join(ROOT, "upstream", "pstack"), newDir: now.dir, root: ROOT });
}

function readT3(header) {
  if (args["t3-old"]) {
    const [oldTree, newTree] = [resolve(args["t3-old"]), resolve(args["t3-new"])];
    return { drift: toolDrift(newTree), changed: t3Facts({ oldTree, newTree, root: ROOT }) };
  }
  const repo = t3Repo();
  const before = t3At(repo, pinned(join(ROOT, "adapters", "T3CODE")));
  const after = t3At(repo, args["t3-ref"] ?? "main");
  const [from, to] = [before.sha.slice(0, 7), after.sha.slice(0, 7)];
  header.push(`T3 Code: pingdotgg/t3code \`${before.sha}\` (adapters/T3CODE) to \`${after.sha}\`. History: \`git -C ${repo} diff ${from} ${to}\`.`);
  const count = git(repo, "diff", "--name-only", before.sha, after.sha, "--", "apps/server/src").split("\n").filter(Boolean).length;
  const server = { count, command: `git -C ${repo} diff --stat ${from} ${to} -- apps/server/src` };
  return { drift: toolDrift(after.tree), changed: t3Facts({ oldTree: before.tree, newTree: after.tree, root: ROOT }), server };
}

const header = ["# pstack-maintain facts", ""];
const upstream = readUpstream(header);
const t3 = readT3(header);
console.log([...header, "", ...renderUpstream(upstream), ...renderT3(t3)].join("\n"));
