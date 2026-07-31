const EVENT_NAME = "__invisible_internet_fingerprint__";

window.addEventListener(EVENT_NAME, (event) => {
  const detail = event.detail;
  if (!detail || !chrome.runtime?.id) return;
  chrome.runtime
    .sendMessage({
      type: "fingerprint",
      api: String(detail.api),
      method: String(detail.method),
      scriptUrl: String(detail.scriptUrl),
      timestamp: Number(detail.timestamp)
    })
    .catch(() => {
      // Worker restarting or extension reloaded; drop the event.
    });
});
