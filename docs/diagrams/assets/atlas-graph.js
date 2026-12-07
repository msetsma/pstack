const entities = new Map();
const aliases = new Map();
const documents = new Map();
const connections = new Map();
const ref = path => 'reference.html?doc=' + encodeURIComponent(path);
const normalize = text => text.trim().toLowerCase().replace(/^[$/]/, '').replace(/[.,:]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
const atlasRoot = new URL('../../../', document.currentScript.src);

for (const [path, html] of Object.entries(referencePages)) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const content = template.content;
  const id = atlasEntity(path);
  const type = id.split('/')[0];
  const slug = id.split('/').at(-1);
  const heading = content.querySelector('h1,h2,h3');
  let title = ['skill', 'agent'].includes(type) ? slug : heading?.textContent || path.split('/').at(-1);
  if (path.endsWith('/report.md')) title = path.split('/').at(-2) + ' · ' + title;
  entities.set(id, { id, type, title, path });
  documents.set(id, content);
  if (type !== 'doc') {
    for (const alias of [slug, title, type === 'principle' ? 'principle-' + slug : slug]) {
      aliases.set(normalize(alias), id);
    }
  }
}
// A paragraph can mention the skill and an agent role separately.
aliases.set('poteto agent', 'agent/poteto-agent');

function connect(from, to, evidence, kind, rank) {
  if (from === to || !entities.has(to)) return;
  const key = from + '|' + to;
  if ((connections.get(key)?.rank ?? -1) >= rank) return;
  connections.set(key, { from, to, evidence, kind, rank });
}

function excerpt(element, term) {
  const block = element.closest('p,li,tr') || element;
  const text = block.textContent.replace(/\s+/g, ' ').trim();
  const start = Math.max(0, text.toLowerCase().indexOf(term.toLowerCase()) - 90);
  return (start ? '…' : '') + text.slice(start, start + 260) + (text.length > start + 260 ? '…' : '');
}

for (const [id, content] of documents) {
  const item = entities.get(id);
  const base = new URL(item.path, atlasRoot);
  for (const link of content.querySelectorAll('a[href]')) {
    const url = new URL(link.getAttribute('href'), base);
    if (!url.href.startsWith(atlasRoot.href)) continue;
    let path = decodeURIComponent(url.href.slice(atlasRoot.href.length).split(/[?#]/)[0]);
    if (!referencePages[path]) {
      const dir = path.replace(/\/?$/, '/');
      path = [dir + 'SKILL.md', dir + 'README.md'].find(p => referencePages[p]);
    }
    if (path) connect(id, atlasEntity(path), excerpt(link, link.textContent), 'Links to', 2);
  }
  for (const token of content.querySelectorAll('code,strong')) {
    if (token.closest('pre')) continue;
    const word = token.textContent.trim();
    if (item.type === 'prompt' && word.startsWith('.cursor/automations/benny/skills/')) {
      const target = atlasEntity(word.replace('.cursor/', 'upstream/pstack/'));
      connect(id, target, excerpt(token, word), 'Instructs use of', 5);
    }
    if (item.path === 'plugins/README.md' && word.startsWith('docs/harness/')) {
      const adapter = word === 'docs/harness/codex.md' ? 'adapters/codex.md' : 'upstream/pstack/' + word;
      connect(id, atlasEntity(adapter), excerpt(token, word), 'Identifies adapter', 3);
    }
    let to = aliases.get(normalize(word));
    const file = word.match(/(?:^|\/)playbooks\/([\w-]+)\.md$/);
    if (file) to = 'playbook/' + file[1];
    if (to) connect(id, to, excerpt(token, word), 'Names', 1);
  }
  // These references also occur in ordinary sentences without Markdown markup.
  for (const block of content.querySelectorAll('p,li')) {
    for (const m of block.textContent.matchAll(/\b(Comment Sicko|poteto-agent|[\w-]+ playbook)\b/gi)) {
      const to = aliases.get(normalize(m[0].replace(/ playbook$/i, '')));
      if (to) connect(id, to, excerpt(block, m[0]), 'Names', 1);
    }
  }
  if (item.type === 'playbook') connect('skill/poteto-mode', id,
    'The Playbooks section lists this playbook as a routing choice.', 'Routes to', 4);
  const owned = item.path.match(/^upstream\/pstack\/skills\/([^/]+)\/(.+)$/);
  if (owned && ['doc', 'prompt'].includes(item.type)) {
    connect('skill/' + owned[1], id, item.path, 'Contains', 3);
  }
  if (item.path.startsWith('upstream/pstack/automations/benny/') && id !== 'automation/benny') {
    connect('automation/benny', id, item.path, 'Contains', 4);
  }
}

const recipesPath = 'upstream/pstack/skills/poteto-help/references/recipes.md';
const recipes = atlasEntity(recipesPath);
for (const example of documents.get(recipes).querySelectorAll('li')) {
  const command = example.querySelector('code')?.textContent;
  if (!command) continue;
  const slug = command.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = 'prompt/recipe/' + slug;
  entities.set(id, {id, type:'prompt', title:command, path:recipesPath});
  connect(recipes, id, example.textContent, 'Contains', 4);
  for (const match of command.matchAll(/(?:^|\s)\/([a-z][a-z-]*)/g)) {
    connect(id, 'skill/' + match[1], command, 'Invokes', 5);
  }
}

// The Principles section names each family, then lists its members.
const mode = 'skill/poteto-mode';
const modePath = entities.get(mode).path;
const section = documents.get(mode).querySelector('#principles');
let family;
for (let sibling = section?.nextElementSibling; sibling && sibling.tagName !== 'H2'; sibling = sibling.nextElementSibling) {
  if (sibling.matches('p') && sibling.firstElementChild?.textContent === sibling.textContent) {
    const title = sibling.textContent.trim();
    family = 'family/' + title.toLowerCase();
    entities.set(family, {id:family, type:'family', title, path:modePath});
    connect(mode, family, 'Principles section · ' + title, 'Defines family', 4);
  } else if (family && sibling.matches('ul')) {
    for (const rule of sibling.children) {
      const name = rule.querySelector('strong')?.textContent || '';
      const principle = aliases.get(normalize(name));
      if (principle?.startsWith('principle/')) {
        connect(family, principle, excerpt(rule, name), 'Groups', 4);
      }
    }
  }
}

// Roles with explicit semantics in the instructions get a more useful verb.
for (const [from, to, kind] of [
  ['skill/no-comments','agent/comment-sicko','Delegates to'],
  ['skill/teach','skill/how','Calls'], ['skill/teach','skill/why','Calls'],
  ['playbook/feature','skill/interrogate','Calls when design is contested'],
  ['playbook/autopilot-stack','playbook/autopilot-full','Adapts'],
]) {
  const edge = connections.get(from + '|' + to);
  if (edge) edge.kind = kind;
}
