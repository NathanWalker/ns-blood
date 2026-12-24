#!/usr/bin/env bash
# Builds what apps/edge needs: each plugin's Blood core as WebAssembly, and as a Node addon for Macs.
# needs: blood on PATH, Xcode, a clang with wasm32 (BLOOD_CC, e.g. Homebrew llvm), wasm-ld, npm install in apps/demo
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)

wasm() { # plugin, blood package
  local native="$ROOT/packages/nativescript-blood-$1/native" out="$ROOT/packages/nativescript-blood-$1/native/build/wasm"
  mkdir -p "$out/src"
  # napi.blood stays out: WebAssembly has no Node-API.
  cp "$native/package.lock" "$native/$2.blood" "$out/src/"
  sed -E 's/"napi_register_module_v1", "napi_\*", //' "$native/package.blood" > "$out/src/package.blood"
  ( cd "$out/src" && blood build "$2" --release --db "$out/db" --emit cdylib --target wasm32-unknown -o "$out/$1.wasm" )
}

mac() { # plugin
  "$ROOT/scripts/build-native.sh" --mac "$ROOT/packages/nativescript-blood-$1" "ns$1" - "blood_$1"
}

pids=()
wasm fuzzy nsfuzzy & pids+=($!)
wasm markdown nsmarkdown & pids+=($!)
mac fuzzy & pids+=($!)
mac markdown & pids+=($!)
for p in "${pids[@]}"; do wait "$p"; done
node "$ROOT/scripts/edge-assets.mjs"
