# benny

benny triages each new issue in your repository's tracker and, for a confirmed bug, reproduces it and may prepare a small draft fix. In T3 Code it runs as one T3 workflow per repository.

the files in this directory are dormant setup sources and the instructions the workflow's agents read. they do not appear as slash skills.

## set it up

1. turn on T3 workflows in Settings, Labs, Workflows.
2. ask your agent to set up benny. it follows [`skills/setup-benny/SKILL.md`](./skills/setup-benny/SKILL.md), and [`FOR_AGENTS.md`](./FOR_AGENTS.md) says what the workflow does.
3. keep your configuration in `.agents/benny/` in the repository: adapt [`configuration.example.yaml`](./templates/configuration.example.yaml) and [`feature-map.example.md`](./skills/reproduce-and-fix-issues/references/feature-map.example.md). commit it, with no secrets.
4. let setup install the workflow, then open a harmless test issue and check that only the run commented on it.
