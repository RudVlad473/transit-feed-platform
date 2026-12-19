---
phase: quick-261219-rej
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  # Task 1: the moves (old and new path of each) and every machine reader
  - deploy/overlays/platform/kustomization.yaml
  - deploy/overlays/services/kustomization.yaml
  - deploy/overlays/front/kustomization.yaml
  - deploy/overlays/front/middleware.yaml
  - deploy/overlays/front/namespace.yaml
  - deploy/overlays/front/service.yaml
  - deploy/stacks/platform/kustomization.yaml
  - deploy/stacks/services/kustomization.yaml
  - deploy/stacks/front/kustomization.yaml
  - deploy/stacks/front/middleware.yaml
  - deploy/stacks/front/namespace.yaml
  - deploy/stacks/front/service.yaml
  - deploy/k3d/cluster.yaml
  - deploy/k3d/cluster-prod.yaml
  - deploy/front-proxy/networks.yaml
  - deploy/front-proxy/routes.yaml
  - deploy/server/k3d/cluster.yaml
  - deploy/server/k3d/cluster-prod.yaml
  - deploy/server/front-proxy/networks.yaml
  - deploy/server/front-proxy/routes.yaml
  - deploy/overlays/nonprod/2-platform/kustomization.yaml
  - deploy/overlays/nonprod/3-services/kustomization.yaml
  - deploy/overlays/nonprod/4-front/kustomization.yaml
  - deploy/overlays/prod/2-platform/kustomization.yaml
  - deploy/overlays/prod/4-services/kustomization.yaml
  - deploy/overlays/prod/5-front/kustomization.yaml
  - deploy/base/traefik/deployment.yaml
  - deploy/base/traefik/service.yaml
  - scripts/checks/gate.fish
  - scripts/cluster/lifecycle/deploy.fish
  - scripts/cluster/lifecycle/front_proxy.fish
  - scripts/cluster/lifecycle/k3d_cluster.fish
  - scripts/cluster/lifecycle/prod_bootstrap.fish
  - scripts/cluster/lifecycle/tunnel.fish
  - scripts/server/harden.sh
  - shared/configs/supply-chain/.trivyignore.yaml
  - tests/browser/playwright.config.ts
  # Task 2: the router, the docs and the planning files still to be executed
  - deploy/router.md
  - docs/engineering-practices/CONSTITUTION.md
  - docs/engineering-practices/GATE.md
  - docs/engineering-practices/NONPROD.md
  - docs/engineering-practices/PROD.md
  - docs/engineering-practices/SECURITY.md
  - docs/adr/tech/0012-local-cluster-k3d.md
  - docs/adr/tech/0016-abuse-protection-bucket4j.md
  - docs/adr/tech/0020-public-front-traefik.md
  - docs/adr/tech/0021-front-proxy-traefik-passthrough.md
  - .planning/phases/05.3-prod-environment/05.3-09-PLAN.md
  - .planning/phases/05.3-prod-environment/.continue-here.md
  - .planning/todos/pending/2026-12-18-give-the-cluster-nodes-time-to-finish-their-drain-at-shutdown.md
  - .planning/todos/pending/2026-12-18-regroup-folders-after-phase-05-3.md
autonomous: true
# A quick task has no requirement IDs; these label the constraints of the user's brief (2026-12-19), listed in <context>.
requirements: [REJ-01, REJ-02, REJ-03, REJ-04, REJ-05, REJ-06, REJ-07]

estimate:
  tokens: 150000
  raw_tokens: 150000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "deploy/ tracks exactly base/, components/, stacks/ (platform/, services/, front/), overlays/ (nonprod/ and prod/ only), server/ (front-proxy/, k3d/) and router.md (REJ-01)"
    - "Every one of the 31 folders under deploy/ that holds a kustomization.yaml renders byte-identical before and after the move, the six prod stages render the same release the way publish.fish renders it, and Skaffold's image tags and its nonprod services render are unchanged: a push of this task's commits changes nothing in prod's release (REJ-03)"
    - "fish scripts/checks/gate.fish --fast passes, and build/scan/ holds the same 11 render file names as before, so every accepted finding in .trivyignore.yaml still names its render (REJ-04, REJ-06)"
    - "No old path is named by any tracked file outside .planning/, nor by 05.3-09-PLAN.md, .continue-here.md or a pending todo: 55 + 12 lines at e36b2d3, 0 after; every deploy/ path literal left in the tree exists on disk (REJ-04, REJ-05)"
    - "deploy/router.md routes a new file to each of the five top-level folders, and the Constitution, the ADRs and the engineering docs name the new paths (REJ-02, REJ-04)"
    - "No stage, component, gate step or render file is renamed; publish.fish and skaffold.yaml need no edit, which the release and Skaffold comparisons prove (REJ-06)"
    - "Commits are local only; nothing is pushed, and prod is not touched: prod:bootstrap is not run (REJ-07)"
  artifacts:
    - path: deploy/router.md
      provides: "where a new file under deploy/ goes, one row per folder of the new layout"
      contains: "stacks/"
    - path: deploy/stacks/services/kustomization.yaml
      provides: "the services stage without test mode, which both environments' services stages build on and the gate checks"
      contains: "../../base/hfp-feed-ingest"
    - path: deploy/stacks/platform/kustomization.yaml
      provides: "the list of bases both environments' platform stages build on"
      contains: "../../base/kafka"
    - path: deploy/stacks/front/kustomization.yaml
      provides: "Traefik and its limits in hsl-front, which both front stages build on"
      contains: "../../base/traefik"
    - path: deploy/server/k3d/cluster-prod.yaml
      provides: "prod's k3d cluster file, whose serversMemory plan 05.3-09 sets"
      contains: "serversMemory"
    - path: deploy/server/front-proxy/networks.yaml
      provides: "the front proxy's Docker networks, read by the gate and prod:bootstrap"
      contains: "proxyAddress"
  key_links:
    - from: deploy/overlays/prod/2-platform/kustomization.yaml
      to: deploy/stacks/platform/kustomization.yaml
      via: "resources entry, three folders up (nonprod/2-platform the same)"
      pattern: "- ../../../stacks/platform"
    - from: deploy/overlays/prod/4-services/kustomization.yaml
      to: deploy/stacks/services/kustomization.yaml
      via: "resources entry (nonprod/3-services the same)"
      pattern: "- ../../../stacks/services"
    - from: deploy/overlays/prod/5-front/kustomization.yaml
      to: deploy/stacks/front/kustomization.yaml
      via: "resources entry (nonprod/4-front the same)"
      pattern: "- ../../../stacks/front"
    - from: scripts/checks/gate.fish
      to: deploy/server/front-proxy/networks.yaml
      via: "check_front_proxy_trust reads the proxyAddress values"
      pattern: "deploy/server/front-proxy/networks.yaml"
    - from: scripts/checks/gate.fish
      to: shared/configs/supply-chain/.trivyignore.yaml
      via: "build_render_path strips deploy/overlays/ or deploy/stacks/, so the stack still renders to services.yaml, the name the ignore file uses"
      pattern: "\\^deploy/\\(overlays\\|stacks\\)/"
    - from: scripts/cluster/lifecycle/deploy.fish
      to: deploy/server/k3d/cluster.yaml
      via: "stage 3 config, copied to /root/hsl/ on the server by basename"
      pattern: "set -l config deploy/server/k3d/cluster.yaml"
    - from: scripts/cluster/lifecycle/prod_bootstrap.fish
      to: deploy/server/k3d/cluster-prod.yaml
      via: "the bootstrap's config"
      pattern: "set -l config deploy/server/k3d/cluster-prod.yaml"
    - from: scripts/cluster/lifecycle/front_proxy.fish
      to: deploy/server/front-proxy/routes.yaml
      via: "global front_routes_file, installed on the server as /etc/hsl-front-proxy/routes.yaml by basename"
      pattern: "set -g front_routes_file deploy/server/front-proxy/routes.yaml"
---

<objective>
Tidy `deploy/` into the layout the user approved, so that each top-level folder answers one question and `overlays/` holds environments only, and repoint every reader of every moved path in the same change.

Purpose: `deploy/overlays/` mixes the two environments with three shared lists that are not environments, and the k3d and front proxy files, which never reach Kubernetes, sit beside the Kustomize folders (the pending todo "Regroup folders after phase 05.3" names the first). The user approved the target layout on 2026-12-19 (REJ-01).

Output: `deploy/stacks/{platform,services,front}/`, `deploy/server/{front-proxy,k3d}/`, `deploy/overlays/{nonprod,prod}/` only; the gate, the cluster scripts, the router, the Constitution, the docs and the phase 05.3 files still to be executed repointed; a recorded proof that every render, the prod release and the image tags are unchanged; local commits only.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@deploy/router.md
@scripts/checks/gate.fish
@scripts/cluster/deploy/publish.fish
@skaffold.yaml
@.planning/phases/05.3-prod-environment/.continue-here.md

## The brief's constraints (the requirement labels of this plan)

| Label | Constraint (user, 2026-12-19) | Task |
|---|---|---|
| REJ-01 | Target layout: `deploy/base/<component>/` and `deploy/components/` unchanged; `deploy/stacks/` holds `platform/`, `services/`, `front/` (the shared lists, today in `overlays/`); `deploy/overlays/` holds `nonprod/` and `prod/` only; `deploy/server/` holds `front-proxy/` and `k3d/` (outside Kubernetes) | 1 |
| REJ-02 | `deploy/router.md` matches the layout | 2 |
| REJ-03 | The rendered manifests of every overlay are identical before and after: the proof that a push changes nothing in prod's release | 1 |
| REJ-04 | `publish.fish`, the gate, skaffold, the cluster scripts, the docs and the phase 05.3 files still to be executed (`05.3-09-PLAN.md`, `.continue-here.md`) get the new paths | 1, 2 |
| REJ-05 | No old path is left (a migration ends when its old home is gone); historical planning records stay as they are | 1, 2 |
| REJ-06 | Nothing beyond paths: no renaming of stages or components | 1, 2 |
| REJ-07 | Local commits only, never push | 1, 2 |

The server-side timers under `/root/05.3-flag` on netcup-hsl are independent of the repository (user): nothing here touches them.

## Claude's discretion (recorded choices)

- The gate's render file names do not change. `build_render_path` strips either `deploy/overlays/` or `deploy/stacks/`, so the stack renders to `services.yaml` as before. No stack name can collide with a render of an environment stage (those start `nonprod-` or `prod-`). The 11 names in `build/scan/`, and every `paths` entry of `.trivyignore.yaml`, stay as they are, which keeps the before and after scan input comparable file by file.
- Gate step names stay (`workload-services` keeps its name), per REJ-06.
- ADRs get the new paths as a pointer change, not a change of decision, as quick task 261219-p0z did for ADRs 0018, 0019 and 0022. The dated decision lines of `.planning/STATE.md`, every SUMMARY, RESEARCH, PATTERNS, CONTEXT, REVIEW and VERIFICATION file, and every executed PLAN are historical records and stay (REJ-05). The live planning files are the three the brief names or implies: `05.3-09-PLAN.md` (not executed), `.continue-here.md` and the two pending todos that name a moved path.
- Where a sentence used "overlay" to mean a folder that is now a stack (the hardened-workload rule in the router and the Constitution), it becomes "overlay and stack", so the rule covers the same folders as before. No other wording changes.

## Measured by the planner (2026-12-19, at e36b2d3; probes ran under `build/` and `/tmp`, since removed)

- 31 folders under `deploy/` hold a `kustomization.yaml`, and `kustomize build` exits 0 on each, the two component folders included (0 and 21 lines). kustomize 5.8.3 drops YAML comments from its output, so a comment edit in a base file cannot change a render.
- The moved stacks sit at the same depth as before (`deploy/overlays/X` and `deploy/stacks/X`), so their `../../base/...` and `../../components/...` entries stay valid. Only the six stage kustomizations that name a stack change: `nonprod/2-platform`, `nonprod/3-services`, `nonprod/4-front`, `prod/2-platform`, `prod/4-services`, `prod/5-front`. The k3d and front proxy files hold no relative path.
- `publish.fish` names only `deploy/overlays/prod/` and copies all of `deploy/` into its scratch folder before rendering, so the relative entries resolve inside the copy. Emulating its render loop at HEAD (copy, `kustomize edit set image` with the four first-party names `console-client`, `console-server`, `hfp-feed-ingest`, `refinement-processor` set to a fixed digest, then `kustomize build` per stage) rendered all six stages.
- `skaffold.yaml` names only `deploy/overlays/nonprod/3-services`. `skaffold build -q --dry-run` and `skaffold render --offline=true --digest-source=tag` both exit 0 offline, and two render runs were byte-identical. `.dockerignore` excludes `**/deploy`, `**/docs` and `**/tests`, and no Dockerfile COPYs a file this plan edits, so the image tags are expected to stay; the comparison proves it.
- The server copies of the moved files are named by basename only: `ensure_k3d_cluster` writes `/root/hsl/<basename>`, `install_front_proxy_routes` writes `/etc/hsl-front-proxy/<basename>`. The front proxy's spec label hashes its run arguments, which hold no repository path, so the move cannot recreate the proxy.
- Sourcing `scripts/cluster/lifecycle/front_proxy.fish` alone only sets two globals and defines functions; `fish -n` passes on every lifecycle script and gate.fish, and `bash -n` on `scripts/server/harden.sh`.
- Not caused by this task, measured for the SUMMARY: `main` is 16 commits ahead of `origin/main`, and Skaffold's input-digest tags at `origin/main` differ from HEAD's for four of five images (`hfp-feed-ingest`, `refinement-processor`, `console-server`, `console-client`; `mosquitto` is the same), because quick task 261219-p0z changed their Dockerfiles. So the next push builds and releases those four images whatever this task does. This task's proof covers its own commits only.

## Sweep patterns

Run with `git grep -I --untracked -n -E '<pattern>' -- <pathspec>`. `git grep` exits 1 for "no match"; 128 is an error and must fail the check.

- OLD: `deploy/(k3d|front-proxy)|overlays/(platform|services|front)\b|(^|[^./])\.\./\.\./(platform|services|front)\b`. The last part catches the six stage entries without catching `../../../services/` in `shared/configs/`.
- At e36b2d3: 27 lines outside `.planning/`, `docs/` and `deploy/router.md` (Task 1's scope); 28 lines in `docs/` and `deploy/router.md` (Task 2's); 12 lines in `05.3-09-PLAN.md` (10), the drain todo (1) and the regroup todo (1). `.continue-here.md` has none.
- EXISTS: every literal `git grep -I -h -o -E 'deploy/(base|components|stacks|overlays|server|k3d|front-proxy)(/[A-Za-z0-9_.-]+)*/?'` finds, trailing dots stripped and sorted unique, must exist on disk from the repository root. 52 literals outside `.planning/` at e36b2d3, none missing. A glob such as `deploy/overlays/prod/*` is cut at the star by the character class, so it checks its folder.

A hit is fixed by writing the full new path from the repository root (or the new relative path in a markdown link), so the reader finds the file and the sweep stays mechanical.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Move the stacks and the server files, repoint every machine reader, and prove every render, the release and the image tags unchanged (REJ-01, REJ-03, REJ-04, REJ-05, REJ-06, REJ-07)</name>
  <precondition>`git status --porcelain` lists nothing but the untracked `.planning/quick/261219-rej-tidy-deploy-layout/` folder, and HEAD is e36b2d3 or a descendant of it.</precondition>
  <files>deploy/overlays/{platform,services,front}/** (moved to deploy/stacks/), deploy/k3d/** and deploy/front-proxy/** (moved to deploy/server/), deploy/overlays/nonprod/{2-platform,3-services,4-front}/kustomization.yaml, deploy/overlays/prod/{2-platform,4-services,5-front}/kustomization.yaml, deploy/base/traefik/deployment.yaml, deploy/base/traefik/service.yaml, deploy/server/k3d/cluster.yaml, scripts/checks/gate.fish, scripts/cluster/lifecycle/{deploy,front_proxy,k3d_cluster,prod_bootstrap,tunnel}.fish, scripts/server/harden.sh, shared/configs/supply-chain/.trivyignore.yaml, tests/browser/playwright.config.ts</files>
  <action>
One path through every layer that reads `deploy/` by machine (the folders, Kustomize, the gate, the release render, Skaffold, the cluster scripts), proven end to end before anything is committed. It is the real move, kept for good; Task 2 only rewrites prose.

1. Baselines first, into `build/rej/` (ignored by git; Task 2 removes it). Save `git rev-parse HEAD` to `build/rej/base.txt`; every later diff and review is measured from it. Write a scratch fish script `build/rej/render-all.fish`, taking one output folder as its argument and run from the repository root, that does four things and exits 1 on the first failure:
   - Renders every folder under `deploy/` that holds a file named exactly `kustomization.yaml` (Flux's `kustomization-*.yaml` files are not Kustomize files) into `<out>/renders/<key>.yaml`. The key is the folder's path below `deploy/` with `/` written as `-`, after rewriting the three stack folders to their new home (`overlays/platform` to `stacks/platform`, and the same for `services` and `front`), so the before run names each render the way the after run will. Check `kustomize build`'s own status for each folder, never through a pipe.
   - Renders prod's release the way `publish.fish` does: copy all of `deploy/` into a fresh `mktemp -d -p build/rej` folder; take the image names from `yq -N -r '.images[].name'` over `deploy/overlays/prod/*/kustomization.yaml`, sorted unique (four at e36b2d3); set each to `ghcr.io/rudvlad473/transit-feed-platform/<name>@sha256:` followed by 64 zeros; for each folder of `deploy/overlays/prod/*/` in the copy, run `kustomize edit set image` with all of those settings inside it, then `kustomize build` it into `<out>/release/<stage>/manifests.yaml`, failing on a non-zero status or an empty file. Move the copy to trash at the end, so `<out>` holds only renders.
   - Writes `skaffold build -q --dry-run` to `<out>/skaffold-tags.json` and `skaffold render --offline=true --digest-source=tag` to `<out>/skaffold-render.yaml`, each checked by its own status.
   - Prints the counts of renders and of release stages.
   Run it as `fish build/rej/render-all.fish build/rej/before`. It must report 31 renders and 6 release stages.

2. Move with `git mv` (REJ-01). Create `deploy/stacks` and `deploy/server`, then move `deploy/overlays/platform`, `deploy/overlays/services` and `deploy/overlays/front` into `deploy/stacks/` under the same names, and `deploy/k3d` and `deploy/front-proxy` into `deploy/server/` under the same names. Afterwards `ls deploy` shows `base components overlays router.md server stacks` and `ls deploy/overlays` shows `nonprod prod`. If an old folder is left holding an untracked file, list it in the SUMMARY and move it with its folder; never delete it unseen.

3. Repoint Kustomize. In the six stage kustomizations, the one resources entry that names a stack goes three folders up into `stacks/`: `nonprod/2-platform` and `prod/2-platform` name `../../../stacks/platform`; `nonprod/3-services` and `prod/4-services` name `../../../stacks/services`; `nonprod/4-front` and `prod/5-front` name `../../../stacks/front`. The moved stacks keep their `../../base/...` and `../../components/...` entries, which are still right at the same depth. Change no other line of these files.

4. Repoint the gate (`scripts/checks/gate.fish`). In `real_overlays`, `check_exposed_services` and the `workload-services` step, the services stack becomes `deploy/stacks/services`; the step keeps its name (REJ-06). In `check_front_proxy_trust`, the networks file and its error message name `deploy/server/front-proxy/networks.yaml`. In `build_render_path`, the regex strips `^deploy/(overlays|stacks)/`, and its comment says the name is spelled from the path below either folder, because a prod and a nonprod stage share a directory name (the discretion choice above: the render names stay).

5. Repoint the cluster scripts. `deploy.fish`: its header comment and its stage 3 config name `deploy/server/k3d/cluster.yaml`. `prod_bootstrap.fish`: its config names `deploy/server/k3d/cluster-prod.yaml`. `front_proxy.fish`: the header comment, the two globals `front_networks_file` and `front_routes_file`, and the way-back message name `deploy/server/front-proxy/`. `k3d_cluster.fish` (header, the folder `deploy/server/k3d/`), `tunnel.fish` (both cluster files) and `scripts/server/harden.sh` (comment) name the new paths. `publish.fish` and `skaffold.yaml` name no moved path and get no edit: step 6's release and Skaffold comparison is their proof. Run nothing against prod: `prod:bootstrap` is not run in this task, and its path is held by the existence check below.

6. Repoint the remaining comments, each with the full new path: `deploy/base/traefik/deployment.yaml` and `service.yaml` (the networks file), `deploy/server/k3d/cluster.yaml` (its header names the networks file), `tests/browser/playwright.config.ts` (the nonprod cluster file), and `shared/configs/supply-chain/.trivyignore.yaml`: the nonprod cluster file in the `KSV-0125` statement, the `KSV-01010` statement, whose `services.yaml` is now the render of `deploy/stacks/services`, and the header, which says a path such as `nonprod-1-operators.yaml` is the render of an overlay or a stack, written to `build/scan/` under its path below `deploy/overlays/` or `deploy/stacks/`, `/` written as `-`. No `paths` entry changes.

7. Proofs after the move, each written into the SUMMARY:
   - Run `fish build/rej/render-all.fish build/rej/after`, then `diff -r build/rej/before build/rej/after`. It must print nothing: the 31 renders, the 6 release stages, the Skaffold tags and the Skaffold render are byte-identical (REJ-03). If anything differs, stop and report the diff; do not commit.
   - The OLD sweep over Task 1's scope finds nothing, and the EXISTS check finds no missing literal (see the acceptance criteria).
   - `fish -n` on gate.fish and every edited lifecycle script, `bash -n scripts/server/harden.sh`, and `fish -c` that sources `front_proxy.fish` and tests that both globals name existing files.
   - For the SUMMARY's push note: in a detached worktree of the local `origin/main` ref under `.worktrees/rej-origin` (no fetch), run `skaffold build -q --dry-run` into `build/rej/origin-tags.json`, remove the worktree, and list which image tags differ from `build/rej/after/skaffold-tags.json`. The planner found four of five at e36b2d3, none caused by this task.

8. Run the verify below. Commit only this task's paths, the old and new path of each move, with `git commit -- <paths>`. Use a conventional message such as `refactor(deploy): move the shared stacks to deploy/stacks and the server files to deploy/server`, with a body saying that `overlays/` now holds environments only and that all 31 renders, the prod release render and the Skaffold tags are byte-identical. The pre-commit hook runs `gate.fish --fast` and takes minutes: run the commit with a ceiling, never `--no-verify`, and never push (REJ-07). After the commit, `ls build/scan` must list the same 11 names as before (acceptance criteria).
  </action>
  <verify>
    <automated>diff -r build/rej/before build/rej/after && { git grep -I --untracked -n -E 'deploy/(k3d|front-proxy)|overlays/(platform|services|front)\b|(^|[^./])\.\./\.\./(platform|services|front)\b' -- . ':(exclude).planning' ':(exclude)docs' ':(exclude)deploy/router.md'; test $? -eq 1; } && fish -n scripts/checks/gate.fish && for f in scripts/cluster/lifecycle/*.fish; do fish -n "$f" || exit 1; done && bash -n scripts/server/harden.sh && fish -c 'source scripts/cluster/lifecycle/front_proxy.fish; and test -f $front_networks_file; and test -f $front_routes_file' && fish scripts/checks/gate.fish --fast</automated>
  </verify>
  <acceptance_criteria>
    - Renders, release and tags identical: `diff -r build/rej/before build/rej/after` prints nothing and exits 0; `ls build/rej/after/renders | wc -l` [HEAD=31 EXPECT==31 @e36b2d3 GUARD MUTATION: a render-all.fish that skips a folder, or a stack moved without its kustomization.yaml, gives 30, so an empty diff cannot come from rendering less]; `ls build/rej/after/release | wc -l` [HEAD=6 EXPECT==6 @e36b2d3 GUARD MUTATION: a stage the release loop misses gives 5].
    - OLD sweep, Task 1's scope: `git grep -I --untracked -n -E 'deploy/(k3d|front-proxy)|overlays/(platform|services|front)\b|(^|[^./])\.\./\.\./(platform|services|front)\b' -- . ':(exclude).planning' ':(exclude)docs' ':(exclude)deploy/router.md' > build/rej/old-task1.txt; test $? -eq 1` (exit 1 is git grep's "no match"), then `wc -l < build/rej/old-task1.txt` [HEAD=27 EXPECT==0 @e36b2d3]
    - Layout: `git ls-files deploy > build/rej/deploy-files.txt && cut -d/ -f2 build/rej/deploy-files.txt | sort -u | grep -c -x -E 'front-proxy|k3d'` [HEAD=2 EXPECT==0 @e36b2d3]; `cut -d/ -f2 build/rej/deploy-files.txt | sort -u | grep -c -x -E 'server|stacks'` [HEAD=0 EXPECT==2 @e36b2d3]; folders of `deploy/overlays/` other than the two environments, `grep '^deploy/overlays/' build/rej/deploy-files.txt | cut -d/ -f3 | sort -u | grep -c -v -x -E 'nonprod|prod'` [HEAD=3 EXPECT==0 @e36b2d3]; `git ls-files deploy/stacks deploy/server > build/rej/new-files.txt && wc -l < build/rej/new-files.txt` [HEAD=0 EXPECT==10 @e36b2d3].
    - Moves recorded as renames: `git diff -M --name-status "$(cat build/rej/base.txt)" HEAD -- deploy > build/rej/renames.txt && grep -c '^R100' build/rej/renames.txt` [HEAD=0 EXPECT==9 @e36b2d3]; the tenth move, `deploy/server/k3d/cluster.yaml`, has a one-line comment edit and shows as a rename at 90 percent or more.
    - Stage entries: `git grep -h -E '^\s+- \.\./\.\./\.\./stacks/(platform|services|front)$' -- deploy/overlays > build/rej/stage-entries.txt; wc -l < build/rej/stage-entries.txt` [HEAD=0 EXPECT==6 @e36b2d3]
    - Gate: `grep -c 'deploy/stacks/services' scripts/checks/gate.fish` [HEAD=0 EXPECT==3 @e36b2d3]; `grep -c 'deploy/server/front-proxy/networks.yaml' scripts/checks/gate.fish` [HEAD=0 EXPECT==2 @e36b2d3]. `gate.fish --fast` prints `gate: fast passed`.
    - Render names unchanged, after the commit's gate run: `test "$(ls build/scan | tr '\n' ' ')" = 'nonprod-1-operators.yaml nonprod-2-platform.yaml nonprod-3-services.yaml nonprod-4-front.yaml prod-0-flux.yaml prod-1-operators.yaml prod-2-platform.yaml prod-3-jobs.yaml prod-4-services.yaml prod-5-front.yaml services.yaml '; echo $?` [HEAD=0 EXPECT==0 @e36b2d3 GUARD MUTATION: leaving build_render_path's regex as it was renders the stack to deploy-stacks-services.yaml, and the gate trashes services.yaml, so the listing differs]
    - Every path literal exists: `{ git grep -I -h -o -E 'deploy/(base|components|stacks|overlays|server|k3d|front-proxy)(/[A-Za-z0-9_.-]+)*/?' -- . ':(exclude).planning' > build/rej/literals-raw.txt; test $? -eq 0; } && sed -E 's/[.]+$//' build/rej/literals-raw.txt | sort -u > build/rej/literals.txt && { while read -r p; do test -e "$p" || echo "$p"; done < build/rej/literals.txt > build/rej/missing.txt; } && wc -l < build/rej/missing.txt` [HEAD=0 EXPECT==0 @e36b2d3 GUARD MUTATION: a reader left on the old nonprod cluster file after the move makes it 1], with the floor `wc -l < build/rej/literals.txt` [HEAD=52 EXPECT>=40 @e36b2d3 GUARD MUTATION: an extraction regex that matches nothing gives 0 literals and an empty missing list, which this floor refuses].
    - Scripts: `grep -c '^    set -l config deploy/server/k3d/cluster.yaml$' scripts/cluster/lifecycle/deploy.fish` [HEAD=0 EXPECT==1 @e36b2d3]; `grep -c '^    set -l config deploy/server/k3d/cluster-prod.yaml$' scripts/cluster/lifecycle/prod_bootstrap.fish` [HEAD=0 EXPECT==1 @e36b2d3]; publish.fish and skaffold.yaml unchanged: `git diff --quiet "$(cat build/rej/base.txt)" HEAD -- scripts/cluster/deploy/publish.fish skaffold.yaml`.
  </acceptance_criteria>
  <done>The three stacks live in `deploy/stacks/`, the k3d and front proxy files in `deploy/server/`, and `deploy/overlays/` holds only `nonprod/` and `prod/`. Every render, the prod release render and the Skaffold tags and render are byte-identical to e36b2d3's. The gate passes with the same render names. No machine reader names an old path. Committed locally.</done>
</task>

<task type="auto">
  <name>Task 2: Rewrite the router, the Constitution, the docs and the live planning files, then close with the sweep, a nonprod deploy and the reviews (REJ-02, REJ-04, REJ-05, REJ-06, REJ-07)</name>
  <files>deploy/router.md, docs/engineering-practices/{CONSTITUTION,GATE,NONPROD,PROD,SECURITY}.md, docs/adr/tech/{0012-local-cluster-k3d,0016-abuse-protection-bucket4j,0020-public-front-traefik,0021-front-proxy-traefik-passthrough}.md, .planning/phases/05.3-prod-environment/05.3-09-PLAN.md, .planning/phases/05.3-prod-environment/.continue-here.md, .planning/todos/pending/2026-12-18-give-the-cluster-nodes-time-to-finish-their-drain-at-shutdown.md, .planning/todos/pending/2026-12-18-regroup-folders-after-phase-05-3.md</files>
  <action>
1. Rewrite `deploy/router.md` for the new layout (REJ-02), in its current form: a "Split by" line, a "Goes in / What" table, a "Not here" line and an "Adding" line.
   - "Split by" becomes one question whose answers separate the five top-level folders: what reads the file, Kustomize (for one component, a setting across workloads, a set both environments build on, or one environment) or the server outside Kubernetes. Word it in the file's style; one sentence.
   - Rows: `base/<component>/` and `components/` keep their text. The three stack rows keep their "What" text and take the paths `stacks/platform/`, `stacks/services/` and `stacks/front/`. The environment row stays `overlays/<environment>/<n>-<stage>/` and adds that `overlays/` holds environments only. `server/k3d/` holds the cluster files and `server/front-proxy/` keeps its text (routes, networks, run by `scripts/cluster/lifecycle/front_proxy.fish`); both read outside Kubernetes.
   - "Not here" is unchanged. "Adding": every overlay and stack lists `hardened-workload`, with the same two exceptions, now `stacks/platform/`, whose includers list it, and a front stage (`nonprod/4-front`, `prod/5-front`), which takes it from `stacks/front/` and adds routes only. The Traefik definitions sentence is unchanged.

2. Constitution (`docs/engineering-practices/CONSTITUTION.md`), paths only:
   - Section 1's `deploy/` bullet says it holds the Kustomize bases, components, stacks and overlays, and under `deploy/server/` what runs outside Kubernetes: the k3d cluster files in `deploy/server/k3d/` and the front proxy's routes and networks in `deploy/server/front-proxy/`.
   - The next bullet: prod's stages are `deploy/overlays/prod/`, and what both environments share is `deploy/stacks/`.
   - The limits bullet names `deploy/stacks/front/`.
   - Hardening: "Every overlay and stack lists" the component; the two exceptions name `deploy/stacks/platform/` and `deploy/stacks/front/`. The front proxy bullet names `deploy/server/front-proxy/networks.yaml`.
   Then invoke the `rushmore` skill in update mode, as CLAUDE.md asks after a deploy layout change. Brief it that the change is paths only (the five bullets above are already rewritten), that `deploy/router.md` describes the new folders, and that it may change only lines describing `deploy/`'s layout.

3. Engineering docs, each hit of the OLD sweep with the full new path:
   - GATE.md: the `no-test-mode-in-real-overlays` list reads "the stack `deploy/stacks/services` and, below `deploy/overlays/`," followed by the nine environment stages in their current order. The `front-proxy-trust` line names `deploy/server/front-proxy/networks.yaml`. The `trivy config` line says each render is written under its path below `deploy/overlays/` or `deploy/stacks/`.
   - NONPROD.md: the cluster file, the routes file and the middleware file. PROD.md: the prod cluster file and `deploy/stacks/front/`. SECURITY.md: the nonprod cluster file, the routes file and the networks file.
   - ADRs 0012, 0016, 0020 and 0021, as a pointer change and not a change of decision. ADR 0016's markdown link becomes `../../../deploy/stacks/front/middleware.yaml`, which the EXISTS check confirms resolves.

4. Planning files still to be executed (REJ-04). Every SUMMARY, RESEARCH, PATTERNS, CONTEXT, REVIEW, VERIFICATION and executed PLAN, and the dated decision lines of `.planning/STATE.md`, stay as written (REJ-05).
   - `05.3-09-PLAN.md`: each of its 10 lines naming the k3d cluster files names `deploy/server/k3d/` instead, its automated verify included. No other change.
   - `.continue-here.md`: under "Where it stands", add that plan 09 sets the cap in `deploy/server/k3d/cluster-prod.yaml`, moved there on 2026-12-19 by quick task 261219-rej. The bullet that says `main` is ahead "with documents and planning files only" is no longer true. Rewrite it from Task 1's push note: `main` is ahead of `origin/main` by the number of commits `git rev-list --count origin/main..HEAD` gives; the next push releases to prod and builds new images for the tags that differ from origin's (name them), because quick task 261219-p0z changed their inputs; this task's layout move changes no render and no image tag. Keep the rest of the file.
   - The drain todo: its `files` entry names `deploy/server/k3d/cluster-prod.yaml`.
   - The regroup todo: remove the bullet about the services list sitting beside the environments, and add one line saying the `deploy/` item was done by quick task 261219-rej on 2026-12-19 (the shared lists moved to `deploy/stacks/`). The other bullets stay.

5. Run the verify below. Commit this task's paths like Task 1, for example `docs(deploy): name the deploy/stacks and deploy/server layout in the router and the docs`. Do not push.

6. Close the plan (CLAUDE.md, "Which tests to run when": the deploy changed).
   - Run `mise run nonprod:deploy`, which runs stage 3 against `deploy/server/k3d/cluster.yaml` and the networks file for real and ends only when a vehicle position reaches the console stream. Then run `mise run browser:page-load`. Run the deploy only when the UTC clock is outside 2026-12-20 02:00 to 03:30 (the upkeep phase 05.3's plan 09 reads) and 2026-12-21 04:45 to 07:15 (Monday's flag window). Inside one of those windows, record the deploy and page-load as not verified, with the reason. When `deploy` or `run` refuses, do what its message says and rerun it. One exception: if `run` refuses because `live-feed` is on, leave the flag alone, since Monday's server timers own it, and record page-load as not verified. If the server cannot be reached, record that as not verified too. An unverified check is an acceptable outcome when the SUMMARY says so plainly.
   - Run nothing against prod. The bootstrap's paths stay held by the static checks of Task 1; say so in the SUMMARY.
   - After a fix, rerun only what failed or what the fix touched.

7. Reviews (CLAUDE.md, "Review"):
   - Invoke `rushmore` in Review mode over the diff from the commit in `build/rej/base.txt` to HEAD. Give it the preset `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md` as well as `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
   - Invoke `review-comments` at diff scope against the same commit, since the diff edits YAML, fish and markdown comments.
   - Fix every BLOCKER and ERROR finding in a follow-up commit and list WARNING findings in the SUMMARY. Apply each review-comments verdict other than keep, or list it in the SUMMARY with the reason it was not applied, for the user to accept.
   - No test file is added or changed (`playwright.config.ts` changes one comment), so `review-tests` does not apply. Say so in the SUMMARY.

8. Clean up: move `build/rej/` to trash, and confirm `git worktree list` shows no `.worktrees/rej-origin`. `git status --porcelain` lists only the `.planning/quick/261219-rej-*` folder. `git status -sb` shows `main` ahead of `origin/main` and nothing was pushed (REJ-07).
  </action>
  <verify>
    <automated>{ git grep -I --untracked -n -E 'deploy/(k3d|front-proxy)|overlays/(platform|services|front)\b|(^|[^./])\.\./\.\./(platform|services|front)\b' -- . ':(exclude).planning'; test $? -eq 1; } && { git grep -I -n -E 'deploy/(k3d|front-proxy)|overlays/(platform|services|front)\b' -- .planning/phases/05.3-prod-environment/05.3-09-PLAN.md .planning/phases/05.3-prod-environment/.continue-here.md .planning/todos/pending; test $? -eq 1; } && { git grep -I -h -o -E 'deploy/(base|components|stacks|overlays|server|k3d|front-proxy)(/[A-Za-z0-9_.-]+)*/?' -- . ':(exclude).planning' .planning/phases/05.3-prod-environment/05.3-09-PLAN.md .planning/phases/05.3-prod-environment/.continue-here.md .planning/todos/pending > build/rej/literals-final-raw.txt; test $? -eq 0; } && sed -E 's/[.]+$//' build/rej/literals-final-raw.txt | sort -u > build/rej/literals-final.txt && test "$(wc -l < build/rej/literals-final.txt)" -ge 40 && { while read -r p; do test -e "$p" || echo "$p"; done < build/rej/literals-final.txt > build/rej/missing-final.txt; test ! -s build/rej/missing-final.txt; }</automated>
  </verify>
  <acceptance_criteria>
    - Full OLD sweep outside `.planning/`: the first command of the verify, its hits counted by redirecting them to `build/rej/old-final.txt` and `wc -l < build/rej/old-final.txt` [HEAD=55 EXPECT==0 @e36b2d3].
    - Live planning files: the second command of the verify, counted the same way into `build/rej/old-planning.txt` [HEAD=12 EXPECT==0 @e36b2d3]; `grep -c 'deploy/server/k3d/' .planning/phases/05.3-prod-environment/05.3-09-PLAN.md` [HEAD=0 EXPECT==10 @e36b2d3].
    - Every path literal exists, live planning files included, with at least 40 checked: the rest of the verify, then `wc -l < build/rej/missing-final.txt` [HEAD=0 EXPECT==0 @e36b2d3 GUARD MUTATION: leaving the old prod cluster path in 05.3-09-PLAN.md's verify makes it 1].
    - Router: `grep -c -E '^\| `(stacks/(platform|services|front)|server/(k3d|front-proxy))/` \|' deploy/router.md` [HEAD=0 EXPECT==5 @e36b2d3]; `grep -c 'Every overlay and stack lists' docs/engineering-practices/CONSTITUTION.md` [HEAD=0 EXPECT==1 @e36b2d3].
    - Historical records untouched: `git diff --quiet "$(cat build/rej/base.txt)" HEAD -- .planning/STATE.md .planning/phases ':(exclude).planning/phases/05.3-prod-environment/05.3-09-PLAN.md' ':(exclude).planning/phases/05.3-prod-environment/.continue-here.md'` exits 0.
    - `.continue-here.md` no longer says "documents and planning files only", and it names `deploy/server/k3d/cluster-prod.yaml`: `grep -c 'documents and planning files only' .planning/phases/05.3-prod-environment/.continue-here.md` [HEAD=1 EXPECT==0 @e36b2d3].
    - `mise run nonprod:deploy` and `mise run browser:page-load` pass, or each is recorded as not verified with its reason (a guarded time window, the flag, the server unreachable).
    - The rushmore review has no open BLOCKER or ERROR; review-comments verdicts are applied or listed; the working tree is clean but for the plan folder; nothing is pushed.
  </acceptance_criteria>
  <done>`deploy/router.md` routes a new file to `base/`, `components/`, `stacks/`, `overlays/` or `server/`. The Constitution, the ADRs, the engineering docs and the phase 05.3 files still to be executed name the new paths, and no tracked file outside the historical planning records names an old one. Nonprod deploys from the new paths, or the SUMMARY says why that was not verified. The reviews are applied or listed. Every commit is local.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| repository → prod release | `publish.fish` (CI only) renders `deploy/overlays/prod/*` from a copy of `deploy/`, and Flux in `hsl-prod` applies the signed result; a changed render is a change to prod |
| gate policy → verdict | gate.fish's overlay lists and render file names decide which renders the test-mode, exposure, front-proxy-trust and `trivy config` checks read, and which accepted findings in `.trivyignore.yaml` apply |
| repository → server | the cluster scripts copy the k3d files and the front proxy routes to netcup-hsl by basename |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-rej-01 | Tampering | prod's release (the six prod stage renders) | high | mitigate | Task 1 renders all 31 kustomization folders and the release the way publish.fish does, before and after, and `diff -r` must be empty; Skaffold's tags and render are compared too. Nothing is committed on a difference. |
| T-rej-02 | Elevation of privilege | `real_overlays` and `check_exposed_services` in gate.fish | high | mitigate | A list entry left on an old path makes `kustomize build` fail, so the gate fails closed rather than skipping a check. The lists name `deploy/stacks/services` (grep count 3), and `gate.fish --fast` passes. |
| T-rej-03 | Tampering | render file names vs `.trivyignore.yaml` `paths` | medium | mitigate | `build_render_path` strips `deploy/(overlays\|stacks)/`, and `ls build/scan` after the gate run must equal the 11 literal names of e36b2d3. An accepted finding therefore still names exactly the render it was accepted for, and no ignore can reach another render. |
| T-rej-04 | Spoofing | `front-proxy-trust` and prod:bootstrap's network check (networks.yaml) | medium | mitigate | Both read the file at its new path; `yq -e` on a missing file fails the step. The gate passes, and the EXISTS check holds every literal path. |
| T-rej-05 | Denial of service | the front proxy container on netcup-hsl | low | accept | Its spec label hashes run arguments that hold no repository path, and the routes are installed by basename (planner read), so the move cannot recreate it. prod:bootstrap is not run here. |
| T-rej-06 | Elevation of privilege | an accidental push of main | high | mitigate | No task pushes (REJ-07); `git status -sb` at the end shows main ahead of origin. The push note in `.continue-here.md` says the next push releases four new images, measured. |
| T-rej-SC | Tampering | npm/pip/cargo installs | low | accept | This plan installs no package and changes no lockfile. |
</threat_model>

<verification>
Closing order, once (CLAUDE.md, "Which tests to run when"):
- Task 1 compares 31 renders, the 6 release stages, the Skaffold tags and the Skaffold render before and after. It then runs the static script checks and `gate.fish --fast`, and commits; the pre-commit hook runs `gate.fish --fast` again.
- Task 2 finds no OLD hit outside `.planning/` or in the live planning files, finds no missing `deploy/` literal, and commits.
- The plan closes with `mise run nonprod:deploy` and `mise run browser:page-load`, both guarded by the time windows and the flag. Then the rushmore review and review-comments run over the diff from `build/rej/base.txt`.
- Nothing runs against prod, and nothing is pushed.
</verification>

<success_criteria>
- `deploy/` holds `base/`, `components/`, `stacks/{platform,services,front}/`, `overlays/{nonprod,prod}/`, `server/{front-proxy,k3d}/` and `router.md`, and nothing else.
- Every render, prod's release render and Skaffold's tags and render are byte-identical to e36b2d3's, with the diff recorded.
- The gate passes with the same 11 render names.
- No old path is named outside the historical planning records; every `deploy/` literal exists.
- The router, the Constitution, the ADRs, the engineering docs, `05.3-09-PLAN.md`, `.continue-here.md` and the two todos name the new layout.
- No stage, component, gate step or render file is renamed.
- Nonprod deploys from the new paths and page-load passes, or each is reported as not verified with its reason.
- Commits are local; nothing is pushed.
- Reported as open in the SUMMARY: prod:bootstrap and `front_proxy.fish`'s route install were checked statically only. The next push releases new images for the tags that differ from `origin/main` (four at planning time), because of earlier commits, not this task.
</success_criteria>

<output>
Create `.planning/quick/261219-rej-tidy-deploy-layout/261219-rej-SUMMARY.md` when done. Include:
- The commits.
- The before and after comparison: render count, release stages, the `diff -r` result, and the Skaffold tags.
- The push note: which image tags at HEAD differ from `origin/main`, and why.
- The gate, deploy and page-load results, each marked not verified where it was not run, with the reason.
- The review findings: the fixed ones, and the WARNINGs and review-comments verdicts listed.
- Anything not verified, said plainly.
</output>
