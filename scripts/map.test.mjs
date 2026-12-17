// map.mjs sorts each skill file into overridden, mapped or untouched, and links its Cursor names to adapter rows.
// Usage: node --test scripts/map.test.mjs

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const MAP = join(dirname(fileURLToPath(import.meta.url)), "map.mjs");
const skill = (name, body) => `---\nname: ${name}\ndescription: A test skill.\n---\n\n# ${name}\n\n${body}\n`;
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const gamma = skill("gamma", "Wait with `/loop`.");
const delta = skill("delta", "Ask the user.");

const COPY = {
  "pstack/skills/alpha/SKILL.md": skill("alpha", "Spawn a `Task`."),
  "pstack/skills/beta/SKILL.md": skill("beta", "No Cursor names here."),
  "pstack/skills/gamma/SKILL.md": gamma,
  "pstack/skills/delta/SKILL.md": delta,
  "overrides/skills/delta/SKILL.md": skill("delta", "Spawn a `Task` as the Seats section says, then ask with `AskQuestion`."),
  "pstack/agents/poteto-agent.md": "# poteto-agent\n",
  "pstack/docs/guide/README.md": "# Guide\n",
  "pstack/README.md": "# pstack\n",
  "pstack/LICENSE": "MIT\n",
  "overrides/skills/gamma/SKILL.md": skill("gamma", "Call `watch_pull_request`, then end your turn."),
  "overrides/pins.json": JSON.stringify({ "skills/gamma/SKILL.md": sha256(gamma), "skills/delta/SKILL.md": sha256(delta) }),
  "t3.md": ["## Tools", "", "| Cursor | T3 Code |", "| --- | --- |", "| `Task` | Your session's subagent tool. |", "| A `/loop` wake | Call `watch_pull_request`. |", "| `AskQuestion` | Your session's question tool. |", "", "## Seats", "", "How every seat runs.", ""].join("\n"),
  "t3-tools.txt": "watch_pull_request\n",
  "OVERRIDES.md": "# Overrides\n\n## skills/gamma/SKILL.md\n\nWhy: T3 wakes the thread.\n\n- Waits with `watch_pull_request`.\n",
};

function map(out) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-map-"));
  try {
    for (const [path, text] of Object.entries(COPY)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    const args = [MAP, "--pstack", join(dir, "pstack"), "--adapter", join(dir, "t3.md"), "--overrides", join(dir, "overrides"), "--notes", join(dir, "OVERRIDES.md")];
    const run = spawnSync(process.execPath, out ? [...args, "--out", join(dir, "map.html")] : [...args, "--json"], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    return out ? readFileSync(join(dir, "map.html"), "utf8") : JSON.parse(run.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const byPath = (data) => Object.fromEntries(data.files.map((file) => [file.path, file]));

test("sorts files into overridden, mapped and untouched", () => {
  const files = byPath(map());
  assert.equal(files["skills/alpha/SKILL.md"].kind, "mapped");
  assert.equal(files["skills/beta/SKILL.md"].kind, "untouched");
  assert.equal(files["skills/gamma/SKILL.md"].kind, "overridden");
});

test("links a Cursor name to the adapter row that maps it, with its line", () => {
  const data = map();
  const [term] = byPath(data)["skills/alpha/SKILL.md"].terms;
  assert.equal(term.key, "`Task`");
  assert.deepEqual(term.lines, [8]);
  assert.match(data.rows[term.rows[0]].t3, /subagent tool/);
});

test("an override shows what it removed and added, and the T3 tools it uses", () => {
  const gammaFile = byPath(map())["skills/gamma/SKILL.md"];
  assert.ok(gammaFile.diff.some(([op, text]) => op === "-" && text.includes("/loop")));
  assert.ok(gammaFile.diff.some(([op, text]) => op === "+" && text.includes("watch_pull_request")));
  assert.deepEqual(gammaFile.tools, ["watch_pull_request"]);
});

test("an override's diff comes in git-style hunks, each naming what it drops and adds", () => {
  // One hunk: the adapter line generate.mjs adds under the title sits within 3 lines of the override's change.
  const [hunk, ...rest] = byPath(map())["skills/gamma/SKILL.md"].hunks;
  assert.equal(rest.length, 0);
  assert.deepEqual([hunk.old, hunk.new], [[5, 5], [5, 7]]);
  assert.equal(hunk.heading, "gamma");
  assert.deepEqual([hunk.add, hunk.del, hunk.generated], [3, 1, false]);
  assert.deepEqual(hunk.dropped, ["/loop"]);
  assert.deepEqual(hunk.tools, ["watch_pull_request"]);
});

test("an override carries its summary from the notes file", () => {
  const { note } = byPath(map())["skills/gamma/SKILL.md"];
  assert.deepEqual(note, { why: "T3 wakes the thread.", changes: ["Waits with `watch_pull_request`."] });
});

test("docs/OVERRIDES.md has one section for each pinned override", () => {
  const root = join(dirname(MAP), "..");
  const pinned = Object.keys(JSON.parse(readFileSync(join(root, "overrides", "pins.json"), "utf8"))).sort();
  const notes = [...readFileSync(join(root, "docs", "OVERRIDES.md"), "utf8").matchAll(/^## (.+)$/gm)].map(([, path]) => path.trim()).sort();
  assert.deepEqual(notes, pinned);
});

test("flags an adapter row or section that only one override uses (decision 16)", () => {
  const data = map();
  const { sections, flags, terms } = byPath(data)["skills/delta/SKILL.md"];
  assert.deepEqual(sections, ["Seats"]);
  assert.deepEqual(flags.sections, ["Seats"]);
  const ask = terms.find((term) => term.key === "`AskQuestion`").rows[0];
  const task = terms.find((term) => term.key === "`Task`").rows[0];
  // alpha ships upstream's text and also uses the `Task` row, so that row is shared and stays in the adapter.
  assert.deepEqual(flags.rows, [ask]);
  assert.ok(!flags.rows.includes(task));
});

test("the page embeds the data so a closing script tag in a skill cannot end it", () => {
  const page = map(true);
  assert.ok(!page.includes("/*DATA*/null"));
  assert.equal(page.match(/<\/script>/g).length, 2);
});
