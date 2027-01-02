import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { X, MessageCircle, MapPin, IndianRupee, Trophy, Scale, PartyPopper, Frown, Search, Store, Handshake, Star, Zap, Hourglass, Check } from "lucide-react";
import tendrLogo from "../assets/logos/tendr.png";
import { removeVendorFromCompare, clearVendorCompare, setFinalisedVendor } from "../redux/listingFiltersSlice";
import router from "../router";
import MiniChatWidget from "./MiniChatWidget";
import CompareModal from "./CompareModal";
import { useChatOverlay } from "../context/ChatContext";
import { loadPlan } from "./PlanSummaryModal";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";

export default function FloatingChatButton({ hideOnRoutes = ["/chat", "/chats", "/login", "/signup", "/otp"] }) {
  const { user, token }      = useSelector((s) => s.auth);
  const selectedCategories   = useSelector((s) => s.eventPlanning.selectedVendors || []);
  const finalisedVendors     = useSelector((s) => s.listingFilters.finalisedVendors || {});
  const compareSelected      = useSelector((s) => s.listingFilters.compareSelected || []);
  const activeServiceType    = useSelector((s) => s.listingFilters.serviceType);
  const [anyDrawerOpen, setAnyDrawerOpen] = useState(false);
  const [showPayPopup, setShowPayPopup] = useState(false);
  const [showPayHint, setShowPayHint] = useState(false);
  const dispatch = useDispatch();
  const { chatState, expandChat, openExistingChat, openConciergeChat, totalUnread } = useChatOverlay();
  const hasMinimizedChat = chatState?.minimized && chatState?.vendor;
  const [open, setOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareCategory, setCompareCategory] = useState("");
  const [activeCompare, setActiveCompare] = useState([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [showMiniChat, setShowMiniChat] = useState(false);
  const [miniChatPrefill, setMiniChatPrefill] = useState("");
  const [miniChatPrefillPhoto, setMiniChatPrefillPhoto] = useState(null);
  const [showActiveChats, setShowActiveChats] = useState(false);
  const [planChip, setPlanChip] = useState(() => loadPlan());
  const [planChipHidden, setPlanChipHidden] = useState(false);
  const [chatTabFilter, setChatTabFilter] = useState("All");
  const [vendorChats, setVendorChats] = useState([]);
  const [rejectedPanel, setRejectedPanel] = useState(null); // { convo, vendors, serviceType, eventDetails } | null
  const [rejectedPanelLoading, setRejectedPanelLoading] = useState(false);
  const [rejectedQv, setRejectedQv] = useState(null); // vendor for quick-view side panel
  const [newlyAdded, setNewlyAdded] = useState(null); // 'compare' — drives fly-in animation
  const prevCompareLen  = useRef(compareSelected.length);
  const [path, setPath]     = useState(() => router.state.location.pathname);
  const [search, setSearch] = useState(() => router.state.location.search || "");
  const [decorDismissed, setDecorDismissed] = useState(() => {
    try { return sessionStorage.getItem("tendr_decor_tip_dismissed") === "1"; } catch { return false; }
  });

  // Track route changes in the SPA
  useEffect(() => {
    const unsub = router.subscribe((state) => {
      setPath(state.location.pathname);
      setSearch(state.location.search || "");
      setOpen(false);
      setLauncherOpen(false);
    });
    return unsub;
  }, []);

  // Auto-open launcher whenever a vendor is added to compare (gives immediate feedback)
  const prevCompareCountRef = useRef(compareSelected.length);
  useEffect(() => {
    if (compareSelected.length > prevCompareCountRef.current) {
      setLauncherOpen(true);
    }
    prevCompareCountRef.current = compareSelected.length;
  }, [compareSelected.length]);

  // Refresh plan chip when plan is confirmed/updated
  useEffect(() => {
    const refresh = () => setPlanChip(loadPlan());
    window.addEventListener("tendr:plan-confirmed", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("tendr:plan-confirmed", refresh); window.removeEventListener("storage", refresh); };
  }, []);

  // Hide FAB + chat when any drawer (WS cart, quick view) is open
  useEffect(() => {
    const h = () => setAnyDrawerOpen((window.__tendrDrawers?.size || 0) > 0);
    window.addEventListener('tendr:drawer', h);
    return () => window.removeEventListener('tendr:drawer', h);
  }, []);

  const showDecorChip = !decorDismissed &&
    path === "/listings" &&
    activeServiceType === "Decorator";

  // Fetch all active conversations (pending + approved, all types)
  const fetchVendorChats = useCallback(() => {
    if (!token || !user?._id) return;
    fetch(`${BASE_URL}/conversations`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then((r) => r.ok ? r.json() : { conversations: [] })
      .then((data) => {
        // Show vendor + concierge chats only — exclude support (MiniChatWidget creates support conversations)
        const active = (data.conversations || []).filter(
          (c) => c.chatType !== "support"
        );
        // Deduplicate only by exact conversationId — backend ensures one per customer per serviceType
        const seen = new Set();
        const deduped = active.filter((c) => {
          if (seen.has(String(c._id))) return false;
          seen.add(String(c._id));
          return true;
        });
        setVendorChats(deduped);
      })
      .catch(() => {});
  }, [token, user?._id]);

  useEffect(() => { fetchVendorChats(); }, [fetchVendorChats]);

  // Listen for VendorChatModal "back to active chats" event
  // Must be BEFORE any early returns to satisfy Rules of Hooks
  useEffect(() => {
    const handler = () => { fetchVendorChats(); setShowActiveChats(true); setChatTabFilter("All"); };
    document.addEventListener("tendr:open-active-chats", handler);
    return () => document.removeEventListener("tendr:open-active-chats", handler);
  }, [fetchVendorChats]);

  // Open support chat pre-filled with a plan summary (dispatched from OccasionDetail)
  useEffect(() => {
    const handler = (e) => {
      setMiniChatPrefill(e.detail?.message || "");
      setMiniChatPrefillPhoto(e.detail?.photo || null);
      setShowMiniChat(true);
      setOpen(false);
    };
    document.addEventListener("tendr:open-chat-with-plan", handler);
    return () => document.removeEventListener("tendr:open-chat-with-plan", handler);
  }, []);

  // Open Tendr Support MiniChatWidget (dispatched from ChatNudge "Need help")
  useEffect(() => {
    const handler = () => {
      setMiniChatPrefill("");
      setShowMiniChat(true);
      setOpen(false);
    };
    document.addEventListener("tendr:open-support", handler);
    return () => document.removeEventListener("tendr:open-support", handler);
  }, []);

  // Re-fetch chats when a new vendor conversation is created
  useEffect(() => {
    const handler = () => fetchVendorChats();
    window.addEventListener("tendr:chat-started", handler);
    return () => window.removeEventListener("tendr:chat-started", handler);
  }, [fetchVendorChats]);

  // Re-fetch (and clear) active chats when payment is confirmed by admin
  useEffect(() => {
    const handler = () => fetchVendorChats();
    window.addEventListener("tendr:payment-confirmed", handler);
    return () => window.removeEventListener("tendr:payment-confirmed", handler);
  }, [fetchVendorChats]);

  // Fly-in animation: auto-open launcher when Compare/Fun/Stationery icon first appears
  useEffect(() => {
    const prev = prevCompareLen.current;
    prevCompareLen.current = compareSelected.length;
    if (prev === 0 && compareSelected.length > 0) {
      setLauncherOpen(true);
      setNewlyAdded('compare');
      const t = setTimeout(() => setNewlyAdded(null), 600);
      return () => clearTimeout(t);
    }
  }, [compareSelected.length]);

  if (new URLSearchParams(search).get("standalone") === "1") return null;
  if (hideOnRoutes.some((r) => path === r || path.startsWith(r + "/"))) return null;
  if (path.endsWith("-hub")) return null;

  // The Plan-an-Occasion wizard has its own sticky bottom CTA bar (Back/Next/Skip) stacked
  // above the global mobile bottom nav — on mobile the chat button needs extra clearance here
  // only, so it stacks above that bar instead of overlapping or sitting under the bottom nav.
  const isOccasionWizard = path.startsWith("/occasions/") && path !== "/occasions";

  const handleSupport = () => {
    setOpen(false);
    setShowMiniChat(true); // opens MiniChatWidget with FAQ answers
  };

  const handleActiveChats = () => {
    setOpen(false);
    fetchVendorChats();
    setShowActiveChats(true);
    setChatTabFilter("All");
  };

  const handleVendorChatClick = (convo) => {
    setOpen(false);
    // openExistingChat marks the conversation read itself (see ChatContext)
    openExistingChat(convo._id, {
      _id: typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId,
      name: convo.vendorName || "Vendor",
      serviceType: convo.serviceType,
      approved: convo.chatApproved,
    });
  };


  const handleOpen = () => {
    // Always open the popup — user can resume minimized chat from inside.
    // Unlike the old localStorage-based scheme, just opening this list no
    // longer clears unread badges — only actually opening a conversation
    // (handleVendorChatClick / openExistingChat) does, since that's the
    // point where the messages are genuinely read.
    if (!open) fetchVendorChats();
    setOpen(!open);
  };

  return (
    <>
      {showPayPopup && (
        <>
          <div onClick={() => setShowPayPopup(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1300, backdropFilter: "blur(4px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "min(90vw,360px)", background: "#FFFCF5", borderRadius: 20, zIndex: 1301, padding: "28px 24px", boxShadow: "0 20px 60px rgba(0,0,0,0.25)", fontFamily: font, textAlign: "center" }}>
            <button className="tap-target" onClick={() => setShowPayPopup(false)} style={{ position: "absolute", top: 12, right: 12, width: 30, height: 30, borderRadius: "50%", border: "none", background: "rgba(155,116,80,0.12)", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font }}>×</button>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><PartyPopper size={36} color="#C47A2E" /></div>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: "#2C1A0E", margin: "0 0 8px" }}>Vendor added!</h3>
            <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 24px", lineHeight: 1.5 }}>Ready to confirm, or want to add more vendors first?</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={() => { setShowPayPopup(false); setShowPayHint(false); router.navigate("/booking/review"); }}
                style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#2C1A0E,#4A2810)", color: "#CCAB4A", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: font, boxShadow: "0 4px 14px rgba(44,26,14,0.3)" }}>
                Continue to Payment →
              </button>
              <button onClick={() => { setShowPayPopup(false); setShowPayHint(true); }}
                style={{ width: "100%", padding: "12px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.25)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                Book Other Things
              </button>
            </div>
          </div>
        </>
      )}
      {showMiniChat && <MiniChatWidget onClose={() => { setShowMiniChat(false); setMiniChatPrefill(""); setMiniChatPrefillPhoto(null); }} prefillMessage={miniChatPrefill} prefillPhoto={miniChatPrefillPhoto} />}

      {isCompareModalOpen && (
        <CompareModal
          open={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          vendors={compareSelected.filter(v => activeCompare.includes(v._id))}
        />
      )}

      {/* ── Active Chats panel — same size as VendorChatModal ── */}
      {showActiveChats && (
        <>
          <div onClick={() => { setShowActiveChats(false); setRejectedPanel(null); setRejectedPanelLoading(false); setRejectedQv(null); }} style={{ position: "fixed", inset: 0, zIndex: 100000, background: "rgba(0,0,0,0.38)", backdropFilter: "blur(2px)" }} />
          <div
            onClick={e => e.stopPropagation()}
            className="active-chats-modal"
            style={{
              position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
              zIndex: 100001, width: "min(94vw,660px)", height: "min(86vh,700px)",
              background: "#FFFCF5", borderRadius: 24,
              boxShadow: "0 32px 80px rgba(44,26,14,0.22)",
              border: "1.5px solid rgba(196,122,46,0.18)",
              display: "flex", flexDirection: "column", fontFamily: font, overflow: "hidden",
            }}
          >
            {/* Header */}
            <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1, fontSize: 15, fontWeight: 800, color: "#fff", display: "flex", alignItems: "center", gap: 8 }}><MessageCircle size={16} /> Active Chats</div>
              <button className="tap-target" onClick={() => { setShowActiveChats(false); setRejectedPanel(null); setRejectedPanelLoading(false); setRejectedQv(null); }} style={{ width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
            </div>

            {/* Service filter dropdown — shown only when 2+ Baat Karo-type chats exist */}
            {(() => {
              const ICONS = { "Baat Karo": "💬", "Gift Hampers": "🎁", "Occasions": "🎉" };
              const minimizedVendorId = chatState?.vendor?._id;
              const alreadyInList = vendorChats.some(c => {
                if (chatState?.conversationId && c._id?.toString() === chatState.conversationId?.toString()) return true;
                if (!minimizedVendorId) return false;
                const cvid = typeof c.vendorId === 'object' ? c.vendorId?._id : c.vendorId;
                return String(cvid) === String(minimizedVendorId);
              });
              const allChats = (!alreadyInList && chatState?.vendor)
                ? [{ _id: chatState.conversationId || `syn-${minimizedVendorId}`, vendorId: minimizedVendorId, vendorName: chatState.vendor.name, serviceType: chatState.vendor.serviceType, chatApproved: chatState.chatApproved ?? false, chatType: chatState.isConcierge ? "concierge" : "vendor", _synthetic: true }, ...vendorChats]
                : vendorChats;
              const serviceTypes = [...new Set(
                allChats
                  .filter(c => !(typeof c.vendorId === 'object' ? c.vendorId?._id : c.vendorId) && c.chatType !== 'concierge')
                  .map(c => c.serviceType || 'Baat Karo')
              )];
              if (serviceTypes.length < 2) return null;
              return (
                <div style={{ padding: "10px 16px 0" }}>
                  <select
                    value={chatTabFilter}
                    onChange={e => setChatTabFilter(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      borderRadius: 10,
                      border: "1.5px solid rgba(196,122,46,0.3)",
                      background: "#fffaf3",
                      color: "#2C1A0E",
                      fontSize: 13,
                      fontWeight: 600,
                      fontFamily: font,
                      cursor: "pointer",
                      outline: "none",
                    }}
                  >
                    <option value="All">All chats</option>
                    {serviceTypes.map(t => (
                      <option key={t} value={t}>{ICONS[t] || "💬"} {t}</option>
                    ))}
                  </select>
                </div>
              );
            })()}

            {/* Chat list */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px" }}>
              {(() => {
                // Merge minimized chat into list if not yet returned by API
                const minimizedVendorId = chatState?.vendor?._id;
                const alreadyInList = vendorChats.some(c => {
                  // Match by conversationId first (handles null-vendorId Baat Karo chats)
                  if (chatState?.conversationId && c._id?.toString() === chatState.conversationId?.toString()) return true;
                  if (!minimizedVendorId) return false;
                  const cvid = typeof c.vendorId === 'object' ? c.vendorId?._id : c.vendorId;
                  return String(cvid) === String(minimizedVendorId);
                });
                const allDisplayChats = (!alreadyInList && chatState?.vendor)
                  ? [{ _id: chatState.conversationId || `syn-${minimizedVendorId}`, vendorId: minimizedVendorId, vendorName: chatState.vendor.name, serviceType: chatState.vendor.serviceType, chatApproved: chatState.chatApproved ?? false, chatType: chatState.isConcierge ? "concierge" : "vendor", _synthetic: true }, ...vendorChats]
                  : vendorChats;
                const displayChats = chatTabFilter === "All"
                  ? allDisplayChats
                  : allDisplayChats.filter(c => {
                      const vid = typeof c.vendorId === 'object' ? c.vendorId?._id : c.vendorId;
                      if (vid || c.chatType === 'concierge') return true; // vendors & smart plan always visible
                      return (c.serviceType || 'Baat Karo') === chatTabFilter;
                    });
                if (displayChats.length === 0) return (
                  <div style={{ textAlign: "center", padding: "60px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><MessageCircle size={40} color="rgba(107, 58, 31, 0.5)" /></div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: "#2C1A0E", marginBottom: 6 }}>No active chats</div>
                    <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)" }}>Start a chat from any vendor profile.</div>
                  </div>
                );
                return (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {displayChats.map(convo => (
                    <div
                      key={convo._id}
                      onClick={() => {
                        if (convo.chatRejected) {
                          setRejectedPanel(null);
                          setRejectedPanelLoading(true);
                          fetch(`${BASE_URL}/conversations/${convo._id}/alternatives`, {
                            headers: { Authorization: `Bearer ${token}` },
                            credentials: "include",
                          })
                            .then(r => r.ok ? r.json() : { vendors: [], serviceType: convo.serviceType || '', eventDetails: {} })
                            .then(data => {
                              setRejectedPanel({ convo, vendors: data.vendors || [], serviceType: data.serviceType || convo.serviceType || '', eventDetails: data.eventDetails || {} });
                              setRejectedPanelLoading(false);
                            })
                            .catch(() => {
                              setRejectedPanel({ convo, vendors: [], serviceType: convo.serviceType || '', eventDetails: {} });
                              setRejectedPanelLoading(false);
                            });
                          return;
                        }
                        setShowActiveChats(false);
                        if (convo.chatType === "concierge" || convo.chatType === "support") {
                          openConciergeChat(convo._id, convo.chatType === "support" ? true : !!convo.chatApproved);
                          setTimeout(() => {
                            document.dispatchEvent(new CustomEvent("tendr:set-from-active-chats"));
                          }, 50);
                        } else if (convo._synthetic && String(convo._id).startsWith('syn-')) {
                          expandChat();
                        } else {
                          openExistingChat(convo._id, {
                            _id: typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId,
                            name: convo.vendorName || "Vendor",
                            serviceType: convo.serviceType,
                            approved: convo.chatApproved,
                            fromActiveChats: true,
                          });
                        }
                      }}
                      style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: convo.chatRejected ? "1.5px solid rgba(220,38,38,0.25)" : "1.5px solid rgba(196,122,46,0.15)", background: convo.chatRejected ? "rgba(254,242,242,0.7)" : "#fff", cursor: "pointer", transition: "background 0.15s" }}
                      onMouseEnter={e => (e.currentTarget.style.background = convo.chatRejected ? "rgba(254,226,226,0.9)" : "rgba(196,122,46,0.04)")}
                      onMouseLeave={e => (e.currentTarget.style.background = convo.chatRejected ? "rgba(254,242,242,0.7)" : "#fff")}
                    >
                      <div style={{ width: 44, height: 44, borderRadius: "50%", background: convo.chatRejected ? "linear-gradient(135deg,#dc2626,#ef4444)" : "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 17, fontWeight: 800, flexShrink: 0 }}>
                        {(() => { const vid = typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId; const nm = vid ? (convo.vendorName || "V") : (convo.serviceType || convo.vendorName || "V"); return nm[0]?.toUpperCase(); })()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {(() => { const vid = typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId; return vid ? (convo.vendorName || "Vendor") : (convo.serviceType || convo.vendorName || "Tendr Team"); })()}
                        </div>
                        <div style={{ fontSize: 12, color: convo.chatRejected ? "#dc2626" : "rgba(107, 58, 31, 0.7)" }}>
                          {convo.chatRejected ? "Vendor not available — see alternatives →" : (() => { const vid = typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId; return vid ? (convo.serviceType || "Chat") : "Tendr Team"; })()}
                        </div>
                      </div>
                      {convo.chatRejected ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                          <span style={{ fontSize: 10, fontWeight: 700, color: "#dc2626", background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.25)", borderRadius: 20, padding: "2px 8px" }}>Rejected</span>
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              fetch(`${BASE_URL}/conversations/${convo._id}/close`, {
                                method: "PATCH",
                                headers: { Authorization: `Bearer ${token}` },
                                credentials: "include",
                              }).catch(() => {});
                              setVendorChats(prev => prev.filter(c => c._id !== convo._id));
                            }}
                            title="Remove this chat"
                            style={{ width: 22, height: 22, borderRadius: "50%", background: "rgba(220,38,38,0.12)", border: "1px solid rgba(220,38,38,0.3)", color: "#dc2626", fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                          ><X size={11} /></button>
                        </div>
                      ) : convo.chatApproved ? (
                        <span style={{ fontSize: 11, fontWeight: 600, color: "#22c55e", flexShrink: 0 }}>Active →</span>
                      ) : (
                        <span style={{ fontSize: 10, fontWeight: 700, color: "#b45309", background: "rgba(180,83,9,0.08)", border: "1px solid rgba(180,83,9,0.2)", borderRadius: 20, padding: "2px 8px", flexShrink: 0 }}>Pending</span>
                      )}
                    </div>
                  ))}
                </div>
                );
              })()}
            </div>
          </div>
        </>
      )}

      {/* ── Rejected-chat alternatives panel ── */}
      {(rejectedPanel || rejectedPanelLoading) && (
        <>
          <div onClick={() => { setRejectedPanel(null); setRejectedPanelLoading(false); setRejectedQv(null); }} style={{ position: "fixed", inset: 0, zIndex: 100002, background: "rgba(0,0,0,0.42)", backdropFilter: "blur(2px)" }} />
          <div
            onClick={e => e.stopPropagation()}
            style={{
              position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
              zIndex: 100003, width: "min(94vw,600px)", maxHeight: "min(88vh,680px)",
              background: "#FFFCF5", borderRadius: 24,
              boxShadow: "0 32px 80px rgba(44,26,14,0.24)",
              border: "1.5px solid rgba(220,38,38,0.2)",
              display: "flex", flexDirection: "column", fontFamily: font, overflow: "hidden",
            }}
          >
            {/* Header */}
            <div style={{ background: "linear-gradient(135deg,#7f1d1d,#b91c1c)", padding: "16px 20px", display: "flex", alignItems: "center", gap: 12 }}>
              <Frown size={22} color="#fff" />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#fff" }}>Your vendor is busy</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>{rejectedPanel?.convo?.vendorName} is not available for your date</div>
              </div>
              <button className="tap-target" onClick={() => { setRejectedPanel(null); setRejectedPanelLoading(false); setRejectedQv(null); }} style={{ width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.25)", color: "#fff", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>
              {rejectedPanelLoading ? (
                <div style={{ textAlign: "center", padding: "48px 20px" }}>
                  <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}><Hourglass size={32} color="rgba(107, 58, 31, 0.6)" /></div>
                  <div style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)" }}>Finding perfect alternatives for you...</div>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", marginBottom: 4 }}>Below are perfect options for you</div>
                  <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", marginBottom: 18 }}>
                    These {rejectedPanel?.serviceType} vendors are available and match your needs.
                  </div>

                  {(!rejectedPanel?.vendors || rejectedPanel.vendors.length === 0) ? (
                    <div style={{ textAlign: "center", padding: "32px 20px", background: "rgba(196,122,46,0.06)", borderRadius: 16 }}>
                      <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><Search size={28} color="#C47A2E" /></div>
                      <div style={{ fontSize: 14, color: "#2C1A0E", fontWeight: 600, marginBottom: 4 }}>No alternatives found right now</div>
                      <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", marginBottom: 16 }}>Browse all vendors on the listings page</div>
                      <button
                        onClick={() => { setRejectedPanel(null); setRejectedPanelLoading(false); router.navigate(`/listings${rejectedPanel?.serviceType ? `?serviceType=${encodeURIComponent(rejectedPanel.serviceType)}` : ''}`); }}
                        style={{ padding: "10px 22px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: font }}
                      >See all vendors →</button>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
                        {rejectedPanel.vendors.map(v => {
                          const photo = (v.portfolioPhotos && v.portfolioPhotos[0]) || v.image || null;
                          const location = (v.locations && v.locations[0]) || v.city || '';
                          return (
                            <div
                              key={v._id}
                              style={{ display: "flex", gap: 14, padding: "14px", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.18)", background: "#fff", boxShadow: "0 2px 10px rgba(44,26,14,0.06)", cursor: "pointer", transition: "box-shadow 0.15s" }}
                              onMouseEnter={e => (e.currentTarget.style.boxShadow = "0 6px 20px rgba(196,122,46,0.18)")}
                              onMouseLeave={e => (e.currentTarget.style.boxShadow = "0 2px 10px rgba(44,26,14,0.06)")}
                              onClick={() => setRejectedQv(v)}
                            >
                              {photo ? (
                                <img src={photo} alt={v.name} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 12, flexShrink: 0 }} />
                              ) : (
                                <div style={{ width: 72, height: 72, borderRadius: 12, background: "linear-gradient(135deg,rgba(196,122,46,0.15),rgba(204,171,74,0.1))", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Store size={26} color="#C47A2E" /></div>
                              )}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>{v.name}</div>
                                  {v.isTopRated && <span style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", background: "rgba(196,122,46,0.1)", borderRadius: 8, padding: "1px 6px", display: "inline-flex", alignItems: "center", gap: 3 }}><Star size={10} /> Top Rated</span>}
                                </div>
                                <div style={{ fontSize: 12, color: "#C47A2E", fontWeight: 600, marginBottom: 3 }}>{v.serviceType}</div>
                                {location && <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginBottom: 3, display: "flex", alignItems: "center", gap: 4 }}><MapPin size={11} /> {location}</div>}
                                {v.startingPrice > 0 && <div style={{ fontSize: 12, color: "#6B3A1F" }}>From ₹{v.startingPrice.toLocaleString("en-IN")}</div>}
                              </div>
                              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
                                <button
                                  onClick={e => { e.stopPropagation(); setRejectedQv(v); }}
                                  style={{ padding: "7px 14px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}
                                >View →</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        onClick={() => { setRejectedPanel(null); setRejectedPanelLoading(false); router.navigate(`/listings${rejectedPanel?.serviceType ? `?serviceType=${encodeURIComponent(rejectedPanel.serviceType)}` : ''}`); }}
                        style={{ width: "100%", padding: "12px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "transparent", color: "#C47A2E", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: font }}
                      >See all {rejectedPanel?.serviceType} vendors →</button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Rejected vendor quick-view side panel ── */}
      {rejectedQv && (
        <>
          <div onClick={() => setRejectedQv(null)} style={{ position: "fixed", inset: 0, zIndex: 100004, background: "rgba(0,0,0,0.35)" }} />
          <div
            onClick={e => e.stopPropagation()}
            style={{
              position: "fixed", top: 0, right: 0, bottom: 0, zIndex: 100005,
              width: "min(92vw,420px)", background: "#FFFCF5",
              boxShadow: "-12px 0 48px rgba(44,26,14,0.2)",
              display: "flex", flexDirection: "column", fontFamily: font, overflowY: "auto",
            }}
          >
            {/* Vendor photo */}
            {(() => {
              const photo = (rejectedQv.portfolioPhotos && rejectedQv.portfolioPhotos[0]) || rejectedQv.image || null;
              return photo ? (
                <img src={photo} alt={rejectedQv.name} style={{ width: "100%", height: 200, objectFit: "cover", flexShrink: 0 }} />
              ) : (
                <div style={{ width: "100%", height: 200, background: "linear-gradient(135deg,rgba(196,122,46,0.15),rgba(204,171,74,0.1))", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Store size={52} color="#C47A2E" /></div>
              );
            })()}

            <button className="tap-target" onClick={() => setRejectedQv(null)} style={{ position: "absolute", top: 14, right: 14, width: 32, height: 32, borderRadius: "50%", background: "rgba(0,0,0,0.5)", border: "none", color: "#fff", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>

            <div style={{ padding: "20px 20px 28px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 6 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "#2C1A0E", marginBottom: 2 }}>{rejectedQv.name}</div>
                  <div style={{ fontSize: 13, color: "#C47A2E", fontWeight: 600 }}>{rejectedQv.serviceType}</div>
                </div>
                {rejectedQv.isTopRated && (
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", background: "rgba(196,122,46,0.1)", border: "1px solid rgba(196,122,46,0.25)", borderRadius: 10, padding: "3px 9px", display: "inline-flex", alignItems: "center", gap: 4 }}><Star size={11} /> Top Rated</span>
                )}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14, marginBottom: 20 }}>
                {((rejectedQv.locations && rejectedQv.locations[0]) || rejectedQv.city) && (
                  <div style={{ fontSize: 13, color: "#6B3A1F", background: "rgba(196,122,46,0.08)", borderRadius: 8, padding: "5px 10px", display: "flex", alignItems: "center", gap: 5 }}><MapPin size={13} /> {(rejectedQv.locations && rejectedQv.locations[0]) || rejectedQv.city}</div>
                )}
                {rejectedQv.startingPrice > 0 && (
                  <div style={{ fontSize: 13, color: "#6B3A1F", background: "rgba(196,122,46,0.08)", borderRadius: 8, padding: "5px 10px", display: "flex", alignItems: "center", gap: 5 }}><IndianRupee size={13} /> From {rejectedQv.startingPrice.toLocaleString("en-IN")}</div>
                )}
                {rejectedQv.yearsOfExperience > 0 && (
                  <div style={{ fontSize: 13, color: "#6B3A1F", background: "rgba(196,122,46,0.08)", borderRadius: 8, padding: "5px 10px", display: "flex", alignItems: "center", gap: 5 }}><Trophy size={13} /> {rejectedQv.yearsOfExperience}+ yrs exp</div>
                )}
                {rejectedQv.avgReviewScore > 0 && (
                  <div style={{ fontSize: 13, color: "#6B3A1F", background: "rgba(196,122,46,0.08)", borderRadius: 8, padding: "5px 10px", display: "flex", alignItems: "center", gap: 5 }}><Star size={13} /> {rejectedQv.avgReviewScore.toFixed(1)} rating</div>
                )}
              </div>

              <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginBottom: 20, lineHeight: 1.6, display: "flex", alignItems: "center", gap: 5 }}>
                <Zap size={13} /> Responds in ~3 hours · Free consultation available
              </div>

              <button
                onClick={() => {
                  setRejectedQv(null);
                  setRejectedPanel(null);
                  setRejectedPanelLoading(false);
                  setShowActiveChats(false);
                  // Navigate to vendor profile
                  router.navigate(`/vendor/${rejectedQv._id}`);
                }}
                className="btn-primary"
                style={{ width: "100%", padding: "13px", fontSize: 15, fontFamily: font, marginBottom: 10 }}
              >
                Send Chat Request →
              </button>
              <button
                onClick={() => setRejectedQv(null)}
                style={{ width: "100%", padding: "11px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "transparent", color: "#C47A2E", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: font }}
              >← Back to alternatives</button>
            </div>
          </div>
        </>
      )}

      {/* Hide all floating UI when a cart drawer or quick-view panel is open on mobile */}
      {anyDrawerOpen ? null : <>

      {/* Decor Finder chip — above View Chats on Decorator listings */}
      {/* Decor Finder chip disabled
      {showDecorChip && (
        <div style={{
          position: "fixed", bottom: 84, right: 20, zIndex: 900,
          background: "#fff", borderRadius: 14, padding: "10px 14px",
          boxShadow: "0 6px 24px rgba(44,26,14,0.14)",
          border: "1.5px solid rgba(196,122,46,0.2)",
          maxWidth: 240, fontFamily: font,
          animation: "chatPop 0.2s cubic-bezier(0.4,0,0.2,1)",
        }}>
          <button
            onClick={() => { setDecorDismissed(true); try { sessionStorage.setItem("tendr_decor_tip_dismissed", "1"); } catch {} }}
            style={{ position: "absolute", top: 6, right: 8, background: "none", border: "none", fontSize: 12, color: "#bbb", cursor: "pointer", lineHeight: 1 }}>✕</button>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "#2C1A0E", lineHeight: 1.4, marginRight: 14 }}>
            🎨 Not sure what décor you want?
          </div>
          <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", margin: "3px 0 8px", lineHeight: 1.4 }}>
            Answer 5 questions → get your perfect theme
          </div>
          <button
            onClick={() => { setDecorDismissed(true); try { sessionStorage.setItem("tendr_decor_tip_dismissed", "1"); } catch {}; router.navigate("/decor-finder"); }}
            style={{ width: "100%", padding: "7px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
            Try Decor Finder →
          </button>
        </div>
      )}
      */}

      {/* ── Backdrop: closes launcher + compare popup on outside tap ── */}
      {(compareOpen || launcherOpen) && (
        <div onClick={() => { setCompareOpen(false); setLauncherOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 99993 }} />
      )}

      {/* ── Compare popup (unchanged) ── */}
      {(compareSelected.length > 0 || Object.keys(finalisedVendors).length > 0) && (
        <>
          {/* Compare popup — category dropdown + per-vendor Add/Remove toggle */}
          {compareOpen && (
            <div className="mobile-compare-popup" style={{ position: "fixed", bottom: 190, right: 12, zIndex: 99996, background: "#FFFCF5", borderRadius: 16, boxShadow: "0 10px 40px rgba(196,122,46,0.22)", border: "1.5px solid rgba(196,122,46,0.18)", padding: "12px", minWidth: 280, maxWidth: 320, fontFamily: font, animation: "chatPop 0.18s ease" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.07em", padding: "2px 8px 10px", display: "flex", alignItems: "center", gap: 4 }}><Scale size={11} /> Compare Vendors</div>
              {compareSelected.length === 0 ? (
                <div style={{ padding: "8px 8px 4px", fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5 }}>Chat with or save vendors to build your compare list.</div>
              ) : (
                <>
                  <div style={{ padding: "0 8px 10px" }}>
                    <select
                      value={compareCategory}
                      onChange={e => { setCompareCategory(e.target.value); setActiveCompare([]); }}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: compareCategory ? "#2C1A0E" : "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, fontFamily: font, cursor: "pointer", outline: "none" }}>
                      <option value="">Select a category</option>
                      {[...new Set(compareSelected.map(v => v.serviceType || "Other"))].map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  {compareCategory && (() => {
                    const vendorsInCat = compareSelected.filter(v => (v.serviceType || "Other") === compareCategory);
                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "0 8px" }}>
                        {vendorsInCat.map(v => {
                          const isActive = activeCompare.includes(v._id);
                          return (
                            <div key={v._id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name || "Vendor"}</div>
                                <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>{v.city || ""}</div>
                              </div>
                              <button
                                onClick={() => setActiveCompare(prev => isActive ? prev.filter(id => id !== v._id) : [...prev, v._id])}
                                style={{ flexShrink: 0, padding: "4px 10px", borderRadius: 8, border: `1.5px solid ${isActive ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: isActive ? "rgba(196,122,46,0.1)" : "transparent", color: isActive ? "#C47A2E" : "rgba(107, 58, 31, 0.7)", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
                                {isActive ? <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}><Check size={11} /> Added</span> : "Add"}
                              </button>
                              <button
                                onClick={() => { dispatch(removeVendorFromCompare(v._id)); setActiveCompare(prev => prev.filter(id => id !== v._id)); }}
                                style={{ flexShrink: 0, width: 28, height: 28, borderRadius: "50%", border: "1.5px solid rgba(192,57,43,0.25)", background: "rgba(192,57,43,0.06)", color: "#c0392b", fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <X size={13} />
                              </button>
                            </div>
                          );
                        })}
                        {activeCompare.length >= 1 && (
                          <button
                            onClick={() => { setCompareOpen(false); setIsCompareModalOpen(true); }}
                            style={{ marginTop: 6, width: "100%", padding: "10px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 3px 10px rgba(196,122,46,0.3)" }}>
                            Show Comparison ({activeCompare.length}) →
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          )}
          {/* ── Launcher stack — expands upward when launcher is tapped ── */}
          {launcherOpen && (
            <div className="launcher-stack">
              {compareSelected.length > 0 && (
                <div className={`launcher-compare-btn${newlyAdded === 'compare' ? ' lstack-new-item' : ''}`} style={{ position: "relative" }}>
                  <button className="lstack-btn btn-primary btn-pill" onClick={() => { setLauncherOpen(false); const opening = !compareOpen; setCompareOpen(v => !v); if (opening) { setCompareCategory(""); setActiveCompare([]); } }}
                    title="Compare Vendors"
                    style={{ position: "relative", width: 44, height: 44, boxShadow: "0 4px 14px rgba(196,122,46,0.4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                    <span style={{ position: "absolute", top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, background: "#2C1A0E", color: "#CCAB4A", fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px", border: "2px solid #fff" }}>{compareSelected.length}</span>
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); dispatch(clearVendorCompare()); setCompareOpen(false); setCompareCategory(""); setActiveCompare([]); }}
                    style={{ position: "absolute", top: -4, left: -4, width: 18, height: 18, borderRadius: "50%", border: "2px solid #fff", background: "#c0392b", color: "#fff", fontSize: 9, fontWeight: 900, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1, padding: 0, lineHeight: 1 }}><X size={10} /></button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ── Launcher FAB — compare cluster, shown on both mobile and desktop ── */}
      {compareSelected.length > 0 && (
        <button
          className="launcher-fab"
          onClick={() => { setCompareCategory(""); setActiveCompare([]); setCompareOpen(v => !v); setLauncherOpen(false); }}
          aria-label="Open compare tray"
          title="Compare Vendors"
        >
          <img src={tendrLogo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%", display: "block" }} />
          <span className="launcher-badge">{compareSelected.length}</span>
        </button>
      )}

      {/* ── Chat-row-left: Pay FAB — horizontal row to the left of chat button ── */}
      {(() => {
        const hasLocalPay = path !== "/booking/review" && Object.keys(finalisedVendors).length > 0;
        const hasBackendPrice = vendorChats.some(c => (c.vendorPrice?.amount > 0) && c.chatApproved);
        const myOrderFinalised = path !== "/booking/review" && !!localStorage.getItem('tendr:my-order-finalised');
        const showPay = hasLocalPay || (path !== "/booking/review" && hasBackendPrice) || myOrderFinalised;
        return (showPay && (
          <div className="chat-row-left">
            {showPay && (
              <div style={{ position: "relative", flexShrink: 0 }}>
                {/* Hint callout shown after "Book Other Things" */}
                {showPayHint && (
                  <div style={{
                    position: "absolute", bottom: "calc(100% + 10px)", right: 0,
                    background: "#2C1A0E", color: "#CCAB4A", borderRadius: 10,
                    padding: "10px 14px", width: 190, boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
                    fontFamily: font, fontSize: 12, fontWeight: 600, lineHeight: 1.5,
                    zIndex: 1400, textAlign: "left",
                  }}>
                    <button
                      onClick={() => setShowPayHint(false)}
                      style={{ position: "absolute", top: 6, right: 8, background: "none", border: "none", color: "rgba(204,171,74,0.5)", fontSize: 13, cursor: "pointer", lineHeight: 1, padding: 0 }}
                    >×</button>
                    👆 Tap <strong>Pay</strong> here when you're ready to confirm your booking.
                    {/* Downward arrow */}
                    <div style={{ position: "absolute", bottom: -7, right: 18, width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: "7px solid #2C1A0E" }} />
                  </div>
                )}
                <button
                  onClick={() => {
                    if (!Object.keys(finalisedVendors).length && hasBackendPrice) {
                      vendorChats
                        .filter(c => (c.vendorPrice?.amount > 0) && c.chatApproved)
                        .forEach(c => {
                          const vid = typeof c.vendorId === 'object' ? c.vendorId?._id : c.vendorId;
                          dispatch(setFinalisedVendor({ _id: vid || null, name: c.vendorName || "Tendr Team", serviceType: c.serviceType, primaryService: c.serviceType }));
                        });
                    }
                    setShowPayHint(false);
                    setShowPayPopup(true);
                  }}
                  title="Review & Pay"
                  style={{ position: "relative", borderRadius: 100, padding: "0 16px", height: 44, width: "auto", minWidth: 54, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 900, color: "#CCAB4A", background: "linear-gradient(135deg,#2C1A0E,#4A2810)", boxShadow: "0 4px 14px rgba(44,26,14,0.35)", fontFamily: font,
                    ...(showPayHint ? { outline: "2.5px solid #CCAB4A", outlineOffset: 2 } : {}),
                  }}
                  onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-3px) scale(1.04)"; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0) scale(1)"; }}
                >
                  Pay
                </button>
              </div>
            )}
        </div>
        ));
      })()}

      {/* Floating button */}
      <button
        onClick={handleOpen}
        aria-label="Chat"
        className={`floating-chat-btn btn-primary btn-pill${isOccasionWizard ? " floating-chat-btn-wizard" : ""}`}
        style={{
          position: "fixed",
          bottom: "calc(22px + env(safe-area-inset-bottom, 0px))",
          right: 20,
          zIndex: 900,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          fontFamily: font,
          boxShadow: "0 6px 24px rgba(196,122,46,0.5)",
          transition: "transform 0.2s, box-shadow 0.2s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-3px) scale(1.04)";
          e.currentTarget.style.boxShadow = "0 10px 30px rgba(196,122,46,0.6)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0) scale(1)";
          e.currentTarget.style.boxShadow = "0 6px 24px rgba(196,122,46,0.5)";
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="chat-btn-text">CHAT</span>
        {/* Minimized vendor chat indicator */}
        {hasMinimizedChat && (
          <span style={{
            position: "absolute",
            top: -5,
            right: -5,
            minWidth: 20,
            height: 20,
            borderRadius: "50%",
            background: "#22c55e",
            color: "#fff",
            fontSize: 10,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "2.5px solid #fff",
            animation: "chat-pulse 1.4s infinite",
          }}>
            <MessageCircle size={11} />
          </span>
        )}
        {!hasMinimizedChat && totalUnread > 0 && (
          <span style={{
            position: "absolute",
            top: -6,
            right: -6,
            minWidth: 20,
            height: 20,
            borderRadius: "50%",
            background: "#ef4444",
            color: "#fff",
            fontSize: 10,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "2.5px solid #fff",
            padding: "0 4px",
            animation: "unseen-pulse 1.2s ease-in-out infinite",
          }}>
            {totalUnread > 9 ? "9+" : totalUnread}
          </span>
        )}
      </button>
      <style>{`
        .floating-chat-btn {
          padding: 13px 18px;
          bottom: calc(22px + env(safe-area-inset-bottom, 0px));
          right: 20px;
        }
        /* My Event chip — desktop only */
        @media (max-width: 768px) { .me-chip-wrap { display: none !important; } }
        .chat-btn-text { font-size: 11px; font-weight: 800; letter-spacing: 0.1em; font-family: monospace; }
        .chat-popup { animation: chatPop 0.18s cubic-bezier(0.4,0,0.2,1); }
        @keyframes chatPop {
          from { opacity: 0; transform: scale(0.92) translateY(10px); }
          to   { opacity: 1; transform: scale(1)    translateY(0); }
        }
        @keyframes chat-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.18); }
        }
        @keyframes unseen-pulse {
          0%   { transform: scale(1);    box-shadow: 0 0 0 0 rgba(239,68,68,0.7); }
          50%  { transform: scale(1.15); box-shadow: 0 0 0 6px rgba(239,68,68,0); }
          100% { transform: scale(1);    box-shadow: 0 0 0 0 rgba(239,68,68,0); }
        }
        @keyframes lstack-pop {
          from { opacity: 0; transform: translateY(10px) scale(0.9); }
          to   { opacity: 1; transform: translateY(0)    scale(1); }
        }
        @keyframes lstack-fly-in {
          0%   { opacity: 0; transform: translateY(80px) scale(0.3); }
          60%  { opacity: 1; transform: translateY(-10px) scale(1.15); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .lstack-new-item { animation: lstack-fly-in 0.48s cubic-bezier(0.34,1.56,0.64,1) forwards !important; }
        .vendor-cluster-desktop { display: none !important; }
        .mobile-saved-popup { display: block; }
        .mobile-compare-popup { display: block; }

        /* ── Launcher FAB — sits one row above the shared glass launcher (150px) ── */
        .launcher-fab {
          position: fixed;
          bottom: calc(210px + env(safe-area-inset-bottom, 0px));
          right: 20px;
          z-index: 99995;
          width: 50px; height: 50px;
          border-radius: 50%;
          border: none; padding: 0;
          cursor: pointer;
          overflow: hidden;
          box-shadow: 0 6px 24px rgba(44,26,14,0.45);
          transition: transform 0.2s, box-shadow 0.2s;
          display: flex; align-items: center; justify-content: center;
        }
        .launcher-fab:hover { transform: translateY(-3px) scale(1.05); box-shadow: 0 10px 30px rgba(44,26,14,0.55); }
        .launcher-badge {
          position: absolute; top: -4px; right: -4px;
          min-width: 18px; height: 18px; border-radius: 9px;
          background: #C47A2E; color: #fff;
          font-size: 10px; font-weight: 900; font-family: 'Outfit', sans-serif;
          display: flex; align-items: center; justify-content: center;
          padding: 0 4px; border: 2px solid #fff;
        }

        /* ── Launcher stack (expands upward from launcher) ── */
        .launcher-stack {
          position: fixed;
          bottom: calc(270px + env(safe-area-inset-bottom, 0px));
          right: 20px;
          z-index: 99995;
          display: flex; flex-direction: column; gap: 8px; align-items: flex-end;
        }
        .launcher-stack > * { animation: lstack-pop 0.18s ease forwards; }
        .launcher-stack > *:nth-child(1) { animation-delay: 0s; }
        .launcher-stack > *:nth-child(2) { animation-delay: 0.05s; }
        .launcher-stack > *:nth-child(3) { animation-delay: 0.10s; }
        .launcher-stack > *:nth-child(4) { animation-delay: 0.15s; }
        .launcher-stack > *:nth-child(5) { animation-delay: 0.20s; }
        .lstack-btn { display: flex !important; }
        /* Saved + Compare hidden on desktop ≥1024px (handled by sidebar) */
        @media (min-width: 1024px) { .launcher-saved-btn, .launcher-compare-btn { display: none !important; } }
        /* Desktop: slightly larger stack buttons */
        @media (min-width: 768px) { .lstack-btn { width: 54px !important; height: 54px !important; } }

        /* ── Chat-row-left: Pay + Gift to the LEFT of chat button ── */
        .chat-row-left {
          position: fixed;
          bottom: calc(22px + env(safe-area-inset-bottom, 0px));
          right: 168px;
          z-index: 900;
          display: flex; flex-direction: row; gap: 8px; align-items: center;
        }

        @media (max-width: 767px) {
          .floating-chat-btn {
            bottom: calc(80px + env(safe-area-inset-bottom, 0px)) !important;
            right: 14px !important;
            padding: 10px !important;
            width: 44px !important;
            height: 44px !important;
          }
          .floating-chat-btn svg { width: 17px !important; height: 17px !important; }
          /* Clears both the global bottom nav AND the wizard's own step-footer bar */
          .floating-chat-btn-wizard {
            bottom: calc(140px + env(safe-area-inset-bottom, 0px)) !important;
          }
          .chat-btn-text { display: none; }
          .launcher-fab {
            bottom: calc(210px + env(safe-area-inset-bottom, 0px)) !important;
            right: 14px !important;
            width: 44px !important; height: 44px !important;
          }
          .launcher-stack {
            bottom: calc(262px + env(safe-area-inset-bottom, 0px)) !important;
            right: 14px !important;
          }
          .chat-row-left {
            bottom: calc(80px + env(safe-area-inset-bottom, 0px)) !important;
            right: 72px !important;
          }
          .chat-popup-row {
            right: 76px !important;
            bottom: calc(80px + env(safe-area-inset-bottom, 0px)) !important;
            flex-wrap: wrap !important;
            max-width: calc(100vw - 90px) !important;
            justify-content: flex-end !important;
          }
          .mobile-saved-popup, .mobile-compare-popup {
            bottom: calc(260px + env(safe-area-inset-bottom, 0px)) !important;
            right: 12px !important;
            left: 12px !important;
            max-width: unset !important;
          }
          .active-chats-modal {
            top: calc(50% - 36px) !important;
            height: min(78vh, 640px) !important;
          }
        }
      `}</style>

      {/* Popup — horizontal row to the LEFT of the chat button */}
      {open && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 899 }} onClick={() => setOpen(false)} />
          <div
            className="chat-popup-row"
            style={{
              position: "fixed",
              bottom: "calc(22px + env(safe-area-inset-bottom, 0px))",
              right: 145,
              zIndex: 901,
              display: "flex",
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
              animation: "chatPop 0.18s cubic-bezier(0.4,0,0.2,1)",
              fontFamily: font,
            }}
          >
            {/* Resume minimized chat chip */}
            {hasMinimizedChat && chatState?.vendor && (
              <button
                onClick={() => { setOpen(false); expandChat(); }}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 13px", borderRadius: 12, border: "1.5px solid rgba(21,128,61,0.3)", background: "rgba(21,128,61,0.06)", boxShadow: "0 4px 14px rgba(21,128,61,0.12)", cursor: "pointer", textAlign: "left", fontFamily: font, whiteSpace: "nowrap" }}
                onMouseEnter={e => (e.currentTarget.style.background = "rgba(21,128,61,0.1)")}
                onMouseLeave={e => (e.currentTarget.style.background = "rgba(21,128,61,0.06)")}
              >
                <span style={{ fontSize: 16, flexShrink: 0, display: "flex" }}><MessageCircle size={16} color="#15803d" /></span>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#15803d" }}>Resume</div>
                  <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", maxWidth: 80, overflow: "hidden", textOverflow: "ellipsis" }}>{chatState.vendor.name || "Chat"}</div>
                </div>
              </button>
            )}

            {/* Active Chats chip */}
            <button
              onClick={handleActiveChats}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 13px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.18)", background: "#FFFCF5", boxShadow: "0 4px 16px rgba(44,26,14,0.12)", cursor: "pointer", textAlign: "left", fontFamily: font, whiteSpace: "nowrap" }}
              onMouseEnter={e => (e.currentTarget.style.background = "rgba(196,122,46,0.06)")}
              onMouseLeave={e => (e.currentTarget.style.background = "#FFFCF5")}
            >
              <span style={{ fontSize: 16, flexShrink: 0, display: "flex" }}><MessageCircle size={16} color="#C47A2E" /></span>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>Active Chats</span>
                  {vendorChats.length > 0 && (
                    <span style={{ fontSize: 9, fontWeight: 800, background: "#22c55e", color: "#fff", borderRadius: 100, padding: "1px 5px" }}>{vendorChats.length}</span>
                  )}
                </div>
                <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>Vendors · Concierge</div>
              </div>
            </button>

            {/* Tendr Support chip */}
            <button
              onClick={handleSupport}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 13px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.18)", background: "#FFFCF5", boxShadow: "0 4px 16px rgba(44,26,14,0.12)", cursor: "pointer", textAlign: "left", fontFamily: font, whiteSpace: "nowrap" }}
              onMouseEnter={e => (e.currentTarget.style.background = "rgba(196,122,46,0.06)")}
              onMouseLeave={e => (e.currentTarget.style.background = "#FFFCF5")}
            >
              <span style={{ fontSize: 16, flexShrink: 0, display: "flex" }}><Handshake size={16} color="#C47A2E" /></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>Tendr Support</div>
                <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>Help · FAQ</div>
              </div>
            </button>
          </div>
        </>
      )}
      </> /* end hide-when-drawer-open */}
    </>
  );
}