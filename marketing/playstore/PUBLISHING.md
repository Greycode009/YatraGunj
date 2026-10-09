# Publishing Yatragunj on Google Play — step by step

Two apps, one Play Console account:

| | Passenger app | Rider app |
|---|---|---|
| App name | Yatragunj | Yatragunj Rider |
| Package name (permanent) | `com.yatragunj.passenger` | `com.yatragunj.rider` |
| Build file | `.aab` from the EAS `production` profile | same |
| Graphics | `marketing/playstore/passenger/` | `marketing/playstore/rider/` |
| Store text | `marketing/README.md` | same |

> **Before the public release** the backend must leave demo mode: real SMS login (Sparrow SMS), live eSewa/Khalti,
> production server. Until then publish only to the **Internal testing** track — a demo build uses one fixed login
> code, which is fine for a closed group of testers and never acceptable for the public.

## 1. Create the developer account (once)

1. Go to <https://play.google.com/console/signup> with the Google account that will own the apps
   (ideally a company account, not a personal Gmail).
2. Choose **Organization** if the business is registered (needs the registration details and a D-U-N-S number);
   otherwise **Personal**.
3. Pay the one-time USD 25 fee and complete identity verification (can take a few days).
   New personal accounts must run a **closed test with at least 12 testers for 14 days** before production access —
   start recruiting riders and friends as testers early.

## 2. Get the build files

The `.aab` files are built by EAS (`eas build -p android --profile production` in `apps/rider` and `apps/driver`).
Download each from the build page on expo.dev (link printed by the build), or later let EAS upload them for you:

```bash
npx eas-cli submit -p android --latest   # run once in apps/rider, once in apps/driver
```

(`eas submit` needs a Google Play service-account key the first time; the very first upload of each app must be
done by hand in the Play Console.)

EAS keeps the signing key for both apps. In the Play Console accept **Play App Signing** (the default).

## 3. Create each app in the Play Console

**Create app** → name (table above) · default language: Nepali (ne-NP) or English (en-US) · App · Free.

Then work through **Dashboard → Set up your app**:

| Section | What to enter |
|---|---|
| Privacy policy | `https://yatragunj-web.onrender.com/privacy.html` |
| App access | "All or some functionality is restricted" → give a test phone number and the demo login code for reviewers |
| Ads | No ads |
| Content rating | Fill the questionnaire (no violence, no gambling; users can communicate only via calls between matched rider and passenger) |
| Target audience | 18 and over (riders) / 16 and over (passengers) |
| News app | No |
| Data safety | See below |
| Government app | No |
| Financial features | No (payments go through eSewa/Khalti; the app is not a wallet or lender) |

### Data safety answers (both apps)

- Data collected: **Location** (precise; passenger while booking/riding, rider also in the background while online),
  **Personal info** (name, phone number), **Photos** (rider documents — rider app only), **App activity** (ride
  history, ratings), **Device IDs** (push token), **Financial info** (payment status only — no card or wallet details).
- Shared with third parties: no data is sold; providers process it on our behalf (hosting, SMS, payments, push).
- Encrypted in transit: **Yes**.
- Users can request deletion: **Yes** → `https://yatragunj-web.onrender.com/delete-account.html`
  (fill phone/email in `apps/web/config.js` first, or the page has no way to contact you).

### Rider app only — background location declaration

The rider app uses location in the background while the rider is online. Google requires:
1. In **App content → Sensitive permissions → Location permissions**, explain: "Riders share their location while
   online so nearby passengers' requests can be matched to them and passengers can see the auto approaching. A
   notification is shown the whole time; location stops when the rider goes offline."
2. A short video (YouTube link, can be unlisted) showing: rider taps GO ONLINE → the permission prompt → the
   notification → going offline. Record it on a phone with the screen recorder.

## 4. Store listing (Grow → Store presence → Main store listing)

- App name, short description, full description: `marketing/README.md` (Nepali and English — add English as a
  second language under *Manage translations*).
- App icon: `icon-512.png` · Feature graphic: `feature-graphic.png` · Phone screenshots: `screenshots/01–06.png`.
- App category: **Maps & Navigation** (or Travel & Local) · Contact email: the support email · Website:
  `https://yatragunj-web.onrender.com`.

## 5. Release

1. **Testing → Internal testing → Create new release** → upload the `.aab` → release name e.g. `1.0.0 (2)` → add
   testers' email list → **Save → Review → Start rollout**. Testers get a Play Store link.
2. When the backend is in production mode: **Closed testing** (12+ testers, 14 days for new personal accounts) →
   **Production → Create release** with the same or a newer `.aab`.
3. Review usually takes from a few hours to a few days. Fix anything Google flags and resubmit.

## 6. Updates

- Every new store build needs a higher version code — the EAS `production` profile increments it automatically.
- Change the visible version in `apps/*/app.json` (`"version"`) for bigger releases.
- Keep the same package names forever; changing them creates a different app.
