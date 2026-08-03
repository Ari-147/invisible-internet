const REFRESH_MS = 1000;

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString();
}

function renderRow(cells) {
  const tr = document.createElement("tr");
  for (const [cls, text] of cells) {
    const td = document.createElement("td");
    td.className = cls;
    td.textContent = text;
    td.title = text;
    tr.appendChild(td);
  }
  return tr;
}

function requestCells(event) {
  return [
    ["time", formatTime(event.timestamp)],
    [`party party-${event.party}`, event.party],
    ["domain", event.domain],
    ["type", event.type],
    ["url", event.url]
  ];
}

function fingerprintCells(event) {
  return [
    ["time", formatTime(event.timestamp)],
    ["api", event.api],
    ["method", event.method],
    ["script", event.scriptUrl]
  ];
}

function cookieCells(event) {
  return [
    ["time", formatTime(event.timestamp)],
    [`party party-${event.party}`, event.party],
    ["domain", event.domain],
    ["source", event.source],
    ["name", event.name]
  ];
}

function renderSection(prefix, events, toCells, label) {
  const newest = events.slice().reverse();
  document
    .getElementById(`${prefix}Rows`)
    .replaceChildren(...newest.map((event) => renderRow(toCells(event))));
  document.getElementById(`${prefix}Count`).textContent =
    `— ${events.length} ${label}`;
  document.getElementById(`${prefix}sEmpty`).hidden = events.length > 0;
}

function scoreColor(score) {
  if (score >= 75) return "#b3261e";
  if (score >= 50) return "#c77700";
  if (score >= 25) return "#a58100";
  return "#1e6b34";
}

function renderScore(record) {
  const score = document.getElementById("score");
  score.textContent = record.score;
  score.style.color = scoreColor(record.score);
  for (const [signal, count] of Object.entries(record.breakdown)) {
    document.getElementById(`b${signal[0].toUpperCase()}${signal.slice(1)}`)
      .textContent = count;
  }
}

function renderTables(data) {
  renderSection("request", data.requests, requestCells, "requests");
  renderSection("fingerprint", data.fingerprints, fingerprintCells, "attempts");
  renderSection("cookie", data.cookies, cookieCells, "sets");
}

async function refresh(tabId) {
  const response = await chrome.runtime.sendMessage({
    type: "getEvents",
    tabId
  });
  const data = {
    pageDomain: response?.pageDomain || "",
    requests: response?.requests || [],
    fingerprints: response?.fingerprints || [],
    cookies: response?.cookies || [],
    score: response?.score
  };
  document.getElementById("pageDomain").textContent = data.pageDomain;
  if (data.score) renderScore(data.score);
  Graph.update(data);
  renderTables(data);
}

async function start() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  await refresh(tab.id);
  setInterval(() => refresh(tab.id), REFRESH_MS);
}

start();
