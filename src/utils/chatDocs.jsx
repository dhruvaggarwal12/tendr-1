import React, { useState, useEffect, useRef } from "react";
import {
  DOC_THEMES, buildQuoteHTML, buildStandaloneInvoiceHTML, buildContractHTML, exportDocPdf,
} from "./vendorDocs";

// Shared between the two vendor chat screens (Chat.jsx for Tendr marketplace
// conversations, DirectChatPage.jsx for Direct Message / vendor-direct ones)
// so a quote/invoice sent from either one looks and behaves identically, and
// a persisted invoice's paid status is the same record the Jobs row and the
// Quotes & Invoices tab read/write.
//
// A gig (or, before one exists, the chat itself) keeps at most ONE live
// quote and ONE live invoice — see the /vendors/me/quotes|invoices/for-gig
// endpoints. Sending a revised one replaces the old one everywhere,
// including deleting its old chat bubble (the backend does this and emits
// 'messages_removed'; the chat screens just need to act on that event).

export const DOC_MARKER = "__TENDR_DOC__:";

// Parses a chat message's content for an embedded document (quote/invoice/
// contract). Returns null for a plain text message.
export function parseDocMessage(content) {
  if (typeof content !== "string" || !content.startsWith(DOC_MARKER)) return null;
  try { return JSON.parse(content.slice(DOC_MARKER.length)); } catch { return null; }
}

const GOLD = "#C47A2E";
const INK  = "#2C1A0E";
const font = "'Outfit',sans-serif";

async function fetchForGig(baseUrl, token, kind, slot, apiPrefix) {
  const params = new URLSearchParams();
  if (slot.gigType) params.set("gigType", slot.gigType);
  if (slot.gigId) params.set("gigId", slot.gigId);
  if (slot.conversationId) params.set("conversationId", slot.conversationId);
  try {
    const r = await fetch(`${baseUrl}${apiPrefix}/${kind}s/for-gig?${params}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const d = await r.json();
    return d[kind] || null;
  } catch { return null; }
}

// doc shape: { kind:'quote'|'invoice'|'contract', label, dataUri, quoteId?, invoiceId?, status? }
// Only an 'invoice' with an invoiceId carries a live paid/unpaid tag — quotes
// and contracts are just the PDF, same as before this was wired to persistence.
export function DocBubble({ doc, token, baseUrl, onPaidChange }) {
  const [marking, setMarking] = useState(false);
  const isInvoice = doc.kind === "invoice" && doc.invoiceId;

  const markPaid = async () => {
    if (marking) return;
    setMarking(true);
    try {
      const r = await fetch(`${baseUrl}/vendors/me/invoices/${doc.invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: "Paid" }),
      });
      if (r.ok) onPaidChange?.(doc.invoiceId);
    } catch { /* leave as-is on failure */ }
    setMarking(false);
  };

  return (
    <div style={{ background: "rgba(196,122,46,0.1)", border: "1.5px solid rgba(196,122,46,0.3)", borderRadius: 12, padding: "12px 14px", minWidth: 180 }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
        📄 {doc.kind?.charAt(0).toUpperCase() + doc.kind?.slice(1)}
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, color: INK, marginBottom: 8 }}>{doc.label}</div>
      {isInvoice && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: doc.status === "Paid" ? "rgba(22,163,74,0.14)" : "rgba(217,119,6,0.14)", color: doc.status === "Paid" ? "#166534" : "#92400E" }}>
            {doc.status === "Paid" ? "✓ Paid" : "Unpaid"}
          </span>
          {doc.status !== "Paid" && (
            <button disabled={marking} onClick={markPaid} style={{ fontSize: 10.5, fontWeight: 700, padding: "3px 10px", borderRadius: 100, border: "none", background: GOLD, color: "#fff", cursor: marking ? "default" : "pointer", opacity: marking ? 0.6 : 1 }}>
              {marking ? "…" : "Mark as Paid"}
            </button>
          )}
        </div>
      )}
      {doc.dataUri && (
        <a href={doc.dataUri} download={`${doc.kind}.pdf`} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, background: GOLD, color: "#fff", fontSize: 12.5, fontWeight: 700, textDecoration: "none" }}>
          View / Download PDF
        </a>
      )}
    </div>
  );
}

// ── Document composer — Quote / Invoice / Contract, built as a real PDF and
// sent straight into the chat. Quotes/invoices are also persisted, account-
// synced (never device-local), with at most one live per gig/chat:
//  - Closing without sending still saves whatever was filled in as a Draft,
//    so re-opening later (any device) picks it back up.
//  - If one was already sent in this chat, an "Edit previous" banner offers
//    to load it into the form; sending afterwards replaces it everywhere,
//    including deleting its old chat bubble.
// Contracts aren't part of this system — PDF-only, same as before.
export function DocComposer({
  vendorName, serviceType, defaultClientName, defaultClientPhone, defaultEventType,
  token, baseUrl, gigType, gigId, conversationId, initialKind = "quote", onSend, onClose,
  // Lets admin reuse this exact composer against /admin/vendors/:vendorId/...
  // (sending a quote/invoice on an artist's behalf) instead of the vendor's
  // own /vendors/me/... — same slot logic, same persisted record either way.
  apiPrefix = "/vendors/me",
}) {
  const [kind, setKind] = useState(initialKind);
  const [themeId, setThemeId] = useState("classic");
  const [clientName, setClientName] = useState(defaultClientName || "");
  const [clientPhone, setClientPhone] = useState(defaultClientPhone || "");
  const [items, setItems] = useState([{ desc: "", qty: 1, rate: "" }]);
  const [discount, setDiscount] = useState("");
  const [amount, setAmount] = useState("");
  const [advance, setAdvance] = useState("");
  const [eventType, setEventType] = useState(defaultEventType || "");
  const [sending, setSending] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [existingDoc, setExistingDoc] = useState(null); // the current for-gig record, if any
  const [touched, setTouched] = useState(false); // user actually typed something — gates draft-save-on-close
  const slot = { gigType, gigId, conversationId };
  const draftSavedOnCloseRef = useRef(false);

  const inp = { width: "100%", padding: "9px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: font, fontSize: 13.5, color: INK, outline: "none", background: "#FFFCF5", boxSizing: "border-box" };
  const lbl = { display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 };

  const loadDocIntoForm = (d) => {
    setClientName(d.clientName || defaultClientName || "");
    setClientPhone(d.clientPhone || defaultClientPhone || "");
    setEventType(d.eventType || defaultEventType || "");
    if (kind === "quote") {
      setItems(d.items?.length ? d.items : [{ desc: "", qty: 1, rate: "" }]);
      setDiscount(d.discount || "");
    } else {
      // Invoice items are stored as {desc,qty,rate} too (composer shape) —
      // reuse directly so totals recompute the same way.
      setItems(d.items?.length ? d.items : [{ desc: "", qty: 1, rate: "" }]);
    }
  };

  // On open (and whenever the kind tab changes), check for an existing
  // slot record — resume a Draft automatically, or offer to load a
  // previously-sent one via the banner below instead of auto-overwriting
  // what the vendor might already be mid-typing.
  useEffect(() => {
    if (kind === "contract") { setExistingDoc(null); return; }
    let cancelled = false;
    setLoadingExisting(true);
    fetchForGig(baseUrl, token, kind, slot, apiPrefix).then((doc) => {
      if (cancelled) return;
      setExistingDoc(doc);
      const isDraft = kind === "quote" ? doc?.status === "Draft" : (doc && !doc.sent);
      if (doc && isDraft) loadDocIntoForm(doc);
    }).finally(() => !cancelled && setLoadingExisting(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const addItem = () => { setTouched(true); setItems(it => [...it, { desc: "", qty: 1, rate: "" }]); };
  const setItem = (i, k, v) => { setTouched(true); setItems(it => it.map((x, idx) => idx === i ? { ...x, [k]: v } : x)); };
  const removeItem = (i) => { setTouched(true); setItems(it => it.filter((_, idx) => idx !== i)); };
  const total = items.reduce((s, i) => s + (Number(i.qty)||1) * (Number(i.rate)||0), 0) - (Number(discount)||0);

  const theme = DOC_THEMES.find(t => t.id === themeId) || DOC_THEMES[0];

  const hasContent = () => clientName.trim() || items.some(it => it.desc.trim() || Number(it.rate) > 0);

  // Saves the current form as a Draft — fires when the composer is closed
  // without sending, so progress is never lost and syncs across devices.
  const saveDraft = async () => {
    if (kind === "contract" || !touched || !hasContent() || draftSavedOnCloseRef.current) return;
    draftSavedOnCloseRef.current = true;
    try {
      await fetch(`${baseUrl}${apiPrefix}/${kind}s/for-gig`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(
          kind === "quote"
            ? { ...slot, clientName, clientPhone, eventType, items, discount, notes: "", sent: false }
            : { ...slot, clientName, clientPhone, items, total, sent: false }
        ),
      });
    } catch { /* best-effort — don't block closing on a failed draft save */ }
  };

  const handleClose = () => { saveDraft(); onClose(); };

  // Builds just the HTML for whatever's currently filled in — shared by
  // "Send in Chat" (which also persists + posts the message) and "Download
  // PDF" (which doesn't touch the network at all).
  const buildCurrentHtml = () => {
    if (kind === "quote") {
      return { html: buildQuoteHTML({ clientName, clientPhone, eventType, items, discount }, vendorName, serviceType, theme), label: `Quote — ₹${total.toLocaleString("en-IN")}` };
    }
    if (kind === "invoice") {
      return { html: buildStandaloneInvoiceHTML({ clientName, clientPhone, eventType, items, discount: "" }, vendorName, theme), label: `Invoice — ₹${total.toLocaleString("en-IN")}` };
    }
    return { html: buildContractHTML({ clientName, clientPhone, eventType, amount, advance }, vendorName, serviceType, theme), label: `Contract — ₹${Number(amount||0).toLocaleString("en-IN")}` };
  };

  const [downloading, setDownloading] = useState(false);
  const downloadPdf = async () => {
    if (!clientName.trim() || downloading) return;
    setDownloading(true);
    try {
      const { html } = buildCurrentHtml();
      const doc = await exportDocPdf(html, `${kind}.pdf`);
      doc.download();
    } catch (e) {
      console.error("Failed to build document", e);
    } finally {
      setDownloading(false);
    }
  };

  const send = async () => {
    if (!clientName.trim() || sending) return;
    setSending(true);
    try {
      const { html, label } = buildCurrentHtml();
      let extra = {};
      if (kind === "quote") {
        const r = await fetch(`${baseUrl}${apiPrefix}/quotes/for-gig`, {
          method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ ...slot, clientName, clientPhone, eventType, items, discount, notes: "", sent: true }),
        });
        if (r.ok) { const d = await r.json(); extra.quoteId = d.quote.id; }
      } else if (kind === "invoice") {
        const r = await fetch(`${baseUrl}${apiPrefix}/invoices/for-gig`, {
          method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ ...slot, clientName, clientPhone, items, total, sent: true }),
        });
        if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || "Failed to save invoice"); }
        const d = await r.json();
        extra.invoiceId = d.invoice.id; extra.status = "Unpaid";
      }
      const doc = await exportDocPdf(html, `${kind}.pdf`);
      const dataUri = doc.dataUri();
      draftSavedOnCloseRef.current = true; // it's sent now — don't also save a draft on close
      await onSend({ kind, label, dataUri, ...extra });
      onClose();
    } catch (e) {
      console.error("Failed to build/send document", e);
    } finally {
      setSending(false);
    }
  };

  const existingIsSent = existingDoc && (kind === "quote" ? existingDoc.status !== "Draft" : existingDoc.sent);

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={handleClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: "18px 18px 0 0", width: "100%", maxWidth: 480, maxHeight: "88dvh", overflowY: "auto", padding: "20px 20px calc(24px + env(safe-area-inset-bottom,0px))", fontFamily: font }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: INK }}>Send a document</div>
          <button onClick={handleClose} style={{ width: 30, height: 30, borderRadius: "50%", border: "none", background: "rgba(196,122,46,0.1)", color: "#6B3A1F", cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          {[["quote","Quote"],["invoice","Invoice"],["contract","Contract"]].map(([k,l]) => (
            <button key={k} onClick={() => { saveDraft(); draftSavedOnCloseRef.current = false; setTouched(false); setKind(k); }} style={{ flex: 1, padding: "9px", borderRadius: 9, border: `1.5px solid ${kind===k?GOLD:"rgba(196,122,46,0.2)"}`, background: kind===k?`${GOLD}18`:"#fff", color: kind===k?GOLD:"#6B3A1F", fontFamily: font, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{l}</button>
          ))}
        </div>

        {loadingExisting && <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginBottom: 10 }}>Checking for an existing {kind}…</div>}
        {!loadingExisting && existingIsSent && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: "rgba(124,58,237,0.08)", border: "1.5px solid rgba(124,58,237,0.2)", borderRadius: 10, padding: "9px 12px", marginBottom: 14 }}>
            <span style={{ fontSize: 12, color: "#5B21B6" }}>A {kind} was already sent in this chat. Editing and sending again replaces it everywhere.</span>
            <button onClick={() => loadDocIntoForm(existingDoc)} style={{ flexShrink: 0, fontSize: 11.5, fontWeight: 700, color: "#7C3AED", background: "#fff", border: "1.5px solid rgba(124,58,237,0.3)", borderRadius: 100, padding: "4px 10px", cursor: "pointer" }}>Edit it</button>
          </div>
        )}
        {!loadingExisting && existingDoc && !existingIsSent && (
          <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", marginBottom: 10 }}>Resumed your unsent draft.</div>
        )}

        <div style={{ marginBottom: 12 }}>
          <div style={lbl}>PDF Template</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {DOC_THEMES.map(t => (
              <button key={t.id} onClick={() => setThemeId(t.id)} title={t.name} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 100, border: `1.5px solid ${themeId===t.id?t.swatch:"rgba(196,122,46,0.2)"}`, background: themeId===t.id?`${t.swatch}14`:"#fff", color: themeId===t.id?t.swatch:"#6B3A1F", fontFamily: font, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: t.swatch }} />{t.name}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
          <div style={{ flex: 1 }}><div style={lbl}>Client Name *</div><input style={inp} value={clientName} onChange={e => { setTouched(true); setClientName(e.target.value); }} /></div>
          <div style={{ flex: 1 }}><div style={lbl}>Phone</div><input style={inp} value={clientPhone} onChange={e => { setTouched(true); setClientPhone(e.target.value); }} /></div>
        </div>
        <div style={{ marginBottom: 12 }}><div style={lbl}>Event Type</div><input style={inp} value={eventType} onChange={e => { setTouched(true); setEventType(e.target.value); }} placeholder="e.g. Wedding, Birthday" /></div>

        {(kind === "quote" || kind === "invoice") && (
          <>
            <div style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <div style={lbl}>Line Items</div>
                <button onClick={addItem} style={{ padding: "3px 10px", borderRadius: 7, border: "none", background: GOLD, color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>+ Add</button>
              </div>
              {items.map((it, i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 50px 85px 24px", gap: 4, marginBottom: 5 }}>
                  <input value={it.desc} onChange={e => setItem(i, "desc", e.target.value)} placeholder="Description" style={{ ...inp, padding: "7px 9px", fontSize: 12.5 }} />
                  <input type="number" min="1" value={it.qty} onChange={e => setItem(i, "qty", e.target.value)} style={{ ...inp, padding: "7px 4px", fontSize: 12.5, textAlign: "center" }} />
                  <input type="number" min="0" value={it.rate} onChange={e => setItem(i, "rate", e.target.value)} placeholder="₹" style={{ ...inp, padding: "7px 9px", fontSize: 12.5, textAlign: "right" }} />
                  <button onClick={() => removeItem(i)} disabled={items.length===1} style={{ border: "none", background: "transparent", color: "#DC2626", cursor: items.length===1?"default":"pointer", opacity: items.length===1?0.3:1 }}>×</button>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end", marginBottom: 12 }}>
              {kind === "quote" && (
                <div style={{ flex: 1 }}><div style={lbl}>Discount (₹)</div><input type="number" style={inp} value={discount} onChange={e => { setTouched(true); setDiscount(e.target.value); }} /></div>
              )}
              <div style={{ flex: 1, textAlign: "right", padding: "8px 12px", background: "rgba(196,122,46,0.06)", borderRadius: 9 }}>
                <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase" }}>Total</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: GOLD }}>₹{total.toLocaleString("en-IN")}</div>
              </div>
            </div>
          </>
        )}
        {kind === "contract" && (
          <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
            <div style={{ flex: 1 }}><div style={lbl}>Amount (₹) *</div><input type="number" style={inp} value={amount} onChange={e => setAmount(e.target.value)} /></div>
            <div style={{ flex: 1 }}><div style={lbl}>Advance (₹)</div><input type="number" style={inp} value={advance} onChange={e => setAdvance(e.target.value)} /></div>
          </div>
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={downloadPdf} disabled={!clientName.trim() || downloading || (kind==='contract' && !amount)} style={{ padding: "13px 16px", borderRadius: 11, border: `1.5px solid ${GOLD}`, background: "transparent", color: GOLD, fontFamily: font, fontSize: 14.5, fontWeight: 700, cursor: (!clientName.trim()||downloading)?"default":"pointer", whiteSpace: "nowrap" }}>
            {downloading ? "Building…" : "⬇ PDF"}
          </button>
          <button onClick={send} disabled={!clientName.trim() || sending || (kind==='contract' && !amount)} style={{ flex: 1, padding: "13px", borderRadius: 11, border: "none", background: (!clientName.trim()||sending||(kind==='contract'&&!amount)) ? "rgba(196,122,46,0.25)" : GOLD, color: "#fff", fontFamily: font, fontSize: 14.5, fontWeight: 700, cursor: (!clientName.trim()||sending)?"default":"pointer" }}>
            {sending ? "Building…" : existingIsSent ? "Send Revised Version →" : "Send in Chat →"}
          </button>
        </div>
      </div>
    </div>
  );
}
