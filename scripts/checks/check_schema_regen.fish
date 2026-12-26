#!/usr/bin/env fish
# Regeneration gate: regenerate the Java and Python event classes from schemas/*.avsc, the TypeScript
# message types from contracts/ and the console client's style values from its tokens/*.json, and exit
# 1 when the result differs from the index, or when a generated file is untracked; exit 2 when the
# generated paths hold no file, so nothing was compared.
#
# The comparison is against the index and not HEAD, so a pre-commit run with the regenerated files
# staged passes. fish has no `set -e`, so every step ends in `or exit 1`.

set -l root (git rev-parse --show-toplevel); or exit 1
cd $root; or exit 1

set -l generated_paths \
    services/console-server/src/generated \
    services/hfp-feed-ingest/src/hfp_feed_ingest/generated \
    services/console-client/src/shared/api/vehicle-position-event.d.ts \
    services/console-client/src/shared/api/vehicle-backlog-event.d.ts \
    services/console-client/src/shared/api/vehicle-halt-event.d.ts \
    services/console-client/src/shared/api/server-time.d.ts \
    services/console-client/src/shared/api/snapshot.d.ts \
    services/console-client/src/shared/api/recording-history.d.ts \
    services/console-client/src/app/tokens.css \
    services/console-client/src/shared/config/mode-colours.ts

shared/configs/java/gradlew -p shared/configs/java -q :console-server:generateAvroJava; or exit 1
uv run scripts/generate/generate_python_models.py; or exit 1
# The TypeScript message types come from the schemas of console-server's messages in contracts/, not
# from the Avro files, so a change to any source is caught by the same diff. The install is part of the check: a
# missing json2ts or style-dictionary fails the gate and never passes it.
pnpm install --frozen-lockfile; or exit 1
pnpm --dir services/console-client run generate:contracts; or exit 1
pnpm --dir services/console-client run generate:tokens; or exit 1

set -l generated_files
for generated_path in $generated_paths
    test -e $generated_path; and set -a generated_files (find $generated_path -type f)
end
if test (count $generated_files) -eq 0
    echo "check_schema_regen: no generated file found, so nothing was checked" >&2
    exit 2
end

set -l untracked (git ls-files --others --exclude-standard -- $generated_paths); or exit 1
if test -n "$untracked"
    echo "check_schema_regen: generated file not tracked:" >&2
    printf '  %s\n' $untracked >&2
    exit 1
end

git diff --exit-code --stat -- $generated_paths >&2
or begin
    echo "check_schema_regen: generated files differ from their sources; commit the regenerated files" >&2
    exit 1
end

echo "check_schema_regen: generated Java and Python match schemas/*.avsc, the TypeScript types match contracts/, the style values match tokens/"
