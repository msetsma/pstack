const search = document.querySelector('#find');
const matches = document.querySelector('#matches');
const entries = Array.from(document.querySelectorAll('.atlas-section a')).map(link => ({
  name: link.textContent.trim(),
  url: link.getAttribute('href'),
  section: link.closest('section').querySelector('h2').textContent,
}));

search.addEventListener('input', () => {
  const query = search.value.trim().toLowerCase().replaceAll('-', ' ');
  matches.replaceChildren();
  if (!query) return;
  for (const entry of entries) {
    const terms = entry.name + ' ' + entry.section + (entry.section === 'Skills' ? ' stacks' : '');
    if (!terms.toLowerCase().replaceAll('-', ' ').includes(query)) continue;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = entry.url;
    link.textContent = entry.name;
    item.append(link, ' · ' + entry.section);
    matches.append(item);
  }
  if (!matches.children.length) {
    const item = document.createElement('li');
    item.textContent = 'No matching entries.';
    matches.append(item);
  }
});
