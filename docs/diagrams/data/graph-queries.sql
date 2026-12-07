-- Which playbooks call Interrogate, and under what conditions?
SELECT n.title, e.condition, e.evidence
FROM edges e JOIN nodes n ON n.id = e.source
WHERE e.target = 'skill/interrogate' AND e.type = 'CALLS' AND n.type = 'playbook';

-- Follow Benny to its prompt templates and the skills they instruct an agent to use.
SELECT p.title AS prompt, s.title AS skill, instruction.evidence
FROM edges pack
JOIN nodes p ON p.id = pack.target AND p.type = 'prompt'
JOIN edges instruction ON instruction.source = p.id AND instruction.type = 'INSTRUCTS_USE_OF'
JOIN nodes s ON s.id = instruction.target
WHERE pack.source = 'automation/benny' AND pack.type = 'CONTAINS';

-- Explore all outgoing relationships for a node, with their evidence.
SELECT e.type, n.title, e.evidence
FROM edges e JOIN nodes n ON n.id = e.target
WHERE e.source = 'skill/no-comments'
ORDER BY e.type, n.title;
