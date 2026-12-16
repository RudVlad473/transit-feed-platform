# Phase 05.1 deferred items

- 05.1-02: `services/hfp-feed-ingest/pyproject.toml` gives "testcontainers 4.15.0 ships no py.typed marker" as the
  reason for its `testcontainers.*` mypy override, but the installed 4.15.0 lists `testcontainers/py.typed`. The
  override looks unneeded (the processor and `shared/container-fixtures/python` pass mypy strict without one); not tried on the
  ingest. Plans 05.1-04 and 05.1-05 edit that file.
- 05.1-05: two ingest integration modules read log lines inline much as the processor's `parse_logged_events`
  does (`tests/integration/test_feed_switch_integration.py`, `FeedSwitchDriver.logged`;
  `tests/integration/test_service_integration.py`, the startup output case). Both skip lines that do not start with
  `{` and keep one event. They are not in RESEARCH's candidate table and were not compared under X-07 or moved.
- 05.1-08 (from 05.1-07): no case holds which log callback `__main__` passes to which `KeyedProducer` parameter.
  Measured with `on_delivery_failed=log_full_queue` as a scratch edit: `mypy` found no issue and the 316 default cases
  passed. Only ruff failed (F401, `log_failed_delivery` imported but unused), which it would not if the import went
  with the edit. The integration suite was not run on the edit. Closing it needs a case that runs the service's own
  wiring into a failed delivery.
- 05.1-08: `create_event_log` in `adapters/outbound/tests/event_log_samples.py` passes `do_nothing` for `on_produced`
  and `on_delivered` where a case does not ask about them. The `EP-01` adapter-callback override's Scope does not name
  that file. It was not widened; the user can settle it when confirming the repoint.
- 05.1-12, for the user: both `__main__` modules turn SIGTERM into a `threading.Event` with the same handler. No shared
  unit is named for process shutdown, so sharing it needs a new workspace member. Left in both.
- 05.1-12, for the user: both `settings.py` files default `vehicle_position_topic` and `stop_event_topic` to the same
  names. A constant in `event_log_client` breaks the ingest's "the core imports no transport library" (tried with a
  scratch import), since its core imports `settings.py`. A Python constant would not be the only copy either:
  `console-server` (the stop-event name), the `KafkaTopic` resources and the deploy kustomizations hold the names too.
  The processor's deployment sets both by environment variable; the ingest's sets only `VEHICLE_POSITION_TOPIC`, so
  its stop-event topic name is the `settings.py` default. Left in both.
