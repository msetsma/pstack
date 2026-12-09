# pstack commands

Every user-facing pstack command, grouped by what you want to do. Claude Code adds the plugin name in front of each one, so you type `/pstack:poteto-mode`. In Codex you type `$poteto-mode`.

The planned `npx skills` install drops the prefix, so you'll type `/poteto-mode` in every provider. [FEATURES.md](FEATURES.md#short-names-in-every-harness) has the details. An earlier plan for `/ps:` short names is dropped.

## Start here

| Command | What it does |
| --- | --- |
| `/pstack:poteto-mode` | Takes a goal, picks a playbook, and works to a verified result. Use it for most tasks. |
| `/pstack:poteto-help` | Answers a question about pstack, hands you a prompt to send, and links its source. Starts no work. |
| `/pstack:setup-pstack` | Detects your models, asks for a reasoning budget, and writes a rule that picks a model per role. Run once. |
| `/pstack:figure-it-out` | Plans and runs large work no single playbook fits, with a decision log. |

## Understand

| Command | What it does |
| --- | --- |
| `/pstack:how` | Explains how code works at runtime, or where something should live. |
| `/pstack:why` | Finds why code is the way it is, with citations from history. |
| `/pstack:teach` | Runs how and why, then turns both into one plain explanation you can follow. |
| `/pstack:recall` | Rebuilds your recent context from past chats and live state, then gives a short current-state brief. |
| `/pstack:in-your-own-words` | Restates your goal and problem so you can catch a misreading early. |
| `/pstack:ketchup` | Catches you up on what changed in this chat and lists what waits on you. |
| `/pstack:ketchup-video` | The same catch-up as ketchup, as a short subtitled slide video. |
| `/pstack:bro` | Restates the last message in plain words, with no jargon. |

## Shape the ask

| Command | What it does |
| --- | --- |
| `/pstack:sharpen` | Rewrites your prompt to ask for what an expert would do. Deeper, not bigger. Doesn't do the task. |
| `/pstack:reframe` | Gives you the expert words for what you're describing, then rewrites your description with them. |

## Design and review

| Command | What it does |
| --- | --- |
| `/pstack:architect` | Sketches types, signatures and modules before code, then stays in the loop while code fills in. |
| `/pstack:arena` | Runs several attempts at one brief in parallel, picks a base, and grafts in the best parts of the others. |
| `/pstack:swarm` | Splits work into slices, one worker each, and returns one report. Use it for coverage, not for comparing designs. |
| `/pstack:interrogate` | Tries to break a change or design. Keeps only findings a run proves. |

## Build and clean

| Command | What it does |
| --- | --- |
| `/pstack:tdd` | Writes the failing test first, then the fix. |
| `/pstack:blast-radius` | Finds what a change could break outside the diff, and proves it safe by running real code. |
| `/pstack:typescript-best-practices` | Loads the TypeScript best practices. |
| `/pstack:unslop` | Cuts AI tells from writing, such as docs, PR text or a reply. |
| `/pstack:no-comments` | Removes comments the code should say itself. |
| `/pstack:technical-writing` | Holds docs, PR text and commit messages to a writing standard. |
| `/pstack:make-bot-ui` | Builds a page whose buttons wake a Grok Bot over a webhook. Cursor only for now. |

## Verify

| Command | What it does |
| --- | --- |
| `/pstack:benchmark-checklist` | Vets a measured number before you report it. Returns faster, slower, no difference, or inconclusive. |
| `/pstack:create-verification-skill` | Writes a skill that drives your app the way a user does. |
| `/pstack:maintain-verification-skill` | Brings the verification skill back in line with the app. |
| `/pstack:create-formal-verification-skill` | Sets up formal checks for races and invariants tests rarely hit. |
| `/pstack:maintain-formal-verification-skill` | Brings formal checks back in line after the code changed. |
| `/pstack:statechart` | Checks a TLA+ or Lean model and draws it as a diagram, with the shortest path to any bug. |

## Run and improve

| Command | What it does |
| --- | --- |
| `/pstack:show-me-your-work` | Keeps a log of each decision in long or unattended work, so you can audit what happened. |
| `/pstack:correct` | Turns a mistake agents keep making into a check, such as a type, lint or test, so later runs can't repeat it. |
| `/pstack:reflect` | Saves what a session learned into the skills it touched. |
| `/pstack:automate-me` | Generates your own mode from how you work. |
| `/pstack:no-prose` | Replaces agent instructions with code checks where it can, and cuts the rest. |
