# Yatragunj marketing assets

Everything here is generated from code, so text can be changed and the images re-made in seconds.

```
marketing/
  playstore/passenger/   icon-512.png · feature-graphic.png (1024×500) · screenshots/01–06.png (1080×1920)
  playstore/rider/       same set for the rider (driver) app
  social/                01–08 square posts (1080×1080) for Facebook / Instagram
  src/graphics.html      the designs (feature graphics + posts) — edit text in the DESIGNS object
  src/render.sh          re-renders every design to PNG (headless Chrome + ffmpeg)
```

Re-make after editing `src/graphics.html`:

```bash
bash marketing/src/render.sh
```

The Play Store screenshots are frames from the promo videos (`videos/yatragunj-promo`, `videos/yatragunj-rider-promo`);
re-render a video, then re-extract with `ffmpeg -ss <time> -i renders/video.mp4 -frames:v 1 <file>.png`
(times used: 6.9, 10.9, 14.9, 18.9, 22.9, 26.9 s).

## Play Store — what goes where

| Play Console field | File |
|---|---|
| App icon (512×512) | `playstore/<app>/icon-512.png` |
| Feature graphic (1024×500) | `playstore/<app>/feature-graphic.png` |
| Phone screenshots (2–8) | `playstore/<app>/screenshots/01.png … 06.png` |

All are 24-bit PNG without transparency except the icon (32-bit is allowed there).

### Suggested store text — Passenger app (Yatragunj)

- **Short description (≤ 80):** नेपालगञ्जमा जहाँ पनि अटो बुक गर्नुहोस् — आफ्नो मूल्य, सुरक्षित यात्रा।
- **Short description, English:** Book an auto anywhere in Nepalgunj — your price, a safe trip.
- **Full description (English):**
  Yatragunj is the easy way to book an auto-rickshaw or e-rickshaw in Nepalgunj.
  • Drop a pin for pickup and destination — add a landmark if you like
  • See distance, time and a suggested fare, then offer your own price
  • Choose Shared to pay per seat when others are going your way
  • Nearby riders send offers with their rating, distance and plate number — you pick
  • Track your auto live and start the trip with a 4-digit code
  • SOS alerts our support team and your emergency contact; share a live link with family
  • Pay by cash, eSewa or Khalti and get a receipt for every ride
  • Save Home and Work, see your ride history, and report a problem right from the app
  • Nepali and English

### Suggested store text — Rider app (Yatragunj Rider)

- **Short description (≤ 80):** आफ्नो अटोबाट कमाउनुहोस् — नजिकैको सवारी, स्पष्ट कमाइ।
- **Short description, English:** Earn with your auto — rides near you, clear earnings.
- **Full description (English):**
  Yatragunj Rider is the app for auto and e-rickshaw riders in Nepalgunj.
  • Register once with your licence, bluebook and auto photo — we review and approve
  • Go online to receive ride requests near you
  • Accept, or counter-offer your own price
  • Start trips with the passenger's code; carry several shared passengers in one trip
  • See today's and this week's earnings and every ride
  • Wallet: commission is tracked automatically; pay dues online with eSewa or Khalti
  • SOS, ratings and support built in · Nepali and English

## Social posts — suggested captions

1. **01-launch** — यात्रागञ्ज आइपुग्यो! 🛺 नेपालगञ्जमा जहाँ पनि अटो बुक गर्नुहोस्। Yatragunj is here — book an auto anywhere in Nepalgunj.
2. **02-how-to-book** — ३ ट्यापमा अटो: पिन राख्नुहोस् → मूल्य भन्नुहोस् → अटो आउँछ। Book in 3 taps.
3. **03-your-price** — तपाईंको मूल्य, तपाईंको छनोट। Offer your price, nearby riders reply.
4. **04-shared** — एउटै बाटो जाने? सीट बाँड्नुहोस्, प्रति सीट तिर्नुहोस्। Share the auto, pay per seat.
5. **05-safety** — SOS र लाइभ ट्रिप लिङ्क — परिवार ढुक्क। SOS and live trip sharing.
6. **06-pay** — नगद, eSewa वा Khalti — हरेक यात्राको रसिद। Pay how you like.
7. **07-rider-join** — अटो चालक साथीहरू, आफ्नो अटोबाट कमाउनुहोस्! Riders: join Yatragunj today.
8. **08-rider-earn** — हरेक रुपैयाँ स्पष्ट — आजको र हप्ताको कमाइ। Every rupee, clear.

Add the download link (Play Store or APK) in each caption once it exists. Music and sound effects in the videos are
from Mixkit (free for commercial use; see `videos/*/assets/*LICENSE*`).
