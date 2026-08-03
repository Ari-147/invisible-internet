# Project: Invisible Internet

## What this is
A Manifest V3 Chrome extension that visualizes everything a website does
behind the scenes while you browse it: third-party requests, known
trackers, fingerprinting attempts (canvas, WebRTC, AudioContext), and
cookie sets — live, as a force-directed graph — plus a single weighted
"surveillance score" per site. Observe-only: never blocks anything.

## Rules for the agent
- Build only what's asked in the current phase. No extra features or
  polish beyond scope unless asked.
- Prefer editing existing files over rewriting from scratch.
- Ask before adding a new dependency not listed below.
- Keep functions small and single-purpose; no premature abstraction.
- Concise code, minimal comments.
- Request only the manifest permissions needed for the current phase —
  add more as later phases need them, don't front-load permissions.
- D3.js must be bundled locally (popup/lib/d3.min.js) — MV3's CSP forbids
  loading remote scripts, so a CDN reference will silently fail.
- The tracker domain list is a bundled static JSON file, not fetched live
  — keeps the extension fully offline and avoids it phoning home, which
  would undercut the point of a privacy tool.
- Known limitation to accept, not solve: MV3 background service workers
  are event-driven and can be terminated by Chrome when idle, so the
  in-memory per-tab event log can reset. Acceptable for this project;
  don't add chrome.storage persistence unless asked later.

## Tech stack (fixed — do not substitute)
- Manifest V3, vanilla JS, no build step, no framework
- chrome.webRequest for network observation (no blocking permission needed)
- chrome.cookies for cookie-set observation
- Content scripts in two worlds: MAIN (to hook page-visible prototypes
  like HTMLCanvasElement) and ISOLATED (to relay events to the background
  via chrome.runtime, since MAIN-world scripts can't call chrome.runtime
  directly)
- D3.js (bundled locally) for the force-directed graph in the popup

## Folder structure
invisible-internet/
├── CLAUDE.md
├── manifest.json
├── background/
│   └── service_worker.js
├── content/
│   ├── main_world_hooks.js   world: MAIN — overrides fingerprinting APIs
│   └── bridge.js             world: ISOLATED — relays CustomEvents to background
├── classification/
│   └── classify.js           first/third-party + tracker-list matching
├── scoring/
│   ├── score.js               weighted surveillance score calculation
│   └── weights.js             tunable weights, not hardcoded in score.js
├── data/
│   └── tracker_domains.json   bundled tracker/ad-auction domain list
├── popup/
│   ├── popup.html
│   ├── popup.js
│   ├── graph.js               D3 force-directed graph rendering
│   └── lib/
│       └── d3.min.js
├── icons/
└── README.md

## Build phases (one phase per session, in order)
1. Skeleton: manifest, background worker logs all requests for the active
   tab via webRequest.onBeforeRequest, popup shows a raw request list
2. Classification: bundled tracker list, classify each request as
   first-party / third-party / known-tracker, color-code in popup
3. Fingerprinting hooks: canvas/WebRTC/AudioContext API overrides in the
   MAIN-world content script, call-stack attribution to the responsible
   script URL, relayed to background via the ISOLATED-world bridge
4. Cookie monitoring: chrome.cookies.onChanged for HTTP-set cookies plus
   a document.cookie setter hook (MAIN world) for JS-set cookies,
   classified first/third-party
5. Live D3.js force-directed graph in the popup, replacing the flat list
   — site as center node, third-party domains as surrounding nodes,
   updating live from the background's message stream
6. Surveillance score: weighted 0-100 aggregation of tracker requests,
   fingerprint attempts, third-party cookies, and ad-auction domain hits,
   shown prominently with a breakdown panel

## Data contracts (keep stable across phases)
- Request event: {tabId, requestId, url, domain, initiator, type, party,
  timestamp}
- Fingerprint event: {tabId, api, method, scriptUrl, timestamp}
- Cookie event: {tabId, domain, name, party, source, timestamp}
- Score record: {tabId, score, breakdown: {trackerRequests,
  fingerprintAttempts, thirdPartyCookies, adAuctionHits}}

`party` is one of "first-party" | "third-party" | "tracker" throughout.
