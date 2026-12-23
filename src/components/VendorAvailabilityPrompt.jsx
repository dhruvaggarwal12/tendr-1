import React from "react";

const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const INK = "#2C1A0E";
const CREAM = "#FFFCF5";

// One shared yes/no gate shown right before a chat actually starts — from
// Browse Vendors, a vendor's profile page, "Get a Package", and the
// shortlist icon alike. The answer decides whether this lands as an
// informal, substitutable chat (no vendor lock-in) or a formal request tied
// to the exact vendor(s) picked — see ChatContext.jsx's
// requestOrChatWithVendor for the Browse/profile branching, and
// EventPlanning.jsx/ShortlistFloat.jsx for how "Get a Package"/the
// shortlist pass the same answer into confirmSmartPlan.
export default function VendorAvailabilityPrompt({ open, vendorLabel, onAnswer, onClose }) {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: F }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ background: CREAM, borderRadius: 20, padding: "26px 24px 22px", maxWidth: 380, width: "100%", boxShadow: "0 20px 60px rgba(44,26,14,0.25)" }}
      >
        <div style={{ fontSize: 30, marginBottom: 12 }}>🔄</div>
        <div style={{ fontSize: 16, fontWeight: 800, color: INK, marginBottom: 8 }}>
          If {vendorLabel || "this one"} isn't available, should we fix vendors from our side?
        </div>
        <div style={{ fontSize: 12.5, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5, marginBottom: 22 }}>
          Say yes and we'll keep things moving with an alternative if needed. Say no and we'll check with {vendorLabel ? "them" : "this vendor"} specifically first.
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => onAnswer(false)}
            style={{ flex: 1, padding: "12px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "#6B3A1F", fontFamily: F, fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
          >
            No, just them
          </button>
          <button
            onClick={() => onAnswer(true)}
            style={{ flex: 1, padding: "12px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${GOLD},#CCAB4A)`, color: "#fff", fontFamily: F, fontWeight: 800, fontSize: 13.5, cursor: "pointer", boxShadow: "0 4px 14px rgba(196,122,46,0.35)" }}
          >
            Yes, go ahead
          </button>
        </div>
      </div>
    </div>
  );
}
