# `cluster.fish live-feed on <minutes> | off`. Source this file after state.fish, tunnel.fish and
# feed_flag.fish; it is not run.
#
# `on` puts nonprod on HSL's live feed for 1 to 1500 minutes. It holds the cluster lock while it works,
# so the feed never turns on under a test run or a deploy, arms the off-timer first and only then writes
# the flag on, and waits until the ingest's log names HSL's broker. A second `on` counts its minutes
# from now and replaces the timer. When the timer cannot be armed it writes the flag off instead.
#
# `off` writes the flag off, removes the off-timer and waits until the ingest's log names the test
# broker. It takes no lock: ending the live feed must work while a deploy or an upkeep holds it. A write
# that fails leaves an armed timer in place. Without the lock, an `off` run while an `on` is still
# working can remove the timer and leave the flag on.
#
# The status is 0 when every step was done, 1 when one was not or the lock refused `on`, 2 for bad
# usage.
#
# The off-timer is the transient unit hsl-live-feed-off of the server's systemd. It writes the flag off
# with nothing running on this machine, and tries again until the write succeeds:
#
#   ssh netcup-hsl systemctl list-timers hsl-live-feed-off.timer
#   ssh netcup-hsl journalctl -u hsl-live-feed-off
#
# A reboot of the server drops the timer and leaves the flag as it was.
#
# Tried against nonprod with the flag off throughout: the timer's write with no session attached, and
# with the flag service at 0 replicas when it fired (failed, ran again, succeeded once it was back), a
# second arming over an armed one, `off` with the lock held, `off` with no cluster to reach, `on` with
# no cluster to reach (timer armed, then fired), `on` with no SSH for the timer (no write of `on`), `on`
# with the lock held, the wait for HSL's broker with the flag off (failed at its limit).
# Not tried: an `on` that reaches the flag service, a write that turns a flag that is on off, a reboot
# of the server with a timer armed.

set -g cluster_live_feed_off_unit hsl-live-feed-off
set -g cluster_broker_switch_limit 30
set -g cluster_live_feed_ssh_limit 30

# Arm the off-timer, in place of an armed one, and print the time it fires, by the server's clock.
# Usage: arm_live_feed_off <minutes>
function arm_live_feed_off --argument-names minutes
    # The body travels inside the unit, so no file is left on the server.
    set -l body (print_live_feed_flag off); or return 1
    set -l encoded (printf '%s\n' $body | base64 -w0); or return 1
    set -l seconds (math "$minutes * 60"); or return 1
    # --collect: a failed unit would keep the name taken. AccuracySec: a timer may fire a minute late
    # otherwise. Restart: the flag service may be down when the time comes, for example during a deploy.
    # TimeoutStartSec: a oneshot unit has no limit of its own, and a hung call would never be tried again.
    set -l arm systemd-run --quiet --collect --unit=$cluster_live_feed_off_unit \
        --on-active=$seconds --timer-property=AccuracySec=1s \
        --property=Type=oneshot --property=Restart=on-failure --property=RestartSec=30 \
        --property=TimeoutStartSec=60 \
        --property=StandardInput=data --property=StandardInputData=$encoded \
        -- /usr/bin/docker exec -i k3d-hsl-server-0 kubectl replace --raw $cluster_flag_api -f -
    # A unit name that is loaded is refused, so the old timer goes first. -n: `timeout` puts ssh in a
    # background process group, where a key pressed at the terminal stops it, and fish then reports status
    # 0 for a call that did not finish (seen 2026-12-24, fish 4.2.1, no connection sharing; no test).
    timeout $cluster_live_feed_ssh_limit ssh -n -o BatchMode=yes $cluster_host \
        "systemctl stop '$cluster_live_feed_off_unit.*' && $arm && date -u -d '+$seconds seconds' '+%F %T UTC'"
end

# The pattern covers a unit that is between two tries, and ends with 0 when nothing is armed.
function disarm_live_feed_off
    timeout $cluster_live_feed_ssh_limit ssh -n -o BatchMode=yes $cluster_host \
        "systemctl stop '$cluster_live_feed_off_unit.*'"
end

# The ingest polls the flag and keeps its broker when it cannot read it (ADR-tech-0019), so a flag
# that is off does not prove that the feed is. Usage: wait_ingest_broker <on|off>
function wait_ingest_broker --argument-names flag
    set -l deadline (math (date +%s) + $cluster_broker_switch_limit)
    while test (date +%s) -lt $deadline
        ingest_names_broker $flag 2>/dev/null; and return 0
        sleep 1
    end
    ingest_names_broker $flag
end

# Usage: cluster_live_feed on <minutes> | off
function cluster_live_feed --argument-names action minutes
    if test $action = on
        turn_live_feed_on $minutes
    else
        turn_live_feed_off
    end
end

function turn_live_feed_on --argument-names minutes
    hold_cluster_lock $cluster_cli live-feed on $minutes
    tunnel_open; or exit 1

    # The printed time is the proof that the arming ran to its end, so no time counts as not armed.
    set -l off_at (arm_live_feed_off $minutes)
    if test $status -ne 0; or test -z "$off_at"
        echo "the off-timer on $cluster_host could not be armed, so live-feed is not turned on" >&2
        # An earlier timer may be stopped by now, and a feed that was on would have no end.
        if write_live_feed_flag off
            echo "live-feed is written off, in case it was on" >&2
        else
            echo "live-feed could not be written off either, so it is as it was; run mise run nonprod:live-feed off" >&2
        end
        exit 1
    end
    echo "      live-feed goes off at $off_at"

    write_live_feed_flag on; or begin
        echo "the write of live-feed on failed, and may have arrived all the same, so the off-timer stays armed for $off_at; end it now with mise run nonprod:live-feed off" >&2
        exit 1
    end
    wait_ingest_broker on; or begin
        echo "live-feed is on until $off_at, though the ingest does not name HSL's broker; end it now with mise run nonprod:live-feed off" >&2
        exit 1
    end
    echo "nonprod reads HSL's live feed until $off_at; mise run nonprod:live-feed off ends it earlier"
end

function turn_live_feed_off
    tunnel_open; or exit 1
    write_live_feed_flag off; or begin
        echo "live-feed was not written off; an armed off-timer stays armed. Run mise run nonprod:live-feed off again" >&2
        exit 1
    end
    set -l result 0
    disarm_live_feed_off; or begin
        echo "live-feed is off, but the off-timer on $cluster_host could not be removed; run mise run nonprod:live-feed off again" >&2
        set result 1
    end
    wait_ingest_broker off; or set result 1
    exit $result
end
