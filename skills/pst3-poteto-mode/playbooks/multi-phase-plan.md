### Multi-phase or multi-PR plan

**You own the plan, not the code. The plan is a checklist an owner runs box by box and the operator audits from the evidence.** The plan is the deliverable. Do not implement.

1. When the change is one or two files with an obvious approach, skip the plan. Say so and stop.
2. Settle open questions by prototype before you write, per `playbooks/prototype.md`. Ask the operator only about a product or preference call that no run can settle.
3. Write the plan file. Open with what changes, the PR ids in landing order, and the dependency graph, which says which PRs are independent and branch from trunk, which wait for which, and the files each may touch. Then one section per PR. One PR is one change with its own evidence (the **sequence-verifiable-units** principle skill). Each section has checkboxes for what it depends on, the files it edits, the one change it builds, the result you see, and its verification.
4. Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Each live box drives the real surface with a concrete scenario and a pass predicate. The perf box names the metric, the probe, the trunk baseline measured first, and the number that fails. A PR that changes an interaction waits for the operator's review before merge.
5. Hand back the plan path and stop. Execution starts on the operator's explicit go.
6. In T3, once step 1 says the change needs a plan, run steps 2 to 5 as the `pstack-multi-phase-plan` T3 workflow, not in this thread. The user doesn't need to ask for a workflow: using this playbook is the ask (decision 17). The workflow writes the plan, asks the operator for the go, then builds each PR in its own worktree once every PR it depends on has merged. It never merges. Start it as the T3 adapter's Workflows section says, with:
   - the file [`pstack-multi-phase-plan.ts`](../../pst3-pstack-harness/t3-workflows/pstack-multi-phase-plan.ts);
   - the input `project`, `goal` and `slug`, with the optional `base`, `planner` from the `judgment and prose` line and `builder` from the `feature, refactoring` line;
   - the key `plan/<slug>/`.

**Reply:** the plan path, or the run id when a T3 workflow runs the plan, the PR ids with their dependencies and the review-gated set, and what stays unproven.
