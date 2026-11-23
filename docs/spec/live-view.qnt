// live-view: the console server's picture of the Live lane (HIGH-LEVEL-ARCHITECTURE.md, Flow Spine
// stage 9). It holds which Vehicles the map shows and whether the Staleness banner is up.
// Terms are CONTEXT.md's: Vehicle, Position report, Ingest time, Staleness.
//
// Contract with the cleaner: the view receives only reports the cleaner accepted. A Duplicate never
// reaches it, so a Vehicle repeating a frozen report is not refreshed and ages out (the 5C finding).
// No operation can be refused, so there are no rejected twins and no `last_error`.
//
// Checked by typecheck and simulation only. `--verify` (Apalache) timed out at 400 s on the first
// bounds and at 300 s on smaller ones (horizon 6, limits 2 and 3), so `Talos: FAIL` for that check.
// Do not read this spec as model-checked.
//
// Stand-ins: vehicles are 1..2, time moves in whole ticks and stops at HORIZON. The horizon is a bound
// of the model, not of the product: it keeps the model checker's search finite.

module live_view {
  // DECIDED (2026-11-23, user): a Vehicle leaves the map 30 s after its last accepted report, measured by
  // Ingest time so a wrong vehicle clock cannot keep it there. 30 s is an assumption (about 3x the longest
  // gap seen in one sample) to be tuned from a measured day. The model uses 2 ticks to stay checkable.
  pure val VEHICLE_STALE_AFTER = 2

  // DECIDED (2026-11-23, user): the banner goes up after 10 s without any accepted message. An assumption
  // equal to the consumer-lag target. The model uses 3 ticks.
  pure val FEED_STALE_AFTER = 3

  pure val HORIZON = 6

  var now: int
  var shown: Set[int]        // Vehicles the map shows
  var stamp: int -> int      // Vehicle -> Ingest time of its last accepted report (meaningful while shown)
  var feed_last: int         // Ingest time of the newest accepted message of any Vehicle
  var banner: bool           // the Staleness banner is up

  action init = all {
    now' = 0,
    shown' = Set(),
    stamp' = 1.to(2).mapBy(v => 0),
    feed_last' = 0,
    banner' = false,
  }

  // An accepted Position report arrives: the Vehicle is shown, stamped with the current time.
  action report = {
    nondet v = 1.to(2).oneOf()
    all {
      now' = now,
      shown' = shown.union(Set(v)),
      stamp' = stamp.put(v, now),
      feed_last' = now,
      banner' = false,
    }
  }

  // Time passes. Vehicles older than the limit leave the map, and the banner follows the feed.
  action tick = {
    val t = now + 1
    all {
      now < HORIZON,
      now' = t,
      shown' = shown.filter(v => t - stamp.get(v) <= VEHICLE_STALE_AFTER),
      stamp' = stamp,
      feed_last' = feed_last,
      banner' = t - feed_last > FEED_STALE_AFTER,
    }
  }

  action step = any { report, tick }

  // A shown Vehicle is never older than the limit: a frozen Vehicle cannot stay on the map.
  val inv_shown_is_fresh = shown.forall(v => now - stamp.get(v) <= VEHICLE_STALE_AFTER)

  // Report times are never in the future.
  val inv_times_not_in_future = and {
    feed_last <= now,
    shown.forall(v => stamp.get(v) <= now),
  }

  // The banner is up exactly when the feed has been silent too long.
  val inv_banner_matches_feed = banner == (now - feed_last > FEED_STALE_AFTER)

  // The feed's newest time is at least as new as any shown Vehicle's.
  val inv_feed_covers_vehicles = shown.forall(v => stamp.get(v) <= feed_last)

  val inv = and {
    inv_shown_is_fresh,
    inv_times_not_in_future,
    inv_banner_matches_feed,
    inv_feed_covers_vehicles,
  }
}
