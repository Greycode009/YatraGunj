#!/usr/bin/env bash
# Renders every design in graphics.html to PNG with headless Chrome.
#   bash marketing/src/render.sh            (from the repo root)
# Chrome: the headless shell that HyperFrames installs (npx hyperframes browser ensure), or set CHROME=…
set -euo pipefail
cd "$(dirname "$0")"
CHROME="${CHROME:-$HOME/.cache/hyperframes/chrome/chrome-headless-shell/win64-152.0.7977.30/chrome-headless-shell-win64/chrome-headless-shell.exe}"
PAGE="file:///$(cygpath -m "$PWD" 2>/dev/null || pwd)/graphics.html"

shot() { # name width height output
  "$CHROME" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --virtual-time-budget=3000 \
    --window-size="$2,$3" --screenshot="$4" "$PAGE#$1" >/dev/null 2>&1
  echo "  ✓ $4"
}

mkdir -p ../playstore/passenger ../playstore/rider ../social
shot feature-passenger 1024 500 "$(cygpath -w "$PWD/../playstore/passenger/feature-graphic.png" 2>/dev/null || echo ../playstore/passenger/feature-graphic.png)"
shot feature-rider     1024 500 "$(cygpath -w "$PWD/../playstore/rider/feature-graphic.png" 2>/dev/null || echo ../playstore/rider/feature-graphic.png)"
# Play Store wants the feature graphic without transparency (24-bit PNG or JPEG): flatten it.
for app in passenger rider; do
  f="../playstore/$app/feature-graphic.png"
  ffmpeg -y -v error -i "$f" -pix_fmt rgb24 "$f.tmp.png" && mv -f "$f.tmp.png" "$f"
done
i=1
for p in post-launch post-how-to-book post-your-price post-shared post-safety post-pay post-rider-join post-rider-earn; do
  shot "$p" 1080 1080 "$(cygpath -w "$PWD/../social/0$i-${p#post-}.png" 2>/dev/null || echo ../social/0$i-${p#post-}.png)"
  i=$((i + 1))
done
