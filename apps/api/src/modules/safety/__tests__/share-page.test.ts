import { renderSharePage, sharePageCsp } from '../share-page';

describe('share page', () => {
  it('only allows its own script (nonce) and MapLibre', () => {
    const csp = sharePageCsp('abc123');
    expect(csp).toContain("script-src 'nonce-abc123' https://unpkg.com");
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('puts the nonce on every script tag', () => {
    const html = renderSharePage('tok_123', 'en', 'N0NCE');
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scripts.length).toBe(2);
    for (const tag of scripts) expect(tag).toContain('nonce="N0NCE"');
  });

  it('can never be broken out of the inline script', () => {
    // tokens are validated before rendering, but the page must stay safe anyway
    const html = renderSharePage('</script><script>alert(1)</script>', 'en', 'x');
    expect(html).not.toContain('<script>alert(1)');
  });

  it('uses the chosen language and links to the other one', () => {
    const ne = renderSharePage('t', 'ne', 'x');
    expect(ne).toContain('लाइभ यात्रा');
    expect(ne).toContain('?lang=en');
    const en = renderSharePage('t', 'en', 'x');
    expect(en).toContain('Live trip');
    expect(en).toContain('?lang=ne');
  });
});
