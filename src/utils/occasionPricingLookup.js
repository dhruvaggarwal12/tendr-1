import pricingRows from "../data/occasionVendorPricing.json";

// Real, sourced vendor prices collected for "Plan an Occasion" (see
// scripts/importOccasionPricing.mjs for how this file gets built/updated). This is
// intentionally kept SEPARATE from getVendorPackages()'s existing synthetic Essential/
// Standard/Premium tiers in OccasionDetail.jsx, not a replacement for them — coverage here
// is real but partial (most occasion/category pairs have one or two real prices found, not
// three full tiers), so it's surfaced as a "here's what real vendors actually charge"
// reference alongside the existing package picker, not swapped in as the picker itself.

// Rough guest-count-band overlap check. Newer research rows carry numeric `minGuests`/
// `maxGuests` (from the "Min guests"/"Max guests" columns — see importOccasionPricing.mjs)
// and those are matched directly, with the same generous slack as the text heuristic below.
// Older rows only have the free-text `guestBand` ("20-50", "Up to 30-40", "100-200", "200+",
// "Minimum 20 guests"), not a fixed enum, so those fall back to a soft substring/number match
// rather than parsing every phrasing precisely.
export function bandRoughlyMatches(row, guests) {
  const { minGuests, maxGuests, guestBand: band } = row;
  if (minGuests != null || maxGuests != null) {
    if (minGuests != null && guests < minGuests * 0.8) return false;
    if (maxGuests != null && guests > maxGuests * 1.2) return false;
    return true;
  }
  if (!band) return true; // no band stated = applies generally
  const nums = (band.match(/\d+/g) || []).map(Number);
  if (!nums.length) return true;
  if (nums.length === 1) return guests >= nums[0] * 0.5; // "200+", "Minimum 20 guests"
  const [lo, hi] = [Math.min(...nums), Math.max(...nums)];
  return guests >= lo * 0.6 && guests <= hi * 1.4; // generous overlap, not exact
}

// Returns the real priced rows found for this occasion + vendor category, best guest-count
// match first. Never throws / never invents — returns [] when nothing real exists yet.
export function getRealPricedRows(occasionName, vendorCategory, { guests } = {}) {
  const rows = pricingRows.filter(
    (r) => r.occasion === occasionName && r.vendorCategory === vendorCategory
  );
  if (!guests) return rows;
  return [...rows].sort((a, b) => {
    const am = bandRoughlyMatches(a, guests) ? 0 : 1;
    const bm = bandRoughlyMatches(b, guests) ? 0 : 1;
    return am - bm;
  });
}

// Parses a synthetic tier's price string ("₹8K–12K", "₹500/head", "₹3,499") OR a real
// row's formatRealPrice() string ("₹50,000 Per 2-hour performance", "₹55,000 per day (up
// to 10 hours)") into a numeric {min,max} range, scaling a per-head price by guest count.
// Only parses the leading amount — everything from "per <duration>" or "(" onward is
// basis/duration text, never part of the price, so it's cut before extracting digits.
// Without this cut, "Per 2-hour performance" would misread "2" as the price itself.
// Shared by OccasionDetail.jsx's budget-fit calculation and occasionRecommendationEngine.js's
// guest-matched tier selection — both need the same price-string parsing.
export function priceRangeOf(priceStr, guests) {
  if (!priceStr) return null;
  const isPerHead = /head/i.test(priceStr);
  const leadingAmount = priceStr.split(/\s+per\b|\(/i)[0];
  const nums = leadingAmount.replace(/[₹+, ]/g, "").replace(/K/g, "000").match(/\d+/g)?.map(Number) || [];
  if (!nums.length) return null;
  const min = nums[0], max = nums[nums.length - 1] || nums[0];
  return isPerHead ? { min: min * guests, max: max * guests } : { min, max };
}
export function approxCost(priceStr, guests) {
  const r = priceRangeOf(priceStr, guests);
  return r ? (r.min + r.max) / 2 : null;
}

export function formatRealPrice(row) {
  if (row.minPrice == null) return "Quote on request";
  const fmt = (n) => `₹${n.toLocaleString("en-IN")}`;
  const base =
    row.maxPrice != null && row.maxPrice !== row.minPrice
      ? `${fmt(row.minPrice)}–${fmt(row.maxPrice)}`
      : fmt(row.minPrice);
  const basis = row.priceBasis && row.priceBasis !== "per event" ? ` ${row.priceBasis}` : "";
  return `${base}${basis}`;
}
