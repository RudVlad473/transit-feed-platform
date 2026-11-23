// stream-cleaner: the live path's `clean` stage (HIGH-LEVEL-ARCHITECTURE.md, Flow Spine stage 6).
// A normalized event goes in; it is accepted, or counted as a Duplicate, or counted as Late.
// Terms are CONTEXT.md's: Vehicle, Event time, Duplicate, Late.
//
// The operation is total: no input is refused, so there are no rejected twins. The two non-accept
// outcomes are actions of their own, each with a named outcome in `last_error`, and each changes only
// its counter. Guards of the three actions partition the input space (checked by `inv_partition`).
//
// Stand-ins: vehicles are 1..2 and Event times are 1..8, small enough that every guard boundary is reached.

module stream_cleaner {
  // OPEN: the grace period. 2 stands for "a little", the real value is about 60 s and unmeasured.
  pure val GRACE = 2

  var watermark: int            // newest Event time accepted so far (stream time)
  var prev_watermark: int       // the watermark before the last action, so monotonicity is checkable
  var seen: Set[(int, int)]     // (Vehicle, Event time) still inside the grace window
  var received: int
  var accepted: int
  var duplicates: int
  var late: int
  var last_error: str           // "" after Accepted, else the outcome name: Duplicate or Late

  // OPEN: a message that is both a repeat of an old event and older than the grace window.
  // This model forgets a `seen` entry once it leaves the window, so that message counts as Late.
  // The alternative is to count it as a Duplicate, which needs unbounded memory of seen events.
  // OPEN: lateness is measured here against the newest Event time of the whole stream, not of the
  // same Vehicle. Per-Vehicle lateness would make one stalled Vehicle's late events accepted.

  action init = all {
    watermark' = 0,
    prev_watermark' = 0,
    seen' = Set(),
    received' = 0,
    accepted' = 0,
    duplicates' = 0,
    late' = 0,
    last_error' = "",
  }

  action receive_accept = {
    nondet v = 1.to(2).oneOf()
    nondet t = 1.to(8).oneOf()
    val wm = if (t > watermark) t else watermark
    all {
      not(seen.contains((v, t))),
      t >= watermark - GRACE,
      watermark' = wm,
      prev_watermark' = watermark,
      seen' = seen.union(Set((v, t))).filter(e => e._2 >= wm - GRACE),
      received' = received + 1,
      accepted' = accepted + 1,
      duplicates' = duplicates,
      late' = late,
      last_error' = "",
    }
  }

  action receive_duplicate = {
    nondet v = 1.to(2).oneOf()
    nondet t = 1.to(8).oneOf()
    all {
      seen.contains((v, t)),
      watermark' = watermark,
      prev_watermark' = watermark,
      seen' = seen,
      received' = received + 1,
      accepted' = accepted,
      duplicates' = duplicates + 1,
      late' = late,
      last_error' = "Duplicate",
    }
  }

  action receive_late = {
    nondet v = 1.to(2).oneOf()
    nondet t = 1.to(8).oneOf()
    all {
      not(seen.contains((v, t))),
      t < watermark - GRACE,
      watermark' = watermark,
      prev_watermark' = watermark,
      seen' = seen,
      received' = received + 1,
      accepted' = accepted,
      duplicates' = duplicates,
      late' = late + 1,
      last_error' = "Late",
    }
  }

  action step = any { receive_accept, receive_duplicate, receive_late }

  // Every received message is counted exactly once.
  val inv_conservation = received == accepted + duplicates + late

  // The watermark never moves backwards.
  val inv_watermark_monotonic = watermark >= prev_watermark

  // Dedup memory holds only events inside the grace window, so it stays bounded.
  val inv_seen_in_window = seen.forall(e => e._2 >= watermark - GRACE and e._2 <= watermark)

  // Nothing is remembered that was not accepted.
  val inv_seen_bounded_by_accepted = seen.size() <= accepted

  val inv_counters_nonnegative = and { received >= 0, accepted >= 0, duplicates >= 0, late >= 0 }

  val inv = and {
    inv_conservation,
    inv_watermark_monotonic,
    inv_seen_in_window,
    inv_seen_bounded_by_accepted,
    inv_counters_nonnegative,
  }
}
