// Real-data-driven recommendation layer for "Plan an Occasion", built on top of
// src/data/occasionVendorPricing.json (via occasionPricingLookup.js) and the existing
// getRecommended()/getVendorPackages() logic in OccasionDetail.jsx. This module never
// replaces that existing logic — it only adds a ranking/selection layer on top of what
// it already produces, and falls back to today's exact behavior whenever an occasion+
// category combo doesn't have enough real data yet, so nothing regresses as coverage
// varies.
//
// "Learns with more data": every function here is a plain read over whatever rows
// currently exist in occasionVendorPricing.json — there's no hardcoded per-occasion or
// per-category threshold. Each time a research pass is imported (scripts/
// importOccasionPricing.mjs) and the app is rebuilt, a combo can silently move from
// 'none' -> 'some' -> 'strong' confidence with zero code changes here.

import { getRealPricedRows, bandRoughlyMatches, priceRangeOf } from "./occasionPricingLookup";
import categoryEvidence from "../data/occasionCategoryEvidence.json";

const CONFIDENCE_RANK = { "Platform-verified": 3, "Reliable": 2, "Quote-first": 1 };

// Proxy signal for "which categories do real customers actually need for this
// occasion" — Tendr has no completed-booking history yet, so this is seeded from
// published event-planning guides (research pass, 2026-11-25) rather than real
// usage data. Deliberately a SEPARATE, smaller-scope signal from the guest-banded
// pricing evidence above: it says nothing about price, only about which categories
// a real external source calls a normal/core need for this occasion. Treat as a
// soft corroboration layer, not ground truth — replace with real booking-derived
// data once the platform has enough completed events to support it.
export function getEvidenceBackedCategories(occasionName) {
  const rows = categoryEvidence.filter((r) => r.occasion === occasionName);
  return {
    core: rows.filter((r) => r.tier === "core").map((r) => r.category),
    optional: rows.filter((r) => r.tier === "optional").map((r) => r.category),
    // "commonly-chosen": a stricter middle tier between core and optional — at
    // least 2 independent real sources specifically describe this category as
    // popular/frequently booked for this exact occasion (not just "available").
    commonlyChosen: rows.filter((r) => r.tier === "commonly-chosen").map((r) => r.category),
  };
}

// How much real data backs this occasion+category combo right now.
// 'strong' = at least one row with a real numeric guest band (minGuests/maxGuests) —
//            the kind of row that can actually drive a guest-count-aware recommendation.
// 'some'   = real rows exist, but none carry a numeric guest band (older/thinner rows).
// 'none'   = nothing real found yet; caller should fall back to existing static/synthetic logic.
export function getCategoryDataConfidence(occasionName, category) {
  const rows = getRealPricedRows(occasionName, category);
  if (!rows.length) return "none";
  const hasStrongRow = rows.some(
    (r) => r.minPrice != null && (r.minGuests != null || r.maxGuests != null)
  );
  return hasStrongRow ? "strong" : "some";
}

// The single best real row whose guest band actually covers `guests`, preferring
// Platform-verified > Reliable > Quote-first among matches. Requires a real numeric
// guest band (not just free-text guestBand prose) — that's the one honest signal this
// session's research was built to collect, so it's the one this function trusts.
// Returns null (never a non-matching row) when nothing real actually fits this guest count.
export function pickBestGuestMatchedRow(occasionName, category, guests) {
  if (!guests) return null;
  const candidates = getRealPricedRows(occasionName, category).filter(
    (r) =>
      r.minPrice != null &&
      (r.minGuests != null || r.maxGuests != null) &&
      bandRoughlyMatches(r, guests)
  );
  if (!candidates.length) return null;
  return [...candidates].sort(
    (a, b) => (CONFIDENCE_RANK[b.confidence] || 0) - (CONFIDENCE_RANK[a.confidence] || 0)
  )[0];
}

// Fallback for categories that are genuinely priced by duration/crew/package tier
// rather than guest count (Live Band, Photo Booth, Videographer, Lighting Setup —
// confirmed via research: these markets just don't sell by guest band). Picks the
// single best-confidence real row for this occasion+category with no guest-band
// requirement at all, so a real vendor-published price still beats a pure synthetic
// guess even when it can't be guest-matched. Never claims a guest-count fit —
// callers must check for minGuests/maxGuests on the row before saying "for N guests".
export function pickBestPricedRow(occasionName, category) {
  const candidates = getRealPricedRows(occasionName, category).filter((r) => r.minPrice != null);
  if (!candidates.length) return null;
  return [...candidates].sort(
    (a, b) => (CONFIDENCE_RANK[b.confidence] || 0) - (CONFIDENCE_RANK[a.confidence] || 0)
  )[0];
}

// Picks which of the already-generated synthetic tiers (from getVendorPackages /
// getVendorPackagesWithReal — pass whichever array the caller already has) best matches
// a real guest-banded price for this occasion+category+guest count, by nearest price
// midpoint. This only decides WHICH of Tendr's own 3 tiers to pre-select/rank — it never
// surfaces the matched vendor row itself (no name, no source) to the customer.
//
// When no guest-matched real row exists, falls back to any real priced row for this
// occasion+category (duration/crew/package-tier pricing — see pickBestPricedRow) so
// those categories still benefit from real data. Only when NEITHER exists does this
// return tierIndex:1 (Standard) with confidence:'none' — identical to today's
// hardcoded "Get My Full Plan Ready" behavior, so every combo with zero real data
// keeps working exactly as it does now.
export function recommendPackageTier(packages, occasionName, category, guests) {
  const match = pickBestGuestMatchedRow(occasionName, category, guests) || pickBestPricedRow(occasionName, category);
  if (!match || !Array.isArray(packages) || !packages.length) {
    return { tierIndex: Math.min(1, (packages?.length || 1) - 1), sourced: false, confidence: "none" };
  }
  const realMid = match.maxPrice != null ? (match.minPrice + match.maxPrice) / 2 : match.minPrice;
  let bestIdx = 0, bestDist = Infinity;
  packages.forEach((p, i) => {
    const r = priceRangeOf(p.price, guests);
    if (!r) return;
    const dist = Math.abs((r.min + r.max) / 2 - realMid);
    if (dist < bestDist) { bestDist = dist; bestIdx = i; }
  });
  const guestMatched = match.minGuests != null || match.maxGuests != null;
  return { tierIndex: bestIdx, sourced: true, confidence: match.confidence, source: match.source, guestMatched };
}

// Re-orders (never adds/removes) the category Set getRecommended() already produced, so
// categories with a real guest-matched price surface first. Stable sort — categories tied
// on data-backing keep getRecommended()'s original relative order.
export function rankRecommendedCategories(occasionName, recommendedSet, guests) {
  const arr = Array.from(recommendedSet || []);
  const isDataBacked = (cat) =>
    !!pickBestGuestMatchedRow(occasionName, cat, guests) || !!pickBestPricedRow(occasionName, cat);
  return arr
    .map((cat, i) => ({ cat, i, backed: isDataBacked(cat) }))
    .sort((a, b) => (a.backed === b.backed ? a.i - b.i : a.backed ? -1 : 1))
    .map((x) => x.cat);
}

