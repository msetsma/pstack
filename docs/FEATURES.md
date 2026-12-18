# pstack for T3 Code

Goal: any T3 Code user can install pstack with one command and get pstack's playbooks and principles running on T3's features, with everything pstack can do in Cursor.

Upstream pstack is built around Cursor and Grok tooling: Automations, cloud agents, Bugbot, Grok Bot and `/loop`. Its playbooks and principles are the part worth keeping. This fork keeps them and swaps each Cursor-only feature for the T3 feature that does the same job: through an adapter row where the skill's text can stay upstream's, or through an override that replaces the file ([decisions 4 and 16](DECISIONS.md)). It targets T3 Code only. For pstack in plain Claude Code, use upstream. The [decisions](DECISIONS.md) set the rules, the [plan](PLAN.md) orders the work, and the [map](research/t3-pstack-map.md) lists each skill's T3 tools.

Terms used on every page:

- **T3 workflow.** A `.ts` file in `~/.t3/workflows/` that the T3 server runs. It survives restarts, runs on schedules and webhooks, waits on PRs and people. See [t3-workflows-api.md](research/t3-workflows-api.md).
- **Claude workflow.** A script from Claude Code's `Workflow` tool, run inside one Claude thread. Ultracode turns it on by default. It ends with the session.

## Parity with pstack on Cursor

Each Cursor-only feature gets a T3 equivalent.

| pstack on Cursor | pstack on T3 |
| --- | --- |
| Automations: routines, scheduled wakes, webhooks | T3 workflow triggers (`every`, `daily`, `webhook`, new issue or PR) and `schedule_task` |
| The `benny` automation pack | T3 workflows |
| Cloud agents | `delegate_task` with `isolation: "worktree"`, and linked environments |
| `/loop` and watcher subagents | `watch_pull_request`, `schedule_task`, and waits inside a T3 workflow |
| Bugbot and the built-in PR tool | `pull_request_*`, `ci_logs`, `ci_rerun` |
| Asking for a secret in chat | `request_secret` |
| Fan-out inside one chat | A Claude workflow when the thread runs ultracode. Otherwise the provider's subagent tool, or `delegate_task` for another provider or a separate checkout |

Done when each row runs in a fresh T3 thread, checked live.

## One install, one update command

T3 has no skill install of its own, and this fork never changes T3 or waits on a T3 PR or issue. So pstack installs into each provider's own skill folder with the [`skills` CLI](https://github.com/vercel-labs/skills). What matters is one install command and one update command, not where the files sit.

```bash
npx skills add msetsma/pstack-t3#dist -g -a claude-code codex opencode antigravity --skill '*' -y --copy
npx skills update -g
```

The CLI writes each skill to `~/.agents/skills`, which Codex and OpenCode read, and to `~/.claude/skills` and `~/.gemini/config/skills`. Antigravity in T3 doesn't read `~/.agents/skills`. The install uses `--copy`, because T3 runs Antigravity with its own settings folder whose `skills` folder links to `~/.gemini/config/skills`, and Antigravity skips a skill that is a link inside that linked folder. Checked 2026-12-17: a copied skill listed and a linked one didn't. Skill names start with `pst3-`, as [One prefix in every provider](#one-prefix-in-every-provider) explains.

The `skills` CLI copies only each skill's own folder, so the generator writes a flat `skills/` output to a `dist` branch:

- The adapter, the guide, the README, the agent files and the guide images move into a `pst3-pstack-harness` skill folder, and every link out of a skill points there.
- The install shares one copy of each skill across providers, so every skill's adapter line points at one file, `adapters/t3.md`. It covers every provider, because T3 gives each provider the same tools. Antigravity reaches most of them through `tool_search` and `tool_call`. Its base rows name no provider's tools. They say to use the session's own subagent, question, plan and file tools.
- A check fails the build on a broken relative link.

What doesn't ship this way: the `poteto-agent` and `comment-sicko` subagents. A playbook spawns them as a child with a brief whose first line says to read `worker.md`.

If pingdotgg/t3code#17691 (install skills from a source, in Settings → Tools) lands, the same install becomes a button in T3. Nothing here depends on it.

Done when one `npx skills add` gives a fresh T3 thread on Claude, on Codex and on Antigravity poteto mode with its links resolving, and `npx skills update -g` picks up a new `dist` commit.

## Setup asks about each user's providers

`/pst3-setup-pstack` in T3 reads `orchestrator_capabilities` and asks:

- which providers and model routes to use, and which to avoid
- the model for each role, and the panel seats
- the deep-mode policy for each provider that has one, such as Claude's `ultracode`. The default is on for a child only when the parent has it and the role is heavy.
- the reasoning budget

It writes the answers to `~/.pstack/models.md`, one line per role, and every provider reads that file before it picks a model for a role. A role value names the provider, the model and the effort:

```
bug-fix: claudeAgent/claude-opus-5-5 high
interrogate reviewers: claudeAgent/claude-fable-5-2 high, codex/gpt-6.2-sol xhigh, inherit-parent
```

No user's answers live in this repository. With one provider, panels run same-vendor seats and say the vendor check did not run.

Done when setup on a T3 host with one provider and on one with two providers writes configs that the panels and delegates follow.

## Claude workflows and T3 workflows

- A **Claude workflow** for work you start and watch in one sitting: reviews, audits, bakeoffs, migrations. Fast fan-out with control flow based on results.
- A **T3 workflow** for work that must survive a restart, waits on PRs or people, runs on a trigger, or must never repeat a side effect. A playbook that ships one starts it without being asked ([decision 17](DECISIONS.md)). Any other T3 workflow starts only when the user asks.
- **Both** when a long T3 workflow has a heavy stage. Its `agent` step starts a thread that runs its own Claude workflow.

Done when the adapter states the rule, and one playbook runs as a T3 workflow that survives a server restart.

## Staying current with upstream pstack and T3

Two things change under the fork.

- **Upstream pstack adds a skill or a Cursor term.** The weekly sync regenerates, and a term with no row in `adapters/t3.md` fails the sync PR with the missing row named.
- **T3 adds, renames or removes a tool.** A scheduled check reads T3's current tool names, compares them to the tools `adapters/t3.md` names, and opens an issue that lists broken rows and new tools to consider. T3 ships nightly, so this runs weekly at least.

Done when a deliberate break of each kind shows up in a PR or an issue.

## One prefix in every provider

Every skill ships as `pst3-<name>`, such as `/pst3-ketchup`, so a command says which pack it comes from and typing `/pst3-` lists them all. [Decision 18](DECISIONS.md) says why it is a hyphen and not a `pst3:` root. The generator adds the prefix to folder names, frontmatter names, links, `/name` commands, bold skill names and `<skills>/` paths. `upstream/`, `overrides/` and `adapters/t3.md` keep upstream's names, so write `/poteto-mode` there. A bare name such as `how` stays in shipped text, and the adapter says which skill it means.

## Bundle deslop

An idea. pstack's playbooks run `/deslop` before each commit, but Cursor ships it in its `cursor-team-kit` plugin, so it is missing outside Cursor. The skill itself has no Cursor-only parts. The sync script could copy it and its MIT license from `cursor-team-kit`, the generator could bundle it, and a lint could fail when a skill names `cursor-team-kit` with no adapter row. A prototype on the `feat/vendor-deslop` branch did this, and Claude ran the bundled skill. `control-ui` and `control-cli` come from the same plugin and would need the same treatment.

## Bot UI without Grok Bot

A stretch goal. `make-bot-ui` builds a page whose buttons start agent work through a Cursor Automations webhook. In T3, a T3 workflow `webhook()` trigger can take that role, with its secret kept in a server-side path. Done when a button starts a T3 run and the secret never appears in the page, the chat or the skill.
