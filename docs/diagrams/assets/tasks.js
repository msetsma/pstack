const search = document.querySelector('#find');
const matches = document.querySelector('#matches');
const tasks = document.querySelector('#tasks');
const normalize = text => text.toLowerCase().replaceAll('-', ' ');

const allTasks = stages.flatMap(stage => stage.tasks.map(task => ({
  ...task,
  text: normalize([stage.title, task.want, task.type, task.also, ...task.runs.map(run => run[0])].join(' ')),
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
  const words = normalize(search.value).split(/\s+/).filter(Boolean);
  matches.replaceChildren();
  tasks.hidden = words.length > 0;
  if (!words.length) return;
  const hit = text => words.every(word => text.includes(word));
  matches.append(...allTasks.filter(task => hit(task.text)).map(taskCard));
  if (!matches.children.length) {
    const none = document.createElement('p');
    none.innerHTML = 'Nothing matched. Ask <code>/poteto-help</code> with your question in plain words.';
    matches.append(none);
  }
});
