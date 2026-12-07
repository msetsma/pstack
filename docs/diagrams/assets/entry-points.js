const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

const list = document.querySelector('#commands');
for (const group of commandGroups) {
  const section = element('div');
  section.className = 'entry-group';
  section.append(element('h2', group.title));
  for (const command of group.commands.filter(c => c.skill !== 'poteto-mode')) {
    const entry = element('article');
    entry.className = 'entry';
    entry.id = 'entry-' + command.skill;
    const heading = element('h3');
    const link = element('a', '/' + command.skill);
    link.href = 'skills.html#' + command.skill;
    heading.append(link);
    entry.append(heading, element('p', command.does));
    if (command.example) entry.append(element('code', command.example));
    section.append(entry);
  }
  list.append(section);
}
