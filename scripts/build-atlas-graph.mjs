// Node 22.13+ with node:sqlite. Set CHROME_PATH to select a Chromium browser.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const atlas = new URL('../docs/diagrams/', import.meta.url);
const browsers = [
  process.env.CHROME_PATH,
  process.env.ProgramFiles && join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)'] && join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser',
];
const browser = browsers.find(path => path && existsSync(path));
if (!browser) throw new Error('Set CHROME_PATH to a Chromium executable to rebuild the atlas graph.');

function readGraph() {
  const scratch = mkdtempSync(join(tmpdir(), 'pstack-export-'));
  try {
    const scripts = ['reference-data.js', 'atlas-entities.js', 'atlas-graph.js']
      .map(name => '<script src="' + new URL('assets/' + name, atlas).href + '"></script>').join('\n');
    const page = join(scratch, 'export.html');
    writeFileSync(page, '<!doctype html><meta charset="utf-8">' + scripts + `
<pre id="snapshot"></pre>
<script>
  const json = JSON.stringify({nodes:[...entities.values()], edges:[...connections.values()]});
  document.querySelector('#snapshot').textContent = btoa(Array.from(new TextEncoder().encode(json), b => String.fromCharCode(b)).join(''));
</script>`);
    const result = spawnSync(browser, [
      '--headless', '--disable-gpu', '--disable-background-networking', '--dump-dom',
      '--user-data-dir=' + join(scratch, 'profile'), pathToFileURL(page).href,
    ], {encoding:'utf8', windowsHide:true, timeout:60000, maxBuffer:16 * 1024 * 1024});
    if (result.error) throw result.error;
    const encoded = result.stdout?.match(/<pre id="snapshot">([A-Za-z0-9+/=]+)<\/pre>/)?.[1];
    if (result.status !== 0 || !encoded) throw new Error('Chromium could not export the atlas graph: ' + result.stderr);
    return JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  } finally {
    rmSync(scratch, {recursive:true, force:true, maxRetries:5, retryDelay:150});
  }
}

const {nodes, edges} = readGraph();
if (!nodes.length || !edges.length) throw new Error('The atlas graph is empty.');
const pin = readFileSync(new URL('../upstream/UPSTREAM', import.meta.url), 'utf8').match(/^commit: (\w+)/m)[1];
const db = new DatabaseSync(fileURLToPath(new URL('data/pstack.sqlite', atlas)));
try {
  db.exec(`
    PRAGMA foreign_keys = ON;
    BEGIN IMMEDIATE;
    DROP TABLE IF EXISTS edges;
    DROP TABLE IF EXISTS nodes;
    DROP TABLE IF EXISTS metadata;
    CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
    CREATE TABLE nodes (
      id TEXT PRIMARY KEY, type TEXT NOT NULL, title TEXT NOT NULL, source_path TEXT NOT NULL
    ) WITHOUT ROWID;
    CREATE INDEX nodes_by_type ON nodes(type, title);
    CREATE TABLE edges (
      source TEXT NOT NULL REFERENCES nodes(id),
      target TEXT NOT NULL REFERENCES nodes(id),
      type TEXT NOT NULL,
      condition TEXT,
      evidence TEXT NOT NULL,
      PRIMARY KEY(source, type, target),
      CHECK(source <> target)
    ) WITHOUT ROWID;
    CREATE INDEX edges_incoming ON edges(target, type, source);
  `);
  db.prepare('INSERT INTO metadata VALUES (?, ?)').run('upstream_commit', pin);
  const node = db.prepare('INSERT INTO nodes VALUES (?, ?, ?, ?)');
  for (const {id,type,title,path} of nodes) node.run(id,type,title,path);
  const edge = db.prepare('INSERT INTO edges VALUES (?, ?, ?, ?, ?)');
  for (const {from,to,kind,evidence} of edges) {
    const [verb, condition] = kind.split(' when ');
    edge.run(from,to,verb.toUpperCase().replaceAll(' ', '_'),condition ?? null,evidence);
  }
  db.exec('COMMIT');
  console.log(`Built pstack.sqlite with ${nodes.length} nodes and ${edges.length} edges.`);
} finally {
  db.close();
}
