---
name: pst3-setup-pstack
description: Configure which provider, model and reasoning effort pstack uses per role in T3 Code. Reads the providers T3 offers, asks what to use, and writes ~/.pstack/models.md, which every provider reads. Use for /pst3-setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---

# Setup pstack

In T3 Code, read [the T3 adapter](../pst3-pstack-harness/t3.md) once per session before you follow this skill. It maps the Cursor names in pstack skills to T3 Code.

Write `~/.pstack/models.md`, the file that sets pstack's provider, model and effort per role in T3 Code. Every provider in T3 reads this one file before it picks a model for a role, so one run of this skill covers Claude, Codex, Antigravity and any other provider.

## Steps

### 1. Detect providers and models

Call `orchestrator_capabilities` once. In Antigravity, find it with `tool_search` and run it with `tool_call`. If no tool reaches it, stop and say that setup needs a T3 Code thread.

From the result, keep each provider whose `canRunChildTask` is true and whose `constraints` list is empty. For each one, record its `providerInstanceId`, each model `id`, and the model's effort option: the option whose id is `effort`, `reasoningEffort` or `thought_level`, with its values. A model with no effort option runs at its own default. Also record the parent's own `inheritedProviderInstanceId`, `inheritedModel` and `inheritedOptions`.

The effort ladder is `low` < `medium` < `high` < `xhigh`. No role runs above `xhigh`, so drop `max`, `ultra`, `ultrathink`, `persistent` and any other value above it. A model whose highest value is below `xhigh`, such as `high`, tops out there.

Never write a provider or model that this result does not list. `inherit-parent` is always valid. Treat `auto` as `inherit-parent`.

### 2. Load current state

If `~/.pstack/models.md` exists, read it. Its `# budget` line, its `# use` and `# avoid` lines, its `# deep` lines and its role values are the current choices.

If it does not exist, look for a models rule from an earlier pstack install: `~/.cursor/rules/pstack-models.mdc`, `~/.claude/rules/pstack-models.md` or `~/.codex/pstack-models.md`. If more than one exists, name each file with its budget and role values, and ask which one to start from, or to start from the step 4 defaults. Never merge two files. If the user picks the defaults, convert nothing and treat the old values as no current choice.

Convert each value you can into the step 5 form: a `claude-opus-*`, `claude-fable-*`, `claude-sonnet-*` or `claude-haiku-*` slug, or the short form `opus`, `fable`, `sonnet` or `haiku`, becomes that Claude model on the provider that lists it; a `gpt-*` slug becomes that model on the provider that lists it; a `gemini-*` slug becomes that Gemini model on the provider that lists it. The effort is the effort token of the old value, and a trailing `fast` drops. A value whose model no provider lists needs a choice in step 3. Tell the user which file you converted and list every value that needs a choice.

A role line whose role is not in step 5 is from a retired role. Drop it and tell the user.

### 3. Ask

Ask each question with your session's question tool. If it has none, ask in plain text and stop for the answer. Name the current choice in each question when step 2 found one.

**(a) Providers.** List the providers step 1 kept. Ask which to use for pstack's roles and which to avoid. The default uses all of them.

**(b) Budget.** Offer these three options with these exact labels. With no current file, say that `large` matches the skill defaults.

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

**(c) Deep mode.** For each provider in use whose models list an `ultracode` option, ask how children get it. Offer:

- `parent-heavy` (default): a child gets it only when this thread has it on and the child's role is heavy. The heavy roles are `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb` and `judgment and prose`.
- `never`: no child gets it.
- `heavy`: every child in a heavy role gets it, whether or not this thread has it.

Skip this question when no provider in use has such an option.

### 4. Build the roles and confirm

Start from the defaults below, and on a re-run keep every role the user chose. Defaults, as model families:

| Role | Default |
| --- | --- |
| `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb`, `judgment and prose` | Claude Opus at `xhigh` |
| `arena runners`, `interrogate reviewers` | Claude Fable at `high`, Claude Opus at `high`, Gemini Neon at `xhigh` |
| `arena cross-judge pool` | Claude Opus at `high`, Gemini Neon at `xhigh` |
| `swarm workers` | Claude Opus at `high` |

Map each family to a model that a provider in use lists. Prefer the provider that makes that model, such as Claude models on the Claude provider and Gemini models on Antigravity. When two providers list the same model, use the maker's.

Then apply the budget. `large` keeps each effort, `medium` lowers it one step, and `small` lowers it two steps, never below `low`. Then cap it at the model's highest value at or below `xhigh`. A model with no effort option gets no effort token.

When a family has no model in use:

- In a single-model role, use `inherit-parent`.
- In a panel list, replace the entry with the strongest model in use from a vendor the list does not yet have. If no other vendor is in use, use another model or effort from the parent's own provider, and tell the user that this panel runs same-vendor seats, so its vendor check does not run.

Show every role with its value, and the values step 2 replaced or dropped. Ask whether to accept them or change specific roles. Offer the models in use, each at `xhigh` or below, and `inherit-parent`. For a panel role the value is a list, one seat per entry, and `inherit-parent` entries count as seats. `arena cross-judge pool` is ordered by preference: arena tries only entries from a vendor other than the parent's, in list order, and an `inherit-parent` entry never judges.

### 5. Validate and write

Every value must name a provider and model that step 1 recorded, with an effort that model lists, at `xhigh` or below. `inherit-parent` always passes. If a value fails, ask again for that role.

Write `~/.pstack/models.md`, creating `~/.pstack/` if needed. Overwrite the whole file so a re-run stays idempotent. Shape:

```
# pstack model configuration for T3 Code. One line per role. Delete a line to fall back to the skill default.
# A value is `<provider>/<model> <effort>`, with the ids that orchestrator_capabilities lists, or `inherit-parent`: the parent's provider, model and effort.
# A panel list runs one seat per entry. `inherit-parent` entries count as seats.
# format: t3-1
# budget: large (xhigh)
# use: claudeAgent, codex, antigravity
# avoid:
# deep: claudeAgent ultracode parent-heavy
feature, refactoring: claudeAgent/claude-opus-5-5 xhigh
bug-fix: claudeAgent/claude-opus-5-5 xhigh
perf-issue: claudeAgent/claude-opus-5-5 xhigh
hillclimb: claudeAgent/claude-opus-5-5 xhigh
judgment and prose: claudeAgent/claude-opus-5-5 xhigh
arena runners: claudeAgent/claude-fable-5-2 high, claudeAgent/claude-opus-5-5 high, antigravity/gemini-4-neon xhigh
arena cross-judge pool: claudeAgent/claude-opus-5-5 high, antigravity/gemini-4-neon xhigh
swarm workers: claudeAgent/claude-opus-5-5 high
interrogate reviewers: claudeAgent/claude-fable-5-2 high, claudeAgent/claude-opus-5-5 high, antigravity/gemini-4-neon xhigh
```

The ids above are examples. Write the ids that step 1 recorded. Write one `# deep` line per provider that step 3(c) asked about. Leave an earlier rule file in place, and tell the user that pstack in T3 no longer reads it.

### 6. Confirm

Tell the user the file was written and that new threads use it. Re-running this skill updates it.

### 7. Offer a verification skill (optional)

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with /pst3-create-verification-skill." On yes, read `../pst3-create-verification-skill/SKILL.md` and follow it. On no, move on without pushing.

### 8. Offer a formal verification skill (optional)

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with /pst3-create-formal-verification-skill." On yes, read `../pst3-create-formal-verification-skill/SKILL.md` and follow it. On no, move on without pushing.
