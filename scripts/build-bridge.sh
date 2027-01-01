#!/bin/sh
# Builds md-bridge (native/bridge) for Apple silicon and Intel, into build/bin/.
# macOS only; electron-builder copies it into Mission Desk.app/Contents/Resources and signs it.
set -eu
cd "$(dirname "$0")/.."
if [ "$(uname)" != "Darwin" ]; then
  echo "md-bridge is used on macOS only; skipping."
  exit 0
fi
mkdir -p build/bin
cc -O2 -Wall -Wextra -Werror -mmacosx-version-min=12.0 -arch arm64 -arch x86_64 -o build/bin/md-bridge native/bridge/md-bridge.c
echo "build/bin/md-bridge"
