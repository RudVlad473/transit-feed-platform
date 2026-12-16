# Phase 05.1 deferred items

- 05.1-02: `services/hfp-feed-ingest/pyproject.toml` gives "testcontainers 4.15.0 ships no py.typed marker" as the
  reason for its `testcontainers.*` mypy override, but the installed 4.15.0 lists `testcontainers/py.typed`. The
  override looks unneeded (the processor and `shared/container-fixtures/python` pass mypy strict without one); not tried on the
  ingest. Plans 05.1-04 and 05.1-05 edit that file.
- 05.1-05: two ingest integration modules read log lines inline much as the processor's `parse_logged_events`
  does (`tests/integration/test_feed_switch_integration.py`, `FeedSwitchDriver.logged`;
  `tests/integration/test_service_integration.py`, the startup output case). Both skip lines that do not start with
  `{` and keep one event. They are not in RESEARCH's candidate table and were not compared under X-07 or moved.
