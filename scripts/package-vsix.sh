#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)-$(uname -m)" != Linux-x86_64 ]]; then
  echo "Build the Linux x64 extension on an x86-64 Linux host." >&2
  exit 1
fi
scripts/setup.sh
mkdir -p dist
cd editors/vscode
node_modules/.bin/vsce package --target linux-x64 --skip-license \
  --out ../../dist/heme-law-linux-x64.vsix
