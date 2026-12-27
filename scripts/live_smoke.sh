#!/usr/bin/env bash
# Three fresh Node processes. The output directory must not already exist.
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/check-node.mjs
exec node scripts/live-smoke.mjs "$@"
