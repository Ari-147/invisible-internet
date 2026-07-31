const MAX_EVENTS = 200;

// tabId -> Request event[]
const eventsByTab = new Map();

function domainOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function record(event) {
  const events = eventsByTab.get(event.tabId) || [];
  events.push(event);
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
  eventsByTab.set(event.tabId, events);
}

function toRequestEvent(details) {
  return {
    tabId: details.tabId,
    requestId: details.requestId,
    url: details.url,
    domain: domainOf(details.url),
    initiator: details.initiator || null,
    type: details.type,
    party: "unknown",
    timestamp: details.timeStamp
  };
}

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    if (details.type === "main_frame") eventsByTab.delete(details.tabId);
    record(toRequestEvent(details));
  },
  { urls: ["<all_urls>"] }
);

chrome.tabs.onRemoved.addListener((tabId) => eventsByTab.delete(tabId));

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "getEvents") {
    sendResponse(eventsByTab.get(message.tabId) || []);
  }
});
