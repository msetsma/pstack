# Prompts worth copying

Swap in the real paths, skills, and done checks. Informal wording works.

## Understand

- `/pst3-poteto-mode read <thread>. restate the underlying issue in your own words, in plain english.`
- `/pst3-in-your-own-words <long or messy ask>`
- `/pst3-sharpen <the prompt you're about to send>`
- `/pst3-reframe <what you're building, in your own words>`
- `/pst3-poteto-mode investigate why <symptom>. give me what we know, what data you used, and your best hypotheses. don't change any code yet.`
- `use /pst3-how to understand <subsystem>. then use /pst3-why to find out why it broke recently.`
- `/pst3-recall my work on <topic> from last week, then read <issue>.`
- `/pst3-teach me why you implemented it this way and not <other way>. what did you trade off?`
- `/pst3-poteto-mode take over this branch. read the decision log, find what's done, and continue. don't redo finished work.`

## Build

- Bug: `/pst3-poteto-mode <symptom>. repro first, then fix and verify.`
- Bug in an app: `/pst3-poteto-mode repro this with /verify-<app>. if it repros on main, fix it and show me a video as proof.`
- Bug with a cheap test: `/pst3-poteto-mode repro <bug> first. if there's a cheap test path, /pst3-tdd it. then fix and rerun.`
- Feature: `/pst3-poteto-mode add <behavior>. <current output> stays byte-identical. verify both.`
- Refactor: `/pst3-poteto-mode move <code> into one module, zero behavior change. record the current output first and prove it's unchanged after.`
- Perf: `/pst3-poteto-mode <operation> takes <time> on <fixture>. trace it, fix the measured cause, show me before and after.`

## Design and plan

- `/pst3-poteto-mode prototype a few options for <feature>. take screenshots or videos for me to compare.`
- `/pst3-poteto-mode we need <feature>. /pst3-architect it first, and answer open questions with prototypes. let me review before proceeding.`
- `/pst3-poteto-mode write a tutorial for how i would use <new package> first. then /pst3-teach me why it beats the current one.`
- `ask /pst3-arena for a second opinion on this thread and our approach.`
- `/pst3-poteto-mode turn this design into a plan. small verifiable PRs, each with its own verification steps.`
- `/pst3-poteto-mode plan the migration of <library> to <target>. small verifiable PRs. the result must match the original exactly, bugs included.`

## Review and ship

- `/pst3-interrogate the whole branch, but skeptically. don't change anything yet. no nitpicks unless it's a real bug or regression.` Read the Dropped list too.
- `/pst3-no-prose <dir or repo>` audits agent-facing markdown, encodes enforceable rules in code and lints, and prunes the rest by blinded ablation.
- `/pst3-create-formal-verification-skill prove <property> holds in <module>, even when <steps> interleave or retry.` After merges or refactors in that code: `/pst3-maintain-formal-verification-skill`.
- `/pst3-swarm check every package under <dir> against its check script. one worker per package. one report.`
- `/pst3-poteto-mode open the pr. small ordered commits, evidence in the description.`
- `/pst3-poteto-mode babysit this pr. get it green.` For status only: `/pst3-poteto-mode check on pr <number>. anything outstanding?`
- `/pst3-poteto-mode land the stack.`

## Away and back

- `/pst3-poteto-mode im going to bed. <goal> in a fresh worktree off <base>. done means <checks>. keep a decision log. don't ask me before committing. /loop until done. if you're truly stuck after a few hours, stop and write up why.`
- `/pst3-show-me-your-work catch me up on what you did last night.` Read its Attention section first.
- `/pst3-ketchup` catches you up on this chat since your last message and lists every call that waits on you.
- `/pst3-poteto-mode full autopilot on this queue. each item is independent.`
- `/pst3-poteto-mode autopilot these changes, but don't merge. i'll land them.`
- `/pst3-reflect capture what we learned so the next run doesn't repeat it.` Approve only edits that change a future decision.
- `/pst3-bro` restates the last reply in plain words.
