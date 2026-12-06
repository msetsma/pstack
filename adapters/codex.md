# pstack in Codex

pstack skills use Cursor names. In Codex, read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/` and `docs/`. In a plugin install it is `~/.codex/plugins/cache/<marketplace>/pstack/<version>/`. If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects. When a tool named here is not in your session, use the closest tool your session lists and say which one you used.

## Tools

| Cursor | Codex |
| --- | --- |
| `Task` | `spawn_agent`, then `wait_agent` for its result. Send a follow-up with `followup_task` or `send_message`, stop one with `interrupt_agent`, and see open ones with `list_agents`. If your session has no subagent tools, do the work inline, one brief at a time, and say so. |
| `AskQuestion` | `request_user_input` or `request_user_input_async` when the session offers one. Otherwise ask in plain text and stop for the answer. |
| Open a todolist, or copy steps into the todolist tool | `update_plan` when the session offers it. Otherwise keep the list in your reply, with the steps copied in verbatim, and update it at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | Read `<pstack>/skills/<name>/SKILL.md` and follow it. When you tell the user to type it, write `$<name>`, such as `$poteto-mode`. |
| `Grep`, `Glob`, `Read` | Shell: `rg`, `rg --files`, and `sed -n` or `cat`. |
| Edit and write tools | `apply_patch`. |

## Subagent fields

Codex plugins cannot ship custom agents, so pstack's agents run as default subagents that read their own file first.

| Cursor | Codex |
| --- | --- |
| `subagent_type: generalPurpose` | A default subagent. |
| `poteto-agent`, `comment-sicko` | A default subagent whose brief starts with: "Read `<pstack>/agents/<name>.md` in full and follow it as your instructions. `poteto-mode` is at `<pstack>/skills/poteto-mode/SKILL.md`." Give the absolute path. Ignore the `model:` and `is_background:` lines in the agent file. Never fetch an agent file or skill from the web. If you cannot read the local file, stop and say so. |
| `readonly: true` | The brief says "do not edit files, and do not run commands that change state". Check `git status` afterward. |
| `readonly: false` | Omit. |
| `environment: "cloud"` | Create a worktree first (`git worktree add <dir> -b <branch> <base>`) and tell the worker to work only in `<dir>`. |
| `environment: "local"` | Omit. |
| `cloud_base_branch: <b>` | Use `<b>` as the worktree base. |
| `run_in_background: true` | Spawn every worker of a fan-out before you wait on any of them. |
| `resume` | Send the follow-up to the same subagent while it is open. After it is closed, spawn a new one and paste the earlier result into its brief. |
| `file_attachments` | List the absolute paths in the brief. |

## Models

Codex runs only OpenAI models. A pstack role that names another vendor's model runs on an OpenAI model instead, so a review panel loses its vendor diversity. Say so once per panel.

| Cursor | Codex |
| --- | --- |
| A `gpt-*` slug | Ask for that model in the spawn, with the slug's effort as the reasoning effort, if the spawn tool takes a model. Otherwise the subagent runs on the session model. |
| A `claude-*`, `gemini-*`, or `grok-*` slug | Run on the session model. Keep the slug's effort (`low`, `medium`, `high`, `xhigh`) as the reasoning effort when the spawn tool takes one. Drop `max` to `xhigh` and drop `-fast`. |
| `auto` or `inherit-parent` | The session model and effort. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `~/.codex/pstack-models.md`. Codex does not load it on its own, so read it before you pick a model for a role. If the file or the role's line is missing, use the mapping above on the skill's default slug. |
| A role value `<model> <effort>`, such as `gpt-5.5 xhigh` | That model at that reasoning effort. |

## setup-pstack

Follow its steps with these changes:

- Detect. The detected models are the `slug` values in `~/.codex/models_cache.json`, each with the `effort` values in its `supported_reasoning_levels`. If the cache is older than a day, run `codex debug models` instead, which prints the live catalog as JSON. Skip a model whose `visibility` is `hide`. No role runs above `xhigh`, so never write `max` or `ultra`. Write a real model as `<model> <effort>`, such as `gpt-5.5 xhigh`. The effort is the last token, so the budget step works as written. If the cache is missing, use `model` from `~/.codex/config.toml` and ask the user to confirm it.
- Defaults. Map each default slug to the session model (`model` in `~/.codex/config.toml`) at the slug's effort: `claude-opus-5-5-xhigh-fast` is `<model> xhigh`, `claude-opus-5-5-high-fast` is `<model> high`, `claude-fable-5-2-high` is `<model> high`, and `gemini-4-neon-xhigh` is `<model> xhigh`. A panel list keeps its length, so the panel still runs one subagent per entry.
- Write. Write `~/.codex/pstack-models.md` with no frontmatter, then the comment lines, the `# budget` line, and one line per role from step 5. Overwrite the whole file. Never put the role lines in `AGENTS.md`.

## Paths

| Cursor | Codex |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/`, `~/.agents/skills/` |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `~/.codex/plugins/cache/`, `.codex-plugin/plugin.json`. When a skill tells you to pick the copy with the highest version, compare the `version` in each `.codex-plugin/plugin.json`. |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` in the repository, or `~/.codex/AGENTS.md` for every project. Codex never reads `.mdc` files. The model rule is the exception. See Models. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists. The plugin ships the skills, `docs/guide/`, and `README.md`. Read the local copy and never fetch it. Give the user the URL when they need a link. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.codex/sessions/<yyyy>/<mm>/<dd>/rollout-*.jsonl`. The first line of each file is a `session_meta` record whose `payload.cwd` is the workspace. Read only files whose `cwd` is this workspace. The newest one is the current session. |

## Cursor-only features

Codex has no Cursor Automations, Bugbot, Cursor cloud agents, or built-in PR tool. When a step needs one, put one line in your reply, `Skipped in Codex: <step>. <reason>.`, then go on to the next step. Do not stop, ask, or retry. When a later step needs what the skipped step made, such as a URL or a key, leave a placeholder and name it in the line.

| Cursor | Codex |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Bugbot comments on a GitHub PR are ordinary review threads, so triage them with the forge command that the step gives. Skip a step that starts, waits for, or configures Bugbot when the PR has no Bugbot check or comment. |
| Cursor cloud agents | `environment: "cloud"` maps to a worktree, as in Subagent fields. Skip a step that needs the cloud agent itself, such as its dashboard status or its own machine. |
| A built-in PR tool | Use the forge command that the step gives, such as `gh pr create`. That is not a skip, so write no line. |
