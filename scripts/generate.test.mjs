// Each dist check in generate.mjs fails on a test copy of pstack built to trigger it.
// Usage: node --test scripts/generate.test.mjs

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const GENERATE = join(dirname(fileURLToPath(import.meta.url)), "generate.mjs");

const skill = (name, body) => `---\nname: ${name}\ndescription: A test skill.\n---\n\n# ${name}\n\n${body}\n`;

// A test copy that passes every check. Each case changes one file.
const VALID = {
  "pstack/skills/alpha/SKILL.md": skill("alpha", "Spawn a `Task`. See [the guide](../../docs/guide/README.md) and [beta](../beta/SKILL.md)."),
  "pstack/skills/beta/SKILL.md": skill("beta", "No Cursor names here."),
  "pstack/agents/poteto-agent.md": "# poteto-agent\n",
  "pstack/docs/guide/README.md": "# Guide\n\nStart with [alpha](../../skills/alpha/SKILL.md).\n",
  "pstack/README.md": "# pstack\n",
  "pstack/LICENSE": "MIT\n",
  "t3.md": [
    "| `Task` | Your session's subagent tool. |",
    "| `file_attachments` | List the paths in the brief. |",
    "| Wait for a PR | Call `watch_pull_request`, or drive a browser with `preview_*`. |",
    "",
  ].join("\n"),
  "t3-tools.txt": "# T3 tools\nwatch_pull_request\npreview_open\n",
};

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

function generate(changes, { overrides = false, executable = [], inspect } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-generate-"));
  try {
    for (const [path, text] of Object.entries({ ...VALID, ...changes })) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    for (const path of executable) chmodSync(join(dir, path), 0o755);
    const args = [GENERATE, "--pstack", join(dir, "pstack"), "--adapter", join(dir, "t3.md")];
    if (overrides) args.push("--overrides", join(dir, "overrides"));
    if (inspect) args.push("--out", join(dir, "dist"));
    const { status, stdout } = spawnSync(process.execPath, args, { encoding: "utf8" });
    return { status, stdout, seen: inspect && status === 0 ? inspect(join(dir, "dist")) : undefined };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a valid test copy passes", () => {
  const { status, stdout } = generate({});
  assert.equal(status, 0, stdout);
});

test("fails on a Cursor term with no adapter row", () => {
  const { status, stdout } = generate({ "pstack/skills/beta/SKILL.md": skill("beta", "Ask with `AskQuestion`.") });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL T3 adapter has no row for `AskQuestion`, used by beta/);
});

test("fails on a broken relative link", () => {
  const { status, stdout } = generate({ "pstack/skills/beta/SKILL.md": skill("beta", "See [gone](../../docs/guide/gone.md).") });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL dist\/skills\/pst3-beta\/SKILL\.md links to \.\.\/\.\.\/docs\/guide\/gone\.md, which does not exist/);
});

const shipped = (body) => {
  const { status, stdout, seen } = generate(
    { "pstack/skills/beta/SKILL.md": skill("beta", body) },
    { inspect: (dist) => readFileSync(join(dist, "skills/pst3-beta/SKILL.md"), "utf8") },
  );
  assert.equal(status, 0, stdout);
  return seen;
};

test("ships each skill under the pst3- prefix, in its folder and its frontmatter name", () => {
  assert.match(shipped("Text."), /^---\nname: pst3-beta\n/);
});

test("prefixes the commands, skill references, paths and links in shipped text", () => {
  const text = shipped("Run `/alpha`, then /alpha. Use the **alpha** skill at `<skills>/alpha/SKILL.md` or [alpha](../alpha/SKILL.md). Its files are in `<skills>/pstack-harness/`.");
  assert.ok(
    text.includes("Run `/pst3-alpha`, then /pst3-alpha. Use the **pst3-alpha** skill at `<skills>/pst3-alpha/SKILL.md` or [alpha](../pst3-alpha/SKILL.md). Its files are in `<skills>/pst3-pstack-harness/`."),
    text,
  );
});

test("leaves words, file paths and other commands that only look like a skill name", () => {
  const body = "Avoid the word `alpha`. See `src/alpha`, `/alpha/x`, `/alpha.ts`, `/alpha-two` and `/pstack:alpha`.";
  assert.ok(shipped(body).includes(body));
});

test("fails on a skill name that is too long once prefixed", () => {
  const name = "a".repeat(60);
  const { status, stdout } = generate({ [`pstack/skills/${name}/SKILL.md`]: skill(name, "Text.") });
  assert.equal(status, 1);
  assert.match(stdout, /at most 64 characters/);
});

test("fails on a skill named like the generated harness skill", () => {
  const { status, stdout } = generate({ "pstack/skills/pstack-harness/SKILL.md": skill("pstack-harness", "Mine.") });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL skills\/pstack-harness clashes with the generated skill/);
});

test("fails on a T3 tool name that does not exist", () => {
  const { status, stdout } = generate({ "t3.md": `${VALID["t3.md"]}| Read a PR | \`pull_request_reed\`. |\n` });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL T3 adapter names `pull_request_reed`, which is not in t3-tools\.txt/);
});

test("fails on a T3 tool family with no tool in it", () => {
  const { status, stdout } = generate({ "t3.md": `${VALID["t3.md"]}| Drive a simulator | \`device_*\`. |\n` });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL T3 adapter names `device_\*`, which is not in t3-tools\.txt/);
});

const OVERRIDE = skill("beta", "The T3 version. Call `watch_pull_request`.");
const PIN = (hash) => JSON.stringify({ "skills/beta/SKILL.md": hash });

test("a pinned override passes", () => {
  const { status, stdout } = generate(
    { "overrides/skills/beta/SKILL.md": OVERRIDE, "overrides/pins.json": PIN(sha256(VALID["pstack/skills/beta/SKILL.md"])) },
    { overrides: true },
  );
  assert.equal(status, 0, stdout);
});

test("fails when upstream changed a file since its override was pinned", () => {
  const { status, stdout } = generate(
    { "overrides/skills/beta/SKILL.md": OVERRIDE, "overrides/pins.json": PIN(sha256("an older upstream")) },
    { overrides: true },
  );
  assert.equal(status, 1);
  assert.match(stdout, /FAIL upstream\/pstack\/skills\/beta\/SKILL\.md changed since overrides\/skills\/beta\/SKILL\.md was written/);
});

test("fails on an override with no pin", () => {
  const { status, stdout } = generate({ "overrides/skills/beta/SKILL.md": OVERRIDE, "overrides/pins.json": "{}" }, { overrides: true });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL overrides\/skills\/beta\/SKILL\.md has no pin in overrides\/pins\.json/);
});

test("fails on an override of a file upstream does not have", () => {
  const { status, stdout } = generate({ "overrides/skills/gamma/SKILL.md": OVERRIDE, "overrides/pins.json": "{}" }, { overrides: true });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL overrides\/skills\/gamma\/SKILL\.md replaces upstream\/pstack\/skills\/gamma\/SKILL\.md, which does not exist/);
});

test("fails on an override that names a T3 tool that does not exist", () => {
  const { status, stdout } = generate(
    {
      "overrides/skills/beta/SKILL.md": skill("beta", "Call `watch_pull_requests`."),
      "overrides/pins.json": PIN(sha256(VALID["pstack/skills/beta/SKILL.md"])),
    },
    { overrides: true },
  );
  assert.equal(status, 1);
  assert.match(stdout, /FAIL overrides\/skills\/beta\/SKILL\.md names `watch_pull_requests`, which is not in t3-tools\.txt/);
});

test("fails on an override table that names a T3 tool that does not exist in its first column", () => {
  const { status, stdout } = generate(
    {
      "overrides/skills/beta/SKILL.md": skill("beta", "| `watch_pull_requests` | Wait for the PR. |"),
      "overrides/pins.json": PIN(sha256(VALID["pstack/skills/beta/SKILL.md"])),
    },
    { overrides: true },
  );
  assert.equal(status, 1);
  assert.match(stdout, /FAIL overrides\/skills\/beta\/SKILL\.md names `watch_pull_requests`, which is not in t3-tools\.txt/);
});

// Windows has no executable bit to set or read, so this case runs on Linux and macOS, as in CI.
test("an override of an executable upstream script stays executable", { skip: process.platform === "win32" && "no executable bit on Windows" }, () => {
  const script = "skills/beta/run.sh";
  const { status, stdout, seen } = generate(
    {
      [`pstack/${script}`]: "#!/bin/sh\necho upstream\n",
      [`overrides/${script}`]: "#!/bin/sh\necho t3\n",
      "overrides/pins.json": JSON.stringify({ [script]: sha256("#!/bin/sh\necho upstream\n") }),
    },
    { overrides: true, executable: [`pstack/${script}`], inspect: (dist) => statSync(join(dist, "skills/pst3-beta/run.sh")).mode & 0o111 },
  );
  assert.equal(status, 0, stdout);
  assert.notEqual(seen, 0);
});
