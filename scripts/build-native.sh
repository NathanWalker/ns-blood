#!/usr/bin/env bash
# Builds one plugin's Blood code for Node (bench), iOS device + simulator, and Android arm64.
# usage: build-native.sh <plugin-dir> <blood-package> <FrameworkName> <addon_name>
#        build-native.sh --mac ...   builds only the Node addon that desktop hosts load
# needs: blood on PATH, Xcode, ANDROID_NDK_HOME, NS_ANDROID_AAR (nativescript-optimized.aar)
set -euo pipefail
MAC_ONLY=; [ "${1:-}" != --mac ] || { MAC_ONLY=1; shift; }
HERE=$(cd "$(dirname "$0")" && pwd); PLUGIN=$(cd "$1" && pwd); PKG=$2; FW=$3; ADDON=$4
[ -n "$MAC_ONLY" ] || : "${ANDROID_NDK_HOME:?}" "${NS_ANDROID_AAR:?}"
OUT="$PLUGIN/native/build"; mkdir -p "$OUT"; cd "$PLUGIN/native"
IOS_MIN=17.4

lib() { blood build "$PKG" --release --db "$OUT/db-$1" --emit staticlib --target "$1" -o "$OUT/$1.a"; }

NAPI=(napi_get_cb_info napi_get_value_string_utf8 napi_create_string_utf8 napi_get_value_int32 napi_get_value_uint32
  napi_create_int32 napi_create_arraybuffer napi_get_arraybuffer_info napi_create_function napi_set_named_property napi_module_register)
ALLOW=(); for s in "${NAPI[@]}"; do ALLOW+=("-Wl,-U,_$s"); done

node_addon() {
  lib macos-arm64
  clang -dynamiclib "${ALLOW[@]}" -Wl,-force_load,"$OUT/macos-arm64.a" -framework Foundation -Wl,-dead_strip -Wl,-exported_symbol,_napi_register_module_v1 \
    -install_name "@rpath/$ADDON.node" -o "$OUT/$ADDON.node"
  mkdir -p "$PLUGIN/platforms/macos"
  # A new file each time: macOS kills processes that load a signed binary overwritten in place.
  rm -f "$PLUGIN/platforms/macos/$ADDON.node"
  cp "$OUT/$ADDON.node" "$PLUGIN/platforms/macos/"
}

framework() { # blood target, sdk, clang triple
  lib "$1"
  local d="$OUT/$2/$FW.framework"; mkdir -p "$d"
  xcrun --sdk "$2" clang -target "$3" -dynamiclib -Os "-DADDON_NAME=\"$ADDON\"" "$HERE/register.c" "${ALLOW[@]}" \
    -Wl,-force_load,"$OUT/$1.a" -framework Foundation -Wl,-dead_strip -Wl,-exported_symbol,_napi_register_module_v1 \
    -install_name "@rpath/$FW.framework/$FW" -o "$d/$FW"
  xcrun strip -x "$d/$FW"
  # App Review rejects private symbols, and Blood's runtime has imported these before.
  if nm -u "$d/$FW" | grep -E '___ulock_|___getdirentries64'; then echo "$FW imports private Apple symbols" >&2; return 1; fi
  cat > "$d/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>$FW</string><key>CFBundleIdentifier</key><string>org.nativescript.blood.$FW</string>
<key>CFBundlePackageType</key><string>FMWK</string><key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>CFBundleVersion</key><string>1</string><key>MinimumOSVersion</key><string>$IOS_MIN</string>
</dict></plist>
P
  codesign -f -s - "$d" 2>/dev/null
}

android() {
  local pkg="$OUT/android-src"; mkdir -p "$pkg/libs" "$OUT/aar/jni/arm64-v8a"
  cp ./*.blood package.lock "$pkg/"; rm -f "$pkg"/*_tests.blood
  unzip -oqj "$NS_ANDROID_AAR" 'jni/arm64-v8a/libNativeScript.so' -d "$pkg/libs"
  # The link-time copy of libNativeScript.so is never shipped.
  sed -i '' 's/ffi: Ffi {/ffi: Ffi { common: Link { libs: ["NativeScript"], lib_dirs: ["libs"] }, /' "$pkg/package.blood"
  ( cd "$pkg" && blood build "$PKG" --release --db "$OUT/db-android" --emit cdylib --target android-arm64 -o "$OUT/aar/jni/arm64-v8a/lib$ADDON.so" )
  printf '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="org.nativescript.blood.%s"><uses-sdk android:minSdkVersion="28"/></manifest>\n' "$ADDON" > "$OUT/aar/AndroidManifest.xml"
  : > "$OUT/aar/R.txt"
  # An AAR must contain classes.jar; this one is an empty zip.
  printf 'PK\5\6\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0' > "$OUT/aar/classes.jar"
  mkdir -p "$PLUGIN/platforms/android"
  local aar="$PLUGIN/platforms/android/$ADDON.aar"
  rm -f "$aar"
  ( cd "$OUT/aar" && zip -qr "$aar" AndroidManifest.xml classes.jar R.txt jni )
}

if [ -n "$MAC_ONLY" ]; then node_addon; exit; fi

pids=()
node_addon & pids+=($!)
framework ios-arm64 iphoneos "arm64-apple-ios$IOS_MIN" & pids+=($!)
framework ios-sim-arm64 iphonesimulator "arm64-apple-ios$IOS_MIN-simulator" & pids+=($!)
android & pids+=($!)
for p in "${pids[@]}"; do wait "$p"; done

mkdir -p "$PLUGIN/platforms/ios"; X="$PLUGIN/platforms/ios/$FW.xcframework"
[ ! -d "$X" ] || rm -r "$X"
xcodebuild -create-xcframework -framework "$OUT/iphoneos/$FW.framework" -framework "$OUT/iphonesimulator/$FW.framework" -output "$X" >/dev/null
ls -l "$OUT/$ADDON.node" "$OUT/iphoneos/$FW.framework/$FW" "$OUT/aar/jni/arm64-v8a/lib$ADDON.so" | awk '{print $5, $NF}'
