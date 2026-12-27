import { useEffect, useState } from "react";
import { generateEventDetailsPDF, generateInvoicePDF, generateInvitationPDF, generateTimelinePDF } from "../../utils/pdfGenerator";
import { DOC_MARKER, DocComposer } from "../../utils/chatDocs";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const MUTED = "rgba(107, 58, 31, 0.7)";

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
    <span style={{ fontSize: 11, fontWeight: 700, color: s.color, background: s.bg, borderRadius: 100, padding: "3px 10px", fontFamily: F }}>
      {s.label}
    </span>
  );
}

function ActionBtn({ onClick, children, href, disabled }) {
  const style = { padding: "6px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: GOLD, fontSize: 12, fontWeight: 700, cursor: disabled ? "default" : "pointer", fontFamily: F, opacity: disabled ? 0.5 : 1, textDecoration: "none", display: "inline-flex" };
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" style={style}>{children}</a>;
  return <button onClick={onClick} disabled={disabled} style={style}>{children}</button>;
}

// One card per booking (real chat Conversation, or — when there's no chat at
// all — a synthetic single-tab group), with a horizontal tab per linked
// EventPlan/SmartPlan item. GigPro (artist/vendor) bookings live in their own
// "Vendors & Artists" tab (VendorsArtistsBoard.jsx) — this board only ever
// sees eventPlan/smartPlan groups. Pricing lives in the Chat tab's "📦
// Services" panel only, not here — avoids a second, easy-to-miss place to
// set the same price.
const SUB_TABS = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "cancelled", label: "Cancelled" },
];

export default function BookingsBoard({
  token, openCoordPicker, onSendMessage,
  pinnedByPlan, pinnedOpenByVendor, setPinnedOpenByVendor,
  notifiedAt, markNotified, fmtNotifiedAge,
  pdfGenerating, setPdfGenerating,
}) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState({}); // { [groupKey]: tabIndex }
  const [busy, setBusy] = useState({}); // { [key]: bool }
  const [subTab, setSubTab] = useState("all");
  const [docComposer, setDocComposer] = useState(null);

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

  // This board only ever shows event-planning bookings — GigPro (artist/
  // vendor) groups are 100% gig-kind or 100% eventPlan/smartPlan-kind, never
  // mixed, so filtering by the first tab's kind is safe.
  const boardBookings = bookings.filter(b => b.tabs.every(t => t.kind === "eventPlan" || t.kind === "smartPlan"));
  const visibleBookings = subTab === "all" ? boardBookings : boardBookings.filter(b => b.bookingResponse === subTab);

  const setTabBusy = (key, val) => setBusy(prev => ({ ...prev, [key]: val }));

  // Admin's own explicit Confirm/Cancel call on a card — a tracking field for
  // which sub-tab it shows in, separate from the per-tab Finalise/Cancel
  // action above (which only finalizes/cancels one category's price).
  const decideBooking = async (groupKey, decision) => {
    const key = `${groupKey}:booking-decision`;
    setTabBusy(key, true);
    try {
      const r = await authFetch(`${BASE_URL}/admin/bookings/${encodeURIComponent(groupKey)}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      if (r.ok) load();
      else { const d = await r.json().catch(() => ({})); alert(d.error || "Action failed"); }
    } finally {
      setTabBusy(key, false);
    }
  };

  // Send Quote/Invoice into this booking's chat — same composer the artist
  // bookings use (VendorsArtistsBoard.jsx), persisted in BookingDoc instead
  // of Vendor.quotes/invoices (a normal booking has no single vendor to
  // embed under). Matched primarily by gigId (the tab's own _id), which
  // every EventPlan/SmartPlan tab has even with no real chat.
  const openBookingComposer = (tab, convoId, kind) => {
    setDocComposer({
      vendorName: "Team Tendr",
      serviceType: tab.eventType || tab.eventDetails?.eventType || "",
      customerName: tab.customerId?.name || tab.customerName || "",
      customerPhone: tab.customerId?.phoneNumber || tab.customerPhone || "",
      eventType: tab.eventType || tab.eventDetails?.eventType || "",
      gigType: tab.kind,
      gigId: tab._id,
      conversationId: convoId || "",
      kind,
    });
  };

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

  // Card-level "Mark Payment as Done" — real conversation: let the backend
  // loop over every finalised EventPlan tab under it. Synthetic (no
  // conversation) group: there's exactly one EventPlan tab, mark it directly.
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

  const markPlanPaid = async (planId) => {
    const key = `${planId}:mark-payment`;
    setTabBusy(key, true);
    try {
      const r = await authFetch(`${BASE_URL}/admin/event-plans/${planId}/mark-payment`, { method: "PATCH", body: JSON.stringify({}) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { alert("Payment marked."); load(); return; }
      // Blocked by the vendor-acceptance gate (Build a Package/Get a Package/
      // Browse Vendors) — surface exactly which vendor(s) haven't confirmed.
      if (d.pendingVendors?.length) {
        const list = d.pendingVendors.map(v => `${v.serviceType}: ${v.status}`).join(", ");
        alert(`Can't mark payment yet — vendor hasn't confirmed availability.\n\n${list}`);
      } else {
        alert(d.error || "Failed to mark payment.");
      }
    } catch {
      alert("Network error — payment not marked. Please check your connection.");
    } finally {
      setTabBusy(key, false);
    }
  };

  const copyReviewLink = (conversationId) => {
    const link = `${window.location.origin}/review?conversationId=${conversationId}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    alert(`Review link copied:\n${link}`);
  };

  // No real chat to link to (a lone EventPlan that never became a
  // conversation) — send the same personalised review WhatsApp message the
  // old per-plan table sent, keyed by planId instead of conversationId.
  const sendPlanReviewLink = (planTab, conversation) => {
    const phone = (planTab.customerId?.phoneNumber || conversation.customerPhone || "").replace(/[^0-9]/g, "");
    if (!phone) { alert("No phone number on file for this customer."); return; }
    const cName = planTab.customerId?.name || conversation.customerName || "there";
    const eType = planTab.eventType || planTab.eventName || "event";
    const eDate = planTab.date ? ` on ${planTab.date}` : "";
    const reviewUrl = `${window.location.origin}/review?planId=${planTab._id}`;
    const vendorStr = Object.values(planTab.finalisedVendors || {}).filter(v => v && typeof v === "object" && v.name).map(v => v.name).join(", ");
    const msg = [
      `Hi ${cName}! 🌟`,
      ``,
      `Thank you for celebrating your ${eType}${eDate} with Tendr!`,
      ``,
      vendorStr ? `Your vendors were: ${vendorStr}` : null,
      ``,
      `It takes just 2 minutes to share your experience. Your review helps vendors improve and helps others plan their events:`,
      ``,
      reviewUrl,
      ``,
      `— Team Tendr 💛`,
    ].filter(l => l !== null).join("\n");
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // Same as sendPlanReviewLink, but for a standalone "Build/Get a Package"
  // (SmartPlan) booking that never got an EventPlan or a real chat either —
  // SmartPlan carries customerName/customerPhone as plain fields directly.
  const sendSmartPlanReviewLink = (smartPlanTab, conversation) => {
    const phone = (smartPlanTab.customerPhone || conversation.customerPhone || "").replace(/[^0-9]/g, "");
    if (!phone) { alert("No phone number on file for this customer."); return; }
    const cName = smartPlanTab.customerName || conversation.customerName || "there";
    const eType = smartPlanTab.eventDetails?.eventType || "event";
    const eDate = smartPlanTab.eventDetails?.date ? ` on ${smartPlanTab.eventDetails.date}` : "";
    const reviewUrl = `${window.location.origin}/review?smartPlanId=${smartPlanTab._id}`;
    const vendorStr = (smartPlanTab.vendorSlots || []).filter(s => s.vendorName).map(s => s.vendorName).join(", ");
    const msg = [
      `Hi ${cName}! 🌟`,
      ``,
      `Thank you for celebrating your ${eType}${eDate} with Tendr!`,
      ``,
      vendorStr ? `Your vendors were: ${vendorStr}` : null,
      ``,
      `It takes just 2 minutes to share your experience. Your review helps vendors improve and helps others plan their events:`,
      ``,
      reviewUrl,
      ``,
      `— Team Tendr 💛`,
    ].filter(l => l !== null).join("\n");
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const toggleBaatKaro = (tab) => {
    const next = !tab.isBaatKaro;
    authFetch(`${BASE_URL}/admin/event-plans/${tab._id}/baat-karo`, { method: "PATCH", body: JSON.stringify({ isBaatKaro: next }) })
      .then(r => { if (r.ok) load(); })
      .catch(() => {});
  };

  const resolveChangeRequest = (tab) => {
    authFetch(`${BASE_URL}/admin/event-plans/${tab._id}/resolve-change-request`, { method: "PATCH" })
      .then(r => { if (r.ok) load(); })
      .catch(() => {});
  };

  const sendDocuments = async (tab) => {
    setPdfGenerating(true);
    try {
      const eventSummary = { eventType: tab.eventType, date: tab.date, location: tab.location, guests: tab.guests };
      const confirmedVendors = (tab.vendors || tab.confirmedVendors || []).map(v => ({ name: v.vendorName || v.name || "", serviceType: v.serviceType || "" })).filter(v => v.name);
      generateInvoicePDF({ eventSummary, confirmedVendors, amount: tab.totalAmount || tab.amount, orderId: tab.orderId, paymentId: tab.paymentId, userName: tab.customerId?.name });
      await new Promise(r => setTimeout(r, 400));
      if (!tab.isBaatKaro) {
        generateInvitationPDF({ eventSummary, confirmedVendors, userName: tab.customerId?.name });
        await new Promise(r => setTimeout(r, 400));
      }
      await generateEventDetailsPDF({ eventSummary, confirmedVendors, pinnedMessages: [], userName: tab.customerId?.name, orderId: tab.orderId });
      await new Promise(r => setTimeout(r, 400));
      await generateTimelinePDF({ slots: [], eventSummary, userName: tab.customerId?.name });
    } finally {
      setPdfGenerating(false);
    }
  };

  // Card-level "Assign Coordinator" — works the same whether this card has a
  // real conversation or not; the coordinator picker modal (in Dashboard.jsx)
  // reads mapKey to keep the referral/services/payout selection per-card.
  const assignCoordinator = (conversation, tabs) => {
    const convoId = conversation._id;
    const planTab = tabs.find(t => t.kind === "eventPlan");
    const mapKey = convoId || (planTab ? `plan:${planTab._id}` : `group:${tabs[0]?._id}`);
    const amount = planTab?.totalAmount || planTab?.quotedPrice || 0;
    openCoordPicker("booking", {
      conversationId: convoId || undefined,
      eventPlanId: planTab?._id,
      customerName: conversation.customerName || planTab?.customerId?.name,
      eventType: conversation.eventDetails?.eventType || planTab?.eventType,
      eventDate: conversation.eventDate || planTab?.date,
      location: planTab?.location,
      guests: planTab?.guests,
      budget: planTab?.totalAmount || planTab?.budget,
      phone: conversation.customerPhone || planTab?.customerId?.phoneNumber,
      mapKey,
      amount,
    });
  };

  if (loading && !boardBookings.length) {
    return <div style={{ padding: 32, textAlign: "center", color: MUTED, fontFamily: F }}>Loading bookings…</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", gap: 6 }}>
          {SUB_TABS.map(s => {
            const count = s.key === "all" ? boardBookings.length : boardBookings.filter(b => b.bookingResponse === s.key).length;
            return (
              <button key={s.key} onClick={() => setSubTab(s.key)}
                style={{ padding: "7px 16px", borderRadius: 100, border: `1.5px solid ${subTab === s.key ? GOLD : "rgba(196,122,46,0.25)"}`, background: subTab === s.key ? "rgba(196,122,46,0.12)" : "#fff", color: subTab === s.key ? GOLD : MUTED, fontSize: 13, fontWeight: subTab === s.key ? 700 : 500, cursor: "pointer", fontFamily: F }}>
                {s.label} <span style={{ fontSize: 11, opacity: 0.7 }}>({count})</span>
              </button>
            );
          })}
        </div>
        <button onClick={load} disabled={loading}
          style={{ padding: "6px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: loading ? "default" : "pointer", fontFamily: F }}>
          {loading ? "Refreshing…" : "↻ Refresh"}
        </button>
      </div>
      {!visibleBookings.length && (
        <div style={{ padding: 32, textAlign: "center", color: MUTED, fontFamily: F }}>Nothing here yet.</div>
      )}
      {visibleBookings.map((booking) => {
        const { conversation, tabs } = booking;
        const groupKey = booking.key || conversation._id || tabs[0]?._id;
        const convoId = conversation._id;
        const activeIdx = activeTab[groupKey] ?? 0;
        const tab = tabs[Math.min(activeIdx, tabs.length - 1)];
        const anyFinalised = tabs.some(t => t.kind === "eventPlan" && t.priceFinalized && t.status !== "cancelled");
        const planTab = tabs.find(t => t.kind === "eventPlan");
        const smartPlanTab = tabs.find(t => t.kind === "smartPlan");

        const sendReviewLink = () => {
          if (convoId) copyReviewLink(convoId);
          else if (planTab) sendPlanReviewLink(planTab, conversation);
          else if (smartPlanTab) sendSmartPlanReviewLink(smartPlanTab, conversation);
        };

        return (
          <div key={groupKey} style={{ background: "#fff", borderRadius: 16, border: "1px solid rgba(196,122,46,0.18)", overflow: "hidden", boxShadow: "0 2px 10px rgba(28,10,4,0.05)" }}>
            {/* Card header */}
            <div style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, background: "#FFFCF5", borderBottom: "1px solid rgba(196,122,46,0.12)" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#1C0A04", fontFamily: F }}>
                  {conversation.customerName || "Customer"}
                </div>
                <div style={{ fontSize: 12, color: MUTED, marginTop: 2, fontFamily: F }}>
                  {conversation.eventDetails?.eventType || conversation.serviceType || ""}
                  {conversation.eventDate ? ` · ${new Date(conversation.eventDate).toLocaleDateString("en-IN")}` : ""}
                </div>
              </div>
              {conversation.coordinatorCopyId && (
                <span style={{ fontSize: 11, fontWeight: 700, color: "#0369a1", background: "#eff6ff", borderRadius: 100, padding: "3px 10px", fontFamily: F }}>
                  📋 Copied to coordinator
                </span>
              )}
            </div>

            {/* Horizontal tabs */}
            <div style={{ display: "flex", gap: 6, padding: "10px 18px 0", overflowX: "auto" }}>
              {tabs.map((t, i) => (
                <button
                  key={t._id}
                  onClick={() => setActiveTab(prev => ({ ...prev, [groupKey]: i }))}
                  style={{
                    padding: "8px 14px", borderRadius: "10px 10px 0 0", border: "none",
                    borderBottom: i === activeIdx ? "3px solid #C47A2E" : "3px solid transparent",
                    background: i === activeIdx ? "#FDF6EA" : "transparent",
                    color: i === activeIdx ? "#1C0A04" : MUTED,
                    fontWeight: i === activeIdx ? 700 : 500, fontSize: 13, cursor: "pointer",
                    fontFamily: F, whiteSpace: "nowrap", flexShrink: 0,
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
                    <span style={{ fontSize: 13, color: "#1C0A04", fontFamily: F }}>
                      {tab.quotedPrice ? `₹${Number(tab.quotedPrice).toLocaleString("en-IN")}` : "No price set"}
                      {tab.priceFinalized ? " · Finalised" : ""}
                    </span>
                  )}
                </div>
                {tabStatus(tab) !== "cancelled" && (
                  <div style={{ display: "flex", gap: 8 }}>
                    {tab.kind === "eventPlan" && !tab.priceFinalized && tab.quotedPrice > 0 && (
                      <button disabled={busy[`${tab._id}:finalize-price`]} onClick={() => patchTab(tab, "finalize-price", { quotedPrice: tab.quotedPrice })}
                        style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: "#15803d", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                        {busy[`${tab._id}:finalize-price`] ? "…" : "Finalise"}
                      </button>
                    )}
                    {tab.kind === "smartPlan" && tab.status !== "completed" && (
                      <button disabled={busy[`${tab._id}:status`]} onClick={() => patchTab(tab, "status", { status: "completed" })}
                        style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: "#15803d", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                        {busy[`${tab._id}:status`] ? "…" : "Finalise"}
                      </button>
                    )}
                    <button disabled={busy[`${tab._id}:cancel`] || busy[`${tab._id}:status`]} onClick={() => patchTab(tab, tab.kind === "smartPlan" ? "status" : "cancel", { status: "cancelled" })}
                      style={{ padding: "6px 14px", borderRadius: 100, border: "1px solid #c0392b", background: "#fff", color: "#c0392b", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* EventPlan-specific: notify customer / documents / baat karo / change request / pinned-by-vendor */}
            {tab?.kind === "eventPlan" && (
              <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  {(tab.status === "submitted" || tab.status === "draft") && (() => {
                    const phone = (tab.customerId?.phoneNumber || "").replace(/[^0-9]/g, "");
                    if (!phone) return null;
                    const msg = `Hi ${tab.customerId?.name || "there"}! We have received your event planning request. Your payment is currently pending — our team will confirm and process your booking shortly. — Team Tendr`;
                    return <ActionBtn href={`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`}>📲 Notify Customer</ActionBtn>;
                  })()}
                  {tab.status === "in_progress" && (() => {
                    const sentTs = notifiedAt[tab._id];
                    const isOverdue = sentTs && (Date.now() - sentTs) > 24 * 60 * 60 * 1000;
                    return (
                      <>
                        <ActionBtn onClick={async () => {
                          try {
                            const r = await authFetch(`${BASE_URL}/admin/event-plans/${tab._id}/notify-customer`, { method: "POST" });
                            if (r.ok) markNotified(tab._id);
                            else alert("Failed to send notification");
                          } catch { alert("Failed to send notification"); }
                        }}>📲 {sentTs ? "Resend Notification" : "Notify Customer"}</ActionBtn>
                        {sentTs && (
                          <span style={{ fontSize: 10, fontWeight: 600, color: isOverdue ? "#c0392b" : "#15803d", background: isOverdue ? "#fff5f5" : "#f0fdf4", border: `1px solid ${isOverdue ? "#fca5a5" : "#bbf7d0"}`, borderRadius: 100, padding: "2px 8px", whiteSpace: "nowrap" }}>
                            {isOverdue ? `⚠️ Sent ${fmtNotifiedAge(sentTs)} — not opened?` : `✓ Sent ${fmtNotifiedAge(sentTs)}`}
                          </span>
                        )}
                        <ActionBtn disabled={pdfGenerating} onClick={() => sendDocuments(tab)}>📦 {pdfGenerating ? "Generating…" : "Documents"}</ActionBtn>
                      </>
                    );
                  })()}
                  <ActionBtn onClick={() => toggleBaatKaro(tab)}>💬 {tab.isBaatKaro ? "Baat Karo ✓" : "Baat Karo"}</ActionBtn>
                  {convoId && <ActionBtn onClick={() => openBookingComposer(tab, convoId, "quote")}>📄 {tab.quoteId ? "Resend Quote" : "Send Quote"}</ActionBtn>}
                  {convoId && <ActionBtn onClick={() => openBookingComposer(tab, convoId, "invoice")}>🧾 {tab.invoiceId ? "Resend Invoice" : "Send Invoice"}</ActionBtn>}
                  {tab.invoiceStatus && (
                    <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: tab.invoiceStatus === "Paid" ? "rgba(21,128,61,0.1)" : "rgba(196,122,46,0.1)", color: tab.invoiceStatus === "Paid" ? "#15803d" : GOLD }}>
                      Invoice: {tab.invoiceStatus}
                    </span>
                  )}
                  {tab.openToAlternateVendor && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 8, border: "1.5px solid #0369a1", background: "rgba(3,105,161,0.1)", color: "#0369a1", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", fontFamily: F }}>
                      🔄 Chat Directly ✓
                    </span>
                  )}
                </div>
                {tab.status === "in_progress" && tab.changeRequest?.hasRequest && tab.changeRequest?.status === "pending" && (
                  <div style={{ background: "#fff5f5", border: "1.5px solid #fca5a5", borderRadius: 9, padding: "8px 10px", fontSize: 12 }}>
                    <div style={{ fontWeight: 700, color: "#c0392b", marginBottom: 4 }}>⚠️ Change Request</div>
                    {tab.changeRequest.message && <div style={{ color: "#6B3A1F", marginBottom: 6, fontStyle: "italic" }}>"{tab.changeRequest.message}"</div>}
                    <button onClick={() => resolveChangeRequest(tab)}
                      style={{ padding: "4px 10px", borderRadius: 7, border: "none", background: "#15803d", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                      ✓ Mark Resolved
                    </button>
                  </div>
                )}
                {(tab.status === "submitted" || tab.status === "draft") && (() => {
                  const ps = pinnedByPlan?.[tab._id];
                  if (!ps || ps.loading || !ps.messages?.length) return null;
                  const byVendor = {};
                  ps.messages.forEach(m => { (byVendor[m.vendor] ||= []).push(m.text); });
                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, maxWidth: 320 }}>
                      {Object.entries(byVendor).map(([vendorName, texts]) => {
                        const key = `${tab._id}__${vendorName}`;
                        const isOpen = !!pinnedOpenByVendor[key];
                        return (
                          <div key={vendorName} style={{ borderRadius: 8, overflow: "hidden", border: "1.5px solid rgba(196,122,46,0.2)" }}>
                            <button onClick={() => setPinnedOpenByVendor(prev => ({ ...prev, [key]: !isOpen }))}
                              style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, padding: "5px 9px", background: isOpen ? "rgba(196,122,46,0.12)" : "#fffcf5", border: "none", cursor: "pointer", fontFamily: F }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: GOLD, textAlign: "left" }}>📌 {vendorName} ({texts.length})</span>
                              <span style={{ fontSize: 10, color: GOLD }}>{isOpen ? "▲" : "▼"}</span>
                            </button>
                            {isOpen && (
                              <div style={{ background: "#fffbeb", padding: "5px 9px 7px", display: "flex", flexDirection: "column", gap: 3 }}>
                                {texts.map((t, ti) => <div key={ti} style={{ fontSize: 11, color: "#6B3A1F", lineHeight: 1.4 }}>• {t}</div>)}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* SmartPlan-specific: send quote/invoice (no other action row exists for this kind) */}
            {tab?.kind === "smartPlan" && convoId && (
              <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <ActionBtn onClick={() => openBookingComposer(tab, convoId, "quote")}>📄 {tab.quoteId ? "Resend Quote" : "Send Quote"}</ActionBtn>
                <ActionBtn onClick={() => openBookingComposer(tab, convoId, "invoice")}>🧾 {tab.invoiceId ? "Resend Invoice" : "Send Invoice"}</ActionBtn>
                {tab.invoiceStatus && (
                  <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: tab.invoiceStatus === "Paid" ? "rgba(21,128,61,0.1)" : "rgba(196,122,46,0.1)", color: tab.invoiceStatus === "Paid" ? "#15803d" : GOLD }}>
                    Invoice: {tab.invoiceStatus}
                  </span>
                )}
              </div>
            )}

            {/* Pinned messages — straight from the chat itself, for real conversations */}
            {conversation.pinnedMessages?.length > 0 && (
              <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", background: "#FFFCF5" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: MUTED, marginBottom: 6, fontFamily: F }}>📌 Pinned from chat</div>
                {conversation.pinnedMessages.map((m, i) => (
                  <div key={i} style={{ fontSize: 12.5, color: "#1C0A04", marginBottom: 4, fontFamily: F }}>{m.content}</div>
                ))}
              </div>
            )}

            {/* Booking-level actions */}
            <div style={{ padding: "12px 18px", borderTop: "1px solid rgba(196,122,46,0.12)", display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => assignCoordinator(conversation, tabs)}
                style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                🎯 Assign Coordinator
              </button>
              {convoId && (
                <button onClick={() => openCoordPicker("copy", { conversationId: convoId, customerName: conversation.customerName, onDone: load })}
                  style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                  📋 Copy Chat to Coordinator
                </button>
              )}
              <button onClick={sendReviewLink}
                style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                ⭐ Review Link
              </button>
              <button disabled={!anyFinalised || busy[`${convoId}:mark-payment`] || busy[`${planTab?._id}:mark-payment`]}
                onClick={() => convoId ? markBookingPaid(convoId) : (planTab && markPlanPaid(planTab._id))}
                style={{ padding: "7px 14px", borderRadius: 100, border: "none", background: anyFinalised ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#e5e5e5", color: anyFinalised ? "#fff" : "#999", fontSize: 12, fontWeight: 700, cursor: anyFinalised ? "pointer" : "not-allowed", fontFamily: F }}>
                {(busy[`${convoId}:mark-payment`] || busy[`${planTab?._id}:mark-payment`]) ? "Marking…" : "💰 Mark Payment as Done"}
              </button>
              <button disabled={booking.bookingResponse === "confirmed" || busy[`${groupKey}:booking-decision`]} onClick={() => decideBooking(groupKey, "confirmed")}
                style={{ padding: "7px 14px", borderRadius: 100, border: "none", background: booking.bookingResponse === "confirmed" ? "#e5e5e5" : "#15803d", color: booking.bookingResponse === "confirmed" ? "#999" : "#fff", fontSize: 12, fontWeight: 700, cursor: booking.bookingResponse === "confirmed" ? "not-allowed" : "pointer", fontFamily: F }}>
                ✓ Mark Confirmed
              </button>
              <button disabled={booking.bookingResponse === "cancelled" || busy[`${groupKey}:booking-decision`]} onClick={() => decideBooking(groupKey, "cancelled")}
                style={{ padding: "7px 14px", borderRadius: 100, border: "1px solid #c0392b", background: booking.bookingResponse === "cancelled" ? "#e5e5e5" : "#fff", color: booking.bookingResponse === "cancelled" ? "#999" : "#c0392b", fontSize: 12, fontWeight: 700, cursor: booking.bookingResponse === "cancelled" ? "not-allowed" : "pointer", fontFamily: F }}>
                ✕ Mark Cancelled
              </button>
            </div>
          </div>
        );
      })}

      {docComposer && (
        <DocComposer
          vendorName={docComposer.vendorName}
          serviceType={docComposer.serviceType}
          defaultClientName={docComposer.customerName}
          defaultClientPhone={docComposer.customerPhone}
          defaultEventType={docComposer.eventType}
          initialKind={docComposer.kind}
          token={token}
          baseUrl={BASE_URL}
          apiPrefix="/admin/booking-docs"
          gigType={docComposer.gigType}
          gigId={docComposer.gigId}
          conversationId={docComposer.conversationId}
          onSend={(doc) => {
            if (docComposer.conversationId) {
              onSendMessage(docComposer.conversationId, `${DOC_MARKER}${JSON.stringify(doc)}`);
            }
          }}
          onClose={() => { setDocComposer(null); load(); }}
        />
      )}
    </div>
  );
}
