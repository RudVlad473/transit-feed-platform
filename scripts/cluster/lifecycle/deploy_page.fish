# `cluster.fish deploy-page`. Source this file after command_line.fish and scripts/checks/secret_scan.fish; it is not
# run. The caller's directory is the repository root.
#
# Puts the last commit's console page on nonprod's Vercel address: pushes HEAD's files to the branch console-nonprod
# in a commit of their own, which Vercel builds, and waits until the address serves that commit, read from the
# page's meta tag `commit`. It deploys no server and releases nothing: the branch it pushes to is written here and no
# argument reaches it. It takes no cluster lock and needs no tunnel.
#
# HEAD itself is never pushed: Vercel built nothing for a push of console-prod to a commit that prod's project had
# already skipped on console-nonprod (2026-12-27), and prod's page moves to the released commit by such a push.
#
# Refuses, with status 1 and nothing pushed, while a file the page is built from has an uncommitted change, or while
# the gate's secret scan finds something in the commits origin/main lacks, which the push would publish. The status
# is 1 too when the address does not serve the commit within the limit; the push has happened then. When the branch
# already carries HEAD, nothing new is pushed and no deployment starts, and the address is waited for all the same:
# the build an earlier run started may still be going.
#
# Tried: an uncommitted change in the client, a planted secret in a commit (both refused), a commit that went live,
# the same HEAD again, a wait that ran out, and an address that refuses the connection. Not tried: a build that
# fails, a push that is refused.

set -g cluster_page_url https://nonprod-hsl-rudvlad473.vercel.app/
# About three times what a push took to go live on 2026-12-26, 22 to 23 s.
set -g cluster_page_wait_limit 75
set -g cluster_page_poll_seconds 3
# What the page is built from.
set -g cluster_page_sources services/console-client shared/configs/typescript project.toml package.json \
    pnpm-lock.yaml pnpm-workspace.yaml

function check_page_committed
    set -l changed (git status --porcelain -- $cluster_page_sources); or return 1
    if test (count $changed) -gt 0
        echo "refused: the page that goes out is the last commit's, and these changes are not in it:" >&2
        printf '  %s\n' $changed >&2
        echo "commit them or set them aside, then run the command again" >&2
        return 1
    end
end

# The gate's scanner and config, over the commits the push may publish for the first time. Usage:
# check_unpublished_secrets <commit to push>
function check_unpublished_secrets --argument-names commit
    # gitleaks reports no leaks for a range git cannot read, so the range's start is checked here.
    git rev-parse --verify -q origin/main >/dev/null
    or begin
        echo "refused: there is no origin/main to tell which commits are public already; run: git fetch origin" >&2
        return 1
    end
    scan_commits_for_secrets origin/main..$commit
    or begin
        echo "refused: the secret scan failed on the commits origin/main lacks (above); nothing was pushed" >&2
        return 1
    end
end

# The commit the address serves; nothing when the page cannot be read or names none.
function read_page_commit
    curl -fsS --max-time 10 $cluster_page_url | string match -rg '<meta name="commit" content="([^"]*)"'
end

# Say what the address serves in place of the commit, and where Vercel says what it did with it. Usage:
# report_page_commit <commit wanted> [the commit served]
function report_page_commit --argument-names wanted served
    test -n "$served"; or set served "none that could be read"
    echo "  wanted:       $wanted" >&2
    echo "  the page has: $served" >&2
    echo "  Vercel's statuses of the commit: gh api 'repos/{owner}/{repo}/commits/$wanted/statuses' --jq '.[] | [.context, .state, .target_url] | @tsv'" >&2
end

# A new commit that holds HEAD's files, for console-nonprod. The branch's former tip stays an ancestor of it: the
# gate compares a push with the tip before it, and fails when that tip is gone. Usage:
# write_page_commit <head> [tip of console-nonprod]
function write_page_commit --argument-names head tip
    set -l parents -p $head
    if test -n "$tip"; and not git merge-base --is-ancestor $tip $head
        set -a parents -p $tip
    end
    git commit-tree "$head^{tree}" $parents -m "chore: nonprod's console page of "(git rev-parse --short $head)
end

function cluster_deploy_page
    # Read once: what is scanned is what is pushed, though HEAD may move meanwhile.
    set -l head (git rev-parse HEAD); or exit 1
    check_page_committed; or exit 1

    set -l listing (git ls-remote origin refs/heads/console-nonprod); or exit 1
    set -l tip (string match -rg '^([0-9a-f]+)' -- "$listing")
    set -l carried
    if test -n "$tip"
        git fetch --quiet origin refs/heads/console-nonprod; or exit 1
        set carried (git rev-parse --verify -q "$tip^1")
    end

    set -l commit
    set -l was_on_commit no
    if test "$carried" = $head; and git diff --quiet $head $tip
        set commit $tip
        set was_on_commit yes
    else
        set commit (write_page_commit $head $tip); or exit 1
    end
    check_unpublished_secrets $commit; or exit 1

    git push origin $commit:refs/heads/console-nonprod; or exit 1

    set -l started (date +%s)
    set -l served (read_page_commit)
    while test "$served" != $commit
        if test (math (date +%s) - $started) -ge $cluster_page_wait_limit
            if test -z "$served"
                echo "$cluster_page_url could not be read, or names no commit, after $cluster_page_wait_limit s" >&2
            else
                echo "$cluster_page_url does not serve the commit after $cluster_page_wait_limit s" >&2
                if test $was_on_commit = yes
                    echo "console-nonprod carried this HEAD before this run, so this run started no deployment." >&2
                    echo "If none is still being built, a deployment of the commit has to be created, in Vercel's dashboard or by a new commit." >&2
                end
            end
            report_page_commit $commit "$served"
            exit 1
        end
        sleep $cluster_page_poll_seconds
        set served (read_page_commit)
    end
    echo "$cluster_page_url serves $commit, the files of $head, "(math (date +%s) - $started)" s after the push"
end
