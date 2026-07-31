function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString();
}

function renderRow(event) {
  const tr = document.createElement("tr");
  const cells = [
    ["time", formatTime(event.timestamp)],
    [`party party-${event.party}`, event.party],
    ["domain", event.domain],
    ["type", event.type],
    ["url", event.url]
  ];
  for (const [cls, text] of cells) {
    const td = document.createElement("td");
    td.className = cls;
    td.textContent = text;
    td.title = text;
    tr.appendChild(td);
  }
  return tr;
}

function render(events) {
  const newest = events.slice().reverse();
  document.getElementById("rows").replaceChildren(...newest.map(renderRow));
  document.getElementById("count").textContent = `— ${events.length} requests`;
  document.getElementById("empty").hidden = events.length > 0;
}

async function load() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  const events = await chrome.runtime.sendMessage({
    type: "getEvents",
    tabId: tab.id
  });
  render(events || []);
}

load();
