# pstack commands

Every user-facing pstack command, grouped by what you want to do. Type `/pst3-` in any provider to list them. [FEATURES.md](FEATURES.md#one-prefix-in-every-provider) says why.

## Start here

| Command | What it does |
| --- | --- |
| `/pst3-poteto-mode` | Takes a goal, picks a playbook, and works to a verified result. Use it for most tasks. |
| `/pst3-poteto-help` | Answers a question about pstack, hands you a prompt to send, and links its source. Starts no work. |
| `/pst3-setup-pstack` | Detects your models, asks for a reasoning budget, and writes a rule that picks a model per role. Run once. |
| `/pst3-figure-it-out` | Plans and runs large work no single playbook fits, with a decision log. |

## Understand

| Command | What it does |
| --- | --- |
| `/pst3-how` | Explains how code works at runtime, or where something should live. |
| `/pst3-why` | Finds why code is the way it is, with citations from history. |
| `/pst3-teach` | Runs how and why, then turns both into one plain explanation you can follow. |
| `/pst3-recall` | Rebuilds your recent context from past chats and live state, then gives a short current-state brief. |
| `/pst3-in-your-own-words` | Restates your goal and problem so you can catch a misreading early. |
| `/pst3-ketchup` | Catches you up on what changed in this chat and lists what waits on you. |
| `/pst3-ketchup-video` | The same catch-up as ketchup, as a short subtitled slide video. |
| `/pst3-bro` | Restates the last message in plain words, with no jargon. |

## Shape the ask

| Command | What it does |
| --- | --- |
| `/pst3-sharpen` | Rewrites your prompt to ask for what an expert would do. Deeper, not bigger. Doesn't do the task. |
| `/pst3-reframe` | Gives you the expert words for what you're describing, then rewrites your description with them. |

## Design and review

| Command | What it does |
| --- | --- |
| `/pst3-architect` | Sketches types, signatures and modules before code, then stays in the loop while code fills in. |
| `/pst3-arena` | Runs several attempts at one brief in parallel, picks a base, and grafts in the best parts of the others. |
| `/pst3-swarm` | Splits work into slices, one worker each, and returns one report. Use it for coverage, not for comparing designs. |
| `/pst3-interrogate` | Tries to break a change or design. Keeps only findings a run proves. |

## Build and clean

| Command | What it does |
| --- | --- |
| `/pst3-tdd` | Writes the failing test first, then the fix. |
| `/pst3-blast-radius` | Finds what a change could break outside the diff, and proves it safe by running real code. |
| `/pst3-typescript-best-practices` | Loads the TypeScript best practices. |
| `/pst3-unslop` | Cuts AI tells from writing, such as docs, PR text or a reply. |
| `/pst3-no-comments` | Removes comments the code should say itself. |
| `/pst3-technical-writing` | Holds docs, PR text and commit messages to a writing standard. |
| `/pst3-make-bot-ui` | Builds a page whose buttons wake a Grok Bot over a webhook. Cursor only for now. |

## Verify

| Command | What it does |
| --- | --- |
| `/pst3-benchmark-checklist` | Vets a measured number before you report it. Returns faster, slower, no difference, or inconclusive. |
| `/pst3-create-verification-skill` | Writes a skill that drives your app the way a user does. |
| `/pst3-maintain-verification-skill` | Brings the verification skill back in line with the app. |
| `/pst3-create-formal-verification-skill` | Sets up formal checks for races and invariants tests rarely hit. |
| `/pst3-maintain-formal-verification-skill` | Brings formal checks back in line after the code changed. |
| `/pst3-statechart` | Checks a TLA+ or Lean model and draws it as a diagram, with the shortest path to any bug. |

## Run and improve

| Command | What it does |
| --- | --- |
| `/pst3-show-me-your-work` | Keeps a log of each decision in long or unattended work, so you can audit what happened. |
| `/pst3-correct` | Turns a mistake agents keep making into a check, such as a type, lint or test, so later runs can't repeat it. |
| `/pst3-reflect` | Saves what a session learned into the skills it touched. |
| `/pst3-automate-me` | Generates your own mode from how you work. |
| `/pst3-no-prose` | Replaces agent instructions with code checks where it can, and cuts the rest. |
