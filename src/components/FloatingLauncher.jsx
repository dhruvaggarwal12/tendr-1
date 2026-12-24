import React, { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useShortlistFloat } from "./ShortlistFloat";
import { usePlanFloat } from "./PlanSummaryModal";
import { selectFunCartCount, selectFunConfirmed } from "../redux/funActivitiesCartSlice";
import { selectCartCount as selectGhCartCount, selectGhConfirmed, selectGhPhotoCount } from "../redux/giftHamperCartSlice";
import { selectStConfirmed } from "../redux/stationeryBookingSlice";
import { useStationeryCart } from "../context/StationeryCartContext";
import router from "../router";

const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const INK = "#2C1A0E";
const CREAM = "#FFFCF5";

const btnBase = { border: "none", cursor: "pointer", fontFamily: F, display: "flex", alignItems: "center", justifyContent: "center" };

// Three source icons, kept as the exact paths each original widget already used.
const BagIcon = ({ color = GOLD, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
    <line x1="3" y1="6" x2="21" y2="6"/>
    <path d="M16 10a4 4 0 01-8 0"/>
  </svg>
);
const HeartIcon = ({ color = "#7DD3FC", size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
);
// The main button's own resting face — deliberately generic (not the shortlist
// bag, or any other single slot's icon) since it represents whichever slots
// happen to be active, not any one of them specifically. The bag/heart/
// clipboard icons only ever appear inside the popped-open stack below.
const GlassIcon = ({ color = GOLD, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="7" height="7" rx="1.5"/>
    <rect x="14" y="3" width="7" height="7" rx="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5"/>
    <rect x="14" y="14" width="7" height="7" rx="1.5"/>
  </svg>
);

// Shared "glass" floating launcher — merges the three slots (vendor shortlist,
// the Fun Activities/Gift Hampers/Stationery extras cart, and "In Planning")
// into one button, each still backed by its own original hook/state. Chat,
// Compare and Saved Vendors stay exactly where FloatingChatButton.jsx already
// puts them — not part of this consolidation.
export default function FloatingLauncher() {
  const [path, setPath] = useState(() => router.state?.location?.pathname || "/");
  useEffect(() => {
    const unsub = router.subscribe(state => setPath(state.location.pathname));
    return unsub;
  }, []);

  const shortlist = useShortlistFloat();
  const planFloat = usePlanFloat();

  const funCartCount = useSelector(selectFunCartCount);
  const funConfirmed = useSelector(selectFunConfirmed);
  const ghCartCount  = useSelector(selectGhCartCount);
  const ghConfirmed  = useSelector(selectGhConfirmed);
  const ghPhotoCount = useSelector(selectGhPhotoCount);
  const stConfirmed  = useSelector(selectStConfirmed);
  const { cartCount: stCartCount } = useStationeryCart();

  const extrasCount = (funConfirmed ? 0 : funCartCount) + (ghConfirmed ? 0 : ghCartCount) + (stConfirmed ? 0 : stCartCount) + ghPhotoCount;
  const extrasActive = extrasCount > 0;

  // Extras has no dedicated hook of its own (unlike shortlist/planning) — its
  // "just changed, pop a chip out" signal lives here instead.
  const [extrasChipVisible, setExtrasChipVisible] = useState(true);
  const prevExtrasCount = useRef(extrasCount);
  useEffect(() => {
    const prev = prevExtrasCount.current;
    prevExtrasCount.current = extrasCount;
    if (prev === 0 && extrasCount > 0) setExtrasChipVisible(true);
  }, [extrasCount]);

  const [stackOpen, setStackOpen] = useState(false);

  const slots = [
    {
      key: "shortlist", active: shortlist.active,
      label: `${shortlist.totalCount} vendor${shortlist.totalCount !== 1 ? "s" : ""} shortlisted`,
      badge: shortlist.totalCount, chipVisible: shortlist.chipVisible, dismissChip: shortlist.dismissChip,
      open: shortlist.open, icon: <BagIcon />, iconBg: `linear-gradient(135deg,${GOLD},#CCAB4A)`,
    },
    {
      key: "extras", active: extrasActive,
      label: `${extrasCount} item${extrasCount !== 1 ? "s" : ""} added`,
      badge: extrasCount, chipVisible: extrasChipVisible, dismissChip: () => setExtrasChipVisible(false),
      open: () => router.navigate("/my-extras"), icon: <HeartIcon />, iconBg: "linear-gradient(135deg,#0C2A3A,#164E63)",
    },
    {
      key: "planning", active: planFloat.active,
      label: planFloat.isDraft ? "Planning in progress" : planFloat.eventType,
      badge: null, chipVisible: planFloat.chipVisible, dismissChip: planFloat.dismissChip,
      open: planFloat.open, icon: <span style={{ fontSize: 18 }}>📋</span>, iconBg: "linear-gradient(135deg,#2C1A0E,#4A2810)",
    },
  ];

  const activeSlots = slots.filter(s => s.active);

  if (path.startsWith("/brand-connect")) return null;
  if (activeSlots.length === 0) return null;

  const totalBadge = activeSlots.reduce((sum, s) => sum + (s.badge != null ? s.badge : 1), 0);

  const handleGlassClick = () => {
    if (activeSlots.length === 1) { activeSlots[0].open(); return; }
    setStackOpen(v => !v);
  };

  const poppedChips = activeSlots.filter(s => s.chipVisible);

  return (
    <>
      {shortlist.modals}
      {planFloat.modals}

      <style>{`
        @keyframes fl-chip { from{opacity:0;transform:translateX(12px)} to{opacity:1;transform:translateX(0)} }
        @keyframes fl-pop { from{opacity:0;transform:scale(0.85) translateY(6px)} to{opacity:1;transform:scale(1) translateY(0)} }
        .fl-wrap { bottom: calc(150px + env(safe-area-inset-bottom, 0px)); right: 20px; }
        @media (max-width: 767px) { .fl-wrap { right: 14px; } .fl-glass { width: 48px !important; height: 48px !important; } }
      `}</style>

      <div className="fl-wrap" style={{ position: "fixed", zIndex: 8950, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
        {/* Pop-out chips — one per slot that just changed, each independently dismissible */}
        {poppedChips.map(s => (
          <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 6, background: INK, borderRadius: 100, padding: "6px 12px 6px 10px", boxShadow: "0 4px 16px rgba(44,26,14,0.35)", animation: "fl-chip 0.25s cubic-bezier(0.34,1.56,0.64,1)" }}>
            <span style={{ fontSize: 12, color: "rgba(255,255,255,0.9)", fontFamily: F, fontWeight: 600, whiteSpace: "nowrap", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>
              {s.label}
            </span>
            <button onClick={() => s.dismissChip()} style={{ ...btnBase, width: 16, height: 16, borderRadius: "50%", background: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)", fontSize: 11, padding: 0, flexShrink: 0 }}>✕</button>
          </div>
        ))}

        {/* Expanded stack — only when 2+ slots are active and the glass button was tapped */}
        {stackOpen && activeSlots.length > 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            {activeSlots.map(s => (
              <button key={s.key} onClick={() => { setStackOpen(false); s.open(); }} title={s.label}
                style={{ position: "relative", width: 44, height: 44, borderRadius: "50%", background: s.iconBg, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 14px rgba(44,26,14,0.4)", animation: "fl-pop 0.18s ease forwards" }}>
                {s.icon}
                {s.badge != null && (
                  <span style={{ position: "absolute", top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, background: GOLD, color: "#fff", fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px", border: "2px solid #fff" }}>{s.badge}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Main glass button */}
        <button
          className="fl-glass"
          onClick={handleGlassClick}
          title={activeSlots.length === 1 ? activeSlots[0].label : "Your activity"}
          style={{ width: 54, height: 54, borderRadius: "50%", border: `2px solid rgba(196,122,46,0.35)`, background: "rgba(255,252,245,0.92)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", boxShadow: "0 8px 28px rgba(44,26,14,0.2)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", transition: "transform 0.18s, box-shadow 0.18s", fontFamily: F }}
          onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.07)"; e.currentTarget.style.boxShadow = "0 12px 36px rgba(44,26,14,0.28)"; }}
          onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "0 8px 28px rgba(44,26,14,0.2)"; }}
        >
          <GlassIcon />
          <span style={{ position: "absolute", top: -4, right: -4, width: 20, height: 20, borderRadius: "50%", background: GOLD, color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F, border: `2px solid ${CREAM}`, animation: "fl-pop 0.3s cubic-bezier(0.34,1.56,0.64,1)" }}>
            {totalBadge}
          </span>
        </button>
      </div>
    </>
  );
}
