#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
cmake -S . -B build-mac -G Xcode "-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64" -DCMAKE_OSX_DEPLOYMENT_TARGET=11.0 "$@"
cmake --build build-mac --config Release --parallel 3
ctest --test-dir build-mac -C Release -V --timeout 90
ROOT="$PWD/build-mac/Gestalt_artefacts/Release"
for EFFECT in "$ROOT/AU/Gestalt.component" "$ROOT/VST3/Gestalt.vst3" "$ROOT/Standalone/Gestalt.app"; do
  test -d "$EFFECT"
  lipo "$EFFECT/Contents/MacOS/Gestalt" -verify_arch arm64 x86_64
  codesign --force --sign - --timestamp=none "$EFFECT"
  codesign --verify --strict "$EFFECT"
done
echo "Built local AU, VST3 and standalone bundles in $ROOT"
echo "See BUILD.md for installation and auval validation."
