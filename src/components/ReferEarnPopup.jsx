import React, { useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { DISCOUNT_PERCENT } from "../utils/referral";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";
const GOLD = "#D9A05F";
const WARM_WHITE = "#FFF7F0";
const MUTED = "rgba(255,247,240,0.55)";

// Standalone Refer & Earn popup — triggered from the gift icon in the navbar.
// Kept to an intro + a single "go to dashboard" CTA; the actual code, copy/
// share buttons and balance all live on the dashboard's own Refer & Earn
// card (id="refer-earn") already, so this popup's job is to explain the
// program and check sign-in before sending you there, not duplicate that UI.
export default function ReferEarnPopup({ onClose }) {
  const navigate = useNavigate();
  const { token, user } = useSelector((s) => s.auth);
  const [wallet, setWallet] = useState(null);

  useEffect(() => {
    if (!token || !user?._id) return;
    fetch(`${BASE_URL}/referrals/wallet`, { headers: { Authorization: `Bearer ${token}` }, credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setWallet(d); })
      .catch(() => {});
  }, [token, user?._id]);

  if (!token || !user?._id) {
    return (
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(10,4,2,0.72)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
        <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 360, background: "linear-gradient(165deg,#3B1F26 0%,#2A1A18 55%,#20130F 100%)", border: "1.5px solid rgba(217,160,95,0.32)", borderRadius: 24, padding: "28px 24px", textAlign: "center", fontFamily: font }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><Gift size={32} color="#D9A05F" /></div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: WARM_WHITE, margin: "0 0 8px" }}>Refer &amp; Earn</h3>
          <p style={{ fontSize: 13, color: MUTED, lineHeight: 1.6, margin: "0 0 18px" }}>Sign in to get your referral code and start earning.</p>
          <button onClick={() => navigate("/login", { state: { returnTo: "/dashboard#refer-earn" } })}
            style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${GOLD},#C47A2E)`, color: "#20130F", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: font }}>
            Sign In →
          </button>
          <button onClick={onClose} style={{ width: "100%", marginTop: 10, padding: "10px", borderRadius: 12, border: "none", background: "transparent", color: MUTED, fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
            Close
          </button>
        </div>
      </div>
    );
  }

  const tier = wallet?.tier || "none";

  const goToDashboard = () => {
    onClose?.();
    navigate("/dashboard");
    setTimeout(() => document.getElementById("refer-earn")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
  };

  return (
    <div onClick={onClose} data-tour="earn-popup" style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(10,4,2,0.72)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
      <div onClick={e => e.stopPropagation()} style={{
        position: "relative", width: "100%", maxWidth: 380, maxHeight: "92dvh", overflowY: "auto",
        background: "linear-gradient(165deg,#3B1F26 0%,#2A1A18 55%,#20130F 100%)",
        border: "1.5px solid rgba(217,160,95,0.32)",
        borderRadius: 28, padding: "30px 26px 26px", boxShadow: "0 30px 80px rgba(0,0,0,0.55)", textAlign: "center", fontFamily: font,
      }}>
        <button className="tap-target" onClick={onClose} aria-label="Close" style={{ position: "absolute", top: 16, right: 16, width: 30, height: 30, borderRadius: "50%", border: "1px solid rgba(217,160,95,0.3)", background: "rgba(217,160,95,0.08)", color: GOLD, fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          ×
        </button>

        <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Gift size={42} color="#D9A05F" /></div>
        <h2 style={{ fontSize: 21, fontWeight: 800, color: WARM_WHITE, margin: "0 0 8px" }}>Refer &amp; Earn</h2>
        <p style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.65, margin: "0 0 10px" }}>
          Friends get {DISCOUNT_PERCENT}% off their first Tendr booking when they use your code.
        </p>
        <p style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.65, margin: "0 0 24px" }}>
          You earn up to ₹{wallet?.nextReferralReward ?? 200} every time one of them books.
        </p>

        {wallet?.balance > 0 && (
          <p style={{ fontSize: 13, color: WARM_WHITE, margin: "0 0 20px" }}>
            You've earned <strong style={{ color: GOLD }}>₹{wallet.balance.toLocaleString("en-IN")}</strong> so far ·{" "}
            <span style={{ color: MUTED, textTransform: "capitalize" }}>{tier} tier</span>
          </p>
        )}

        <button onClick={goToDashboard}
          style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${GOLD},#C47A2E)`, color: "#20130F", fontSize: 14.5, fontWeight: 800, cursor: "pointer", fontFamily: font }}>
          Open My Dashboard →
        </button>
      </div>
    </div>
  );
}
