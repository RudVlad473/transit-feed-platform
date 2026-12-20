# Stage banners of a deploy, so a run read from a task pane says which stage it is in. Source this
# file; it is not run. The total in the banner is $stage_total, which the caller sets.

function stage --argument-names number name
    echo ""
    echo "[$number/$stage_total] $name  ("(date +%H:%M:%S)")"
end
