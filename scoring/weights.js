// Points for the first unit of each signal. Counts run through
// log2(1 + count), so each doubling of (1 + count) adds one more weight's
// worth: 1 tracker request scores 3, 3 score 6, 7 score 9, 15 score 12.
//
// Calibrated so the bands stay meaningful rather than saturating:
//   static blog (2 trackers, 1 cookie)                   ~8
//   shop (6 trackers, 3 auctions, 4 cookies)            ~27
//   ad-funded news (25 trackers, 20 auctions, 15 ck)    ~57
//   extreme (200 trackers, 150 auctions, 40 fp, 60 ck)   100 (capped)
export const WEIGHTS = {
  trackerRequests: 3,
  fingerprintAttempts: 4.5,
  thirdPartyCookies: 3.5,
  adAuctionHits: 5
};

// Base of the diminishing-returns curve. Higher = flatter growth.
export const DIMINISHING_BASE = 2;

export const MAX_SCORE = 100;
