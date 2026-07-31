import { matchedListDomain } from "../classification/classify.js";
import { WEIGHTS, DIMINISHING_BASE, MAX_SCORE } from "./weights.js";

// Diminishing returns: the 50th tracker request matters far less than the 1st.
function damp(count) {
  return Math.log(1 + count) / Math.log(DIMINISHING_BASE);
}

// adAuctionHits is a labelled subset of trackerRequests, not a disjoint
// bucket, so auctioned pageviews are deliberately counted twice.
function countBreakdown(events, categories) {
  const breakdown = {
    trackerRequests: 0,
    fingerprintAttempts: events.fingerprints.length,
    thirdPartyCookies: 0,
    adAuctionHits: 0
  };

  for (const event of events.requests) {
    if (event.party !== "tracker") continue;
    breakdown.trackerRequests++;
    const matched = matchedListDomain(event.domain, categories);
    if (matched && categories.get(matched) === "ad-auction") {
      breakdown.adAuctionHits++;
    }
  }
  for (const event of events.cookies) {
    if (event.party !== "first-party") breakdown.thirdPartyCookies++;
  }

  return breakdown;
}

export function computeScore(events, categories) {
  const breakdown = countBreakdown(
    {
      requests: events.requests || [],
      fingerprints: events.fingerprints || [],
      cookies: events.cookies || []
    },
    categories || new Map()
  );

  let score = 0;
  for (const [signal, weight] of Object.entries(WEIGHTS)) {
    score += weight * damp(breakdown[signal]);
  }

  return { score: Math.min(MAX_SCORE, Math.round(score)), breakdown };
}
