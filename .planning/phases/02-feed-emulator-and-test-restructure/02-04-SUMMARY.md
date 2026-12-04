---
phase: 02-feed-emulator-and-test-restructure
plan: 04
subsystem: ingest
tags: [hypothesis, property-testing, pydantic, avro, denial-of-service]
status: complete
completed: 2026-12-03
requires:
  - phase: 02-01
    provides: "approval of hypothesis 6.170.27"
provides:
  - "services/hfp-feed-ingest/conftest.py: a seed chosen and printed on every pytest run"
  - "Hypothesis properties of ingest_message and of the send through the real AvroSerializer"
  - "int32 and UTC bounds in FeedPayload (D-09)"
affects: [02-09, 02-12, 02-15]
tech-stack:
  added: ["hypothesis 6.170.27 (dev group of hfp-feed-ingest; brings sortedcontainers 2.4.0)"]
  patterns:
    - "The service's Hypothesis profile is set in conftest.py: not derandomized, no deadline, no too_slow check"
key-files:
  created:
    - services/hfp-feed-ingest/conftest.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py
    - .planning/phases/02-feed-emulator-and-test-restructure/deferred-items.md
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/feed_payload.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/test_feed_payload.py
    - services/hfp-feed-ingest/pyproject.toml
    - uv.lock
    - .gitignore
key-decisions:
  - "The ingest's Hypothesis profile is not derandomized under CI, because a derandomized run ignores the printed seed"
  - "dl is bounded to -2147483647..2147483647, one higher than int32 at the bottom, because the record stores its negation"
requirements-completed: []
metrics:
  duration: "22 min"
  tasks: 2
  files: 8
actuals:
  tokens: 8124
  tasks: 2
  commits: 4
commits: 4
plan_head_before: 562d2285251c9b39dba9942ea1dc7e348b3153ed
plan_head_after: f38b2203ed56e8e788ec8db33071ad09a5c53a0a
coverage:
  - id: D1
    description: "Every Hypothesis run in hfp-feed-ingest prints its seed, and --hypothesis-seed replays it, also with CI set"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "src/hfp_feed_ingest/tests/test_ingest_properties.py#test_hypothesis_draws_from_the_printed_seed_also_under_ci"
        status: pass
      - kind: manual_procedural
        ref: "probe: same seed, same examples; seeds 1 and 2 differ, with CI unset and CI=true"
        status: pass
    human_judgment: false
  - id: D2
    description: "No generated topic and payload makes ingest_message raise, and no generated VP message makes the send raise"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "src/hfp_feed_ingest/tests/test_ingest_properties.py#test_the_event_log_takes_or_refuses_every_vp_message_without_raising"
        status: pass
      - kind: unit
        ref: "src/hfp_feed_ingest/tests/test_ingest_properties.py#test_ingest_message_sends_or_logs_exactly_once_under_any_topic_and_payload"
        status: pass
    human_judgment: false
  - id: D3
    description: "oper, hdg and dl beyond the bounds and a tst UTC cannot hold are invalid_payload; the values at the bounds are accepted"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "uv --directory services/hfp-feed-ingest run pytest src/hfp_feed_ingest/parsing/tests/test_feed_payload.py"
        status: pass
    human_judgment: false
  - id: D4
    description: "Each copy of a valid message gives one send, and the key follows the topic whatever the payload's oper says"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "src/hfp_feed_ingest/tests/test_ingest_properties.py (the three key properties)"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 04: the crash on input that parses, found by a property and closed

A feed message with an integer beyond int32, or a `tst` that UTC cannot hold, is now dropped as
`invalid_payload` instead of raising out of the ingest, and Hypothesis properties with printed seeds
hold that. Duration 22 min, 2026-12-03T17:34:28Z to about 17:56Z.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `102b7b5` | test: the properties, the seed conftest, hypothesis; the send property red |
| 2 | `ecd847d` | test: the boundary cases, eight rejections red |
| 2 | `76529f7` | fix: the bounds and the `tst` validator |
| 2 | `f38b220` | test: a stronger send property, and no cold-start health failure |

## The crash, before any production change

Seed `--hypothesis-seed=1240549862` at `102b7b5`; two runs with an empty example database printed
the same falsifying examples.

| VP fields | Raised |
|---|---|
| `{'tst': '2000-01-01T00:00:00+00:00', 'dl': -2147483648}` | `ValueError`, Avro encoding of `delay_seconds` |
| `{'tst': '0001-01-01T00:00:00+00:01'}` | `OverflowError` in `normalize` |

- Same seed on the fixed code: 6 passed.
- `f38b220` changed the strategy, so that seed now draws other examples. The final property with the
  same seed on the pre-fix model is still red (`ValueError`, `dl` -2147483648; that run showed no
  `OverflowError`).
- No other kind of escape appeared, including a one-off search of 20,000 send-side examples (12,844
  produced, 7,156 refused, some with any JSON value in one field) and 20,000 topic-side ones.

## Evidence

- Service suite 237 passed: 6 runs with `.hypothesis/` removed, 5 with `CI=true`. mypy clean.
  `ruff check` and `ruff format --check` clean.
- `gate.fish --fast` exit 0 on `f38b220`, run by hand.
- Not run: `gate.fish --full` and `--scan`, the CI workflows, the image build, anything on the
  cluster (left as it was). No `/rushmore review`, `/review-tests` or `/review-comments` was run by
  this executor.

## Shown failing

Production lines flipped, each restored afterwards.

`test_ingest_properties.py`:

| Flipped | Red |
|---|---|
| `except ValueError` of `parse_topic` to `except KeyError` | the topic-and-payload property (`'' is not a valid Mode`) |
| `normalize`: `operator_id` from the payload's `oper` | oper-keeps-key, operator-changes-key |
| `record`: `send` called twice | one-send-per-copy (also oper-keeps-key, topic-and-payload) |
| nothing: the code before the fix | the send property |
| upper bound of `operating_contractor_id` removed | the send property, 30 of 30 seeds |
| `tst` validator removed | the send property, 30 of 30 seeds |
| `conftest.py`: `settings.load_profile` removed, run with `CI=true` | the printed-seed case |

The last row is a configuration line, and that case can fail only where `CI` is set.

`test_feed_payload.py` (all in `feed_payload.py`):

| Flipped | Red |
|---|---|
| upper bound of `operating_contractor_id` removed (the plan's flip) | `oper` 2147483648 rejection |
| `Int32` narrowed by one at each end | the four `oper` and `hdg` accept cases |
| `hdg: Int32` to `int` | the two `hdg` rejections |
| `NegatableInt32` narrowed by one at each end | the two `dl` accept cases |
| `NegatableInt32` widened by one at each end | the two `dl` rejections |
| `tst` validator removed | the two `tst` rejections |
| `value.astimezone(UTC)` to a refusal of year 9999 | the last-second accept case (and the year 1 rejection) |

Not flipped on its own: the `oper` -2147483649 rejection, red before the fix.

## TDD Gate Compliance

- Task 1 RED: `check tdd-red-evidence` on the JUnit report returned `RED_EVIDENCE_OK`; the target
  failed on the two exceptions the plan names. The other properties pass on the old code and are
  shown by their flips.
- Task 2 RED: `RED_EVIDENCE_OK`; 8 failed, each because the parser returned a `FeedPayload` where a
  `ParseFailure` was expected. `ecd847d` precedes `76529f7`.

## Deviations from Plan

**1. [Rule 1 - Bug] The printed seed did nothing with `CI` set.** Hypothesis 6.170.27 then loads a
derandomized profile, which wins over `--hypothesis-seed`: seeds 1 and 2 drew the same examples.
`conftest.py` loads a profile with `derandomize=False`, held by one added case. Commit `102b7b5`.

**2. [Rule 2 - Missing critical] A quiet run prints the seed too.** `-q` hides the report header, so
`pytest_terminal_summary` prints the line then. Commit `102b7b5`.

**3. [Rule 1 - Bug] The send property failed on setup time from a cold start.** With no
`.hypothesis/` directory and the property running first, it raised `FailedHealthCheck: Input
generation is slow`, on fixed code too (10 of 10 seeds). The profile suppresses `too_slow` and sets
`deadline=None`; then 10 of 10 passed. Commit `f38b220`.

**4. [Rule 1 - Bug] The send property rarely caught a single missing bound.** With the `oper` upper
bound removed it was red in 4 of 30 seeds. Messages carrying one wild integer, and
`max_examples=500`, made it 30 of 30. Commit `f38b220`.

**5. Property one asserts more than "returns".** It counts exactly one send or one log line per
message; the send property does the same.

## Left for later

- `deferred-items.md`: a non-UTF-8 topic still raises in the adapter's callback, in front of
  `ingest_message`. Outside D-09 and not fixed.
- VER-12 stays Pending: plan 02-09 (real dependencies, D-10) also carries it.
- The dead-letter topic stays in Phase 4.

## Known Stubs

None.

## Self-Check: PASSED

The three created files and this SUMMARY exist; `102b7b5`, `ecd847d`, `76529f7` and `f38b220` are
ancestors of HEAD; the suite (237 passed) and mypy were run again at the end.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-04: the `too_slow` observation (`services/hfp-feed-ingest/conftest.py:16-17`) has no re-checking test and is not marked prose-only.
