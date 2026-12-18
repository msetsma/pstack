---
name: pst3-swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for /pst3-swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
disable-model-invocation: true
---

# Swarm

In T3 Code, read [the T3 adapter](../pst3-pstack-harness/t3.md) once per session before you follow this skill. It maps the Cursor names in pstack skills to T3 Code.

## Start

Open a todolist with one entry per phase before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Pick the worker model from the `swarm workers` line in `~/.pstack/models.md`, mapped with the Models rows of the T3 adapter. The default is `claude-opus-5-5-high-fast`. For `auto` or `inherit-parent`, the workers run on the parent model and effort. Otherwise resolve the model with Seats step 2 of the T3 adapter, which skips avoided, disabled and unlisted providers, and say what moved. For a model race, name each arm's model up front. Pick each subagent's reasoning level for the job, per the Subagents section of the **pst3-poteto-mode** skill.
4. Give each worker its own writable output when it writes. When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

Start all N workers as general-purpose agents on the step 3 model, as the Seats section of the T3 adapter says, every one before you wait on any. A worker that writes is a seat that edits, so it gets its own worktree and shows as its own thread. A worker that checks out the SHAs it verifies or measures changes its checkout, so it gets one too. A worker that only reads runs without one.

Before you start any worker, resolve its base to an exact SHA with `git rev-parse <base>^{commit}`, and name that SHA in the brief. A worker's worktree starts at your current commit, so a worker that writes first runs `git switch -c <run>-<n>-<attempt> <sha>`, then confirms `git rev-parse HEAD` prints `<sha>`. The worker is the only one that creates its branch, and a retry uses the next attempt number. Two workers never share a branch. A worker that only verifies or measures may check out each named SHA detached.

Every brief stands alone. Include the goal, scope, exact slice or race arm, how to verify, and what to report. Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Read the terminal results. Drop a result that does not record the SHAs and method its brief names, and respawn that worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front. Use first pass, rank all, or best-of. Do not paste raw worker dumps.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used.
