---
name: pst3-architect
description: "Sketch types, signatures, and module structure before code, then stay in the loop while implementation fills in. Use for /pst3-architect, 'architect this', 'design this', or non-trivial work where jumping to code would lock in the wrong shape."
disable-model-invocation: true
---

# Architect

In T3 Code, read [the T3 adapter](../pst3-pstack-harness/t3.md) once per session before you follow this skill. It maps the Cursor names in pstack skills to T3 Code.

Before writing code, trace every system the change touches, then sketch two different shapes for it (types, signatures, module boundaries) and pick the one where each piece of state has one owner, each task has one way to do it, and callers need to know least. Redesign instead of patching if workarounds repeat.

For a large or contested design, run the **pst3-arena** skill instead of sketching alone.
