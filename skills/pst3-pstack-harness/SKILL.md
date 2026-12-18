---
name: pst3-pstack-harness
description: Shared files for the pstack skills in T3 Code, such as the T3 adapter, the guide, the README and the agent files. Other pstack skills link here. Use it only when one of them sends you to a file in it.
---

# pstack harness

This skill holds the files that the other pstack skills share. It does no task of its own.

- [The T3 adapter](t3.md) maps the Cursor names in pstack skills to T3 Code. Every pstack skill reads it once per session.
- [The pstack README](README.md) and [the guide](docs/guide/README.md).
- [The agent files](agents/), which a playbook gives a subagent to read.
- [The benny pack](automations/benny/README.md), which triages new tracker issues and reproduces confirmed bugs. To set it up, follow its `skills/setup-benny/SKILL.md`.
- [The T3 workflow files](t3-workflows/), which a playbook copies into `~/.t3/workflows/` when the user asks for a run that survives a restart.
