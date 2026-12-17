### Autopilot-stack

Run the Autopilot-full playbook, but do not merge.

In T3, start the `pstack-autopilot` T3 workflow as autopilot-full says, with `mode` set to `stack` and the key `autopilot-stack/<slug>/`. In this mode the run never merges. Each PR stops at verified, and a queue item whose `dependsOn` names one other item branches from that item's branch.

1. **In place of step 5, stop at verified.** Stop when each PR is verified and green at its current head, then hand the PRs to the operator. After the handoff, nobody pushes without the operator's go. Every brief the run sends names this file, so each agent sees the no-merge rule.
2. **Stack a PR only when it builds on another PR.** This is the one exception to step 3. Base the PR on the other PR's branch in place of trunk, per `playbooks/opening-a-pr.md`. In place of step 2's rebase onto trunk, each PR rebases onto its parent PR's branch, and the stack root rebases onto trunk. A new head on the lower PR restacks the PRs above it, and a PR whose `git patch-id` the restack leaves unchanged keeps its verdict.

**Reply:** list each PR with its verdict, in place of what merged.
