#!/usr/bin/env fish
# Run one command with its whole output in build/<log-name>.log and print only what a session needs:
# memory and load before, then the exit status, the seconds and the log's last FAIL lines after.
#
#   mise run dev:log-command <log-name> -- <command>
#   fish scripts/dev/log_command.fish <log-name> [--] <command...>
#
# mise drops the first `--`, so it is optional here. Exit status is the command's own. A failed run
# with no FAIL line shows the log's last 15 lines (Playwright marks failures with no `FAIL`).
# Tried first (Constitution Section 5): gate.fish's step lines (a status per step, no elapsed time,
# only its own steps), fish's `time` (elapsed only), `tee` (the log only), and moreutils' `chronic`
# (not installed; a new tool needs the user's approval).

set -l name $argv[1]
set -l cmd $argv[2..-1]
test "$cmd[1]" = --; and set -e cmd[1]
if not string match -qr '^[A-Za-z0-9][A-Za-z0-9._-]*$' -- "$name"; or test (count $cmd) -eq 0
    echo "usage: log_command.fish <log-name> [--] <command...>   (log-name: letters, digits, . _ -)" >&2
    exit 2
end

set -l root (git rev-parse --show-toplevel); or exit 1
mkdir -p $root/build; or exit 1
set -l log $root/build/$name.log

echo (free -m | string match -r '^Mem:.*' | string replace -ra '\s+' ' ') load (string split ' ' (cat /proc/loadavg))[1..3]

set -l started (date +%s.%N)
$cmd >$log 2>&1
set -l code $status
set -l seconds (printf '%.1f' (math (date +%s.%N) - $started))

echo "exit $code after $seconds s, log $log"
set -l fails (string match '*FAIL*' <$log | tail -n 20)
if test (count $fails) -gt 0
    printf '%s\n' $fails
else if test $code -ne 0
    echo "no FAIL line in the log; its last 15 lines:"
    tail -n 15 $log
end
exit $code
