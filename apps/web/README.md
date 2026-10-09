# Yatragunj website (`apps/web`)

One-page marketing site for Yatragunj (यात्रागञ्ज). Plain HTML/CSS/JS — no framework, no build step.

```
index.html   page markup
styles.css   all styles
main.js      language toggle (नेपाली / English), download buttons, contact links, menu
config.js    download links + contact details (edit this)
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
- All text lives in the `I18N` object at the top of `main.js` (`ne` and `en`).

## Deploy (Render)

The `yatragunj-web` service in the root `render.yaml` publishes this folder as a Render static site
(`staticPublishPath: ./apps/web`, no build, no env vars). Push to the repo and Render redeploys.
If the Blueprint already exists, use **Blueprint → Sync** in Render to pick up the new service.

After the first deploy, change the two `assets/og-image.png` links in `index.html`
(`og:image`, `twitter:image`) to the full address, e.g.
`https://yatragunj-web.onrender.com/assets/og-image.png` — Facebook/WhatsApp previews need an absolute URL.

## Regenerate the share image

`assets/og-image.png` (1200×630) is a screenshot of `tools/og.html`:

```sh
chrome-headless-shell --screenshot=apps/web/assets/og-image.png --window-size=1200,630 \
  --hide-scrollbars --virtual-time-budget=5000 file:///<full path>/apps/web/tools/og.html
```
