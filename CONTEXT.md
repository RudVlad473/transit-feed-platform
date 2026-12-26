# HSL transit event platform

A platform that turns Helsinki Regional Transport's public live feed of vehicle reports into a governed event stream, a live map and, later, a queryable history for network planners.

## Language

### The feed and the timetable

**Feed**:
HSL's live public stream of reports from vehicles.
_Avoid_: stream, firehose

**Timetable**:
HSL's published schedule of Routes, Trips and Stops. Read-only reference data.
_Avoid_: GTFS (that is its file format, not the concept), schedule data

**Operator**:
A transit company that owns vehicles or runs Journeys for HSL.
_Avoid_: company, carrier

**Operating contractor**:
The Operator running a particular Journey, which may differ from the Operator that owns the Vehicle.
_Avoid_: trip operator

**Vehicle**:
One physical bus, tram, train, metro train or ferry, identified by its owning Operator plus its vehicle number.
_Avoid_: bus (unless the mode is bus), unit

**Mode**:
The kind of Vehicle: bus, tram, train, metro, ferry.
_Avoid_: type, vehicle type

**Stop**:
A place where Vehicles pick up or set down passengers, as listed in the Timetable.
_Avoid_: station, platform

### Routes and runs

**Route**:
A named service in the Timetable that Vehicles run along, identified by its route id.
_Avoid_: line

**Designation**:
The public label of a Route that passengers and Planners recognise (for example "7").
_Avoid_: route number, route name

**Direction**:
Which of a Route's two ways of travel a Trip runs, 0 or 1.
_Avoid_: dir

**Trip**:
One scheduled run of a Route in one Direction at a set time, as listed in the Timetable. It exists before any Vehicle moves.
_Avoid_: run, service, schedule entry

**Journey**:
What actually happened when one Vehicle ran one Trip on one Operating day. The platform does not infer when one starts or ends: a report names its Journey, and that is taken as true.
_Avoid_: ride, run

**Operating day**:
The Helsinki calendar date a Journey belongs to, which can differ from the date of its events (a 00:30 departure still belongs to the previous day).
_Avoid_: service day, date

### Reports and measures

**Position report**:
A Vehicle's report of where it is and how Delayed it is, sent about once a second.
_Avoid_: ping, vp, location update

**Arrival**:
A report that a Vehicle arrived at a passenger Stop on a Journey (`ars` in the Feed). The Feed's `arr` means only that the Vehicle entered the Stop's radius, which a Vehicle passing the Stop also does.
_Avoid_: arr (entering the radius, not an Arrival), stop event (that also covers Departure)

**Departure**:
A report that a Vehicle left a Stop's radius on a Journey (`dep` in the Feed), which can come after it actually pulled away.
_Avoid_: dep

**Halt**:
A Vehicle standing at a passenger Stop, from its Arrival until its Departure or until it moves more than about 20 m from where it arrived, whichever comes first. A standstill anywhere else is not a Halt.
_Avoid_: stop, dwell

**Delay**:
Seconds a Vehicle is behind its scheduled time. Positive is late, negative is early. Sometimes unknown (always for metro); unknown is never zero and is left out of every Delay aggregate.
_Avoid_: lateness, offset, dl

**Event time**:
When a message says it happened, by the Vehicle's own clock.
_Avoid_: timestamp, tst

**Ingest time**:
When the platform received a message, by the platform's own clock.
_Avoid_: arrival time (that is the Arrival report), receive time

**On time**:
A Delay within a set window around zero. The default window is 60 seconds early to 180 seconds late, an assumption and a parameter, not an HSL standard.
_Avoid_: punctual, within tolerance

**Staleness**:
Seconds since the newest accepted message in the Feed was received, by Ingest time, so a Vehicle with a wrong clock cannot make a dead Feed look fresh.
_Avoid_: lag (that means consumer lag), age

**Vehicle age**:
Seconds since a Vehicle's newest accepted Position report was received, by Ingest time. A Vehicle that is too old leaves the live map instead of showing as live.
_Avoid_: staleness (that is the whole Feed)

**Stage age**:
Seconds from a Position report's Event time to the moment it reaches a named stage (ingest receipt, after the Kafka produce, console-server receipt). A reading of one stage, not of the whole Feed.
_Avoid_: lag (that means consumer lag), staleness (that is the whole Feed)

**Completeness**:
The share of Trips scheduled to be in progress that have a Journey reporting recently.
_Avoid_: coverage, availability

### What happens to a message

**Rejected**:
A message that was expected to work and is broken: it failed validation and was set aside in `hfp.dlq.v1` for inspection, with its reason (invalid topic, payload too large, JSON decode error, missing wrapper or invalid payload). A Delay beyond the bound does not make a message Rejected; the Delay is recorded as unknown.
_Avoid_: dead letter (the mechanism), poison message (the drill's name), quarantined

**Duplicate**:
A message with the same Vehicle and Event time as one already seen, whatever the cause (re-delivery, or a Vehicle repeating a report with an unchanged Event time; the cause is not established). Dropped and counted.
_Avoid_: repeat, replay

**Late**:
A message older than the grace window, measured against the newest Event time in the whole Feed. Set aside and counted. A repeat of an event that has left the window is Late, not a Duplicate.
_Avoid_: out of order, stale

**Flagged**:
A message that is kept but marked with a reason, such as missing or out-of-region coordinates, or a Journey whose Trip cannot be matched ("unmatched trip") or matches more than one ("ambiguous trip"). A Trip is never guessed. Flagged Journeys stay on the live map but are left out of route-level metrics and Completeness.
_Avoid_: dirty, suspect

**Ignored**:
A message the platform does not take: an HFP event type other than `vp`, `arr`, `ars` and `dep`, or a Mode it does not map (`ubus`, `robot`). Dropped and counted, never in `hfp.dlq.v1`.
_Avoid_: filtered

### Looking back

**Time cursor**:
The one setting of the console that says which moment the map shows: now, as it happens (live), or a Past moment.
_Avoid_: scrubber, time travel, playhead (that is the clock the trails are drawn by)

**Past moment**:
An earlier instant that the Time cursor is set to. The map then shows the picture as it was, which does not change until the Time cursor moves.
_Avoid_: timestamp, snapshot (that is the message that answers for a Past moment)

**Recording gap**:
A stretch of the recorded history, longer than 60 seconds, in which no report was ingested, so nothing is known about the Vehicles then.
_Avoid_: outage, hole, downtime

### How the platform is organised

**Lane**:
A separation of data. The **Live lane** holds real Feed data. The **Drill lane** holds deliberately injected faults and never reaches the Live lane.
_Avoid_: sandbox, environment

**Path**:
A way of processing the Live lane. The **Live path** answers within seconds. The **Historical path** keeps data and answers questions later.
_Avoid_: pipeline (too general), stream (a Path may be batch)

**Drill**:
A deliberate fault injected into the Drill lane to show the platform absorbing it.
_Avoid_: chaos test, fault test

**Replay**:
Recomputing a past period from the recorded Feed messages so that the result is identical to the original.
_Avoid_: reprocess, rerun

**Planner**:
The person who retimes schedules and uses the console, to find where and when a Route runs late.
_Avoid_: user, analyst

## Not yet in the language

Segment, Bottleneck, Bunching, Alert and Controller are deliberately absent: nothing in the first release uses them. Define each when the work that needs it starts.
