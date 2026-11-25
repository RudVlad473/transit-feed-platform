#!/usr/bin/env fish
# EVT-04 gate: regenerate the Java and Python event classes from schemas/*.avsc and exit 1 when the
# result differs from the index, or when a generated file is untracked.
#
# The comparison is against the index and not HEAD, so a pre-commit run with the regenerated files
# staged passes. fish has no `set -e`, so every step ends in `or exit 1`.

set -l root (git rev-parse --show-toplevel); or exit 1
cd $root; or exit 1

set -l generated_paths \
    services/console-server/src/generated \
    services/hfp-feed-ingest/hfp_feed_ingest/generated

./gradlew -q :console-server:generateAvroJava; or exit 1
uv run scripts/generate/generate_python_models.py; or exit 1

set -l untracked (git ls-files --others --exclude-standard -- $generated_paths); or exit 1
if test -n "$untracked"
    echo "check_schema_regen: generated file not tracked:" >&2
    printf '  %s\n' $untracked >&2
    exit 1
end

git diff --exit-code --stat -- $generated_paths >&2
or begin
    echo "check_schema_regen: generated code differs from schemas/*.avsc; commit the regenerated files" >&2
    exit 1
end

echo "check_schema_regen: generated Java and Python match schemas/*.avsc"
