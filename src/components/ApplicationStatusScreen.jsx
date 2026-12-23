import React from "react";

const font = "'Outfit', sans-serif";
const gold = "#C47A2E";
const ink = "#2C1A0E";
const cream = "#FFFCF5";
const muted = "rgba(107, 58, 31, 0.7)";

const STATUS_INFO = {
  pending: {
    icon: "⏳",
    title: "Your application is under review",
    message: "Our team typically reviews applications within 24–48 hours. We'll notify you as soon as there's an update.",
  },
  form_sent: {
    icon: "📋",
    title: "One more step",
    message: "Our team has sent you a form on WhatsApp — please fill it out so we can finish reviewing your application.",
  },
  rejected: {
    icon: "✕",
    title: "Application not approved",
    message: "We couldn't approve this application. Contact us at contact@tendr.co.in or +91-9211668427 for more information.",
  },
  linked: {
    icon: "🔗",
    title: "Log in with your personal account instead",
    message: "This application was submitted from your personal Tendr account. Log in there and check your Profile to see its status.",
  },
};

// Shown instead of a plain error line when a vendor/coordinator login fails
// specifically because their application isn't approved yet — reached from
// VendorLogin.jsx and coordinator/Login.jsx whenever the backend's error
// response includes a `status` field.
export default function ApplicationStatusScreen({ type, status, onBack, onHome }) {
  const info = STATUS_INFO[status] || STATUS_INFO.pending;
  const noun = type === "coordinator" ? "coordinator" : "vendor";

  return (
    <div style={{ minHeight: "100dvh", background: "#F8F4EF", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: font }}>
      <div style={{ background: cream, borderRadius: 20, padding: "40px 32px", maxWidth: 420, width: "100%", boxShadow: "0 8px 40px rgba(44,26,14,0.10)", border: "1px solid rgba(196,122,46,0.14)", textAlign: "center" }}>
        <div style={{ fontSize: 40, marginBottom: 14 }}>{info.icon}</div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: ink, margin: "0 0 10px" }}>{info.title}</h1>
        <p style={{ fontSize: 13.5, color: muted, lineHeight: 1.6, margin: "0 0 26px" }}>{info.message}</p>

        <button onClick={onBack}
          style={{ width: "100%", padding: 13, borderRadius: 12, border: "none", background: `linear-gradient(135deg,${gold},#CCAB4A)`, color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: font, marginBottom: 10 }}>
          ← Back to {noun} login
        </button>
        <button onClick={onHome}
          style={{ width: "100%", padding: "8px", borderRadius: 10, border: "none", background: "transparent", color: muted, fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: font, textDecoration: "underline" }}>
          Back to Home
        </button>
      </div>
    </div>
  );
}
