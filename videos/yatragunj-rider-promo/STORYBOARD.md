---
format: 1080x1920
duration: 30s
message: "Earn more with your auto — go online, take rides near you, see every rupee"
arc: Feature-Benefit Cascade
audience: auto / e-rickshaw drivers in Nepalgunj
mode: autonomous
music: none
---

## Video direction

- **Palette system** (from `frame.md`): `primary` green #0F7B3F for buttons, headers, pins, chart bars; `accent` yellow #F5B400 is the RIDER brand ground for the logo intro and the end card (dark-green `primary-dark` #0A5A2D text on it) and for plate chips / one underline per headline; canvas `bg` #F2F4F6 behind feature scenes; white `card-bg` cards with the soft shadow; `text` #101418 on light; `negative` red only for a countdown ring's last seconds.
- **Type**: Noto Sans Devanagari only (assets/fonts/, weights 400 / 700 / 900). Nepali headline weight 900 ~58 px, top-anchored; English subline weight 400 ~28 px `text-muted`.
- **The recurring stage** (frames 2–7): the same phone mockup as the passenger ad — dark rounded device frame (#101418, ~12 px bezel, 48 px corner radius) ~520 px wide × ~1040 px tall, centred (x 280–800), top y≈500, bottom y≈1540. Headline at y≈190–330, subline y≈350–390. The rider app's home has a GREEN header band (28 px bottom radius) inside the screen with white text; the rest of the screen is `bg` with white cards.
- **Motion grammar**: long-tail eases (`power3.out`; `back.out` only for logo pops and chips); silent film — reveals paced to the second windows in each Scene, never dumped at t=0, content keeps arriving through the back half, then holds. During holds only live UI internals (a pulsing "waiting" ring, a countdown ring ticking).
- **Rhythm**: frames 1 and 8 are calm brand beats; frames 2–7 each have one tap moment (the tap dot: a 28 px translucent white circle with a 2 px #0F7B3F ring, scales 1 → 0.8 → 1, then fades out 0.2 s after the press so it never covers text).
- **Negative list**: no stock photos, no AI gradients, no browser chrome/cursors, no narration text, no sentence copy beyond headline + subline + the UI's own labels, no slideshow freeze, no screensaver drift.

## Frame 1 — Logo intro

- scene: solid yellow field; the rider app icon springs in, then the name and tagline rise beneath it
- duration: 3s
- poster: 2.2s
- transition_in: cut
- status: animated
- type: hook
- beat: brand hello
- blueprint: logo-assemble-lockup (Adapt)
- focal: assets/logo-rider.png
- roles: logo-rider.png = cutout (the hero mark, 300 px, rounded corners 66 px)
- src: compositions/frames/01-logo-intro.html

Adapt: the mark spring-blooms from zero on a cleared yellow stage and resolves into a centred lockup; no parts assembly.
Scene 1 (0.0–0.9s): full-bleed `accent` yellow ground (own background clip). The logo tile spring-pops from scale 0.4 / opacity 0 to scale 1 at ~y 760 centre, `back.out` overshoot, a soft darker-yellow (#E0A400) bloom behind it that fades. Centered hero ~28 % of width.
Scene 2 (0.9–1.6s): the wordmark "यात्रागञ्ज राइडर" (weight 900, `primary-dark`, ~8 % of width, may wrap to two lines) slides up 24 px + fades in under the tile (~y 1010).
Scene 3 (1.6–2.3s): the tagline "Earn with your auto in Nepalgunj" (weight 400, `primary-dark` 85 %, ~2.8 %) fades in beneath; a thin `primary` green rule (120 × 6 px) draws left→right between name and tagline.
Scene 4 (2.3–3.0s): held read; the bloom keeps a barely visible slow pulse.

## Frame 2 — Go online

- scene: rider home: green header with name and plate chip; a big round GO ONLINE button is tapped and becomes "Online · waiting for requests"
- duration: 4s
- poster: 3.2s
- transition_in: crossfade
- status: animated
- type: product_intro
- beat: how the day starts
- blueprint: device-surface-showcase (Adapt — static-tour mechanic, one screen, state change inside)
- focal: phone mockup (rider home)
- roles: phone = cutout
- src: compositions/frames/02-go-online.html

Adapt: held device; the flow inside is one state change — offline → online.
Scene 1 (0.0–0.7s): canvas `bg`. The phone rises 40 px + fades in at its stage position. Screen: a `primary` green header band (top ~26 % of the screen, 28 px bottom radius) with a round avatar "RB" (white initials on `primary-dark`), small white text "यात्रागञ्ज राइडर", a big white greeting "नमस्ते, Ram" (weight 900), and two chips below: `accent` yellow "LU 1 PA 1001" and light-green "Approved ✓". Below the header: `bg`.
Scene 2 (0.7–1.4s): headline "अनलाइन हुनुहोस्, सवारी पाउनुहोस्" per-word staggers in above the phone; `accent` underline under the first word.
Scene 3 (1.4–2.3s): a white card slides up into the lower screen: a large round button (160 px) with a power icon and "GO ONLINE" (weight 900, white on `primary`), under it muted text "Tap to start receiving requests".
Scene 4 (2.3–3.1s): the tap dot presses the round button (compress + spring); the button turns `primary-dark`, a dark pill chip "Online" spring-pops into the header's chip row, and the card text hard-swaps to "Waiting for requests…" with a soft pulsing green ring around the button.
Scene 5 (3.1–4.0s): subline "Go online, get rides" fades in. Hold; only the ring pulses (bounded, low amplitude).

## Frame 3 — Requests near you

- scene: a request card slides up — pickup 400 m away, Rs 70, a 15-second countdown ring, Accept / Counter offer — and Accept is tapped
- duration: 4s
- poster: 3.2s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: the request
- blueprint: device-surface-showcase (Adapt — static-tour mechanic with a stat ring)
- focal: phone mockup (request card)
- roles: phone = cutout
- src: compositions/frames/03-new-request.html

Adapt: held device; the signature is the card arriving and the countdown ring ticking (progress-ring fill from `stat-bars-and-fills`), finished by a tap.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place with the green header (compact: avatar + "Online" chip) and `bg` below.
Scene 2 (0.6–1.3s): headline "नजिकैको अनुरोध, तपाईंको छनोट" per-word staggers above; `accent` underline under "छनोट".
Scene 3 (1.3–2.2s): a white request card slides up from the screen bottom: title "New ride request" (weight 900), a timeline row: green dot "Dhamboji Chowk · 400 m away" and red square "Bheri Hospital · 1.9 km", passenger row with avatar "SS", "Sita Sharma" and a yellow chip "★ 4.9"; at the right a big "Rs 70" (weight 900). A circular countdown ring (56 px) with "15" in the middle starts ticking down (ring sweeps, number steps 15 → 14 → 13 … about one per 0.25 s for the demo).
Scene 4 (2.2–2.9s): two buttons slide up inside the card: green "Accept Rs 70" and white outlined "Counter offer".
Scene 5 (2.9–4.0s): subline "Requests near you, your call" fades in; the tap dot presses Accept: the button compresses/springs, turns `primary-dark`, label hard-swaps to "Accepted ✓"; the ring stops and turns fully green. Hold.

## Frame 4 — Name your price

- scene: the counter-offer sheet: Rs 70 between − and +, a tap on + makes Rs 80, Send offer, then an "Offer sent" chip
- duration: 4s
- poster: 3.2s
- transition_in: crossfade
- status: animated
- type: feature_showcase
- beat: bargaining from the rider's side
- blueprint: device-surface-showcase (Adapt — in-place token swap on the price)
- focal: phone mockup (counter offer)
- roles: phone = cutout
- src: compositions/frames/04-counter-offer.html

Adapt: held device; signature state change is the price token swap triggered by the tap, then a chip pop.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place: compact green header; a white sheet fades in with the label "Your price" (`text-muted`, weight 700), a row: round "−", big "Rs 70" (weight 900), round "+"; grey hint "Passenger offered Rs 70".
Scene 2 (0.6–1.3s): headline "आफ्नो मूल्य भन्नुहोस्" per-word staggers above; `accent` underline under "मूल्य".
Scene 3 (1.3–2.0s): the green button "Send offer Rs 70" slides up at the sheet bottom.
Scene 4 (2.0–2.8s): the tap dot presses "+": compress/spring; the price hard-swaps "Rs 70" → "Rs 80" with a scale-pop; the button label swaps to "Send offer Rs 80".
Scene 5 (2.8–4.0s): the tap dot presses the button at ~2.9 s; a light-green chip "Offer sent ✓" spring-pops above the button; subline "Name your price" fades in. Hold.

## Frame 5 — Enter the code

- scene: active ride card with steps Arrived → Code → Start → End; four code boxes fill 4·8·2·1 from a keypad, Start trip is tapped, steps advance
- duration: 4s
- poster: 3.3s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: the trip starts safely
- blueprint: device-surface-showcase (Adapt — stepwise-flow mechanic: code entry → start)
- focal: phone mockup (trip code)
- roles: phone = cutout
- src: compositions/frames/05-trip-code.html

Adapt: held device; the flow completes its loop inside the screen — digits land one by one (discrete text sequence), then the button press advances the step row.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place: compact header; a white top card "Sita Sharma · Dhamboji Chowk" with a 4-step progress row "Arrived · Code · Start · End" (first two steps green, rest grey).
Scene 2 (0.6–1.3s): headline "कोड हाल्नुहोस्, यात्रा सुरु" per-word staggers above; `accent` underline under "कोड".
Scene 3 (1.3–2.4s): a white card with four empty code boxes (56 px, 2 px `border`) and a 3×4 keypad below it fades in; the tap dot taps four keys in turn (~0.25 s apart) and the boxes fill "4" "8" "2" "1" one at a time (each box flashes `accent-light` as it fills).
Scene 4 (2.4–3.1s): the green button "Start trip" slides up; the tap dot presses it; the step row advances (the "Start" step turns green and a small "On trip" chip appears in the top card).
Scene 5 (3.1–4.0s): subline "Enter the code, start the trip" fades in. Hold.

## Frame 6 — More passengers, one trip

- scene: shared-trip screen: three passenger rows with seats and fares, a "3/4 seats" chip and "Collect Rs 25 from Sita"
- duration: 4s
- poster: 3.2s
- transition_in: crossfade
- status: animated
- type: benefit_highlight
- beat: earn more per trip
- blueprint: grid-card-assemble (Adapt — a 3-row list inside the phone)
- focal: phone mockup (shared trip)
- roles: phone = cutout
- src: compositions/frames/06-shared-trip.html

Adapt: keep the staggered self-assembly of rows into a list; three rows inside the device, finished by the collect line.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place: compact header; a white card header row "Shared trip" (weight 900) with a light-green chip "1/4 seats".
Scene 2 (0.6–1.3s): headline "एकै यात्रामा धेरै यात्रु" per-word staggers above; `accent` underline under "धेरै".
Scene 3 (1.3–2.6s): three passenger rows slide in from the right one after another (~0.4 s apart): avatar initials + name + "1 seat · Rs 25" / "2 seats · Rs 50" / "1 seat · Rs 25" ("Sita Sharma", "Bikash Thapa", "Anita K.C."); the seats chip hard-swaps 1/4 → 3/4 → 4/4 as rows land.
Scene 4 (2.6–3.3s): a highlighted light-green line slides up at the card bottom: a small cash icon + "Collect Rs 25 from Sita" (weight 700, `primary-dark`), with a tiny green check pill.
Scene 5 (3.3–4.0s): subline "More passengers, one trip" fades in. Hold.

## Frame 7 — Every rupee, clear

- scene: earnings tiles (Today Rs 1,250 · 7 days Rs 7,840 · Rides 46), a 7-bar chart grows, then a wallet card with eSewa / Khalti and "Pay dues online"
- duration: 4s
- poster: 3.3s
- transition_in: wipe
- status: animated
- type: benefit_highlight
- beat: transparency
- blueprint: dataviz-countup (Adapt — count-up tiles + bars inside the phone, no camera push)
- focal: phone mockup (earnings + wallet)
- roles: phone = cutout
- src: compositions/frames/07-earnings-wallet.html

Adapt: keep the count-up and bar-growth signature (value counters + `stat-bars-and-fills`), inside the held device; no camera move.
Scene 1 (0.0–0.6s): canvas `bg`; phone in place: compact header with the title "Earnings".
Scene 2 (0.6–1.3s): headline "हरेक रुपैयाँ स्पष्ट" fades up above; `accent` underline under "स्पष्ट".
Scene 3 (1.3–2.3s): three white stat tiles pop in staggered: "Today" with "Rs 1,250" counting up from 0, "7 days" "Rs 7,840" counting up, "Rides" "46" counting up (weight 900 values in `primary`).
Scene 4 (2.3–3.1s): a white chart card slides up: seven green bars grow from zero height in a stagger (today's bar `primary`, others `accent-light`-tinted green), day labels under them.
Scene 5 (3.1–4.0s): a wallet card slides up at the bottom: "Balance" with "+Rs 560" (green), two chips "eSewa" (green mark) "Khalti" (purple mark) and a muted line "Pay dues online"; subline "Every rupee, clear" fades in. Hold.

## Frame 8 — End card

- scene: yellow end card: rider logo, the name, "Register today" in both languages, and the one-line promise
- duration: 3.5s
- poster: 2.8s
- transition_in: crossfade
- status: animated
- type: cta
- beat: join
- blueprint: titlecard-reveal (Adapt — single card, one restrained move, hold)
- focal: assets/logo-rider.png
- roles: logo-rider.png = cutout (260 px, rounded corners 58 px)
- src: compositions/frames/08-end-card.html

Adapt: single restrained reveal + still hold; the one move is a slide-up crossfade of the lines beneath a logo that is already there.
Scene 1 (0.0–0.5s): full-bleed `accent` yellow ground (own background clip). The logo tile fades in + settles from scale 0.94 → 1 at ~y 700 centre; a faint darker-yellow radial bloom behind it.
Scene 2 (0.5–1.2s): "यात्रागञ्ज राइडर" (weight 900, `primary-dark`, ~8 %) fades up under the tile (~y 940).
Scene 3 (1.2–2.0s): a `primary` green pill button (rounded 100 px, white text, weight 700) "आजै दर्ता गर्नुहोस् · Register today" slides up + fades in at ~y 1130, ~72 % of width; the tap dot presses it once and fades.
Scene 4 (2.0–2.7s): the promise line "आफ्नो अटोबाट कमाउनुहोस्" (weight 700, `primary-dark`) and under it "Earn with your own auto" (weight 400, `primary-dark` 85 %) fade in at ~y 1290 / 1350.
Scene 5 (2.7–3.5s): held read; final frame — a gentle 0.3 s fade of the content group in the last 0.3 s is allowed (the ground stays yellow).
