import { useEffect, useState } from "react";

const BASE_URL = import.meta.env.VITE_BASE_URL;

const TAB_LABELS = {
  "fun-activities": "Fun Activities",
  stationery: "Wedding Stationery",
  "gift-hampers": "Gift Hampers",
  occasions: "Occasions",
  "you-do-it": "Browse Vendors",
  "let-us-do-it": "Let Us Do It",
};

function tabLabel(tab) {
  if (tab.kind === "smartPlan") return "Build/Get a Package";
  if (tab.vendorName) return tab.vendorName;
  return TAB_LABELS[tab.bookingType] || tab.bookingType || "Booking";
}

function tabStatus(tab) {
  if (tab.kind === "smartPlan") return tab.status; // pending|active|completed|cancelled
  return tab.status; // draft|submitted|in_progress|completed|cancelled
}

const STATUS_STYLE = {
  draft:       { bg: "#fffbeb", color: "#b45309", label: "In Process" },
  submitted:   { bg: "#fffbeb", color: "#b45309", label: "Submitted" },
  pending:     { bg: "#fffbeb", color: "#b45309", label: "Pending" },
  active:      { bg: "#eff6ff", color: "#0369a1", label: "Active" },
  in_progress: { bg: "#eff6ff", color: "#0369a1", label: "In Progress" },
  completed:   { bg: "#f0fdf4", color: "#15803d", label: "Finalised" },
  cancelled:   { bg: "#fff5f5", color: "#c0392b", label: "Cancelled" },
};

function StatusPill({ status }) {
  const s = STATUS_STYLE[status] || { bg: "#f3f3f3", color: "#666", label: status || "—" };
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color: s.color, background: s.bg, borderRadius: 100, padding: "3px 10px", fontFamily: "'Outfit', sans-serif" }}>
      {s.label}
    </span>
  );
}

// One card per booking (Conversation), with a horizontal tab per linked
// EventPlan/SmartPlan — see the "Bookings redesign" plan this implements.
export default function BookingsBoard({ token, openCoordPicker }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState({}); // { [conversationId]: tabIndex }
  const [busy, setBusy] = useState({}); // { [key]: bool }
  const [slotPrices, setSlotPrices] = useState({}); // { "smartPlanId:category": string }

  const authFetch = (url, opts = {}) => fetch(url, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts.headers || {}) },
    credentials: "include",
  });

  const load = () => {
    setLoading(true);
    authFetch(`${BASE_URL}/admin/bookings`)
      .then(r => r.ok ? r.json() : { bookings: [] })
      .then(d => setBookings(d.bookings || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, []); // eslint-disable-line

  const setTabBusy = (key, val) => setBusy(prev => ({ ...prev, [key]: val }));

  const patchTab = async (tab, action, body) => {
    const key = `${tab._id}:${action}`;
    setTabBusy(key, true);
    try {
      const url = tab.kind === "smartPlan"
        ? `${BASE_URL}/admin/smart-plans/${tab._id}/status`
        : `${BASE_URL}/admin/event-plans/${tab._id}/${action}`;
      const opts = tab.kind === "smartPlan"
        ? { method: "PATCH", body: JSON.stringify({ status: body?.status || action }) }
        : { method: "PATCH", body: JSON.stringify(body || {}) };
      const r = await authFetch(url, opts);
      if (r.ok) load();
      else { const d = await r.json().catch(() => ({})); alert(d.error || "Action failed"); }
    } finally {
      setTabBusy(key, false);
    }
  };

  const patchSlot = async (smartPlanId, category, action, body) => {
    const key = `${smartPlanId}:${category}:${action}`;
    setTabBusy(key, true);
    try {
      const r = await authFetch(`${BASE_URL}/admin/smart-plans/${smartPlanId}/slots/${encodeURIComponent(category)}/${action}`, {
        method: "PATCH",
        body: JSON.stringify(body || {}),
      });
      if (r.ok) load();
      else { const d = await r.json().catch(() => ({})); alert(d.error || "Action failed"); }
    } finally {
      setTabBusy(key, false);
    }
  };

  const markBookingPaid = async (conversationId) => {
    const key = `${conversationId}:mark-payment`;
    setTabBusy(key, true);
    try {
      const r = await authFetch(`${BASE_URL}/admin/conversations/${conversationId}/mark-payment`, { method: "POST", body: JSON.stringify({}) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { alert(d.message || "Payment marked for finalised tabs."); load(); }
      else alert(d.error || "Failed to mark payment");
    } finally {
      setTabBusy(key, false);
    }
  };

  const copyReviewLink = (conversationId) => {
    const link = `${window.location.origin}/review?conversationId=${conversationId}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    alert(`Review link copied:\n${link}`);
  };

  if (loading && !bookings.length) {
    return <div style={{ padding: 32, textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontFamily: "'Outfit', sans-serif" }}>Loading bookings…</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button onClick={load} disabled={loading}
          style={{ padding: "6px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: loading ? "default" : "pointer", fontFamily: "'Outfit', sans-serif" }}>
          {loading ? "Refreshing…" : "↻ Refresh"}
        </button>
      </div>
      {!bookings.length && (
        <div style={{ padding: 32, textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontFamily: "'Outfit', sans-serif" }}>No bookings yet.</div>
      )}
      {bookings.map(({ conversation, tabs }) => {
        const convoId = conversation._id;
        const activeIdx = activeTab[convoId] ?? 0;
        const tab = tabs[Math.min(activeIdx, tabs.length - 1)];
        const anyFinalised = tabs.some(t => (t.kind === "eventPlan" ? t.priceFinalized : t.status === "completed") && tabStatus(t) !== "cancelled");

        return (
          <div key={convoId} style={{ background: "#fff", borderRadius: 16, border: "1px solid rgba(196,122,46,0.18)", overflow: "hidden", boxShadow: "0 2px 10px rgba(28,10,4,0.05)" }}>
            {/* Card header */}
            <div style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, background: "#FFFCF5", borderBottom: "1px solid rgba(196,122,46,0.12)" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#1C0A04", fontFamily: "'Outfit', sans-serif" }}>
                  {conversation.customerName || "Customer"}
                </div>
                <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2, fontFamily: "'Outfit', sans-serif" }}>
                  {conversation.eventDetails?.eventType || conversation.serviceType || ""}
                  {conversation.eventDate ? ` · ${new Date(conversation.eventDate).toLocaleDateString("en-IN")}` : ""}
                </div>
              </div>
              {conversation.coordinatorCopyId && (
                <span style={{ fontSize: 11, fontWeight: 700, color: "#0369a1", background: "#eff6ff", borderRadius: 100, padding: "3px 10px", fontFamily: "'Outfit', sans-serif" }}>
                  📋 Copied to coordinator
                </span>
              )}
            </div>

            {/* Horizontal tabs */}
            <div style={{ display: "flex", gap: 6, padding: "10px 18px 0", overflowX: "auto" }}>
              {tabs.map((t, i) => (
                <button
                  key={t._id}
                  onClick={() => setActiveTab(prev => ({ ...prev, [convoId]: i }))}
                  style={{
                    padding: "8px 14px", borderRadius: "10px 10px 0 0", border: "none",
                    borderBottom: i === activeIdx ? "3px solid #C47A2E" : "3px solid transparent",
                    background: i === activeIdx ? "#FDF6EA" : "transparent",
                    color: i === activeIdx ? "#1C0A04" : "rgba(107, 58, 31, 0.7)",
                    fontWeight: i === activeIdx ? 700 : 500, fontSize: 13, cursor: "pointer",
                    fontFamily: "'Outfit', sans-serif", whiteSpace: "nowrap", flexShrink: 0,
                  }}>
                  {tabLabel(t)}
                </button>
              ))}
            </div>

            {/* Active tab detail */}
            {tab && (
              <div style={{ padding: "14px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <StatusPill status={tabStatus(tab)} />
                  {tab.kind === "eventPlan" && (
                    <span style={{ fontSize: 13, color: "#1C0A04", fontFamily: "'Outfit', sans-serif" }}>
                      {tab.quotedPrice ? `₹${Number(tab.quotedPrice).toLocaleString("en-IN")}` : "No price set"}
                      {tab.priceFinalized ? " · Finalised" : ""}
                    </span>
                  )}
                </div>
                {tabStatus(tab) !== "cancelled" && (
                  <div style={{ display: "flex", gap: 8 }}>
                    {tab.kind === "eventPlan" && !tab.priceFinalized && tab.quotedPrice > 0 && (
                      <button disabled={busy[`${tab._id}:finalize-price`]} onClick={() => patchTab(tab, "finalize-price", { quotedPrice: tab.quotedPrice })}
                        style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: "#15803d", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                        {busy[`${tab._id}:finalize-price`] ? "…" : "Finalise"}
                      </button>
                    )}
                    {tab.kind === "smartPlan" && tab.status !== "completed" && (
                      <button disabled={busy[`${tab._id}:status`]} onClick={() => patchTab(tab, "status", { status: "completed" })}
                        style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: "#15803d", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                        {busy[`${tab._id}:status`] ? "…" : "Finalise"}
                      </button>
                    )}
                    <button disabled={busy[`${tab._id}:cancel`] || busy[`${tab._id}:status`]} onClick={() => patchTab(tab, tab.kind === "smartPlan" ? "status" : "cancel", { status: "cancelled" })}
                      style={{ padding: "6px 14px", borderRadius: 100, border: "1px solid #c0392b", background: "#fff", color: "#c0392b", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Per-category prices — Smart Plan stays one tab, but each category inside it
                gets its own price + finalize, same as every other booking category */}
            {tab?.kind === "smartPlan" && (tab.vendorSlots || []).length > 0 && (
              <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", gap: 8, flexWrap: "wrap" }}>
                {tab.vendorSlots.map(slot => {
                  const key = `${tab._id}:${slot.category}`;
                  const current = slotPrices[key] !== undefined ? slotPrices[key] : (slot.quotedPrice || "");
                  const savePrice = () => patchSlot(tab._id, slot.category, "set-price", { quotedPrice: Number(String(current).replace(/[^0-9.]/g, "")) });
                  const finalizePrice = () => patchSlot(tab._id, slot.category, "finalize-price", { quotedPrice: Number(String(current).replace(/[^0-9.]/g, "")) });
                  const busyKey = (action) => busy[`${tab._id}:${slot.category}:${action}`];
                  return (
                    <div key={slot.category} style={{ display: "flex", alignItems: "center", gap: 5, background: "#fff", borderRadius: 8, border: "1.5px solid rgba(196,122,46,0.18)", padding: "4px 10px" }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: "#7a5c1e", whiteSpace: "nowrap" }}>{slot.category}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)" }}>₹</span>
                      <input type="number" placeholder="0" value={current} min="0"
                        onChange={e => setSlotPrices(p => ({ ...p, [key]: e.target.value }))}
                        onBlur={savePrice} onKeyDown={e => e.key === "Enter" && savePrice()}
                        title={slot.priceFinalized ? "Already finalized — changing this will require re-finalizing" : undefined}
                        style={{ width: 70, padding: "3px 5px", border: "none", outline: "none", fontSize: 12, fontWeight: 700, fontFamily: "'Outfit', sans-serif", color: "#2C1A0E", background: "transparent" }}
                      />
                      {(busyKey("set-price") || busyKey("finalize-price")) && <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>…</span>}
                      {!busyKey("set-price") && !busyKey("finalize-price") && slot.priceFinalized ? (
                        <span style={{ fontSize: 10, fontWeight: 700, color: "#15803d" }}>✓ Finalized</span>
                      ) : !busyKey("set-price") && !busyKey("finalize-price") && current > 0 ? (
                        <button onClick={finalizePrice} style={{ fontSize: 10, fontWeight: 700, color: "#fff", background: "#15803d", border: "none", borderRadius: 100, padding: "2px 8px", cursor: "pointer" }}>Finalize</button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pinned messages */}
            {conversation.pinnedMessages?.length > 0 && (
              <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", background: "#FFFCF5" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", marginBottom: 6, fontFamily: "'Outfit', sans-serif" }}>📌 Pinned from chat</div>
                {conversation.pinnedMessages.map((m, i) => (
                  <div key={i} style={{ fontSize: 12.5, color: "#1C0A04", marginBottom: 4, fontFamily: "'Outfit', sans-serif" }}>{m.content}</div>
                ))}
              </div>
            )}

            {/* Booking-level actions */}
            <div style={{ padding: "12px 18px", borderTop: "1px solid rgba(196,122,46,0.12)", display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => openCoordPicker("booking", { conversationId: convoId, customerName: conversation.customerName, eventType: conversation.eventDetails?.eventType })}
                style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                🎯 Assign Coordinator
              </button>
              <button onClick={() => openCoordPicker("copy", { conversationId: convoId, customerName: conversation.customerName, onDone: load })}
                style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                📋 Copy Chat to Coordinator
              </button>
              <button onClick={() => copyReviewLink(convoId)}
                style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                ⭐ Review Link
              </button>
              <button disabled={!anyFinalised || busy[`${convoId}:mark-payment`]} onClick={() => markBookingPaid(convoId)}
                style={{ padding: "7px 14px", borderRadius: 100, border: "none", background: anyFinalised ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#e5e5e5", color: anyFinalised ? "#fff" : "#999", fontSize: 12, fontWeight: 700, cursor: anyFinalised ? "pointer" : "not-allowed", fontFamily: "'Outfit', sans-serif" }}>
                {busy[`${convoId}:mark-payment`] ? "Marking…" : "💰 Mark Payment as Done"}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
