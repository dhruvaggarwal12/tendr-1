import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const font = "'Outfit', sans-serif";
const RECENT_KEY = "tendr_recent_searches";
const MAX_RECENT = 5;

const CATEGORIES = [
  { label: "Photographers",          emoji: "📸", id: "Photographer" },
  { label: "Catering",               emoji: "🍽",  id: "Caterer" },
  { label: "DJs",                    emoji: "🎵",  id: "DJ Setup" },
  { label: "Decoration",             emoji: "🎀",  id: "Decorator" },
  { label: "Fun Activities",         emoji: "🎭", id: null, href: "/fun-activities" },
  { label: "Wedding Stationeries",   emoji: "💒", id: null, href: "/stationery" },
  { label: "All Vendors",            emoji: "🔍",  id: null },
];

const POPULAR_LOCATIONS = ["Delhi", "Noida", "Ghaziabad", "Greater Noida"];

const POPULAR_SEARCHES = [
  { text: "Photographers in Delhi" },
  { text: "Photographer under ₹10,000" },
  { text: "Caterers in Noida" },
  { text: "Decorator in Noida" },
  { text: "DJ in Gurgaon" },
  { text: "Decorators under ₹30,000" },
  { text: "Photographer and caterer in Noida" },
];

const ALL_PAGES = [
  { text: "Design Your Event",      href: "/design-your-event",  icon: "🎨" },
  { text: "Book an Event",          href: "/booking",            icon: "📅" },
  { text: "Browse All Vendors",     href: "/listings",           icon: "🔍" },
  { text: "Plan by Occasion",       href: "/occasions",          icon: "🎉" },
  { text: "Corporate Events",       href: "/corporate",          icon: "🏢" },
  { text: "Gift Hampers & Cakes",   href: "/gift-hampers-cakes", icon: "🎁" },
  { text: "Fun Activities",         href: "/fun-activities",     icon: "🎭" },
  { text: "Wedding Stationeries",   href: "/stationery",         icon: "💒" },
  { text: "Budget Allocator",       href: "/budget-picker",      icon: "💰" },
  { text: "Price Estimator",        href: "/price-estimator",    icon: "🧮" },
  { text: "Event Checklist",        href: "/checklist",          icon: "✅" },
  { text: "Timeline Planner",       href: "/timeline-picker",    icon: "🕐" },
  { text: "Invitation Builder",     href: "/invitation",         icon: "💌" },
  { text: "Aftermovie Tool",        href: "/aftermovie",         icon: "🎬" },
  { text: "Find by Style",          href: "/find-by-style",      icon: "🎨" },
  { text: "Guide Store",            href: "/guides",             icon: "📖" },
  { text: "Community Wall",         href: "/community",          icon: "👥" },
  { text: "Baat Karo (WhatsApp)",   href: "/baat-karo",          icon: "💬" },
  { text: "Register as Vendor",     href: "/vendor/register",    icon: "🤝" },
];

const SVC_KW = { caterer:"Caterer", catering:"Caterer", food:"Caterer", decorator:"Decorator", decoration:"Decorator", decor:"Decorator", photographer:"Photographer", photography:"Photographer", photo:"Photographer", dj:"DJ Setup", music:"DJ Setup", entertainment:"DJ Setup" };
const LOC_KW = { delhi:"Delhi", noida:"Noida", gurgaon:"Gurgaon", gurugram:"Gurgaon", ghaziabad:"Ghaziabad", "greater noida":"Greater Noida" };
const PAGE_KW = {
  budget: "/budget-picker",
  "gift hamper": "/gift-hampers-cakes", "gift hampers": "/gift-hampers-cakes",
  hampers: "/gift-hampers-cakes", cakes: "/gift-hampers-cakes",
  timeline: "/timeline-picker",
  invitation: "/invitation", flyer: "/invitation", invite: "/invitation",
  stationery: "/stationery", "wedding card": "/stationery",
  aftermovie: "/aftermovie", "after movie": "/aftermovie",
  checklist: "/checklist", "event checklist": "/checklist", "to do": "/checklist",
  "vendor register": "/vendor/register", "register vendor": "/vendor/register", "become vendor": "/vendor/register", "join as vendor": "/vendor/register", "list my business": "/vendor/register",
  "fun activities": "/fun-activities", activities: "/fun-activities", games: "/fun-activities",
  booking: "/booking", "book event": "/booking", "book vendor": "/booking",
  corporate: "/corporate", "corporate event": "/corporate", conference: "/corporate",
  "all vendors": "/listings", vendors: "/listings", listings: "/listings",
  guides: "/guides", "guide store": "/guides", tips: "/guides",
  community: "/community", "community wall": "/community",
  "baat karo": "/baat-karo", "talk to us": "/baat-karo", whatsapp: "/baat-karo",
  "find by style": "/find-by-style", style: "/find-by-style", theme: "/find-by-style",
  "design your event": "/design-your-event", "design event": "/design-your-event", "plan my event": "/design-your-event",
  occasions: "/occasions", birthday: "/occasions", anniversary: "/occasions",
  "house party": "/occasions",
};

function parseSearch(q) {
  const lower = q.toLowerCase();
  for (const [kw, path] of Object.entries(PAGE_KW)) {
    if (lower.includes(kw)) return { pageHref: path };
  }
  const cats = [...new Set(Object.entries(SVC_KW).filter(([k]) => lower.includes(k)).map(([,v]) => v))];
  const locs = [...new Set(Object.entries(LOC_KW).filter(([k]) => lower.includes(k)).sort((a,b)=>b[0].length-a[0].length).map(([,v]) => v))];
  const budgetM = lower.match(/(?:under|below|₹)\s*(\d[\d,]*)\s*k?/i);
  const budget = budgetM ? parseFloat(budgetM[1].replace(/,/g,"")) * (/k\b/.test(budgetM[0]) ? 1000 : 1) : null;
  const topRated = /top[\s-]?rated/i.test(lower);
  const isUnknown = q.trim().length > 2 && cats.length === 0 && locs.length === 0 && !budget;
  return { cats, locs, budget, isUnknown, topRated };
}

function getRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; }
}
function saveRecent(text) {
  const list = [text, ...getRecent().filter(t => t !== text)].slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list));
}
function clearRecent() { localStorage.removeItem(RECENT_KEY); }

export default function SearchOverlay({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const inputRef = useRef(null);
  const [vpHeight, setVpHeight] = useState(() => window.visualViewport?.height ?? window.innerHeight);
  const [vpTop, setVpTop] = useState(() => window.visualViewport?.offsetTop ?? 0);

  useEffect(() => {
    if (isOpen) {
      setQ("");
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const update = () => {
      setVpHeight(window.visualViewport?.height ?? window.innerHeight);
      setVpTop(window.visualViewport?.offsetTop ?? 0);
    };
    update();
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredSuggestions = q.trim().length > 0
    ? POPULAR_SEARCHES.filter(s => s.text.toLowerCase().includes(q.toLowerCase()))
    : POPULAR_SEARCHES.slice(0, 5);

  const filteredPages = q.trim().length > 0
    ? ALL_PAGES.filter(p => p.text.toLowerCase().includes(q.toLowerCase()))
    : ALL_PAGES;

  const doSearch = (text) => {
    if (!text.trim()) return;
    const { pageHref, cats, locs, budget, isUnknown, topRated } = parseSearch(text);
    if (pageHref) { navigate(pageHref); onClose(); return; }
    if (isUnknown) { navigate(`/search?unknown=1&q=${encodeURIComponent(text)}`); onClose(); return; }
    const p = new URLSearchParams();
    if (cats?.length) p.set("categories", cats.join(","));
    if (locs?.length) p.set("locations", locs.join(","));
    if (budget) p.set("budget", budget);
    if (topRated) p.set("topRated", "1");
    p.set("q", text);
    navigate(`/search?${p.toString()}`);
    onClose();
  };

  const handleSuggestionClick = (text) => {
    setQ(text);
    doSearch(text);
  };

  return (
    <div
      style={{ position: "fixed", top: vpTop, left: 0, right: 0, height: vpHeight, zIndex: 10000, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", flexDirection: "column" }}
      onClick={onClose}
    >
      {/* Search box */}
      <div
        style={{ background: "#FFFCF5", padding: "12px 16px 0", borderBottom: "1px solid rgba(196,122,46,0.12)", flexShrink: 0 }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#fff", border: "2px solid #C47A2E", borderRadius: 14, padding: "10px 14px", boxShadow: "0 4px 20px rgba(196,122,46,0.2)" }}>
          <span style={{ fontSize: 18, flexShrink: 0 }}>🔍</span>
          <input
            ref={inputRef}
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && q.trim()) { doSearch(q); } if (e.key === "Escape") { if (q) setQ(""); else onClose(); } }}
            placeholder="Search vendors, tools, locations..."
            style={{ flex: 1, border: "none", outline: "none", fontSize: 16, fontFamily: font, color: "#2C1A0E", background: "transparent" }}
          />
          {q ? (
            <button onClick={() => setQ("")} style={{ background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 18, cursor: "pointer", padding: 0, lineHeight: 1 }}>✕</button>
          ) : (
            <button onClick={onClose} style={{ background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: font, padding: "2px 8px" }}>Cancel</button>
          )}
        </div>

      </div>

      {/* Results body */}
      <div
        style={{ flex: 1, background: "#FFFCF5", overflowY: "auto", padding: "4px 0 40px" }}
        onClick={e => e.stopPropagation()}
      >
        {q.trim().length > 0 ? (
          <div>
            {/* Direct search row */}
            <button
              onMouseDown={e => e.preventDefault()}
              onClick={() => doSearch(q)}
              style={{ width: "100%", textAlign: "left", padding: "14px 20px", border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid rgba(196,122,46,0.07)", fontFamily: font }}>
              <span style={{ fontSize: 16, color: "#C47A2E" }}>🔍</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: "#2C1A0E" }}>{q}</span>
              <span style={{ marginLeft: "auto", fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>Search →</span>
            </button>
            {/* Matching pages */}
            {filteredPages.length > 0 && (
              <div style={{ padding: "10px 20px 0" }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 4px" }}>Pages</p>
                {filteredPages.map((p, i) => (
                  <button key={i}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => { navigate(p.href); onClose(); }}
                    style={{ width: "100%", textAlign: "left", padding: "10px 0", border: "none", borderBottom: "1px solid rgba(196,122,46,0.05)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, fontFamily: font }}>
                    <span style={{ fontSize: 16, width: 24, textAlign: "center", flexShrink: 0 }}>{p.icon}</span>
                    <span style={{ fontSize: 14, color: "#2C1A0E", flex: 1 }}>{p.text}</span>
                    <span style={{ fontSize: 10, color: "#C47A2E", background: "rgba(196,122,46,0.08)", padding: "2px 7px", borderRadius: 10, flexShrink: 0 }}>Page</span>
                  </button>
                ))}
              </div>
            )}
            {/* Matching vendor searches */}
            {filteredSuggestions.length > 0 && (
              <div style={{ padding: "10px 20px 0" }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 4px" }}>Vendors</p>
                {filteredSuggestions.map((s, i) => (
                  <button key={i}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => handleSuggestionClick(s.text)}
                    style={{ width: "100%", textAlign: "left", padding: "10px 0", border: "none", borderBottom: "1px solid rgba(196,122,46,0.05)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, fontFamily: font }}>
                    <span style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", width: 24, textAlign: "center" }}>↗</span>
                    <span style={{ fontSize: 14, color: "#3B2F2F" }}>{s.text}</span>
                  </button>
                ))}
              </div>
            )}
            {filteredPages.length === 0 && filteredSuggestions.length === 0 && (
              <div style={{ padding: "12px 20px", fontSize: 13, color: "rgba(107, 58, 31, 0.7)", fontFamily: font }}>Press Search to find vendors</div>
            )}
          </div>
        ) : (
          <div>
            {/* Popular vendor searches */}
            <div style={{ padding: "16px 20px 0" }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 4px" }}>Popular searches</p>
              {POPULAR_SEARCHES.map((s, i) => (
                <button key={i}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => handleSuggestionClick(s.text)}
                  style={{ width: "100%", textAlign: "left", padding: "11px 0", border: "none", borderBottom: "1px solid rgba(196,122,46,0.06)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, fontFamily: font }}>
                  <span style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", width: 24, textAlign: "center" }}>↗</span>
                  <span style={{ fontSize: 14, color: "#3B2F2F" }}>{s.text}</span>
                </button>
              ))}
            </div>
            {/* All pages */}
            <div style={{ padding: "16px 20px 0" }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 4px" }}>All Pages</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {ALL_PAGES.map((p, i) => (
                  <button key={i}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => { navigate(p.href); onClose(); }}
                    style={{ textAlign: "left", padding: "10px 12px", border: "1.5px solid rgba(196,122,46,0.12)", borderRadius: 12, background: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, fontFamily: font, boxShadow: "0 1px 4px rgba(196,122,46,0.06)" }}
                    onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.06)"}
                    onTouchEnd={e => e.currentTarget.style.background = "#fff"}>
                    <span style={{ fontSize: 18, flexShrink: 0 }}>{p.icon}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "#2C1A0E", lineHeight: 1.3 }}>{p.text}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
