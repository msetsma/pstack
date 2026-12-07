# Explore the pstack atlas

Open [the atlas](index.html) in a local browser. Start with [Entry points](pages/entry-points.html) for the commands you type, or [Find a task](pages/tasks.html) to search by what you want to do. [Browse](pages/browse.html) holds the playbook tree. Select a playbook there to follow its steps, or open [the network](pages/network.html) and select a node to see its relationships.

## Query the graph

The SQLite snapshot uses Git LFS. With Git LFS installed, run `git lfs pull` from the repository root to download it. The HTML atlas works offline without the database.

Run the [example queries](data/graph-queries.sql) from the repository root with the SQLite shell.

```sh
sqlite3 docs/diagrams/data/pstack.sqlite ".read docs/diagrams/data/graph-queries.sql"
```

To rebuild after a source update, run `./scripts/build-atlas-reference.ps1` in PowerShell 7, then `node scripts/build-atlas-graph.mjs`. The graph builder needs Node 22.13 or newer and Chromium. Set `CHROME_PATH` to the browser executable if the builder cannot find it.
