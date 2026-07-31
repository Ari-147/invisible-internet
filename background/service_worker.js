import { classify, registrableDomain } from "../classification/classify.js";

const MAX_EVENTS = 200;

// tabId -> Request event[]
const eventsByTab = new Map();
// tabId -> Fingerprint event[]
const fingerprintsByTab = new Map();
// tabId -> registrable domain of the top-level page
const pageDomainByTab = new Map();

let trackers = new Set();

fetch(chrome.runtime.getURL("data/tracker_domains.json"))
  .then((response) => response.json())
  .then((list) => {
    trackers = new Set(list);
    reclassifyAll();
  })
  .catch((error) => console.error("tracker list failed to load", error));

// The worker can start on a request, so early events may be classified
// against an empty list; fix them up once the list arrives.
function reclassifyAll() {
  for (const [tabId, events] of eventsByTab) {
    const page = pageDomainByTab.get(tabId);
    for (const event of events) {
      event.party = classify(event.domain, page, trackers);
    }
  }
}

function domainOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function record(store, tabId, event) {
  const events = store.get(tabId) || [];
  events.push(event);
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
  store.set(tabId, events);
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
    party: classify(domain, pageDomainByTab.get(details.tabId), trackers),
    timestamp: details.timeStamp
  };
}

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    if (details.type === "main_frame") {
      eventsByTab.delete(details.tabId);
      fingerprintsByTab.delete(details.tabId);
      pageDomainByTab.set(
        details.tabId,
        registrableDomain(domainOf(details.url))
      );
    }
    record(eventsByTab, details.tabId, toRequestEvent(details));
  },
  { urls: ["<all_urls>"] }
);

chrome.tabs.onRemoved.addListener((tabId) => {
  eventsByTab.delete(tabId);
  fingerprintsByTab.delete(tabId);
  pageDomainByTab.delete(tabId);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "fingerprint") {
    const tabId = sender.tab?.id;
    if (tabId === undefined) return;
    record(fingerprintsByTab, tabId, {
      tabId,
      api: message.api,
      method: message.method,
      scriptUrl: message.scriptUrl,
      timestamp: message.timestamp
    });
    return;
  }
  if (message.type === "getEvents") {
    sendResponse({
      requests: eventsByTab.get(message.tabId) || [],
      fingerprints: fingerprintsByTab.get(message.tabId) || []
    });
  }
});
