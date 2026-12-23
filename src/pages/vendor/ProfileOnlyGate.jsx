import React, { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import VendorProfileEditor from "../../components/vendor/VendorProfileEditor";
import useVendorPlanUpgrade from "../../hooks/useVendorPlanUpgrade";
import { canStartTrial } from "../../utils/vendorAccess";
import { logout } from "../../redux/authSlice";
import { Check, X } from "lucide-react";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const GOLD_LT = "#CCAB4A";
const INK = "#2C1A0E";
const CREAM = "#FFFCF5";
const authHeaders = (token) => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` });

const SECTIONS = [
  ["about", "About"],
  ["portfolio", "Portfolio"],
  ["packages", "Packages"],
  ["bank", "Bank & Payments"],
];

// Shown instead of the real dashboard for any vendor who doesn't currently
// have full access (free plan, no active trial, no active paid window) —
// they can still fully edit their live profile here, and unlock the real
// dashboard either via the one-time 14-day trial or ₹399 for 30 days
// (renewable any time it runs out, not a permanent purchase).
//
// comingSoonNotice: for the categories whose dashboard isn't built at all yet
// (see DashboardGate.jsx's DISABLED_SERVICE_TYPES) — replaces the unlock
// banner with a plain informational note instead, since there's nothing to
// unlock for them regardless of trial/payment.
export default function ProfileOnlyGate({ comingSoonNotice }) {
  const { user, token } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [section, setSection] = useState("about");
  const [toast, setToast] = useState(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const { handleUpgradePlan, upgrading, upgradeError } = useVendorPlanUpgrade();

  const showToast = (msg, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const startTrial = async () => {
    if (starting) return;
    setStarting(true);
    setStartError("");
    try {
      const r = await fetch(`${BASE_URL}/vendors/me/start-trial`, { method: "POST", headers: authHeaders(token) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not start trial");
      const updatedUser = { ...user, trialStartedAt: d.trialStartedAt, trialEndsAt: d.trialEndsAt, trialUsed: true };
      localStorage.setItem("tendr_user", JSON.stringify(updatedUser));
      dispatch({ type: "auth/login/fulfilled", payload: { consumer: updatedUser, token } });
    } catch (e) {
      setStartError(e.message || "Something went wrong. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div style={{ minHeight: "100dvh", background: CREAM, fontFamily: font }}>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "28px 20px 60px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: INK }}>My Profile</div>
          <button onClick={() => dispatch(logout()).then(() => navigate("/"))}
            style={{ background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
            Log out
          </button>
        </div>

        {comingSoonNotice ? (
          <div style={{ background: "#fff", borderRadius: 18, padding: "16px 20px", border: "1.5px solid rgba(196,122,46,0.2)", marginBottom: 24 }}>
            <div style={{ fontSize: 13.5, color: "#6B3A1F", lineHeight: 1.6 }}>{comingSoonNotice}</div>
          </div>
        ) : (
          <div style={{ background: "#fff", borderRadius: 18, padding: "20px 22px", border: "1.5px solid rgba(196,122,46,0.2)", marginBottom: 24 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: INK, marginBottom: 6 }}>Unlock your full dashboard</div>
            <div style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.6, marginBottom: 16 }}>
              See enquiries, chat with customers, and manage bookings — all from one place. You can keep editing your profile below either way.
            </div>
            {(startError || upgradeError) && (
              <div style={{ fontSize: 11.5, color: "#DC2626", background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.15)", borderRadius: 8, padding: "8px 10px", marginBottom: 12 }}>
                {startError || upgradeError}
              </div>
            )}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {canStartTrial(user) && (
                <button onClick={startTrial} disabled={starting}
                  style={{ flex: "1 1 200px", padding: 12, borderRadius: 11, border: `1.5px solid ${GOLD}`, background: "#fff", color: GOLD, fontFamily: font, fontSize: 13.5, fontWeight: 800, cursor: starting ? "wait" : "pointer", opacity: starting ? 0.75 : 1 }}>
                  {starting ? "Starting…" : "Start 14-day free trial"}
                </button>
              )}
              <button onClick={handleUpgradePlan} disabled={upgrading}
                style={{ flex: "1 1 200px", padding: 12, borderRadius: 11, border: "none", background: `linear-gradient(135deg,${GOLD},${GOLD_LT})`, color: "#fff", fontFamily: font, fontSize: 13.5, fontWeight: 800, cursor: upgrading ? "wait" : "pointer", boxShadow: "0 3px 14px rgba(196,122,46,0.3)", opacity: upgrading ? 0.75 : 1 }}>
                {upgrading ? "Opening checkout…" : "Unlock for 30 days — ₹399"}
              </button>
            </div>
            <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", marginTop: 10 }}>
              ₹399 unlocks the dashboard for 30 days. It doesn't auto-renew — come back and pay again anytime to keep it unlocked, your data stays exactly as you left it.
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 2, marginBottom: 16, borderBottom: "2px solid rgba(196,122,46,0.1)" }}>
          {SECTIONS.map(([key, label]) => (
            <button key={key} onClick={() => setSection(key)}
              style={{ padding: "8px 16px", border: "none", background: "transparent", fontFamily: font, fontSize: 13, fontWeight: section === key ? 700 : 500, color: section === key ? GOLD : "rgba(107, 58, 31, 0.7)", cursor: "pointer", borderBottom: section === key ? `2.5px solid ${GOLD}` : "2.5px solid transparent", marginBottom: -2, transition: "all 0.15s" }}>
              {label}
            </button>
          ))}
        </div>

        <VendorProfileEditor section={section} showToast={showToast} />
      </div>

      {toast && (
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 9999, padding: "12px 20px", borderRadius: 12, background: toast.ok ? "#166534" : "#991B1B", color: "#fff", fontSize: 14, fontWeight: 600, boxShadow: "0 4px 20px rgba(0,0,0,0.2)" }}>
          {toast.ok ? <Check size={14} style={{ verticalAlign: "-2px" }} /> : <X size={14} style={{ verticalAlign: "-2px" }} />} {toast.msg}
        </div>
      )}
    </div>
  );
}
