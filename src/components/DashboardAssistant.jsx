/**
 * DashboardAssistant
 * - Floating trigger button stacked directly above the chat button, bottom-right
 * - Opens a panel centered on screen with:
 *   1. Tour — re-runs the guided dashboard tour
 *   2. Bot  — Q&A about the dashboard with clickable action links
 * - Generic: pass `faq`/`quickQuestions`/`title`/`subtitle`/`greeting` to reuse
 *   this on a different dashboard (see vendor/Dashboard.jsx's category-aware
 *   instance) instead of hardcoding the customer-only content below.
 */
import { useState, useRef, useEffect } from "react";
import { Map, MessageCircle } from "lucide-react";

const F    = "'Outfit', sans-serif";
const GOLD = "#C47A2E";
const INK  = "#2C1A0E";

const PersonIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20.5v-1a7.5 7.5 0 0 1 16 0v1" />
  </svg>
);

// ── Customer FAQ knowledge base (default) ───────────────────────────────────
const FAQ = [
  {
    q: ["where are my events", "find my booking", "see my bookings", "my events", "where is my event"],
    a: "Your events live in the **All** tab — scroll down past the quick-links. Each card shows the event name, date, vendor list and current status.",
    action: { label: "Go to All tab", tab: "All" },
  },
  {
    q: ["upcoming event", "confirmed booking", "what is upcoming", "upcoming tab"],
    a: "**Upcoming** shows events that are fully confirmed and paid — your slot is locked in with your vendors.",
    action: { label: "Show Upcoming", tab: "Upcoming" },
  },
  {
    q: ["ongoing", "planning in progress", "what is ongoing", "draft", "submitted"],
    a: "**Ongoing** events are ones where you've chatted with vendors but haven't paid yet. Your plan is being reviewed by the Tendr team.",
    action: { label: "Show Ongoing", tab: "Ongoing" },
  },
  {
    q: ["completed events", "past events", "finished events"],
    a: "**Completed** shows events that are done. You can download invoices, timelines and memories from each completed card.",
    action: { label: "Show Completed", tab: "Completed" },
  },
  {
    q: ["cancelled", "cancel my booking", "how to cancel", "cancelled events"],
    a: "**Cancelled** events appear here. To cancel an active booking, open the event card and tap 'Cancel Booking'. You'll be asked for a reason.",
    action: { label: "Show Cancelled", tab: "Cancelled" },
  },
  {
    q: ["chat", "talk to vendor", "message vendor", "vendor chat", "chats tab", "open chats", "my chats"],
    a: "The **Chats** tab shows all your vendor conversations. Pending chats (awaiting Tendr approval) appear with an ⏰ badge. Once approved, you can message directly.",
    action: { label: "Go to Chats", tab: "Chats" },
  },
  {
    q: ["gift hamper", "gift hampers", "my gift order", "hamper order"],
    a: "**Gift Hampers** tab shows any hamper orders you've placed. You can track delivery status and download a receipt from here.",
    action: { label: "Show Gift Hampers", tab: "Gift Hampers" },
  },
  {
    q: ["pay", "payment", "how to pay", "pay button", "proceed to payment"],
    a: "After chatting with a vendor, tap **Finalise Vendor** in the chat. Then tap the gold **Pay** button (bottom-right of screen) → **Continue to Payment** to review and confirm your booking.",
    action: { label: "Go to Booking Review", href: "/booking/review" },
  },
  {
    q: ["finalise vendor", "finalize vendor", "confirm vendor", "lock vendor", "select vendor"],
    a: "Open the chat with your vendor → once pricing is agreed → tap **Finalise Vendor** (button inside the chat). This locks the vendor's slot for 2 hours while you complete payment.",
  },
  {
    q: ["invoice", "download invoice", "get invoice", "pdf invoice", "billing"],
    a: "On any **Completed** event card, tap the 📄 **Invoice** button to download a PDF invoice for that booking.",
    action: { label: "Show Completed", tab: "Completed" },
  },
  {
    q: ["referral", "referral code", "discount code", "refer a friend", "earn discount"],
    a: "Your **referral code** appears on the dashboard after your first paid booking. Share it with friends — they get a discount and you earn credit.",
  },
  {
    q: ["checklist", "event checklist", "what to do before event", "to-do list", "preparation"],
    a: "Each event card has a **Checklist** section — click it to expand pre-event tasks specific to your event type (guest count, outfit, vendor payments, etc.).",
  },
  {
    q: ["add vendor", "book another vendor", "add more vendors", "book more"],
    a: "Go to **Listings** to browse vendors by category. Chat with them and finalise — they'll be added to your booking alongside existing vendors.",
    action: { label: "Browse Vendors", href: "/listings" },
  },
  {
    q: ["change date", "change event date", "update event details", "edit event", "change event"],
    a: "Open the event card → tap **Request Change** to submit a date or detail change. The Tendr team will confirm availability and update your booking.",
  },
  {
    q: ["event plan pdf", "download plan", "event details pdf", "share plan"],
    a: "On any event card, tap **Download Plan PDF** to get a full PDF with your event details, vendor list and budget breakdown.",
  },
  {
    q: ["timeline", "event timeline", "schedule of events", "day schedule"],
    a: "On a **Confirmed/Upcoming** event card, tap **Timeline PDF** to download a day-of schedule with your vendors' arrival times.",
    action: { label: "Show Upcoming", tab: "Upcoming" },
  },
  {
    q: ["invitation", "invite pdf", "event invitation", "e-invite", "rsvp", "guest list"],
    a: "For a live RSVP link guests can respond to directly, create one under **Tools → Guest List & Invites**. Prefer a printable keepsake? Tap the **Invitation** button on your event card for a PDF instead.",
    action: { label: "Create an Invite", tab: "Guest List" },
  },
  {
    q: ["help", "support", "contact tendr", "talk to team", "need help"],
    a: "Tap the 💬 **chat button** (bottom-right) → **Talk to Tendr Team** to reach us directly. We're available daily.",
  },
  {
    q: ["book new event", "start new event", "create event", "new booking", "plan event"],
    a: "Tap **Plan New Event** on the dashboard or go to the homepage and select your event type to start a fresh plan.",
    action: { label: "Plan New Event", href: "/" },
  },
  {
    q: ["shortlist", "saved vendors", "compare vendors"],
    a: "Vendors you've shortlisted or added to compare appear in the floating Compare tray. Tap the compare icon in the bottom bar to view them side by side.",
  },
  {
    q: ["status", "what does status mean", "planning in progress", "confirmed upcoming"],
    a: "**Planning in Progress** = chat submitted, waiting for Tendr review. **Confirmed — Upcoming** = paid and locked. **Completed** = event is done. **Cancelled** = booking cancelled.",
  },
];

const DEFAULT_QUICK = [
  "Where are my events?",
  "How do I pay?",
  "How to finalise a vendor?",
  "How do I cancel a booking?",
  "Where are my chats?",
  "How to download invoice?",
];

function findAnswer(input, faq) {
  const q = input.toLowerCase().trim();
  for (const item of faq) {
    if (item.q.some(k => q.includes(k) || k.includes(q.split(" ")[0]))) return item;
  }
  // Partial word match fallback
  const words = q.split(/\s+/).filter(w => w.length > 3);
  for (const word of words) {
    for (const item of faq) {
      if (item.q.some(k => k.includes(word))) return item;
    }
  }
  return null;
}

function renderAnswer(text) {
  // Bold **text**
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return parts.map((p, i) =>
    i % 2 === 1
      ? <strong key={i} style={{ color: INK }}>{p}</strong>
      : <span key={i}>{p}</span>
  );
}

// ── Vendor dashboard FAQ/quick-questions builders ───────────────────────────
// Wording adapts to the vendor's own category via vendor/Dashboard.jsx's
// TYPE_CONFIG (term/terms — "Gig"/"Order"/"Shoot" etc. — and invLabel —
// "Equipment"/"Kit"/"Inventory"/"Gear"), the same vocabulary already used
// across that dashboard, so a DJ and a Decorator each read the answer in
// their own terms instead of one generic word for everyone.
export function buildVendorFaq(typeConfig) {
  const term    = typeConfig?.term    || "Booking";
  const terms   = typeConfig?.terms   || "Bookings";
  const invLabel = typeConfig?.invLabel || "Inventory";
  const t  = terms.toLowerCase();
  const ts = term.toLowerCase();
  const inv = invLabel.toLowerCase();
  return [
    {
      q: ["where are my bookings", "find my booking", `my ${t}`, "my orders", "my gigs", "my shoots", "where is my order"],
      a: `Your ${t} live in the **My Work** tab — every ${ts}, split by how it reached you (Tendr, your shared profile, or logged by hand), with clients and reviews alongside.`,
      action: { label: "Go to My Work", tab: "work" },
    },
    {
      q: ["send a quote", "how to quote", "create invoice", "send invoice", "payment reminder"],
      a: `Open the ${ts} from **My Work** → you can send a quote, an invoice, or a payment reminder right from that card.`,
      action: { label: "Go to My Work", tab: "work" },
    },
    {
      q: ["money", "earnings", "how much have i earned", "profit", "p&l", "expenses", "collected", "pending payment"],
      a: "The **Money** tab shows your P&L by month, collected vs pending amounts, expense tracking, profit, and your 12-month volume trend.",
      action: { label: "Go to Money", tab: "money" },
    },
    {
      q: [`${inv}`, "equipment", "track my stock", "add inventory", "service alert", "needs repair"],
      a: `Track your ${inv} in the **${typeConfig?.invLabel || "Inventory"}** tab — log quantities and condition, and get alerts when something needs service or repair.`,
      action: { label: `Go to ${typeConfig?.invLabel || "Inventory"}`, tab: "inventory" },
    },
    {
      q: ["my profile", "public profile", "my page", "share my profile", "profile link"],
      a: "**My Page** shows your public profile exactly as clients see it. Share your Tendr link or a direct tracking link with a single tap from there.",
      action: { label: "Go to My Page", tab: "profile" },
    },
    {
      q: ["availability", "block a date", "mark unavailable", "calendar", "available dates"],
      a: "Mark your available and blocked dates under **Availability** — customers will only see you for events you can actually take.",
      action: { label: "Go to Availability", tab: "calendar" },
    },
    {
      q: ["flyer", "marketing", "link hub", "grow my business", "share my work", "promote"],
      a: "**Grow** is your marketing toolkit — generate a shareable flyer for WhatsApp or Instagram, and build your personal link hub with your portfolio, showreel and booking link.",
      action: { label: "Go to Grow", tab: "market" },
    },
    {
      q: ["dashboard plan", "upgrade plan", "commission", "free plan", "paid plan"],
      a: "Your plan and commission rate are shown under **Account/Billing** in Home. The Free listing is 15% commission on Tendr bookings; the Dashboard plan is 10% on Tendr bookings and 0% on bookings made outside Tendr.",
    },
    {
      q: ["help", "support", "contact tendr", "talk to team", "need help"],
      a: "Tap the 💬 **chat button** (bottom-right) → **Talk to Tendr Team** to reach us directly. We're available daily.",
    },
  ];
}

export function buildVendorQuick(typeConfig) {
  const terms = (typeConfig?.terms || "Bookings");
  const inv   = typeConfig?.invLabel || "Inventory";
  return [
    `Where are my ${terms.toLowerCase()}?`,
    "How do I send a quote or invoice?",
    "Where do I see my earnings?",
    `How do I track my ${inv.toLowerCase()}?`,
    "How do I mark availability?",
    "How do I share my profile?",
  ];
}

// ── Tour steps definition (customer dashboard) ────────────────────────────────
export const CUSTOMER_TOUR_STEPS = [
  {
    target:  '[data-tour="dash-header"]',
    title:   "Your Dashboard",
    content: "This is your Tendr home — all your events, chats and bookings live here.",
  },
  {
    target:  '[data-tour="dash-tabs"]',
    title:   "Event Tabs",
    content: "Filter your events: All, In Progress (in planning), Finalised (confirmed), Completed, Not Completed, Chats, and Gift Hampers.",
  },
  {
    target:  '[data-tour="tab-All"]',
    title:   "All Events",
    content: "See every booking in one place — past, present and future.",
  },
  {
    target:  '[data-tour="tab-In Progress"]',
    title:   "In Progress — Events in Planning",
    content: "Events where you've chatted with vendors but haven't paid yet. The Tendr team is reviewing your plan.",
  },
  {
    target:  '[data-tour="tab-Finalised"]',
    title:   "Finalised — Confirmed Bookings",
    content: "Fully paid and confirmed events. Your vendor slots are locked in.",
  },
  {
    target:  '[data-tour="tab-Chats"]',
    title:   "Chats Tab",
    content: "All your vendor conversations. A red dot means unread messages waiting for you.",
  },
  {
    target:  '[data-tour="tab-Completed"]',
    title:   "Completed Events",
    content: "Past events with invoice, timeline and invitation PDFs you can download.",
  },
  {
    target:  '[data-tour="tab-Gift Hampers"]',
    title:   "Gift Hampers",
    content: "Track any hamper orders you've placed — delivery status and receipt all in one place.",
  },
  {
    target:  '[data-tour="dash-new-event"]',
    title:   "Plan a New Event",
    content: "Start a fresh event plan from scratch — choose your event type, set your budget and start finding vendors.",
  },
  {
    target:  '[data-tour="dash-assistant"]',
    title:   "Dashboard Assistant",
    content: "Stuck? Click this anytime to ask a question or restart this tour.",
  },
];

// ── Main component ────────────────────────────────────────────────────────────
export default function DashboardAssistant({
  onTabChange, onStartTour,
  faq = FAQ,
  title = "Dashboard Assistant",
  subtitle = "Ask me anything about your dashboard",
  greeting = "Hi! I'm your dashboard guide. Ask me anything about your bookings, chats, or how to use any feature here.",
  quickQuestions = DEFAULT_QUICK,
  storageKey = "tendr_dash_assistant_intro_seen",
}) {
  const [open, setOpen]     = useState(false);
  const [view, setView]     = useState("home"); // "home" | "bot"
  const [input, setInput]   = useState("");
  const [msgs, setMsgs]     = useState([{ from: "bot", text: greeting }]);
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  // One-time hint bubble so a first-time visitor knows what the button is before
  // they've ever clicked it. Dismisses itself after a few seconds, on click of either
  // the hint or the button, and never shows again on this device.
  const [introSeen, setIntroSeen] = useState(() => {
    try { return !!localStorage.getItem(storageKey); } catch { return true; }
  });
  const dismissIntro = () => {
    setIntroSeen(true);
    try { localStorage.setItem(storageKey, "1"); } catch {}
  };
  useEffect(() => {
    if (introSeen) return;
    const t = setTimeout(dismissIntro, 6000);
    return () => clearTimeout(t);
  }, [introSeen]); // eslint-disable-line

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, typing]);

  useEffect(() => {
    if (view === "bot" && open) setTimeout(() => inputRef.current?.focus(), 80);
  }, [view, open]);

  const sendMessage = (text) => {
    const q = (text || input).trim();
    if (!q) return;
    setInput("");
    setMsgs(prev => [...prev, { from: "user", text: q }]);
    setTyping(true);

    setTimeout(() => {
      setTyping(false);
      const match = findAnswer(q, faq);
      if (match) {
        setMsgs(prev => [...prev, {
          from: "bot",
          text: match.a,
          action: match.action,
        }]);
      } else {
        setMsgs(prev => [...prev, {
          from: "bot",
          text: "I'm not sure about that one. Try asking about your events, chats, payments, or specific tabs — or tap **Talk to Tendr Team** to reach us directly.",
          action: { label: "Talk to Tendr Team", chatTeam: true },
        }]);
      }
    }, 600);
  };

  const handleAction = (action) => {
    if (!action) return;
    if (action.tab && onTabChange) { onTabChange(action.tab); setOpen(false); }
    if (action.href) { window.location.href = action.href; setOpen(false); }
    if (action.chatTeam) {
      document.dispatchEvent(new CustomEvent("tendr:open-baat-karo"));
      setOpen(false);
    }
  };

  return (
    <>
      <style>{`
        .dash-assistant-fab { bottom: calc(150px + env(safe-area-inset-bottom, 0px)); right: 20px; }
        .dash-assistant-hint { bottom: calc(150px + env(safe-area-inset-bottom, 0px)); right: 74px; }
        @media (max-width: 767px) {
          .dash-assistant-fab { right: 14px !important; }
          .dash-assistant-hint { right: 12px !important; left: 12px !important; width: auto !important; }
        }
      `}</style>

      {/* One-time "what is this" hint — points at the fab, self-dismisses */}
      {!open && !introSeen && (
        <div className="dash-assistant-hint" role="status"
          style={{ position: "fixed", zIndex: 1199, width: 220, background: INK, color: "#fff", borderRadius: 12, padding: "9px 12px", fontFamily: F, fontSize: 12, lineHeight: 1.4, boxShadow: "0 8px 24px rgba(44,26,14,0.3)", display: "flex", alignItems: "flex-start", gap: 6 }}
        >
          <span style={{ flex: 1 }}>👋 Need help? Tap here for a quick tour or to ask a question.</span>
          <button onClick={dismissIntro} aria-label="Dismiss"
            style={{ background: "none", border: "none", color: "rgba(255,255,255,0.6)", cursor: "pointer", fontSize: 13, lineHeight: 1, padding: 0, flexShrink: 0 }}>×</button>
        </div>
      )}

      {/* Floating trigger button — stacked directly above the chat button */}
      <button
        data-tour="dash-assistant"
        className="dash-assistant-fab"
        onClick={() => { setOpen(o => !o); setView("home"); dismissIntro(); }}
        title={title}
        style={{
          position: "fixed", zIndex: 1200,
          width: 46, height: 46, borderRadius: "50%",
          background: open ? INK : "linear-gradient(135deg,#C47A2E,#CCAB4A)",
          color: "#fff", border: "none", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: F,
          boxShadow: "0 4px 16px rgba(196,122,46,0.45)",
          transition: "all 0.2s",
        }}
        aria-label={title}
      >
        {open ? <span style={{ fontSize: 20, fontWeight: 700 }}>×</span> : <PersonIcon size={20} />}
      </button>

      {/* Panel — centered overlay instead of anchored to a corner */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 1201, background: "rgba(20,10,4,0.5)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}
        >
          <div onClick={e => e.stopPropagation()} style={{
            width: "min(380px, 100%)",
            background: "#FFFCF5", borderRadius: 18,
            boxShadow: "0 24px 72px rgba(0,0,0,0.35)",
            border: "1.5px solid rgba(196,122,46,0.2)",
            fontFamily: F, overflow: "hidden",
            display: "flex", flexDirection: "column", maxHeight: "min(78vh, 560px)",
          }}>

            {/* Header */}
            <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "16px 18px", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(196,122,46,0.25)", display: "flex", alignItems: "center", justifyContent: "center", color: "#CCAB4A" }}>
                <PersonIcon size={19} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: "#CCAB4A" }}>{title}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>{subtitle}</div>
              </div>
              <button className="tap-target" onClick={() => setOpen(false)} aria-label="Close"
                style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "rgba(255,255,255,0.7)", width: 28, height: 28, borderRadius: "50%", cursor: "pointer", fontSize: 15, flexShrink: 0 }}>×</button>
            </div>

            {/* Home view */}
            {view === "home" && (
              <div style={{ padding: 16, overflowY: "auto", flex: 1 }}>
                {/* Tour CTA */}
                <div
                  onClick={() => { setOpen(false); onStartTour?.(); }}
                  style={{ background: "linear-gradient(135deg,#2C1A0E,#3D2210)", borderRadius: 12, padding: "14px 16px", marginBottom: 12, cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}
                >
                  <div style={{ display: "flex" }}><Map size={24} color="#CCAB4A" /></div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "#CCAB4A" }}>Take the Dashboard Tour</div>
                    <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>A guided walkthrough of every tab and feature — takes 60 seconds.</div>
                  </div>
                </div>

                {/* Ask a question CTA */}
                <div
                  onClick={() => setView("bot")}
                  style={{ background: "#FFF8EE", border: "1.5px solid rgba(196,122,46,0.2)", borderRadius: 12, padding: "14px 16px", marginBottom: 14, cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}
                >
                  <div style={{ display: "flex" }}><MessageCircle size={24} color="#C47A2E" /></div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: INK }}>Ask a Question</div>
                    <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Get instant answers about your bookings and how things work.</div>
                  </div>
                </div>

                {/* Quick action chips */}
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Quick questions</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {quickQuestions.map(q => (
                    <button key={q}
                      onClick={() => { setView("bot"); setTimeout(() => sendMessage(q), 50); }}
                      style={{ fontSize: 12, fontWeight: 600, color: GOLD, background: "rgba(196,122,46,0.08)", border: "1.5px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "5px 12px", cursor: "pointer", fontFamily: F }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bot view */}
            {view === "bot" && (
              <>
                <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
                  {/* Back button */}
                  <button onClick={() => setView("home")} style={{ alignSelf: "flex-start", background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: F, padding: "2px 0", marginBottom: 4 }}>
                    ← Back
                  </button>

                  {msgs.map((m, i) => (
                    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: m.from === "user" ? "flex-end" : "flex-start", gap: 4 }}>
                      <div style={{
                        maxWidth: "85%", padding: "9px 13px", borderRadius: m.from === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                        background: m.from === "user" ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#F8F4EF",
                        color: m.from === "user" ? "#fff" : INK,
                        fontSize: 13, lineHeight: 1.6, fontFamily: F,
                      }}>
                        {m.from === "bot" ? renderAnswer(m.text) : m.text}
                      </div>
                      {m.action && (
                        <button
                          onClick={() => handleAction(m.action)}
                          style={{ fontSize: 12, fontWeight: 700, color: "#fff", background: GOLD, border: "none", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontFamily: F, alignSelf: m.from === "user" ? "flex-end" : "flex-start" }}
                        >
                          {m.action.label} →
                        </button>
                      )}
                    </div>
                  ))}

                  {typing && (
                    <div style={{ alignSelf: "flex-start", padding: "9px 14px", borderRadius: "16px 16px 16px 4px", background: "#F8F4EF", display: "flex", gap: 4, alignItems: "center" }}>
                      {[0,1,2].map(i => (
                        <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "rgba(107, 58, 31, 0.7)", animation: `bounce 1s ${i * 0.15}s infinite` }} />
                      ))}
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Input */}
                <div style={{ padding: "10px 12px", borderTop: "1px solid rgba(196,122,46,0.12)", display: "flex", gap: 8, flexShrink: 0 }}>
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && sendMessage()}
                    placeholder="Ask a question…"
                    style={{ flex: 1, padding: "9px 13px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.2)", fontSize: 13, fontFamily: F, color: INK, background: "#FFF8EE", outline: "none" }}
                  />
                  <button
                    className="tap-target"
                    onClick={() => sendMessage()}
                    disabled={!input.trim()}
                    style={{ width: 36, height: 36, borderRadius: "50%", border: "none", background: input.trim() ? GOLD : "rgba(196,122,46,0.2)", color: "#fff", cursor: input.trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-5px); }
        }
      `}</style>
    </>
  );
}
