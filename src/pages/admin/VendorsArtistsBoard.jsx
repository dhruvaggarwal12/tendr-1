import { useEffect, useState } from "react";
import { DOC_MARKER, DocComposer } from "../../utils/chatDocs";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const MUTED = "rgba(107, 58, 31, 0.7)";

function inr(n) { return `₹${Number(n || 0).toLocaleString("en-IN")}`; }

const BUCKETS = [
  { key: "enquiries", label: "Enquiries" },
  { key: "confirmed", label: "Confirmed" },
  { key: "cancelled", label: "Cancelled" },
];

// gigOutsideOrder's own status is set by the vendor in their dashboard — map
// it straight into the three buckets. gigEnquiry/gigOutsideEnquiry use the
// admin-driven enquiryResponse decision instead.
function bucketOf(item) {
  if (item.kind === "gigOutsideOrder") {
    if (item.status === "Pending") return "enquiries";
    if (item.status === "Cancelled") return "cancelled";
    return "confirmed"; // Confirmed | Completed
  }
  if (item.enquiryResponse === "confirmed") return "confirmed";
  if (item.enquiryResponse === "rejected") return "cancelled";
  return "enquiries";
}

function sourceTag(item) {
  return item.kind === "gigEnquiry" ? "Tendr" : "Outside";
}

function ActionBtn({ onClick, children, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ padding: "6px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: GOLD, fontSize: 12, fontWeight: 700, cursor: disabled ? "default" : "pointer", fontFamily: F, opacity: disabled ? 0.5 : 1 }}>
      {children}
    </button>
  );
}

// GigPro (artist/vendor) bookings — split out of the main Bookings board into
// their own tab, grouped by status instead of by source. Every source
// (Tendr-marketplace enquiry, outside/vendor-direct enquiry, outside order)
// shows up in the same per-status list, tagged "Tendr" or "Outside".
export default function VendorsArtistsBoard({ token, onOpenChat, onSendMessage }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeBucket, setActiveBucket] = useState("enquiries");
  const [busy, setBusy] = useState({});

  const [docComposer, setDocComposer] = useState(null);
  const [payModal, setPayModal] = useState(null); // null | { tab }
  const [payAmount, setPayAmount] = useState("");
  const [payStatus, setPayStatus] = useState("Paid");
  const [priceModal, setPriceModal] = useState(null); // null | { tab }
  const [priceInput, setPriceInput] = useState("");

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

  // Every group from /admin/bookings is 100% gig-kind or 100% eventPlan/
  // smartPlan-kind, never mixed (see BookingsBoard.jsx) — flatten the gig
  // ones into one flat list, since this view groups by status, not by card.
  const items = bookings
    .filter(b => b.tabs.every(t => ["gigEnquiry", "gigOutsideEnquiry", "gigOutsideOrder"].includes(t.kind)))
    .flatMap(b => b.tabs);

  const buckets = { enquiries: [], confirmed: [], cancelled: [] };
  items.forEach(it => buckets[bucketOf(it)].push(it));

  const setItemBusy = (key, val) => setBusy(prev => ({ ...prev, [key]: val }));

  const decide = async (item, decision) => {
    const key = `${item._id}:decision`;
    setItemBusy(key, true);
    try {
      const r = await authFetch(`${BASE_URL}/admin/conversations/${item.conversationId}/enquiry-decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      if (r.ok) load();
      else { const d = await r.json().catch(() => ({})); alert(d.error || "Action failed"); }
    } finally {
      setItemBusy(key, false);
    }
  };

  const openGigComposer = (tab, kind) => {
    setDocComposer({
      vendorId: tab.vendorId?._id || tab.vendorId,
      vendorName: tab.vendorName,
      serviceType: tab.serviceType,
      customerName: tab.customerName,
      customerPhone: tab.customerPhone,
      eventType: tab.eventType || "",
      conversationId: tab.conversationId || "",
      kind,
    });
  };

  const saveGigPayment = async () => {
    if (!payModal) return;
    try {
      const res = await authFetch(`${BASE_URL}/admin/conversations/${payModal.tab.conversationId}/payment-status`, {
        method: "PATCH",
        body: JSON.stringify({ paymentStatus: payStatus, paidAmount: Number(payAmount) || 0 }),
      });
      if (res.ok) { setPayModal(null); load(); }
    } catch (e) { if (e?.message !== "401") console.error("payment-status update failed:", e); }
  };

  const saveGigPriceEdit = async () => {
    if (!priceModal) return;
    try {
      const res = await authFetch(`${BASE_URL}/admin/conversations/${priceModal.tab.conversationId}/pricing`, {
        method: "PATCH",
        body: JSON.stringify({ amount: Number(priceInput) || 0, vendorName: priceModal.tab.vendorName, service: priceModal.tab.serviceType }),
      });
      if (res.ok) { setPriceModal(null); load(); }
    } catch (e) { if (e?.message !== "401") console.error("pricing update failed:", e); }
  };

  if (loading && !items.length) {
    return <div style={{ padding: 32, textAlign: "center", color: MUTED, fontFamily: F }}>Loading…</div>;
  }

  const activeItems = buckets[activeBucket];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", gap: 6 }}>
          {BUCKETS.map(b => (
            <button key={b.key} onClick={() => setActiveBucket(b.key)}
              style={{ padding: "7px 16px", borderRadius: 100, border: `1.5px solid ${activeBucket === b.key ? GOLD : "rgba(196,122,46,0.25)"}`, background: activeBucket === b.key ? "rgba(196,122,46,0.12)" : "#fff", color: activeBucket === b.key ? GOLD : MUTED, fontSize: 13, fontWeight: activeBucket === b.key ? 700 : 500, cursor: "pointer", fontFamily: F }}>
              {b.label} <span style={{ fontSize: 11, opacity: 0.7 }}>({buckets[b.key].length})</span>
            </button>
          ))}
        </div>
        <button onClick={load} disabled={loading}
          style={{ padding: "6px 14px", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", background: "#fff", color: "#5A3820", fontSize: 12, fontWeight: 700, cursor: loading ? "default" : "pointer", fontFamily: F }}>
          {loading ? "Refreshing…" : "↻ Refresh"}
        </button>
      </div>

      {!activeItems.length && (
        <div style={{ padding: 32, textAlign: "center", color: MUTED, fontFamily: F }}>Nothing here yet.</div>
      )}

      {activeItems.map((item) => {
        const tag = sourceTag(item);
        return (
          <div key={item._id} style={{ background: "#fff", borderRadius: 16, border: "1px solid rgba(196,122,46,0.18)", overflow: "hidden", boxShadow: "0 2px 10px rgba(28,10,4,0.05)" }}>
            <div style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, background: "#FFFCF5", borderBottom: "1px solid rgba(196,122,46,0.12)" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#1C0A04", fontFamily: F }}>
                  {item.customerName || "Customer"} <span style={{ fontWeight: 500, color: MUTED }}>→ {item.vendorName}</span>
                </div>
                <div style={{ fontSize: 12, color: MUTED, marginTop: 2, fontFamily: F }}>
                  {item.serviceType || ""}{item.eventType ? ` · ${item.eventType}` : ""}
                  {item.eventDate ? ` · ${new Date(item.eventDate).toLocaleDateString("en-IN")}` : ""}
                </div>
              </div>
              <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: tag === "Tendr" ? "rgba(21,128,61,0.1)" : "rgba(107,58,31,0.08)", color: tag === "Tendr" ? "#15803d" : MUTED }}>
                {tag}
              </span>
            </div>

            <div style={{ padding: "10px 18px", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {item.amount != null ? (
                <span style={{ fontSize: 12.5, fontWeight: 700, color: GOLD }}>{inr(item.paidAmount)} / {inr(item.amount)} collected</span>
              ) : (
                <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "rgba(124,58,237,0.1)", color: "#7C3AED" }}>Not priced yet</span>
              )}
              {item.packageName && <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: "rgba(196,122,46,0.1)", color: GOLD }}>{item.packageName}</span>}
            </div>

            <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {activeBucket === "enquiries" && item.kind !== "gigOutsideOrder" && (
                <>
                  {item.conversationId && <ActionBtn onClick={() => onOpenChat(item.conversationId)}>💬 Open Chat</ActionBtn>}
                  {item.kind === "gigEnquiry" && (
                    <>
                      <ActionBtn onClick={() => { setPriceModal({ tab: item }); setPriceInput(String(item.amount || 0)); }}>✏️ {item.amount != null ? "Edit Price" : "Set Price"}</ActionBtn>
                      <ActionBtn onClick={() => openGigComposer(item, "quote")}>📄 Send Quote</ActionBtn>
                    </>
                  )}
                  <button disabled={busy[`${item._id}:decision`]} onClick={() => decide(item, "confirmed")}
                    style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: "#15803d", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                    ✓ Confirm
                  </button>
                  <button disabled={busy[`${item._id}:decision`]} onClick={() => decide(item, "rejected")}
                    style={{ padding: "6px 14px", borderRadius: 100, border: "1px solid #c0392b", background: "#fff", color: "#c0392b", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                    ✕ Reject
                  </button>
                </>
              )}
              {activeBucket === "enquiries" && item.kind === "gigOutsideOrder" && (
                <span style={{ fontSize: 11.5, color: MUTED, fontStyle: "italic" }}>Pending — handled by the artist directly</span>
              )}
              {activeBucket === "confirmed" && item.kind === "gigEnquiry" && (
                <>
                  <ActionBtn onClick={() => onOpenChat(item.conversationId)}>💬 Open Chat</ActionBtn>
                  <ActionBtn onClick={() => openGigComposer(item, "invoice")}>📄 Send Invoice</ActionBtn>
                  <ActionBtn onClick={() => { setPayModal({ tab: item }); setPayAmount(String(item.paidAmount || 0)); setPayStatus(item.paymentStatus || "Paid"); }}>₹ Mark Paid/Partial/Unpaid</ActionBtn>
                </>
              )}
              {activeBucket === "confirmed" && item.kind !== "gigEnquiry" && (
                <span style={{ fontSize: 11.5, color: MUTED, fontStyle: "italic" }}>Handled by the artist directly — view only</span>
              )}
              {activeBucket === "cancelled" && (
                <span style={{ fontSize: 11.5, color: MUTED, fontStyle: "italic" }}>Cancelled</span>
              )}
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
          apiPrefix={`/admin/vendors/${docComposer.vendorId}`}
          conversationId={docComposer.conversationId}
          onSend={(doc) => {
            if (docComposer.conversationId) {
              onSendMessage(docComposer.conversationId, `${DOC_MARKER}${JSON.stringify(doc)}`);
            }
          }}
          onClose={() => { setDocComposer(null); load(); }}
        />
      )}

      {payModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setPayModal(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 24, width: 320, fontFamily: F }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E", marginBottom: 14 }}>Update payment</div>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              {["Unpaid", "Partial", "Paid"].map((s) => (
                <button key={s} onClick={() => setPayStatus(s)}
                  style={{ flex: 1, padding: "7px", borderRadius: 9, border: `1.5px solid ${payStatus === s ? GOLD : "rgba(196,122,46,0.2)"}`, background: payStatus === s ? `${GOLD}18` : "#fff", color: payStatus === s ? GOLD : "#6B3A1F", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
                  {s}
                </button>
              ))}
            </div>
            <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Amount received (₹)</label>
            <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: F, fontSize: 13.5, marginBottom: 16, boxSizing: "border-box" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setPayModal(null)} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "#6B3A1F", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Cancel</button>
              <button onClick={saveGigPayment} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: GOLD, color: "#fff", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Save</button>
            </div>
          </div>
        </div>
      )}

      {priceModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setPriceModal(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 24, width: 320, fontFamily: F }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E", marginBottom: 14 }}>Edit total price</div>
            <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Total agreed price (₹)</label>
            <input type="number" value={priceInput} onChange={(e) => setPriceInput(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: F, fontSize: 13.5, marginBottom: 16, boxSizing: "border-box" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setPriceModal(null)} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "#6B3A1F", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Cancel</button>
              <button onClick={saveGigPriceEdit} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: GOLD, color: "#fff", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
