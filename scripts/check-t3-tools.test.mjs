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
const PULL_REQUESTS = "apps/server/src/mcp/toolkits/pullRequests/tools.ts";
const PREVIEW = "apps/server/src/mcp/toolkits/preview/tools.ts";
const SERVER = "apps/server/src/mcp/McpHttpServer.ts";
const T3CODE = {
  [PULL_REQUESTS]: [
    'import { HTML_RENDER_MAX_HEIGHT, HTML_RENDER_TOOL_NAME as RENDER } from "@t3tools/shared/htmlRender";',
    "const READ = 'pull_request_read';",
    'const Watch = Tool.make("watch_pull_request", {',
    "  description: \"Ends your turn. See https://t3.codes/docs // not a comment\",",
    "const Read = Tool.make(READ, {",
    "const Render = Tool.make(RENDER, {",
  ].join("\n"),
  [PREVIEW]: "const Open = Tool.make('preview_open', {",
  "apps/server/src/mcp/McpToolExposure.ts": 'export const TOOL_CALL = "tool_call";',
  [SERVER]: [
    'import * as McpToolExposure from "./McpToolExposure.ts";',
    "server.addTool({ tool: new McpSchema.Tool({ name: McpToolExposure.TOOL_CALL, description }) });",
    "server.addTool({ tool: new McpSchema.Tool({ name: tool.name, description }) });",
  ].join("\n"),
  "apps/server/src/mcp/core.test.ts": 'const Fake = Tool.make("fake_test_tool", {',
  "packages/shared/package.json": JSON.stringify({ exports: { "./htmlRender": { types: "./src/htmlRender.ts", import: "./src/htmlRender.ts" } } }),
  "packages/shared/src/htmlRender.ts": 'export const HTML_RENDER_TOOL_NAME = "html_render";\nexport const HTML_RENDER_MAX_HEIGHT = 900;',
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

function check({ t3code = {}, repo = {}, noSource = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-t3-tools-"));
  try {
    const files = [
      ...Object.entries(noSource ? {} : { ...T3CODE, ...t3code }).map(([path, text]) => [join("t3code", path), text]),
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
    t3code: { [PULL_REQUESTS]: T3CODE[PULL_REQUESTS].replace(/.*watch_pull_request.*\n/, "") },
  });
  assert.equal(status, 1);
  assert.match(stdout, /## Broken rows/);
  assert.match(stdout, /- `watch_pull_request`, named by:\n {2}- `adapters\/t3\.md:3`: \| Wait for a PR \|/);
  assert.match(stdout, /- `overrides\/skills\/babysit\/SKILL\.md:3`: Call `watch_pull_request`/);
  assert.doesNotMatch(stdout, /pull_request_read`, named by/);
});

test("a family with no tool left in T3 is broken", () => {
  const { status, stdout } = check({ t3code: { [PREVIEW]: "" } });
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
  const { status, stdout } = check({ t3code: { [PREVIEW]: 'Tool.make("preview_open", {\nTool.make("preview_close", {' } });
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

function cannotCheck(result, reason) {
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.equal(result.stdout, "", "a check that cannot run must print no report");
  assert.match(result.stderr, reason);
}

test("a missing T3 Code checkout exits 2 with no report", () => {
  cannotCheck(check({ noSource: true }), /apps\/server\/src\/mcp is not in/);
});

test("a checkout with far fewer tools than the list exits 2 with no report", () => {
  cannotCheck(check({ t3code: { [PULL_REQUESTS]: "", [PREVIEW]: "", [SERVER]: "" } }), /declares 0 tools, fewer than half of the 5/);
});

test("a tool name that does not resolve exits 2 with no report", () => {
  cannotCheck(check({ t3code: { [PREVIEW]: "const Open = Tool.make(PREVIEW_OPEN, {" } }), /cannot resolve the tool name in .*preview\/tools\.ts: PREVIEW_OPEN/);
});

test("a constant resolves only from the module that defines or imports it", () => {
  const t3code = {
    [PREVIEW]: "const Open = Tool.make(SHADOW, {",
    "apps/server/src/mcp/toolkits/other/tools.ts": 'export const SHADOW = "preview_open";',
  };
  cannotCheck(check({ t3code }), /cannot resolve the tool name in .*: SHADOW/);
});

test("commented-out tools and unrelated name fields are not tools", () => {
  const t3code = {
    [PREVIEW]: [
      "const Open = Tool.make('preview_open', {",
      '// const Old = Tool.make("ghost_line", {',
      '/* const Older = Tool.make("ghost_block", {',
      "*/",
      'const DEFAULT_MODE = "deferred_mode";',
      "const options = { name: DEFAULT_MODE };",
    ].join("\n"),
  };
  const { status, stdout, stderr } = check({ t3code });
  assert.equal(status, 0, stdout + stderr);
  assert.equal(stdout, "");
});

test("an override's first table column is checked", () => {
  const { status, stdout } = check({ repo: { "overrides/skills/babysit/SKILL.md": "# babysit\n\n| `watch_pull_requests` | Wait. |\n" } });
  assert.equal(status, 1);
  assert.match(stdout, /- `watch_pull_requests`, named by:\n {2}- `overrides\/skills\/babysit\/SKILL\.md:3`/);
});

test("a tool in the skipped list is not new", () => {
  const { status, stdout, stderr } = check({
    t3code: { [PREVIEW]: 'Tool.make("preview_open", {\nTool.make("preview_close", {' },
    repo: { "adapters/t3-tools-skipped.txt": "# Skipped: no skill uses it.\npreview_close\n" },
  });
  assert.equal(status, 0, stdout + stderr);
  assert.equal(stdout, "");
});

test("a skipped entry T3 dropped is stale", () => {
  const { status, stdout } = check({ repo: { "adapters/t3-tools-skipped.txt": "# Skipped\nt3_gone\n" } });
  assert.equal(status, 1);
  assert.match(stdout, /## Stale list entries[\s\S]*`adapters\/t3-tools-skipped\.txt` lists these[\s\S]*- `t3_gone`/);
});
