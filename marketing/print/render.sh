#!/usr/bin/env bash
# Re-renders every Yatragunj print item (PDF + PNG preview) from marketing/print/src/*.html.
#   bash marketing/print/render.sh            (from anywhere; Git Bash on Windows)
# Chrome: the headless shell that HyperFrames installs (npx hyperframes browser ensure), or set CHROME=…
# QR codes: set QR=1 to regenerate src/qr/*.svg with the npm package `qrcode` (error correction H).
set -euo pipefail
cd "$(dirname "$0")"
OUT="$PWD"
CHROME="${CHROME:-$HOME/.cache/hyperframes/chrome/chrome-headless-shell/win64-152.0.7977.30/chrome-headless-shell-win64/chrome-headless-shell.exe}"
SITE="https://yatragunj-web.onrender.com"

win() { cygpath -w "$1" 2>/dev/null || echo "$1"; }
url() { echo "file:///$(cygpath -m "$PWD/src/$1" 2>/dev/null || echo "$PWD/src/$1")"; }

if [[ "${QR:-0}" == 1 || ! -f src/qr/passenger.svg || ! -f src/qr/rider.svg ]]; then
  mkdir -p src/qr
  npx --yes qrcode -t svg -e H -o src/qr/passenger.svg "$SITE" >/dev/null
  npx --yes qrcode -t svg -e H -o src/qr/rider.svg "$SITE/#rider" >/dev/null
  echo "  ✓ src/qr/passenger.svg, src/qr/rider.svg"
fi

CHROME_FLAGS=(--headless --disable-gpu --hide-scrollbars --no-first-run --allow-file-access-from-files
  --run-all-compositor-stages-before-draw --virtual-time-budget=6000)

pdf() { # page.html out.pdf
  "$CHROME" "${CHROME_FLAGS[@]}" --no-pdf-header-footer --print-to-pdf="$(win "$OUT/$2")" "$(url "$1")" >/dev/null 2>&1
  echo "  ✓ $2"
}
png() { # page.html#mode width height out.png
  "$CHROME" "${CHROME_FLAGS[@]}" --force-device-scale-factor=1 --default-background-color=ffffffff \
    --window-size="$2,$3" --screenshot="$(win "$OUT/$4")" "$(url "$1")" >/dev/null 2>&1
  echo "  ✓ $4"
}

# A4 = 1240×1754 px and A5 = 874×1240 px previews (150 dpi)
pdf poster-passenger-a4.html poster-passenger-a4.pdf
png "poster-passenger-a4.html#png" 1240 1754 poster-passenger-a4.png

pdf poster-rider-a4.html poster-rider-a4.pdf
png "poster-rider-a4.html#png" 1240 1754 poster-rider-a4.png

pdf flyer-a5.html flyer-a5.pdf
png "flyer-a5.html#png-1" 874 1240 flyer-a5-front.png
png "flyer-a5.html#png-2" 874 1240 flyer-a5-back.png

pdf qr-sticker.html qr-sticker.pdf
png "qr-sticker.html#png" 1240 1754 qr-sticker-sheet.png
png "qr-sticker.html#single" 1200 1200 qr-sticker.png

pdf rider-guide-a4.html rider-guide-a4.pdf
png "rider-guide-a4.html#png-1" 1240 1754 rider-guide-a4-page1.png
png "rider-guide-a4.html#png-2" 1240 1754 rider-guide-a4-page2.png
