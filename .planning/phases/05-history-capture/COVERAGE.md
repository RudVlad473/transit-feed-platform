# API Coverage — Flipt, SeaweedFS (S3 and Iceberg REST), Let's Encrypt, Duck DNS

> Full coverage by default. Opt-outs are explicit, reasoned decisions. One table covers the four external services of phase 5; each capability id names its service.

| capability | decision | reason |
|---|---|---|
| flipt.ofrep-evaluate-flag | INTEGRATE | |
| flipt.ofrep-bulk-evaluate | OPT-OUT | not needed: the ingest reads one flag, live-feed |
| flipt.boolean-flags | INTEGRATE | |
| flipt.variant-flags | OPT-OUT | not needed: the only flag is a boolean switch between two brokers |
| flipt.segments-rules-rollouts | OPT-OUT | not needed: one global switch, no per-context targeting |
| flipt.flag-resource-api | INTEGRATE | |
| flipt.web-ui | INTEGRATE | |
| flipt.environments-namespaces | OPT-OUT | not needed: nonprod has one environment, the default namespace |
| flipt.git-remote-storage | OPT-OUT | explicitly out of scope: local storage on a claim keeps the flag (D-08) |
| flipt.authentication | OPT-OUT | explicitly out of scope: ClusterIP and the SSH tunnel only (D-10); accepted in the threat register |
| flipt.streaming-updates | OPT-OUT | not needed: the ingest polls every 3 s |
| flipt.audit-webhooks | OPT-OUT | not needed yet: one person flips the flag |
| flipt.telemetry-export | OPT-OUT | explicitly out of scope: telemetry and update checks are switched off |
| openfeature.hooks-events | OPT-OUT | not needed: a failed read is handled by the reader's error code |
| seaweedfs.s3-objects | INTEGRATE | |
| seaweedfs.iceberg-namespaces | INTEGRATE | |
| seaweedfs.iceberg-tables-create-load-commit | INTEGRATE | |
| seaweedfs.iceberg-table-drop | INTEGRATE | |
| seaweedfs.iceberg-table-rename | OPT-OUT | not needed: table names are fixed (lake.history.positions, lake.history.stop_events) |
| seaweedfs.iceberg-views | OPT-OUT | not needed: Phase 6 reads the tables |
| seaweedfs.iceberg-multi-table-transactions | OPT-OUT | not needed: each query commits to one table |
| seaweedfs.s3tables-bucket-management | INTEGRATE | |
| seaweedfs.table-maintenance-worker | OPT-OUT | explicitly out of scope: D-03 picks a CronJob; two maintainers would expire snapshots under different rules |
| seaweedfs.lance-port | OPT-OUT | explicitly out of scope: disabled with -s3.port.lance=0 |
| seaweedfs.iam-identities | OPT-OUT | not needed: one admin identity from a deploy-time Secret on a single-tenant nonprod |
| seaweedfs.admin-ui-mini-mode | OPT-OUT | explicitly out of scope: unauthenticated admin UI (RESEARCH Pattern 1) |
| seaweedfs.filer-webdav-fuse | OPT-OUT | explicitly out of scope: internal ports stay bound to the pod's loopback |
| seaweedfs.replication-erasure-coding | OPT-OUT | not needed: one node, the claim is the durability |
| seaweedfs.catalog-oauth2-credential-vending | OPT-OUT | not needed: SigV4 with the admin keys verified in research |
| letsencrypt.http01-issuance | INTEGRATE | |
| letsencrypt.renewal | INTEGRATE | |
| letsencrypt.dns01-wildcard | OPT-OUT | not needed: each host name gets its own certificate, port 80 serves the challenge (D-15) |
| letsencrypt.revocation | OPT-OUT | not needed yet: no key compromise process exists for nonprod |
| letsencrypt.account-email | OPT-OUT | explicitly out of scope: no e-mail address goes into the public repository |
| duckdns.a-record | INTEGRATE | |
| duckdns.update-api-token | OPT-OUT | not needed: the server's address is static, set once by the user (RESEARCH A8) |
| duckdns.txt-records | OPT-OUT | not needed: no DNS-01 challenge |
