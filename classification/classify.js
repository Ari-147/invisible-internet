// Heuristic public-suffix handling: enough for common multi-label ccTLDs
// without bundling the full PSL.
const MULTI_LABEL_SUFFIXES = new Set([
  "ac.jp", "ac.uk", "co.id", "co.il", "co.in", "co.jp", "co.ke", "co.kr",
  "co.nz", "co.th", "co.uk", "co.za", "com.ar", "com.au", "com.br", "com.cn",
  "com.co", "com.eg", "com.hk", "com.mx", "com.my", "com.ng", "com.pe",
  "com.ph", "com.pk", "com.pl", "com.sa", "com.sg", "com.tr", "com.tw",
  "com.ua", "com.vn", "edu.au", "go.jp", "gov.au", "gov.br", "gov.cn",
  "gov.uk", "govt.nz", "ne.jp", "net.au", "net.br", "net.cn", "net.in",
  "net.nz", "net.uk", "or.jp", "or.kr", "org.au", "org.br", "org.cn",
  "org.in", "org.nz", "org.uk"
]);

function normalize(hostname) {
  return String(hostname || "").toLowerCase().replace(/\.$/, "");
}

export function registrableDomain(hostname) {
  const labels = normalize(hostname).split(".");
  if (labels.length <= 2) return labels.join(".");
  const take = MULTI_LABEL_SUFFIXES.has(labels.slice(-2).join(".")) ? 3 : 2;
  return labels.slice(-take).join(".");
}

function listHas(trackerList, domain) {
  return typeof trackerList.has === "function"
    ? trackerList.has(domain)
    : trackerList.includes(domain);
}

// A list entry matches the host itself or any of its parent domains, so
// "doubleclick.net" also covers "stats.g.doubleclick.net". Returns the entry
// that matched, so callers can look up its category.
export function matchedListDomain(hostname, trackerList) {
  if (!trackerList) return null;
  const labels = normalize(hostname).split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const candidate = labels.slice(i).join(".");
    if (listHas(trackerList, candidate)) return candidate;
  }
  return null;
}

export function classify(requestDomain, pageTopLevelDomain, trackerList) {
  const host = normalize(requestDomain);
  if (!host) return "third-party";
  const page = registrableDomain(pageTopLevelDomain);
  if (page && registrableDomain(host) === page) return "first-party";
  return matchedListDomain(host, trackerList) ? "tracker" : "third-party";
}
