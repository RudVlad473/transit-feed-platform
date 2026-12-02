# User decision (2026-12-02): turn on more React lint rules

Add to `services/console-client/eslint.config.mjs`, as errors: `react/jsx-no-leaked-render`,
`react/no-unstable-nested-components`, `react/no-array-index-key`, `react/hook-use-state`,
`react/jsx-handler-names`, `react/self-closing-comp`, `react/jsx-curly-brace-presence`,
`react/button-has-type`. NOT `react/jsx-no-useless-fragment` (the user excluded it).
`eslint-plugin-jsx-a11y` was not asked for by name and is not installed.

When: after the last item of batch 261202-so4, as its own commit. Count each rule's violations,
fix them, and show each rule fails on a bad input.
