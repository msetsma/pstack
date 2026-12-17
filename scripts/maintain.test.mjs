// maintain.mjs reports one planted change of each kind it can see in test copies of upstream and T3 Code, and
// override-diffs.mjs shows upstream's diff of an overridden file.
// Usage: node --test scripts/maintain.test.mjs

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPTS = dirname(fileURLToPath(import.meta.url));

function write(root, tree) {
  for (const [path, text] of Object.entries(tree)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

const UPSTREAM = {
  "skills/recall/SKILL.md": "---\nname: recall\n---\n\n# Recall\n\nRead your chats.\n",
  "skills/arena/SKILL.md": "---\nname: arena\n---\n\n# Arena\n\nRun the runners.\n",
};
const TOOLS = "apps/server/src/mcp/toolkits/thread/tools.ts";
const SCHEMAS = "packages/contracts/src/thread.ts";
const T3 = {
  [TOOLS]: [
    'import { SearchInput } from "@t3tools/contracts";',
    'const Search = Tool.make("t3_thread_search", {',
    '  description: "Search threads. Skips subagent threads.",',
    "  parameters: SearchInput,",
    "});",
    'const Read = Tool.make("t3_thread_read", { description: "Read a thread.", parameters: Schema.Struct({}) });',
    'const Workflow = Tool.make("t3_workflow", { description: "Hidden from threads.", parameters: Schema.Struct({}) });',
  ].join("\n"),
  [SCHEMAS]: 'export const SearchInput = Schema.Struct({ query: Schema.String });\n\nexport const Unused = Schema.String;\n',
};
const REPO = {
  "adapters/t3.md": "# T3 adapter\n\n| Find a thread | `t3_thread_search`, then `t3_thread_read`. |\n",
  "adapters/t3-tools.txt": "# T3 tools\nt3_thread_read\nt3_thread_search\n",
  "adapters/t3-tools-skipped.txt": "# Tools no skill uses.\n\n# Hidden from threads: agents use the t3 CLI.\n# Move it only if T3 offers it.\nt3_workflow\n",
  "overrides/skills/arena/SKILL.md": "---\nname: arena\n---\n\n# Arena\n\nRun the runners, then read each with `t3_thread_read`.\n",
  "overrides/pins.json": "{}\n",
};

function run({ upstream = {}, t3 = {}, repo = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-maintain-test-"));
  try {
    write(join(dir, "old"), UPSTREAM);
    write(join(dir, "new"), { ...UPSTREAM, ...upstream });
    write(join(dir, "t3-old"), T3);
    write(join(dir, "t3-new"), { ...T3, ...t3 });
    write(join(dir, "repo"), { ...REPO, ...repo });
    const args = ["--root", "repo", "--upstream-old", "old", "--upstream-new", "new", "--t3-old", "t3-old", "--t3-new", "t3-new"];
    return spawnSync(process.execPath, [join(SCRIPTS, "maintain.mjs"), ...args], { cwd: dir, encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function section(stdout, kind) {
  return stdout.split(/^#{2,3} /m).find((part) => part.startsWith(`Kind ${kind}:`)) ?? "";
}

test("no change reports none of any kind", () => {
  const { status, stdout, stderr } = run();
  assert.equal(status, 0, stderr);
  for (const kind of [1, 2, 3]) assert.match(section(stdout, kind), /None\./);
  assert.match(section(stdout, 4), /No tool added or removed/);
  assert.match(section(stdout, 4), /changed:\n\nNone\./);
});

test("kind 1: a new upstream skill", () => {
  const { stdout } = run({ upstream: { "skills/grill/SKILL.md": "---\nname: grill\n---\n\n# Grill\n" } });
  assert.match(section(stdout, 1), /`skills\/grill`/);
});

test("kind 2: a change to a file an override replaces names the override, the pin and the diff", () => {
  const { stdout } = run({ upstream: { "skills/arena/SKILL.md": "---\nname: arena\n---\n\n# Arena\n\nRun three runners.\n" } });
  const kind2 = section(stdout, 2);
  assert.match(kind2, /`overrides\/skills\/arena\/SKILL\.md`/);
  assert.match(kind2, /Upstream's new hash: `[0-9a-f]{64}`/);
  assert.match(kind2, /-Run the runners\.\n\+Run three runners\./);
  assert.doesNotMatch(section(stdout, 3), /arena/);
});

test("kind 3: a Cursor name added to a file with no override", () => {
  const { stdout } = run({ upstream: { "skills/recall/SKILL.md": `${UPSTREAM["skills/recall/SKILL.md"]}Then ask the Cloud Agent to open a PR.\n` } });
  const kind3 = section(stdout, 3);
  assert.match(kind3, /`upstream\/pstack\/skills\/recall\/SKILL\.md`/);
  assert.match(kind3, /line 8 \(Cursor-only features\): Then ask the Cloud Agent/);
});

test("kind 3: a moved line is not an added line", () => {
  const { stdout } = run({ upstream: { "skills/recall/SKILL.md": "---\nname: recall\n---\n\nRead your chats.\n\n# Recall\n" } });
  assert.match(section(stdout, 3), /^Kind 3:[^\n]*\n\nNone\./);
  assert.match(section(stdout, 3), /`upstream\/pstack\/skills\/recall\/SKILL\.md`/);
});

test("kind 4: a changed description and a changed schema the declaration names", () => {
  const { stdout } = run({
    t3: {
      [TOOLS]: T3[TOOLS].replace("Skips subagent threads.", "Finds subagent threads too."),
      [SCHEMAS]: T3[SCHEMAS].replace("query: Schema.String", "query: Schema.String, includeSubagents: Schema.Boolean"),
    },
  });
  assert.match(section(stdout, 4), /- `t3_thread_search`: `declaration`, `SearchInput`/);
  assert.doesNotMatch(section(stdout, 4), /`t3_thread_read`/);
});

test("kind 4: a changed skipped tool quotes the reason it was skipped", () => {
  const { stdout } = run({ t3: { [TOOLS]: T3[TOOLS].replace("Hidden from threads.", "Offered to threads.") } });
  assert.match(section(stdout, 4), /- `t3_workflow`: `declaration`\n {2}- In `adapters\/t3-tools-skipped\.txt`, because: Hidden from threads: agents use the t3 CLI\. Move it only if T3 offers it\./);
});

test("kind 4: a new T3 tool comes from check-t3-tools.mjs", () => {
  const { stdout } = run({ t3: { [TOOLS]: `${T3[TOOLS]}\nconst Fork = Tool.make("t3_thread_fork", { description: "Fork.", parameters: Schema.Struct({}) });` } });
  assert.match(section(stdout, 4), /#### New T3 tools to consider[\s\S]*`t3_thread_fork`/);
});

test("override-diffs.mjs shows upstream's diff of an overridden file under the override's path", () => {
  const dir = mkdtempSync(join(tmpdir(), "pstack-override-diffs-"));
  try {
    write(dir, { ...Object.fromEntries(Object.entries(UPSTREAM).map(([path, text]) => [`upstream/pstack/${path}`, text])), ...REPO });
    const git = (...args) => execFileSync("git", ["-c", "core.autocrlf=false", "-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, encoding: "utf8" });
    git("init", "-q");
    git("add", ".");
    git("commit", "-qm", "base");
    const comment = () => execFileSync(process.execPath, [join(SCRIPTS, "override-diffs.mjs"), "--root", dir], { encoding: "utf8" });
    assert.match(comment(), /^<!-- pstack:override-diffs -->\nNo file that an override replaces changed/);
    write(dir, { "upstream/pstack/skills/arena/SKILL.md": "---\nname: arena\n---\n\n# Arena\n\n```sh\nrun\n```\n", "upstream/pstack/skills/recall/SKILL.md": "changed\n" });
    const body = comment();
    assert.match(body, /### `overrides\/skills\/arena\/SKILL\.md`\n\n````diff\n@@/);
    assert.match(body, /\+```sh/);
    assert.doesNotMatch(body, /recall/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
