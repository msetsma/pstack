# Short command names

pstack's command names come from upstream, and Claude Code adds the plugin name in front of each one. You type `/pstack:poteto-mode` for the command you use most. This page gives every user-facing pstack skill a short name under a `ps` prefix, such as `/ps:go`, next to its full pstack command.

The `ps:` prefix keeps the short names apart from Claude Code's own commands, so `/ps:help` and `/ps:design` need no other change. Best-practice skills use `/ps:bp-<language>`, such as `/ps:bp-typescript`.

These names are a plan. The plugin doesn't ship them yet. [Planned features](FEATURES.md#short-names-in-every-harness) tracks the work. Until then, use the full commands, such as `/pstack:poteto-mode` in Claude Code or `$poteto-mode` in Codex.

## Start here

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:go` | `/pstack:poteto-mode` | Takes a goal, picks a playbook, and works to a verified result. Use it for most tasks. |
| `/ps:help` | `/pstack:poteto-help` | Answers how to use pstack and hands you a prompt to send. Starts no work. |
| `/ps:setup` | `/pstack:setup-pstack` | Picks a model and reasoning budget for each role. Run once. |
| `/ps:epic` | `/pstack:figure-it-out` | Plans and runs large work no single playbook fits, with a decision log. |

## Understand

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:how` | `/pstack:how` | Explains how code works at runtime, or where something should live. |
| `/ps:why` | `/pstack:why` | Finds why code is the way it is, with citations from history. |
| `/ps:teach` | `/pstack:teach` | Combines how and why into one plain explanation you can follow. |
| `/ps:recall` | `/pstack:recall` | Rebuilds your recent context from past chats and live state. |
| `/ps:restate` | `/pstack:in-your-own-words` | Restates your goal and problem so you can catch a misreading early. |
| `/ps:catchup` | `/pstack:ketchup` | Catches you up on what changed in this chat and lists what waits on you. |
| `/ps:catchup-video` | `/pstack:ketchup-video` | Same as `/ps:catchup`, as a short subtitled slide video. |
| `/ps:bro` | `/pstack:bro` | Restates the last message in plain words, with no jargon. |

## Shape the ask

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:sharpen` | `/pstack:sharpen` | Rewrites your prompt to go deeper, not bigger. Doesn't do the task. |
| `/ps:terms` | `/pstack:reframe` | Gives you the expert words for what you're describing, then rewrites it. |

## Design and review

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:design` | `/pstack:architect` | Sketches types, signatures and modules before code. |
| `/ps:fight` | `/pstack:arena` | Runs several attempts at one brief, picks a base, and grafts in the best parts. |
| `/ps:swarm` | `/pstack:swarm` | Splits work into slices, one worker each, and returns one report. |
| `/ps:redteam` | `/pstack:interrogate` | Tries to break a change or design. Keeps only findings a run proves. |

## Build and clean

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:tdd` | `/pstack:tdd` | Writes the failing test first, then the fix. |
| `/ps:impact` | `/pstack:blast-radius` | Finds what a change could break outside the diff, and proves it safe. |
| `/ps:bp-typescript` | `/pstack:typescript-best-practices` | Loads the TypeScript best practices. |
| `/ps:unslop` | `/pstack:unslop` | Cuts AI tells from writing. |
| `/ps:no-comments` | `/pstack:no-comments` | Removes comments the code should say itself. |
| `/ps:write-docs` | `/pstack:technical-writing` | Holds docs, PR text and commit messages to a writing standard. |
| `/ps:bot-ui` | `/pstack:make-bot-ui` | Builds a page whose buttons wake a Grok Bot over a webhook. Cursor only for now. |

## Verify

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:vet` | `/pstack:benchmark-checklist` | Checks a measured number before you report it. |
| `/ps:make-verify` | `/pstack:create-verification-skill` | Writes a skill that drives your app the way a user does. |
| `/ps:fix-verify` | `/pstack:maintain-verification-skill` | Brings that skill back in line with the app. |
| `/ps:make-proof` | `/pstack:create-formal-verification-skill` | Sets up formal checks for races and invariants tests rarely hit. |
| `/ps:fix-proof` | `/pstack:maintain-formal-verification-skill` | Brings formal checks back in line after the code changed. |
| `/ps:statechart` | `/pstack:statechart` | Checks a TLA+ or Lean model and draws it as a diagram, with the shortest path to any bug. |

## Run and improve

| Short | Full pstack command | What it does |
| --- | --- | --- |
| `/ps:decisions` | `/pstack:show-me-your-work` | Keeps a log of each decision in long or unattended work. |
| `/ps:prevent` | `/pstack:correct` | Turns a mistake agents keep making into a check that blocks it. |
| `/ps:lessons` | `/pstack:reflect` | Saves what a session learned into the skills it touched. |
| `/ps:my-mode` | `/pstack:automate-me` | Generates your own mode from how you work. |
| `/ps:prune-prose` | `/pstack:no-prose` | Replaces agent instructions with code checks where it can, and cuts the rest. |
