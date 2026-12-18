# Router: deploy/

**Split by:** what does Kustomize or k3d do with the file?

| Goes in | What |
| --- | --- |
| `base/<component>/` | one component's manifests, the same in every environment; vendored definitions included |
| `components/` | a setting applied across many workloads, such as `hardened-workload` |
| `overlays/<environment>/<n>-<stage>/` | what one environment changes, numbered in apply order (`nonprod/`, `prod/`) |
| `overlays/platform/` | the list of bases both environments' platform stages build on; never rendered alone |
| `overlays/services/` | the services stage without test mode, which `nonprod/3-services` builds on and the gate checks |
| `overlays/front/` | Traefik and its limits in `hsl-front`, which both environments' front stages build on; never rendered alone |
| `k3d/` | the cluster files |
| `front-proxy/` | the routes (`routes.yaml`) and Docker networks (`networks.yaml`) of the server's front proxy, a container outside both clusters, run by `scripts/cluster/lifecycle/front_proxy.fish` |

**Not here:** a script that applies these goes in `scripts/cluster/`.

**Adding:** every overlay lists `hardened-workload`, with two exceptions: `overlays/platform/`, whose includers list it,
and a front stage (`nonprod/4-front`, `prod/5-front`), which takes it from `overlays/front/` and adds routes only.
Traefik's definitions in `base/traefik-crds/` are applied by each environment's `1-operators`.
