// Stable fragments also work when the atlas is opened from disk.
function atlasEntity(path) {
  const upstream = path.replace(/^upstream\/pstack\//, '');
  let match = upstream.match(/^skills\/([^/]+)\/SKILL\.md$/);
  if (match) return match[1].startsWith('principle-')
    ? 'principle/' + match[1].slice(10) : 'skill/' + match[1];
  match = upstream.match(/^skills\/poteto-mode\/playbooks\/(.+)\.md$/);
  if (match) return 'playbook/' + match[1];
  match = upstream.match(/^agents\/(.+)\.md$/);
  if (match) return 'agent/' + match[1];
  if (upstream === 'automations/benny/README.md') return 'automation/benny';
  match = upstream.match(/^automations\/benny\/skills\/([^/]+)\/SKILL\.md$/);
  if (match) return 'skill/benny/' + match[1];
  match = upstream.match(/^automations\/benny\/templates\/(.+)-automation-prompt\.md$/);
  if (match) return 'prompt/benny/' + match[1];
  if (upstream === 'skills/poteto-mode/worker.md') return 'prompt/worker';
  return 'doc/' + path;
}

const playbookCharts = {
  "playbook/investigation": "diagnose.html#investigation",
  "playbook/bug-fix": "diagnose.html#bug-fix",
  "playbook/perf-issue": "diagnose.html#performance-issue",
  "playbook/runtime-forensics": "diagnose.html#runtime-forensics",
  "playbook/trace-forensics": "diagnose.html#trace-forensics",
  "playbook/multi-phase-plan": "multi-phase-plan.html",
  "playbook/prototype": "build-and-verify.html#prototype",
  "playbook/feature": "build-and-verify.html#feature",
  "playbook/refactoring": "build-and-verify.html#refactoring",
  "playbook/visual-parity": "build-and-verify.html#visual-parity",
  "playbook/authoring-a-skill": "build-and-verify.html#authoring-a-skill",
  "playbook/eval": "build-and-verify.html#eval",
  "playbook/hillclimb": "hillclimb.html",
  "playbook/opening-a-pr": "review-and-ship.html#opening-a-pr",
  "playbook/babysit": "review-and-ship.html#babysit",
  "playbook/shipping": "review-and-ship.html#shipping",
  "playbook/autopilot-stack": "autopilot-stack.html",
  "playbook/autopilot-full": "review-and-ship.html#autopilot-full",
  "playbook/autonomous-run": "operate-and-recover.html#autonomous-run",
  "playbook/session-pickup": "operate-and-recover.html#session-pickup",
  "playbook/pause-safely": "operate-and-recover.html#pause-safely",
  "playbook/worktree-cleanup": "operate-and-recover.html#worktree-cleanup"
};
