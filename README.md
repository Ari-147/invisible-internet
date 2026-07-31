# Invisible Internet

A Manifest V3 Chrome extension that shows what a website does behind your back
while you browse it — third-party requests, known trackers, fingerprinting
attempts, and cookie sets — as a live force-directed graph, plus a single
weighted surveillance score per site.

**Observe-only: it never blocks, modifies, or delays anything.** It also never
sends your data anywhere — see [PRIVACY.md](PRIVACY.md).

Chrome / Chromium only (uses MV3 content script `world: "MAIN"` and
`chrome.webRequest` in observe mode).

## Install

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select this folder
4. Open a site, then click the extension icon

The popup refreshes once a second while it's open.

## What you see

- **Surveillance score** — 0–100, weighted from four signals, with the raw
  counts beside it. A static blog scores single digits; an ad-funded news site
  lands around 60; the cap needs several signals at once.
- **Graph** — your site is the pinned blue center node. Each distinct external
  domain becomes a node: red for a known tracker, orange for an unclassified
  third party, sized by how many events came from it. Hover for a per-domain
  breakdown.
- **Raw events** (collapsible) — the underlying request, fingerprinting, and
  cookie tables.

## How it works

| Signal | Mechanism |
| --- | --- |
| Requests | `chrome.webRequest.onBeforeRequest`, no blocking permission |
| First/third-party/tracker | Registrable-domain comparison + bundled domain list |
| Fingerprinting | Canvas / WebRTC / AudioContext prototype hooks in a `MAIN`-world content script, attributed to the calling script via stack parsing |
| Cookies | `chrome.cookies.onChanged` for HTTP-set, a `document.cookie` setter hook for JS-set |
| Score | `log2(1 + count)` per signal, weighted, capped at 100 |

The tracker list (`data/tracker_domains.json`, 281 domains tagged `tracker` or
`ad-auction`) and D3.js are both bundled locally — nothing is fetched at
runtime.

## Layout

```
manifest.json
background/service_worker.js   per-tab event log + score cache
content/main_world_hooks.js    world: MAIN — API hooks
content/bridge.js              world: ISOLATED — relays to background
classification/classify.js     first/third-party + tracker matching
scoring/weights.js             tunable weights
scoring/score.js               weighted 0-100 aggregation
data/tracker_domains.json      bundled list, categorised
popup/                         popup.html, popup.js, graph.js, lib/d3.min.js
```

## Known limitations

- **The event log is in memory and can reset.** MV3 service workers are
  event-driven and Chrome terminates them when idle, which clears the per-tab
  log. Accepted by design; no persistence is used.
- **HTTP-set cookies are attributed to the active tab.** `chrome.cookies`
  doesn't report which tab caused a change, so a background tab's cookies can
  land on the wrong tab. JS-set cookies are attributed exactly.
- Each top-level navigation clears that tab's log, and only the last 200 events
  per type per tab are kept.
- Registrable domains use a bundled list of common multi-label suffixes
  (`co.uk`, `com.au`, …), not the full Public Suffix List.
- `getImageData` is not deduplicated, so legitimate canvas animation can fill
  the fingerprinting list.

## Tuning

Weights live in `scoring/weights.js`; the domain list in
`data/tracker_domains.json`. Nothing else needs to change to recalibrate.
