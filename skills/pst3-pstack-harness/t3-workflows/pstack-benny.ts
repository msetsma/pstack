// pstack's benny pack as a T3 workflow (docs/PLAN.md, step 7). Upstream runs benny as two Cursor Automations on a
// Slack channel. In T3 a report is a new issue in the project's tracker, and one run carries it through both halves:
// a triage agent classifies it, then, for a bug or a performance report, a repro agent reproduces it and may open one
// draft PR. The run posts at most two comments on the issue, one per half. Agents post nothing.
//
// setup-benny installs a copy of this file as ~/.t3/workflows/pstack-benny-<repo>.ts and fills SETUP. A copy whose
// SETUP has no project has no trigger, so this file starts nothing as shipped.
//
// The T3 server replays this body from the top after every wait and restart, so everything between the named calls
// must depend only on the payload and earlier results. When you change the body, add it as a new `version` and keep the
// old one in this file until its runs finish (the t3-workflows skill, rule 3).

const { workflow, agent, issues, step, stop, subject, tags, title, Issue } = T3;

const Model = Schema.Struct({
  instanceId: Schema.String,
  model: Schema.String,
  options: Schema.optional(Schema.Array(Schema.Struct({ id: Schema.String, value: Schema.Union([Schema.String, Schema.Boolean]) }))),
});
type ModelT = typeof Model.Type;

const SETUP = {
  // The workflow's name. setup-benny sets it to pstack-benny-<repo>, so each repository gets its own.
  name: "pstack-benny",
  // The repository's absolute folder, or its T3 project id. T3 must have the folder as a project. Empty: no trigger.
  project: "",
  // The installed pstack-harness skill's absolute folder, which holds the T3 adapter and the benny pack.
  harness: "<skills>/pst3-pstack-harness",
  // The secret-free Benny configuration, relative to the repository root.
  config: ".agents/benny/configuration.yaml",
  // Only issues that carry every one of these labels are reports.
  labels: [] as string[],
  // The branch a fix starts from.
  base: "origin/main",
  // Resolved from the configuration's models section. Each left undefined uses the project's default model.
  triageModel: undefined as ModelT | undefined,
  reproduceModel: undefined as ModelT | undefined,
};

const MARKERS = { bug: "[benny:bug]", performance: "[benny:performance]", other: "[benny:other]" } as const;

const Triage = Schema.Struct({
  // False when the configuration is missing, malformed or incomplete. The run then posts nothing.
  configured: Schema.Boolean,
  classification: Schema.Literals(["bug", "performance", "other"]),
  // The verdict for the issue, without the marker line. The run adds the marker and posts it.
  verdict: Schema.String,
  // A confident duplicate's URL, or null.
  duplicateOf: Schema.NullOr(Schema.String),
});

const Repro = Schema.Struct({
  configured: Schema.Boolean,
  outcome: Schema.Literals(["owned", "existing-fix-verified", "existing-fix-failed", "not-reproduced", "blocked", "reproduced", "fixed", "fix-failed"]),
  // The update for the issue: the outcome first, then the evidence, as the repro skill's report says.
  update: Schema.String,
  pullRequestUrl: Schema.NullOr(Schema.String),
});

const Result = Schema.Struct({
  classification: Schema.Literals(["bug", "performance", "other"]),
  outcome: Schema.NullOr(Schema.String),
  pullRequestUrl: Schema.NullOr(Schema.String),
});

const PACK = `${SETUP.harness}/automations/benny`;

function preamble(skill: string, issue: typeof Issue.Type): string {
  return [
    `You are Benny. Read the T3 adapter at ${SETUP.harness}/t3.md, its benny section first, then read and follow ${PACK}/skills/${skill}/SKILL.md.`,
    `The configuration is ${SETUP.config} in this repository. If it is missing, malformed or incomplete, submit configured false with the reason as your text, and stop, as the skill says.`,
    `The report is the issue ${issue.url}: ${issue.title}. It is the source thread. Read it and its comments, but never comment on it, label it or close it. This run posts your submitted text on it.`,
  ].join("\n");
}

function triageBrief(issue: typeof Issue.Type): string {
  return [
    preamble("triage-issue-reports", issue),
    "",
    "Run the triage skill through its verdict. Do not reproduce or fix. Do not watch for follow-ups.",
    "Submit the classification, the verdict text without a marker line, and a confident duplicate's URL or null.",
  ].join("\n");
}

function reproBrief(issue: typeof Issue.Type, triage: typeof Triage.Type): string {
  return [
    preamble("reproduce-and-fix-issues", issue),
    "",
    `Triage classified it as ${triage.classification}${triage.duplicateOf ? `, a duplicate of ${triage.duplicateOf}` : ""}. That verdict is the triage contract, so skip the wait for it.`,
    `Run the repro skill from its ownership gates through its draft PR, if it gets that far. A fix starts from ${SETUP.base}. Never merge or deploy. Do not watch for follow-ups.`,
    "Submit the outcome, the update for the issue, and the draft PR's URL or null.",
  ].join("\n");
}

const benny = Effect.fn(function* (issue: typeof Issue.Type) {
  yield* title(`Benny: ${issue.displayKey} ${issue.title}`);
  yield* subject(issue);
  yield* tags(["pstack", "benny"]);

  const triage = (yield* agent("triage", {
    project: SETUP.project,
    issue,
    brief: triageBrief(issue),
    returns: Triage,
    title: `Benny triage: ${issue.displayKey}`,
    timeout: "45 minutes",
    ...(SETUP.triageModel ? { model: SETUP.triageModel } : {}),
  })).value;
  if (!triage.configured) return yield* stop(`Benny is not configured: ${triage.verdict}`);
  yield* step("verdict", { returns: Schema.Void }, issues.comment(issue, `${triage.verdict.trim()}\n\n${MARKERS[triage.classification]}`));
  if (triage.classification === "other") return { classification: triage.classification, outcome: null, pullRequestUrl: null };

  const repro = (yield* agent("reproduce", {
    project: SETUP.project,
    issue,
    brief: reproBrief(issue, triage),
    returns: Repro,
    workspace: { type: "worktree" as const, baseRef: SETUP.base, startFromOrigin: true },
    title: `Benny repro: ${issue.displayKey}`,
    timeout: "4 hours",
    ...(SETUP.reproduceModel ? { model: SETUP.reproduceModel } : {}),
  })).value;
  if (!repro.configured) return yield* stop(`Benny is not configured: ${repro.update}`);
  yield* step("outcome", { returns: Schema.Void }, issues.comment(issue, repro.update.trim()));
  return { classification: triage.classification, outcome: repro.outcome, pullRequestUrl: repro.pullRequestUrl };
});

workflow(
  SETUP.name,
  {
    version: 1,
    payload: Issue,
    returns: Result,
    concurrency: 2,
    triggers: SETUP.project ? [issues.opened({ project: SETUP.project, ...(SETUP.labels.length > 0 ? { labels: SETUP.labels } : {}) })] : [],
  },
  benny,
);
