/**
 * Small HTML pages the payment browser tab shows (no React, no login):
 *   - checkout: auto-submits the signed form to eSewa
 *   - mock: our fake "gateway" for tests/offline dev (Pay / Cancel)
 *   - result: "Payment successful — back to the app"
 * Everything dynamic is HTML-escaped; scripts need the per-request nonce.
 */
import { randomBytes } from 'node:crypto';
import type { Language } from '@autoride/types';
import { type TranslationKey, translate } from '@autoride/i18n';

export function newNonce(): string {
  return randomBytes(16).toString('base64');
}

/** Only our nonce'd script may run; forms may only go to us and eSewa. */
export function payPageCsp(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "style-src 'unsafe-inline'",
    "form-action 'self' https://rc-epay.esewa.com.np https://epay.esewa.com.np",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rs = (paisa: number) => `Rs ${Math.round(paisa / 100)}`;
const METHOD_NAME = { ESEWA: 'eSewa', KHALTI: 'Khalti', CASH: 'Cash' } as const;

function shell(lang: Language, body: string, title: string): string {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>
  body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f2f4f6;color:#101418;display:flex;min-height:100vh;align-items:center;justify-content:center}
  .card{background:#fff;border-radius:20px;padding:28px 22px;max-width:380px;width:calc(100% - 32px);box-shadow:0 6px 24px rgba(11,31,20,.1);text-align:center}
  h1{font-size:22px;margin:10px 0 6px} p{color:#59616b;margin:0 0 18px;line-height:1.45}
  .big{font-size:52px} .amount{font-size:34px;font-weight:900;margin:6px 0 16px}
  .btn{display:block;width:100%;box-sizing:border-box;border:0;border-radius:14px;padding:15px;font-size:17px;font-weight:800;cursor:pointer;text-decoration:none;margin-top:10px}
  .green{background:#0f7b3f;color:#fff} .grey{background:#eef1f3;color:#101418} .red{background:#d32f2f;color:#fff}
</style></head><body><div class="card">${body}</div></body></html>`;
}

export function checkoutFormPage(lang: Language, nonce: string, method: 'ESEWA' | 'KHALTI', action: string, fields: Record<string, string>): string {
  const t = (k: string, p: Record<string, string> = {}) => translate(lang, `payPage.${k}` as TranslationKey, p);
  const inputs = Object.entries(fields)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join('');
  return shell(
    lang,
    `<div class="big">💳</div><h1>${esc(t('redirecting', { method: METHOD_NAME[method] }))}</h1>
<form id="f" method="POST" action="${esc(action)}">${inputs}<button class="btn green" type="submit">${esc(t('continue'))}</button></form>
<script nonce="${nonce}">document.getElementById('f').submit();</script>`,
    t('title'),
  );
}

export function mockGatewayPage(lang: Language, paymentId: string, method: 'ESEWA' | 'KHALTI', amount: number): string {
  const t = (k: string, p: Record<string, string> = {}) => translate(lang, `payPage.${k}` as TranslationKey, p);
  const action = `/pay/${encodeURIComponent(paymentId)}/mock`;
  return shell(
    lang,
    `<div class="big">🧪</div><h1>${esc(METHOD_NAME[method])}</h1><p>${esc(t('mockTitle'))}</p><div class="amount">${esc(rs(amount))}</div>
<form method="POST" action="${action}"><input type="hidden" name="result" value="success"><button class="btn green" type="submit">${esc(t('mockPay', { price: rs(amount) }))}</button></form>
<form method="POST" action="${action}"><input type="hidden" name="result" value="cancel"><button class="btn grey" type="submit">${esc(t('mockCancel'))}</button></form>`,
    t('title'),
  );
}

export function resultPage(lang: Language, outcome: 'COMPLETED' | 'PENDING' | 'FAILED' | 'EXPIRED', method: 'ESEWA' | 'KHALTI' | 'CASH', appLink: string): string {
  const t = (k: string, p: Record<string, string> = {}) => translate(lang, `payPage.${k}` as TranslationKey, p);
  const view = {
    COMPLETED: { icon: '✅', title: t('success'), hint: t('successHint') },
    PENDING: { icon: '⏳', title: t('pending'), hint: t('pendingHint', { method: METHOD_NAME[method] }) },
    FAILED: { icon: '❌', title: t('failed'), hint: t('failedHint') },
    EXPIRED: { icon: '⌛', title: t('failed'), hint: t('expired') },
  }[outcome];
  return shell(
    lang,
    `<div class="big">${view.icon}</div><h1>${esc(view.title)}</h1><p>${esc(view.hint)}</p>
<a class="btn green" href="${esc(appLink)}">${esc(t('backToApp'))}</a>`,
    t('title'),
  );
}
