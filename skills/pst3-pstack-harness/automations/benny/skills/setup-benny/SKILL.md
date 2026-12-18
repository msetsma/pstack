---
name: setup-benny
description: Configure Benny in T3 Code and install its T3 workflow. Use when installing Benny or changing its tracker, repository, routing, control, model, or budget settings.
disable-model-invocation: true
---

# Set up Benny

Benny ships as a dormant automation pack in the `pstack-harness` skill, at `<skills>/pst3-pstack-harness/automations/benny/`. Its `SKILL.md` files are instructions for a T3 workflow's agents, not slash skills.

In T3 a report is a new issue in the project's tracker. One T3 workflow run carries each report through triage and then repro, and posts at most one comment per half on the issue. The T3 adapter's benny section maps the pack's Slack steps to that. Read it before you start.

Never put a secret value in a pack file, a workflow file or committed configuration.

## 1. Check T3 workflows and pstack

1. Ask which repository Benny watches. It must be a T3 project, and its tracker must be one T3 can read, such as GitHub issues.
2. Check that T3 workflows are on, as step 1 of the T3 adapter's "Start a playbook's T3 workflow" says. If they are off, ask the user to turn them on and stop.
3. Check that pstack is installed for every provider the run's agents may use: `npx skills list -g` lists `pst3-poteto-mode` and `pst3-pstack-harness`. Benny's agents read `why`, `tdd`, `unslop` and the principle skills from there. Nothing goes in the repository for this.

## 2. Adapt the configuration

Copy these examples from the pack into the repository's `.agents/benny/`, which you own and the pack never touches:

- `../../templates/configuration.example.yaml` as `configuration.yaml`
- `../reproduce-and-fix-issues/references/feature-map.example.md` as `feature-map.md`
- `../triage-issue-reports/references/routing.example.md` as `routing.md`, if the user wants reroutes or owner pings

Remove the `slack` section from `configuration.yaml`, and point its routing and control paths at the copies above. Keep its verdict markers as they are, because the workflow posts those markers.

Fill one feature-map section for every user-facing feature the automation may reproduce. Keep it at the user point of view. Do not freeze implementation details or current code paths in the map. Do not edit the pack's examples.

## 3. Fill the required choices

Ask for or confirm:

- The repository and default branch
- The labels an issue must carry to count as a report. With none, every new issue is a report.
- Issue tracker type, team, project, labels, and intake status
- Optional routing map path
- Required control skill name
- Required user-facing feature-map path
- Pull request URL format
- Budgets
- A model for triage and for repro, from `orchestrator_capabilities`, as the T3 adapter's Models section says

The repository, tracker, control skill and feature map must be explicit. Fail setup if any required value stays ambiguous.

## 4. Prepare the routing map

If the user wants reroutes or owner pings:

1. Replace every placeholder in `.agents/benny/routing.md` with public or organization-local values.
2. Keep owner pings off by default.
3. Allow a ping only for a configured feature owner or a confirmed likely regression author.

If no routing map is configured, triage may classify a report but must not guess a destination or owner.

## 5. Verify the control adapter

Read `../reproduce-and-fix-issues/references/control-adapter.md` and the user's completed feature map.

Confirm that the named skill can:

- Bring up the target app
- Navigate every mapped feature through the real UI
- Exercise mapped states through declared adapter actions
- Inspect state without forcing the result
- Capture screenshots
- Start and stop a recording
- Clean up its processes and temporary data

If any capability is missing, stop before step 6. The workflow must fail closed rather than claim a reproduction it did not perform.

## 6. Install the workflow

Tell the user that `.agents/benny/` must be committed on the default branch before the workflow is installed, because each run's agents read it from a checkout. Do not commit it unless the user asks.

Then install the workflow, once the user asks you to:

1. Copy [`pstack-benny.ts`](../../../../t3-workflows/pstack-benny.ts) to `~/.t3/workflows/pstack-benny-<repo>.ts`, or into the folder `T3CODE_WORKFLOWS` names. `<repo>` is the repository's name in lowercase words joined by hyphens.
2. In the copy, fill `SETUP`: `name` as `pstack-benny-<repo>`, `project` as the repository's absolute folder, which T3 must have as a project (step 4 of that adapter section says how to check and add it), `harness` as the absolute folder of the installed `pstack-harness` skill, `config`, `labels`, `base` as `origin/<default branch>`, and `triageModel` and `reproduceModel` as `{instanceId, model, options}` objects, as step 3 of the adapter's "Start a playbook's T3 workflow" says. Change nothing else.
3. If an installed copy already exists and `t3 workflow list --json` shows a run of it that is running, waiting or paused, ask before you replace it.
4. Run `t3 workflow list --json` and check that the server loaded the workflow. The Workflows page shows a file that failed to load.

The workflow starts a run for each issue opened after it first loads, about once a minute.

## 7. Test it

Open a harmless test issue that carries the report labels. Verify:

1. One run starts for it, and `t3 workflow show <run> --json` shows its triage agent.
2. The run posts exactly one verdict comment, and it ends with one marker.
3. No agent commented on, labeled or closed the issue.
4. A test issue classified as other ends the run after the verdict.
5. A bug report runs the repro agent, which posts one more comment and, at most, opens one draft PR.
6. With a required configuration value removed, the run stops and posts nothing.

Tell the user to keep test issues out of normal triage until all six checks pass.
