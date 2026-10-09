---
workflow: product-launch-video
flow: automation
storyboard: no
message: "Earn more with your auto — go online, take rides near you, see every rupee"
destination: social-vertical
aspect: 1080x1920
language: ne+en
audience: auto / e-rickshaw drivers in Nepalgunj (owners and hired drivers)
length: 30s
angle: feature-showcase
narration: no
---

## Intent

A ~30-second vertical recruiting ad for the **Yatragunj Rider** app (यात्रागञ्ज राइडर) — the driver side of the
Yatragunj auto-booking service in Nepalgunj. Plays on Facebook / TikTok / WhatsApp status and in auto stands.
Same clean app-showcase style as the passenger ad (sister video in `videos/yatragunj-promo`), but with the
rider brand variant: yellow accents and the yellow rider app icon. Big Nepali headline per scene, smaller
English subline. No voice-over; background music + UI sound effects (already in `assets/`).

## Assets

- capture/assets/logo-rider.png — the rider app icon (yellow square, dark-green e-rickshaw under a green pin). Logo intro + end card. Use as-is.
- assets/bgm.mp3 — background music (30.5 s, already trimmed and faded); assets/sfx/*.wav|mp3 — UI sound effects. Mounted by the orchestrator via audio_meta.json, never by frames.

## Customizations

- Phone mockups reconstruct the rider app screens described in `capture/extracted/visible-text.txt`: the green
  header with the driver's name and plate chip, the big online toggle, request cards with a countdown ring,
  the trip-code keypad, the shared-trip passenger list, the earnings bar chart and wallet.
- Every feature scene: Nepali headline (bold) on top, English subline underneath, exactly as written.
- End card: yellow ground, rider logo, "यात्रागञ्ज राइडर", "आजै दर्ता गर्नुहोस् · Register today".

## Notes

- Brand tokens: primary green #0F7B3F, dark green #0A5A2D, light green #E6F4EC, accent yellow #F5B400,
  ink #101418, muted #59616B, background #F2F4F6, white cards 18px radius, green buttons 16px radius.
  Rider variant: logo intro and end card sit on YELLOW (#F5B400) with dark-green (#0A5A2D) text.
- Fonts: Noto Sans Devanagari only (shipped in assets/fonts).
- No stock photos, no invented features or numbers beyond the brief. Silent frames; audio at the root.
