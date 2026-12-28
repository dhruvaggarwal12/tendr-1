import React from "react";

const GOLD = "#C49B30";
const INK = "#1C1205";
const MUTED = "rgba(28,18,5,0.6)";
const DIM = "rgba(28,18,5,0.4)";
const BORDER = "rgba(196,155,48,0.3)";
const font = "'DM Sans', system-ui, sans-serif";

function fmt(n) { return n ? "₹" + Number(n).toLocaleString("en-IN") : "Price on request"; }

// Chat to Book → pick a package (sends the choice into chat with the vendor,
// same as a custom quote) or start a chat without one. No chat-less checkout
// anymore — every booking, package or custom, ends up in the same chat
// thread so it works identically for Tendr-listed and outside-tracked orders.
export default function GigPackageCheckout({ vendor, onClose, onStartChat, onPickPackage }) {
  if (!vendor) return null;
  const pkgs = vendor.packages || [];

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(20,12,4,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <div style={{ width: "100%", maxWidth: 440, maxHeight: "90vh", overflowY: "auto", background: "#F4EFE4", borderRadius: 18, padding: "26px 24px", fontFamily: font, boxShadow: "0 24px 70px rgba(0,0,0,0.35)" }} onClick={e => e.stopPropagation()}>

        <div style={{ fontSize: 19, fontWeight: 800, color: INK, marginBottom: 4 }}>Book {vendor.name}</div>
        <div style={{ fontSize: 13, color: MUTED, marginBottom: 20, lineHeight: 1.5 }}>
          {pkgs.length > 0 ? "Pick a package to send to the vendor in chat, or start a chat for a custom quote." : "Start a chat to discuss your event and get a custom quote."}
        </div>
        {pkgs.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
            {pkgs.map((p, i) => (
              <button key={i} onClick={() => onPickPackage(p)} style={{ textAlign: "left", padding: "14px 16px", borderRadius: 12, border: `1.5px solid ${BORDER}`, background: "#fff", cursor: "pointer" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <span style={{ fontWeight: 700, color: INK, fontSize: 14.5 }}>{p.name}</span>
                  <span style={{ fontWeight: 800, color: GOLD, fontSize: 15, whiteSpace: "nowrap" }}>{fmt(p.price)}</span>
                </div>
                {p.bestFor && <div style={{ fontSize: 12, color: DIM, marginTop: 4 }}>Ideal for {p.bestFor}</div>}
              </button>
            ))}
          </div>
        )}
        <button onClick={onStartChat} style={{ width: "100%", padding: "13px", borderRadius: 100, border: "none", background: `linear-gradient(135deg,${GOLD},#9A7010)`, color: "#1A1000", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: font }}>
          💬 Start Chat Instead
        </button>

      </div>
    </div>
  );
}
