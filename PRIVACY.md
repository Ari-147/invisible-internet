# Privacy

**Invisible Internet is observe-only, runs entirely on your device, and does
not collect, transmit, sell, or monetize any data about you.**

There is no server. There is no account. There is no analytics, telemetry,
crash reporting, or "anonymous usage statistics." Nothing this extension sees
ever leaves your computer.

It would be self-defeating for a tool that exposes surveillance to practise it,
so the design rules below are deliberate, and the last section shows you how to
check them yourself instead of taking our word for it.

## Observe-only

The extension watches and reports. It never blocks, cancels, redirects,
delays, or rewrites a request; never removes or edits a cookie; never injects
content into a page you visit.

It requests `chrome.webRequest` **without** the blocking permission, so Chrome
does not even offer it the ability to interfere. The fingerprinting hooks wrap
browser APIs to note that they were called, then pass the call through to the
original implementation with the original arguments and return its real result
unchanged — a page cannot tell the difference, and a failure inside the
reporting path is swallowed so it can never break the page.

## What it observes, and where that stays

While a tab is open, in the background service worker's memory only:

- **Requests** — URL, hostname, resource type, initiator, timestamp
- **Fingerprinting calls** — which API and method, the calling script's URL
- **Cookie sets** — cookie *name* and domain, and whether HTTP or JS set it

That's the whole list. It does **not** read or record cookie values, page
content, form input, keystrokes, passwords, browsing history, bookmarks, or
anything identifying you or your browser.

One thing to be aware of: a recorded request URL includes its query string,
and query strings sometimes carry search terms or session tokens. Those URLs
are held in memory and shown in the popup's raw-events table on your own
screen. They are never written to disk and never sent anywhere.

**This data is deliberately fragile.** It lives in ordinary JavaScript `Map`s
in the service worker and is discarded when you navigate the tab, when you
close the tab, when Chrome idle-terminates the worker, and when the browser
restarts. Only the most recent 200 events of each type per tab are kept. The
extension does not use `chrome.storage`, `localStorage`, IndexedDB, cookies, or
any file — so there is no history to leak, subpoena, or sell.

## No network activity

The extension makes exactly one `fetch` call in its lifetime, and it reads a
file bundled inside the extension itself:

```js
fetch(chrome.runtime.getURL("data/tracker_domains.json"))
```

That is the only one. There are no requests to any server, no remote
configuration, no update pings, no crash uploads.

Both bundled dependencies are local for this reason: the tracker domain list is
a static JSON file rather than a live-fetched feed, and D3.js is vendored into
`popup/lib/d3.min.js` rather than loaded from a CDN. A privacy tool that
phoned home — even just to fetch its own blocklist — would be leaking the
browsing it claims to protect.

## No monetization

No ads. No sponsored placements. No affiliate links. No data brokerage, sale,
sharing, or licensing. There is no revenue mechanism of any kind, because there
is no data flow out of your machine to build one on.

## Permissions, and why each is needed

| Permission | Why |
| --- | --- |
| `webRequest` | Observe request metadata. Requested *without* blocking, so requests cannot be altered. |
| `cookies` | Receive `chrome.cookies.onChanged` notifications for HTTP-set cookies. Used to read the name and domain; never to write or delete a cookie. |
| `activeTab` | Identify which tab the popup should display. |
| `host_permissions: <all_urls>` | Any site can embed trackers, so observation cannot be limited to a fixed list. Broad access is used **only** to observe. |

Content scripts are injected into all frames at document start — the
`MAIN`-world script to wrap fingerprinting APIs, the `ISOLATED`-world script to
relay those observations to the background. Neither reads page content.

## Verify it yourself

This is an unpacked, unminified extension. Everything above is checkable in a
few minutes:

- **Search for exfiltration paths.** `grep -rn "fetch(\|XMLHttpRequest\|sendBeacon\|WebSocket\|chrome.storage\|localStorage" --include=*.js --exclude-dir=lib .` returns exactly one line: the local `chrome.runtime.getURL` read shown above.
- **Watch the network.** Open the service worker's DevTools from
  `chrome://extensions` → **service worker**, and check the Network tab. It
  stays empty apart from the local JSON read.
- **Check the manifest.** `manifest.json` lists every permission; there is no
  `webRequestBlocking`, no `declarativeNetRequest`, no `storage`.
- **Read the code.** It is about 750 lines of vanilla JavaScript with no
  build step, so what you read is exactly what runs. The only third-party code
  is `popup/lib/d3.min.js` — upstream D3 7.9.0, unmodified
  (SHA-256 `f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539`).

If any of this ever stops being true, it is a bug — or a fork, and not this
project.
