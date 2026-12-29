#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .blood
profile=$(mktemp -d "$PWD/.blood/editor.XXXXXXXX")
trap 'rm -rf "$profile" 2>/dev/null || rm -rf "$profile"' EXIT
export XDG_STATE_HOME="$profile/state" XDG_CACHE_HOME="$profile/cache"
export MESA_SHADER_CACHE_DISABLE=true
export LAWLS_TEST_FILES="$profile/samples"
cp -R samples "$LAWLS_TEST_FILES"
cp samples/chart.jplaw "$LAWLS_TEST_FILES/notes.txt"
extension="$PWD/editors/vscode"
export LAWLS_FIRST_LANGUAGE=uslaw
if [[ -n "${1:-}" ]]; then
  export LAWLS_FIRST_LANGUAGE=jplaw
  unzip -q "$1" -d "$profile/unpacked"
  extension="$profile/unpacked/extension"
  test -x "$extension/bin/heme-law-lsp"
  cmp heme-law-lsp "$extension/bin/heme-law-lsp"
fi
export LAWLS_TEST_EXTENSION="$extension"
display=()
if [[ -z "${DISPLAY:-}" && "$OSTYPE" == linux* ]]; then
  display=(xvfb-run -a)
fi
if ! timeout 90s "${display[@]}" "${VSCODE_BIN:-code}" \
  --user-data-dir="$profile/user" --extensions-dir="$profile/extensions" \
  --disable-extensions --disable-telemetry --disable-updates --disable-gpu \
  --disable-workspace-trust --skip-welcome --skip-release-notes \
  --extensionDevelopmentPath="$extension" \
  --extensionTestsPath="$PWD/editors/vscode/test.cjs" >"$profile/test.log" 2>&1; then
  tail -80 "$profile/test.log" >&2
  exit 1
fi
grep 'Heme Law passed' "$profile/test.log"
