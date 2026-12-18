// davidmcgregor.site analytics: the Google tag (GA4), loaded after the page settles.
// It stays off until GOOGLE_TAG_ID is filled in. Events are listed in docs/analytics.md.
(() => {
  const GOOGLE_TAG_ID = 'G-7Y8NJ270WM';           // GA4 measurement ID (G-…); empty means analytics is off
  const HOSTS = ['davidmcgregor.site', 'www.davidmcgregor.site'];  // the only places that count
  const APEX = 'davidmcgregor.site';             // the opt-out cookie covers this domain and its subdomains

  // Only the production hostnames count. Localhost, LAN previews, *.pages.dev and file: send nothing.
  if (!HOSTS.includes(location.hostname)) return;
  // Automated browsers (our own page checks, Lighthouse) send nothing.
  if (navigator.webdriver === true || /HeadlessChrome|Playwright|Lighthouse|PageSpeed|Chrome-Lighthouse/i.test(navigator.userAgent)) return;

  // Device opt-out: visit /?notrack=1 once on a device to stop counting it, /?notrack=0 to count it again.
  const COOKIE = 'notrack';
  const cookieOn = () => document.cookie.split('; ').includes(COOKIE + '=1');
  const store = (on) => {
    document.cookie = `${COOKIE}=${on ? 1 : ''}; domain=.${APEX}; path=/; max-age=${on ? 34560000 : 0}; SameSite=Lax; Secure`;
    try { on ? localStorage.setItem(COOKIE, '1') : localStorage.removeItem(COOKIE); } catch (_) {}
  };
  const param = new URLSearchParams(location.search).get(COOKIE);
  if (param === '1' || param === '0') {
    store(param === '1');
    const url = new URL(location.href);
    url.searchParams.delete(COOKIE);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    const pill = document.createElement('div');
    pill.textContent = param === '1' ? 'Analytics off on this device' : 'Analytics on for this device';
    pill.setAttribute('role', 'status');
    pill.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;background:#111;color:#fff;font:14px/1.3 system-ui,-apple-system,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 2px 12px rgba(0,0,0,.3);pointer-events:none';
    const show = () => { document.body.appendChild(pill); setTimeout(() => pill.remove(), 4000); };
    document.body ? show() : addEventListener('DOMContentLoaded', show);
    if (param === '1') return;
  } else {
    let flagged = cookieOn();
    try { flagged = flagged || localStorage.getItem(COOKIE) === '1'; } catch (_) {}
    if (flagged) { store(true); return; }  // rewriting renews the cookie's age
  }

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
