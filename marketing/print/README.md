# Yatragunj print materials

Print-ready PDFs (vector text, fonts embedded) with a 150 dpi PNG preview of every page. Same look as the
social posts: brand greens and yellow, Noto Sans Devanagari, Nepali first and English second.

| File | What it is | Print on |
|---|---|---|
| `poster-passenger-a4.pdf` / `.png` | Passenger poster (green): book an auto in 3 taps, big QR | A4 (or A3 at 141%), 150–200 gsm matte, colour |
| `poster-rider-a4.pdf` / `.png` | Rider (driver) recruitment poster (yellow): benefits, 3 steps to join, big QR | A4 / A3, as above |
| `flyer-a5.pdf` (2 pages) | Two-sided flyer: page 1 passenger (front), page 2 rider (back) | A5, 130–170 gsm, duplex, flip on long edge |
| `flyer-a5-front.png`, `flyer-a5-back.png` | Previews of the two flyer sides | — |
| `qr-sticker.pdf` | 4 identical 10 × 10 cm QR stickers on one A4 sheet, with grey cut lines | A4 vinyl or paper sticker sheet; laminate for outdoor use |
| `qr-sticker-sheet.png` | Preview of the sticker sheet | — |
| `qr-sticker.png` | One sticker, 1200 × 1200 px (for a print shop or online sticker service) | 10 × 10 cm |
| `rider-guide-a4.pdf` (2 pages) | "How to use Yatragunj Rider" — 8 steps for riders, simple Nepali with English | A4, double-sided or two sheets |
| `rider-guide-a4-page1.png`, `-page2.png` | Previews of the guide | — |

**Printing:** choose *Actual size / 100%* (not "Fit to page"), colour, best quality. Every page keeps text at least
5 mm from the edge, so home and office printers that cannot print to the edge are fine; colour backgrounds run
to the paper edge, so a print shop can trim them full-bleed. The sticker sheet must be printed at 100% for the
stickers to be exactly 10 × 10 cm; cut along the thin grey lines.

**QR codes** link to the website, not directly to an app store: passenger items →
`https://yatragunj-web.onrender.com`, rider items → `https://yatragunj-web.onrender.com/#rider` (the "become a
rider" section). They are vector SVGs (`src/qr/`, error correction H). Only the code is printed (no URL text).
There is deliberately no phone number on any item.

## Re-render

```bash
bash marketing/print/render.sh          # all PDFs + PNG previews (≈15 s)
QR=1 bash marketing/print/render.sh     # also regenerate the QR SVGs (npx qrcode)
```

Uses the HyperFrames headless Chrome (`CHROME=…` to override). Sources are in `src/`: one HTML file per item,
shared `print.css` (colours, phone frame, QR tile) and `print.js` (icons, preview mode). Fonts and images come
from `marketing/src/fonts` and `marketing/src/img`. Edit the text in the HTML and re-run the script; open any
`src/*.html` in a browser to see all pages of that item.
