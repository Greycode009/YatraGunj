# Yatragunj website (`apps/web`)

One-page marketing site for Yatragunj (यात्रागञ्ज). Plain HTML/CSS/JS — no framework, no build step.

```
index.html           page markup
privacy.html         Privacy Policy (draft, नेपाली + English)
terms.html           Terms of Use (draft, नेपाली + English)
delete-account.html  how to request account + data deletion (for Google Play)
styles.css           all styles
main.js              language toggle (नेपाली / English), download buttons, contact links, menu
config.js            download links + contact details (edit this)
assets/      logos, favicon, phone screenshots, og-image.png
tools/og.html  source for assets/og-image.png
```

## Preview locally

From the repo root:

```sh
npx serve apps/web
```

Then open the address it prints (e.g. http://localhost:3000). Opening `index.html` directly also works.

## Fill in `config.js`

```js
window.YATRAGUNJ_CONFIG = {
  passengerApkUrl: "",   // Play Store or APK link for the passenger app (must start with https://)
  riderApkUrl: "",       // same for the rider app
  phone: "",             // e.g. "+977 98XXXXXXXX"
  email: "",
  whatsapp: "",          // digits only, with country code, e.g. "97798XXXXXXXX"
  address: "Nepalgunj, Banke, Nepal",
};
```

- An empty download link shows a greyed-out **छिट्टै आउँदैछ / Coming soon** button.
- An empty phone / email / WhatsApp / address is simply not shown.
- All short text lives in the `I18N` object at the top of `main.js` (`ne` and `en`).
  The long legal text is written straight into each legal page as two blocks,
  `<div data-lang-block="ne">` and `<div data-lang-block="en">`; the toggle shows one of them.
- The legal pages show the phone / WhatsApp / email from `config.js`. While all three are empty they show
  "सम्पर्क विवरण छिट्टै यहाँ प्रकाशित गरिनेछ। / Contact details will be published here soon." —
  fill in at least one before submitting the apps to Google Play.

## Legal pages (Google Play)

| Page | URL |
| --- | --- |
| Privacy Policy | https://yatragunj-web.onrender.com/privacy.html |
| Terms of Use | https://yatragunj-web.onrender.com/terms.html |
| Delete account | https://yatragunj-web.onrender.com/delete-account.html |

In Play Console, for **both** apps (Yatragunj and Yatragunj Rider):

- **App content → Privacy policy**: use the Privacy Policy URL.
- **App content → Data safety → Delete account URL**: use the Delete account URL.

Pages open in Nepali by default; add `?lang=en` to open them in English
(e.g. `https://yatragunj-web.onrender.com/delete-account.html?lang=en`) if you want reviewers to land on English.

`privacy.html` and `terms.html` carry a yellow "draft — review with a legal advisor" box. Remove that
`<div class="draft-note">` from both pages once a legal advisor has reviewed them, and update the
"Last updated / अन्तिम अद्यावधिक" date whenever the text changes.

## Deploy (Render)

The `yatragunj-web` service in the root `render.yaml` publishes this folder as a Render static site
(`staticPublishPath: ./apps/web`, no build, no env vars). Push to the repo and Render redeploys.
If the Blueprint already exists, use **Blueprint → Sync** in Render to pick up the new service.

`og:image`, `twitter:image` and `og:url` in `index.html` use the full address
`https://yatragunj-web.onrender.com/...` (Facebook/WhatsApp previews need an absolute URL).
Change them if the site moves to another domain.

## Regenerate the share image

`assets/og-image.png` (1200×630) is a screenshot of `tools/og.html`:

```sh
chrome-headless-shell --screenshot=apps/web/assets/og-image.png --window-size=1200,630 \
  --hide-scrollbars --virtual-time-budget=5000 file:///<full path>/apps/web/tools/og.html
```
