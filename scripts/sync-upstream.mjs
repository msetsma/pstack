#!/usr/bin/env node
// Replace upstream/pstack/ with cursor/plugins/pstack at a ref (default: main).
// Usage: node scripts/sync-upstream.mjs [ref] [--out <dir>]
// --out writes <dir>/upstream/pstack and <dir>/upstream/UPSTREAM in place of this repo's, so a caller such as
// scripts/maintain.mjs can read upstream at a ref and leave the checkout untouched.

import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: args, positionals } = parseArgs({ options: { out: { type: "string" } }, allowPositionals: true });
const ROOT = args.out ? resolve(args.out) : join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "https://github.com/cursor/plugins.git";
const ref = positionals[0] ?? "main";

const git = (cwd, ...rest) => execFileSync("git", ["-c", "core.autocrlf=false", ...rest], { cwd, encoding: "utf8" }).trim();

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
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(work, "pstack"), dest, { recursive: true });
  writeFileSync(join(ROOT, "upstream", "UPSTREAM"), `repo: ${REPO}\nref: ${ref}\ncommit: ${sha}\n`);
  console.log(`upstream/pstack synced to ${sha}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
