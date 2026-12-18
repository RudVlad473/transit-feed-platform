---
id: SEED-261130-5em
status: closed
outcome_kind: built
outcome_ref: 05.3
outcome: built in phase 05.3
planted: 2026-11-30
planted_during: v1.0 / Phase 01 (thin-path), verifying
trigger_when: a prod, VPS or staging overlay is created, or any milestone deploys Kafka outside the local k3d cluster
scope: small
---

# SEED-261130-5em: Disable the Kafka dump-on-restart behaviour for prod

## Why This Matters

The local overlay stores Kafka's data in the pod's emptyDir, so every Kafka pod restart dumps all
messages. The user asked for this on 2026-11-30 for local development. It must never reach a
deployment that keeps data: History capture (Phase 3) and the 48 hour event-log retention in
`topics.yaml` assume the data survives a restart.

A dump also takes the Schema Registry's subjects with it, because the registry keeps them in Kafka
(`SCHEMA_REGISTRY_KAFKASTORE_*`). The producer does not auto-register, so after a Kafka pod restart
the ingest cannot produce until the registry is restarted and `manage_schema_registry.py register-all`
has run again (stage 7 of `scripts/cluster/up_cluster.fish`).

## When to Surface

**Trigger:** a prod, VPS or staging overlay is created, or any milestone deploys Kafka outside the
local k3d cluster.

## Scope Estimate

**Small.** The patch lives only in `deploy/overlays/local/kustomization.yaml`, so a prod overlay
built on `deploy/base/kafka` keeps the 82Gi persistent claim without any change. The work is to
confirm that, and to guard against the patch being copied or moved into the base.

## Breadcrumbs

- `deploy/overlays/local/kustomization.yaml`: the JSON6902 patch replacing `/spec/storage` with
  `type: ephemeral` on the KafkaNodePool `dual`.
- `deploy/base/kafka/nodepool.yaml`: the persistent 82Gi claim (`deleteClaim: false`) that prod keeps.
- `deploy/base/kafka/topics.yaml`: `retention.ms` 172800000 and `retention.bytes` 81500000000.
- `scripts/cluster/up_cluster.fish` and `scripts/cluster/manage_schema_registry.py`: the bring-up
  that re-registers the subjects.
- The earlier persistent claim `data-0-hsl-dual-0` was left in the local cluster, not deleted.

## Notes

Done when a prod overlay exists, `kubectl kustomize` of it shows `type: jbod` with the persistent
claim and no `ephemeral` storage anywhere, and the patch's comment in the local overlay still names
this seed.

## Closed by plan 05.3-03

The prod platform stage, `deploy/overlays/prod/2-platform`, takes `deploy/base/kafka` with no patch to
storage, so it keeps the 82Gi persistent claim. The gate step `no-ephemeral-kafka-in-prod`
(`scripts/checks/gate.fish`) refuses the development patch in any prod stage. The patch now lives in
`deploy/overlays/nonprod/2-platform/kustomization.yaml`, whose comment names this seed. The file names
above are those of the day the seed was planted.
