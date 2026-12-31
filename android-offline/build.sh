#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_JAR:?Set ANDROID_JAR to Android SDK platform android.jar}"
: "${ANDROID_BUILD_TOOLS:?Set ANDROID_BUILD_TOOLS to build-tools directory}"
: "${SECTOR_KEYSTORE:?Set SECTOR_KEYSTORE to an existing or new local signing key path}"
OUT="${OUTPUT_DIR:-$PWD/android-out}"
mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/assets/web"
cp -a dist/. "$OUT/assets/web/"
# APK has no network permission. Remove external decorative fonts from its copy.
python3 - "$OUT/assets/web/index.html" <<'PY'
from pathlib import Path
import re, sys
p=Path(sys.argv[1]);s=p.read_text();s=re.sub(r'<link\b[^>]*https://fonts\.(?:googleapis|gstatic)\.com[^>]*>', '',s,flags=re.S);p.write_text(s)
PY
"$ANDROID_BUILD_TOOLS/aapt2" compile --dir android-offline/res -o "$OUT/res.zip"
"$ANDROID_BUILD_TOOLS/aapt2" link --manifest android-offline/AndroidManifest.xml -I "$ANDROID_JAR" --min-sdk-version 26 --target-sdk-version 35 -A "$OUT/assets" -o "$OUT/base.apk" "$OUT/res.zip"
javac -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$OUT/classes" android-offline/src/id/my/hediherdiawan/sectorzero/MainActivity.java
"$ANDROID_BUILD_TOOLS/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q "$OUT/base.apk" classes.dex)
"$ANDROID_BUILD_TOOLS/zipalign" -f 4 "$OUT/base.apk" "$OUT/aligned.apk"
# Use a stable local key kept outside this repository. Password input is never committed.
pass_args=()
if [[ -n "${SECTOR_KS_PASS:-}" ]]; then pass_args=(--ks-pass env:SECTOR_KS_PASS --key-pass env:SECTOR_KS_PASS); fi
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$SECTOR_KEYSTORE" --ks-key-alias sectorzero "${pass_args[@]}" --out "$OUT/Sector-Zero-Survivor.apk" "$OUT/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --verbose --print-certs "$OUT/Sector-Zero-Survivor.apk"
"$ANDROID_BUILD_TOOLS/aapt2" dump badging "$OUT/Sector-Zero-Survivor.apk" | head -8
