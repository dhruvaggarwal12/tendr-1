// Whether a vendor's own dashboard session currently has full access — either
// a paid window still running (₹399 renews it 30 days at a time, it is NOT
// permanent), or an active one-time 14-day trial window. Distinct from
// Vendor.subscriptionTier, which only gates search-visibility perks.
export function hasFullAccess(user) {
  if (!user) return false;
  if (user.plan === "paid" && user.planPaidUntil && new Date(user.planPaidUntil) > new Date()) return true;
  return !!(user.trialEndsAt && new Date(user.trialEndsAt) > new Date());
}

// A vendor can only ever start the trial once — trialUsed is set the moment
// it starts and never clears, even after it expires.
export function canStartTrial(user) {
  return !user?.trialUsed;
}

// Whole days remaining until the trial ends — only meaningful while the
// trial (not the paid window) is the active access path.
export function trialDaysLeft(user) {
  if (!user?.trialEndsAt) return 0;
  const ms = new Date(user.trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

// Whole days remaining in the current paid 30-day window — only meaningful
// while plan==='paid' and planPaidUntil is still in the future.
export function paidDaysLeft(user) {
  if (!user?.planPaidUntil) return 0;
  const ms = new Date(user.planPaidUntil).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}
