// The worktree audit override keeps a worktree path with a space whole.
// Usage: node --test scripts/worktree-audit.test.mjs

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "overrides", "skills", "poteto-mode", "scripts", "worktree-audit.sh");
// On Windows, `bash` on the PATH can be WSL's, which can't read a Windows path. Prefer Git for Windows' bash, and
// use any bash only once it can read this script by its path.
function findBash() {
  const candidates = ["bash"];
  if (process.platform === "win32") {
    const execPath = spawnSync("git", ["--exec-path"], { encoding: "utf8" }).stdout?.trim();
    if (execPath) candidates.unshift(join(execPath, "..", "..", "..", "bin", "bash.exe"));
  }
  return candidates.find((bash) => spawnSync(bash, ["-c", 'test -f "$1"', "_", SCRIPT]).status === 0);
}
const BASH = findBash();

// The test runs no hooks from the user's git config: they could fail under whichever bash comes first on the PATH.
const git = (cwd, ...args) => {
  const { status, stderr } = spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", "-c", `core.hooksPath=${join(cwd, ".no-hooks")}`, ...args], { cwd, encoding: "utf8" });
  assert.equal(status, 0, stderr);
};

test("lists a worktree whose path has a space", { skip: !BASH && "no bash that can read this script is installed" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "pstack audit "));
  try {
    const repo = join(dir, "main repo");
    git(dir, "init", "-q", "-b", "main", repo);
    writeFileSync(join(repo, "a.txt"), "a\n");
    git(repo, "add", "a.txt");
    git(repo, "commit", "-q", "-m", "init");
    git(repo, "worktree", "add", "-q", "-b", "side", join(dir, "side tree"));
    const { status, stdout, stderr } = spawnSync(BASH, [SCRIPT, "-b", "main", repo], { encoding: "utf8", env: { ...process.env, PATH: process.env.PATH } });
    assert.equal(status, 0, stderr);
    const rows = stdout.split("\n").filter((line) => line.includes("\t") && !line.startsWith("SIZE"));
    assert.equal(rows.length, 1, stdout);
    assert.match(rows[0].split("\t").at(-1), /side tree$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
