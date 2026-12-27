# `cluster.fish deploy-page`. Source this file after command_line.fish; it is not run. The caller's directory is the
# repository root.
#
# Puts the last commit's console page on nonprod's Vercel address: pushes HEAD to the branch console-nonprod, which
# Vercel builds, and waits until the address serves that commit, read from the page's meta tag `commit`. It deploys
# no server and releases nothing: the branch it pushes to is written here, no argument reaches it, and the push is
# forced since the branch is a pointer nobody works on. It takes no cluster lock and needs no tunnel.
#
# Refuses, with status 1 and nothing pushed, while a file the page is built from has an uncommitted change, or while
# the gate's secret scan finds something in the commits origin/main lacks, which the push would publish. The status
# is 1 too when the address does not serve the commit within the limit; the push has happened then. A push of the
# commit the branch is already on starts no deployment, so then the address is asked once.
#
# Tried: an uncommitted change in the client, a planted secret in a commit (both refused), a commit that went live,
# the same commit again, and a wait that ran out. Not tried: a build that fails, an address that does not answer, a
# push that is refused.

set -g cluster_page_url https://nonprod-hsl-rudvlad473.vercel.app/
# About three times the 22 to 23 s a push took to go live on 2026-12-26 (06.2-01-SUMMARY.md).
set -g cluster_page_wait_limit 75
set -g cluster_page_poll_seconds 3
# What the page is built from.
set -g cluster_page_sources services/console-client shared/configs/typescript project.toml pnpm-lock.yaml \
    pnpm-workspace.yaml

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
    gitleaks git . --log-opts=origin/main..$commit --no-banner --redact --verbose \
        --config shared/configs/supply-chain/.gitleaks.toml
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

function cluster_deploy_page
    # Read once: what is scanned is what is pushed, though HEAD may move meanwhile.
    set -l commit (git rev-parse HEAD); or exit 1
    check_page_committed; or exit 1
    check_unpublished_secrets $commit; or exit 1

    set -l listing (git ls-remote origin refs/heads/console-nonprod); or exit 1
    set -l was_on_commit no
    string match -q -- "$commit*" "$listing"; and set was_on_commit yes

    git push --force origin $commit:refs/heads/console-nonprod; or exit 1

    set -l started (date +%s)
    set -l served (read_page_commit)
    if test "$served" != $commit; and test $was_on_commit = yes
        echo "console-nonprod was on this commit before this run, so this push started no deployment and another push cannot help." >&2
        echo "If none is still being built, a deployment of the commit has to be created, in Vercel's dashboard or by a new commit." >&2
        report_page_commit $commit "$served"
        exit 1
    end
    while test "$served" != $commit
        if test (math (date +%s) - $started) -ge $cluster_page_wait_limit
            echo "$cluster_page_url does not serve the pushed commit after $cluster_page_wait_limit s" >&2
            report_page_commit $commit "$served"
            exit 1
        end
        sleep $cluster_page_poll_seconds
        set served (read_page_commit)
    end
    echo "$cluster_page_url serves $commit, "(math (date +%s) - $started)" s after the push"
end
