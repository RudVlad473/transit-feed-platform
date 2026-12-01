# Phase 01.1 deferred items

Out-of-scope findings logged by executors; not fixed in the plan that found them.

## From plan 01.1-05

- **`VehicleStreamBroadcaster` cannot start again after `stop()`.** `stop()` calls `scheduler.shutdown()` and `sendExecutor.shutdown()`, so a second `start()` throws `RejectedExecutionException` at `scheduleWithFixedDelay`. Spring's `SmartLifecycle` contract allows a restart, and Spring 7.1's test-context pausing exercised it: `VehicleStreamControllerTest` and `ManagementEndpointsTest` failed with `initializationError` in three of four `./gradlew :console-server:check` runs, by random class order. Plan 05 only worked around it in test configuration (`src/test/resources/spring.properties`, `spring.test.context.cache.pause=never`). The production class is unchanged; making it restartable (create the executors in `start()`, or make `stop()` final and say so) is a separate decision.
