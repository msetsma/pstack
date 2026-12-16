### Session pickup

**You own the resume point. Read the prior trail, don't redo it.**

1. Locate the prior trail. A prior T3 thread in this project, a delegated child of one, or a pushed branch. Read a known thread by id with `t3_thread_read`. Otherwise list this project's threads with `t3_thread_list` with `includeSubagents: true`, passing each `nextCursor` back as `cursor` until none is left. `t3_thread_search` can rank candidates, but it is not exhaustive and skips delegated children. A child carries its parent's id in `parentThreadId`, and the parent may also have recorded the child's id from `delegate_task`. Do not read threads from unrelated projects. Use `view: "activity"` to see the commands a thread ran. Read the thread's latest messages first, then scan back for the decision points. Parse a long transcript in a subagent and keep the reduced timeline in the main thread (the **principle-guard-the-context-window** skill). Pick each subagent's reasoning level for the job, per the Subagents section.
2. Reconstruct operational state. The branch and worktree, what already landed (`git log`, `git diff` against the base), the open todos, the decisions made. The prior trail is authoritative input. Resist the bias to re-derive it.
3. Diff done vs pending. Compare what shipped against what was planned, name the resume point, do not re-run the prior repro or redo completed work. A "let me verify from scratch" pass means you're treating the trail as untrustworthy when it's authoritative.
4. Route the remaining work to the matching playbook and pick the verdict: continue the execution, ship a finished recommendation, ratify or override a prior conclusion, or postmortem a failed run. The pickup playbook ends here. The routed playbook owns the rest.
5. Verify the inherited claims against the original goal on the real artifact (the **principle-prove-it-works** skill). A passing prior self-report is not the proof.

**Reply:** where the prior agent stopped, what you inherited vs redid (ideally nothing redone), the resume point, and the outcome.
