import { classify, registrableDomain } from "../classification/classify.js";
import { computeScore } from "../scoring/score.js";

const MAX_EVENTS = 200;

// tabId -> Request event[]
const eventsByTab = new Map();
// tabId -> Fingerprint event[]
const fingerprintsByTab = new Map();
// tabId -> Cookie event[]
const cookiesByTab = new Map();
// tabId -> registrable domain of the top-level page
const pageDomainByTab = new Map();
// tabId -> Score record, invalidated by every new event
const scoresByTab = new Map();

// domain -> "tracker" | "ad-auction"; Map.has() also satisfies classify()
let trackers = new Map();

fetch(chrome.runtime.getURL("data/tracker_domains.json"))
  .then((response) => response.json())
  .then((list) => {
    trackers = new Map(list.map((entry) => [entry.domain, entry.category]));
    reclassifyAll();
  })
  .catch((error) => console.error("tracker list failed to load", error));

// The worker can start on a request, so early events may be classified
// against an empty list; fix them up once the list arrives.
function reclassifyAll() {
  for (const store of [eventsByTab, cookiesByTab]) {
    for (const [tabId, events] of store) {
      const page = pageDomainByTab.get(tabId);
      for (const event of events) {
        event.party = classify(event.domain, page, trackers);
      }
    }
  }
  scoresByTab.clear();
}

function domainOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function partyFor(domain, tabId) {
  return classify(domain, pageDomainByTab.get(tabId), trackers);
}

function record(store, tabId, event) {
  const events = store.get(tabId) || [];
  events.push(event);
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
  store.set(tabId, events);
  scoresByTab.delete(tabId);
}

// Recomputed on the first read after any new event, so a burst of requests
// costs one pass instead of one per request.
function scoreFor(tabId) {
  let score = scoresByTab.get(tabId);
  if (!score) {
    score = {
      tabId,
      ...computeScore(
        {
          requests: eventsByTab.get(tabId) || [],
          fingerprints: fingerprintsByTab.get(tabId) || [],
          cookies: cookiesByTab.get(tabId) || []
        },
        trackers
      )
    };
    scoresByTab.set(tabId, score);
  }
  return score;
}

function clearTab(tabId) {
  eventsByTab.delete(tabId);
  fingerprintsByTab.delete(tabId);
  cookiesByTab.delete(tabId);
  scoresByTab.delete(tabId);
}

function toRequestEvent(details) {
  const domain = domainOf(details.url);
  return {
    tabId: details.tabId,
    requestId: details.requestId,
    url: details.url,
    domain,
    initiator: details.initiator || null,
    type: details.type,
    party: partyFor(domain, details.tabId),
    timestamp: details.timeStamp
  };
}

function recordCookie(tabId, { domain, name, source, timestamp }) {
  record(cookiesByTab, tabId, {
    tabId,
    domain,
    name,
    party: partyFor(domain, tabId),
    source,
    timestamp
  });
}

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    if (details.type === "main_frame") {
      clearTab(details.tabId);
      pageDomainByTab.set(
        details.tabId,
        registrableDomain(domainOf(details.url))
      );
    }
    record(eventsByTab, details.tabId, toRequestEvent(details));
  },
  { urls: ["<all_urls>"] }
);

// chrome.cookies gives no originating tab, so HTTP-set cookies are
// attributed to whichever tab is active when they land.
chrome.cookies.onChanged.addListener(async (change) => {
  if (change.removed) return;
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true
  });
  if (!tab) return;
  recordCookie(tab.id, {
    domain: change.cookie.domain.replace(/^\./, ""),
    name: change.cookie.name,
    source: "http",
    timestamp: Date.now()
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  clearTab(tabId);
  pageDomainByTab.delete(tabId);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const senderTabId = sender.tab?.id;

  if (message.type === "fingerprint") {
    if (senderTabId === undefined) return;
    record(fingerprintsByTab, senderTabId, {
      tabId: senderTabId,
      api: message.api,
      method: message.method,
      scriptUrl: message.scriptUrl,
      timestamp: message.timestamp
    });
    return;
  }

  if (message.type === "cookie") {
    if (senderTabId === undefined) return;
    recordCookie(senderTabId, {
      domain: message.domain,
      name: message.name,
      source: "js",
      timestamp: message.timestamp
    });
    return;
  }

  if (message.type === "getEvents") {
    sendResponse({
      pageDomain: pageDomainByTab.get(message.tabId) || "",
      requests: eventsByTab.get(message.tabId) || [],
      fingerprints: fingerprintsByTab.get(message.tabId) || [],
      cookies: cookiesByTab.get(message.tabId) || [],
      score: scoreFor(message.tabId)
    });
  }
});
