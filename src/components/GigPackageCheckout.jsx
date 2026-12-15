import React, { useState } from "react";
import { generateStandaloneInvoicePDF } from "../utils/vendorDocs";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const GOLD = "#C49B30";
const INK = "#1C1205";
const MUTED = "rgba(28,18,5,0.6)";
const DIM = "rgba(28,18,5,0.4)";
const BORDER = "rgba(196,155,48,0.3)";
const font = "'DM Sans', system-ui, sans-serif";

function fmt(n) { return n ? "₹" + Number(n).toLocaleString("en-IN") : "Price on request"; }

const inputStyle = {
  width: "100%", padding: "11px 13px", borderRadius: 10, border: `1.5px solid ${BORDER}`,
  background: "#fff", fontSize: 14, color: INK, fontFamily: font, boxSizing: "border-box", outline: "none",
};
const labelStyle = { display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B4B2A", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.04em" };

// Book Now → either "Start Chat" (falls into the existing admin/vendor-direct
// chat system) or pick a fixed package and check out with no chat at all —
// collects event details + phone, creates a chat-less OutsideOrder on the
// backend, and shows the auto-generated invoice immediately.
export default function GigPackageCheckout({ vendor, mode, pkg, onClose, onStartChat }) {
  const [step, setStep] = useState(mode === "package" ? "form" : "choice");
  const [selectedPkg, setSelectedPkg] = useState(pkg || null);
  const [form, setForm] = useState({ name: "", phone: "", eventType: "", eventDate: "", guestCount: "", location: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  if (!vendor) return null;
  const pkgs = vendor.packages || [];
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const pickPackage = (p, idx) => { setSelectedPkg({ ...p, _index: idx }); setStep("form"); setError(""); };

  const submit = async () => {
    if (!form.name.trim() || !form.phone.trim()) { setError("Name and phone are required"); return; }
    setError(""); setLoading(true);
    try {
      const r = await fetch(`${BASE_URL}/vendors/${vendor._id}/package-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: form.name.trim(),
          clientPhone: form.phone.trim(),
          eventType: form.eventType,
          eventDate: form.eventDate,
          guestCount: form.guestCount,
          location: form.location,
          packageIndex: selectedPkg._index,
        }),
      });
      const d = await r.json();
      if (!r.ok) { setError(d.error || "Something went wrong"); return; }
      setOrder(d.order);
      setStep("done");
    } catch {
      setError("Something went wrong — please try again");
    } finally {
      setLoading(false);
    }
  };

  const viewInvoice = () => {
    if (!order) return;
    generateStandaloneInvoicePDF({
      clientName: order.clientName,
      clientPhone: order.clientPhone,
      eventType: order.eventType,
      eventDate: order.eventDate,
      items: [{ desc: order.packageName || selectedPkg?.name || "Package", qty: 1, rate: order.amount }],
    }, vendor.name || "", vendor.serviceType || "", {});
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(20,12,4,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <div style={{ width: "100%", maxWidth: 440, maxHeight: "90vh", overflowY: "auto", background: "#F4EFE4", borderRadius: 18, padding: "26px 24px", fontFamily: font, boxShadow: "0 24px 70px rgba(0,0,0,0.35)" }} onClick={e => e.stopPropagation()}>

        {step === "choice" && (
          <>
            <div style={{ fontSize: 19, fontWeight: 800, color: INK, marginBottom: 4 }}>Book {vendor.name}</div>
            <div style={{ fontSize: 13, color: MUTED, marginBottom: 20, lineHeight: 1.5 }}>
              {pkgs.length > 0 ? "Pick a package for instant checkout, or chat to get a custom quote." : "Start a chat to discuss your event and get a custom quote."}
            </div>
            {pkgs.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
                {pkgs.map((p, i) => (
                  <button key={i} onClick={() => pickPackage(p, i)} style={{ textAlign: "left", padding: "14px 16px", borderRadius: 12, border: `1.5px solid ${BORDER}`, background: "#fff", cursor: "pointer" }}>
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
          </>
        )}

        {step === "form" && selectedPkg && (
          <>
            <div style={{ fontSize: 19, fontWeight: 800, color: INK, marginBottom: 2 }}>{selectedPkg.name}</div>
            <div style={{ fontSize: 15, color: GOLD, fontWeight: 800, marginBottom: 18 }}>{fmt(selectedPkg.price)}</div>
            <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 14 }}>Tell us about your event to check out — no chat needed.</div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 6 }}>
              <div>
                <label style={labelStyle}>Your Name *</label>
                <input style={inputStyle} value={form.name} onChange={e => set("name", e.target.value)} placeholder="Full name" />
              </div>
              <div>
                <label style={labelStyle}>Phone Number *</label>
                <input style={inputStyle} value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="10-digit mobile number" type="tel" />
              </div>
              <div>
                <label style={labelStyle}>Event Type</label>
                <input style={inputStyle} value={form.eventType} onChange={e => set("eventType", e.target.value)} placeholder="e.g. Birthday, Wedding, Corporate" />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Event Date</label>
                  <input style={inputStyle} value={form.eventDate} onChange={e => set("eventDate", e.target.value)} type="date" />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>Guests</label>
                  <input style={inputStyle} value={form.guestCount} onChange={e => set("guestCount", e.target.value)} type="number" placeholder="Count" />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Location</label>
                <input style={inputStyle} value={form.location} onChange={e => set("location", e.target.value)} placeholder="Venue / city" />
              </div>
            </div>

            {error && <div style={{ color: "#DC2626", fontSize: 12.5, margin: "10px 0 0" }}>{error}</div>}

            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button onClick={() => (mode === "package" ? onClose() : setStep("choice"))} style={{ flex: 1, padding: "12px", borderRadius: 100, border: `1.5px solid ${BORDER}`, background: "transparent", color: MUTED, fontWeight: 600, cursor: "pointer", fontFamily: font }}>Back</button>
              <button onClick={submit} disabled={loading} style={{ flex: 2, padding: "12px", borderRadius: 100, border: "none", background: `linear-gradient(135deg,${GOLD},#9A7010)`, color: "#1A1000", fontWeight: 700, cursor: loading ? "default" : "pointer", opacity: loading ? 0.7 : 1, fontFamily: font }}>
                {loading ? "Processing…" : "Checkout"}
              </button>
            </div>
          </>
        )}

        {step === "done" && order && (
          <>
            <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: INK, marginBottom: 6 }}>You're booked in!</div>
            <div style={{ fontSize: 13, color: MUTED, marginBottom: 20, lineHeight: 1.6 }}>
              {vendor.name} has received your enquiry for the <strong>{selectedPkg?.name}</strong> package. Your invoice is ready below.
            </div>
            <div style={{ background: "#fff", borderRadius: 12, border: `1px solid ${BORDER}`, padding: "16px 18px", marginBottom: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, marginBottom: 6 }}>
                <span style={{ color: MUTED }}>Package</span>
                <span style={{ fontWeight: 700, color: INK }}>{order.packageName || selectedPkg?.name}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                <span style={{ color: MUTED }}>Amount</span>
                <span style={{ fontWeight: 800, color: GOLD }}>{fmt(order.amount)}</span>
              </div>
            </div>
            <button onClick={viewInvoice} style={{ width: "100%", padding: "12px", borderRadius: 100, border: `1.5px solid ${BORDER}`, background: "transparent", color: INK, fontWeight: 700, cursor: "pointer", marginBottom: 10, fontFamily: font }}>
              📄 Download Invoice
            </button>
            <button onClick={onClose} style={{ width: "100%", padding: "12px", borderRadius: 100, border: "none", background: `linear-gradient(135deg,${GOLD},#9A7010)`, color: "#1A1000", fontWeight: 700, cursor: "pointer", fontFamily: font }}>
              Done
            </button>
          </>
        )}

      </div>
    </div>
  );
}
