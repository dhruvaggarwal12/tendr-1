import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const font = "'Outfit', sans-serif";
const serif = "'Cormorant Garamond', Georgia, serif";

const BENEFITS = [
  {
    stat: "4×", title: "More bookings",
    desc: "Verified vendors get 4x more confirmed bookings than unverified ones.",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
  },
  {
    stat: "10%", title: "Transparent fee",
    desc: "Just 10% on confirmed bookings only — no monthly fees, no listing charges, no hidden costs.",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>,
  },
  {
    stat: "24h", title: "Go live fast",
    desc: "Submit your details. Get approved in one business day. Start receiving requests.",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  },
  {
    stat: "Direct", title: "Own every conversation",
    desc: "Chat directly with every customer — negotiate, confirm, close. No middlemen.",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  },
];

const DASHBOARD_SECTIONS = [
  {
    id: "overview",
    label: "Overview",
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>,
    desc: "Your command centre — see bookings, requests, profile views, and earnings at a glance.",
    preview: (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { label: "Profile views", value: "124", sub: "this week", color: "#C47A2E" },
          { label: "New requests", value: "7", sub: "awaiting reply", color: "#16A34A" },
          { label: "Confirmed bookings", value: "3", sub: "upcoming", color: "#0369a1" },
          { label: "Avg. response time", value: "2h", sub: "keep it fast", color: "#7C3AED" },
        ].map(s => (
          <div key={s.label} style={{ background: "#FFFCF5", borderRadius: 12, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.12)" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#2C1A0E", marginTop: 4 }}>{s.label}</div>
            <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>{s.sub}</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "requests",
    label: "Booking Requests",
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/></svg>,
    desc: "Each request shows the customer's event details, date, budget range, and lets you accept or start a chat.",
    preview: (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[
          { name: "Priya Sharma", event: "Birthday — 60 guests", date: "Aug 15", status: "New", statusColor: "#16A34A" },
          { name: "Rohan Mehta", event: "Office Party — 120 guests", date: "Sep 2", status: "Chatting", statusColor: "#C47A2E" },
          { name: "Anjali Singh", event: "Anniversary — 30 guests", date: "Sep 10", status: "New", statusColor: "#16A34A" },
        ].map(r => (
          <div key={r.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "#FFFCF5", borderRadius: 10, border: "1px solid rgba(196,122,46,0.1)" }}>
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 14, flexShrink: 0 }}>{r.name[0]}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{r.name}</div>
              <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.event} · {r.date}</div>
            </div>
            <span style={{ fontSize: 10, fontWeight: 700, background: r.statusColor + "18", color: r.statusColor, borderRadius: 100, padding: "3px 9px", flexShrink: 0 }}>{r.status}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "profile",
    label: "Your Profile",
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></svg>,
    desc: "Upload portfolio photos, set pricing, write your bio, list services — everything customers see is controlled by you.",
    preview: (
      <div style={{ background: "#FFFCF5", borderRadius: 14, border: "1px solid rgba(196,122,46,0.12)", overflow: "hidden" }}>
        <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "14px 16px", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "#C47A2E", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="18" r="4"/><path d="M12 18V2l7 4"/></svg>
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>Your Stage Name</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", display: "flex", alignItems: "center", gap: 4 }}>
              DJ · Delhi NCR ·
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              Verified
            </div>
          </div>
        </div>
        <div style={{ padding: "12px 16px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
          {["Party vibes", "Corporate", "Weddings"].map(tag => (
            <span key={tag} style={{ textAlign: "center", fontSize: 10, fontWeight: 600, background: "rgba(196,122,46,0.08)", color: "#7A4A1A", borderRadius: 100, padding: "4px 0", border: "1px solid rgba(196,122,46,0.18)" }}>{tag}</span>
          ))}
        </div>
        <div style={{ padding: "0 16px 14px", display: "flex", gap: 6 }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{ flex: 1, height: 50, borderRadius: 8, background: `hsl(${30 + i * 15},40%,88%)` }} />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "chat",
    label: "Direct Chat",
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>,
    desc: "Every request comes with a live chat. Discuss requirements, share quotes, negotiate — and finalise the booking directly.",
    preview: (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[
          { text: "Hi! We need a DJ for 120 guests — mainly Bollywood & house music.", from: "customer" },
          { text: "Sounds perfect! My setup covers up to 150 guests. What time does it start?", from: "vendor" },
          { text: "7 PM onwards, till midnight. Budget is ₹18,000.", from: "customer" },
          { text: "Happy to do it for ₹16,500 — includes full sound system. Shall I confirm?", from: "vendor" },
        ].map((m, i) => (
          <div key={i} style={{ alignSelf: m.from === "customer" ? "flex-start" : "flex-end", maxWidth: "78%", background: m.from === "customer" ? "#fff" : "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: m.from === "customer" ? "14px 14px 14px 4px" : "14px 14px 4px 14px", padding: "8px 12px", fontSize: 11.5, color: m.from === "customer" ? "#2C1A0E" : "#fff", boxShadow: "0 1px 4px rgba(0,0,0,0.07)", lineHeight: 1.5 }}>
            {m.text}
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "earnings",
    label: "Earnings",
    icon: <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
    desc: "Track every booking's payout. Zero commission — the full amount goes to you after the customer pays.",
    preview: (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", borderRadius: 12, padding: "16px 18px" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(204,171,74,0.7)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>Total earned this month</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#CCAB4A", fontVariantNumeric: "tabular-nums" }}>₹48,500</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 4 }}>3 bookings · 10% platform fee</div>
        </div>
        {[
          { name: "Priya Sharma — Birthday", amt: "₹18,000", date: "Aug 15" },
          { name: "Rohan Mehta — Office Party", amt: "₹24,000", date: "Sep 2" },
          { name: "Anjali Singh — Anniversary", amt: "₹6,500", date: "Sep 10" },
        ].map(e => (
          <div key={e.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", background: "#FFFCF5", borderRadius: 10, border: "1px solid rgba(196,122,46,0.1)" }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>{e.name}</div>
              <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>{e.date}</div>
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#16A34A" }}>{e.amt}</div>
          </div>
        ))}
      </div>
    ),
  },
];

export default function ForVendors() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: font }}>
      <style>{`
        @media(max-width:768px){
          .fv-hero-grid { flex-direction: column !important; }
          .fv-benefits-grid { grid-template-columns: 1fr 1fr !important; }
        }
        @media(max-width:480px){
          .fv-benefits-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* Nav bar */}
      <div style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(255,252,245,0.96)", backdropFilter: "blur(16px)", borderBottom: "1px solid rgba(196,122,46,0.1)", height: 52, display: "flex", alignItems: "center", padding: "0 24px", justifyContent: "space-between" }}>
        <button onClick={() => navigate(-1)} style={{ fontSize: 13, fontWeight: 600, color: "#6B3A1F", background: "rgba(139,69,19,0.06)", border: "1px solid rgba(139,69,19,0.15)", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontFamily: font }}>
          ← Back
        </button>
        <span style={{ fontSize: 12, fontWeight: 800, color: "#C47A2E", letterSpacing: "0.1em", textTransform: "uppercase" }}>For Vendors</span>
        <button onClick={() => navigate("/vendor/login")} style={{ fontSize: 12, fontWeight: 600, color: "#6B3A1F", background: "none", border: "none", cursor: "pointer", fontFamily: font }}>Log in</button>
      </div>

      {/* Hero */}
      <div style={{ background: "linear-gradient(160deg,#1C0E04 0%,#2C1A0E 60%,#3A1A08 100%)", padding: "72px 24px 80px", textAlign: "center", position: "relative", overflow: "hidden" }}>
        {/* SVG grain */}
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 0 }} aria-hidden="true">
          <filter id="fv-grain"><feTurbulence type="fractalNoise" baseFrequency="0.76" numOctaves="4" stitchTiles="stitch"/></filter>
          <rect width="100%" height="100%" filter="url(#fv-grain)" opacity="0.048"/>
        </svg>
        {/* Dot grid */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle, rgba(204,171,74,0.06) 1px, transparent 1px)", backgroundSize: "30px 30px", pointerEvents: "none", zIndex: 0 }} />
        {/* Bottom hairline */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 1, background: "linear-gradient(to right, transparent, rgba(204,171,74,0.3) 30%, rgba(204,171,74,0.3) 70%, transparent)", zIndex: 1 }} />
        {/* Large watermark — serif "V" */}
        <div aria-hidden style={{ position: "absolute", right: -40, bottom: -60, fontSize: "clamp(14rem,30vw,20rem)", fontFamily: "'Cormorant Garamond',Georgia,serif", fontWeight: 800, fontStyle: "italic", color: "rgba(196,122,46,0.04)", lineHeight: 1, userSelect: "none", pointerEvents: "none", zIndex: 0 }}>V</div>
        <div aria-hidden style={{ position: "absolute", top: -80, left: -100, width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle,rgba(196,122,46,0.18) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
        <div aria-hidden style={{ position: "absolute", bottom: -60, right: -80, width: 260, height: 260, borderRadius: "50%", background: "radial-gradient(circle,rgba(204,171,74,0.14) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
        <div style={{ position: "relative", zIndex: 1, maxWidth: 680, margin: "0 auto" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "rgba(204,171,74,0.1)", border: "1px solid rgba(204,171,74,0.28)", borderRadius: 100, padding: "5px 16px", marginBottom: 20 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", display: "inline-block" }} />
            <span style={{ fontSize: 10, fontWeight: 800, color: "#CCAB4A", letterSpacing: "0.15em", textTransform: "uppercase" }}>For Vendors & Artists</span>
          </div>
          <h1 style={{ fontFamily: serif, fontSize: "clamp(2rem,5vw,3.2rem)", fontWeight: 300, color: "#FFF8EC", margin: "0 0 14px", lineHeight: 1.1 }}>
            Your next booking is{" "}
            <em style={{ color: "#CCAB4A", fontStyle: "italic" }}>already looking for you.</em>
          </h1>
          <p style={{ fontSize: 15, color: "rgba(255,248,236,0.6)", margin: "0 auto 28px", maxWidth: 460, lineHeight: 1.7 }}>
            DJs, photographers, caterers, decorators, emcees, bands — if you're in the event industry, join Tendr any way you like.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => navigate("/vendor/register")}
              className="btn-primary"
              style={{ padding: "13px 32px", fontSize: 14, fontFamily: font, boxShadow: "0 6px 22px rgba(196,122,46,0.4)" }}
            >
              List My Service Free →
            </button>
            <button
              onClick={() => navigate("/vendor/dashboard")}
              style={{ padding: "13px 24px", borderRadius: 12, border: "1.5px solid rgba(255,248,236,0.2)", background: "transparent", color: "rgba(255,248,236,0.8)", fontSize: 14, fontWeight: 600, fontFamily: font, cursor: "pointer" }}
            >
              View Dashboard →
            </button>
          </div>
        </div>
      </div>

      {/* Vendor type pills */}
      <div style={{ background: "#fff", borderBottom: "1px solid rgba(196,122,46,0.1)", padding: "14px 24px", overflowX: "auto" }}>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", maxWidth: 900, margin: "0 auto" }}>
          {["DJ", "Emcee", "Photographer", "Decorator", "Caterer", "Band", "Videographer", "Florist", "Anchor", "Mehendi Artist", "Makeup Artist"].map(t => (
            <span key={t} style={{ display: "inline-block", fontSize: 11.5, fontWeight: 600, color: "#6B3A1F", background: "#F9F6F1", border: "1px solid rgba(196,122,46,0.18)", borderRadius: 100, padding: "5px 13px", whiteSpace: "nowrap" }}>{t}</span>
          ))}
        </div>
      </div>

      {/* Benefits */}
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "56px 24px 0" }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#C47A2E", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10 }}>Why Tendr</div>
          <h2 style={{ fontFamily: serif, fontSize: "clamp(1.7rem,3.5vw,2.4rem)", fontWeight: 400, color: "#1C0E04", margin: 0, lineHeight: 1.2 }}>
            Built for event professionals, not platforms
          </h2>
        </div>
        <div className="fv-benefits-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 56 }}>
          {BENEFITS.map(b => (
            <div key={b.stat} style={{ background: "#FFFCF5", borderRadius: 16, padding: "22px 18px 18px", border: "1px solid rgba(196,122,46,0.12)", borderTop: "3px solid rgba(196,122,46,0.35)", boxShadow: "0 4px 20px rgba(196,122,46,0.07)" }}>
              <div style={{ width: 44, height: 44, background: "rgba(196,122,46,0.08)", border: "1px solid rgba(196,122,46,0.18)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>{b.icon}</div>
              <div style={{ fontFamily: serif, fontSize: "1.8rem", fontWeight: 600, color: "#C47A2E", lineHeight: 1, marginBottom: 4 }}>{b.stat}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#1C0E04", marginBottom: 6 }}>{b.title}</div>
              <div style={{ fontSize: 12, color: "#6B3A1F", lineHeight: 1.55 }}>{b.desc}</div>
            </div>
          ))}
        </div>

        {/* How to join */}
        <div style={{ background: "#fff", borderRadius: 20, padding: "28px 32px", border: "1.5px solid rgba(196,122,46,0.12)", marginBottom: 56 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#C47A2E", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 18 }}>How to join</div>
          <div style={{ display: "flex", gap: 0, flexWrap: "wrap" }}>
            {[
              { step: "1", title: "Fill the form", desc: "Name, service type, city, photos, starting price" },
              { step: "2", title: "Get approved", desc: "Our team reviews and approves within 24 hours" },
              { step: "3", title: "Go live", desc: "Your profile appears to customers searching in your area" },
              { step: "4", title: "Get booked", desc: "Customers send requests — you chat and close directly" },
            ].map((s, i, arr) => (
              <div key={s.step} style={{ flex: 1, minWidth: 160, paddingRight: i < arr.length - 1 ? 24 : 0, marginRight: i < arr.length - 1 ? 24 : 0, borderRight: i < arr.length - 1 ? "1px solid rgba(196,122,46,0.1)" : "none" }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#fff", fontWeight: 900, marginBottom: 10 }}>{s.step}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#1C0E04", marginBottom: 4 }}>{s.title}</div>
                <div style={{ fontSize: 11.5, color: "#6B3A1F", lineHeight: 1.55 }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dashboard tour — interactive step walkthrough */}
      <div id="fv-dashboard-tour" style={{ background: "#1C0E04", padding: "60px 24px 72px", position: "relative", overflow: "hidden" }}>
        {/* Subtle background texture */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle, rgba(204,171,74,0.04) 1px, transparent 1px)", backgroundSize: "34px 34px", pointerEvents: "none" }} />
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(ellipse 65% 50% at 50% 55%, rgba(196,122,46,0.07), transparent)", pointerEvents: "none" }} />

        <div style={{ maxWidth: 860, margin: "0 auto", position: "relative", zIndex: 1 }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#CCAB4A", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 12 }}>Dashboard Tour</div>
            <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.3rem)", fontWeight: 300, color: "#FFF8EC", margin: "0 0 10px", lineHeight: 1.2 }}>
              Your command centre
            </h2>
            <p style={{ fontSize: 13.5, color: "rgba(255,248,236,0.45)", margin: "0 auto", maxWidth: 400, lineHeight: 1.65 }}>
              Walk through every feature you'll use from day one
            </p>
          </div>

          {/* Step pills */}
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 32, flexWrap: "wrap" }}>
            {DASHBOARD_SECTIONS.map(s => (
              <button key={s.id} onClick={() => setActiveTab(s.id)} style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "7px 16px", borderRadius: 100, border: "none", cursor: "pointer",
                background: activeTab === s.id ? "rgba(196,122,46,0.2)" : "rgba(255,248,236,0.04)",
                color: activeTab === s.id ? "#CCAB4A" : "rgba(255,248,236,0.35)",
                fontSize: 12, fontWeight: activeTab === s.id ? 700 : 500, fontFamily: font,
                transition: "all 0.18s", outline: "none",
                boxShadow: activeTab === s.id ? "0 0 0 1px rgba(196,122,46,0.35)" : "0 0 0 1px rgba(255,248,236,0.06)",
              }}>
                <span style={{ fontSize: 15 }}>{s.icon}</span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>

          {/* Step card */}
          {DASHBOARD_SECTIONS.map((s, si) => activeTab !== s.id ? null : (
            <div key={s.id} style={{ borderRadius: 20, border: "1px solid rgba(204,171,74,0.18)", overflow: "hidden", background: "rgba(255,252,245,0.025)", animation: "fv-step-in 0.28s cubic-bezier(0.22,1,0.36,1)" }}>
              <div style={{ padding: "28px 32px 22px", borderBottom: "1px solid rgba(204,171,74,0.1)", display: "flex", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
                <div style={{ width: 48, height: 48, borderRadius: 14, background: "rgba(196,122,46,0.12)", border: "1px solid rgba(196,122,46,0.28)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>{s.icon}</div>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 8 }}>
                    <div style={{ fontSize: 17, fontWeight: 800, color: "#FFF8EC" }}>{s.label}</div>
                    <div style={{ fontSize: 11, color: "rgba(255,248,236,0.3)", fontFamily: "monospace" }}>{si + 1} / {DASHBOARD_SECTIONS.length}</div>
                  </div>
                  <p style={{ fontSize: 13.5, color: "rgba(255,248,236,0.62)", lineHeight: 1.7, margin: 0, maxWidth: 580 }}>{s.desc}</p>
                </div>
              </div>
              <div style={{ padding: "24px 32px 28px" }}>
                <div style={{ background: "#FFFCF5", borderRadius: 14, padding: "20px", border: "1px solid rgba(196,122,46,0.12)" }}>
                  {s.preview}
                </div>
              </div>
            </div>
          ))}

          {/* Prev / Next + dot indicator */}
          {(() => {
            const idx = DASHBOARD_SECTIONS.findIndex(s => s.id === activeTab);
            return (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20, gap: 12 }}>
                <button
                  onClick={() => idx > 0 && setActiveTab(DASHBOARD_SECTIONS[idx - 1].id)}
                  style={{ padding: "10px 22px", borderRadius: 10, border: "1px solid rgba(255,248,236,0.1)", background: "transparent", color: idx === 0 ? "transparent" : "rgba(255,248,236,0.45)", fontSize: 13, fontWeight: 600, cursor: idx === 0 ? "default" : "pointer", fontFamily: font, pointerEvents: idx === 0 ? "none" : "auto" }}
                >← Previous</button>
                <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                  {DASHBOARD_SECTIONS.map((s, i) => (
                    <div key={s.id} onClick={() => setActiveTab(s.id)} style={{ width: i === idx ? 22 : 7, height: 7, borderRadius: 4, background: i === idx ? "#C47A2E" : "rgba(204,171,74,0.2)", transition: "width 0.25s, background 0.25s", cursor: "pointer" }} />
                  ))}
                </div>
                {idx === DASHBOARD_SECTIONS.length - 1 ? (
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <button onClick={() => navigate("/vendor/dashboard")} style={{ padding: "10px 20px", borderRadius: 10, border: "1.5px solid rgba(204,171,74,0.4)", background: "rgba(196,122,46,0.1)", color: "#CCAB4A", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                      Enter Dashboard →
                    </button>
                    <button onClick={() => navigate("/vendor/register")} style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                      Get Started →
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setActiveTab(DASHBOARD_SECTIONS[idx + 1].id)} style={{ padding: "10px 22px", borderRadius: 10, border: "1.5px solid rgba(204,171,74,0.3)", background: "rgba(196,122,46,0.1)", color: "#CCAB4A", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                    Next →
                  </button>
                )}
              </div>
            );
          })()}

          {/* CTA */}
          <div style={{ textAlign: "center", marginTop: 44, paddingTop: 36, borderTop: "1px solid rgba(204,171,74,0.1)" }}>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: 10 }}>
              <button onClick={() => navigate("/vendor/dashboard")} style={{ padding: "14px 28px", borderRadius: 12, border: "1.5px solid rgba(204,171,74,0.4)", background: "rgba(196,122,46,0.1)", color: "#CCAB4A", fontSize: 14, fontWeight: 700, fontFamily: font, cursor: "pointer" }}>
                View Dashboard
              </button>
              <button onClick={() => navigate("/vendor/register")} className="btn-primary" style={{ padding: "14px 36px", fontSize: 15, fontFamily: font, boxShadow: "0 6px 22px rgba(196,122,46,0.4)" }}>
                Get My Dashboard →
              </button>
            </div>
            <div style={{ fontSize: 12, color: "rgba(255,248,236,0.3)" }}>Free · No credit card · Live in 24h</div>
          </div>
        </div>
        <style>{`@keyframes fv-step-in { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }`}</style>
      </div>

      {/* Testimonial / trust strip */}
      <div style={{ background: "#F9F6F1", padding: "56px 24px 60px", textAlign: "center", position: "relative", overflow: "hidden" }}>
        {/* Subtle diagonal texture */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(135deg, transparent, transparent 28px, rgba(196,122,46,0.03) 28px, rgba(196,122,46,0.03) 29px)", pointerEvents: "none" }} />
        {/* Top hairline */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: "linear-gradient(to right, transparent, rgba(196,122,46,0.25) 30%, rgba(196,122,46,0.25) 70%, transparent)" }} />

        <div style={{ maxWidth: 700, margin: "0 auto", position: "relative", zIndex: 1 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#C47A2E", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 20 }}>By the numbers</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 40, flexWrap: "wrap", marginBottom: 32 }}>
            {[{ n: "100+", l: "Verified vendors" }, { n: "10%", l: "Platform fee" }, { n: "24h", l: "Approval" }].map(s => (
              <div key={s.l} style={{ textAlign: "center" }}>
                <div style={{ fontFamily: serif, fontSize: "2rem", fontWeight: 600, color: "#C47A2E", lineHeight: 1 }}>{s.n}</div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", marginTop: 6, letterSpacing: "0.02em" }}>{s.l}</div>
              </div>
            ))}
          </div>
          <button
            onClick={() => navigate("/vendor/register")}
            style={{ padding: "13px 34px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: font, cursor: "pointer", boxShadow: "0 4px 16px rgba(196,122,46,0.3)" }}
          >
            Join as a Vendor →
          </button>
        </div>
      </div>
    </div>
  );
}
