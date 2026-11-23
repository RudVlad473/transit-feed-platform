# A Vehicle is identified by its owning Operator plus its vehicle number

Status: proposed. The Feed has two operator values: the topic's, and the payload's `oper`, and they differ in 15% of messages. We identify a Vehicle by the owner (`oper`) plus the vehicle number, and treat the topic's operator as the Journey's Operating contractor. This rests on HSL's definitions as remembered, not read: the Digitransit docs page was unreachable on 2026-11-23 (Cloudflare block). Read the definitions before the schema and the Kafka key are fixed, because both are one-way doors.
