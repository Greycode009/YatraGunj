---
format: 1080x1920
duration: 30s
message: "Book an auto anywhere in Nepalgunj in three taps — at your price"
arc: Feature-Benefit Cascade
audience: passengers in Nepalgunj (everyday commuters, students, families)
mode: autonomous
music: none
---

## Video direction

- **Palette system** (from `frame.md`): `primary` green #0F7B3F is the brand ground (logo intro, end card, primary buttons, pins, route lines); `accent` yellow #F5B400 only for small highlights (star chips, the roof in the logo, one underline per headline); canvas `bg` #F2F4F6 behind feature scenes; `card-bg` white cards with the soft shadow; `text` #101418 on light, `on-primary` white on green; `negative` red only for the SOS pill and the drop pin.
- **Type**: one family, Noto Sans Devanagari (ships in `assets/fonts/`, weights 400 / 700 / 900; Latin glyphs included). Nepali headline = weight 900, ~5.4% of the canvas width (~58 px on 1080), one or two lines, top-anchored; English subline = weight 400, ~2.6% (~28 px), `text-muted`. Phone-UI text uses the same family at UI sizes.
- **The recurring stage** (frames 2–7): a phone mockup — a dark rounded device frame (#101418, ~12 px bezel, 48 px corner radius) ~520 px wide × ~1040 px tall, centred horizontally, top edge at ~y 500, bottom at ~y 1540 (inside the 83 % keep-out). The headline block sits ABOVE it (headline at ~y 190–330, subline ~y 350). The phone screen inside shows the described app UI with the app's own look: white cards 18 px radius, green primary button 16 px radius, grey map.
- **Motion grammar**: long-tail eases (`power3.out` default; `back.out` only for the logo pop); silent film, so reveals are paced on the beat written into each Scene window — never dump the canvas at t=0; each frame keeps arriving through its back half, then holds. During holds at most subtle jitter / live UI internals (a pin bob, a moving auto icon), no breathing cards.
- **Rhythm**: frames 1 and 8 are held brand beats (calm); frames 2–7 each have one "tap" moment (a round finger-tap indicator: a 28 px translucent white circle that scales 1 → 0.8 → 1 on the tapped control) that changes the UI state.
- **Negative list**: no stock photos, no purple/blue "AI" gradients, no bokeh, no browser chrome / cursors (the finger-tap dot is the only pointer), no narration text (there is none), no sentence-long body copy beyond the written headline + subline + the UI's own labels, no slideshow freeze (front-load then hold), no screensaver drift.

## Frame 1 — Logo intro

- scene: solid green field; the app icon springs in, then the name and tagline rise beneath it
- duration: 3s
- poster: 2.2s
- transition_in: cut
- status: animated
- type: hook
- beat: brand hello
- blueprint: logo-assemble-lockup (Adapt)
- focal: assets/logo.png
- roles: logo.png = cutout (the hero mark, 300 px, rounded corners 66 px)
- src: compositions/frames/01-logo-intro.html

Adapt: keep the signature "mark comes to exist, resolves into a centred lockup" — the mark spring-blooms from zero on a cleared green stage; no parts assembly, no URL.
Scene 1 (0.0–0.9s): full-bleed `primary` green ground (its own background clip). The logo tile spring-pops from scale 0.4 / opacity 0 to scale 1 at centre-top (~y 760 centre), `back.out` overshoot, with a soft white glow bloom behind it that fades. Centered, hero ~28 % of width.
Scene 2 (0.9–1.6s): the wordmark "यात्रागञ्ज" (weight 900, white, ~9 % of width) slides up 24 px + fades in under the tile (~y 1010).
Scene 3 (1.6–2.3s): the tagline "Book an auto anywhere in Nepalgunj" (weight 400, white 85 %, ~2.8 %) fades in beneath (~y 1100); a thin `accent` yellow rule (120 × 6 px, rounded) draws left→right between name and tagline.
Scene 4 (2.3–3.0s): held read — everything still; the glow behind the tile keeps a barely visible slow pulse.

## Frame 2 — Drop a pin

- scene: home screen on the phone: the map, a green pin drops into the centre, the bottom sheet rises with the question and the green button
- duration: 4s
- poster: 3s
- transition_in: crossfade
- status: animated
- type: product_intro
- beat: how it starts
- blueprint: device-surface-showcase (Adapt — static-tour mechanic, one screen, element motion inside)
- focal: phone mockup (reconstructed home screen)
- roles: phone = cutout (held hero); logo.png = supporting (a 56 px rounded badge top-left inside the screen, like the real app)
- src: compositions/frames/02-drop-pin.html

Adapt: keep the signature held device with the flow happening INSIDE the screen; the "flow" is pin drop → sheet rise → button.
Scene 1 (0.0–0.7s): canvas `bg`. The phone rises 40 px + fades in at its stage position. Its screen already shows a light street map (off-white #F7F7F4 ground, soft grey #D9DEE3 roads as rounded strokes in a loose grid with two diagonals, two pale-green #E6F4EC park blobs) and the small logo badge top-left; nothing else yet.
Scene 2 (0.7–1.4s): the Nepali headline "पिन राख्नुहोस्, अटो बोलाउनुहोस्" lands above the phone with a per-word staggered reveal (3 words, each fading up 16 px); a short `accent` underline draws under the first word.
Scene 3 (1.4–2.2s): a green location pin (teardrop + white dot, ~64 px) DROPS from above the map centre to the map centre with a `bounce.out` landing; a soft green ripple ring expands and fades at the landing point.
Scene 4 (2.2–3.0s): the white bottom sheet (28 px top radius) slides up from the bottom of the screen: title "अटोले तपाईंलाई कहाँ लिन आओस्?" (weight 700), a thin grey input "चिनारी (जस्तै: धम्बोजी चोक नजिक)" with a small map-marker icon, and the full-width green button "पिकअप पक्का गर्नुहोस्" — three rows staggered.
Scene 5 (3.0–4.0s): the English subline "Drop a pin, call an auto" fades in under the headline; the tap dot presses the green button (scale 1 → 0.8 → 1) and the button darkens to `primary-dark` for the hold; the pin does a tiny 4 px bob once. Hold.

## Frame 3 — Your price

- scene: the price step: Rs 60 between − and +, a tap on + makes it Rs 70, the Find-auto button updates
- duration: 4s
- poster: 3.2s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: bargaining is built in
- blueprint: device-surface-showcase (Adapt — static-tour mechanic, in-place token swap on the price)
- focal: phone mockup (price sheet)
- roles: phone = cutout
- src: compositions/frames/03-your-price.html

Adapt: keep the held device; the signature state change is an in-place token swap of the price (hard swap, no roll) triggered by the tap.
Scene 1 (0.0–0.6s): canvas `bg`; the phone is already in place (same stage geometry as frame 2) showing the map greyed at 40 % behind a tall white sheet. Sheet content fades in: small grey label "Offer your price" (weight 700, `text-muted`), then a row: a round "−" button (60 px, white, 2 px `border`), the big price "Rs 60" (weight 900, ~64 px screen-px), a round "+" button.
Scene 2 (0.6–1.3s): the headline "तपाईंको मूल्य, तपाईंको छनोट" per-word staggers in above the phone; `accent` underline under "छनोट".
Scene 3 (1.3–2.0s): grey helper text "Suggested: Rs 60 · You can offer Rs 40 – Rs 90" fades in under the price; the green button "Find auto for Rs 60" slides up at the sheet bottom.
Scene 4 (2.0–2.8s): the tap dot presses "+": the button compresses and springs back; on the press the price hard-swaps "Rs 60" → "Rs 70" with a quick scale-pop (1 → 1.12 → 1), and the button label hard-swaps to "Find auto for Rs 70".
Scene 5 (2.8–4.0s): the subline "Your price, your choice" fades in; hold, the "+" button keeps a faint `accent-light` glow for the read.

## Frame 4 — Nearby riders

- scene: two offer cards slide in — rider name, star rating, minutes away, price, Accept — and the first Accept is tapped
- duration: 4s
- poster: 3s
- transition_in: crossfade
- status: animated
- type: feature_showcase
- beat: riders come to you
- blueprint: grid-card-assemble (Adapt — a 2-item vertical list inside the phone screen)
- focal: phone mockup (offers list)
- roles: phone = cutout
- src: compositions/frames/04-nearby-riders.html

Adapt: keep the signature staggered self-assembly of cards into a list; two cards, inside the device, finished by a tap.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place; screen: the map dimmed behind a white sheet whose header row shows a small green pulsing ring + title "Finding autos near you…" (weight 700) and a grey subline "Nearby riders can see your request".
Scene 2 (0.6–1.3s): headline "नजिकैका राइडर, मिनेटमै" per-word staggers in above; `accent` underline under "मिनेटमै".
Scene 3 (1.3–2.1s): offer card 1 slides in from the right + fades: round avatar "RB" (green circle, white initials), name "Ram Bahadur" (weight 900), a `accent` yellow chip "★ 4.8", a grey chip "3 min away", price "Rs 70" (weight 900, right), a small plate pill "LU 1 PA 1001", and a green "Accept" button.
Scene 4 (2.1–2.8s): offer card 2 slides in below it the same way: "SK" / "Sita Kumari" / "★ 4.9" / "5 min away" / "Rs 65" / "Accept".
Scene 5 (2.8–4.0s): subline "Nearby riders in minutes" fades in; the tap dot presses card 1's Accept: the button compresses/springs, turns `primary-dark`, its label hard-swaps to "Accepted ✓", and card 1 gets a 2 px green border. Hold; the header ring stops pulsing.

## Frame 5 — Share the auto

- scene: Private vs Shared option cards; Shared is picked and a seat counter steps 1 → 2 → 3 with the total
- duration: 4s
- poster: 3.4s
- transition_in: wipe
- status: animated
- type: benefit_highlight
- beat: cheaper together
- blueprint: comparison-split (Adapt — two cards inside the phone, then a counter)
- focal: phone mockup (ride-kind choice + seat counter)
- roles: phone = cutout
- src: compositions/frames/05-share-auto.html

Adapt: keep the signature two paired cards entering from opposite wings with a slight mirrored tilt and the pill badge pop on the chosen one; then a seat counter develops underneath (value-scaled counter). No 3D camera.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place; sheet with the small grey label "Private or Shared?".
Scene 2 (0.6–1.4s): headline "सीटअनुसार सस्तो" fades up above; `accent` underline. Then two option cards enter from opposite sides with a mirrored ~6° tilt that settles flat: left "Private" (auto icon, "Rs 70", grey hint "Just you"), right "Shared" (two-people icon, "Rs 25 per seat", hint "Cheaper · same way").
Scene 3 (1.4–2.1s): the tap dot presses the Shared card: it gets a 2 px `primary` border and `accent-light` fill; a small green pill badge "Selected" spring-pops at its top-right corner.
Scene 4 (2.1–3.2s): a seat-counter row grows in under the cards: round "−", a big number, round "+", and a green total under the number. The tap dot presses "+" twice (at ~2.4 s and ~2.9 s): the number counts 1 → 2 → 3 with a scale-pop on each change and the total hard-swaps "Rs 25" → "Rs 50" → "Rs 75".
Scene 5 (3.2–4.0s): subline "Share the auto, pay per seat" fades in; the green button "Find shared auto · Rs 75" slides up at the sheet bottom. Hold.

## Frame 6 — Family can follow

- scene: ride in progress: an auto icon moves along the route, the red SOS pill and the Share-trip button sit over the map, a family bubble shows the shared link
- duration: 4s
- poster: 3.2s
- transition_in: crossfade
- status: animated
- type: benefit_highlight
- beat: safety
- blueprint: device-surface-showcase (Adapt — static-tour mechanic with live SVG internals)
- focal: phone mockup (ride screen)
- roles: phone = cutout
- src: compositions/frames/06-family-follow.html

Adapt: keep the held device; the flow inside is the trip itself — an SVG self-draw of the route and the auto icon travelling it (live internals keep the hold alive).
Scene 1 (0.0–0.7s): canvas `bg`; phone in place; screen: the full map (same style as frame 2) with a green pickup dot at lower-left and a red square drop marker at upper-right; a white top card "Your auto is on the way" (weight 700) with a 3-step progress row (Coming · Arrived · On trip) and a red round "SOS" pill at its right.
Scene 2 (0.7–1.4s): headline "परिवारले लाइभ हेर्न सक्छन्" per-word staggers above; `accent` underline under "लाइभ".
Scene 3 (1.4–2.6s): a green route line self-draws (SVG stroke) from the pickup dot to the drop marker in a gentle S-curve; a small auto icon (a rounded green rectangle with a yellow roof stripe and two dark wheels, ~40 px) travels along the drawn path and keeps moving slowly for the rest of the frame.
Scene 4 (2.6–3.3s): a white button "Share trip" (share icon) slides up at the screen bottom; the tap dot presses it; a small chat bubble (white, 14 px radius, tail) pops in over the map, mid-left: label "Family" (weight 700) and a green link line "yatragunj.app/t/8f2a…" with a tiny check mark.
Scene 5 (3.3–4.0s): subline "Family can follow your trip live" fades in. Hold; only the auto icon keeps moving; the SOS pill does one soft red glow pulse.

## Frame 7 — Pay how you like

- scene: Cash / eSewa / Khalti chips, eSewa gets picked, then a receipt card drops in with the fare and route
- duration: 4s
- poster: 3.4s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: payment + receipt
- blueprint: device-surface-showcase (Adapt — static-tour mechanic, screen state advances chip → receipt)
- focal: phone mockup (payment + receipt)
- roles: phone = cutout
- src: compositions/frames/07-pay-receipt.html

Adapt: keep the held device; two screen states inside it (payment chooser, then the receipt card arriving on top) — a card morph-anchor feel without 3D.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place; screen: dim map behind a white sheet with a small grey label "How will you pay?" and three chips in a row: "Cash" (wallet icon), "eSewa" (green circle mark), "Khalti" (purple circle mark) — white chips with a 2 px `border`.
Scene 2 (0.6–1.3s): headline "तपाईंलाई मन पर्ने तरिकाले तिर्नुहोस्" per-word staggers above (two lines allowed); `accent` underline under "तिर्नुहोस्".
Scene 3 (1.3–2.0s): the tap dot presses "eSewa": the chip fills `primary` green with white text and a check mark; a green button "Pay Rs 70 with eSewa" slides up.
Scene 4 (2.0–3.0s): a receipt card drops in from the top of the screen over the sheet (slide down 60 px + fade, `power3.out`): a green header block with a white check-circle icon, small label "भाडा", and "Rs 70" (weight 900, ~56 screen-px); below, on white: a two-row route timeline "Dhamboji Chowk" (green dot) → "Bheri Hospital" (red square), a grey line "1.9 km · 9 min", and "Paid by eSewa ✓" in green.
Scene 5 (3.0–4.0s): subline "Pay how you like" fades in; a tiny `accent` sparkle burst (6 dots) fires once from the check-circle and fades. Hold.

## Frame 8 — End card

- scene: green end card: logo, the name, "Download now" in both languages, and the one-line promise
- duration: 3.5s
- poster: 2.8s
- transition_in: crossfade
- status: animated
- type: cta
- beat: get the app
- blueprint: titlecard-reveal (Adapt — single card, one restrained move, hold)
- focal: assets/logo.png
- roles: logo.png = cutout (260 px, rounded corners 58 px)
- src: compositions/frames/08-end-card.html

Adapt: keep the signature single restrained reveal + still hold; the one move is a slide-up crossfade of the lines beneath a logo that is already there.
Scene 1 (0.0–0.5s): full-bleed `primary` green ground (own background clip). The logo tile fades in + settles from scale 0.94 → 1 at centre-top (~y 700 centre); a faint darker-green radial bloom behind it.
Scene 2 (0.5–1.2s): "यात्रागञ्ज" (weight 900, white, ~9 %) fades up under the tile (~y 940).
Scene 3 (1.2–2.0s): a white pill button (rounded 100 px, white fill, green text, weight 700) "डाउनलोड गर्नुहोस् · Download now" slides up + fades in at ~y 1130, ~70 % of width; a small tap dot presses it once (scale 1 → 0.96 → 1).
Scene 4 (2.0–2.7s): the promise line "नेपालगञ्जको आफ्नै अटो एप" (weight 700, white) and under it "Nepalgunj's own auto app" (weight 400, white 85 %) fade in at ~y 1290 / 1350.
Scene 5 (2.7–3.5s): held read; everything still; this is the final frame, so a gentle 0.3 s fade of the whole content group to 0 is allowed in the last 0.3 s (the ground stays green).
