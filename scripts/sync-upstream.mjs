#!/usr/bin/env node
// Replace upstream/pstack/ with cursor/plugins/pstack at a ref (default: main).
// Usage: node scripts/sync-upstream.mjs [ref]

import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "https://github.com/cursor/plugins.git";
const ref = process.argv[2] ?? "main";

const git = (cwd, ...args) => execFileSync("git", ["-c", "core.autocrlf=false", ...args], { cwd, encoding: "utf8" }).trim();

const work = mkdtempSync(join(tmpdir(), "pstack-sync-"));
try {
  git(work, "init", "-q");
  git(work, "remote", "add", "origin", REPO);
  git(work, "sparse-checkout", "set", "pstack");
  git(work, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", ref);
  git(work, "checkout", "-q", "FETCH_HEAD");
  const sha = git(work, "rev-parse", "HEAD");

  const dest = join(ROOT, "upstream", "pstack");
  rmSync(dest, { recursive: true, force: true });
  cpSync(join(work, "pstack"), dest, { recursive: true });
  writeFileSync(join(ROOT, "upstream", "UPSTREAM"), `repo: ${REPO}\nref: ${ref}\ncommit: ${sha}\n`);
  console.log(`upstream/pstack synced to ${sha}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
