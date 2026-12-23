import React, { useState } from "react";

// Shared pre-chat details form for artist/performer (GigPro) vendors — used
// both from a cold profile visit (VendorDetails.jsx's openGigHeroChat) and
// from the package-checkout modal's "Start Chat Instead" exit
// (GigPackageCheckout.jsx), so both entry points collect the same info
// (name, phone, venue address, event type/date, guest count, notes) before a
// chat ever opens, instead of jumping straight into an empty thread.
export default function GigChatDetailsForm({ onSubmit, onClose, submitting = false }) {
  const [form, setForm] = useState({ name: "", phone: "", address: "", eventType: "", eventDate: "", guestCount: "", message: "" });
  const [error, setError] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.name.trim() || !form.phone.trim()) {
      setError("Name and phone are required");
      return;
    }
    setError("");
    onSubmit(form);
  };

  const inp = { width: "100%", padding: "11px 13px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", fontSize: 14, color: "#2C1A0E", fontFamily: "'Outfit',sans-serif", boxSizing: "border-box", outline: "none" };
  const lbl = { display: "block", fontSize: 12.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 5 };

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 10200, background: "rgba(10,4,0,0.6)", backdropFilter: "blur(4px)" }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 10201, width: "min(92vw, 440px)", maxHeight: "86vh", overflowY: "auto", background: "#FFFCF5", borderRadius: 20, padding: "24px 22px", boxShadow: "0 32px 80px rgba(44,26,14,0.25)", fontFamily: "'Outfit',sans-serif" }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", marginBottom: 4 }}>Tell us a bit about your event</div>
        <div style={{ fontSize: 12.5, color: "rgba(107, 58, 31, 0.7)", marginBottom: 18 }}>So the artist has everything they need before you start chatting.</div>

        <div style={{ marginBottom: 12 }}>
          <label style={lbl}>Your Name *</label>
          <input style={inp} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Priya Sharma" />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={lbl}>Phone Number *</label>
          <input style={inp} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="10-digit number" />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={lbl}>Venue / Address</label>
          <input style={inp} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="e.g. Taj Hotel, Aerocity, Delhi" />
        </div>
        <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Event Type</label>
            <input style={inp} value={form.eventType} onChange={(e) => set("eventType", e.target.value)} placeholder="e.g. Birthday Party" />
          </div>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Event Date</label>
            <input style={inp} type="date" value={form.eventDate} onChange={(e) => set("eventDate", e.target.value)} />
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={lbl}>Guest Count</label>
          <input style={inp} type="number" min="0" value={form.guestCount} onChange={(e) => set("guestCount", e.target.value)} placeholder="e.g. 150" />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={lbl}>Anything else?</label>
          <textarea style={{ ...inp, height: 64, resize: "vertical" }} value={form.message} onChange={(e) => set("message", e.target.value)} placeholder="Theme, special requests…" />
        </div>

        {error && <div style={{ fontSize: 12.5, color: "#DC2626", marginBottom: 10, fontWeight: 600 }}>{error}</div>}

        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, padding: "12px", borderRadius: 11, border: "1.5px solid rgba(196,122,46,0.25)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontFamily: "'Outfit',sans-serif", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
            Cancel
          </button>
          <button disabled={submitting} onClick={submit} style={{ flex: 2, padding: "12px", borderRadius: 11, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontFamily: "'Outfit',sans-serif", fontSize: 14, fontWeight: 800, cursor: submitting ? "default" : "pointer", opacity: submitting ? 0.7 : 1 }}>
            {submitting ? "Starting…" : "Start Chat"}
          </button>
        </div>
      </div>
    </>
  );
}
