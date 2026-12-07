// One row per user-facing skill. pages/entry-points.html renders it, and scripts/build-commands-md.mjs writes docs/commands.md from it.
const commandGroups = [
  { title: 'Start here', commands: [
    { skill: 'poteto-mode', short: 'go', does: 'Takes a goal, picks a playbook, and works to a verified result. Use it for most tasks.' },
    { skill: 'poteto-help', short: 'help', does: 'Answers a question about pstack, hands you a prompt to send, and links its source. Starts no work.', example: '/poteto-help which skill should i use to review this branch?' },
    { skill: 'setup-pstack', short: 'setup', does: 'Detects your models, asks for a reasoning budget, and writes a rule that picks a model per role. Run once.', example: '/setup-pstack' },
    { skill: 'figure-it-out', short: 'epic', does: 'Plans and runs large work no single playbook fits, with a decision log.' },
  ] },
  { title: 'Understand', commands: [
    { skill: 'how', short: 'how', does: 'Explains how code works at runtime, or where something should live.', example: '/how do we dedupe notifications?' },
    { skill: 'why', short: 'why', does: 'Finds why code is the way it is, with citations from history.', example: '/why was the retry limit set to five? does the reason still hold?' },
    { skill: 'teach', short: 'teach', does: 'Runs how and why, then turns both into one plain explanation you can follow.', example: '/teach me how this PR changes retries' },
    { skill: 'recall', short: 'recall', does: 'Rebuilds your recent context from past chats and live state, then gives a short current-state brief.', example: '/recall catch me up on the export work from last week' },
    { skill: 'in-your-own-words', short: 'restate', does: 'Restates your goal and problem so you can catch a misreading early.' },
    { skill: 'ketchup', short: 'catchup', does: 'Catches you up on what changed in this chat and lists what waits on you.' },
    { skill: 'ketchup-video', short: 'catchup-video', does: 'The same catch-up as ketchup, as a short subtitled slide video.' },
    { skill: 'bro', short: 'bro', does: 'Restates the last message in plain words, with no jargon.' },
  ] },
  { title: 'Shape the ask', commands: [
    { skill: 'sharpen', short: 'sharpen', does: "Rewrites your prompt to ask for what an expert would do. Deeper, not bigger. Doesn't do the task.", example: '/sharpen write a migration guide for the v2 config format.' },
    { skill: 'reframe', short: 'terms', does: "Gives you the expert words for what you're describing, then rewrites your description with them.", example: '/reframe some settings save right away and others only on submit' },
  ] },
  { title: 'Design and review', commands: [
    { skill: 'architect', short: 'design', does: 'Sketches types, signatures and modules before code, then stays in the loop while code fills in.', example: '/architect the import pipeline. i care most about how callers use it.' },
    { skill: 'arena', short: 'fight', does: 'Runs several attempts at one brief in parallel, picks a base, and grafts in the best parts of the others.', example: '/arena this, 5 candidates. the cache key format is expensive to change later.' },
    { skill: 'swarm', short: 'swarm', does: 'Splits work into slices, one worker each, and returns one report. Use it for coverage, not for comparing designs.', example: '/swarm check every package against its check.sh. one worker per package.' },
    { skill: 'interrogate', short: 'redteam', does: 'Tries to break a change or design. Keeps only findings a run proves.', example: "/interrogate the whole branch. no nitpicks unless it's a real bug." },
  ] },
  { title: 'Build and clean', commands: [
    { skill: 'tdd', short: 'tdd', does: 'Writes the failing test first, then the fix.' },
    { skill: 'blast-radius', short: 'impact', does: 'Finds what a change could break outside the diff, and proves it safe by running real code.', example: '/blast-radius this diff' },
    { skill: 'typescript-best-practices', short: 'bp-typescript', does: 'Loads the TypeScript best practices.' },
    { skill: 'unslop', short: 'unslop', does: 'Cuts AI tells from writing, such as docs, PR text or a reply.', example: '/unslop the readme changes' },
    { skill: 'no-comments', short: 'no-comments', does: 'Removes comments the code should say itself.' },
    { skill: 'technical-writing', short: 'write-docs', does: 'Holds docs, PR text and commit messages to a writing standard.' },
    { skill: 'make-bot-ui', short: 'bot-ui', does: 'Builds a page whose buttons wake a Grok Bot over a webhook. Cursor only for now.' },
  ] },
  { title: 'Verify', commands: [
    { skill: 'benchmark-checklist', short: 'vet', does: 'Vets a measured number before you report it. Returns faster, slower, no difference, or inconclusive.', example: '/benchmark-checklist vet this 40% speedup' },
    { skill: 'create-verification-skill', short: 'make-verify', does: 'Writes a skill that drives your app the way a user does.' },
    { skill: 'maintain-verification-skill', short: 'fix-verify', does: 'Brings the verification skill back in line with the app.' },
    { skill: 'create-formal-verification-skill', short: 'make-proof', does: 'Sets up formal checks for races and invariants tests rarely hit.' },
    { skill: 'maintain-formal-verification-skill', short: 'fix-proof', does: 'Brings formal checks back in line after the code changed.' },
    { skill: 'statechart', short: 'statechart', does: 'Checks a TLA+ or Lean model and draws it as a diagram, with the shortest path to any bug.' },
  ] },
  { title: 'Run and improve', commands: [
    { skill: 'show-me-your-work', short: 'decisions', does: 'Keeps a log of each decision in long or unattended work, so you can audit what happened.', example: '/show-me-your-work catch me up on what you did last night' },
    { skill: 'correct', short: 'prevent', does: "Turns a mistake agents keep making into a check, such as a type, lint or test, so later runs can't repeat it.", example: '/correct agents keep calling the database client directly' },
    { skill: 'reflect', short: 'lessons', does: 'Saves what a session learned into the skills it touched.' },
    { skill: 'automate-me', short: 'my-mode', does: 'Generates your own mode from how you work.' },
    { skill: 'no-prose', short: 'prune-prose', does: 'Replaces agent instructions with code checks where it can, and cuts the rest.' },
  ] },
];
