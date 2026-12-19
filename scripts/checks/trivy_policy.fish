# Trivy's policy, passed to every trivy command by --config: without it a command runs Trivy's
# defaults, whose exit code is 0, so a finding would pass. gate.fish and publish.fish source this
# file from the repository root; it is not run.

set -g trivy_policy shared/configs/supply-chain/trivy.yaml
