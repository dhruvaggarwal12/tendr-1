import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const font = "'Outfit', sans-serif";

// Shown once, centered on the home screen, right after a brand-new account
// signs up having picked "Event Coordinator" — orients them to what the role
// is before sending them into the actual application form.
const FEATURES = [
  { emoji: "🎯", text: "Manage client events end-to-end — leads, chats and bookings in one dashboard" },
  { emoji: "💰", text: "Earn a fixed coordinator fee on every event you take on" },
  { emoji: "📅", text: "Flexible schedule — accept only the events you want" },
  { emoji: "🤝", text: "Work directly with Tendr's vetted vendor network" },
];

export default function CoordinatorIntroPopup() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onTrigger = () => setVisible(true);
    window.addEventListener("tendr:show-coordinator-intro", onTrigger);
    return () => window.removeEventListener("tendr:show-coordinator-intro", onTrigger);
  }, []);

  const dismiss = () => setVisible(false);

  const apply = () => {
    dismiss();
    navigate("/account/professional?autoStart=1");
  };

  if (!visible) return null;

  return (
    <>
      <div onClick={dismiss} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 100009, backdropFilter: "blur(3px)" }} />

      <div style={{
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
        width: "min(90vw, 380px)", background: "#FFFCF5", borderRadius: 20,
        boxShadow: "0 16px 48px rgba(28,10,0,0.22)", border: "1.5px solid rgba(196,122,46,0.18)",
        zIndex: 100010, fontFamily: font, overflow: "auto", maxHeight: "85dvh",
        animation: "coordIntroIn 0.3s cubic-bezier(0.34,1.56,0.64,1)",
      }}>
        <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "22px 22px 18px", position: "relative" }}>
          <button onClick={dismiss} aria-label="Close" style={{ position: "absolute", top: 12, right: 12, width: 40, height: 40, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)", fontSize: 16, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font }}>×</button>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🎯</div>
          <h3 style={{ fontSize: 18, fontWeight: 900, color: "#fff", margin: "0 0 4px", letterSpacing: "-0.01em" }}>Welcome — become a Tendr Coordinator</h3>
          <p style={{ fontSize: 12, color: "rgba(255,252,245,0.6)", margin: 0 }}>Help clients plan unforgettable events, and earn with every booking.</p>
        </div>

        <div style={{ padding: "18px 22px 20px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
            {FEATURES.map(({ emoji, text }) => (
              <div key={text} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                <span style={{ fontSize: 16, lineHeight: "20px", flexShrink: 0 }}>{emoji}</span>
                <span style={{ fontSize: 13, color: "#4A2810", fontWeight: 500, lineHeight: 1.45 }}>{text}</span>
              </div>
            ))}
          </div>

          <button onClick={apply}
            style={{ width: "100%", padding: "11px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: font, boxShadow: "0 4px 14px rgba(196,122,46,0.35)", marginBottom: 6 }}>
            Apply as Event Coordinator →
          </button>
          <button onClick={dismiss}
            style={{ width: "100%", padding: "8px", borderRadius: 10, border: "none", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
            Maybe later
          </button>
        </div>
      </div>

      <style>{`
        @keyframes coordIntroIn {
          from { opacity: 0; transform: translate(-50%, -46%); }
          to   { opacity: 1; transform: translate(-50%, -50%); }
        }
      `}</style>
    </>
  );
}
