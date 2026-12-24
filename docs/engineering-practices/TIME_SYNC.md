# Time synchronization

How the platform's clocks agree, what notices when they do not, and what to do then.

## Source of truth

netcup-hsl runs `systemd-timesyncd` against the Debian NTP pool. This comes with the server's operating system; the
repository does not configure it. Both clusters' nodes and pods read the host's kernel clock.

## Clocks outside the server

| Clock | Guard |
| --- | --- |
| The developer's machine, which stamps the test publisher's reports | `mise run nonprod:run` refuses when it is more than 2 s from the server's (`scripts/cluster/lifecycle/run.fish`) |
| A visitor's browser | the page reads `/api/v1/server-time` and corrects its latency figures by the offset |
| A vehicle, which sets a report's Event time | none: an age below 0 is recorded as 0 and counted in `stage_age_clamped_total` |

The SLI `ingest_to_console_seconds` compares two readings of the server's clock only.

## Detection

The `timex` collector of `node-exporter` reads the clock, and Prometheus evaluates the group `host-clock` of
`deploy/base/prometheus/rules.yml`. The alerts show on Prometheus's `/alerts` page. **Nothing delivers them to
anybody.** They cannot tell that the time source itself is wrong: every value is relative to that source.

`HostClockOffsetHigh` fires when the offset the kernel is still slewing out stays above 0.1 s. `systemd-timesyncd`
steps an offset above 0.4 s at once instead of slewing it, and the kernel holds the value within 0.5 s, so **a step of
0.4 s or more does not show in this metric.**

## Mitigation

All commands run on the server. Start with `timedatectl timesync-status` and `journalctl -u systemd-timesyncd -n 50`.

| Alert | Likely cause | Do |
| --- | --- | --- |
| `HostClockNotSynchronized` | the daemon is stopped, or has not reached a server since boot | `systemctl status systemd-timesyncd`, then `sudo systemctl restart systemd-timesyncd` |
| `HostClockSyncStale` | the pool is unreachable (outbound UDP 123, DNS) or the daemon hangs | check the journal for timeouts, then restart the daemon |
| `HostClockOffsetHigh` | an offset above 0.1 s that does not shrink: a bad pool server, or a clock that keeps drifting | restart the daemon, which picks a server again |
| `HostClockUnobserved` | the `node-exporter` pod or its scrape is down | `kubectl -n hsl-platform get pods`; this says nothing about the clock itself |

After a fix, `timedatectl` must show `System clock synchronized: yes` and the alert must clear.

Records written while the clock was wrong keep their wrong Ingest time; nothing rewrites them. Note the window, from
the alert's start to its end, beside any reading or test result taken in it.
