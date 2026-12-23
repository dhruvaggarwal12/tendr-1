import React, { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import usePlanningResume from "../../hooks/usePlanningResume";
import { setFilters, addVendorToCompare, removeVendorFromCompare } from "../../redux/listingFiltersSlice";
import HamburgerNav from "../../components/HamburgerNav";
import BasicSpeedDial from "../../components/BasicSpeedDial";
import VendorList_ListingPage from "../../components/VendorList_ListingPage";
import FunActivitiesSection from "../../components/FunActivitiesSection";
import AuthModal from "../../components/AuthModal";
import TalkToTendrStrip from "../../components/TalkToTendrStrip";
import { useChatOverlay, useOpenBaatKaroChat } from "../../context/ChatContext";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";

const PLATFORM_CATEGORIES = ["Caterer", "Decorator", "Photographer", "DJ Setup"];
const PLATFORM_LOCATIONS  = ["Delhi", "Noida", "Gurgaon", "Ghaziabad", "Greater Noida"];
const CAT_EMOJI = { Caterer: "🍽️", Decorator: "🎨", Photographer: "📸", "DJ Setup": "🎵", "Fun Activities": "🎭" };

export default function SearchResults() {
  usePlanningResume();
  const [searchParams] = useSearchParams();
  const navigate       = useNavigate();
  const dispatch       = useDispatch();

  const { user } = useSelector(s => s.auth);
  const { token } = useSelector(s => s.auth);
  const openBaatKaroChat = useOpenBaatKaroChat();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingTendrChat, setPendingTendrChat] = useState(false);
  const compareSelected = useSelector((s) => s.listingFilters.compareSelected);
  const toggleCompare = (vendor) => {
    const exists = compareSelected.find((v) => v._id === vendor._id);
    if (exists) dispatch(removeVendorFromCompare(vendor._id));
    else dispatch(addVendorToCompare(vendor));
  };

  const handleTalkToTendr = () => {
    if (!token) { setPendingTendrChat(true); setAuthModalOpen(true); return; }
    openBaatKaroChat();
  };

  const formData  = useSelector(s => s.eventPlanning?.formData || {});
  const rawCats    = (searchParams.get("categories") || "").split(",").filter(Boolean);
  const rawLocs    = (searchParams.get("locations")  || "").split(",").filter(Boolean);
  const rawBudget  = searchParams.get("budget") ? Number(searchParams.get("budget")) : null;
  const rawQuery   = searchParams.get("q") || "";
  const isUnknown  = searchParams.get("unknown") === "1";
  const allCategories = [...PLATFORM_CATEGORIES, "Fun Activities"];
  const rawTopRated = searchParams.get("topRated") === "1";

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);

  // Active filter state — sync whenever URL params change
  const [activeCat,   setActiveCat]   = useState(rawCats[0] || "");
  const [localLoc,    setLocalLoc]    = useState(rawLocs[0] || "");
  const [localBudget, setLocalBudget] = useState(null);
  const [topRatedOnly, setTopRatedOnly] = useState(rawTopRated);
  const [sortBy, setSortBy]             = useState("rankingScore");
  const [sortOrder, setSortOrder]       = useState("desc");
  const [dateFilter, setDateFilter]     = useState("");
  const [showTip, setShowTip] = useState(false);
  const [showHowToBook, setShowHowToBook] = useState(true);
  const todayStr = new Date().toISOString().split("T")[0];
  useEffect(() => { const t = setTimeout(() => setShowTip(true), 20000); return () => clearTimeout(t); }, []);

  // Re-sync when URL changes (user searches again from this page).
  // Skip on first mount so formData-based defaults are preserved.
  const isFirstMountRef = useRef(true);
  useEffect(() => {
    if (isFirstMountRef.current) { isFirstMountRef.current = false; return; }
    setActiveCat(rawCats[0] || "");
    setLocalLoc(rawLocs[0] || "");
    setLocalBudget(null);
    setCurrentPage(1);
    setTopRatedOnly(searchParams.get("topRated") === "1");
  }, [searchParams.toString()]);

  // Vendors state
  const [vendors, setVendors]         = useState([]);
  const [loading, setLoading]         = useState(true);
  const [pagination, setPagination]   = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingScroll, setPendingScroll] = useState(() => {
    const saved = sessionStorage.getItem("listings_scroll_y");
    if (saved) { sessionStorage.removeItem("listings_scroll_y"); return Number(saved); }
    return null;
  });

  // Loading overlay (1.5s on first mount)
  const [showOverlay, setShowOverlay] = useState(true);
  const overlayText = (() => {
    const parts = [];
    if (activeCat) parts.push(`${activeCat.toLowerCase()}s`);
    if (localLoc) parts.push(`in ${localLoc}`);
    if (rawBudget)  parts.push(`under ₹${Number(rawBudget).toLocaleString("en-IN")}`);
    return parts.length ? `Showing ${parts.join(" ")}...` : "Finding the best vendors...";
  })();

  useEffect(() => {
    const t = setTimeout(() => setShowOverlay(false), 1500);
    return () => clearTimeout(t);
  }, []);

  // Fetch vendors when filters change
  useEffect(() => {
    if (isUnknown) return;
    setLoading(true);
    const params = new URLSearchParams();
    if (activeCat) params.set("serviceTypes", activeCat);
    const effectiveLoc = localLoc || (rawLocs.length === 1 ? rawLocs[0] : "");
    if (effectiveLoc) params.set("location", effectiveLoc);
    const effectiveBudget = localBudget || rawBudget;
    if (effectiveBudget) params.set("maxPrice", effectiveBudget);
    if (topRatedOnly) params.set("isTopRated", "true");
    if (dateFilter)   params.set("date", dateFilter);
    params.set("sortBy", "rankingScore");
    params.set("limit", "20");
    params.set("page", currentPage);

    fetch(`${BASE_URL}/vendors?${params}`, { credentials: "include" })
      .then(r => r.ok ? r.json() : { vendors: [] })
      .then(d => { setVendors(d.vendors || []); setPagination(d.pagination || {}); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeCat, localLoc, rawBudget, localBudget, currentPage, topRatedOnly, dateFilter]);

  // Sync to Redux so vendor cards work
  useEffect(() => {
    if (activeCat) dispatch(setFilters({ serviceType: activeCat, locationType: localLoc || "" }));
  }, [activeCat, localLoc]);

  // Restore scroll position when returning from a vendor profile page
  useEffect(() => {
    if (pendingScroll !== null && !loading && vendors.length > 0) {
      const y = pendingScroll;
      setPendingScroll(null);
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "instant" })));
    }
  }, [loading, vendors.length, pendingScroll]);

  // Unknown search screen
  if (isUnknown) {
    return (
      <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: font }}>
        <BasicSpeedDial />
        <HamburgerNav active="Browse" />
        <div style={{ maxWidth: 580, margin: "0 auto", padding: "60px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: "#2C1A0E", margin: "0 0 10px" }}>
            "{rawQuery}" isn't on Tendr yet
          </h2>
          <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 32px", lineHeight: 1.65 }}>
            We currently cover five service categories for events in Delhi NCR. Here's what we offer:
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 32 }}>
            {allCategories.map(cat => (
              <button key={cat}
                onClick={() => cat === "Fun Activities" ? navigate("/fun-activities") : navigate(`/search?categories=${cat}`)}
                style={{ padding: "16px", borderRadius: 14, border: `1.5px solid ${cat === "Fun Activities" ? "rgba(124,58,237,0.25)" : "rgba(196,122,46,0.2)"}`, background: cat === "Fun Activities" ? "rgba(124,58,237,0.04)" : "#fff", cursor: "pointer", fontFamily: font, textAlign: "center", transition: "all 0.18s" }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = cat === "Fun Activities" ? "#7C3AED" : "#C47A2E"; e.currentTarget.style.background = cat === "Fun Activities" ? "rgba(124,58,237,0.08)" : "rgba(196,122,46,0.04)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = cat === "Fun Activities" ? "rgba(124,58,237,0.25)" : "rgba(196,122,46,0.2)"; e.currentTarget.style.background = cat === "Fun Activities" ? "rgba(124,58,237,0.04)" : "#fff"; }}>
                <div style={{ fontSize: 28, marginBottom: 6 }}>{CAT_EMOJI[cat]}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{cat}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: font }}>
      <style>{`
        @keyframes sr-in {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .sr-header { animation: sr-in 0.45s 0.05s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .sr-header { animation: none; } }
      `}</style>
      <BasicSpeedDial />
      <HamburgerNav active="Browse" />

      {/* Loading overlay */}
      {showOverlay && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(255,252,245,0.96)", backdropFilter: "blur(12px)", zIndex: 9999, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 }}>
          <div style={{ width: 52, height: 52, border: "4px solid rgba(196,122,46,0.15)", borderTopColor: "#C47A2E", borderRadius: "50%", animation: "searchSpin 0.7s linear infinite" }} />
          <div style={{ fontSize: 18, fontWeight: 800, color: "#2C1A0E", textAlign: "center", maxWidth: 340 }}>{overlayText}</div>
          <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)" }}>Finding the best matches for you</div>
          <style>{`@keyframes searchSpin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px 80px" }}>

        {/* Page header */}
        <div className="sr-header" style={{ marginBottom: 12 }}>
          <h1 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1.6rem,4vw,2.2rem)", fontWeight: 300, color: "#2C1A0E", margin: "0 0 12px", textTransform: "capitalize" }}>
            {rawQuery || (activeCat
              ? `${activeCat}s${localLoc ? ` in ${localLoc}` : ""}${(localBudget || rawBudget) ? ` under ₹${Number(localBudget || rawBudget).toLocaleString("en-IN")}` : ""}`
              : "Search Results")}
          </h1>

          {/* See Gallery — Decorator results, desktop only */}
          {activeCat === "Decorator" && window.innerWidth >= 768 && (
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <button
                onClick={async () => {
                  setGalleryOpen(true);
                  if (galleryPhotos.length > 0) return;
                  setGalleryLoading(true);
                  try {
                    const res = await fetch(`${BASE_URL}/gallery`);
                    const data = await res.json();
                    setGalleryPhotos((data.grouped?.["Decoration"] || []).map(p => p.imageUrl || p.url || p).filter(Boolean));
                  } catch {} finally { setGalleryLoading(false); }
                }}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 100, background: "rgba(196,122,46,0.06)", border: "1.5px solid rgba(196,122,46,0.18)", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}
              >🖼 See Gallery</button>
            </div>
          )}

          {/* Find by Style banner — Decorator only */}
          {activeCat === "Decorator" && (
            <div
              onClick={() => navigate("/find-by-style")}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, padding: "14px 18px", marginBottom: 12, borderRadius: 14, background: "linear-gradient(135deg,#1A0E06 0%,#2C1A0E 100%)", border: "1px solid rgba(204,171,74,0.2)", cursor: "pointer", fontFamily: font }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#CCAB4A", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>Find by Style</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#FFF8EC", lineHeight: 1.4 }}>Not sure what style you want?</div>
                <div style={{ fontSize: 11.5, color: "rgba(255,248,236,0.6)", marginTop: 3, lineHeight: 1.5 }}>Upload a photo — we'll match you with decorators who can create that look.</div>
              </div>
              <div style={{ flexShrink: 0, padding: "9px 16px", borderRadius: 10, background: "rgba(204,171,74,0.15)", border: "1px solid rgba(204,171,74,0.3)", color: "#CCAB4A", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
                Try it →
              </div>
            </div>
          )}

          {/* ── Filter bar ── */}
          <div className="search-filter-bar" style={{ background: "#fff", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.12)", padding: "10px 14px", marginBottom: 10 }}>
            {/* Row 1: Location chips */}
            <div style={{ display: "flex", gap: 5, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 6, alignItems: "center" }}>
              <span style={{ fontSize: 13, flexShrink: 0 }}>📍</span>
              {["All", ...PLATFORM_LOCATIONS].map(loc => {
                const active = loc === "All" ? !localLoc : localLoc === loc;
                return (
                  <button key={loc}
                    className="search-filter-chip"
                    onClick={() => { setLocalLoc(loc === "All" ? "" : loc); setCurrentPage(1); }}
                    style={{ padding: "5px 12px", borderRadius: 100, border: `1.5px solid ${active ? "#C47A2E" : "rgba(196,122,46,0.18)"}`, background: active ? "rgba(196,122,46,0.1)" : "transparent", color: active ? "#C47A2E" : "#6B3A1F", fontSize: 12, fontWeight: active ? 700 : 500, cursor: "pointer", fontFamily: font, flexShrink: 0, whiteSpace: "nowrap", transition: "all 0.15s" }}>
                    {loc}
                  </button>
                );
              })}
            </div>
            {/* Row 2: Budget chips + Date input on same line */}
            <div style={{ display: "flex", gap: 5, overflowX: "auto", scrollbarWidth: "none", paddingTop: 4, alignItems: "center" }}>
              <span style={{ fontSize: 13, flexShrink: 0 }}>💰</span>
              {[
                { label: "₹10k", val: 10000 },
                { label: "₹25k", val: 25000 },
                { label: "₹50k", val: 50000 },
              ].map(({ label, val }) => {
                const active = localBudget === val || (!localBudget && rawBudget === val);
                return (
                  <button key={val}
                    className="search-filter-chip"
                    onClick={() => { setLocalBudget(active ? null : val); setCurrentPage(1); }}
                    style={{ padding: "5px 11px", borderRadius: 100, border: `1.5px solid ${active ? "#C47A2E" : "rgba(196,122,46,0.18)"}`, background: active ? "rgba(196,122,46,0.1)" : "transparent", color: active ? "#C47A2E" : "#6B3A1F", fontSize: 12, fontWeight: active ? 700 : 500, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", flexShrink: 0, transition: "all 0.15s" }}>
                    {label}
                  </button>
                );
              })}
              <div style={{ width: 1, height: 18, background: "rgba(196,122,46,0.2)", flexShrink: 0, margin: "0 3px" }} />
              <span style={{ fontSize: 13, flexShrink: 0 }}>📅</span>
              <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                <input
                  type="date"
                  value={dateFilter}
                  min={todayStr}
                  onChange={e => { setDateFilter(e.target.value); setCurrentPage(1); }}
                  className="search-date-input"
                  style={{ fontFamily: font, fontSize: 12, padding: "5px 10px", borderRadius: 100, border: `1.5px solid ${dateFilter ? "#C47A2E" : "rgba(196,122,46,0.18)"}`, background: dateFilter ? "rgba(196,122,46,0.07)" : "transparent", color: "#4a2c0e", cursor: "pointer", outline: "none" }}
                />
                {dateFilter && (
                  <button onClick={() => { setDateFilter(""); setCurrentPage(1); }} style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", background: "none", border: "none", cursor: "pointer", padding: "2px 4px", lineHeight: 1, flexShrink: 0 }}>✕</button>
                )}
              </div>
            </div>
          </div>

          {/* Sort row + Top Rated on right */}
          <div className="listings-sort-sticky" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "nowrap", overflowX: "auto", scrollbarWidth: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontFamily: font, fontSize: 14, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", whiteSpace: "nowrap" }}>Sort:</span>
              <select value={sortBy} onChange={e => { setSortBy(e.target.value); setCurrentPage(1); }}
                style={{ fontFamily: font, fontSize: 13, padding: "3px 8px", borderRadius: 100, border: "1px solid rgba(204,171,74,0.6)", background: "#fff", color: "#4a2c0e", cursor: "pointer", outline: "none" }}>
                <option value="rankingScore">Best Match</option>
                <option value="rating">Rating</option>
                <option value="price">Price</option>
                <option value="experience">Experience</option>
              </select>
              <select value={sortOrder} onChange={e => { setSortOrder(e.target.value); setCurrentPage(1); }}
                style={{ fontFamily: font, fontSize: 13, padding: "3px 8px", borderRadius: 100, border: "1px solid rgba(204,171,74,0.6)", background: "#fff", color: "#4a2c0e", cursor: "pointer", outline: "none" }}>
                <option value="desc">High → Low</option>
                <option value="asc">Low → High</option>
              </select>
            </div>
            <button
              className="search-filter-chip"
              onClick={() => { setTopRatedOnly(v => !v); setCurrentPage(1); }}
              style={{ padding: "4px 12px", borderRadius: 100, border: `2px solid ${topRatedOnly ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: topRatedOnly ? "rgba(196,122,46,0.1)" : "#fff", color: topRatedOnly ? "#C47A2E" : "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", gap: 3, whiteSpace: "nowrap", flexShrink: 0 }}>
              ⭐ Top Rated {topRatedOnly ? "✓" : ""}
            </button>
          </div>
        </div>

        {/* Category swap chips — only the categories that were searched, only if 2+ */}
        {rawCats.length > 1 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
            {rawCats.map(cat => (
              <button key={cat} className="search-cat-chip" onClick={() => { setActiveCat(cat); setCurrentPage(1); }}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 18px", borderRadius: 100, border: `2px solid ${activeCat === cat ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: activeCat === cat ? "rgba(196,122,46,0.08)" : "#fff", color: activeCat === cat ? "#C47A2E" : "#6B3A1F", fontSize: 14, fontWeight: activeCat === cat ? 800 : 500, cursor: "pointer", fontFamily: font, transition: "all 0.18s", boxShadow: activeCat === cat ? "0 3px 10px rgba(196,122,46,0.2)" : "none" }}>
                <span style={{ fontSize: 16 }}>{CAT_EMOJI[cat] || "🏷"}</span> {cat}
                {activeCat === cat && <span style={{ fontSize: 10, fontWeight: 700 }}>✓</span>}
              </button>
            ))}
          </div>
        )}

        {/* Budget badge */}
        {(localBudget || rawBudget) > 0 && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 14px", borderRadius: 100, background: "rgba(196,122,46,0.07)", border: "1px solid rgba(196,122,46,0.2)", fontSize: 12, fontWeight: 600, color: "#6B3A1F", marginBottom: 16 }}>
            💰 Budget: up to ₹{Number(localBudget || rawBudget).toLocaleString("en-IN")}
          </div>
        )}

        {/* How to book strip */}
        {showHowToBook && (
          <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", borderRadius: 12, padding: "10px 14px", marginBottom: 16, fontFamily: font, boxShadow: "0 4px 16px rgba(44,26,14,0.18)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span><span style={{ fontSize: 15, marginRight: 5 }}>💡</span><span style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", fontWeight: 500 }}>How to book:</span></span>
              <button onClick={() => setShowHowToBook(false)} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", color: "rgba(255,255,255,0.5)", cursor: "pointer", fontSize: 12, width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✕</button>
            </div>
            <div style={{ display: "flex", gap: 6, overflowX: "auto", scrollbarWidth: "none" }}>
              {[{ step: "1", label: "Quick View" }, { step: "→" }, { step: "2", label: "Request to Chat" }, { step: "→" }, { step: "3", label: "Finalise Vendor" }, { step: "→" }, { step: "4", label: "Review & Pay" }].map((item, i) =>
                item.label ? <span key={i} style={{ background: "rgba(204,171,74,0.22)", color: "#CCAB4A", fontWeight: 700, fontSize: 12, padding: "3px 10px", borderRadius: 100, whiteSpace: "nowrap", flexShrink: 0 }}>{item.step}. {item.label}</span>
                : <span key={i} style={{ color: "rgba(204,171,74,0.4)", fontSize: 11, flexShrink: 0, alignSelf: "center" }}>›</span>
              )}
            </div>
          </div>
        )}
        {showTip && (
          <div style={{ position: "fixed", bottom: "calc(61px + env(safe-area-inset-bottom,0px))", left: "50%", transform: "translateX(-50%)", zIndex: 100010, background: "#FFFCF5", borderRadius: 14, padding: "14px 18px", boxShadow: "0 8px 32px rgba(44,26,14,0.2)", border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: font, maxWidth: 320, width: "90%" }}>
            <button onClick={() => setShowTip(false)} style={{ position: "absolute", top: 8, right: 10, background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 14, lineHeight: 1 }}>✕</button>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#2C1A0E", marginBottom: 4 }}>💡 Don't lose a great vendor</div>
            <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5 }}>Tap the <strong>Save button</strong> on any vendor card to bookmark them. Find saved vendors in the floating icon anytime.</div>
          </div>
        )}

        {/* Fun Activities category chip (admin only) */}
        {user?.isAdmin && (
          <div style={{ marginBottom: 16 }}>
            <button className="search-cat-chip" onClick={() => { setActiveCat(c => c === "Fun Activities" ? "" : "Fun Activities"); setCurrentPage(1); }}
              style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"8px 18px", borderRadius:100, border:`2px solid ${activeCat === "Fun Activities" ? "#7C3AED" : "rgba(124,58,237,0.25)"}`, background: activeCat === "Fun Activities" ? "rgba(124,58,237,0.08)" : "rgba(124,58,237,0.04)", color: activeCat === "Fun Activities" ? "#7C3AED" : "#5B21B6", fontSize:14, fontWeight: activeCat === "Fun Activities" ? 800 : 600, cursor:"pointer", fontFamily:font, transition:"all 0.18s" }}>
              <span style={{ fontSize:16 }}>🎭</span> Fun Activities
              {activeCat === "Fun Activities" && <span style={{ fontSize:10, fontWeight:700 }}>✓</span>}
            </button>
          </div>
        )}

        {/* Fun Activities results panel */}
        {activeCat === "Fun Activities" ? (
          <div style={{ background:"#fff", borderRadius:18, border:"1.5px solid rgba(124,58,237,0.15)", padding:"24px 20px" }}>
            <FunActivitiesSection
              heading="🎭 Fun Activities"
              subheading="Fixed-price entertainment add-ons · Confirmed within 2 hours"
              grid={true}
            />
          </div>
        ) : (
          /* Vendor results */
          !loading && vendors.length === 0 ? (
            <div style={{ padding: "48px 0 24px" }}>
              <div style={{ textAlign: "center", background: "#FFFCF5", borderRadius: 20, border: "1.5px solid rgba(196,122,46,0.12)", padding: "48px 28px 40px", boxShadow: "0 2px 16px rgba(139,69,19,0.05)" }}>
                <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(196,122,46,0.08)", border: "1.5px solid rgba(196,122,46,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, margin: "0 auto 18px" }}>
                  {activeCat ? (CAT_EMOJI[activeCat] || "🔍") : "🔍"}
                </div>
                <h3 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "1.6rem", fontWeight: 300, color: "#2C1A0E", margin: "0 0 10px" }}>
                  No {activeCat || "vendors"} found
                </h3>
                <p style={{ fontSize: 13.5, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 24px", lineHeight: 1.6, maxWidth: 340, marginLeft: "auto", marginRight: "auto" }}>
                  {rawBudget ? "Try increasing your budget or removing the budget filter." : localLoc ? `No results in ${localLoc} — try removing the location filter.` : "Try a different category or tell us what you need."}
                </p>
                <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                  {rawBudget && (
                    <button onClick={() => navigate(`/search?categories=${rawCats.join(",")}&locations=${rawLocs.join(",")}&q=${encodeURIComponent(rawQuery)}`)}
                      style={{ padding: "10px 22px", borderRadius: 100, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 4px 14px rgba(196,122,46,0.3)" }}>
                      Remove budget filter →
                    </button>
                  )}
                  <button onClick={handleTalkToTendr}
                    style={{ padding: "10px 22px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                    Ask Tendr Team
                  </button>
                </div>
              </div>
              <TalkToTendrStrip onTalk={handleTalkToTendr} serviceType={activeCat} />
            </div>
          ) : (
            <VendorList_ListingPage
              vendors={vendors}
              serviceType={activeCat}
              locationType={rawLocs.length === 1 ? rawLocs[0] : ""}
              isLoading={loading}
              paginationInfo={pagination}
              handleShowMore={() => setCurrentPage(p => p + 1)}
              sortBy={sortBy}
              sortOrder={sortOrder}
              setSortBy={setSortBy}
              setSortOrder={setSortOrder}
              isLoggedIn={true}
              hideCompare={true}
              requireFormBeforeChat={true}
              compareSelected={compareSelected}
              onToggleCompare={toggleCompare}
            />
          )
        )}
      </div>
      <style>{`
        @media (max-width: 639px) {
          .search-filter-bar { padding: 10px 12px !important; margin-bottom: 8px !important; }
          .search-filter-chip { padding: 3px 9px !important; font-size: 10px !important; }
          .search-date-input { padding: 3px 9px !important; font-size: 10px !important; }
          .search-cat-chip { padding: 6px 13px !important; font-size: 12px !important; }
          .search-filter-budget-wrapper { min-width: 0 !important; }
        }
      `}</style>

      <AuthModal
        open={authModalOpen}
        onClose={() => { setAuthModalOpen(false); setPendingTendrChat(false); }}
        onSuccess={() => {
          setAuthModalOpen(false);
          if (pendingTendrChat) { setPendingTendrChat(false); openBaatKaroChat(); }
        }}
      />

      {/* Gallery modal */}
      {galleryOpen && (
        <div onClick={() => setGalleryOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#FFFCF5", borderRadius: 20, width: "min(92vw,900px)", maxHeight: "85vh", display: "flex", flexDirection: "column", fontFamily: font, boxShadow: "0 24px 80px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 22px", borderBottom: "1px solid rgba(196,122,46,0.12)" }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", margin: 0 }}>🖼 Decoration Gallery</h3>
              <button onClick={() => setGalleryOpen(false)} style={{ width: 32, height: 32, borderRadius: "50%", background: "#f3f4f6", border: "none", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>
            <div style={{ overflowY: "auto", padding: 16, flex: 1 }}>
              {galleryLoading ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: "rgba(107, 58, 31, 0.7)", fontSize: 14 }}>Loading gallery...</div>
              ) : galleryPhotos.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: "rgba(107, 58, 31, 0.7)", fontSize: 14 }}>No photos available.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                  {galleryPhotos.map((url, i) => (
                    <div key={i} style={{ position: "relative", borderRadius: 12, overflow: "hidden", aspectRatio: "4/3" }}>
                      <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                      <a href={url} download target="_blank" rel="noreferrer" style={{ position: "absolute", bottom: 8, right: 8, width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, textDecoration: "none" }}>⬇</a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
