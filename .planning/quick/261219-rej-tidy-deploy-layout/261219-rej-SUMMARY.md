---
phase: quick-261219-rej
plan: 01
subsystem: infra
tags: [kustomize, deploy-layout, gate, k3d, front-proxy]
status: complete
requires: []
provides:
  - "deploy/ split into base/, components/, stacks/, overlays/ (nonprod and prod only) and server/"
affects: ["05.3-09 (prod memory cap file moved to deploy/server/k3d/)"]
key-files:
  created:
    - deploy/stacks/platform/kustomization.yaml
    - deploy/stacks/services/kustomization.yaml
    - deploy/stacks/front/kustomization.yaml
    - deploy/server/k3d/cluster.yaml
    - deploy/server/k3d/cluster-prod.yaml
    - deploy/server/front-proxy/networks.yaml
    - deploy/server/front-proxy/routes.yaml
  modified:
    - scripts/checks/gate.fish
    - deploy/router.md
    - docs/engineering-practices/CONSTITUTION.md
key-decisions:
  - "Gate render file names and step names are unchanged, so .trivyignore.yaml's paths still match"
requirements-completed: []
actuals:
  tokens: 18500 # chars/4 over the realized diff (73,937 chars), not over the whole changed files
  tasks: 2
  commits: 2
plan_head_before: e36b2d326718fa84939f36de976ae868e9863208
plan_head_after: c36c7bb61c171a964be718c3d41906a60d07e867
duration: 8min
completed: 2026-12-19
---

# Quick task 261219-rej: tidy the deploy layout

The shared lists are now `deploy/stacks/{platform,services,front}/`, the k3d and front proxy files are
`deploy/server/{k3d,front-proxy}/`, and `deploy/overlays/` holds `nonprod/` and `prod/` only. Every render is unchanged.
Nothing was pushed.

## Commits

- `c0a311f` refactor(deploy): move the shared stacks to deploy/stacks and the server files to deploy/server
- `c36c7bb` docs(deploy): name the deploy/stacks and deploy/server layout in the router and the docs

## Before and after (e36b2d3 against the moved tree)

- `diff -r` of the two output folders printed nothing.
- 31 kustomization renders, 6 prod release stages rendered the way `publish.fish` does it (zero digests),
  `skaffold build -q --dry-run` tags and the `skaffold render` output are byte-identical.
- `publish.fish` itself did not run (it runs in CI only); its render loop was emulated.
- `publish.fish` and `skaffold.yaml` have no diff. 10 files show as renames, 9 of them at 100 percent.
- `build/scan/` holds the same 11 render names after the gate run.
- Old-path sweep outside `.planning/` and in the live planning files: no hit. 54 `deploy/` literals checked, none missing.

## Push note

`main` is 18 commits ahead of the local `origin/main` ref (not fetched). Skaffold tags at HEAD differ from that ref's for
`hfp-feed-ingest`, `refinement-processor`, `console-server` and `console-client`; `mosquitto` is the same. The next push
releases to prod with new builds of those four. The plan's measurement puts the cause in quick task 261219-p0z's
Dockerfile changes; this task changes no tag.

## Gate, deploy, page-load

- `gate.fish --fast`: passed in the pre-commit hook of both commits.
- `mise run nonprod:deploy`: exit 0 on 2026-12-19, before the guarded windows.
- `mise run browser:page-load`: 11 of 11 passed, 19:04 to 19:05 UTC, with `live-feed` off.
- The flag was not changed. Both `live-feed` server timers are still listed for 2026-12-21.

## Departure from the Kustomize preset

`architecture-presets/base-and-overlays/kustomize.md` (not edited) says a stack is never rendered or applied on its own.
`deploy/stacks/services` is rendered on its own by the gate (`workload-services`, the test-mode and exposure checks,
`trivy config` as `services.yaml`). It is not applied on its own. The gate did the same before the move.

Otherwise the layout matches the preset's shape and dependency table, and its upward-reference search prints nothing.
The preset's Evidence section still says the project had not moved its files; that is now out of date.

## Reviews

Both were done by the executor, who also wrote the diff: no subagent tool was available, and the project's preferences
ask for a reviewer that did not write the code.

- `rushmore review` over e36b2d3..HEAD, project and preset preferences: no BLOCKER, ERROR or WARNING. Test rules were
  not judged (no test logic changed). Fish, YAML and bash names were read by hand.
- `review-comments` at diff scope: 6 parsed comment units, all `keep`. The `.fish` files have no parser; their changed
  comment lines were read by hand and change paths, plus one sentence that now names `deploy/stacks/`.
- `review-tests` does not apply: `playwright.config.ts` changes one comment.

## Deviations from the plan

- Task 1's `gate.fish --fast` ran once, in the commit's pre-commit hook, not also before it.
- One Constitution bullet beyond the plan's five changed: the maintenance trigger "An overlay ... changes" now also
  names a stack, so it covers the same folders as before.

## Left as it was

- The Constitution's "`deploy/base/` and `deploy/components/` are both environments'" does not name `deploy/stacks/`.
- `deploy/stacks/services/kustomization.yaml` still calls itself "a real overlay" (the gate's list name).

## Not verified

`prod:bootstrap` and `front_proxy.fish`'s route install were checked statically only (syntax, and the two file globals
name existing files). Nothing ran against prod.

## Self-Check: PASSED

The seven moved files listed above are tracked, and `c0a311f` and `c36c7bb` are ancestors of HEAD.
