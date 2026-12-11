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
# covers flakes only. yq (pinned in mise.toml) over the JSON reporter is the existing tool; this only
# asks it the question. Titles are compared in fish, because yq 4.54.1's == reads * as a wildcard.

if test (count $argv) -lt 2
    echo "usage: check_browser_report.fish <report.json> <title>..." >&2
    exit 2
end
set -l report $argv[1]

if not test -f $report
    echo "check_browser_report: no report at $report" >&2
    exit 2
end
# One "<status><tab><title>" line for each test, wherever its spec sits in the nested suites.
set -l every_test (yq -p json -o json -r '
    .suites[] | .. | select(tag == "!!map" and has("specs"))
    | .specs[] | .title as $title | .tests[] | .status + "\t" + $title' $report)
or begin
    echo "check_browser_report: $report is not a JSON report" >&2
    exit 2
end
if test (count $every_test) -eq 0
    echo "check_browser_report: $report holds no test" >&2
    exit 2
end

set -l failed 0
for title in $argv[2..-1]
    set -l found
    for line in $every_test
        set -l fields (string split -m 1 \t -- $line)
        if test "$fields[2]" = "$title"
            set -a found $fields[1]
        end
    end
    if test (count $found) -eq 0
        set found absent
    end
    for outcome in $found
        echo "$outcome: $title"
        test $outcome = expected; or set failed 1
    end
end
exit $failed
