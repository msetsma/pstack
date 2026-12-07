const search = document.querySelector('#find');
const matches = document.querySelector('#matches');
const tasks = document.querySelector('#tasks');
const wordsOf = text => text.toLowerCase().split(/[^a-z0-9+.]+/).filter(Boolean);
const stopWords = new Set(['a', 'an', 'the', 'my', 'i', 'me', 'to', 'of', 'in', 'on', 'for', 'and', 'is', 'it', 'too']);

const allTasks = stages.flatMap(stage => stage.tasks.map(task => ({
  ...task,
  words: wordsOf([stage.title, task.want, task.type, task.also, ...task.runs.map(run => run[0])].join(' ')),
})));

function taskCard(task) {
  const card = document.createElement('div');
  card.className = 'task';
  const want = document.createElement('strong');
  want.textContent = task.want;
  const type = document.createElement('code');
  type.textContent = task.type;
  const runs = document.createElement('span');
  runs.append('Runs ');
  task.runs.forEach(([label, url], i) => {
    if (i) runs.append(', ');
    const link = document.createElement('a');
    link.href = url;
    link.textContent = label;
    runs.append(link);
  });
  card.append(want, type, runs);
  return card;
}

for (const stage of stages) {
  const details = document.createElement('details');
  details.open = Boolean(stage.open);
  const summary = document.createElement('summary');
  summary.textContent = `${stage.title} (${stage.tasks.length})`;
  const guide = document.createElement('a');
  guide.href = stage.guide;
  guide.className = 'guide-link';
  guide.textContent = 'Read the guide chapter';
  details.append(summary, ...stage.tasks.map(taskCard), guide);
  tasks.append(details);
}

search.addEventListener('input', () => {
  const words = wordsOf(search.value).filter(word => !stopWords.has(word));
  matches.replaceChildren();
  tasks.hidden = words.length > 0;
  if (!words.length) return;
  // Short words such as "pr" match whole words only, so they don't hit "prompt".
  const hit = task => words.every(word => task.words.some(w => word.length < 3 ? w === word : w.startsWith(word)));
  matches.append(...allTasks.filter(hit).map(taskCard));
  if (!matches.children.length) {
    const none = document.createElement('p');
    none.innerHTML = 'Nothing matched. Ask <code>/poteto-help</code> with your question in plain words.';
    matches.append(none);
  }
});
