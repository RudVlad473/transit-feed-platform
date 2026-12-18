# Router: deploy/

**Split by:** what does Kustomize or k3d do with the file?

| Goes in | What |
| --- | --- |
| `base/<component>/` | one component's manifests, the same in every environment; vendored definitions included |
| `components/` | a setting applied across many workloads, such as `hardened-workload` |
| `overlays/<environment>/<n>-<stage>/` | what one environment changes, numbered in apply order (`nonprod/`, `prod/`) |
| `overlays/platform/` | the list of bases both environments' platform stages build on; never rendered alone |
| `overlays/services/` | the services stage without test mode, which `nonprod/3-services` builds on and the gate checks |
| `k3d/` | the cluster files and the load balancer template |

**Not here:** a script that applies these goes in `scripts/cluster/`.

**Adding:** every overlay lists `hardened-workload`, `overlays/platform/` aside, whose includers list it. `nonprod/4-front` is Traefik and the public routes in
`hsl-front`; its definitions in `base/traefik-crds/` are applied by `nonprod/1-operators`.
