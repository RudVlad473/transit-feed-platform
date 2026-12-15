---
phase: quick-261215-opm
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - docs/rushmore/entity-router.md
  - docs/engineering-practices/CONSTITUTION.md
  - docs/adr/tech/0016-abuse-protection-bucket4j.md
  - docs/stack/DEFAULTS.md
  - deploy/base/hfp-feed-ingest/deployment.yaml
  - deploy/base/hfp-feed-ingest/service-metrics.yaml
  - deploy/base/refinement-processor/deployment.yaml
  - deploy/base/refinement-processor/service-metrics.yaml
  - deploy/base/refinement-processor/kustomization.yaml
  - deploy/base/refinement-processor/pvc.yaml
  - deploy/base/traefik/deployment.yaml
  - deploy/base/traefik/kustomization.yaml
  - deploy/base/traefik/pvc.yaml
  - deploy/base/traefik/rbac.yaml
  - deploy/base/fluent-bit/daemonset.yaml
  - deploy/base/fluent-bit/kustomization.yaml
  - deploy/base/fluent-bit/pvc.yaml
  - deploy/base/flipt/kustomization.yaml
  - deploy/base/flipt/pvc.yaml
  - deploy/base/seaweedfs/kustomization.yaml
  - deploy/base/seaweedfs/pvc.yaml
  - deploy/base/kafka/kustomization.yaml
  - deploy/base/kafka/nodepool.yaml
  - deploy/base/kafka/topics.yaml
  - deploy/base/prometheus/statefulset.yaml
  - deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml
  - deploy/components/hardened-workload/baseline/kustomization.yaml
  - deploy/components/hardened-workload/baseline/baseline.yaml
  - deploy/overlays/nonprod/4-front/kustomization.yaml
  - deploy/overlays/nonprod/4-front/middlewares.yaml
  - deploy/overlays/nonprod/4-front/routes.yaml
  - deploy/overlays/nonprod/4-front/console-server-service.yaml
  - deploy/base/flipt/persistentvolumeclaim.yaml
  - deploy/base/fluent-bit/persistentvolumeclaim.yaml
  - deploy/base/refinement-processor/persistentvolumeclaim.yaml
  - deploy/base/seaweedfs/persistentvolumeclaim.yaml
  - deploy/base/traefik/persistentvolumeclaim.yaml
  - deploy/base/traefik/role.yaml
  - deploy/base/traefik/rolebinding.yaml
  - deploy/base/kafka/kafkanodepool.yaml
  - deploy/base/kafka/kafkatopic.yaml
  - deploy/components/hardened-workload/baseline/workloadbaseline.yaml
  - deploy/overlays/nonprod/4-front/middleware.yaml
  - deploy/overlays/nonprod/4-front/ingressroute.yaml
  - deploy/overlays/nonprod/4-front/service.yaml
  - scripts/cluster/deploy/waits.fish
  - scripts/cluster/lifecycle/run.fish
autonomous: true
requirements: [QUICK-261215-opm]

estimate:
  tokens: 90000
  raw_tokens: 90000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "Every overlay (nonprod/1-operators, nonprod/2-platform, nonprod/3-services, nonprod/4-front, services) renders after the change, and its render equals the before-render with exactly the mapped renames applied: diff(expected, after) is empty and diff(before, after) is not"
    - "The manifest-file and script-variable renames change no rendered object: the render after Task 3 is byte-identical to the render after Task 2"
    - "docs/rushmore/entity-router.md holds one Platform departure row per Kubernetes naming standard that is not plain words in kebab case, plus a Notes block naming the exempt and kept names with their reason"
    - "No old name from the rename map remains in a live file; the only hits left are in .planning/, docs/spikes/ and docs/superpowers/ (dated records) or in upstream content of the two vendored manifests"
    - "Nothing was deployed, applied or deleted on the nonprod cluster, and the SUMMARY lists each cluster object whose name changed with the delete the user may run after the next deploy"
    - "rushmore update ran after the router edit, and check_outline.py reports 0 findings on the router and on CONSTITUTION.md"
    - "The scratch folder build/261215-opm/ is deleted at the end"
  artifacts:
    - path: "docs/rushmore/entity-router.md"
      provides: "the Kubernetes and script-variable departure rows and the Kubernetes names notes"
      contains: "Kustomize 5.8.3"
    - path: "deploy/overlays/nonprod/4-front/ingressroute.yaml"
      provides: "the console IngressRoute, file named for its kind"
    - path: "deploy/base/traefik/persistentvolumeclaim.yaml"
      provides: "traefik-acme claim, file named for its kind, claim name unchanged"
  key_links:
    - from: "deploy/overlays/nonprod/4-front/ingressroute.yaml"
      to: "deploy/overlays/nonprod/4-front/middleware.yaml"
      via: "routes[].middlewares[].name equals a Middleware metadata.name (total-streams-key)"
      pattern: "total-streams-key"
    - from: "deploy/base/hfp-feed-ingest/service-metrics.yaml"
      to: "deploy/base/hfp-feed-ingest/deployment.yaml"
      via: "Service targetPort and the probes' port name the container port http"
      pattern: "targetPort: http"
    - from: "deploy/base/refinement-processor/service-metrics.yaml"
      to: "deploy/base/refinement-processor/deployment.yaml"
      via: "Service targetPort and the probes' port name the container port http"
      pattern: "targetPort: http"
    - from: "deploy/base/traefik/deployment.yaml"
      to: "deploy/base/traefik/persistentvolumeclaim.yaml"
      via: "volume acme mounts claimName traefik-acme"
      pattern: "claimName: traefik-acme"
    - from: "deploy/base/*/kustomization.yaml"
      to: "renamed manifest files"
      via: "resources: lists the new file names"
      pattern: "persistentvolumeclaim.yaml"
---

<objective>
Make the Kubernetes names under `deploy/` and the variable names of the k8s-adjacent scripts follow one standard each, record the standards in the rushmore naming router, and prove by a before/after kustomize render that the only differences are the intended renames.

Purpose: an agent naming a new manifest, port, volume, middleware or script variable spells it from the router instead of copying whichever neighbour it opened first.
Output: renamed manifests, files and script variables (nothing deployed); new Platform rows and notes in `docs/rushmore/entity-router.md`; whatever `rushmore update` folds into `CONSTITUTION.md`; a SUMMARY with the inventory counts, the rename map, the diffs' directions, the orphaned cluster objects and what was left out.

The brief makes the inventory the first task, so there is no tracer task: a rename has no layer to prove, and the before/after render diff is the end-to-end check.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/home/andre/dev/transit-feed-platform/CLAUDE.md
@/home/andre/dev/transit-feed-platform/.planning/STATE.md
@/home/andre/dev/transit-feed-platform/docs/rushmore/entity-router.md
@/home/andre/dev/transit-feed-platform/docs/engineering-practices/CONSTITUTION.md

Ground rules for every task (from the brief and CLAUDE.md):

- Root: /home/andre/dev/transit-feed-platform (written `$R` below; spell it out in commands, never `cd`; git runs as `git -C $R`). Scratch: `$R/build/261215-opm/` (`build/` is the repository's gitignored scratch; the gate already writes `build/scan/` there).
- Kustomize and yq are the mise pins (kustomize 5.8.3, yq v4.54.1). The render command that works here: `mise exec -C $R -- kustomize build $R/deploy/overlays/<overlay> > $R/build/261215-opm/<stage>/<slug>.yaml`, read its exit code directly, never through a pipe. Call `mise exec -C $R -- yq -N '<expr>' <file>` literally: zsh does not word-split a command held in a variable. Overlays and slugs: `nonprod/1-operators` (nonprod-1-operators), `nonprod/2-platform` (nonprod-2-platform), `nonprod/3-services` (nonprod-3-services), `nonprod/4-front` (nonprod-4-front), `services` (services). At HEAD 2b4902d every overlay renders byte-identically twice in a row (planner probe), so any difference is a change.
- Nothing touches the cluster: no `mise run nonprod:*`, no `gate:browser` and no `browser:*` (they deploy or need a deploy), no `kubectl`, no `skaffold`. Browser specs are therefore not run; the SUMMARY says so.
- Text changes go through the Edit tool; file renames through `git -C $R mv`. No heredoc, no `sed -i`, no script rewriting sources. `sed -E -f` is used only to transform scratch renders.
- Sweep roots for old names (explicit, never `.`): `$R/deploy $R/scripts $R/docs/adr $R/docs/architecture $R/docs/design $R/docs/diagrams $R/docs/engineering-practices $R/docs/rushmore $R/docs/stack $R/services $R/tests $R/shared $R/contracts $R/.github $R/.githooks $R/.zed $R/mise.toml $R/skaffold.yaml $R/trivy.yaml $R/.trivyignore.yaml $R/project.toml $R/README.md $R/CONTEXT.md $R/CLAUDE.md`. Not swept, because they are dated records of past work: `.planning/`, `docs/spikes/`, `docs/superpowers/`, `docs/videos/`. In the two vendored manifests (`deploy/base/strimzi-operator/strimzi-cluster-operator-1.3.1.yaml`, `deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml`) only the project-written header comments are swept.
- Before each commit: `mise -C $R run gate:fast` exits 0 (no service code changes, so no service suite runs). Commit with `git -C $R commit -m "<conventional message saying why>" -- <exact paths>`, renamed files with both old and new paths, a new file after `git -C $R add -N <path>`. Never push, never `--no-verify`, never amend. `.planning/state.json` is modified and unrelated: never stage it.
- A Markdown file with a Python block is checked by `ruff format`; keep any such block formatted (neither target file has one today).
</context>

<tasks>

<task type="auto">
  <name>Task 1: Inventory the names off the real render, decide each standard, and record it in the router</name>
  <files>docs/rushmore/entity-router.md</files>
  <read_first>
    - /home/andre/dev/transit-feed-platform/docs/rushmore/entity-router.md (row format, Notes layout)
    - /home/andre/dev/custom-ai-skills/skills/rushmore/references/modes/router.md lines 90-139 (Router format: terse cells, names only, the three table checks)
  </read_first>
  <action>
Step 1, before render. Create `$R/build/261215-opm/before/` and render the five overlays into it with the render command from the context block. Each exit code is 0 and each file is non-empty. Write the command you used at the top of `$R/build/261215-opm/inventory.md`.

Step 2, inventory. Count every naming form, per kind, from the before renders (yq) and from the source tree (`rg --files $R/deploy`, `rg` over `$R/scripts/cluster` and the kustomize/kubectl functions of `$R/scripts/checks/gate.fish`). For each kind write in `inventory.md` the population and the command that counted it, each form with its count and one example, the dominant form, and the decision. The kinds:
- objects: namespaces; workloads (Deployment, StatefulSet, DaemonSet, and the CronJob `history-upkeep` from plan 05-14); main and init container names; Services (main, `-metrics`, the cross-namespace one in 4-front); ServiceAccounts; ConfigMaps (generator names); Secrets (referenced names); PersistentVolumeClaims and the volumes that mount them; other volume names; label keys and values on metadata, pod templates, selectors and NetworkPolicy podSelectors; annotation keys; port names (container ports, Service `name`/`targetPort`, probe `port`); Traefik IngressRoute and Middleware names; RBAC names; Strimzi resources; k3d cluster and registry names in `deploy/k3d/cluster.yaml`.
- kustomize: base, overlay and component folder names; configMapGenerator names; `images[].name`; patch targets; `replacements` (there is no `vars:`).
- files: non-vendored manifest file names under `deploy/`.
- variables: fish globals (`set -g`) and locals in `scripts/cluster/**/*.fish` and gate.fish's render functions; environment variables the scripts export (`HSL_UNDER_MISE`, `HSL_RUN_HOLDS_CLUSTER_LOCK`, `HSL_DEPLOY_HOLDS_CLUSTER_LOCK`, `UPKEEP_*`); environment variable keys in the manifests, split into read-by-service-code, vendor-defined and Spring-bound `PLATFORM_*`; mise variables (`mise.toml` has no `[vars]` or `[env]`, only the built-ins `{{cwd}}` and `{{config_root}}`: record "none"). Python in `scripts/cluster/deploy/` is held by ruff and not inventoried.

Step 3, decide with these closed rules:
- An object, kustomize or file kind takes its dominant form; a tie is no standard, so nothing in it is renamed and it is listed as a tie.
- Variables are judged against the router's spelling rule ("a name is its words") and its rows, not by count: an abbreviated word departs; a global that lacks the prefix of the concern it belongs to departs (`cluster_` for nonprod state set in `lifecycle/` and `inspect/`, `stage_` for `deploy/stages.fish`, `repo_root` is the repository's and stays).
- Never renamed, kept with the stated reason: names an operator, image or Kubernetes requires or derives (vendored manifests, `strimzi.io/cluster`, Traefik's entry points `web`/`websecure`/`ping`, `kube-api-access`, `AWS_*`, `SCHEMA_REGISTRY_*`, `GOMEMLIMIT`); objects that hold or recreate state (Namespaces, PVCs, Kafka `hsl`, KafkaNodePool `dual`, KafkaTopics, which already have a router row, k3d `hsl` and `hsl-registry`, the Secret `seaweedfs-credentials` that `deploy.fish` creates), because a new name starts empty at the next deploy; any workload's `spec.selector`, which is immutable, so the next apply would fail; environment variable keys a service reads from its own code, because this plan changes no service code (left out, listed); config file names and their ConfigMap keys (`config.yml`, `prometheus.yml`, `rules.yml`, `fluent-bit.yaml`, `mosquitto.conf`), named as their application documents them.
- No rename's new name equals another rename's old name, so a sed map cannot chain them.

Step 4, the default map. This is the planner's probe of HEAD 2b4902d. Confirm each item against your counts. Override one only when your counts contradict it, and write the reason in `inventory.md`.
- Render-changing (Task 2):
  - R1: port `health` becomes `http` in hfp-feed-ingest and refinement-processor: the container port name, the probes' `port`, and the `-metrics` Services' `name` and `targetPort`. Rule: a port is named for its protocol, and a container's second port of the same protocol for its purpose. Counts: `http` x5, `mqtt`, `s3` follow the protocol; `management` and `iceberg` are second ports; the two `health` ports are the only port of their container. `HEALTH_PORT` stays; it is left out.
  - R2: traefik's volume `data` becomes `acme` (volume and volumeMount in `deploy/base/traefik/deployment.yaml`). Rule: a claim-backed volume is named as its claim's suffix, `<workload>-<volume>`; 4 of 5 follow it. The claim `traefik-acme` keeps its name because it holds the ACME account and certificates.
  - R3: Middleware `stream-cap-key` becomes `total-streams-key`. Rule: `<scope>-<limit>`, which `visitor-rate`, `visitor-streams` and `total-streams` follow; this middleware sets the key of the `total-streams` cap. The new name goes in the middlewares file, the routes file and ADR 0016.
  - R4: fluent-bit's hostPath volume `varlog` becomes `host-logs`. Rule: a volume is named for what it holds (`config`, `tmp`, `data`, `logs`, `flags`, `archive`, `checkpoint`, `client-assets`); `logs` is already taken by fluent-bit's own claim.
  - Kept: init containers `wait-for-kafka` and `client-assets` (a 1:1 tie).
- Render-neutral (Task 3):
  - F: a manifest file is named for its lowercase kind, `<kind>.yaml`; a second object of the same kind in the folder is `<kind>-<qualifier>.yaml`, which the three `service-metrics.yaml` files follow. The renames:
    - `pvc.yaml` x5 (flipt, fluent-bit, refinement-processor, seaweedfs, traefik) become `persistentvolumeclaim.yaml`;
    - `kafka/nodepool.yaml` becomes `kafkanodepool.yaml`;
    - `kafka/topics.yaml` becomes `kafkatopic.yaml`;
    - `4-front/middlewares.yaml` becomes `middleware.yaml`;
    - `4-front/routes.yaml` becomes `ingressroute.yaml`;
    - `4-front/console-server-service.yaml` becomes `service.yaml`;
    - `components/hardened-workload/baseline/baseline.yaml` becomes `workloadbaseline.yaml`;
    - `traefik/rbac.yaml` is split into `role.yaml` and `rolebinding.yaml`, one kind per file as prometheus's `clusterrole.yaml` and `clusterrolebinding.yaml` are.
  - V1: in `scripts/cluster/deploy/waits.fish`, `ns` becomes `namespace` and `cmd` becomes `command`.
  - V2: in `scripts/cluster/lifecycle/run.fish`, the global `stop_requested` becomes `cluster_stop_requested`.

Step 5, map files. Write `$R/build/261215-opm/renames.tsv` with the columns task, kind, old, new, files, source-pattern and head-count. The source-pattern is an rg regex anchored to the syntax the name occurs in, for example `(port|targetPort): health$` and `- name: health$` for R1, `\$(ns|cmd)\b` for V1, or a file path for F. The head-count is that pattern's count at HEAD. Write `$R/build/261215-opm/renames.sed` with one `s` command per Task-2 row, anchored to the YAML key in the rendered form, for example `s/^(\s+(- )?(name|port|targetPort): )health$/\1http/`. Then run `sed -E -f renames.sed` over each before file into `$R/build/261215-opm/expected/`. `diff -rq before expected` must report differences, which proves the map does something.

Step 6, router rows. These implement the brief's "add the standard names to the router". Add rows with Edit to `## Departures`: the Platform column carries the spelling, and Java, Python and TypeScript are `N/A`. A row goes in only for a standard that is not plain words in kebab case. Expected rows, adjusted to your decisions:
- unit config map: `<unit>` + `config`, spelled `<unit>-config`;
- metrics Service: `<unit>` + `metrics`, spelled `<unit>-metrics`;
- volume claim: `<workload> <volume>`, spelled `<workload>-<volume>`;
- port: `<protocol>`, and a second port of one protocol `<purpose>`;
- workload label: `app.kubernetes.io/name: <unit>`;
- overlay: `<order> <stage>`, spelled `nonprod/<n>-<stage>`;
- Traefik middleware: `<scope> <limit>`, spelled `<scope>-<limit>`;
- manifest file: `<kind>.yaml`, lowercase, no separator, and `<kind>-<qualifier>.yaml`;
- script global: `<concern>_<noun>`.

Add no row that restates the spelling rule: workload, Service, ServiceAccount and container names are the unit's words. Add `Kustomize 5.8.3` (the mise.toml pin) to the Platform list in the Stacks line. Under `## Notes` add `### Kubernetes names` with terse bullets:
- exempt names: operator, image and Kubernetes ones, and the vendored manifests;
- kept names and why: they hold state, or the selector is immutable;
- environment variables a service reads change with that service's code;
- source: counted from the render of 2026-12-15.

Claim no new check; the existing "Everything else is review-only" bullet covers these rows. Cells are terse fragments, and no cell says where a unit lives. To pad the tables, run `pnpm --dir $R/tests/browser exec prettier --write $R/docs/rushmore/entity-router.md` on that one file only, then confirm `git -C $R diff --stat` lists only the router.

Step 7, commit. Commit only `docs/rushmore/entity-router.md` once gate:fast passes. Message: `docs(quick-261215-opm): record the Kubernetes and script naming standard in the router`.
  </action>
  <verify>
    <automated>R=/home/andre/dev/transit-feed-platform; S=$R/build/261215-opm; for f in nonprod-1-operators nonprod-2-platform nonprod-3-services nonprod-4-front services; do test -s $S/before/$f.yaml || exit 1; done; test -s $S/renames.tsv && test -s $S/renames.sed && test -s $S/inventory.md && ! diff -rq $S/before $S/expected >/dev/null && test "$(rg -c -i 'kustomize|kubernetes' $R/docs/rushmore/entity-router.md)" -ge 2 && python3 /home/andre/dev/custom-ai-skills/skills/rushmore/scripts/check_outline.py $R/docs/rushmore/entity-router.md | rg -q '^0 findings$' && pnpm --dir $R/tests/browser exec prettier --check $R/docs/rushmore/entity-router.md && markdownlint-cli2 $R/docs/rushmore/entity-router.md && mise -C $R run gate:fast</automated>
    Baselines: router lines matching `kustomize|kubernetes` [HEAD=0 EXPECT>=2 @2b4902d]; check_outline findings on the router [HEAD=0 EXPECT==0 @2b4902d GUARD MUTATION: a new row cell that is a full sentence]; prettier --check exit code [HEAD=0 EXPECT==0 @2b4902d GUARD MUTATION: a new row left unpadded]; markdownlint-cli2 exit code [HEAD=0 EXPECT==0 @2b4902d GUARD MUTATION: a new row with a missing cell]; `diff -rq before expected` exit code [HEAD=absent EXPECT==1 UNPINNED].
  </verify>
  <done>Five before renders exist. inventory.md holds the counts per kind with commands, and renames.tsv and renames.sed hold the confirmed map. The router has the Platform rows, the Stacks pin and the Kubernetes names notes, and passes outline, prettier and markdownlint. One commit holds exactly docs/rushmore/entity-router.md.</done>
</task>

<task type="auto">
  <name>Task 2: Rename the objects and fields that change the render, with every reference, and prove it by the mapped render diff</name>
  <files>deploy/base/hfp-feed-ingest/deployment.yaml, deploy/base/hfp-feed-ingest/service-metrics.yaml, deploy/base/refinement-processor/deployment.yaml, deploy/base/refinement-processor/service-metrics.yaml, deploy/base/traefik/deployment.yaml, deploy/base/fluent-bit/daemonset.yaml, deploy/overlays/nonprod/4-front/middlewares.yaml, deploy/overlays/nonprod/4-front/routes.yaml, docs/adr/tech/0016-abuse-protection-bucket4j.md, plus any further live file the rg sweep finds for a Task-2 row</files>
  <read_first>
    - /home/andre/dev/transit-feed-platform/build/261215-opm/renames.tsv (the Task-2 rows are the contract; apply exactly these)
  </read_first>
  <reversibility rating="reversible">Manifests only, nothing applied. At the next deploy the port and volume renames roll the same Deployments in place; the renamed Middleware leaves the old one unreferenced in the cluster for the user to delete. No PVC, namespace or selector is renamed.</reversibility>
  <action>
Apply each Task-2 row of renames.tsv with the Edit tool (defaults R1 to R4). For every row, first run its source-pattern over the sweep roots, and edit every live hit in the same task: the manifests, the probes, the Service `targetPort`s, the IngressRoute middleware lists, comments in the manifests, the ADR, other docs, fish scripts, mise tasks and `.zed/tasks.json`. A rename split across commits leaves a Service or a route pointing at a name that is gone. The 3-services kustomize patches `op: test` on container names, and no container is renamed, so those tests must still hold.

Render the five overlays again into `$R/build/261215-opm/after-objects/`. All exit codes are 0. Then check both directions:
- `diff -r expected after-objects` is empty, so every difference from before is a mapped rename.
- `diff -rq before after-objects` is non-empty, so the renames landed and the first check is not vacuous.

If the first diff shows only ConfigMap hash suffixes, pass both sides through `sed -E 's/-config-[a-z0-9]{10}\b/-config-HASH/g'` and name those ConfigMaps in the SUMMARY. None is expected, because no Task-2 row touches ConfigMap content. Read `diff -u before after-objects` by eye and record the changed-line count per rename. A hunk that no row explains is a defect to fix, not to map away.

For each Task-2 row, rg its source-pattern over the sweep roots: 0 live hits. The kept claim `claimName: traefik-acme` still has 1 hit.

Run gate:fast, then commit exactly the edited paths with `refactor(quick-261215-opm): name ports for their protocol, volumes for their content and the stream-key middleware for its cap`, worded to the final map.
  </action>
  <verify>
    <automated>R=/home/andre/dev/transit-feed-platform; S=$R/build/261215-opm; diff -r $S/expected $S/after-objects && ! diff -rq $S/before $S/after-objects >/dev/null && { rg -n -e 'stream-cap-key' -e '(port|targetPort): health$' -e '- name: health$' -e 'name: varlog$' $R/deploy $R/scripts $R/docs/adr $R/docs/architecture $R/docs/design $R/docs/diagrams $R/docs/engineering-practices $R/docs/rushmore $R/docs/stack $R/services $R/tests $R/shared $R/contracts $R/.github $R/.githooks $R/.zed $R/mise.toml $R/skaffold.yaml $R/trivy.yaml $R/.trivyignore.yaml $R/project.toml $R/README.md $R/CONTEXT.md $R/CLAUDE.md; test $? -eq 1; } && test "$(rg -c 'claimName: traefik-acme' $R/deploy/base/traefik/deployment.yaml)" -eq 1 && mise -C $R run gate:fast</automated>
    Baselines (default map; use the head-counts in renames.tsv when Task 1 changed it). Sweep rg hit lines [HEAD=16 EXPECT==0]; at HEAD all 16 are in deploy/ and ADR 0016, with no false positive in the other roots. `stream-cap-key` live hits [HEAD=3 EXPECT==0]. `(port|targetPort): health$` plus `- name: health$` under deploy/base [HEAD=11 EXPECT==0]. `name: varlog$` [HEAD=2 EXPECT==0]. traefik deployment `name: data` lines [HEAD=2 EXPECT==0]. `claimName: traefik-acme` [HEAD=1 EXPECT==1 @2b4902d GUARD MUTATION: renaming the claim to match the volume]. `diff -r expected after-objects` exit code [EXPECT==0]. `diff -rq before after-objects` exit code [EXPECT==1].
  </verify>
  <done>The after-objects renders equal expected and differ from before. Every Task-2 old name has 0 live hits. gate:fast passes. One commit holds exactly the files this task edited.</done>
</task>

<task type="auto">
  <name>Task 3: Rename manifest files and script variables with no change to the render, run rushmore update, and remove the scratch</name>
  <files>deploy/base/{flipt,fluent-bit,refinement-processor,seaweedfs,traefik}/pvc.yaml (renamed), deploy/base/{flipt,fluent-bit,refinement-processor,seaweedfs,traefik,kafka}/kustomization.yaml, deploy/base/kafka/nodepool.yaml and topics.yaml (renamed), deploy/base/traefik/rbac.yaml (split), deploy/overlays/nonprod/4-front/{middlewares,routes,console-server-service}.yaml (renamed) and kustomization.yaml, deploy/components/hardened-workload/baseline/baseline.yaml (renamed) and kustomization.yaml, deploy/base/prometheus/statefulset.yaml, deploy/base/traefik/deployment.yaml, deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml (header comment), docs/adr/tech/0016-abuse-protection-bucket4j.md, docs/stack/DEFAULTS.md, scripts/cluster/deploy/waits.fish, scripts/cluster/lifecycle/run.fish, docs/engineering-practices/CONSTITUTION.md and docs/rushmore/entity-router.md (only what rushmore update changes)</files>
  <read_first>
    - /home/andre/dev/transit-feed-platform/build/261215-opm/renames.tsv (the Task-3 rows)
    - /home/andre/dev/custom-ai-skills/skills/rushmore/references/modes/update.md
  </read_first>
  <action>
Part A, file renames. Apply each Task-3 F row with `git -C $R mv`, and update the `resources:` entry in its kustomization.yaml with Edit, in the same position in the list. For the rbac split, `git -C $R mv` rbac.yaml to role.yaml and move the RoleBinding document with Edit into a new `rolebinding.yaml`. Register the new file with `git add -N`, and list role.yaml then rolebinding.yaml where rbac.yaml was. Each file's own header comment moves with the object it describes.

Then rg the sweep roots for every old file name. Fix the live hits:
- the comment in `deploy/base/prometheus/statefulset.yaml` that names `nodepool.yaml`;
- "Its Role is rbac.yaml's" in `deploy/base/traefik/deployment.yaml`;
- the project header comment in `kubernetes-crd-definition-v1.yml`;
- the claim-file comment in fluent-bit's claim file;
- `routes.yaml` in ADR 0016;
- `docs/stack/DEFAULTS.md` C-033, if it names one.

Part B, variable renames. Apply V1 and V2, and any other variable row Task 1 confirmed, with Edit, every occurrence in the file, so that no use is missed: fish expands an unset variable to nothing, silently. Check each touched fish file with `fish --no-execute <file>`. For each row, rg its source-pattern over `$R/scripts`: 0 hits for the old name. The new name's count equals the old name's HEAD count from renames.tsv: 9 for V1, 4 for V2.

Part C, render-neutral proof. Render the five overlays into `$R/build/261215-opm/after-files/`; all exit codes are 0. `diff -r after-objects after-files` must be empty. File names and script variables name no object, so any difference means a file was dropped from, or reordered in, a `resources:` list; fix that. Run gate:fast. Commit exactly the renamed, split and edited paths, old and new, with `refactor(quick-261215-opm): name manifest files for their kind and spell script variables in full`.

Part D, rushmore update, run after the router edit as the brief and CLAUDE.md require. Invoke the `rushmore` skill with `update /home/andre/dev/transit-feed-platform`. Name the trigger as: Kubernetes object, file and script-variable names standardized, and their departure rows added to the router (quick 261215-opm). Per update.md, it touches only the affected Sections. The departure rows stay in the router, never in the Constitution (ADR 0032). The expected changes:
- in CONSTITUTION.md Section 6 "Conventions", a bullet that only restates a naming row the router now holds, such as the overlay naming bullet, is deleted or pointed at the router;
- How to Maintain changes only if the trigger list changed;
- the router changes only if update's sub-step 8 checks (padding, terse cells, outline) flag a cell.

A run that changes nothing is a valid outcome; the SUMMARY says so with the reason. Afterwards, check_outline.py reports 0 findings on both files, and prettier --check and markdownlint-cli2 pass on both. If update changed a file, commit exactly those files with `docs(quick-261215-opm): fold the Kubernetes naming rows into the constitution (rushmore update)`.

Part E, cleanup and report. Copy into the SUMMARY:
- the inventory counts per kind, with the counting commands;
- the final rename map;
- the router rows, one line each, so the user can reject one: the brief's instruction stands in for rushmore's per-row approval, and the edit is reversible;
- the direction checked for each diff: Task 2 expected-vs-after empty and before-vs-after non-empty; Task 3 after-objects-vs-after-files empty;
- each cluster object whose name changed, with the delete the user may run after the next deploy, not run here: by default `kubectl --context hsl-nonprod -n hsl-front delete middleware stream-cap-key`;
- what was left out and why: environment variable keys read by service code (`HEALTH_PORT`, `CLEAN_TOPIC` and any other the inventory flags), ties, the missing `app.kubernetes.io/name` label on non-workload objects (adding a label is not a rename), the browser specs (no deploy allowed), and any kind whose counts gave no standard.

Then delete the scratch with `trash-put $R/build/261215-opm`.
  </action>
  <verify>
    <automated>R=/home/andre/dev/transit-feed-platform; S=$R/build/261215-opm; diff -r $S/after-objects $S/after-files && test "$(rg --files $R/deploy -g 'pvc.yaml' -g 'nodepool.yaml' -g 'topics.yaml' -g 'middlewares.yaml' -g 'routes.yaml' -g 'console-server-service.yaml' -g 'baseline.yaml' -g 'rbac.yaml' | wc -l)" -eq 0 && { rg -n -e '\$(ns|cmd)\b' -e 'set -l (ns|cmd)\b' -e '\bstop_requested\b' $R/scripts/cluster; test $? -eq 1; } && for f in $R/scripts/cluster/deploy/waits.fish $R/scripts/cluster/lifecycle/run.fish; do fish --no-execute $f || exit 1; done && for d in $R/docs/rushmore/entity-router.md $R/docs/engineering-practices/CONSTITUTION.md; do python3 /home/andre/dev/custom-ai-skills/skills/rushmore/scripts/check_outline.py $d | rg -q '^0 findings$' || exit 1; markdownlint-cli2 $d || exit 1; pnpm --dir $R/tests/browser exec prettier --check $d || exit 1; done && mise -C $R run gate:fast</automated>
    Run before Part E deletes the scratch; after it, `test ! -e /home/andre/dev/transit-feed-platform/build/261215-opm` and `git -C /home/andre/dev/transit-feed-platform status --porcelain` lists only ` M .planning/state.json` plus the quick task's own planning files. Baselines. Departing manifest file names, `pvc.yaml` x5 plus 7 others [HEAD=12 EXPECT==0]. `\$(ns|cmd)\b|set -l (ns|cmd)` lines in waits.fish [HEAD=9 EXPECT==0]. Bare `stop_requested` lines in run.fish [HEAD=4 EXPECT==0]; `cluster_stop_requested` lines [HEAD=0 EXPECT==4]. check_outline findings on CONSTITUTION.md [HEAD=0 EXPECT==0 @2b4902d GUARD MUTATION: rushmore update copying a router row into Section 6 as a long bullet]. markdownlint-cli2 and prettier --check exit codes on CONSTITUTION.md [HEAD=0 EXPECT==0 @2b4902d GUARD MUTATION: an edited Section 6 list left misindented]. `diff -r after-objects after-files` exit code [EXPECT==0].
  </verify>
  <done>The after-files render is byte-identical to after-objects. No departing file name or variable spelling remains in a live file, and fish --no-execute passes. rushmore update ran, and its outcome is committed or recorded as no change. Outline, markdownlint, prettier and gate:fast pass. The scratch folder is gone. The SUMMARY holds the inventory, the map, the rows, the diff directions, the orphaned objects and what was left out.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| repository manifests to the nonprod cluster | the renamed manifests reach the cluster at the user's next `mise run nonprod:deploy`, not in this plan |
| hardened-workload component to workloads | its `replacements` select workloads by group, kind and the `hardening.local/init-containers` annotation; a rename that moves a workload out of a selector drops its securityContext silently |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261215-01 | Elevation of privilege | deploy/components/hardened-workload replacements | high | mitigate | No kind, group or annotation is renamed. A lost securityContext would show as an unmapped hunk in Task 2's expected-vs-after diff, and as a byte difference in Task 3's after-objects-vs-after-files diff. gate:fast's workload-spec check and trivy config run before each commit. |
| T-261215-02 | Denial of service | PVCs, namespaces, Kafka `hsl` and `dual`, k3d names | high | mitigate | Task 1's closed rules keep every state-holding name. The traefik mismatch is fixed on the pod-local volume (`data` to `acme`), never by renaming the `traefik-acme` claim, which holds the ACME account and certificates. |
| T-261215-03 | Denial of service | Deployment, StatefulSet and DaemonSet `spec.selector` | medium | mitigate | Selectors are never renamed, because they are immutable and the next apply would fail. The labels inventory confirms 100% `app.kubernetes.io/name: <unit>`. |
| T-261215-04 | Information disclosure | NetworkPolicy podSelectors (seaweedfs, traefik) | medium | mitigate | No label key or value is renamed. A podSelector change would be an unmapped hunk in the Task 2 diff. |
| T-261215-05 | Tampering | renamed Middleware left in hsl-front | low | accept | The old `stream-cap-key` stays unreferenced after the next deploy. The SUMMARY gives the user its delete command, not run here because the brief forbids touching the cluster. |
| T-261215-SC | Tampering | npm/pip/cargo installs | low | accept | No package is installed. prettier, markdownlint-cli2, kustomize and yq are already pinned or installed. |
</threat_model>

<verification>
- Mapped render diff, both directions: Task 2 `diff -r expected after-objects` is empty and `diff -rq before after-objects` is non-empty; Task 3 `diff -r after-objects after-files` is empty. All five overlays are covered, including the `services` overlay and the 05-14 CronJob in `nonprod/3-services` and `services`.
- Sweep: every old name in renames.tsv has 0 live hits in the sweep roots.
- Router and Constitution: check_outline.py 0 findings, markdownlint-cli2 exit 0, prettier --check exit 0.
- `mise -C /home/andre/dev/transit-feed-platform run gate:fast` exits 0 before each commit; the pre-commit hook runs it again.
- Not run, with the reason in the SUMMARY: browser specs and any cluster command, because the brief forbids a deploy.
- Review is not an executor step: GSD's code reviewer applies rushmore Review, plus review-comments where the diff edits comments, per CLAUDE.md.
</verification>

<success_criteria>
- Each object, kustomize, file and variable kind has a counted standard, or is recorded as a tie or as exempt with a reason.
- Every departure from a standard is renamed with all its references, or kept with a stated reason.
- The router holds the Platform departure rows and the Kubernetes names notes, and rushmore update has run after it.
- The before/after render proves the only differences are the mapped renames.
- Nothing is deployed, the scratch is deleted, and each task ended in a commit of only its own paths. `.planning/state.json` is untouched.
</success_criteria>

<output>
Create `/home/andre/dev/transit-feed-platform/.planning/quick/261215-opm-standardize-k8s-artifact-and-entity-name/261215-opm-SUMMARY.md` when done
</output>
