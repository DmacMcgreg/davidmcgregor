# Analytics

`public/analytics.js` loads the Google tag (GA4) 1.5 seconds after the page finishes loading, so it doesn't slow the first paint. `GOOGLE_TAG_ID` at the top of that file holds the GA4 measurement ID. It is an empty string for now, which keeps analytics off. Fill in the `G-…` ID from the GA4 web stream for davidmcgregor.site to turn it on.

## Who is counted

The script sends nothing unless the page is on `davidmcgregor.site` or `www.davidmcgregor.site`. Localhost, LAN addresses from `vite --host`, `*.vercel.app` previews and local files are all skipped. It also skips automated browsers (`navigator.webdriver` or a HeadlessChrome, Playwright, Lighthouse or PageSpeed user agent) and visitors using Global Privacy Control. GA4 sets first-party cookies (`_ga`). The site shows no consent banner.

### Turn counting off on a device

Open the link once on each laptop and phone:

- Off: https://www.davidmcgregor.site/?notrack=1
- On again: https://www.davidmcgregor.site/?notrack=0

The link sets a `notrack=1` cookie for `.davidmcgregor.site` (about 400 days, renewed on every visit) and a `localStorage.notrack` backup, removes `?notrack` from the address and shows a pill for four seconds: "Analytics off on this device". While the flag is present, the script returns before it loads Google's tag. It works on production only. A browser that clears cookies and site data needs the link again.

### Home network

Once the GA4 property exists, add an "internal traffic" rule for our public IP in the web stream's tag settings and set the Internal Traffic data filter to Active.

## Events

GA4 records page views on its own, including page changes inside the app (enhanced measurement, browser history events). The script adds two events:

| Event | When it fires | Parameters |
|---|---|---|
| `email_clicked` | Any `mailto:` link | none |
| `outbound_clicked` | A link to another site | `destination` (hostname) |
