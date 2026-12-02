# User decision (2026-12-02)

Remove `config.json`. Its one value, the map style URL, moves to `project.toml` and is read at build
time; the runtime fetch, its states, the manifest file, the ConfigMap and the init container that
copies it are deleted. This replaces the React `use` approach.

The sob (item 7) plan builds on the old soa plan and must be adjusted afterwards.
