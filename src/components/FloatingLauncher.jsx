import React, { useState, useEffect } from "react";
import { useShortlistFloat } from "./ShortlistFloat";
import { usePlanFloat } from "./PlanSummaryModal";
import router from "../router";

const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const INK = "#2C1A0E";
const CREAM = "#FFFCF5";

const btnBase = { border: "none", cursor: "pointer", fontFamily: F, display: "flex", alignItems: "center", justifyContent: "center" };

// Matches FloatingChatButton.jsx's own chat button position — every stacked
// icon above it is anchored off this same baseline so they never drift
// relative to each other. That position is NOT a single constant: a mobile
// (<=767px) media query in FloatingChatButton.jsx's own CSS repositions the
// button from bottom:22 to bottom:80 (to clear the bottom nav bar), so the
// two values have to be read here too — using 22 unconditionally caused the
// heart icon to sit only 12px above the chat button's real mobile position
// instead of above its old, desktop-only one, overlapping it by ~38px.
const CHAT_BOTTOM_DESKTOP = 22;
const CHAT_BOTTOM_MOBILE = 80;
const SLOT_GAP = 70;

const HeartIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
);

// A single always-visible, independently positioned floating icon — used for
// both the heart (shortlist) and planning slots below. Never merges with
// another slot into a shared "glass" button; each renders in its own fixed
// spot in the vertical stack so the three floating icons (chat, planning,
// heart) never overlap.
function StackIcon({ bottomOffset, iconBg, icon, badge, label, chipVisible, dismissChip, onClick }) {
  return (
    <div style={{ position: "fixed", bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`, right: 20, zIndex: 910, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
      {chipVisible && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: INK, borderRadius: 100, padding: "6px 12px 6px 10px", boxShadow: "0 4px 16px rgba(44,26,14,0.35)", animation: "fl-chip 0.25s cubic-bezier(0.34,1.56,0.64,1)" }}>
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.9)", fontFamily: F, fontWeight: 600, whiteSpace: "nowrap", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>
            {label}
          </span>
          <button onClick={(e) => { e.stopPropagation(); dismissChip(); }} style={{ ...btnBase, width: 16, height: 16, borderRadius: "50%", background: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)", fontSize: 11, padding: 0, flexShrink: 0 }}>✕</button>
        </div>
      )}
      <button
        onClick={onClick}
        title={label}
        style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: iconBg, boxShadow: "0 6px 20px rgba(44,26,14,0.3)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", transition: "transform 0.18s, box-shadow 0.18s", fontFamily: F }}
        onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-3px) scale(1.05)"; }}
        onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0) scale(1)"; }}
      >
        {icon}
        {badge != null && (
          <span style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: "50%", background: GOLD, color: "#fff", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px", fontFamily: F, border: `2px solid ${CREAM}`, animation: "fl-pop 0.3s cubic-bezier(0.34,1.56,0.64,1)" }}>
            {badge}
          </span>
        )}
      </button>
    </div>
  );
}

// Three independent floating icons stacked bottom-to-top: Chat (rendered by
// FloatingChatButton.jsx, unchanged), Planning (only while a plan is in
// progress), and Heart/Shortlist (only while anything is shortlisted) — in
// that order, each anchored off the chat button's own position so they never
// overlap regardless of which combination is currently showing.
export default function FloatingLauncher() {
  const [path, setPath] = useState(() => router.state?.location?.pathname || "/");
  useEffect(() => {
    const unsub = router.subscribe(state => setPath(state.location.pathname));
    return unsub;
  }, []);

  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.innerWidth <= 767);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 767);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const shortlist = useShortlistFloat();
  const planFloat = usePlanFloat();

  if (path.startsWith("/brand-connect")) return null;

  const chatBottom = isMobile ? CHAT_BOTTOM_MOBILE : CHAT_BOTTOM_DESKTOP;
  const planningBottom = chatBottom + SLOT_GAP;
  const heartBottom = chatBottom + SLOT_GAP * (planFloat.active ? 2 : 1);

  return (
    <>
      {shortlist.modals}
      {planFloat.modals}

      <style>{`
        @keyframes fl-chip { from{opacity:0;transform:translateX(12px)} to{opacity:1;transform:translateX(0)} }
        @keyframes fl-pop { from{opacity:0;transform:scale(0.85) translateY(6px)} to{opacity:1;transform:scale(1) translateY(0)} }
      `}</style>

      {planFloat.active && (
        <StackIcon
          bottomOffset={planningBottom}
          iconBg="linear-gradient(135deg,#2C1A0E,#4A2810)"
          icon={<span style={{ fontSize: 16 }}>📋</span>}
          badge={null}
          label={planFloat.isDraft ? "Planning in progress" : planFloat.eventType}
          chipVisible={planFloat.chipVisible}
          dismissChip={planFloat.dismissChip}
          onClick={planFloat.open}
        />
      )}

      {shortlist.active && (
        <StackIcon
          bottomOffset={heartBottom}
          iconBg={`linear-gradient(135deg,${GOLD},#CCAB4A)`}
          icon={<HeartIcon size={19} />}
          badge={shortlist.totalCount}
          label={`${shortlist.totalCount} item${shortlist.totalCount !== 1 ? "s" : ""} shortlisted`}
          chipVisible={shortlist.chipVisible}
          dismissChip={shortlist.dismissChip}
          onClick={shortlist.open}
        />
      )}
    </>
  );
}
