// pstack's autopilot-full and autopilot-stack playbooks as one T3 workflow (docs/PLAN.md, step 7). Both playbooks
// start it, by decision 17 of docs/DECISIONS.md, after copying this file into ~/.t3/workflows/.
//
// One run carries a queue of PRs. Each PR gets one owner agent in its own worktree, which builds it to a code-ready
// head. A verifier agent that never wrote the code checks that head. The owner fixes what the verifier blocks on, then
// preps for merge. In `full` mode the owner merges once everything clears, unless the operator kept that PR. In
// `stack` mode nothing merges: each PR stops at verified, and a PR that builds on another branches from it.
//
// The engine stands in for the playbook's hourly audit: each agent has a timeout and an idle limit, a stuck or failed
// agent pauses the run for a person, and `t3 workflow cancel` stops every agent at once, which is the operator's stop.
//
// The T3 server replays this body from the top after every wait and restart, so everything between the named calls
// must depend only on the payload and earlier results. When you change the body, add it as a new `version` and keep the
// old one in this file until its runs finish (the t3-workflows skill, rule 3).

const { workflow, agent, ask, stop, tags, title } = T3;

const Model = Schema.Struct({
  instanceId: Schema.String,
  model: Schema.String,
  options: Schema.optional(Schema.Array(Schema.Struct({ id: Schema.String, value: Schema.Union([Schema.String, Schema.Boolean]) }))),
});

const Item = Schema.Struct({
  // Letters, digits and hyphens. Names the PR's agents and branch.
  id: Schema.String,
  // What this PR changes.
  goal: Schema.String,
  // The ids this PR builds on. In `full` mode it starts once they merge, off trunk. In `stack` mode it branches from them.
  dependsOn: Schema.optional(Schema.Array(Schema.String)),
  // The operator keeps this PR: it stops at merge-ready, as autopilot-full step 1 says.
  operatorGated: Schema.optional(Schema.Boolean),
});

const Payload = Schema.Struct({
  // The repository's absolute folder, or its T3 project id. T3 must have the folder as a project, or the first agent step fails.
  project: Schema.String,
  // `full` runs autopilot-full and merges. `stack` runs autopilot-stack and stops every PR at verified.
  mode: Schema.Literals(["full", "stack"]),
  // Lowercase words joined by hyphens. Names the run's branches: pstack/<slug>/<id>.
  slug: Schema.String,
  queue: Schema.Array(Item),
  // Trunk. Default: origin/main.
  base: Schema.optional(Schema.String),
  // How many fix rounds a PR gets before it is reported as blocked. Default: 5.
  maxRounds: Schema.optional(Schema.Number),
  // Resolved from ~/.pstack/models.md by the thread that starts the run: `feature, refactoring` owns, `swarm workers`
  // verifies, and `judgment and prose` countersigns. Each is left out to use the project's default model.
  owner: Schema.optional(Model),
  verifier: Schema.optional(Model),
  countersigner: Schema.optional(Model),
});

const Head = Schema.Struct({
  url: Schema.String,
  branch: Schema.String,
  head: Schema.String,
  // How much this head changed since the last verified one: the playbook's step 4 decides which verifier it gets.
  change: Schema.Literals(["first", "major", "minor", "wording"]),
  notes: Schema.String,
});

const Verdict = Schema.Struct({
  clean: Schema.Boolean,
  liveLane: Schema.Boolean,
  blockers: Schema.Array(Schema.String),
  notes: Schema.String,
});

const Prep = Schema.Struct({
  head: Schema.String,
  // False when the rebase left `git patch-id` unchanged, so the verdict carries over.
  patchChanged: Schema.Boolean,
  mergeReady: Schema.Boolean,
  // Each gate this PR loosens, such as a raised budget or an allowlist entry. Each needs a countersign (step 6).
  loosenedGates: Schema.Array(Schema.String),
  notes: Schema.String,
});

const Countersign = Schema.Struct({ approved: Schema.Boolean, reason: Schema.String });
const Merged = Schema.Struct({ merged: Schema.Boolean, sha: Schema.String, notes: Schema.String });

const Lane = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  state: Schema.Literals(["merged", "verified", "merge-ready", "blocked", "skipped"]),
  detail: Schema.String,
});

type ItemT = typeof Item.Type;
type PayloadT = typeof Payload.Type;
type LaneT = typeof Lane.Type;

const PLAYBOOK = { full: "autopilot-full", stack: "autopilot-stack" } as const;

// The queue in waves: each wave holds the items whose dependencies all sit in earlier waves.
function waves(queue: ReadonlyArray<ItemT>): { waves: string[][]; problem?: string } {
  const ids = new Set(queue.map((item) => item.id));
  for (const item of queue) {
    const unknown = (item.dependsOn ?? []).filter((dep) => !ids.has(dep));
    if (unknown.length > 0) return { waves: [], problem: `${item.id} depends on ${unknown.join(", ")}, which the queue does not have` };
  }
  const placed = new Set<string>();
  const out: string[][] = [];
  while (placed.size < queue.length) {
    const wave = queue.filter((item) => !placed.has(item.id) && (item.dependsOn ?? []).every((dep) => placed.has(dep))).map((item) => item.id);
    if (wave.length === 0) return { waves: [], problem: "the queue's dependencies form a cycle" };
    for (const id of wave) placed.add(id);
    out.push(wave);
  }
  return { waves: out };
}

function intro(payload: PayloadT, role: string): string {
  return [
    `Use the poteto-mode skill (\`/pst3-poteto-mode\`). Read it, then its ${PLAYBOOK[payload.mode]} playbook, which builds on autopilot-full. Follow them as the ${role}.`,
    "This run is a T3 workflow, which stands in for the playbook's root agent and its hourly audit. Submit your result when this brief says to. While you wait on checks or reviews, end your turn without submitting.",
  ].join("\n");
}

function ownerBrief(payload: PayloadT, item: ItemT, branch: string, base: string): string {
  return [
    intro(payload, "owner of one PR"),
    "",
    `Your PR: ${item.goal}`,
    `Work on the branch ${branch}, based on ${base}. Before you build, look for a PR from that branch. If one exists, an earlier attempt opened it: continue that PR and never open a second one.`,
    "Follow step 2 up to the code-ready head: open the PR early, finish the code, run the repo's checks, rebase onto your base, and push.",
    "Never merge in this turn. Submit the PR's url, branch and code-ready head SHA, with change set to first.",
  ].join("\n");
}

function verifyBrief(payload: PayloadT, head: typeof Head.Type, scope: "full" | "single", round: string): string {
  return [
    intro(payload, "verifier, who never wrote this code"),
    "",
    `Verify ${head.url} at exactly ${head.head}, on the branch ${head.branch}. Fetch it and check that \`git rev-parse HEAD\` prints that SHA. Never push or edit the PR.`,
    scope === "full"
      ? "Run the full swarm of step 4: independent verifiers that re-run the gates, prove the load-bearing behavior live on the real surface, and audit the diff."
      : "Run a single verifier, as step 4 says for a rebase, a conflict resolution or a minor fix: re-run the gates, prove the changed behavior live, and audit the new diff.",
    "Block only for a problem you can show, as step 4 says. The verdict is clean only with the live lane.",
    `This is verification ${round}. Submit clean, whether the live lane ran and passed, each blocker with its proof, and notes.`,
  ].join("\n");
}

function fixBrief(verdict: typeof Verdict.Type): string {
  return [
    "The verifier blocked your PR at its last head. Fix each blocker below, run the checks for the touched paths, and push.",
    ...verdict.blockers.map((blocker) => `- ${blocker}`),
    "Submit the new head, with change set to major for new behavior, a redesign or a large new diff, wording for a wording-only change, and minor otherwise.",
  ].join("\n");
}

function prepBrief(payload: PayloadT, base: string): string {
  return [
    `Prep your PR for merge, as step 5 says: rebase onto ${base}, report the new head, and babysit it to green CI.`,
    payload.mode === "stack" ? "This is autopilot-stack: never merge, and nobody pushes after you submit without the operator's go." : "Do not merge yet.",
    "Submit the head, whether the rebase changed `git patch-id`, whether the PR is merge-ready, and each gate the PR loosens, such as a raised budget or an allowlist entry.",
  ].join("\n");
}

function countersignBrief(payload: PayloadT, url: string, prep: typeof Prep.Type, verdict: typeof Verdict.Type): string {
  return [
    intro(payload, "root, countersigning a loosened gate"),
    "",
    `${url} loosens these gates: ${prep.loosenedGates.join("; ")}.`,
    `The verifier's notes at its last verdict: ${verdict.notes}`,
    "Follow step 6. Approve only with a verifier's proof that each loosened gate is safe. A disabled or soft-failed check never passes. Never give or bypass an approval the forge enforces.",
    "Submit approved and your reason.",
  ].join("\n");
}

function mergeBrief(): string {
  return [
    "Every gate cleared. Do the check of step 5 right before merging: fetch trunk and decide whether its changes can affect the patch. Rebase and wait for CI, run the checks on the merge result, or merge, as that step says.",
    "If the PR already merged, report it. If trunk would force a third rebase past merge prep, do not merge: submit merged false and say why.",
    "Submit whether it merged, the merge commit SHA, and notes.",
  ].join("\n");
}

const autopilot = Effect.fn(function* (payload: PayloadT) {
  const trunk = payload.base ?? "origin/main";
  const maxRounds = payload.maxRounds ?? 5;
  const withModel = (model: typeof Model.Type | undefined) => (model ? { model } : {});
  yield* title(`Autopilot (${payload.mode}): ${payload.queue.map((item) => item.id).join(", ")}`);
  yield* tags(["pstack", PLAYBOOK[payload.mode]]);

  const order = waves(payload.queue);
  if (order.problem) return yield* stop(`The queue can't run: ${order.problem}.`);

  const go = yield* ask("go", {
    title: `Start ${PLAYBOOK[payload.mode]} on ${payload.queue.length} PRs? ${payload.mode === "full" ? "Owners merge what the verifiers clear." : "Nothing merges."}`,
    choices: ["go", "stop"],
    kind: "autopilot-go",
    data: { queue: payload.queue, waves: order.waves },
    timeout: "14 days",
  });
  if (Option.isNone(go) || go.value.choice !== "go") return yield* stop("The operator did not give the go.");

  const verify = (id: string, head: typeof Head.Type, scope: "full" | "single", round: string) =>
    agent(`verify/${id}/${round}`, {
      project: payload.project,
      brief: verifyBrief(payload, head, scope, round),
      returns: Verdict,
      workspace: { type: "worktree" as const, baseRef: `origin/${head.branch}`, startFromOrigin: true },
      title: `Verify ${id} (${round})`,
      timeout: "6 hours",
      ...withModel(payload.verifier),
    });

  const lane = (item: ItemT, base: string) =>
    Effect.gen(function* () {
      const id = item.id;
      const owned = yield* agent(`own/${id}`, {
        project: payload.project,
        brief: ownerBrief(payload, item, `pstack/${payload.slug}/${id}`, base),
        returns: Head,
        workspace: { type: "worktree" as const, baseRef: base, startFromOrigin: true },
        title: `${id}: ${item.goal}`,
        timeout: "24 hours",
        quiet: "45 minutes",
        ...withModel(payload.owner),
      });
      let head = owned.value;
      let verdict = (yield* verify(id, head, "full", "1")).value;
      for (let round = 1; !(verdict.clean && verdict.liveLane); round += 1) {
        if (round > maxRounds) return { id, url: head.url, state: "blocked" as const, detail: verdict.blockers.join("; ") };
        head = (yield* agent(`fix/${id}/${round}`, { thread: owned.thread, brief: fixBrief(verdict), returns: Head, timeout: "12 hours", quiet: "45 minutes" })).value;
        verdict = (yield* verify(id, head, head.change === "major" ? "full" : "single", String(round + 1))).value;
      }

      const prep = (yield* agent(`prep/${id}`, { thread: owned.thread, brief: prepBrief(payload, base), returns: Prep, timeout: "12 hours", quiet: "45 minutes" })).value;
      if (prep.patchChanged) {
        verdict = (yield* verify(id, { ...head, head: prep.head, change: "minor" }, "single", "prep")).value;
        if (!(verdict.clean && verdict.liveLane)) return { id, url: head.url, state: "blocked" as const, detail: `After merge prep: ${verdict.blockers.join("; ")}` };
      }
      if (prep.loosenedGates.length > 0) {
        const signed = (yield* agent(`countersign/${id}`, {
          project: payload.project,
          brief: countersignBrief(payload, head.url, prep, verdict),
          returns: Countersign,
          title: `Countersign ${id}`,
          timeout: "3 hours",
          ...withModel(payload.countersigner),
        })).value;
        if (!signed.approved) return { id, url: head.url, state: "blocked" as const, detail: `No countersign: ${signed.reason}` };
      }
      if (!prep.mergeReady) return { id, url: head.url, state: "blocked" as const, detail: `Not merge-ready: ${prep.notes}` };
      if (payload.mode === "stack") return { id, url: head.url, state: "verified" as const, detail: prep.head };
      if (item.operatorGated) return { id, url: head.url, state: "merge-ready" as const, detail: "The operator merges this PR." };

      const merged = (yield* agent(`merge/${id}`, { thread: owned.thread, brief: mergeBrief(), returns: Merged, timeout: "12 hours", quiet: "45 minutes" })).value;
      return { id, url: head.url, state: merged.merged ? ("merged" as const) : ("blocked" as const), detail: merged.merged ? merged.sha : merged.notes };
    });

  const results = new Map<string, LaneT>();
  for (const wave of order.waves) {
    const ran = yield* Effect.all(
      wave.map((id) => {
        const item = payload.queue.find((entry) => entry.id === id)!;
        const parents = (item.dependsOn ?? []).map((dep) => results.get(dep)!);
        const ready = payload.mode === "stack" ? parents.every((parent) => parent.state === "verified") : parents.every((parent) => parent.state === "merged");
        if (!ready) return Effect.succeed({ id, url: "", state: "skipped" as const, detail: `Waits on ${parents.filter((parent) => parent.state !== "merged" && parent.state !== "verified").map((parent) => parent.id).join(", ")}` });
        // A stacked PR branches from the one PR it builds on. Trunk-based PRs, and stacks on two parents, start at trunk.
        const base = payload.mode === "stack" && parents.length === 1 ? `origin/pstack/${payload.slug}/${parents[0].id}` : trunk;
        return lane(item, base);
      }),
      { concurrency: 4 },
    );
    for (const result of ran) results.set(result.id, result);
  }
  return [...results.values()];
});

workflow(
  "pstack-autopilot",
  { version: 1, payload: Payload, returns: Schema.Array(Lane), asks: { "autopilot-go": "Start a pstack autopilot run?" } },
  autopilot,
);
