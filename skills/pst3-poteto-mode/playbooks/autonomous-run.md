### Autonomous run

**You own the exit condition. Define done, then drive to it without stopping.**

1. State the exit condition as a checkable predicate before the first iteration (tests green, repro fixed, all N PRs merged, pixel-diff zero).
2. Pick the wake mechanism from T3's tools. Each one wakes this thread in a new turn after you end the current one, and each survives a server restart, so end your turn after you arm it. Never wait in a sleep loop, a `--watch` flag or a watcher subagent.
   - A PR's checks, reviews or merge: `watch_pull_request`, then end your turn.
   - A delegated child: the wait its `delegate_task` result names, never a `task_status` poll.
   - A shell command you started in the background: `t3_background_wait` with its task id.
   - Any other event, such as a ref advancing, and the time-based heartbeat: `schedule_task` with an interval sized to when the result is worth re-checking. Use a long interval as the fallback beside an event wake, and a fixed one when there is no event. Its prompt names this playbook, the exit condition and the branch, so a cold turn can pick up. Record the `scheduledTaskId` it returns.

   If your session lists none of these tools, keep working in this turn and check the predicate between units, and say once that nothing will wake the run if the turn ends.
3. Each iteration makes the smallest change the evidence justifies, verifies it against the predicate, commits if it advanced, discards changes that didn't help. Belt-and-suspenders that "might help" gets reverted, not left to ride.
   Sequence the work via the **sequence-verifiable-units** principle skill, verifying each unit before the next instead of batching checks at the end.
4. Mid-run discoveries that support the goal are yours. Address broken skills, related bugs, flaky verifiers, review noise, tooling failures, orphaned follow-ups, and fixable drift yourself via poteto-mode. Put out-of-band fixes in their own PR. Do not park reversible work for the human or use `AskQuestion`. Surface only irreversible actions, genuine product or preference calls no experiment can settle, or a real dead end. Keep the predicate as the main drive, and return to it after each side fix.
5. Checkpoint every iteration via the **pst3-show-me-your-work** skill, a row for what changed and whether the predicate moved.
6. Stop when the predicate is met. A plateau is not a stop, so keep going and pivot your approach to push past it. Surface a genuine dead end rather than spinning, and never relax the predicate to declare victory.
7. When the run ends, for any reason, call `unwatch_pull_request` on each PR you watched and `delete_scheduled_task` on each heartbeat you scheduled, so nothing wakes a finished run.

**Reply:** the exit condition, iterations run, what landed, what was discarded, final predicate state.
