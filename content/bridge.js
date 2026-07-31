const EVENT_NAME = "__invisible_internet_fingerprint__";
const COOKIE_EVENT_NAME = "__invisible_internet_cookie__";

function send(message) {
  if (!chrome.runtime?.id) return;
  chrome.runtime.sendMessage(message).catch(() => {
    // Worker restarting or extension reloaded; drop the event.
  });
}

window.addEventListener(EVENT_NAME, (event) => {
  const detail = event.detail;
  if (!detail) return;
  send({
    type: "fingerprint",
    api: String(detail.api),
    method: String(detail.method),
    scriptUrl: String(detail.scriptUrl),
    timestamp: Number(detail.timestamp)
  });
});

window.addEventListener(COOKIE_EVENT_NAME, (event) => {
  const detail = event.detail;
  if (!detail) return;
  send({
    type: "cookie",
    name: String(detail.name),
    domain: String(detail.domain),
    timestamp: Number(detail.timestamp)
  });
});
