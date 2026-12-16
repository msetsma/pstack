// check-t3-tools.mjs reports each row that names a tool missing from a test copy of T3 Code's source.
// Usage: node --test scripts/check-t3-tools.test.mjs

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CHECK = join(dirname(fileURLToPath(import.meta.url)), "check-t3-tools.mjs");

// A test copy of T3 Code that declares each tool the way T3's source does, and of this repo naming them.
const T3CODE = {
  "apps/server/src/mcp/toolkits/pullRequests/tools.ts": [
    'const Watch = Tool.make("watch_pull_request", {',
    'const Read = Tool.make("pull_request_read", {',
    "const Render = Tool.make(HTML_RENDER_TOOL_NAME, {",
  ].join("\n"),
  "apps/server/src/mcp/toolkits/preview/tools.ts": 'const Open = Tool.make("preview_open", {',
  "apps/server/src/mcp/McpToolExposure.ts": 'export const TOOL_CALL = "tool_call";',
  "apps/server/src/mcp/McpHttpServer.ts": "const proxy = { name: McpToolExposure.TOOL_CALL, description };",
  "apps/server/src/mcp/core.test.ts": 'const Fake = Tool.make("fake_test_tool", {',
  "packages/shared/src/htmlRender.ts": 'export const HTML_RENDER_TOOL_NAME = "html_render";',
};
const REPO = {
  "adapters/t3.md": [
    "# T3 adapter",
    "| `file_attachments` | List the paths in the brief. |",
    "| Wait for a PR | Call `watch_pull_request`, then read it with `pull_request_read`. |",
    "| Drive a browser | `preview_*`. |",
    "| Show HTML | `html_render`. Antigravity reaches it through `tool_call`. Effort is `thought_level`. |",
    "",
  ].join("\n"),
  "adapters/t3-tools.txt": [
    "# T3 tools",
    "html_render",
    "preview_open",
    "pull_request_read",
    "tool_call",
    "watch_pull_request",
    "# Not tools: option ids.",
    "thought_level",
    "",
  ].join("\n"),
  "overrides/skills/babysit/SKILL.md": "# babysit\n\nCall `watch_pull_request` and end your turn.\n",
};

function check({ t3code = {}, repo = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-t3-tools-"));
  try {
    const files = [
      ...Object.entries({ ...T3CODE, ...t3code }).map(([path, text]) => [join("t3code", path), text]),
      ...Object.entries({ ...REPO, ...repo }).map(([path, text]) => [join("repo", path), text]),
    ];
    for (const [path, text] of files) {
      if (text === undefined) continue;
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    return spawnSync(process.execPath, [CHECK, "--t3code", join(dir, "t3code"), "--root", join(dir, "repo")], { encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("matching tools report nothing", () => {
  const { status, stdout, stderr } = check();
  assert.equal(status, 0, stdout + stderr);
  assert.equal(stdout, "");
});

test("a tool removed from T3 reports each row that names it", () => {
  const { status, stdout } = check({
    t3code: { "apps/server/src/mcp/toolkits/pullRequests/tools.ts": T3CODE["apps/server/src/mcp/toolkits/pullRequests/tools.ts"].replace(/.*watch_pull_request.*\n/, "") },
  });
  assert.equal(status, 1);
  assert.match(stdout, /## Broken rows/);
  assert.match(stdout, /- `watch_pull_request`, named by:\n {2}- `adapters\/t3\.md:3`: \| Wait for a PR \|/);
  assert.match(stdout, /- `overrides\/skills\/babysit\/SKILL\.md:3`: Call `watch_pull_request`/);
  assert.doesNotMatch(stdout, /pull_request_read`, named by/);
});

test("a family with no tool left in T3 is broken", () => {
  const { status, stdout } = check({ t3code: { "apps/server/src/mcp/toolkits/preview/tools.ts": "" } });
  assert.equal(status, 1);
  assert.match(stdout, /- `preview_\*`, named by:\n {2}- `adapters\/t3\.md:4`/);
});

test("a tool declared through a constant counts", () => {
  const { status, stdout } = check({ t3code: { "packages/shared/src/htmlRender.ts": 'export const HTML_RENDER_TOOL_NAME = "html_show";' } });
  assert.equal(status, 1);
  assert.match(stdout, /- `html_render`, named by:\n {2}- `adapters\/t3\.md:5`/);
  assert.match(stdout, /## New T3 tools to consider[\s\S]*- `html_show`/);
});

test("a new T3 tool is listed to consider without failing", () => {
  const { status, stdout } = check({ t3code: { "apps/server/src/mcp/toolkits/preview/tools.ts": 'Tool.make("preview_open", {\nTool.make("preview_close", {' } });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /## New T3 tools to consider[\s\S]*- `preview_close`/);
  assert.doesNotMatch(stdout, /fake_test_tool/);
});

test("a list entry T3 dropped and no row names is stale", () => {
  const { status, stdout } = check({ repo: { "adapters/t3-tools.txt": REPO["adapters/t3-tools.txt"].replace("# Not tools", "t3_gone\n# Not tools") } });
  assert.equal(status, 1);
  assert.match(stdout, /## Stale list entries[\s\S]*- `t3_gone`/);
  assert.doesNotMatch(stdout, /thought_level/);
});
