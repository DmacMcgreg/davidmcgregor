// davidmcgregor.site analytics: the Google tag (GA4), loaded after the page settles.
// It stays off until GOOGLE_TAG_ID is filled in. Events are listed in docs/analytics.md.
(() => {
  const GOOGLE_TAG_ID = 'G-7Y8NJ270WM';           // GA4 measurement ID (G-…); empty means analytics is off
  const HOSTS = ['davidmcgregor.site', 'www.davidmcgregor.site'];  // the only places that count
  const APEX = 'davidmcgregor.site';             // the opt-out cookie covers this domain and its subdomains

  // Only the production hostnames count. Localhost, LAN previews, *.pages.dev and file: send nothing.
  if (!HOSTS.includes(location.hostname)) return;

  // Device opt-out: visit /?cn_internal=1 once in a browser to stop counting it, /?cn_internal=0 to count it again.
  // The old ?notrack=1 / ?notrack=0 link still works and sets the same flag.
  const FLAG = 'cn_internal';
  const LEGACY = 'notrack';
  const cookieOn = (n) => document.cookie.split('; ').includes(n + '=1');
  const store = (on) => {
    const dom = `domain=.${APEX}; path=/; SameSite=Lax; Secure`;
    document.cookie = `${FLAG}=${on ? 1 : ''}; ${dom}; max-age=${on ? 34560000 : 0}`;
    if (!on) document.cookie = `${LEGACY}=; ${dom}; max-age=0`;
    try {
      if (on) localStorage.setItem(FLAG, '1');
      else { localStorage.removeItem(FLAG); localStorage.removeItem(LEGACY); }
    } catch (_) {}
  };
  const params = new URLSearchParams(location.search);
  const raw = [params.get(FLAG), params.get(LEGACY)].find((v) => v === '1' || v === '0');
  if (raw !== undefined) {
    const on = raw === '1';
    store(on);
    // One-tap return hop: only https://nexus-traffic.pages.dev is allowed, nothing else.
    let hop = null;
    try {
      const r = new URL(params.get('cn_return') || '');
      if (r.protocol === 'https:' && r.hostname === 'nexus-traffic.pages.dev') hop = r.href;
    } catch (_) {}
    const url = new URL(location.href);
    [FLAG, LEGACY, 'cn_return'].forEach((k) => url.searchParams.delete(k));
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    if (hop) {
      location.replace(`${hop}${hop.includes('?') ? '&' : '?'}host=${encodeURIComponent(location.hostname)}&state=${on ? 1 : 0}`);
      return;
    }
    const pill = document.createElement('div');
    pill.textContent = on ? 'Analytics off on this device' : 'Analytics on for this device';
    pill.setAttribute('role', 'status');
    pill.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;background:#111;color:#fff;font:14px/1.3 system-ui,-apple-system,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 2px 12px rgba(0,0,0,.3);pointer-events:none';
    const show = () => { document.body.appendChild(pill); setTimeout(() => pill.remove(), 4000); };
    document.body ? show() : addEventListener('DOMContentLoaded', show);
    if (on) return;
  } else {
    // Strip a stray cn_return when there is no flag param.
    if (params.has('cn_return')) {
      const url = new URL(location.href);
      url.searchParams.delete('cn_return');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    let flagged = cookieOn(FLAG) || cookieOn(LEGACY);
    try { flagged = flagged || localStorage.getItem(FLAG) === '1' || localStorage.getItem(LEGACY) === '1'; } catch (_) {}
    if (flagged) { store(true); return; }  // rewriting renews the cookie's age and migrates notrack to cn_internal
  }

  // Automated browsers (our own page checks, Lighthouse) and our own browsers (UA marker CNInternal) send nothing.
  if (navigator.webdriver === true || /Headless|Playwright|Puppeteer|agent-browser|Lighthouse|PageSpeed|CNInternal|bot\b|crawl|spider|slurp/i.test(navigator.userAgent)) return;

  // Global Privacy Control means no tracking at all.
  if (navigator.globalPrivacyControl === true) return;
  if (!GOOGLE_TAG_ID) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GOOGLE_TAG_ID);
  const send = (name, props = {}) => window.gtag('event', name, props);

  const start = () => {
    const s = document.createElement('script');
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_TAG_ID)}`;
    s.async = true;
    document.head.appendChild(s);
  };
  if (document.readyState === 'complete') setTimeout(start, 1500);
  else addEventListener('load', () => setTimeout(start, 1500));

  // Page changes inside the app are counted by GA4's enhanced measurement (browser history events).
  // What we add: email clicks and links to other sites. gtag queues events until its script loads.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.startsWith('mailto:')) { send('email_clicked'); return; }
    try {
      const u = new URL(a.href, location.href);
      if (/^https?:$/.test(u.protocol) && !HOSTS.includes(u.hostname)) send('outbound_clicked', { destination: u.hostname });
    } catch (_) {}
  }, { capture: true });
})();
