---
workflow: product-launch-video
flow: automation
storyboard: no
message: "Yatragunj is a complete auto-booking platform for Nepalgunj: a passenger app, a rider app and an admin panel, working together in real time"
destination: presentation
aspect: 1920x1080
language: en
audience: the client (business owner) and their partners — a product walkthrough shown on a laptop / projector
length: 96s
angle: feature-showcase
narration: no
---

## Intent

A ~96-second landscape (16:9) product walkthrough of the whole Yatragunj platform for the client: what the
passenger app does, what the rider (driver) app does, what the admin panel does, and the technology that ties
them together. Calm, confident, detailed — closer to a keynote than an ad. English narrative text (headline +
three bullet points per scene); the app mockups keep the Nepali UI where the real apps show Nepali, because
that is what the client's users will see. No voice-over; music + light UI sound effects (in `assets/`).

## Assets

- capture/assets/logo.png — passenger app icon (green). Intro, overview, passenger section eyebrow, end card.
- capture/assets/logo-rider.png — rider app icon (yellow). Overview, rider section eyebrow.
- assets/bgm.mp3 (96.5 s) + assets/sfx/* — mounted by the orchestrator via audio_meta.json, never by frames.

## Customizations

- Landscape layout for every feature scene: text column on the LEFT (eyebrow chip, headline, three bullets
  revealing one by one), device mockup on the RIGHT (a phone for the apps, a browser window for the admin panel).
- Admin panel scenes reconstruct the real admin pages (dashboard, rides + live map, rider review + fares,
  people / SOS desk / support) as browser-window mockups.
- A "platform" diagram scene: the three clients around one API with realtime, database, payments, SMS, push.

## Notes

- Brand tokens: primary green #0F7B3F, dark green #0A5A2D, light green #E6F4EC, accent yellow #F5B400,
  ink #101418, muted #59616B, background #F2F4F6, white cards 18px radius, green buttons 16px radius.
  Section colours: Passenger = green, Rider = yellow (dark-green text), Admin = ink/dark (#101418 header).
- Fonts: Noto Sans Devanagari only (assets/fonts) — it covers Latin too.
- No stock photos, no invented features or numbers beyond `visible-text.txt`. Silent frames; audio at the root.
