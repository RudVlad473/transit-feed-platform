# The secret scan of commits: gitleaks with the repository's config, merge commits read too. Source it from the
# repository root; it is not run.
#
# gitleaks reads `git log -p`, which prints no diff for a merge commit unless --diff-merges asks for one, so a
# secret added while resolving a conflict was not seen (gitleaks 8.30.1, 2026-12-27).

set -g gitleaks_config shared/configs/supply-chain/.gitleaks.toml

# Usage: scan_commits_for_secrets <git log revisions>...
# A range git cannot read is reported as no leaks, so the caller makes sure that the revisions exist.
function scan_commits_for_secrets
    gitleaks git . --log-opts="--diff-merges=first-parent $argv" --no-banner --redact --verbose \
        --config $gitleaks_config
end
