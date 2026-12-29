#!/bin/bash
set -euo pipefail

f=$(jq -r '.tool_input.file_path // empty')
f="${f//\\//}" # Normalize Windows paths
base=$(basename "$f")

if [[ "$base" == ".env" || ( "$base" == .env.* && "$base" != ".env.example" ) ]]; then
  echo "Blocked: do not edit secret environment file '$base'. Update '.env.example' with placeholder names instead." >&2
  exit 2
fi

exit 0
