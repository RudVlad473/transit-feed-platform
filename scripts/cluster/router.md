# Router: scripts/cluster/

**Split by:** which part of operating a cluster does the file serve?

| Goes in | What |
| --- | --- |
| loose files | the entry points `cluster.fish` (nonprod) and `prod.fish`, and `command_line.fish`, which they share |
| `deploy/` | getting code into a cluster: image builds, stages, waits, schema registration, prod's release publish |
| `lifecycle/` | one sourced file per subcommand, and one per concern a subcommand uses: the tunnel, the shared state, cluster creation, the front proxy, the history keys |
| `inspect/` | readings of a running cluster, and the SQL a reading starts from |

**Not here:** a manifest goes in `deploy/`; the server's own setup goes in `scripts/server/`.

**Adding:** a new operation is a subcommand of an entry point, never a script per verb. A sourced file is named for
what it holds, has no shebang and no task.
