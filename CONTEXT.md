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
What actually happened when one Vehicle ran one Trip on one Operating day.
_Avoid_: ride, run

**Operating day**:
The Helsinki calendar date a Journey belongs to, which can differ from the date of its events (a 00:30 departure still belongs to the previous day).
_Avoid_: service day, date

### Reports and measures

**Position report**:
A Vehicle's report of where it is and how Delayed it is, sent about once a second.
_Avoid_: ping, vp, location update

**Arrival**:
A report that a Vehicle reached a Stop on a Journey.
_Avoid_: arr, stop event (that covers both Arrival and Departure)

**Departure**:
A report that a Vehicle left a Stop on a Journey.
_Avoid_: dep

**Delay**:
Seconds a Vehicle is behind its scheduled time. Positive is late, negative is early.
_Avoid_: lateness, offset, dl

**On time**:
A Delay within a set window around zero. The default window is 60 seconds early to 180 seconds late, an assumption and a parameter, not an HSL standard.
_Avoid_: punctual, within tolerance

**Staleness**:
Seconds since the newest accepted Position report in the Feed.
_Avoid_: lag (that means consumer lag), age

**Completeness**:
The share of Trips scheduled to be in progress that have a Journey reporting recently.
_Avoid_: coverage, availability

### What happens to a message

**Rejected**:
A message that failed validation and was set aside, with its reason, for inspection.
_Avoid_: dead letter (the mechanism), poison message (the drill's name), quarantined

**Duplicate**:
A message with the same Vehicle and event time as one already seen. Dropped and counted.
_Avoid_: repeat, replay

**Late**:
A message that arrived after the point past which the platform no longer reorders. Set aside and counted.
_Avoid_: out of order, stale

**Flagged**:
A message that is kept but marked, such as one with missing or out-of-region coordinates.
_Avoid_: dirty, suspect

**Ignored**:
A valid message of an event type outside the platform's scope. Dropped and counted.
_Avoid_: filtered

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
