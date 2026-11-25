#!/usr/bin/env fish
# Record the HSL HFP feed for a fixed time starting at the next HH:MM wall-clock time in Helsinki.
#
#   scripts/feed/capture_hfp_at.fish 08:00 3600 data/hfp-vp-0800.jsonl            # wait, then record 1 h
#   scripts/feed/capture_hfp_at.fish 08:00 3600 data/hfp-vp-0800.jsonl --dry-run  # print the plan only
#
# Progress is a plain-line status file in the recording's directory, capture-<HHMM>.status (so
# data/capture-0800.status for data/hfp-vp-0800.jsonl): state is waiting, recording, finished or
# failed. The recording is the load input for SPIKE-02 (plan 01-13); the status file says whether
# it is complete.

function usage
    echo "usage: capture_hfp_at.fish HH:MM DURATION_SECONDS OUTPUT_PATH [--dry-run]" >&2
end

argparse dry-run -- $argv; or begin
    usage
    exit 2
end
if test (count $argv) -ne 3
    usage
    exit 2
end

set -l hhmm $argv[1]
set -l duration $argv[2]
set -l output $argv[3]

if not string match -qr '^([01][0-9]|2[0-3]):[0-5][0-9]$' -- $hhmm
    echo "HH:MM expected, got '$hhmm'" >&2
    exit 2
end
if not string match -qr '^[1-9][0-9]*$' -- $duration
    echo "a positive whole number of seconds expected, got '$duration'" >&2
    exit 2
end

# The sampler sits beside this script, so a copy of both keeps working wherever it is run from.
set -l here (path dirname (path resolve (status filename))); or exit 1
set -l sampler $here/sample_hfp.py

# Today's HH:MM in Helsinki if still ahead, else tomorrow's. `+ 1 day` is calendar arithmetic in
# that zone, so a daylight-saving change in between does not shift the wall-clock time.
set -l helsinki_today (TZ=Europe/Helsinki date +%F); or exit 1
set -l target (TZ=Europe/Helsinki date -d "$helsinki_today $hhmm" +%s); or exit 1
set -l now (date +%s); or exit 1
if test $target -le $now
    set target (TZ=Europe/Helsinki date -d "$helsinki_today $hhmm + 1 day" +%s); or exit 1
end

set -l start_utc (date -u -d @$target +%Y-%m-%dT%H:%M:%SZ); or exit 1
set -l start_helsinki (TZ=Europe/Helsinki date -d @$target '+%Y-%m-%d %H:%M:%S %Z'); or exit 1

set -l status_file (path dirname $output)/capture-(string replace : '' $hhmm).status
set -l base_lines \
    "planned_start_utc: $start_utc" \
    "planned_start_helsinki: $start_helsinki" \
    "duration_seconds: $duration" \
    "output: $output" \
    "pid: $fish_pid"

if set -q _flag_dry_run
    printf '%s\n' $base_lines "state: waiting"
    exit 0
end

# Write the whole file under a temporary name and move it, so a reader never sees half of one.
function write_status -V base_lines -V status_file
    set -l tmp $status_file.tmp
    printf '%s\n' $base_lines "state: $argv[1]" $argv[2..-1] >$tmp; or return 1
    mv $tmp $status_file
end

mkdir -p (path dirname $output); or exit 1
write_status waiting; or exit 1

# Wake at least every 30 s and compare the wall clock, so a host sleep ends the wait late by
# seconds, not by the length of the sleep.
while true
    set -l remaining (math "$target - "(date +%s))
    if test $remaining -le 0
        break
    end
    if test $remaining -gt 30
        set remaining 30
    end
    sleep $remaining
end

write_status recording "recording_started_utc: "(date -u +%Y-%m-%dT%H:%M:%SZ); or exit 1
uv run $sampler -t vp -n 0 -s $duration -o $output
set -l sampler_status $status
set -l finished_utc (date -u +%Y-%m-%dT%H:%M:%SZ)

if test $sampler_status -ne 0
    write_status failed "sampler_exit_code: $sampler_status" "finished_utc: $finished_utc"
    exit 1
end
# No `| string trim` here: it exits 1 when it has nothing to trim, which `or` would read as a
# failed count. GNU wc prints the bare number for a redirected file.
set -l lines (wc -l <$output)
if test $status -ne 0
    write_status failed "line_count_failed: $output" "finished_utc: $finished_utc"
    exit 1
end
write_status finished "lines: $lines" "finished_utc: $finished_utc"
