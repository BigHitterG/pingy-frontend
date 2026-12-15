#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../program"
for manifest in programs/pingy_spawn/Cargo.toml fixtures/purchase/Cargo.toml; do
  # Some platform tools emit a stack diagnostic but exit successfully.
  log="$(mktemp)"
  trap 'rm -f "$log"' EXIT
  cargo build-sbf --arch v0 --manifest-path "$manifest" 2>&1 | tee "$log"
  if grep -Ei 'Error: Function|exceeded max offset|overflows the maximum allowed frame' "$log"; then
    echo "SBF stack diagnostic in $manifest" >&2
    exit 1
  fi
  rm -f "$log"
done
