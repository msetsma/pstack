---
name: pst3-arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /pst3-arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
disable-model-invocation: true
---

# Arena

In T3 Code, read [the T3 adapter](../pst3-pstack-harness/t3.md) once per session before you follow this skill. It maps the Cursor names in pstack skills to T3 Code.

Open a todolist with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Pick the runners from the `arena runners` line in `~/.pstack/models.md`, by default `claude-fable-5-2-high`, `claude-opus-5-5-high-fast`, and `gemini-4-neon-xhigh`, mapped with the Models rows of the T3 adapter. An `auto` or `inherit-parent` entry is the parent model and effort. Resolve each runner with Seats step 2 of the T3 adapter, which skips avoided, disabled and unlisted providers and keeps Fable and Opus as separate families. Keep at least two runners as that step says, and say what moved. Spawn more for multiple design directions, and repeat one model when the work is generation-bound, not judgment-sensitive. Pick each subagent's reasoning level per the Subagents section of the **pst3-poteto-mode** skill.
4. Give each candidate its own output location, per the **separate-before-serializing-shared-state** principle skill. A runner writes its candidate, so it is a seat that edits and gets its own worktree from the Seats section of the T3 adapter, or `/tmp/arena-<slug>/candidate-<n>/` only when the candidate is a standalone artifact and the session has no `delegate_task`. Name the exact SHA every runner starts from. The runner creates its own branch there, as Seats step 5 says.

## Phase B: Fan out

Start all N runners as the Seats section of the T3 adapter says, every one before you wait on any, each with the task, the path to the shared grounding, its own output path, and instructions to produce the artifact and a short rationale naming the alternatives it considered and what it rejected. Note each runner's thread link next to its candidate label.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, start one readonly judge from the `arena cross-judge pool` line in `~/.pstack/models.md`, by default `claude-opus-5-5-high-fast`, `gemini-4-neon-xhigh`, as a seat that does not edit. The judge is never from the parent's vendor, and Fable counts as Claude for that check, so use the first entry from another vendor. Vendors go by the model's maker, not the provider that runs it, so an Antigravity seat on a Claude model is Claude. Your vendor is the maker of your `inheritedModel`. An `auto` or `inherit-parent` entry is the parent model. If you do not know the parent's model, use the first real entry and say that the vendor check did not run. Resolve the pool's entries with Seats step 2, keeping only entries from another vendor, and take the first that resolves. If none does, skip the judge and say so. While you read in Phase D, the judge scores each candidate, by path label, on each rubric criterion and recommends a base.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per the Laziness Protocol.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per the **redesign-from-first-principles** principle skill, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per the **prove-it-works** principle skill. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the cross-judge's verdict or that Phase C skipped the judge, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.
