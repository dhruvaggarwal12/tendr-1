import React, { useState, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { confirmSmartPlan } from "../apis/vendorApi";
import { selectFunCartItems, removeActivity, clearFunCart } from "../redux/funActivitiesCartSlice";
import { selectCartItems as selectGhCartItems, selectGhPhotoItems, removeFromCart as removeGhItem, removePhoto as removeGhPhoto, clearCart as clearGhCart, clearPhotos as clearGhPhotos } from "../redux/giftHamperCartSlice";
import { useStationeryCart } from "../context/StationeryCartContext";
import { hasEventDatePassed, scheduleSyncToServer } from "../utils/progressSync";
import AuthModal from "./AuthModal";
import VendorAvailabilityPrompt from "./VendorAvailabilityPrompt";
import GigChatDetailsForm from "./GigChatDetailsForm";

const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const INK = "#2C1A0E";
const CREAM = "#FFFCF5";
const SHORTLIST_KEY = "tendr_shortlist";
const LEGACY_SAVED_KEY = "tendr_saved_vendors";

// One-time migration: fold the old, separate "Saved Vendors" heart-icon list
// into this unified shortlist, then clear it, so there's only ever one
// heart-backed list going forward.
const migrateLegacySaved = (sl) => {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(LEGACY_SAVED_KEY) || "[]"); } catch { raw = []; }
  if (!Array.isArray(raw) || raw.length === 0) return sl;
  raw.forEach(v => {
    const cat = v.serviceType || "Saved";
    if (!sl[cat]) sl[cat] = [];
    if (!sl[cat].find(x => x._id === v._id)) {
      sl[cat].push({ _id: v._id, name: v.name || "Vendor", serviceType: cat, price: v.price || null, image: v.image || null, city: v.city || "" });
    }
  });
  try { localStorage.removeItem(LEGACY_SAVED_KEY); } catch { /* ignore */ }
  localStorage.setItem(SHORTLIST_KEY, JSON.stringify(sl));
  return sl;
};

// ── Shortlist helpers (exported so VendorList_ListingPage can import) ─────────
// No time limit while the customer hasn't picked an event date yet — once
// they do, the shortlist stays until that date, then clears on the next
// read (see hasEventDatePassed in utils/progressSync.js).
export const getShortlist = () => {
  if (hasEventDatePassed()) {
    try { localStorage.removeItem(SHORTLIST_KEY); } catch {}
    return {};
  }
  let sl;
  try { sl = JSON.parse(localStorage.getItem(SHORTLIST_KEY) || "{}"); } catch { sl = {}; }
  return migrateLegacySaved(sl);
};

export const addToShortlist = (serviceType, vendor) => {
  const sl = getShortlist();
  if (!sl[serviceType]) sl[serviceType] = [];
  if (!sl[serviceType].find(v => v._id === vendor._id)) {
    sl[serviceType].push({
      _id: vendor._id,
      name: vendor.name || vendor.businessName || "Vendor",
      serviceType,
      price: vendor.startingPrice || vendor.price || null,
      image: vendor.portfolioPhotos?.[0] || vendor.image || vendor.coverImage || null,
      city: vendor.city || "",
    });
  }
  localStorage.setItem(SHORTLIST_KEY, JSON.stringify(sl));
  window.dispatchEvent(new CustomEvent("tendr:shortlist-update"));
  try { scheduleSyncToServer(localStorage.getItem("tendr_token")); } catch {}
};

export const removeFromShortlist = (serviceType, vendorId) => {
  const sl = getShortlist();
  if (sl[serviceType]) {
    sl[serviceType] = sl[serviceType].filter(v => v._id !== vendorId);
    if (sl[serviceType].length === 0) delete sl[serviceType];
  }
  localStorage.setItem(SHORTLIST_KEY, JSON.stringify(sl));
  window.dispatchEvent(new CustomEvent("tendr:shortlist-update"));
  try { scheduleSyncToServer(localStorage.getItem("tendr_token")); } catch {}
};

export const isInShortlist = (serviceType, vendorId) => {
  const sl = getShortlist();
  return !!(sl[serviceType]?.find(v => v._id === vendorId));
};

const CAT_EMOJI = {
  Caterer: "🍽️", "DJ Setup": "🎵", Decorator: "🎨", Photographer: "📸",
  Anchor: "🎤", Transport: "🚗", Mehendi: "🌿", Makeup: "💄",
};

// Per-service wizard questions — chips (single-select) or text (optional free-form)
const SERVICE_QUESTIONS = {
  Caterer: {
    questions: [
      { id: "foodPref", label: "Food preference", type: "chips", options: ["Pure Veg", "Non-Veg", "Both Veg & Non-Veg"] },
      { id: "specialDiet", label: "Any special dietary needs?", type: "text", placeholder: "e.g. Jain, diabetic, gluten-free…" },
    ],
  },
  Photographer: {
    questions: [
      { id: "coverage", label: "Coverage needed", type: "chips", options: ["Full day", "Half day", "Hourly / Custom"] },
      { id: "reel", label: "Reels / Highlights video?", type: "chips", options: ["Yes, include", "No, photos only"] },
    ],
  },
  "DJ Setup": {
    questions: [
      { id: "hours", label: "Performance hours", type: "chips", options: ["2–4 hrs", "4–6 hrs", "6+ hrs", "Full day"] },
      { id: "setup", label: "Setup type", type: "chips", options: ["Indoor", "Outdoor", "Both"] },
    ],
  },
  Decorator: {
    questions: [
      { id: "theme", label: "Theme / style preference", type: "chips", options: ["Floral", "Minimal & Elegant", "Traditional", "Modern", "Balloon-heavy", "Surprise me"] },
      { id: "notes", label: "Specific ideas or references?", type: "text", placeholder: "e.g. pastel colours, royal look, fairy lights…" },
    ],
  },
  Makeup: {
    questions: [
      { id: "type", label: "Makeup type", type: "chips", options: ["Bridal", "Pre-bridal", "Party / Engagement", "Regular"] },
      { id: "trial", label: "Trial session needed?", type: "chips", options: ["Yes", "No"] },
    ],
  },
  Mehendi: {
    questions: [
      { id: "who", label: "Who needs mehendi?", type: "chips", options: ["Bride only", "Bride + close family", "All ladies", "Small group"] },
    ],
  },
  Anchor: {
    questions: [
      { id: "style", label: "Preferred anchor style", type: "chips", options: ["Hindi", "English", "Bilingual", "Comedy / Fun"] },
    ],
  },
  Transport: {
    questions: [
      { id: "vehicles", label: "Approx vehicles needed", type: "chips", options: ["1–2", "3–5", "6+", "Not sure yet"] },
    ],
  },
};

function buildRequirementsString(cat, answers) {
  const config = SERVICE_QUESTIONS[cat];
  if (!config || !answers) return "";
  const parts = config.questions
    .map(q => {
      const val = answers[q.id];
      if (!val || val.trim() === "") return null;
      return `${q.label}: ${val}`;
    })
    .filter(Boolean);
  return parts.join(" | ");
}

// ── Shared hook — owns all shortlist state/behavior; FloatingLauncher renders
// the actual trigger button/chip and calls `open()` from its own UI. ─────────
export function useShortlistFloat() {
  const dispatch           = useDispatch();
  const formData           = useSelector(s => s.eventPlanning?.formData || {});
  const authUser           = useSelector(s => s.auth?.user);
  const funActivitiesItems = useSelector(selectFunCartItems);
  const giftHamperItems    = useSelector(selectGhCartItems);
  const giftHamperPhotos   = useSelector(selectGhPhotoItems);
  const { cart: stationeryCart, removeFromCart: removeStationeryItem, clearCart: clearStationeryCart } = useStationeryCart();

  const [shortlist,    setShortlist]    = useState(() => getShortlist());
  const [panelOpen,    setPanelOpen]    = useState(false);
  const [chipVisible,  setChipVisible]  = useState(true);
  const [submitting,   setSubmitting]   = useState(false);
  const [submitted,    setSubmitted]    = useState(false);
  const [convId,       setConvId]       = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // "Should Tendr suggest another vendor if one of these isn't available?" —
  // asked once, right after "Send to Chat", before the per-category wizard.
  const [availabilityPromptOpen, setAvailabilityPromptOpen] = useState(false);
  const [allowSubstitute, setAllowSubstitute] = useState(null);

  // Event-details step — asked once per send, for every category (Browse
  // Vendors, Artist/Performer, Gift Hampers, Wedding Stationery, Fun
  // Activities). Skipped when the "Get a Package"/"Build Your Package"
  // flows already collected it (they populate formData.eventType/date as
  // their own first step), so we don't ask twice.
  const [eventDetailsOpen, setEventDetailsOpen] = useState(false);
  const [collectedDetails, setCollectedDetails] = useState(null);
  const needsEventDetails = !(formData?.eventType && formData?.date) && !collectedDetails;

  // Wizard state
  const [wizardOpen,    setWizardOpen]    = useState(false);
  const [wizardStep,    setWizardStep]    = useState(0);
  const [wizardAnswers, setWizardAnswers] = useState({});

  const refresh = useCallback(() => {
    const sl = getShortlist();
    setShortlist(sl);
    // Re-show chip whenever shortlist changes
    setChipVisible(true);
  }, []);

  useEffect(() => {
    window.addEventListener("tendr:shortlist-update", refresh);
    return () => window.removeEventListener("tendr:shortlist-update", refresh);
  }, [refresh]);

  // Shortlist notifications are temporary — auto-hide the chip a few seconds
  // after it appears (re-showing is handled by refresh() above on the next
  // add/remove) instead of leaving it up indefinitely until manually closed.
  useEffect(() => {
    if (!chipVisible) return;
    const t = setTimeout(() => setChipVisible(false), 4000);
    return () => clearTimeout(t);
  }, [chipVisible]);

  const categories    = Object.keys(shortlist);
  const vendorCount   = categories.reduce((s, c) => s + shortlist[c].length, 0);
  const extrasCount   = funActivitiesItems.length + giftHamperItems.reduce((s, i) => s + i.quantity, 0) + giftHamperPhotos.length + stationeryCart.reduce((s, c) => s + c.quantity, 0);
  const totalCount    = vendorCount + extrasCount;

  // Universal — active across every flow (Browse, Search, Build/Get a Package,
  // Artist/Performer, Gift Hampers, Wedding Stationery, Fun Activities) as soon
  // as anything is hearted/shortlisted, not just the DIY "Build a Package" flow.
  const active = totalCount > 0;

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleRemove = (cat, id) => removeFromShortlist(cat, id);

  const handleSendRequest = async (answers = {}) => {
    setSubmitting(true);
    setWizardOpen(false);
    try {
      const vendorSlots = categories.flatMap(cat =>
        shortlist[cat].map(v => ({
          category: cat,
          vendorId: v._id,
          vendorName: v.name,
          estimatedCost: v.price || 0,
          percentage: Math.round(100 / Math.max(1, vendorCount)),
          status: "Pending",
          requirements: buildRequirementsString(cat, answers[cat] || {}),
        }))
      );
      const selectedPackages = (() => { try { return JSON.parse(sessionStorage.getItem("tendr_wiz_packages") || "{}"); } catch { return {}; } })();
      const result = await confirmSmartPlan({
        customerId:    authUser?._id || null,
        customerName:  collectedDetails?.name || authUser?.name || "",
        customerPhone: collectedDetails?.phone || authUser?.phoneNumber || "",
        eventDetails: {
          eventType:         collectedDetails?.eventType || formData?.eventType,
          guests:            Number(collectedDetails?.guestCount || formData?.guests) || 0,
          location:          collectedDetails?.address || formData?.location,
          date:              collectedDetails?.eventDate || formData?.date,
          budget:            formData?.budget,
          extraRequirements: [...(formData?.extraRequirements || []), ...(collectedDetails?.message ? [collectedDetails.message] : [])],
        },
        vendorSlots,
        bookingType: "you-do-it",
        openToAlternateVendor: !!allowSubstitute,
        wizardAnswers: answers,
        selectedPackages,
        funActivities: funActivitiesItems.map(a => ({ id: a.id, name: a.name, emoji: a.emoji, totalPrice: a.totalPrice || 0 })),
        giftHampers: giftHamperItems.map(h => ({ name: h.name, quantity: h.quantity, pricePerUnit: h.pricePerUnit, subtotal: h.subtotal })),
        stationery: stationeryCart.map(({ item, quantity }) => ({ name: item.name, quantity, price: item.startingPrice ? item.startingPrice * quantity : 0 })),
      });
      const planData = { ...result.plan, conversationId: result.conversationId || null, _savedAt: Date.now() };
      localStorage.setItem("tendr_smart_plan", JSON.stringify(planData));
      window.dispatchEvent(new CustomEvent("tendr:plan-confirmed"));
      localStorage.removeItem(SHORTLIST_KEY);
      if (funActivitiesItems.length) dispatch(clearFunCart());
      if (giftHamperItems.length) dispatch(clearGhCart());
      if (giftHamperPhotos.length) dispatch(clearGhPhotos());
      if (stationeryCart.length) clearStationeryCart();
      window.dispatchEvent(new CustomEvent("tendr:shortlist-update"));
      setConvId(result.conversationId);
      setSubmitted(true);
      setCollectedDetails(null);
      window.dispatchEvent(new CustomEvent("tendr:chat-started"));
    } catch (e) {
      console.error("Shortlist request failed:", e);
    }
    setSubmitting(false);
  };

  // "Send to Chat" footer button → event details (if needed) → availability
  // prompt (vendors only) → wizard/send.
  const continueSendFlow = () => {
    if (needsEventDetails) { setEventDetailsOpen(true); return; }
    if (vendorCount === 0) { openWizard(); return; }
    setAvailabilityPromptOpen(true);
  };

  const handleAvailabilityAnswer = (answer) => {
    setAllowSubstitute(answer);
    setAvailabilityPromptOpen(false);
    setPanelOpen(false);
    openWizard();
  };

  // Open wizard: only show steps for categories that have SERVICE_QUESTIONS defined
  const wizardCategories = categories.filter(c => SERVICE_QUESTIONS[c]);
  const openWizard = () => {
    if (wizardCategories.length === 0) {
      // No wizard questions for these service types — submit directly
      handleSendRequest({});
      return;
    }
    setWizardAnswers({});
    setWizardStep(0);
    setWizardOpen(true);
  };

  const setAnswer = (cat, qId, val) => {
    setWizardAnswers(prev => ({
      ...prev,
      [cat]: { ...(prev[cat] || {}), [qId]: val },
    }));
  };

  const handleWizardNext = () => {
    if (wizardStep < wizardCategories.length - 1) {
      setWizardStep(s => s + 1);
    } else {
      handleSendRequest(wizardAnswers);
    }
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const btnBase = {
    border: "none", cursor: "pointer", fontFamily: F,
    display: "flex", alignItems: "center", justifyContent: "center",
  };

  // ── Modals (wizard / success / panel / auth gate) — always rendered by the
  // caller regardless of `active`, since e.g. the success screen needs to
  // keep showing even after a successful send empties the shortlist. ───────
  const modals = (
    <>
      {/* ── Wizard ───────────────────────────────────────────────────── */}
      {wizardOpen && (() => {
        const cat = wizardCategories[wizardStep];
        const config = SERVICE_QUESTIONS[cat];
        const catAnswers = wizardAnswers[cat] || {};
        const isLast = wizardStep === wizardCategories.length - 1;
        return (
          <div style={{ position: "fixed", inset: 0, zIndex: 9020, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: F }}>
            <div style={{ background: CREAM, borderRadius: 20, padding: "28px 24px 24px", maxWidth: 420, width: "100%", boxShadow: "0 24px 64px rgba(44,26,14,0.28)" }}>
              {/* Progress dots */}
              <div style={{ display: "flex", gap: 5, marginBottom: 20, justifyContent: "center" }}>
                {wizardCategories.map((_, i) => (
                  <div key={i} style={{ width: i === wizardStep ? 20 : 6, height: 6, borderRadius: 100, background: i <= wizardStep ? GOLD : "rgba(196,122,46,0.2)", transition: "all 0.2s" }} />
                ))}
              </div>

              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                <span style={{ fontSize: 28 }}>{CAT_EMOJI[cat] || "🏷️"}</span>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: INK }}>{cat}</div>
                  <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)" }}>Step {wizardStep + 1} of {wizardCategories.length}</div>
                </div>
              </div>

              {/* Questions */}
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {config.questions.map(q => (
                  <div key={q.id}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: INK, marginBottom: 8 }}>{q.label}</div>
                    {q.type === "chips" ? (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                        {q.options.map(opt => {
                          const selected = catAnswers[q.id] === opt;
                          return (
                            <button
                              key={opt}
                              onClick={() => setAnswer(cat, q.id, selected ? "" : opt)}
                              style={{ padding: "7px 13px", borderRadius: 100, border: `1.5px solid ${selected ? GOLD : "rgba(196,122,46,0.25)"}`, background: selected ? `rgba(196,122,46,0.12)` : "#fff", color: selected ? GOLD : "#7A5C3A", fontSize: 12.5, fontWeight: selected ? 700 : 500, cursor: "pointer", fontFamily: F, transition: "all 0.15s" }}>
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={catAnswers[q.id] || ""}
                        onChange={e => setAnswer(cat, q.id, e.target.value)}
                        placeholder={q.placeholder || ""}
                        style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.22)", background: "#fff", fontFamily: F, fontSize: 13, color: INK, outline: "none", boxSizing: "border-box" }}
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div style={{ display: "flex", gap: 8, marginTop: 24 }}>
                <button
                  onClick={handleWizardNext}
                  disabled={submitting}
                  style={{ flex: 1, padding: "13px", borderRadius: 12, border: "none", background: submitting ? "rgba(196,122,46,0.4)" : `linear-gradient(135deg,${GOLD},#CCAB4A)`, color: "#fff", fontSize: 14, fontWeight: 800, cursor: submitting ? "not-allowed" : "pointer", fontFamily: F }}>
                  {submitting ? "Sending…" : isLast ? "Send Request →" : "Next →"}
                </button>
                <button
                  onClick={() => { if (wizardStep > 0) setWizardStep(s => s - 1); else setWizardOpen(false); }}
                  style={{ padding: "13px 16px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.22)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: F }}>
                  {wizardStep === 0 ? "✕" : "←"}
                </button>
              </div>
              {/* Skip */}
              <button
                onClick={handleWizardNext}
                style={{ width: "100%", marginTop: 10, padding: "8px", background: "none", border: "none", color: "#B08050", fontSize: 12.5, cursor: "pointer", fontFamily: F }}>
                Skip this step →
              </button>
            </div>
          </div>
        );
      })()}

      {/* ── Success state ─────────────────────────────────────────────── */}
      {submitted && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9997, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: F }}>
          <div style={{ background: CREAM, borderRadius: 20, padding: "32px 28px", maxWidth: 380, width: "100%", textAlign: "center", boxShadow: "0 20px 60px rgba(44,26,14,0.25)" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: INK, marginBottom: 8 }}>Request Sent!</div>
            <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.6, marginBottom: 24 }}>
              Your vendor shortlist has been sent. Our Tendr Concierge will coordinate with all selected vendors and get back to you.
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {convId && (
                <button onClick={() => { setSubmitted(false); window.location.href = "/chats"; }} style={{ ...btnBase, width: "100%", padding: "13px", borderRadius: 12, background: `linear-gradient(135deg,${GOLD},#CCAB4A)`, color: "#fff", fontSize: 14, fontWeight: 800, boxShadow: "0 4px 14px rgba(196,122,46,0.35)" }}>
                  View Chat →
                </button>
              )}
              <button onClick={() => setSubmitted(false)} style={{ ...btnBase, width: "100%", padding: "11px", borderRadius: 12, border: `1.5px solid rgba(196,122,46,0.25)`, background: "#fff", color: GOLD, fontSize: 13, fontWeight: 700 }}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Shortlist panel — centered, so it reads as "review before sending"
          rather than a bottom sheet you might dismiss without noticing. ── */}
      {panelOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9010, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: F }}
          onClick={() => setPanelOpen(false)}>
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: CREAM, width: "100%", maxWidth: 420, maxHeight: "80dvh", borderRadius: 20, overflowY: "auto", boxShadow: "0 20px 60px rgba(44,26,14,0.25)", display: "flex", flexDirection: "column" }}>
            {/* Panel header */}
            <div style={{ padding: "18px 20px 14px", borderBottom: "1px solid rgba(196,122,46,0.12)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: INK }}>Your Shortlist</div>
                <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)" }}>{totalCount} item{totalCount !== 1 ? "s" : ""} shortlisted</div>
              </div>
              <button className="tap-target" onClick={() => setPanelOpen(false)} style={{ ...btnBase, width: 30, height: 30, borderRadius: "50%", background: "rgba(196,122,46,0.1)", color: "rgba(107, 58, 31, 0.7)", fontSize: 16 }}>✕</button>
            </div>

            {/* Vendor list */}
            <div style={{ overflowY: "auto", flex: 1, padding: "12px 0" }}>
              {categories.map(cat => (
                <div key={cat}>
                  <div style={{ padding: "6px 20px 4px", fontSize: 10, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.14em" }}>
                    {CAT_EMOJI[cat] || "🏷️"} {cat}
                  </div>
                  {shortlist[cat].map(v => (
                    <div key={v._id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", borderBottom: "1px solid rgba(196,122,46,0.07)" }}>
                      {v.image ? (
                        <img src={v.image} alt={v.name} style={{ width: 40, height: 36, objectFit: "cover", borderRadius: 8, flexShrink: 0 }} />
                      ) : (
                        <div style={{ width: 40, height: 36, borderRadius: 8, background: "rgba(196,122,46,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>{CAT_EMOJI[cat] || "🏷️"}</div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</div>
                        {(v.city || v.price) && (
                          <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>
                            {[v.city, v.price && `₹${Number(v.price).toLocaleString("en-IN")}+`].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </div>
                      <button className="tap-target" onClick={() => handleRemove(cat, v._id)} style={{ ...btnBase, width: 28, height: 28, borderRadius: "50%", background: "rgba(239,68,68,0.08)", color: "#ef4444", fontSize: 15, flexShrink: 0 }}>✕</button>
                    </div>
                  ))}
                </div>
              ))}

              {/* Gift Hampers — real products with quantity/price */}
              {giftHamperItems.length > 0 && (
                <div>
                  <div style={{ padding: "6px 20px 4px", fontSize: 10, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.14em" }}>🎁 Gift Hampers</div>
                  {giftHamperItems.map(h => (
                    <div key={h.productId} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", borderBottom: "1px solid rgba(196,122,46,0.07)" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.name} × {h.quantity}</div>
                        <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>₹{Number(h.subtotal).toLocaleString("en-IN")}</div>
                      </div>
                      <button className="tap-target" onClick={() => dispatch(removeGhItem(h.productId))} style={{ ...btnBase, width: 28, height: 28, borderRadius: "50%", background: "rgba(239,68,68,0.08)", color: "#ef4444", fontSize: 15, flexShrink: 0 }}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Gift Hamper inspiration photos — no price/qty, shortlisted for Talk to Team */}
              {giftHamperPhotos.length > 0 && (
                <div>
                  <div style={{ padding: "6px 20px 4px", fontSize: 10, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.14em" }}>🎁 Gift Hamper Ideas</div>
                  {giftHamperPhotos.map(p => (
                    <div key={p._id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", borderBottom: "1px solid rgba(196,122,46,0.07)" }}>
                      {p.url ? <img src={p.url} alt="" style={{ width: 40, height: 36, objectFit: "cover", borderRadius: 8, flexShrink: 0 }} /> : null}
                      <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: INK }}>Shortlisted inspiration photo</div>
                      <button className="tap-target" onClick={() => dispatch(removeGhPhoto(p._id))} style={{ ...btnBase, width: 28, height: 28, borderRadius: "50%", background: "rgba(239,68,68,0.08)", color: "#ef4444", fontSize: 15, flexShrink: 0 }}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Wedding Stationery */}
              {stationeryCart.length > 0 && (
                <div>
                  <div style={{ padding: "6px 20px 4px", fontSize: 10, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.14em" }}>💌 Wedding Stationery</div>
                  {stationeryCart.map(({ item, quantity }) => (
                    <div key={item._id || item.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", borderBottom: "1px solid rgba(196,122,46,0.07)" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name} × {quantity}</div>
                      </div>
                      <button className="tap-target" onClick={() => removeStationeryItem(item)} style={{ ...btnBase, width: 28, height: 28, borderRadius: "50%", background: "rgba(239,68,68,0.08)", color: "#ef4444", fontSize: 15, flexShrink: 0 }}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Fun Activities */}
              {funActivitiesItems.length > 0 && (
                <div>
                  <div style={{ padding: "6px 20px 4px", fontSize: 10, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.14em" }}>🎭 Fun Activities</div>
                  {funActivitiesItems.map(a => (
                    <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", borderBottom: "1px solid rgba(196,122,46,0.07)" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.emoji} {a.name}</div>
                        {a.totalPrice > 0 && <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>₹{Number(a.totalPrice).toLocaleString("en-IN")}</div>}
                      </div>
                      <button className="tap-target" onClick={() => dispatch(removeActivity(a.id))} style={{ ...btnBase, width: 28, height: 28, borderRadius: "50%", background: "rgba(239,68,68,0.08)", color: "#ef4444", fontSize: 15, flexShrink: 0 }}>✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Panel footer */}
            <div style={{ padding: "14px 20px 20px", borderTop: "1px solid rgba(196,122,46,0.1)", flexShrink: 0, background: CREAM }}>
              <button
                onClick={() => {
                  if (!authUser) { setAuthModalOpen(true); return; }
                  setPanelOpen(false);
                  continueSendFlow();
                }}
                disabled={submitting}
                style={{ ...btnBase, width: "100%", padding: "14px", borderRadius: 12, background: submitting ? "rgba(196,122,46,0.4)" : `linear-gradient(135deg,${GOLD},#CCAB4A)`, color: "#fff", fontSize: 14, fontWeight: 800, boxShadow: submitting ? "none" : "0 4px 16px rgba(196,122,46,0.35)", cursor: submitting ? "not-allowed" : "pointer" }}>
                {submitting ? "Sending…" : authUser ? "Send to Chat →" : "Sign In to Continue"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Desktop: slide panel on right ─────────────────────────────── */}
      <style>{`
        @media (min-width: 768px) {
          .sl-panel-wrap { align-items: stretch !important; justify-content: flex-end !important; padding: 0 !important; }
          .sl-panel-inner { border-radius: 20px 0 0 20px !important; max-height: 100dvh !important; max-width: 380px !important; }
        }
        @keyframes sl-pop { from{opacity:0;transform:scale(0.85) translateY(6px)} to{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes sl-chip { from{opacity:0;transform:translateX(12px)} to{opacity:1;transform:translateX(0)} }
      `}</style>

      {/* Event details — asked once per send, for any category, unless the
          "Get a Package"/"Build Your Package" flow already collected it. */}
      {eventDetailsOpen && (
        <GigChatDetailsForm
          onClose={() => setEventDetailsOpen(false)}
          onSubmit={(data) => {
            setCollectedDetails(data);
            setEventDetailsOpen(false);
            if (vendorCount === 0) { openWizard(); return; }
            setAvailabilityPromptOpen(true);
          }}
        />
      )}

      {/* Auth gate — shown when unauthenticated user taps Send to Chat */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          continueSendFlow();
        }}
        defaultMode="login"
      />

      <VendorAvailabilityPrompt
        open={availabilityPromptOpen}
        vendorLabel={vendorCount === 1 ? categories.flatMap(c => shortlist[c])[0]?.name : "one of these vendors"}
        onAnswer={handleAvailabilityAnswer}
        onClose={() => setAvailabilityPromptOpen(false)}
      />
    </>
  );

  return {
    active,
    totalCount,
    categories,
    chipVisible,
    dismissChip: () => setChipVisible(false),
    open: () => setPanelOpen(true),
    modals,
  };
}
