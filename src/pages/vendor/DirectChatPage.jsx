import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { io as socketIO } from "socket.io-client";
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import DescriptionIcon from '@mui/icons-material/Description';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import { DOC_MARKER, parseDocMessage, DocBubble, DocComposer } from "../../utils/chatDocs";
import ChatSafetyMenu from "../../components/ChatSafetyMenu";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || BASE_URL;

const GOLD = "#C47A2E";
const INK  = "#2C1A0E";
const font = "'Outfit',sans-serif";

// Non-image attachments (pdf/doc/xls/...) — same spirit as [img:<url>], just
// carrying a small JSON payload instead of a bare URL since a file chip
// also needs a filename and size to show.
function parseFileMessage(content) {
  if (typeof content !== "string" || !content.startsWith("[file:") || !content.endsWith("]")) return null;
  try { return JSON.parse(content.slice(6, -1)); } catch { return null; }
}
function formatFileSize(bytes) {
  const kb = Math.round((bytes || 0) / 1024);
  return kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

// ── Price + Confirm Order — the lightweight alternative to a full Quote: type a number,
// confirm, and it logs straight into the Work tab (source:'Tendr Profile') without needing
// a PDF built first.
function ConfirmOrderModal({ onConfirm, onClose }) {
  const [amount, setAmount] = useState("");
  const [eventType, setEventType] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0 || !Number.isFinite(amt) || confirming) return;
    setConfirming(true);
    setError("");
    try {
      await onConfirm({ amount: amt, eventType });
      onClose();
    } catch (e) {
      setError("Couldn't confirm the order — check your connection and try again.");
    } finally {
      setConfirming(false);
    }
  };

  const inp = { width: "100%", padding: "10px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: font, fontSize: 14, color: INK, outline: "none", background: "#FFFCF5", boxSizing: "border-box" };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, width: "100%", maxWidth: 360, padding: 20, fontFamily: font }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: INK, marginBottom: 4 }}>Confirm Order</div>
        <div style={{ fontSize: 12.5, color: "rgba(107, 58, 31, 0.7)", marginBottom: 16 }}>Logs this straight into your Work tab as a confirmed job.</div>
        <div style={{ marginBottom: 10 }}>
          <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Price (₹) *</label>
          <input type="number" min="0" style={inp} value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 25000" autoFocus />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Event Type (optional)</label>
          <input style={inp} value={eventType} onChange={e => setEventType(e.target.value)} placeholder="e.g. Wedding" />
        </div>
        {error && <div style={{ fontSize: 12, color: "#DC2626", marginBottom: 10 }}>{error}</div>}
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, padding: "11px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "transparent", color: "#6B3A1F", fontFamily: font, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
          <button onClick={confirm} disabled={!amount || Number(amount) <= 0 || confirming} style={{ flex: 2, padding: "11px", borderRadius: 10, border: "none", background: (!amount || Number(amount) <= 0) ? "rgba(34,197,94,0.3)" : "#22C55E", color: "#fff", fontFamily: font, fontWeight: 800, cursor: (!amount || Number(amount) <= 0) ? "default" : "pointer" }}>
            {confirming ? "Confirming…" : <><CheckCircleIcon style={{ fontSize: 16, verticalAlign: "-3px" }} /> Confirm Order</>}
          </button>
        </div>
      </div>
    </div>
  );
}


export default function VendorDirectChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user } = useSelector(s => s.auth || {});

  const [messages, setMessages] = useState([]);
  const [convo, setConvo] = useState(null);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  // Jumped here from a Jobs row's Send Quote/Invoice button — open the
  // composer straight away, pre-set to the right kind.
  const [composerOpen, setComposerOpen] = useState(!!location.state?.openComposer);
  const [confirmOrderOpen, setConfirmOrderOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!token) return;
    fetch(`${BASE_URL}/vendors/me/direct-chats/${conversationId}/messages`, {
      headers: { Authorization: `Bearer ${token}` }, credentials: "include",
    })
      .then(r => { if (!r.ok) throw new Error("not found"); return r.json(); })
      .then(({ messages: msgs, conversation }) => { setMessages(msgs || []); setConvo(conversation || null); })
      .catch(() => setError("Unable to load this conversation."));
  }, [conversationId, token]);

  useEffect(() => {
    if (!token) return;
    const socket = socketIO(SOCKET_URL, { transports: ["websocket"], auth: { token } });
    socketRef.current = socket;
    socket.on("connect", () => {
      socket.emit("join_vendor_direct_conversation", { conversationId });
    });
    socket.on("direct_joined", () => setConnected(true));
    socket.on("direct_error", ({ message }) => setError(message));
    socket.on("new_message", (msg) => {
      if (String(msg.conversationId) !== String(conversationId)) return;
      setMessages(prev => prev.some(m => m._id === msg._id) ? prev : [...prev, msg]);
    });
    // A quote/invoice got replaced by a revised one — drop its now-stale bubble.
    socket.on("messages_removed", ({ messageIds }) => {
      setMessages(prev => prev.filter(m => !messageIds.includes(String(m._id))));
    });
    socket.on("disconnect", () => setConnected(false));
    return () => socket.disconnect();
  }, [conversationId, token]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const myBlocked = !!convo?.blockedByVendor;
  const frozen = !!(convo?.blockedByCustomer || convo?.blockedByVendor);

  const sendContent = useCallback(async (content) => {
    if (frozen) return;
    if (socketRef.current && connected) {
      socketRef.current.emit("send_vendor_direct_message", { conversationId, content });
    } else {
      await fetch(`${BASE_URL}/vendors/me/direct-chats/${conversationId}/message`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        credentials: "include", body: JSON.stringify({ content }),
      }).then(r => r.json()).then(msg => setMessages(prev => [...prev, msg])).catch(() => {});
    }
  }, [conversationId, connected, token, frozen]);

  const sendMessage = () => {
    const content = input.trim();
    if (!content || frozen) return;
    setInput("");
    sendContent(content);
    setMessages(prev => [...prev, { _id: `opt_${Date.now()}`, sender: "vendor", content, timestamp: new Date().toISOString() }]);
  };

  // Sends a photo or file the same way a quote/invoice card already sends —
  // upload first (so the chat message only ever carries a short URL, not a
  // multi-MB blob), then push that URL through the existing sendContent
  // pipeline exactly like plain text does.
  const uploadAttachment = async (file) => {
    if (!file || frozen || uploading) return;
    setUploading(true);
    setUploadError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${BASE_URL}/chat-attachments/vendor`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` }, credentials: "include", body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      const content = data.mimetype.startsWith("image/")
        ? `[img:${data.url}]`
        : `[file:${JSON.stringify({ url: data.url, name: data.name, size: data.size })}]`;
      await sendContent(content);
      setMessages(prev => [...prev, { _id: `opt_${Date.now()}`, sender: "vendor", content, timestamp: new Date().toISOString() }]);
    } catch (e) {
      setUploadError(e.message || "Couldn't send that attachment.");
    } finally {
      setUploading(false);
    }
  };

  const visitorName = convo?.visitorName || "Guest";
  const vendorName = user?.name || "";

  const confirmOrder = async ({ amount, eventType }) => {
    const res = await fetch(`${BASE_URL}/vendors/me/direct-chats/${conversationId}/confirm-order`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      credentials: "include", body: JSON.stringify({ amount, eventType }),
    });
    if (!res.ok) throw new Error("Failed to confirm order");
    const { message } = await res.json();
    if (message) setMessages(prev => prev.some(m => m._id === message._id) ? prev : [...prev, message]);
  };

  if (error) {
    return <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font, color: "rgba(107, 58, 31, 0.7)" }}>{error}</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", overflow: "hidden", background: "#FFFCF5", fontFamily: font }}>
      <div style={{ padding: "14px 16px", paddingTop: "calc(14px + env(safe-area-inset-top, 0px))", borderBottom: "1px solid rgba(196,122,46,0.15)", background: "#fff", display: "flex", alignItems: "center", gap: 10, position: "sticky", top: 0, zIndex: 10, flexShrink: 0 }}>
        <button onClick={() => navigate('/vendor/chats')} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}><ArrowBackIcon style={{ color: INK }} /></button>
        <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(196,122,46,0.14)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: GOLD }}>{visitorName.charAt(0).toUpperCase()}</div>
        <div>
          <div style={{ fontWeight: 700, color: INK, fontSize: 14.5 }}>{visitorName}</div>
          <div style={{ fontSize: 11, color: connected ? "#16A34A" : "rgba(107, 58, 31, 0.7)" }}>{connected ? "● Connected" : "○ Connecting…"}</div>
        </div>
        <div style={{ fontSize: 10.5, color: "rgba(107, 58, 31, 0.7)", textAlign: "right" }}>Direct Chat<br/>Profile Share</div>
        <ChatSafetyMenu conversationId={conversationId} token={token} otherPartyName={visitorName} blocked={myBlocked} accent={GOLD}
          onBlockChange={(v) => setConvo((c) => (c ? { ...c, blockedByVendor: v } : c))} />
      </div>

      {frozen && (
        <div style={{ background: "rgba(220,38,38,0.08)", borderBottom: "1px solid rgba(220,38,38,0.15)", padding: "8px 16px", fontSize: 12, color: "#DC2626", textAlign: "center", flexShrink: 0 }}>
          {myBlocked ? `You've blocked ${visitorName}. Unblock from the menu above to chat again.` : "This conversation isn't available right now."}
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: 10 }}>
        {messages.length === 0 && <div style={{ textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, marginTop: 40 }}>No messages yet. Say hello, or send a quote to get started.</div>}
        {messages.map((msg, i) => {
          const isVendor = msg.sender === "vendor";
          const doc = parseDocMessage(msg.content);
          const isImg = !doc && typeof msg.content === "string" && msg.content.startsWith("[img:") && msg.content.endsWith("]");
          const fileAtt = !doc && !isImg ? parseFileMessage(msg.content) : null;
          return (
            <div key={msg._id || i} style={{ display: "flex", justifyContent: isVendor ? "flex-end" : "flex-start" }}>
              {doc ? (
                <DocBubble doc={doc} token={token} baseUrl={BASE_URL}
                  onPaidChange={(invoiceId) => setMessages((prev) => prev.map((m) => {
                    const d = parseDocMessage(m.content);
                    if (!d || d.invoiceId !== invoiceId) return m;
                    return { ...m, content: `${DOC_MARKER}${JSON.stringify({ ...d, status: "Paid" })}` };
                  }))}
                />
              ) : isImg ? (
                <img src={msg.content.slice(5, -1)} alt="" style={{ maxWidth: 220, maxHeight: 280, borderRadius: 14, display: "block", objectFit: "cover" }} />
              ) : fileAtt ? (
                <a href={fileAtt.url} target="_blank" rel="noopener noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 8, maxWidth: "72%", padding: "10px 14px", borderRadius: 14, background: isVendor ? GOLD : "#fff", color: isVendor ? "#fff" : INK, fontSize: 13.5, border: isVendor ? "none" : "1px solid rgba(196,122,46,0.15)", textDecoration: "none" }}>
                  <AttachFileIcon style={{ fontSize: 15 }} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fileAtt.name}</span>
                  <span style={{ opacity: 0.75, fontSize: 11.5, flexShrink: 0 }}>{formatFileSize(fileAtt.size)}</span>
                </a>
              ) : (
                <div style={{ maxWidth: "72%", padding: "10px 14px", borderRadius: isVendor ? "14px 14px 4px 14px" : "14px 14px 14px 4px", background: isVendor ? GOLD : "#fff", color: isVendor ? "#fff" : INK, fontSize: 14, border: isVendor ? "none" : "1px solid rgba(196,122,46,0.15)" }}>
                  {msg.content}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {uploadError && (
        <div style={{ padding: "6px 16px", fontSize: 12, color: "#DC2626", background: "rgba(220,38,38,0.06)", textAlign: "center", flexShrink: 0 }}>{uploadError}</div>
      )}

      <div style={{ borderTop: "1px solid rgba(196,122,46,0.15)", padding: "10px 12px", paddingBottom: "calc(10px + env(safe-area-inset-bottom, 0px))", background: "#fff", display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
        <input ref={fileInputRef} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" style={{ display: "none" }}
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) uploadAttachment(f); }} />
        <button onClick={() => fileInputRef.current?.click()} disabled={frozen || uploading} title="Attach a photo or file" style={{ width: 42, height: 42, borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "rgba(196,122,46,0.06)", color: GOLD, display: "flex", alignItems: "center", justifyContent: "center", cursor: (frozen || uploading) ? "not-allowed" : "pointer", flexShrink: 0, opacity: (frozen || uploading) ? 0.4 : 1 }}>{uploading ? "…" : <AttachFileIcon style={{ fontSize: 20 }} />}</button>
        <button onClick={() => setComposerOpen(true)} disabled={frozen} title="Send a Quote / Invoice / Contract" style={{ width: 42, height: 42, borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "rgba(196,122,46,0.06)", color: GOLD, display: "flex", alignItems: "center", justifyContent: "center", cursor: frozen ? "not-allowed" : "pointer", flexShrink: 0, opacity: frozen ? 0.4 : 1 }}><DescriptionIcon style={{ fontSize: 20 }} /></button>
        <button onClick={() => setConfirmOrderOpen(true)} disabled={frozen} title="Confirm Order" style={{ width: 42, height: 42, borderRadius: 10, border: "1.5px solid rgba(34,197,94,0.35)", background: "rgba(34,197,94,0.08)", color: "#16A34A", display: "flex", alignItems: "center", justifyContent: "center", cursor: frozen ? "not-allowed" : "pointer", flexShrink: 0, opacity: frozen ? 0.4 : 1 }}><AttachMoneyIcon style={{ fontSize: 20 }} /></button>
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage()} disabled={frozen} placeholder={frozen ? "This conversation is blocked" : "Type a message…"} style={{ flex: 1, padding: "11px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.22)", fontFamily: font, fontSize: 14, outline: "none", opacity: frozen ? 0.5 : 1 }} />
        <button onClick={sendMessage} disabled={!input.trim() || frozen} style={{ width: 42, height: 42, borderRadius: 10, border: "none", background: input.trim() && !frozen ? GOLD : "rgba(196,122,46,0.2)", color: "#fff", fontSize: 16, cursor: input.trim() && !frozen ? "pointer" : "default", flexShrink: 0 }}>↑</button>
      </div>

      {confirmOrderOpen && (
        <ConfirmOrderModal onConfirm={confirmOrder} onClose={() => setConfirmOrderOpen(false)} />
      )}

      {composerOpen && (
        <DocComposer
          vendorName={vendorName}
          serviceType={user?.serviceType || ''}
          defaultClientName={visitorName}
          initialKind={location.state?.openComposer || "quote"}
          token={token}
          baseUrl={BASE_URL}
          gigType="outsideOrder"
          gigId={location.state?.gigId}
          conversationId={conversationId}
          onSend={(doc) => sendContent(`${DOC_MARKER}${JSON.stringify(doc)}`).then(() => {
            // The backend already deleted the old chat message server-side —
            // strip it locally too, in case 'messages_removed' (keyed by real
            // Mongo _id) can't match a same-session optimistic bubble.
            setMessages(prev => [
              ...prev.filter(m => !(parseDocMessage(m.content)?.kind === doc.kind)),
              { _id: `opt_${Date.now()}`, sender: "vendor", content: `${DOC_MARKER}${JSON.stringify(doc)}`, timestamp: new Date().toISOString() },
            ]);
          })}
          onClose={() => setComposerOpen(false)}
        />
      )}
    </div>
  );
}
