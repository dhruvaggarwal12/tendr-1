import React, { useState, useEffect, useCallback } from "react";
import { DOC_MARKER, DocComposer } from "../../utils/chatDocs";

const F = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const INK = "#2C1A0E";
const MUTED = "rgba(107, 58, 31, 0.7)";

function inr(n) { return `₹${Number(n || 0).toLocaleString("en-IN")}`; }

// Admin's view of Tendr-marketplace artist/performer bookings — the chat itself
// is handled from the Chat tab's Artist/Performer sub-tab; this is where admin
// sees everything at a glance and acts on a booking (quote/invoice, payment
// status) without necessarily opening that chat. Everything here writes into
// the exact same records the artist's own dashboard reads.
export default function ArtistsBookingsPanel({ BASE_URL, adminFetch, token, bookingsView, setBookingsView, onOpenChat, onSendMessage }) {
  const [enquiries, setEnquiries] = useState([]);
  const [outsideOrders, setOutsideOrders] = useState([]);
  const [outsideEnquiries, setOutsideEnquiries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [docComposer, setDocComposer] = useState(null); // null | { vendorId, vendorName, serviceType, customerName, eventType, conversationId, gigId, kind }
  const [payModal, setPayModal] = useState(null); // null | { row }
  const [payAmount, setPayAmount] = useState("");
  const [payStatus, setPayStatus] = useState("Paid");
  const [priceModal, setPriceModal] = useState(null); // null | { row }
  const [priceInput, setPriceInput] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    adminFetch(`${BASE_URL}/admin/artist-bookings`)
      .then((r) => r.json())
      .then((d) => { setEnquiries(d.enquiries || []); setOutsideOrders(d.outsideOrders || []); setOutsideEnquiries(d.outsideEnquiries || []); })
      .catch((e) => { if (e?.message !== '401') console.error('artist-bookings fetch:', e); })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [BASE_URL]);

  useEffect(() => { if (bookingsView === "artists") load(); }, [bookingsView, load]);

  // Tendr-marketplace rows only — admin never sends a quote/invoice for an
  // Outside (Profile Share) order, that's the artist's own relationship.
  const openComposer = (row, kind) => {
    setDocComposer({
      vendorId: row.vendorId?._id || row.vendorId,
      vendorName: row.vendorName,
      serviceType: row.serviceType,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      eventType: row.eventType || "",
      conversationId: row.conversationId || "",
      gigType: "",
      gigId: "",
      kind,
    });
  };

  // Price and payment status both live directly on the enquiry's conversation —
  // there's no separate booking record, the card itself just starts showing them.
  const savePayment = async () => {
    if (!payModal) return;
    try {
      const res = await adminFetch(`${BASE_URL}/admin/conversations/${payModal.row.conversationId}/payment-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: payStatus, paidAmount: Number(payAmount) || 0 }),
      });
      const d = await res.json();
      if (res.ok) {
        setEnquiries((list) => list.map((e) => (e._id === payModal.row._id ? { ...e, paymentStatus: d.paymentStatus, paidAmount: d.paidAmount } : e)));
        setPayModal(null);
      }
    } catch (e) {
      if (e?.message !== '401') console.error('payment-status update failed:', e);
    }
  };

  const savePriceEdit = async () => {
    if (!priceModal) return;
    try {
      const res = await adminFetch(`${BASE_URL}/admin/conversations/${priceModal.row.conversationId}/pricing`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(priceInput) || 0, vendorName: priceModal.row.vendorName, service: priceModal.row.serviceType }),
      });
      const d = await res.json();
      if (res.ok) {
        setEnquiries((list) => list.map((e) => (e._id === priceModal.row._id ? { ...e, amount: d.vendorPrice?.amount ?? e.amount } : e)));
        setPriceModal(null);
      }
    } catch (e) {
      if (e?.message !== '401') console.error('pricing update failed:', e);
    }
  };

  return (
    <div className="right-dashboard w-full sm:w-[85%] md:w-[75%] lg:w-[70%] bg-[#FDFAF0] border-l-2 border-[#CCAB4A] px-4 sm:px-6 md:px-8 lg:px-10 py-4 overflow-y-auto">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div className="heading font-semibold text-2xl sm:text-3xl md:text-4xl lg:text-5xl my-4" style={{ color: "#d08f4e" }}>
          Bookings
        </div>
        <div style={{ display: "flex", borderRadius: 100, border: "1px solid rgba(196,122,46,0.3)", overflow: "hidden" }}>
          {[["byBooking", "By Booking"], ["allTabs", "All Tabs"], ["artists", "Artists"]].map(([val, label]) => (
            <button key={val} onClick={() => setBookingsView(val)}
              style={{ padding: "7px 14px", border: "none", cursor: "pointer", fontSize: 12.5, fontWeight: 700, fontFamily: F,
                background: bookingsView === val ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#fff",
                color: bookingsView === val ? "#fff" : "#5A3820" }}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p style={{ fontSize: 13, color: MUTED, marginBottom: 16, fontFamily: F }}>
        Artist/performer marketplace conversations — admin handles the chat directly (see the Chat tab's Artist/Performer sub-tab). Everything here reflects on the artist's own dashboard automatically.
      </p>

      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: MUTED, fontFamily: F }}>Loading…</div>
      ) : (
        <>
          <Section title="Enquiries" count={enquiries.length} empty="No open artist conversations right now.">
            {enquiries.map((e) => {
              const isPriced = e.amount != null;
              return (
                <Card key={e._id} style={{ borderColor: isPriced ? "rgba(196,122,46,0.25)" : "rgba(124,58,237,0.25)" }}>
                  <RowHeader vendorName={e.vendorName} serviceType={e.serviceType} customerName={e.customerName} eventType={e.eventType} eventDate={e.eventDate} />
                  {isPriced ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: GOLD }}>{inr(e.paidAmount)} / {inr(e.amount)} collected</span>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: e.paymentStatus === "Paid" ? "#f0fdf4" : "#fff7ed", color: e.paymentStatus === "Paid" ? "#15803d" : "#C47A2E" }}>{e.paymentStatus}</span>
                    </div>
                  ) : (
                    <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "rgba(124,58,237,0.1)", color: "#7C3AED" }}>Enquiry — not priced yet</span>
                  )}
                  <Actions>
                    <ActionBtn onClick={() => onOpenChat(e.conversationId)}>💬 Open Chat</ActionBtn>
                    <ActionBtn onClick={() => { setPriceModal({ row: e }); setPriceInput(String(e.amount || 0)); }}>✏️ {isPriced ? "Edit Price" : "Set Price"}</ActionBtn>
                    <ActionBtn onClick={() => openComposer(e, "quote")}>📄 Send Quote</ActionBtn>
                    <ActionBtn onClick={() => openComposer(e, "invoice")}>📄 Send Invoice</ActionBtn>
                    {isPriced && (
                      <ActionBtn onClick={() => { setPayModal({ row: e }); setPayAmount(String(e.paidAmount || 0)); setPayStatus(e.paymentStatus || "Paid"); }}>₹ Mark Paid/Partial/Unpaid</ActionBtn>
                    )}
                  </Actions>
                </Card>
              );
            })}
          </Section>

          {/* Outside (Profile Share) chats and orders are the artist's own — admin
              only monitors status here, same as the artist's dashboard never sees
              the Tendr-marketplace chat/actions admin handles above. */}
          <Section title="Outside Enquiries" count={outsideEnquiries.length} empty="No open profile-share chats right now.">
            {outsideEnquiries.map((e) => (
              <Card key={e._id} style={{ borderColor: "rgba(21,128,61,0.2)" }}>
                <RowHeader vendorName={e.vendorName} serviceType={e.serviceType} customerName={e.customerName} eventType={e.eventType} eventDate={e.eventDate} />
                <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "rgba(21,128,61,0.08)", color: "#15803d", alignSelf: "flex-start" }}>Enquiry — chat in progress with the artist</span>
              </Card>
            ))}
          </Section>

          <Section title="Outside Orders" count={outsideOrders.length} empty="No orders from shared profiles yet.">
            {outsideOrders.map((o) => (
              <Card key={o._id} style={{ borderColor: "rgba(21,128,61,0.25)" }}>
                <RowHeader vendorName={o.vendorName} serviceType={o.serviceType} customerName={o.customerName} eventType={o.eventType} eventDate={o.eventDate} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {o.packageName && <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: "rgba(196,122,46,0.1)", color: GOLD }}>{o.packageName}</span>}
                  <span style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, background: "#f0fdf4", color: "#15803d" }}>{o.status}</span>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: GOLD }}>{inr(o.paidAmount)} / {inr(o.amount)} collected</span>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: o.paymentStatus === "Paid" ? "#f0fdf4" : "#fff7ed", color: o.paymentStatus === "Paid" ? "#15803d" : "#C47A2E" }}>{o.paymentStatus}</span>
                </div>
                <div style={{ fontSize: 11.5, color: MUTED, fontStyle: "italic" }}>Handled by the artist directly — view only</div>
              </Card>
            ))}
          </Section>
        </>
      )}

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
          gigType={docComposer.gigType}
          gigId={docComposer.gigId}
          conversationId={docComposer.conversationId}
          onSend={(doc) => {
            // Only post into the chat when this doc is tied to a live conversation
            // (an enquiry-stage item) — a real booking's chat lives in the Chat tab,
            // not reachable from here, so just save the record silently in that case.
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
            <div style={{ fontSize: 16, fontWeight: 800, color: INK, marginBottom: 14 }}>Update payment</div>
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
              <button onClick={savePayment} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: GOLD, color: "#fff", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Save</button>
            </div>
          </div>
        </div>
      )}

      {priceModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setPriceModal(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 24, width: 320, fontFamily: F }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: INK, marginBottom: 14 }}>Edit total price</div>
            <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Total agreed price (₹)</label>
            <input type="number" value={priceInput} onChange={(e) => setPriceInput(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: F, fontSize: 13.5, marginBottom: 16, boxSizing: "border-box" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setPriceModal(null)} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "#6B3A1F", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Cancel</button>
              <button onClick={savePriceEdit} style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: GOLD, color: "#fff", fontWeight: 700, cursor: "pointer", fontFamily: F }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, count, empty, children }) {
  return (
    <div style={{ marginBottom: 26 }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: INK, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10, fontFamily: F }}>
        {title} {count > 0 && <span style={{ color: MUTED, fontWeight: 600 }}>({count})</span>}
      </div>
      {count === 0 ? (
        <div style={{ background: "#fff", borderRadius: 14, padding: "24px", textAlign: "center", border: "1.5px dashed rgba(196,122,46,0.2)", color: MUTED, fontSize: 13, fontFamily: F }}>{empty}</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{children}</div>
      )}
    </div>
  );
}

function Card({ children, style }) {
  return (
    <div style={{ background: "#fff", border: "1.5px solid", borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8, fontFamily: F, ...style }}>
      {children}
    </div>
  );
}

function RowHeader({ vendorName, serviceType, customerName, eventType, eventDate }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
      <div>
        <div style={{ fontSize: 14.5, fontWeight: 800, color: INK }}>{vendorName} <span style={{ fontWeight: 500, color: MUTED, fontSize: 12 }}>· {serviceType}</span></div>
        <div style={{ fontSize: 12.5, color: "#6B3A1F" }}>{customerName}{eventType ? ` · ${eventType}` : ""}</div>
      </div>
      <div style={{ fontSize: 12, color: MUTED }}>
        {eventDate ? new Date(eventDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "No date yet"}
      </div>
    </div>
  );
}

function Actions({ children }) {
  return <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{children}</div>;
}

function ActionBtn({ onClick, children }) {
  return (
    <button onClick={onClick} style={{ padding: "6px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: GOLD, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
      {children}
    </button>
  );
}
