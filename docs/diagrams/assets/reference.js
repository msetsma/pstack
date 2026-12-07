const article = document.querySelector('#reference');
const repo = new URL('../../../', document.currentScript.src);
const key = new URLSearchParams(location.search).get('doc') || 'upstream/pstack/README.md';
const source = new URL(key, repo);
const directory = key.replace(/\/?$/, '/');

function readerUrl(path, fragment = '') {
  return 'reference.html?doc=' + encodeURIComponent(path) + fragment;
}

if (Object.hasOwn(referencePages, key)) {
  article.innerHTML = referencePages[key];
  for (const element of article.querySelectorAll('a[href], img[src]')) {
    const attr = element.matches('a') ? 'href' : 'src';
    const target = new URL(element.getAttribute(attr), source);
    if (target.href.startsWith(repo.href)) {
      const path = decodeURIComponent(target.href.slice(repo.href.length).split(/[?#]/)[0]);
      const folder = path.replace(/\/?$/, '/');
      if (Object.hasOwn(referencePages, path) || Object.keys(referencePages).some(k => k.startsWith(folder))) {
        element.setAttribute(attr, readerUrl(path, target.hash));
        continue;
      }
    }
    element.setAttribute(attr, target.href);
  }
  const heading = article.querySelector('h1,h2,h3');
  if (heading) document.title = heading.textContent + ' · pstack atlas';
  const map = document.createElement('a');
  map.href = 'relationships.html#' + atlasEntity(key);
  map.textContent = 'Explore relationships';
  document.querySelector('header').append(' · ', map);
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
} else {
  const heading = document.createElement('h1');
  const files = Object.keys(referencePages).filter(path => path.startsWith(directory));
  heading.textContent = files.length ? directory.split('/').at(-2) : 'Document unavailable';
  article.append(heading);
  for (const file of files) {
    const link = document.createElement('a');
    link.href = readerUrl(file);
    link.textContent = file.slice(directory.length);
    const line = document.createElement('p');
    line.append(link);
    article.append(line);
  }
}
