import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const font = "'Outfit', sans-serif";

// Tool-specific feature highlights
const TOOL_FEATURES = {
  timeline: [
    { icon: "📅", text: "Day-by-day countdown to your event" },
    { icon: "🎯", text: "Tailored plans for each event type" },
    { icon: "🔍", text: "Find vendors from any task directly" },
    { icon: "💾", text: "Progress auto-saved locally" },
  ],
  budget: [
    { icon: "💰", text: "Smart budget split by category" },
    { icon: "📊", text: "Track actual spend vs allocated" },
    { icon: "🔍", text: "See vendors within your budget" },
    { icon: "📄", text: "Export summary for approval" },
  ],
  decorfinder: [
    { icon: "🎨", text: "8 quick questions, instant results" },
    { icon: "✨", text: "Matches based on your style, space & occasion" },
    { icon: "🎀", text: "Specific decoration elements suggested" },
    { icon: "📸", text: "Coverage priorities matched to your vision" },
  ],
  "timeline-picker": [
    { icon: "📅", text: "Day-by-day countdown to your event" },
    { icon: "🎯", text: "Tailored plans for 7-day to 6-month events" },
    { icon: "🔍", text: "Find vendors from any task directly" },
    { icon: "💾", text: "Progress auto-saved locally" },
  ],
  "checklist-picker": [
    { icon: "✅", text: "Personalised to your event type & services" },
    { icon: "📋", text: "Tasks grouped by phase and priority" },
    { icon: "🔔", text: "Countdown keeps you on track" },
    { icon: "💾", text: "Save & resume anytime" },
  ],
};

export default function ToolIntroWrapper({ toolId, icon, title, tagline, description, steps = [], children }) {
  const navigate = useNavigate();
  const storageKey = `tendr_intro_seen_${toolId}`;
  const [seen, setSeen] = useState(() => !!localStorage.getItem(storageKey));
  const [dontShowAgain, setDontShowAgain] = useState(false);

  if (seen) return children;

  const handleStart = () => {
    if (dontShowAgain) localStorage.setItem(storageKey, "1");
    setSeen(true);
  };

  const features = TOOL_FEATURES[toolId] || [];

  return (
    <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: font }}>
      {/* Top bar */}
      <div style={{ position: "sticky", top: 0, zIndex: 10, background: "rgba(255,252,245,0.97)", backdropFilter: "blur(16px)", borderBottom: "1px solid rgba(196,122,46,0.1)", height: 52, display: "flex", alignItems: "center", padding: "0 24px", justifyContent: "space-between" }}>
        <button onClick={() => navigate(-1)} style={{ fontSize: 13, fontWeight: 600, color: "#6B3A1F", background: "rgba(139,69,19,0.06)", border: "1px solid rgba(139,69,19,0.15)", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontFamily: font }}>
          ← Back
        </button>
        <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", letterSpacing: "0.12em", textTransform: "uppercase" }}>Planning Tool</span>
        <div style={{ width: 80 }} />
      </div>

      <style>{`@media(max-width:768px){.ti-outer{padding-bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}}`}</style>
      <div className="ti-outer" style={{ maxWidth: 900, margin: "0 auto", padding: "44px 24px 80px" }}>

        <style>{`
          @keyframes ti-in { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
          .ti-in-0 { animation: ti-in 0.5s 0.05s cubic-bezier(.22,1,.36,1) both; }
          .ti-in-1 { animation: ti-in 0.5s 0.14s cubic-bezier(.22,1,.36,1) both; }
          @media (prefers-reduced-motion: reduce) { .ti-in-0,.ti-in-1 { animation: none !important; opacity: 1 !important; } }
          @media (max-width: 600px) {
            .tool-intro-hero { flex-direction: column !important; gap: 20px !important; }
            .tool-intro-icon { width: 64px !important; height: 64px !important; font-size: 32px !important; border-radius: 18px !important; }
            .tool-intro-grid { grid-template-columns: 1fr !important; }
          }
        `}</style>
        {/* Hero */}
        <div className="tool-intro-hero" style={{ display: "flex", gap: 36, alignItems: "flex-start", marginBottom: 48, flexWrap: "wrap" }}>
          <div className="tool-intro-icon ti-in-0" style={{ width: 100, height: 100, borderRadius: 28, background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48, boxShadow: "0 8px 28px rgba(196,122,46,0.35)", flexShrink: 0 }}>
            {icon}
          </div>
          <div className="ti-in-1" style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 300, color: "#2C1A0E", margin: "0 0 8px", lineHeight: 1.1 }}>{title}</h1>
            <p style={{ fontSize: 16, fontWeight: 700, color: "#C47A2E", margin: "0 0 10px" }}>{tagline}</p>
            <p style={{ fontSize: 14.5, color: "#6B3A1F", lineHeight: 1.7, margin: "0 0 20px", maxWidth: 500 }}>{description}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button onClick={handleStart}
                style={{ padding: "14px 36px", borderRadius: 14, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 15, fontWeight: 800, fontFamily: font, cursor: "pointer", boxShadow: "0 6px 22px rgba(196,122,46,0.4)", transition: "all 0.2s" }}
                onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 10px 28px rgba(196,122,46,0.5)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 6px 22px rgba(196,122,46,0.4)"; }}>
                Get Started →
              </button>
            </div>
          </div>
        </div>

        <div style={{ height: 2, background: "linear-gradient(90deg,#C47A2E,#CCAB4A,transparent)", borderRadius: 100, marginBottom: 40 }} />

        <div className="tool-intro-grid" style={{ display: "grid", gridTemplateColumns: features.length > 0 ? "1fr 1fr" : "1fr", gap: 32, alignItems: "start" }}>

          {/* How it works */}
          {steps.length > 0 && (
            <div>
              <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "rgba(107, 58, 31, 0.7)", margin: "0 0 18px" }}>How it works</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {steps.map((step, i) => (
                  <div key={i} style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "16px 18px", background: "#FFFCF5", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.1)" }}>
                    <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: "#fff", fontWeight: 900, flexShrink: 0 }}>
                      {i + 1}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", marginBottom: 2 }}>{step.title}</div>
                      {step.desc && <div style={{ fontSize: 12.5, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5 }}>{step.desc}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* What's included */}
          {features.length > 0 && (
            <div>
              <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "rgba(107, 58, 31, 0.7)", margin: "0 0 18px" }}>What's included</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {features.map((f, i) => (
                  <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "13px 16px", background: "#FFFCF5", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.1)" }}>
                    <span style={{ fontSize: 20, flexShrink: 0 }}>{f.icon}</span>
                    <span style={{ fontSize: 13.5, color: "#2C1A0E", fontWeight: 600 }}>{f.text}</span>
                  </div>
                ))}
              </div>

              {/* Don't show again */}
              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", userSelect: "none", marginTop: 20 }}>
                <div onClick={() => setDontShowAgain(!dontShowAgain)}
                  style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${dontShowAgain ? "#C47A2E" : "rgba(139,69,19,0.3)"}`, background: dontShowAgain ? "#C47A2E" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "all 0.18s", flexShrink: 0 }}>
                  {dontShowAgain && <span style={{ color: "#fff", fontSize: 12, lineHeight: 1 }}>✓</span>}
                </div>
                <span style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", fontWeight: 500 }}>Don't show this intro again</span>
              </label>
            </div>
          )}
        </div>

        {/* CTA at bottom for mobile */}
        <div style={{ marginTop: 36, display: "flex", justifyContent: "center" }}>
          <button onClick={handleStart}
            style={{ padding: "13px 36px", borderRadius: 14, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 15, fontWeight: 800, fontFamily: font, cursor: "pointer", boxShadow: "0 4px 16px rgba(196,122,46,0.35)" }}>
            Start Now →
          </button>
        </div>

      </div>
    </div>
  );
}
