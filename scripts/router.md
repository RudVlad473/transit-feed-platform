# Router: scripts/

**Split by:** which thing, when it changes, makes me edit this file?

| Goes in | What |
| --- | --- |
| `checks/` | the repository's own rules, run by the gate |
| `cluster/` | what runs on the k3d clusters and how it gets there ([router](cluster/router.md)) |
| `server/` | the rented machine itself, run over SSH, in bash because a fresh server has no fish |
| `feed/` | the HSL feed: scenarios, publishing, sampling, measuring |
| `generate/` | code generated from `schemas/` |
| `dev/` | tools a session runs around one command; no gate step or deploy runs them |

**Not here:** code a service runs goes in `services/` or `shared/`; a manifest goes in `deploy/`.

**Adding:** a new subfolder needs a new thing. No `lib`, `utils`, `common` or `helpers`. What a person runs gets a
task in `mise.toml`.
