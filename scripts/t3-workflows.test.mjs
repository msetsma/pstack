// Each file in t3-workflows/ is erasable TypeScript that registers one workflow named after the file, as the T3
// server loads it: Node's type stripping, with T3, Effect, Schema, Option, Duration and Schedule as globals.
// This loads each file with stand-ins for those globals, so it checks the file's shape, not its run.
// Usage: node --test scripts/t3-workflows.test.mjs

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "t3-workflows");
// The names a workflow file may take from T3, per T3 Code's t3-workflows skill.
const T3_NAMES = [
  "workflow", "step", "agent", "ask", "wait", "sleep", "title", "tags", "subject", "stop", "skip", "invoke", "within",
  "store", "signal", "signalAll", "start", "runs", "cancel", "issues", "pullRequests", "every", "daily", "webhook",
  "Tick", "WebhookRequest", "Issue", "IssueDetail", "PullRequest", "PullRequestStanding",
];

// A value any property read or call on returns another such value, so schema building and Effect calls go through.
function anything() {
  const target = function () {};
  return new Proxy(target, { get: (_, key) => (key === Symbol.toPrimitive ? () => "" : anything()), apply: () => anything() });
}

function load(file) {
  const registered = [];
  const T3 = Object.fromEntries(T3_NAMES.map((name) => [name, anything()]));
  T3.workflow = (name, options) => registered.push({ name, options });
  const globals = { T3, Effect: anything(), Schema: anything(), Option: anything(), Duration: anything(), Schedule: anything() };
  const code = stripTypeScriptTypes(readFileSync(join(DIR, file), "utf8"));
  vm.runInNewContext(code, globals, { filename: file });
  return registered;
}

for (const file of readdirSync(DIR).filter((name) => name.endsWith(".ts"))) {
  test(`${file} registers ${basename(file, ".ts")} once, with a version`, () => {
    const registered = load(file);
    assert.deepEqual(registered.map(({ name }) => name), [basename(file, ".ts")]);
    assert.ok(Number.isInteger(registered[0].options.version), "version is an integer");
    assert.doesNotMatch(readFileSync(join(DIR, file), "utf8"), /^\s*import\s.*["']effect["']/m, "never imports effect");
  });
}
