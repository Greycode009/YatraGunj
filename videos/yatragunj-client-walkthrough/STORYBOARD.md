---
format: 1920x1080
duration: 96s
message: "Yatragunj is a complete auto-booking platform for Nepalgunj: a passenger app, a rider app and an admin panel, working together in real time"
arc: Feature-Benefit Cascade
audience: the client and partners (product walkthrough on a laptop / projector)
mode: autonomous
music: none
---

## Video direction

- **Palette system** (from `frame.md`): `primary` green #0F7B3F for buttons, headers, pins, chart bars and the PASSENGER section colour; `accent` yellow #F5B400 for the RIDER section colour (chips, eyebrow, underline; dark-green `primary-dark` #0A5A2D text on yellow) and small highlights; ink #101418 for the ADMIN section colour (eyebrow chip, browser-window title bar); canvas `bg` #F2F4F6 behind feature scenes; white `card-bg` cards with the soft shadow; `text` #101418; `text-muted` #59616B; `negative` red #D32F2F only for SOS and drop markers.
- **Type**: Noto Sans Devanagari only (assets/fonts/, 400 / 700 / 900; covers Latin). Headline weight 900, 64 px; bullets weight 700, 30 px with a 44 px round icon tile (`accent-light` fill, `primary` icon) to the left; eyebrow chip weight 700, 18 px, uppercase-looking tracking.
- **The recurring 16:9 stage** (frames 3–14): LEFT text column x 120–800: eyebrow chip at y≈150, headline at y≈210–300 (max two lines), three bullet rows starting y≈380 spaced 92 px (each: icon tile + one line of text, revealing one by one). RIGHT device: for app scenes a phone mockup (dark frame #101418, 12 px bezel, 48 px radius, 430 × 880 px, centred at x≈1400, y from 100 to 980 — the bottom sits in the keep-out band? NO: keep the phone between y 90 and y 890, i.e. 430 × 800 with a 36 px screen radius); for admin scenes a browser-window mockup (1000 × 640 px, x 860–1860, y 150–790; a 44 px dark #101418 title bar with three dots and a URL pill "admin.yatragunj.app", white body) showing the admin page with the green sidebar (#0A5A2D, 180 px wide, logo + nav items) and page content.
- **Motion grammar**: long-tail eases (`power3.out`; `back.out` for logo pops and chips); silent film — reveals paced to the second windows in each Scene; nothing dumped at t=0; the device content keeps changing through the back half; then hold. The tap dot (28 px translucent white circle with a 2 px `primary` ring, scale 1 → 0.8 → 1, then fades 0.2 s after) marks every tap; a cursor arrow (small dark pointer SVG) marks clicks in the admin scenes.
- **Rhythm**: frames 1, 2, 15, 16 are calm brand / diagram beats; frames 3–14 each reveal three bullets in rhythm with a UI state change on the device.
- **Negative list**: no stock photos, no AI gradients, no real browser chrome beyond the simple mockup, no narration text, no slideshow freeze, no screensaver drift. Keep everything above y 896 (the bottom 17 %).

## Frame 1 — Intro

- scene: green field; logo springs in; name, tagline and the three product names rise beneath
- duration: 4s
- poster: 3s
- transition_in: cut
- status: animated
- type: hook
- beat: brand hello
- blueprint: logo-assemble-lockup (Adapt)
- focal: assets/logo.png
- roles: logo.png = cutout (220 px, rounded 48 px)
- src: compositions/frames/01-intro.html

Adapt: mark spring-blooms on a cleared green stage, resolves into a centred lockup; no parts assembly.
Scene 1 (0.0–0.9s): full-bleed `primary` green ground (own clip). The logo tile spring-pops (scale 0.4 → 1, `back.out`) centred at x 960, y≈380, soft white bloom behind.
Scene 2 (0.9–1.6s): "Yatragunj" (weight 900, white, 96 px) slides up + fades at y≈560.
Scene 3 (1.6–2.4s): "Auto-rickshaw booking for Nepalgunj" (weight 400, white 85 %, 34 px) fades at y≈650; an `accent` yellow rule (160 × 6 px) draws between.
Scene 4 (2.4–3.2s): a row of three small white pills (weight 700, `primary-dark` text) "Passenger app" · "Rider app" · "Admin panel" pop in staggered at y≈760.
Scene 5 (3.2–4.0s): held read.

## Frame 2 — One platform, three apps

- scene: three columns — passenger phone (green), rider phone (yellow), admin window (dark) — connected to a central "Realtime API" node
- duration: 6s
- poster: 5s
- transition_in: crossfade
- status: animated
- type: product_intro
- beat: the shape of the product
- blueprint: constellation-hub (Adapt — three nodes around a hub, no camera push)
- focal: assets/logo.png
- roles: logo.png = supporting (passenger column badge), logo-rider.png = supporting (rider column badge)
- src: compositions/frames/02-overview.html

Adapt: keep the signature nodes springing in around a centre hub with connector lines; three nodes in a row, hub below them; no camera.
Scene 1 (0.0–0.8s): canvas `bg`; headline "One platform, three apps" (weight 900, 64 px, centred) fades up at y≈130.
Scene 2 (0.8–2.6s): three cards spring in staggered (left → right) at y 260–700, each 480 px wide at x≈220 / 720 / 1220: card 1 "Passenger app" with the green logo badge, a mini phone silhouette and the line "book an auto in 3 taps"; card 2 "Rider app" with the yellow logo badge, mini phone, "get rides, earn, get paid"; card 3 "Admin panel" with a dark browser-window badge, "run the whole operation". Each card's top edge carries a 6 px colour bar: green / yellow / ink.
Scene 3 (2.6–4.0s): a hub pill "Realtime API" (dark #101418, white text, with a small green pulsing dot) fades in centred at y≈800; three connector lines self-draw (SVG stroke, `primary`, 3 px) from each card's bottom centre to the hub.
Scene 4 (4.0–6.0s): small labels fade in along the lines: "offers · tracking · payments" (left), "requests · GPS · earnings" (middle), "approvals · fares · SOS" (right); then hold; the hub dot keeps a slow pulse.

## Frame 3 — Book an auto in 3 taps

- scene: PASSENGER — phone shows the map with a pin, then the price step; three bullets reveal on the left
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: booking
- blueprint: device-surface-showcase (Adapt — stepwise-flow: pin → price step)
- focal: phone mockup (passenger home → price)
- roles: phone = cutout; logo.png = supporting (eyebrow badge 28 px)
- src: compositions/frames/03-passenger-book.html

Adapt: held device; two screen states inside it (map + pin, then the price sheet) paced to the bullets.
Scene 1 (0.0–0.8s): canvas `bg`; the eyebrow chip "PASSENGER APP" (green chip, white text, with the 28 px green logo badge) and the headline "Book an auto in 3 taps" fade up on the left; the phone rises in on the right showing the passenger home: a light street map (off-white #F7F7F4, grey #D9DEE3 roads, pale-green park blobs), the small logo badge top-left, and a white bottom sheet "अटोले तपाईंलाई कहाँ लिन आओस्?" with a green button "पिकअप पक्का गर्नुहोस्".
Scene 2 (0.8–1.8s): bullet 1 "Drop a pin for pickup and destination" slides in (icon: map-marker); a green pin drops with a bounce into the map centre; the tap dot presses the button.
Scene 3 (1.8–3.4s): bullet 2 "Offer your price — or choose Shared, per seat" slides in (icon: cash); the screen advances (sheet grows): "Offer your price", "Rs 60" between − / +, two option cards "Private · Rs 70" and "Shared · Rs 25 per seat"; the tap dot taps "+" → "Rs 70".
Scene 4 (3.4–4.8s): bullet 3 "Distance, time and suggested fare before you book" slides in (icon: clock); chips "1.9 km" "9 min" "Suggested Rs 60" pop in on the sheet; green button "Find auto for Rs 70" slides up.
Scene 5 (4.8–6.0s): hold; a subtle green ripple around the pin.

## Frame 4 — Offers from nearby riders

- scene: PASSENGER — offers list, accept, then the live map with the auto approaching and the trip code
- duration: 6s
- poster: 5s
- transition_in: crossfade
- status: animated
- type: feature_showcase
- beat: matching
- blueprint: device-surface-showcase (Adapt — stepwise-flow: offers → driver card + live map)
- focal: phone mockup (offers → live ride)
- roles: phone = cutout; logo.png = supporting (eyebrow)
- src: compositions/frames/04-passenger-offers.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow "PASSENGER APP" + headline "Offers from nearby riders" fade up left; phone on the right shows "Finding autos near you…" with a pulsing ring.
Scene 2 (0.8–2.2s): bullet 1 "Riders send offers: price, rating, minutes away" slides in (icon: account-multiple); two offer cards slide into the screen: "Ram Bahadur · ★ 4.8 · 3 min away · Rs 70 · Accept" and "Sita Kumari · ★ 4.9 · 5 min away · Rs 65 · Accept".
Scene 3 (2.2–3.6s): bullet 2 "Verified rider and plate shown" slides in (icon: check-decagram); the tap dot presses the first Accept; the screen advances to the ride view: top card "Your auto is on the way" with steps Coming · Arrived · On trip, a driver card with avatar, "Ram Bahadur", a verified tick, and a plate "LU 1 PA 1001" drawn like a plate.
Scene 4 (3.6–5.0s): bullet 3 "Live map and a 4-digit trip code" slides in (icon: key-variant); a map area shows a green route with a small auto icon moving along it; a yellow trip-code box "4 8 2 1" pops in ("Tell this code to the rider").
Scene 5 (5.0–6.0s): hold; only the auto icon keeps moving.

## Frame 5 — Safe trip, easy payment

- scene: PASSENGER — SOS pill and Share trip, then payment chips and the receipt
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: safety + payment
- blueprint: device-surface-showcase (Adapt — two screen states: ride with SOS / share, then receipt)
- focal: phone mockup (ride → receipt)
- roles: phone = cutout; logo.png = supporting (eyebrow)
- src: compositions/frames/05-passenger-safety-pay.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow + headline "Safe trip, easy payment" fade up; phone shows the ride map with a red round "SOS" pill top-right and a white "Share trip" button.
Scene 2 (0.8–2.2s): bullet 1 "SOS alerts support and your emergency contact" slides in (icon: shield-alert); the SOS pill pulses once; a small banner slides in on the screen "Support alerted · SMS sent to your contact".
Scene 3 (2.2–3.6s): bullet 2 "Share a live tracking link with family" slides in (icon: share-variant); the tap dot presses Share trip; a chat bubble "Family · yatragunj.app/t/8f2a… ✓" pops in.
Scene 4 (3.6–5.0s): bullet 3 "Pay by cash, eSewa or Khalti — with a receipt" slides in (icon: receipt); the screen advances to the receipt: chips "Cash" "eSewa ✓" "Khalti", a receipt card with green header "भाडा Rs 70", route "Dhamboji Chowk → Bheri Hospital", "1.9 km · 9 min", "Paid by eSewa ✓".
Scene 5 (5.0–6.0s): hold; a small `accent` sparkle burst on the receipt's check icon.

## Frame 6 — Everything a regular needs

- scene: PASSENGER — saved places chips, ride history, and a support ticket with a reply
- duration: 5s
- poster: 4.2s
- transition_in: crossfade
- status: animated
- type: benefit_highlight
- beat: retention features
- blueprint: grid-card-assemble (Adapt — a short list assembling inside the phone)
- focal: phone mockup (history + places + support)
- roles: phone = cutout; logo.png = supporting (eyebrow)
- src: compositions/frames/06-passenger-extras.html

Scene 1 (0.0–0.7s): canvas `bg`; eyebrow + headline "Everything a regular needs" fade up; phone shows the home sheet with a row of chips "🏠 Home" "💼 Work" "Bheri Hospital" "BP Chowk" (use inline SVG icons, not emoji).
Scene 2 (0.7–1.9s): bullet 1 "Home / Work shortcuts and recent places" slides in (icon: map-marker-star); the chips pop in staggered.
Scene 3 (1.9–3.1s): bullet 2 "Ride history and ratings" slides in (icon: history); the screen advances to "My rides": two ride cards assemble (date, route, rider, "Rs 60", 5 small stars).
Scene 4 (3.1–4.2s): bullet 3 "Report a problem — answered in the app" slides in (icon: headset); a ticket card slides in: "Asked for more money" / "The rider asked for Rs 20 more…" and a light-green reply block "Reply from support: Sorry about that — Rs 20 credited."
Scene 5 (4.2–5.0s): hold.

## Frame 7 — Register once, get approved

- scene: RIDER — registration steps (details, vehicle, documents) then "Approved"
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: onboarding
- blueprint: device-surface-showcase (Adapt — stepwise-flow)
- focal: phone mockup (registration)
- roles: phone = cutout; logo-rider.png = supporting (eyebrow badge 28 px)
- src: compositions/frames/07-rider-register.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow chip "RIDER APP" (yellow chip, dark-green text, with the yellow logo badge) + headline "Register once, get approved" fade up; phone shows a green header "Registration" with a 3-step row "Details · Vehicle · Documents".
Scene 2 (0.8–2.2s): bullet 1 "Details, vehicle and document photos" slides in (icon: card-account-details); form rows fill in: "Ram Bahadur Tharu", "LU 1 PA 1001 · 3 seats", then three document tiles "Licence ✓", "Bluebook ✓", "Auto photo ✓" pop in.
Scene 3 (2.2–3.6s): bullet 2 "Admin reviews and approves" slides in (icon: clipboard-check); the screen shows a status card "Pending review" (yellow) that hard-swaps to "Approved ✓" (green) with a spring-pop.
Scene 4 (3.6–5.0s): bullet 3 "Status shown in the app" slides in (icon: cellphone-check); a green button "GO ONLINE" slides up.
Scene 5 (5.0–6.0s): hold.

## Frame 8 — Go online, get requests

- scene: RIDER — Online toggle, then a request card with countdown, Accept / Counter offer
- duration: 6s
- poster: 5s
- transition_in: crossfade
- status: animated
- type: feature_showcase
- beat: the request
- blueprint: device-surface-showcase (Adapt — static-tour with a countdown ring)
- focal: phone mockup (home → request)
- roles: phone = cutout; logo-rider.png = supporting (eyebrow)
- src: compositions/frames/08-rider-requests.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow "RIDER APP" + headline "Go online, get requests" fade up; phone shows the rider home: green header "नमस्ते, Ram" with chips "LU 1 PA 1001" (yellow) "Approved ✓", a round GO ONLINE button; the tap dot presses it → dark "Online" chip, "Waiting for requests…".
Scene 2 (0.8–2.2s): bullet 1 "Requests near you, with a countdown" slides in (icon: bell-ring); a request card slides up: "New ride request", "Dhamboji Chowk · 400 m away → Bheri Hospital · 1.9 km", "Sita Sharma ★ 4.9", "Rs 70", a 15-s countdown ring ticking.
Scene 3 (2.2–3.6s): bullet 2 "Accept, or counter-offer your price" slides in (icon: swap-horizontal); buttons "Accept Rs 70" and "Counter offer" slide up; the tap dot presses Counter offer; a small sheet shows "Rs 80 · Send offer".
Scene 4 (3.6–5.0s): bullet 3 "Passenger details once accepted" slides in (icon: account); the card hard-swaps to "Accepted ✓" with the passenger's phone row "98XXXXXXXX · Call" and the pickup landmark "near Dhamboji chowk".
Scene 5 (5.0–6.0s): hold.

## Frame 9 — Run the trip

- scene: RIDER — trip steps with code entry, then the shared-trip list with "Collect Rs 25 from Sita"
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: the trip
- blueprint: device-surface-showcase (Adapt — stepwise-flow: code → on trip → shared list)
- focal: phone mockup (trip → shared)
- roles: phone = cutout; logo-rider.png = supporting (eyebrow)
- src: compositions/frames/09-rider-trip.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow + headline "Run the trip" fade up; phone shows the active ride: "Sita Sharma · Dhamboji Chowk", steps "Arrived · Code · Start · End", four empty code boxes and a keypad.
Scene 2 (0.8–2.2s): bullet 1 "Arrived → trip code → Start → End" slides in (icon: progress-check); the code boxes fill 4·8·2·1 (tap dots on keys), "Start trip" is pressed, the steps advance to "On trip".
Scene 3 (2.2–3.6s): bullet 2 "Shared trips: several passengers, one auto" slides in (icon: account-group); the screen advances to "Shared trip · 4/4 seats" with three passenger rows (Sita Sharma 1 seat Rs 25 · Bikash Thapa 2 seats Rs 50 · Anita K.C. 1 seat Rs 25) sliding in.
Scene 4 (3.6–5.0s): bullet 3 "Collect the right amount from each" slides in (icon: cash-check); a light-green line "Collect Rs 25 from Sita ✓" slides up at the bottom of the card.
Scene 5 (5.0–6.0s): hold.

## Frame 10 — Earnings and wallet

- scene: RIDER — earnings tiles count up, 7-day bars grow, wallet with dues and eSewa / Khalti
- duration: 5s
- poster: 4.2s
- transition_in: crossfade
- status: animated
- type: benefit_highlight
- beat: money
- blueprint: dataviz-countup (Adapt — tiles + bars inside the phone, no camera)
- focal: phone mockup (earnings)
- roles: phone = cutout; logo-rider.png = supporting (eyebrow)
- src: compositions/frames/10-rider-earnings.html

Scene 1 (0.0–0.7s): canvas `bg`; eyebrow + headline "Earnings and wallet" fade up; phone shows a green header "Earnings".
Scene 2 (0.7–1.9s): bullet 1 "Today, 7 days and every ride" slides in (icon: chart-bar); three tiles pop in with count-ups "Today Rs 1,250", "7 days Rs 7,840", "Rides 46"; a chart card with seven bars growing.
Scene 3 (1.9–3.1s): bullet 2 "Commission tracked automatically" slides in (icon: percent); a ride row appears under the chart: "Dhamboji → Bheri · Rs 70 · commission Rs 7".
Scene 4 (3.1–4.2s): bullet 3 "Pay dues via eSewa or Khalti" slides in (icon: wallet); a wallet card slides up: "Balance +Rs 560", chips "eSewa" "Khalti", "Pay dues online".
Scene 5 (4.2–5.0s): hold.

## Frame 11 — Dashboard at a glance

- scene: ADMIN — browser window: green sidebar, KPI cards counting up, a 7-day chart, a "rides now" list
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: admin overview
- blueprint: dataviz-countup (Adapt — KPI tiles + chart inside a browser window)
- focal: browser mockup (admin dashboard)
- roles: browser = cutout
- src: compositions/frames/11-admin-dashboard.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow chip "ADMIN PANEL" (ink chip, white text, with a small browser-window glyph) + headline "Dashboard at a glance" fade up; the browser window rises in on the right: dark title bar with the URL pill "admin.yatragunj.app", a dark-green sidebar (logo tile + "Yatragunj Admin", nav items Dashboard · SOS · Rides · People · Riders · Fares · Insights · Live map · Support, "Dashboard" highlighted), and a page header "Dashboard".
Scene 2 (0.8–2.2s): bullet 1 "Autos online and rides happening now" slides in (icon: access-point); two big KPI cards pop in: "Autos online now · 14" and "Rides happening now · 6" with count-ups.
Scene 3 (2.2–3.6s): bullet 2 "Today's numbers and fares" slides in (icon: calendar-today); a row of four small stats pops in: "Requested 58", "Completed 51", "Cancelled 4", "No auto 3", then "Fares Rs 3,420 · Commission Rs 342 · Paid online Rs 980".
Scene 4 (3.6–5.0s): bullet 3 "7-day trend" slides in (icon: chart-line); a chart card with seven green bars grows; a small "Rides happening now" list with two rows ("Ram B. → Bheri Hospital · On trip", "Sita K. → Bus Park · Coming") slides in beside it.
Scene 5 (5.0–6.0s): hold; the cursor arrow drifts to rest.

## Frame 12 — Rides and live map

- scene: ADMIN — rides table with filter tabs, a ride detail with map + timeline, then the live map of autos
- duration: 6s
- poster: 5s
- transition_in: crossfade
- status: animated
- type: feature_showcase
- beat: operations
- blueprint: device-surface-showcase (Adapt — browser window, page states: rides list → ride detail → live map)
- focal: browser mockup (rides)
- roles: browser = cutout
- src: compositions/frames/12-admin-rides-map.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow "ADMIN PANEL" + headline "Rides and live map" fade up; the browser window shows the Rides page: filter tabs "Live · Completed · Cancelled · No auto", a date range, and a table with four rows (time, passenger, rider, route, fare, status badge).
Scene 2 (0.8–2.2s): bullet 1 "Every ride: map, timeline, offers, ratings" slides in (icon: map-search); the cursor clicks a row; the page swaps to a ride detail: a small map with pickup/drop and a route, a vertical timeline "Requested 10:02 · Accepted 10:03 · Arrived 10:08 · Started 10:09 · Completed 10:18", an offers list and two star ratings.
Scene 3 (2.2–3.6s): bullet 2 "Filter live, completed, cancelled" slides in (icon: filter-variant); back on the list, the cursor clicks "Live" and the rows filter down to two with green "ON TRIP" / "COMING" badges.
Scene 4 (3.6–5.0s): bullet 3 "End a stuck ride in one click" slides in (icon: stop-circle); a red outlined button "End this ride" is clicked; a small confirm dialog "Reason…" appears and the badge becomes "CANCELLED BY ADMIN". Then the page swaps to the Live map: a city map with eight small auto markers and one hovered tooltip "Ram Bahadur · LU 1 PA 1001".
Scene 5 (5.0–6.0s): hold; auto markers nudge slightly.

## Frame 13 — Riders and fares

- scene: ADMIN — rider review page with document thumbnails and Approve / Reject, then the Fares editor with a live example
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: feature_showcase
- beat: control
- blueprint: device-surface-showcase (Adapt — browser window, two page states)
- focal: browser mockup (riders → fares)
- roles: browser = cutout
- src: compositions/frames/13-admin-riders-fares.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow + headline "Riders and fares" fade up; browser shows the Riders review queue: a list with status badges (PENDING REVIEW yellow, APPROVED green) and a detail panel for "Ram Bahadur Tharu" with three document tiles (Licence, Bluebook, Auto photo — grey placeholders with a small image icon).
Scene 2 (0.8–2.2s): bullet 1 "Document review: approve, reject, suspend" slides in (icon: file-check); the cursor clicks "Approve" on each tile (ticks appear), then the big green "Approve rider" button; the badge swaps to APPROVED.
Scene 3 (2.2–3.6s): bullet 2 "Fare rules in rupees with a live example" slides in (icon: cash-multiple); the page swaps to Fares: a form "E-rickshaw private — Base Rs 30 · Per km Rs 15 · Per minute Rs 1 · Minimum Rs 40 · Offer range 70 % – 150 %" and a live example card "2 km · 8 min → Rs 68" that updates when the cursor changes "Per km" from 15 to 16 (example → Rs 70).
Scene 4 (3.6–5.0s): bullet 3 "Commission percentage per ride type" slides in (icon: percent); a "Commission 10 %" field is highlighted with a yellow glow; a second rule row "E-rickshaw shared — Rs 25 per seat" appears below.
Scene 5 (5.0–6.0s): hold.

## Frame 14 — People, SOS and support

- scene: ADMIN — people search with Block, the red SOS banner and an alert card, then a support ticket reply
- duration: 6s
- poster: 5s
- transition_in: crossfade
- status: animated
- type: feature_showcase
- beat: care
- blueprint: device-surface-showcase (Adapt — browser window, three page states)
- focal: browser mockup (people → SOS → support)
- roles: browser = cutout
- src: compositions/frames/14-admin-people-sos-support.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow + headline "People, SOS and support" fade up; browser shows the People page: a search box "98…", a result row "Sita Sharma · passenger · 12 rides · ★ 4.9" and a person card with "Block" (outlined red) and a wallet line.
Scene 2 (0.8–2.2s): bullet 1 "Search people, block or unblock" slides in (icon: account-search); the cursor types into the search (type-on), the row appears; "Block" is hovered.
Scene 3 (2.2–3.6s): bullet 2 "SOS desk with location and ride" slides in (icon: alarm-light); a red banner slides down across the top of the page "🚨 1 open SOS alert" (use an inline SVG icon, not emoji), and the page swaps to the SOS desk: an alert card "Sita Sharma · passenger · 10:14 · Dhamboji Chowk" with a small map pin and buttons "I'm handling it" / "Resolve"; the cursor clicks "I'm handling it".
Scene 4 (3.6–5.0s): bullet 3 "Support tickets with push replies" slides in (icon: headset); the page swaps to Support: an OPEN ticket card "From a passenger · Asked for more money · 'The rider asked for Rs 20 more…'" with a reply box; the cursor types "Sorry about that — Rs 20 credited." and clicks "Send and close"; the badge swaps to ANSWERED and a small phone-notification toast pops at the window corner "Reply from Yatragunj support".
Scene 5 (5.0–6.0s): hold.

## Frame 15 — Built to run in Nepal

- scene: a platform diagram — apps and admin around the API, with database, realtime, payments, SMS and push nodes
- duration: 6s
- poster: 5s
- transition_in: wipe
- status: animated
- type: benefit_highlight
- beat: trust
- blueprint: constellation-hub (Adapt — hub with satellites, labels reveal in sequence; no camera)
- focal: diagram
- roles: logo.png = supporting (hub badge)
- src: compositions/frames/15-platform.html

Scene 1 (0.0–0.8s): canvas `bg`; eyebrow chip "PLATFORM" (green chip) + headline "Built to run in Nepal" fade up on the left (text column as usual, x 120–800).
Scene 2 (0.8–2.2s): bullet 1 "Phone + SMS login, Nepali and English" slides in (icon: cellphone-message); on the right (x 880–1840, y 150–860) a hub node "Yatragunj API · Node.js · realtime" (dark pill with the small logo badge) pops in at the centre; two satellite nodes pop in with connector lines: "SMS OTP login" and "नेपाली + English".
Scene 3 (2.2–3.6s): bullet 2 "eSewa and Khalti verified server-side" slides in (icon: shield-check); satellites "eSewa" (green dot) and "Khalti" (purple dot) pop in with a small "verified ✓" tag on their lines.
Scene 4 (3.6–5.0s): bullet 3 "Realtime, PostGIS geo search, push notifications" slides in (icon: broadcast); satellites "PostgreSQL + PostGIS", "Redis", "Push notifications", "Live tracking (Socket.IO)" pop in; a small footer line under the diagram: "Docker · hosted demo · Android APKs · 180 automated tests".
Scene 5 (5.0–6.0s): hold; the hub dot pulses slowly.

## Frame 16 — End card

- scene: green end card: logo, "Yatragunj", "Ready for Nepalgunj", "Demo build available today"
- duration: 4s
- poster: 3.2s
- transition_in: crossfade
- status: animated
- type: cta
- beat: close
- blueprint: titlecard-reveal (Adapt — single card, one restrained move, hold)
- focal: assets/logo.png
- roles: logo.png = cutout (200 px, rounded 44 px)
- src: compositions/frames/16-end-card.html

Scene 1 (0.0–0.5s): full-bleed `primary` green ground (own clip). The logo tile fades in + settles (scale 0.94 → 1) centred at y≈380; faint darker-green bloom.
Scene 2 (0.5–1.2s): "Yatragunj" (weight 900, white, 88 px) fades up at y≈560.
Scene 3 (1.2–2.0s): "Ready for Nepalgunj" (weight 700, white, 40 px) slides up at y≈660.
Scene 4 (2.0–2.8s): a white pill "Demo build available today" (`primary-dark` text, weight 700) fades in at y≈770; three tiny pills "Passenger app · Rider app · Admin panel" under it.
Scene 5 (2.8–4.0s): held read; final frame — a gentle 0.3 s fade of the content group at the very end is allowed (ground stays green).
