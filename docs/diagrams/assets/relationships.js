const picker = document.querySelector('#center');
const panel = document.querySelector('#neighborhood');
const labels = {skill:'Skills',playbook:'Playbooks',family:'Principle families',principle:'Principles',agent:'Subagents',automation:'Automation packs',prompt:'Prompts',doc:'Guides and reference documents'};
for (const [type, label] of Object.entries(labels)) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const entry of [...entities.values()].filter(e => e.type === type).sort((a,b) => a.title.localeCompare(b.title))) {
    group.append(new Option(entry.title, entry.id));
  }
  picker.append(group);
}
picker.onchange = () => { location.hash = picker.value; };

function anchor(text, href) {
  const a = document.createElement('a');
  a.textContent = text;
  a.href = href;
  return a;
}
function render() {
  const fragment = decodeURIComponent(location.hash.slice(1));
  const focus = entities.get(fragment) || (fragment.startsWith('doc/') && entities.get(atlasEntity(fragment.slice(4)))) || entities.get('playbook/feature');
  picker.value = focus.id;
  const title = document.createElement('h2');
  title.textContent = focus.title;
  panel.replaceChildren(title, anchor('Read the source', ref(focus.path)));
  if (playbookCharts[focus.id]) panel.append(' · ', anchor('Open flowchart', playbookCharts[focus.id]));
  if ((focus.type === 'skill' && !focus.id.startsWith('skill/benny/')) || focus.type === 'agent') {
    const page = focus.type === 'skill' ? 'skills' : 'agents';
    panel.append(' · ', anchor('Open flowchart', page + '.html#' + focus.id.split('/')[1]));
  }
  const columns = document.createElement('div');
  columns.className = 'relations';
  for (const outgoing of [false,true]) {
    const side = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = outgoing ? 'References from here →' : 'References to this item →';
    side.append(heading);
    const groups = new Map();
    for (const edge of connections.values()) {
      if ((outgoing ? edge.from : edge.to) !== focus.id) continue;
      const neighbor = entities.get(outgoing ? edge.to : edge.from);
      if (!groups.has(neighbor.type)) groups.set(neighbor.type, []);
      groups.get(neighbor.type).push({neighbor,edge});
    }
    if (!groups.size) side.append('No explicit references found.');
    for (const [type,label] of Object.entries(labels)) {
      const items = groups.get(type);
      if (!items) continue;
      const group = document.createElement('details');
      group.open = type !== 'doc';
      const summary = document.createElement('summary');
      summary.textContent = label + ' (' + items.length + ')';
      group.append(summary);
      for (const {neighbor,edge} of items.sort((a,b)=>a.neighbor.title.localeCompare(b.neighbor.title))) {
        const row = document.createElement('div');
        row.className = 'connection';
        row.append(anchor(neighbor.title, '#' + neighbor.id));
        const evidence = document.createElement('details');
        const reason = document.createElement('summary');
        reason.textContent = edge.kind + ' · evidence';
        evidence.append(reason, document.createTextNode(edge.evidence), ' ', anchor('Source',ref(entities.get(edge.from).path)));
        row.append(evidence);
        group.append(row);
      }
      side.append(group);
    }
    columns.append(side);
  }
  panel.append(columns);
}
window.addEventListener('hashchange',render);
render();
