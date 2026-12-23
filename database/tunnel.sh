#!/usr/bin/env bash
# Compatibility entry point. pnpm db:tunnel runs the same script without Bash.
set -euo pipefail

exec node "$(dirname "$0")/tunnel.mjs" "$@"
