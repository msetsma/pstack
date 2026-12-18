// pstack's multi-phase plan as a T3 workflow (docs/PLAN.md, step 7). The multi-phase plan playbook starts it only
// when the user asks for a run that survives a restart, and copies this file into ~/.t3/workflows/ first.
//
// One run plans one change, asks the operator for a go, then builds each PR in its own worktree in dependency order.
// A PR starts once every PR it depends on has merged. The run never merges: the operator merges each PR, and the run
// waits for that. Start it with a key derived from the goal, such as `plan/<slug>/`, so a second start returns the
// same run.
//
// The T3 server replays this body from the top after every wait and restart, so everything between the named calls
// below must depend only on the payload and earlier results. When you change the body, add it as a new `version` and
// keep the old one in this file until its runs finish (the t3-workflows skill, rule 3).

const { workflow, agent, ask, pullRequests, stop, tags, title } = T3;

const Model = Schema.Struct({
  instanceId: Schema.String,
  model: Schema.String,
  options: Schema.optional(Schema.Array(Schema.Struct({ id: Schema.String, value: Schema.Union([Schema.String, Schema.Boolean]) }))),
});

const Payload = Schema.Struct({
  // The repository's absolute folder, or its T3 project id. T3 must have the folder as a project, or the first agent step fails.
  project: Schema.String,
  // What the plan changes, in the user's words.
  goal: Schema.String,
  // Lowercase words joined by hyphens. Names the run's branches: pstack/<slug>/<pr id>.
  slug: Schema.String,
  // The trunk every PR branches from. Default: origin/main.
  base: Schema.optional(Schema.String),
  // Resolved from ~/.pstack/models.md by the thread that starts the run: `judgment and prose` plans, and
  // `feature, refactoring` builds. Each is left out to use the project's default model.
  planner: Schema.optional(Model),
  builder: Schema.optional(Model),
});

const PlannedPr = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  dependsOn: Schema.Array(Schema.String),
  reviewGated: Schema.Boolean,
});

const Plan = Schema.Struct({
  planPath: Schema.String,
  summary: Schema.String,
  // Empty when the change is one or two files with an obvious approach, so the playbook skips the plan.
  prs: Schema.Array(PlannedPr),
});

const Built = Schema.Struct({
  url: Schema.String,
  branch: Schema.String,
  head: Schema.String,
  mergeReady: Schema.Boolean,
  notes: Schema.String,
});

const Result = Schema.Struct({
  planPath: Schema.String,
  merged: Schema.Array(Schema.Struct({ id: Schema.String, url: Schema.String })),
});

// The PRs in waves: each wave holds the PRs whose dependencies all sit in earlier waves.
function waves(prs: ReadonlyArray<typeof PlannedPr.Type>): { waves: string[][]; problem?: string } {
  const ids = new Set(prs.map((pr) => pr.id));
  for (const pr of prs) {
    const unknown = pr.dependsOn.filter((dep) => !ids.has(dep));
    if (unknown.length > 0) return { waves: [], problem: `${pr.id} depends on ${unknown.join(", ")}, which the plan does not have` };
  }
  const placed = new Set<string>();
  const out: string[][] = [];
  while (placed.size < prs.length) {
    const wave = prs.filter((pr) => !placed.has(pr.id) && pr.dependsOn.every((dep) => placed.has(dep))).map((pr) => pr.id);
    if (wave.length === 0) return { waves: [], problem: "the plan's dependencies form a cycle" };
    for (const id of wave) placed.add(id);
    out.push(wave);
  }
  return { waves: out };
}

function planBrief(goal: string, slug: string): string {
  return [
    "Run the multi-phase plan playbook of the poteto-mode skill (`/pst3-poteto-mode`) for this goal. Read the skill and that playbook first, and follow them.",
    "",
    `Goal: ${goal}`,
    "",
    "This run is a T3 workflow. You write the plan only. Do not implement, push, or open a PR.",
    `Write the plan file in this worktree and commit it on a branch named pstack/${slug}/plan. Give each PR a short id made of letters, digits and hyphens.`,
    "When the playbook says to skip the plan, return an empty prs list and say why in summary.",
    "Submit planPath relative to the repository root, a summary of at most five lines for the operator, and each PR's id, title, the ids it depends on, and whether it waits for the operator's review.",
  ].join("\n");
}

function buildBrief(input: { goal: string; slug: string; plan: typeof Plan.Type; pr: typeof PlannedPr.Type; base: string; planThread: string }): string {
  const branch = `pstack/${input.slug}/${input.pr.id}`;
  return [
    "Use the poteto-mode skill (`/pst3-poteto-mode`). Read it first, and follow its playbook for this kind of change.",
    "",
    `You own PR ${input.pr.id}, "${input.pr.title}", of the multi-phase plan for: ${input.goal}`,
    `The plan is ${input.plan.planPath} on the branch pstack/${input.slug}/plan. Read it with \`git fetch\` if needed, or read the planning thread ${input.planThread}. Build only your PR's section and check its boxes.`,
    "",
    `Work on the branch ${branch}, based on ${input.base}. Before you build, look for a PR from that branch. If one exists, an earlier attempt opened it: continue that PR and never open a second one.`,
    "Open the PR per the opening-a-pr playbook, prove the change per its verification boxes, then babysit it to merge-ready per the babysit playbook in drive mode.",
    "While you wait on checks or reviews, end your turn without submitting. Submit once the PR is merge-ready, or once a blocker needs the operator.",
    "Never merge the PR, and never arm auto-merge. The operator merges.",
    "Submit the PR's url, its branch, the head SHA, whether it is merge-ready, and notes for the operator, such as a blocker or what stays unproven.",
  ].join("\n");
}

const multiPhasePlan = Effect.fn(function* (payload: typeof Payload.Type) {
  const base = payload.base ?? "origin/main";
  const worktree = { type: "worktree" as const, baseRef: base, startFromOrigin: true };
  yield* title(`Plan: ${payload.goal}`);
  yield* tags(["pstack", "multi-phase-plan"]);

  const planned = yield* agent("plan", {
    project: payload.project,
    brief: planBrief(payload.goal, payload.slug),
    returns: Plan,
    workspace: worktree,
    title: `Plan: ${payload.goal}`,
    timeout: "3 hours",
    ...(payload.planner ? { model: payload.planner } : {}),
  });
  const plan = planned.value;
  if (plan.prs.length === 0) return yield* stop(`No plan needed: ${plan.summary}`);
  const order = waves(plan.prs);
  if (order.problem) return yield* stop(`The plan can't run: ${order.problem}. Fix ${plan.planPath} and start a new run.`);

  const go = yield* ask("go", {
    title: `Start the plan for ${payload.goal}? ${plan.prs.length} PRs in ${order.waves.length} waves.`,
    choices: ["go", "stop"],
    kind: "plan-go",
    data: { planPath: plan.planPath, summary: plan.summary, waves: order.waves },
    timeout: "14 days",
  });
  if (Option.isNone(go) || go.value.choice !== "go") return yield* stop("The operator did not give the go.");

  const merged: Array<{ id: string; url: string }> = [];
  for (const wave of order.waves) {
    const results = yield* Effect.all(
      wave.map((id) =>
        Effect.gen(function* () {
          const pr = plan.prs.find((entry) => entry.id === id)!;
          const built = yield* agent(`build/${id}`, {
            project: payload.project,
            brief: buildBrief({ goal: payload.goal, slug: payload.slug, plan, pr, base, planThread: String(planned.thread) }),
            returns: Built,
            workspace: worktree,
            title: `${pr.id}: ${pr.title}`,
            timeout: "12 hours",
            quiet: "45 minutes",
            ...(payload.builder ? { model: payload.builder } : {}),
          });
          const landed = yield* pullRequests.wait(`merged/${id}`, { project: payload.project, url: built.value.url }, { until: "merged", timeout: "30 days" });
          return { id, url: built.value.url, merged: Option.isSome(landed) && landed.value.state === "merged" };
        }),
      ),
      { concurrency: 4 },
    );
    const open = results.filter((result) => !result.merged);
    if (open.length > 0) return yield* stop(`Not merged: ${open.map((result) => `${result.id} (${result.url})`).join(", ")}. Later PRs depend on them.`);
    merged.push(...results.map(({ id, url }) => ({ id, url })));
  }
  return { planPath: plan.planPath, merged };
});

workflow(
  "pstack-multi-phase-plan",
  { version: 1, payload: Payload, returns: Result, asks: { "plan-go": "Start a pstack plan?" } },
  multiPhasePlan,
);
