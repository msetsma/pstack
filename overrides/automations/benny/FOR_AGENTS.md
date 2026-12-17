# benny automation intent

## what i want to automate

i want one T3 workflow that works on new issues in my repository's tracker. each new issue is one report.

### half 1: triage the report

- trigger: a new issue that carries my report labels starts one run, which keeps that issue as the report for the whole run.
- behavior: i want it to read the issue, its comments and the files they link, classify the report as a bug or performance issue, feature request, question or feedback, or reroute, and trace the likely owning layer before routing.
- tracker: i want it to search the tracker for duplicates, and name a confident duplicate instead of writing to it.
- outcome: i want exactly one comment on the issue with a short verdict and `[benny:bug]`, `[benny:performance]`, or `[benny:other]`.

### half 2: reproduce and fix a confirmed bug

- trigger: the same run goes on for a bug or a performance verdict, and ends after the verdict otherwise.
- gates: i want it to stop when someone clearly owns the fix. if an existing pull request or merged commit may fix the report, i want verification instead of a competing change.
- behavior: i want it to use my configured control adapter and feature map, reproduce the exact symptom twice through the real ui, and capture screenshots, video, and a read-only state cross-check.
- fix: after a confirmed repro, it may attempt one bounded root-cause fix, use tdd when the test is cheap, smoke the blast radius, and open a draft pull request only when before-and-after proof passes.
- outcome: i want one more comment on the issue with the evidence and the result, plus an optional draft pull request.

### shared rules

- the run posts the comments. no agent comments on, labels or closes the issue.
- i treat utility and debug bots as evidence, not delegation or fix ownership.
- i allow subagents to help, but they never write to the tracker.
- i keep my configuration, feature map and routing map in `.agents/benny/` in the repository, committed and secret-free.
- i want the run to fail closed when the configuration, the control adapter, or the feature map is missing or uncertain.
- i want draft pull requests only. do not merge or deploy.

## for the agent

the human enters setup by asking you to set up benny. read and follow `skills/setup-benny/SKILL.md` in this pack, and the T3 adapter's benny section. do not install the workflow until i explicitly ask.
