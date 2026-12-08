/**
 * progressSync.js
 * Single source of truth for reading, writing, and syncing all planning
 * progress to/from the server. All expiry rules live here.
 *
 * Keys managed:
 *   tendr_saved_vendors    — 7 days per bookmark
 *   compareSelected_{uid}  — 7 days
 *   tendr_finalised        — until event date
 *   tendr:chat-done:*      — until event date
 *   tendr_smart_plan       — until event date
 *   tendr_timeline_v2      — until event date
 *   tendr_timeline_form    — until event date
 *   tendr_checklist_v2     — until event date
 *   tendr_checklist_form   — until event date
 *   tendr_budget_v2        — 7 days or until event date
 *   tendr:chat_req:*       — 7 days or until event date
 *   tendr:session:discovery — 7 days or until event date
 *   fa_cart                 — flat 7 days from last change
 *   gh_cart                 — flat 7 days from last change
 *   gh_photo_shortlist      — flat 7 days from last change
 *   tendr_stationery_cart   — flat 7 days from last change
 *   tendr_shortlist         — no expiry unless an event date is set, then until that date
 *   tendr_guest_list        — until event date
 *   tendr_guestlist_total_count — until event date
 *   tendr_payment_tracker   — until event date
 *   tendr-plan-*            — 7 days if saved while logged out, else event date+1
 */

import { saveUserProgress, loadUserProgress } from "../apis/userApi";

export const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

// ─── helpers ────────────────────────────────────────────────────────────────

const get = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const set = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} };
const del = (key) => { try { localStorage.removeItem(key); } catch {} };

/** Returns event date from planning session, or null */
const getEventDate = () => {
  try {
    const s = JSON.parse(localStorage.getItem("tendr_ep_session") || "{}");
    return s?.formData?.date || null;
  } catch { return null; }
};

/** Returns ms timestamp for expiry: event date + 1 day, or fallback */
export const eventExpiry = (fallbackMs = SEVEN_DAYS) => {
  const date = getEventDate();
  if (date) return new Date(date).getTime() + 24 * 60 * 60 * 1000;
  return Date.now() + fallbackMs;
};

/**
 * For shortlisting/carts specifically: no time limit at all while the
 * customer hasn't picked an event date yet (losing a shortlisted vendor or
 * cart item just because a few days passed would feel like the app threw
 * away real intent to book) — only once a date is set does it make sense
 * for that list to go away, a day after the event itself.
 */
export const hasEventDatePassed = () => {
  const date = getEventDate();
  if (!date) return false;
  return Date.now() > new Date(date).getTime() + 24 * 60 * 60 * 1000;
};

const isExpired = (item) => {
  if (!item || typeof item !== "object") return true;
  if (!item.__expiresAt) return false;
  return Date.now() > item.__expiresAt;
};

/**
 * Marks that a chat or request has been started with this vendor from Browse
 * Vendors/their profile, so revisiting it later shows "Already in Chat"
 * instead of the chat button again. Same expiry as everything else here:
 * 7 days, or until the event date (+1 day) once one's been set.
 */
export const markVendorChatStarted = (vendorId) => {
  if (!vendorId) return;
  set(`tendr:chat_req:${vendorId}`, { __expiresAt: eventExpiry() });
};

export const hasVendorChatStarted = (vendorId) => {
  if (!vendorId) return false;
  const item = get(`tendr:chat_req:${vendorId}`);
  if (!item || isExpired(item)) { del(`tendr:chat_req:${vendorId}`); return false; }
  return true;
};

/**
 * Flat 7-day TTL for the Fun Activities / Gift Hampers / Stationery cart
 * keys, which used to key off hasEventDatePassed() (no expiry until an
 * event date was set) — these are a flat sliding window instead, tracked
 * via a sibling `${key}:savedAt` timestamp so the cart's own stored shape
 * (a plain array, read directly elsewhere) doesn't need to change.
 */
export const hasCartExpired = (key) => {
  const savedAt = get(`${key}:savedAt`);
  if (!savedAt) return false;
  return Date.now() > savedAt + SEVEN_DAYS;
};
export const touchCartSavedAt = (key) => set(`${key}:savedAt`, Date.now());

// ─── snapshot: read all progress from localStorage ──────────────────────────

export const readProgressSnapshot = () => {
  // Saved vendors — array with per-item __savedAt, filter expired
  const rawVendors = get("tendr_saved_vendors") || [];
  const savedVendors = Array.isArray(rawVendors)
    ? rawVendors.filter(v => !v.__savedAt || Date.now() - v.__savedAt < SEVEN_DAYS)
    : [];

  // Compare — simple array with top-level __expiresAt
  const rawCompare = get("tendr_compare_progress") || {};
  const compareSelected = !isExpired(rawCompare) ? (rawCompare.items || []) : [];

  // Finalised vendors
  const rawFinalised = get("tendr_finalised") || {};
  const finalisedVendors = !isExpired(rawFinalised)
    ? (({ __expiresAt, ...rest }) => rest)(rawFinalised)
    : {};

  // Chat done flags — collect all tendr:chat-done:* keys
  const chatDone = {};
  const expiry = getEventDate() ? new Date(getEventDate()).getTime() + 86400000 : null;
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith("tendr:chat-done:")) {
        if (!expiry || Date.now() < expiry) {
          chatDone[k.replace("tendr:chat-done:", "")] = true;
        }
      }
    });
  } catch {}

  // Smart plan
  const rawPlan = get("tendr_smart_plan") || {};
  const smartPlan = !isExpired(rawPlan) ? rawPlan.data : null;

  // Timeline
  const rawTimeline = get("tendr_timeline_v2") || {};
  const timelineProgress = !isExpired(rawTimeline) ? rawTimeline : null;
  const timelineForm = (() => {
    const f = get("tendr_timeline_form");
    return f ? f : null;
  })();

  // Checklist
  const rawChecklist = get("tendr_checklist_v2") || {};
  const checklistProgress = !isExpired(rawChecklist) ? rawChecklist : null;
  const checklistForm = (() => {
    const f = get("tendr_checklist_form");
    return f ? f : null;
  })();

  // Budget
  const rawBudget = get("tendr_budget_v2") || {};
  const budgetProgress = !isExpired(rawBudget) ? rawBudget : null;

  // Chat requests — collect all tendr:chat_req:* keys
  const chatRequests = {};
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith("tendr:chat_req:")) {
        const s = get(k);
        if (s) chatRequests[k] = s;
      }
    });
  } catch {}

  // Discovery session
  const rawDiscovery = get("tendr:session:discovery") || {};
  const discoverySession = !isExpired(rawDiscovery) ? rawDiscovery : null;

  // Carts + vendor shortlist — raw pass-through, same shape the slices/
  // context/ShortlistFloat already read/write. No time limit while there's
  // no event date; once a date is set and has passed, each of these also
  // self-prunes to empty on its own next load (see hasEventDatePassed()) —
  // gated here too so a snapshot taken right after the date passes, before
  // that self-prune has run, never ships stale data to the server.
  const pastEventDate = hasEventDatePassed();
  const funCart = pastEventDate ? [] : (get("fa_cart") || []);
  const giftHamperCart = pastEventDate ? [] : (get("gh_cart") || []);
  const giftHamperPhotoShortlist = pastEventDate ? [] : (get("gh_photo_shortlist") || []);
  const stationeryCart = pastEventDate ? [] : (get("tendr_stationery_cart") || []);
  const vendorShortlist = pastEventDate ? {} : (get("tendr_shortlist") || {});

  // Guest List / Payment Tracker — each is one ongoing project per event, not
  // repeated runs, so it's carried as a raw pass-through like Timeline/
  // Checklist above rather than getting a "history" treatment.
  const guestList = get("tendr_guest_list") || null;
  const guestListCount = get("tendr_guestlist_total_count") || null;
  const paymentTracker = get("tendr_payment_tracker") || null;

  // Occasion plan drafts — one per occasion slug, collected by prefix (same
  // approach as the tendr:chat-done:*/tendr:chat_req:* scans above).
  const occasionPlans = {};
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith("tendr-plan-")) {
        const s = get(k);
        if (s && !isExpired(s)) occasionPlans[k.slice("tendr-plan-".length)] = s;
      }
    });
  } catch {}

  return {
    savedVendors,
    compareSelected,
    finalisedVendors,
    chatDone,
    smartPlan,
    timelineProgress,
    timelineForm,
    checklistProgress,
    checklistForm,
    budgetProgress,
    chatRequests,
    discoverySession,
    funCart,
    giftHamperCart,
    giftHamperPhotoShortlist,
    stationeryCart,
    vendorShortlist,
    guestList,
    guestListCount,
    paymentTracker,
    occasionPlans,
    __savedAt: Date.now(),
  };
};

// ─── restore: write a progress snapshot back to localStorage ─────────────────

export const restoreProgressSnapshot = (snapshot) => {
  if (!snapshot || typeof snapshot !== "object") return;

  const {
    savedVendors, compareSelected, finalisedVendors, chatDone,
    smartPlan, timelineProgress, timelineForm, checklistProgress, checklistForm,
    budgetProgress, chatRequests, discoverySession,
    funCart, giftHamperCart, giftHamperPhotoShortlist, stationeryCart, vendorShortlist,
    guestList, guestListCount, paymentTracker, occasionPlans,
  } = snapshot;

  // Saved vendors — restore with per-item __savedAt (use Date.now() if missing)
  if (Array.isArray(savedVendors) && savedVendors.length > 0) {
    const existing = get("tendr_saved_vendors") || [];
    const existingIds = new Set(existing.map(v => v._id));
    const merged = [
      ...existing,
      ...savedVendors
        .filter(v => !existingIds.has(v._id))
        .map(v => ({ ...v, __savedAt: v.__savedAt || Date.now() })),
    ];
    set("tendr_saved_vendors", merged);
  }

  // Compare
  if (Array.isArray(compareSelected) && compareSelected.length > 0) {
    const existing = get("tendr_compare_progress");
    if (!existing || isExpired(existing)) {
      set("tendr_compare_progress", { items: compareSelected, __expiresAt: Date.now() + SEVEN_DAYS });
    }
  }

  // Finalised vendors
  if (finalisedVendors && Object.keys(finalisedVendors).length > 0) {
    const existing = get("tendr_finalised");
    if (!existing || isExpired(existing)) {
      set("tendr_finalised", { ...finalisedVendors, __expiresAt: eventExpiry() });
    }
  }

  // Chat done flags
  if (chatDone && typeof chatDone === "object") {
    Object.keys(chatDone).forEach(vendorId => {
      const key = `tendr:chat-done:${vendorId}`;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
      }
    });
  }

  // Smart plan
  if (smartPlan) {
    const existing = get("tendr_smart_plan");
    if (!existing || isExpired(existing)) {
      set("tendr_smart_plan", { data: smartPlan, __expiresAt: eventExpiry() });
    }
  }

  // Timeline
  if (timelineProgress && !isExpired(timelineProgress)) {
    if (!get("tendr_timeline_v2")) set("tendr_timeline_v2", timelineProgress);
  }
  if (timelineForm && !get("tendr_timeline_form")) {
    set("tendr_timeline_form", timelineForm);
  }

  // Checklist
  if (checklistProgress && !isExpired(checklistProgress)) {
    if (!get("tendr_checklist_v2")) set("tendr_checklist_v2", checklistProgress);
  }
  if (checklistForm && !get("tendr_checklist_form")) {
    set("tendr_checklist_form", checklistForm);
  }

  // Budget
  if (budgetProgress && !isExpired(budgetProgress)) {
    if (!get("tendr_budget_v2")) set("tendr_budget_v2", budgetProgress);
  }

  // Chat requests — restore each vendor's chat request key if not already present
  if (chatRequests && typeof chatRequests === "object") {
    Object.entries(chatRequests).forEach(([key, val]) => {
      if (!localStorage.getItem(key)) set(key, val);
    });
  }

  // Discovery session
  if (discoverySession && !isExpired(discoverySession)) {
    if (!get("tendr:session:discovery")) set("tendr:session:discovery", discoverySession);
  }

  // Carts + vendor shortlist — no time limit while there's no event date;
  // once one's set and has passed, don't bring a stale list onto a new
  // device at all. Never clobber one the customer is already building here.
  if (!hasEventDatePassed()) {
    if (Array.isArray(funCart) && funCart.length && !get("fa_cart")) set("fa_cart", funCart);
    if (Array.isArray(giftHamperCart) && giftHamperCart.length && !get("gh_cart")) set("gh_cart", giftHamperCart);
    if (Array.isArray(giftHamperPhotoShortlist) && giftHamperPhotoShortlist.length && !get("gh_photo_shortlist")) set("gh_photo_shortlist", giftHamperPhotoShortlist);
    if (Array.isArray(stationeryCart) && stationeryCart.length && !get("tendr_stationery_cart")) set("tendr_stationery_cart", stationeryCart);

    if (vendorShortlist && typeof vendorShortlist === "object" && Object.keys(vendorShortlist).length) {
      const existing = get("tendr_shortlist") || {};
      const merged = { ...existing };
      Object.entries(vendorShortlist).forEach(([serviceType, items]) => {
        if (!Array.isArray(items)) return;
        const existingIds = new Set((merged[serviceType] || []).map(v => v._id));
        merged[serviceType] = [...(merged[serviceType] || []), ...items.filter(v => !existingIds.has(v._id))];
      });
      set("tendr_shortlist", merged);
    }
  }

  // Guest List / Payment Tracker
  if (guestList && !get("tendr_guest_list")) set("tendr_guest_list", guestList);
  if (guestListCount != null && !get("tendr_guestlist_total_count")) set("tendr_guestlist_total_count", guestListCount);
  if (paymentTracker && !get("tendr_payment_tracker")) set("tendr_payment_tracker", paymentTracker);

  // Occasion plan drafts — one per slug, never clobber a draft already being
  // built on this device.
  if (occasionPlans && typeof occasionPlans === "object") {
    Object.entries(occasionPlans).forEach(([slug, data]) => {
      const key = `tendr-plan-${slug}`;
      if (!get(key) && !isExpired(data)) set(key, data);
    });
  }
};

// ─── debounced save to server ────────────────────────────────────────────────

let _syncTimer = null;
export const scheduleSyncToServer = (token) => {
  if (!token) return;
  clearTimeout(_syncTimer);
  _syncTimer = setTimeout(async () => {
    const snapshot = readProgressSnapshot();
    await saveUserProgress(token, snapshot);
  }, 2000);
};

// ─── load from server and restore on login ───────────────────────────────────

export const syncProgressOnLogin = async (token) => {
  if (!token) return;
  const snapshot = await loadUserProgress(token);
  if (snapshot) restoreProgressSnapshot(snapshot);
};
