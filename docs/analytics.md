# Analytics

`public/analytics.js` loads the Google tag (GA4) 1.5 seconds after the page finishes loading, so it doesn't slow the first paint. `GOOGLE_TAG_ID` at the top of that file holds the measurement ID `G-7Y8NJ270WM`: the GA4 property "davidmcgregor.site" (property 570893485, web stream "davidmcgregor.site website", stream ID 16575058721) in the "David McGregor" Analytics account (a149419742). Set it to an empty string to turn analytics off.

## Who is counted

The script sends nothing unless the page is on `davidmcgregor.site` or `www.davidmcgregor.site`. Localhost, LAN addresses from `vite --host`, `*.vercel.app` previews and local files are all skipped. It also skips automated browsers (`navigator.webdriver` or a HeadlessChrome, Playwright, Lighthouse or PageSpeed user agent) and visitors using Global Privacy Control. GA4 sets first-party cookies (`_ga`). The site shows no consent banner.

### Turn counting off on a device

Open the link once on each laptop and phone:

- Off: https://www.davidmcgregor.site/?cn_internal=1
- On again: https://www.davidmcgregor.site/?cn_internal=0

The older `?notrack=1` link still works and sets the same flag. To do every site of ours in one tap, open https://nexus-traffic.pages.dev/exclude (Traffic Atlas). It hops through each site with `cn_return`, which the script follows only when it points at `https://nexus-traffic.pages.dev`; any other value is ignored. Our own automated browsers carry `CNInternal` in their user agent and are skipped.

The link sets a `cn_internal=1` cookie for `.davidmcgregor.site` (about 400 days, renewed on every visit) and a `localStorage.cn_internal` backup, removes `?cn_internal` from the address and shows a pill for four seconds: "Analytics off on this device". While the flag is present, the script returns before it loads Google's tag. It works on production only. A browser that clears cookies and site data needs the link again.

### Why there is no IP rule

GA4 can also exclude "internal traffic" by IP address. We don't use it: our home IP changes, and a stale rule would silently drop whoever gets that address next. Each device opts out with the link above instead, on any network.

Safari keeps a cookie set by a script for at most 7 days after the last visit. The script renews the flag on every visit, so a phone that hasn't opened the site for over a week needs the link again.

## Events

GA4 records page views on its own, including page changes inside the app (enhanced measurement, browser history events). The script adds two events:

| Event | When it fires | Parameters |
|---|---|---|
| `email_clicked` | Any `mailto:` link | none |
| `outbound_clicked` | A link to another site | `destination` (hostname) |
