---
phase: "06"
slug: history-in-the-ui
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 06 — Security

> Threat register, accepted risks and audit trail. The register is the `<threat_model>` blocks of
> `06-01-PLAN.md` to `06-15-PLAN.md`; each plan holds its component and mitigation text. Block level: `high`.

Read on 2026-12-26 at commit `72ab1783`. GitHub `gate` run 51887100173 on `06facbf7`, which differs from
it only under `.planning/`, passed every job and skipped `publish`. Run for this audit: 97 reader unit
tests, 121 console-server tests and the 9 store-identity integration cases, all passed.

`rp/` is `services/refinement-processor/src/refinement_processor/`. "Record:" marks a mitigation that is a
procedure, so the evidence is its written record and what it left behind, not code.

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| browser → Traefik → console-server | public, no authentication | `at`, `local_time`; past pictures and gaps of the recording |
| console-server → history-reader | cluster-internal HTTP | a moment in epoch milliseconds; the answer, parsed whole |
| history-reader → SeaweedFS | an identity that reads only | history rows; the reader's keys |
| feed records and lake rows → processor and reader | untrusted input to the cleaning rules | positions, stop events |
| upkeep and operator scripts → store | the admin's keys | rewrite and delete of history |
| image build → PyPI, extensions.duckdb.org | third-party code | packages, DuckDB extensions |
| `main` → prod | a push that passes `gate` releases | the release |

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|-----------------------|--------|
| T-06-01 | Information disclosure | store keys in the measurement | high | mitigate | Record: the scripts in the local `build/06-measure/` read the keys into their own environment; no text file among its 103 holds a 40-hex token or a base64 key field, the shapes these keys take; harness pods use `secretKeyRef`; no key assignment in tracked files; the prod read is the one C-046 records | closed |
| T-06-02 | Tampering | nonprod's lake and policies | medium | mitigate | Record: C-046 "Tear-down" read the namespace, objects and NetworkPolicy gone; no `c046` in `deploy/`, `scripts/`, `services/`, `shared/`. Nonprod not re-read | closed |
| T-06-03 | Tampering | live cleaning after the reshaping | high | mitigate | drop reason values equal to those before the phase; processor integration, 3 shards, passed in `gate` | closed |
| T-06-04 | Tampering | moved test controller | low | mitigate | `@TestComponent` on `ErrorProbeController`, `@TestConfiguration` on the two config classes | closed |
| T-06-05 | Repudiation | a number without its reading | medium | mitigate | ADR-tech-0023 cites a C-046 rule or a user decision for the settings C-046 produced; numbers added later do not all cite one (the 4 gap places and the 10 s partition slack state no reading) | closed |
| T-06-06 | Repudiation | `EP-01` overrides whose paths move | medium | mitigate | `ENGINEERING_PREFERENCES.md:19-20` repointed, scope and reason kept, "awaits the user's confirmation" | closed |
| T-06-07 | Denial of service | ingest callbacks after the move | medium | mitigate | `partial` wiring, `hfp_feed_ingest/__main__.py:94-97`; the ingest's integration suite passed in `gate (other)` | closed |
| T-06-08 | Elevation of privilege | history-reader Service | high | mitigate | `service-history-reader.yaml` is ClusterIP; `networkpolicy-history-reader.yaml` admits console-server alone to 8000; every IngressRoute rule leads to console-server; `gate.fish:266` `check_exposed_services`. The policy was not probed on a cluster | closed |
| T-06-09 | Information disclosure | store keys in the reader | high | mitigate | `secretKeyRef` in `deployment-history-reader.yaml`; bound parameters, `rp/adapters/outbound/iceberg/history_rows.py:70`; `attach_lake.sql` uses `getvariable`; `SecretStr`. The real attach with fake keys (token 401 and 500, catalog 403, store down) put no key in the error the reader logs; errors of a later S3 read not probed | closed |
| T-06-10 | Tampering | `at` into SQL | medium | mitigate | `HistoryMomentsController.java:61`; `toEpochMilli()` in `HistoryMomentReader`; `Query(ge=0, le=MAX_AT_MS)`, `rp/adapters/inbound/history_api.py:94`; queries in `.sql` files with `$` parameters; ast-grep `no-sql-text` | closed |
| T-06-11 | Denial of service | a public request costing reader CPU | high | mitigate | `visitor-rate` (10/s, burst 40) on every rule of both IngressRoutes; `history_api.py:98` takes a place without waiting, else 503 with `Retry-After`; concurrency 1, `rp/settings.py:121` | closed |
| T-06-12 | Denial of service | console-server memory | medium | mitigate | `BacklogSettingsRecord` (retention at least the window, 300 points, 3 s spacing); pod limit not changed in the phase | closed |
| T-06-13 | Tampering | the live backlog frame | medium | mitigate | `RecentPositionsBuffer.java:87` reads the window; `VehicleStreamBroadcasterBacklogTest.java:94,133`; `boundary-frames.spec.ts` present, run neither here nor by `gate` | closed |
| T-06-14 | Tampering | a past picture that differs from the live rules | high | mitigate | `rp/domain/tests/unit/test_cleaning_pass.py:94` passed; `test_history_reader_integration.py:96` passed in `gate`. "Seen failing" not reproduced | closed |
| T-06-15 | Denial of service | a widened read window | medium | mitigate | `position_rows.sql`, `halt_rows.sql` bound `ingest_time` on both ends and give `appended_time` a lower bound; `halt_lookback_seconds` in `project.toml` with its source; halts paired in the query | closed |
| T-06-16 | Tampering | the backlog frame contract | medium | mitigate | `ended_halts` added, `halts` unchanged; `vehicle-backlog.test.ts:250`; `boundary-frames.spec.ts` checks frames against the contract (not run here) | closed |
| T-06-17 | Denial of service | moment requests costing CPU | high | mitigate | `history_api.py:98,200`; `visitor-rate`; reader requests 500m and 896Mi, limits 2 and 896Mi | closed |
| T-06-18 | Elevation of privilege | a flaw in the reader changing history | medium | mitigate | `s3.json:11` gives `Read:history` and `s3tables:GetTable:history`; keys of its own, `history_store.fish`; `test_history_store_identity_integration.py`, 9 passed, each write 403 | closed |
| T-06-19 | Tampering | `at`, `local_time` | medium | mitigate | `@Pattern`, `HistoryMomentsController.java:61-62`, held by `ArchitectureTest`; exactly one; future refused past a 5 s clock lead, `:106` | closed |
| T-06-20 | Denial of service | the public moment route | high | mitigate | the buffer answers what it covers; the reader refuses at once; `visitor-rate`. Beyond the plan: 4 places and a 30 s write deadline (`HistoryMomentsLimitFilter`), `visitor-moments` 1 in flight, Traefik 60 s. Traefik 3.8.2 with the two lookup rules in front of the console-server image built 2026-12-25, 13 spellings of the path: each that reaches the handler matched the capped rule. What stays is under "Outside the register" | closed |
| T-06-21 | Information disclosure | error answers | low | mitigate | `application.yml:24` `include-message: never`; refusals carry status and `Retry-After` only; `SecurityHeadersFilterTest` unhandled-error case passed | closed |
| T-06-22 | Repudiation | a boundary claimed tested | medium | mitigate | `tests/integration/conftest.py:205` turns the consumer off; passed in `gate`. The red run is record only | closed |
| T-06-23 | Elevation of privilege | an unreviewed release of the reader | high | mitigate | GitHub `main` is at `e303dd31` and holds none of the phase; `publish` only on a push to `main`, `gate.yml:101`. User, 2026-12-24, after C-046 rule 6: "push anyway" (`STATE.md`). 06-14's own checkpoint was then decided by the orchestrator under that instruction, so its later readings were not answered by the user | closed |
| T-06-24 | Denial of service | the upkeep's `/tmp` overflowing | high | mitigate | `cronjob.yaml:84` `sizeLimit: 12Gi`, over twice the 4,400,652,288 bytes read at 83.7 million rows; first-night check in `PROD.md`, to run after the release | closed |
| T-06-25 | Denial of service | the sort's memory | medium | mitigate | `cronjob.yaml:74` 1536Mi, unchanged; working set read in C-046 | closed |
| T-06-26 | Information disclosure | keys or copied rows left behind | medium | mitigate | Record: C-046 tear-down; no key value and no database copy in `build/06-measure/`. Nonprod not re-read | closed |
| T-06-27 | Tampering | rows lost or doubled by the rewrite | high | mitigate | `test_history_upkeep_integration.py:194,252,271` (counts, rerun, replayed batch), passed in `gate` | closed |
| T-06-28 | Tampering | a late report empties the past picture | high | mitigate | `rp/domain/past_moment.py:139-158`: measured from the newest Ingest time at or before T, answered times held to it; `test_past_moment.py:137,165` passed | closed |
| T-06-29 | Tampering | the same in the buffer | high | mitigate | `RecentPositionsBuffer.java:103,122`; `RecentPositionsBufferTest.java:390,523` passed | closed |
| T-06-SC (06-01) | Tampering | installs into the harness | high | mitigate | Record: user approval D-21 and D-22; extensions checked by SHA-256 | closed |
| T-06-SC (06-07) | Tampering | duckdb, fastapi, uvicorn, httpx, 3 extensions | high | mitigate | `uv.lock` pins with hashes; 3 `ADD --checksum` in the processor's Dockerfile; numpy's lock entry unchanged. `annotated-doc`, `opentelemetry-api`, `starlette`, `httpcore` came with them, hash-locked | closed |
| T-06-SC (06-14) | Tampering | the image's new packages | medium | mitigate | `gate.fish:593` Trivy over every built image; `gate (images)` passed; no ignore entry added in the phase | closed |
| T-06-SC (others) | Tampering | package installs | low | accept | AR-06-01 | closed |

*Status: open · closed · open — below high threshold (non-blocking)*

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-06-01 | T-06-SC of 06-02 to 06-06, 06-08 to 06-13, 06-15 | these plans install no package: the lock files gained packages only in 06-07's commit; one other change is a Tomcat patch release | plan time, not put to the user | 2026-12-26 |

## Outside the register

No SUMMARY has a `## Threat Flags` section. None of the items below is judged high; none is accepted by the user.

- `GET /api/v1/recordingHistory` is public and no threat names it. It has `visitor-rate`, the reader's 4
  places with 503 (`history_api.py:114`), no parameter and no message in an error. console-server neither
  caches nor bounds it, so each request is a reader call. One computation over 8 days of synthetic buckets
  took 15.7 ms on the developer's machine, so about six addresses at the full rate would fill one core of
  the reader and slow past moments. Inferred, not load tested.
- One visitor can keep older past moments from the others. The reader answers one at a time, and an
  address may ask again as soon as it is answered, so a loop over moments the buffer does not cover leaves
  others mostly refused. Four addresses reading slowly can hold console-server's 4 places, which refuses
  covered moments too (ADR-tech-0023, "Capacity"). The live view has no such place. Inferred from the
  settings, not load tested.
- The reader's keys read every object of the bucket `history`, not its two tables only
  (`docs/engineering-practices/SECURITY.md`).
- `prod:store` and `nonprod:store` (quick task 261223-s8w) run a command with the store's admin keys through
  a port-forward. Operator tools, not public.
- `/api/v1/serverTime` and `/api/v1/vehiclePositions:stream` are renamed public paths, the older ones kept;
  one rule caps both stream paths.

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 33 | 33 | 0 | gsd-security-auditor |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks documented
- [x] `threats_open: 0` at the block level
- [x] `status: verified`

**Approval:** verified 2026-12-26 by the audit; no user sign-off
