# `cluster.fish live-feed off`. Source this file after state.fish, tunnel.fish and feed_flag.fish; it is
# not run.
#
# Writes the flag `live-feed` off, removes the off-timer on the server and waits until the ingest's log
# names the test broker. It takes no lock: ending the live feed must work while a deploy, or an upkeep
# of three hours, holds it. The status is 0 when all three were done, 1 when one was not, 2 for bad
# usage. A write that fails leaves an armed timer in place.
#
# The off-timer is the transient unit hsl-live-feed-off of the server's systemd. It writes the flag off
# with nothing running on this machine, and tries again every 30 s until the write succeeds:
#
#   ssh netcup-hsl systemctl list-timers hsl-live-feed-off.timer
#   ssh netcup-hsl journalctl -u hsl-live-feed-off
#
# A reboot of the server drops the timer and leaves the flag as it was.
#
# Tried against nonprod with the flag off throughout: the timer's write with no session attached, and
# with the flag service at 0 replicas when it fired (failed, ran again, succeeded once it was back), a
# second arming over an armed one, `off` with the lock held, `off` with no cluster to reach.
# Not tried: a write that turns a flag that is on off, a reboot of the server with a timer armed.

set -g cluster_live_feed_off_unit hsl-live-feed-off
set -g cluster_broker_switch_limit 30
# The limit of one SSH call that arms or removes the timer.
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
    # background process group, where reading the terminal stops it, and fish then reports status 0.
    timeout $cluster_live_feed_ssh_limit ssh -n -o BatchMode=yes $cluster_host \
        "systemctl stop '$cluster_live_feed_off_unit.*' && $arm && date -u -d '+$seconds seconds' '+%F %T UTC'"
end

# The pattern covers a unit that is between two tries, and ends with 0 when nothing is armed.
function disarm_live_feed_off
    timeout $cluster_live_feed_ssh_limit ssh -n -o BatchMode=yes $cluster_host \
        "systemctl stop '$cluster_live_feed_off_unit.*'"
end

# The ingest reads the flag every 3 s and keeps its broker when it cannot read it (ADR-tech-0019), so
# a flag that is off does not prove that the feed is. Usage: wait_ingest_broker <on|off>
function wait_ingest_broker --argument-names flag
    set -l deadline (math (date +%s) + $cluster_broker_switch_limit)
    while test (date +%s) -lt $deadline
        ingest_names_broker $flag 2>/dev/null; and return 0
        sleep 1
    end
    ingest_names_broker $flag
end

# Usage: cluster_live_feed off
function cluster_live_feed --argument-names action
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
