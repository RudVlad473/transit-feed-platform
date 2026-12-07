#!/usr/bin/env fish
# Whether every named browser test ran and passed. Playwright exits 0 over a skipped test.
#
#   fish scripts/checks/check_browser_report.fish <report.json> <title>...
#
# The report is what Playwright's JSON reporter writes. A title is matched whole and exactly,
# wherever its spec sits in the nested suites. Prints "<status>: <title>" for each test under a
# named title, or "absent: <title>".
#
# Exit status 0 when every one is expected; 1 when a title is absent, or skipped, unexpected or
# flaky; 2 when there is nothing to check: no title named, or a report that is missing, is not JSON
# or holds no test.
#
# Tried first: Playwright's forbidOnly refuses `.only` and not a skip, and --fail-on-flaky-tests
# covers flakes only. jq over the JSON reporter is the existing tool; this only asks it the question.

if test (count $argv) -lt 2
    echo "usage: check_browser_report.fish <report.json> <title>..." >&2
    exit 2
end
set -l report $argv[1]
set -l specs 'def specs: .specs[]?, (.suites[]? | specs); .suites[]? | specs'

if not test -f $report
    echo "check_browser_report: no report at $report" >&2
    exit 2
end
set -l every_status (jq -r "$specs | .tests[].status" $report)
or begin
    echo "check_browser_report: $report is not a JSON report" >&2
    exit 2
end
if test (count $every_status) -eq 0
    echo "check_browser_report: $report holds no test" >&2
    exit 2
end

set -l failed 0
for title in $argv[2..-1]
    set -l found (jq -r --arg title $title "$specs | select(.title == \$title) | .tests[].status" $report)
    or exit 2
    if test (count $found) -eq 0
        set found absent
    end
    for outcome in $found
        echo "$outcome: $title"
        test $outcome = expected; or set failed 1
    end
end
exit $failed
