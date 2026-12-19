# Use Flipt as the flag service, read by the ingest through OpenFeature's OFREP provider

Status: accepted 2026-12-15. Phase 5 decisions D-10 and D-14, and the user's answer to question Q4 of plan 05-01 on 2026-12-12.

## Context

Nonprod reads either HSL's live broker or the test broker, and the developer wants to change which one while the platform runs, without a deploy and without a restart ("would it be easy to wire some kind of switch to display live events for nonprod if i want to?", 2026-12-10). A setting read at start-up cannot do that, so the switch is a feature flag in a flag service that a person flips by clicking, which `hfp-feed-ingest` reads while it runs. The test runs publish fake vehicles to the test broker, so they must refuse to start while the switch is on.

## Considered Options

- **Flipt v2.14.2, local storage on a claim, read through OpenFeature's OFREP provider (chosen).**
  - Pros: one binary with a page for flipping flags and no database; v2 is the line with new releases at the time; OpenFeature keeps the ingest's code independent of the flag service, and Flipt's documentation names OFREP as its integration.
  - Cons: v2's server is under the Fair Core License (FCL-1.0-MIT), which is not an OSI licence; 10 HIGH findings in the image, of which 9 have a fix upstream (OpenSSL, BusyBox, `klauspost/compress`, `golang.org/x/net`) and 1 has none (`go-jose/v3`); its API takes no credential.
- **Flipt v1.62.1.** GPL-3.0, SQLite, also worked in the probe of plan 05-RESEARCH, 8 HIGH findings that would have needed their own acceptance. Its line still gets releases, so "v2 is the only line with new releases" is too strong. Offered to the user as the option for an OSI licence, and not chosen.
- **A setting that needs a restart.** Rejected by the need above: the ingest would reconnect on every change and a deploy would be the switch.
- **Another self-hosted flag service.** Not compared: Flipt was the suggestion put to the user on 2026-12-10, and the probe of 05-RESEARCH showed it create, toggle and persist a flag and answer OFREP, at about 17 to 19 MiB (the 05-RESEARCH probe of v1, and its memory table).

## Decision

Flipt v2.14.2, pinned by digest, runs in `hsl-platform` with its flags on the claim `flipt-flags` (local storage, no database). The boolean flag `live-feed` is created off by the deploy only when it is absent, so a deploy keeps the flag where it was left.

`hfp-feed-ingest` is the only reader of the flag. It reads it through `openfeature-sdk` 0.11.0 and `openfeature-provider-ofrep` 0.3.0 every 3 seconds (`FLAG_POLL_SECONDS`), switches brokers while running, and writes the broker's source (`live` or `test`) into the header `feed_source` of each record. A read that fails keeps the current broker, and the failure is logged as `flag_unread`; the SDK's error code tells a failed read from a flag that is off. With no `FLAG_SERVICE_URL` the flag is not read and the start-up broker stays.

`mise run nonprod:run` reads the flag too, from the deploy's side, and refuses while it is on or cannot be read.

Flipt's page is private (D-10). It has no node port and no route on the public front: a person reaches it through the SSH tunnel, which `mise run nonprod:open` forwards to `127.0.0.1:18080`.

The user accepted the licence line on 2026-12-12 with the answer "approved" to Q4's option 1, and Flipt v2.14.2's image findings by D-14, recorded in `shared/configs/supply-chain/.trivyignore.yaml` and in [SECURITY.md](../../engineering-practices/SECURITY.md) with an expiry of 2027-03-31.

## Consequences

- Flipt's API takes no credential. Any pod that can reach `flipt:8080` inside `hsl-platform` can flip `live-feed`. This is accepted: the cluster's workloads are the platform's own, and the public front's Traefik pod cannot reach Flipt (plan 05-18's reading).
- The flag changes what nonprod reads, not what is exposed: the public URL shows live HSL vehicles while the flag is on, with the HSL credit of D-13.
- A Flipt that is down leaves the ingest on the broker it had; a restart of the ingest while Flipt is down starts it on the test broker, the start-up setting. `nonprod:run` refuses meanwhile, since an unreadable flag may mean live data.
- Unwind trigger: the FCL becomes a problem for the project, or Flipt v2 ships a finding with no fix and the v1 line is the only one that stays clean. Move to v1.62.1 or to another OFREP-speaking service.
- Exit cost: the ingest's reader is one adapter over the OpenFeature client, so another service that speaks OFREP replaces Flipt by changing `FLAG_SERVICE_URL` and the manifests under `deploy/base/flipt/`. The flag's one value is recreated by hand. Estimated hours.

Sources:
- `.planning/phases/05-history-capture/05-01-SUMMARY.md`, "Flipt licence" and "Approvals" — evidence of 2026-12-12 and the user's answers (this repository).
- `.planning/phases/05-history-capture/05-RESEARCH.md`, "Alternatives considered" — the probe of v1 and v2 and the licence reading (this repository). It cites <https://docs.flipt.io/v2/licensing> and <https://docs.flipt.io/v2/integration/openfeature>, which were not fetched again for this ADR.
- `.planning/phases/05-history-capture/05-04-SUMMARY.md` and `05-05-SUMMARY.md` — the reader and the deploy as built (this repository).
