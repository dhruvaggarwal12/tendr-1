import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { EventIdeasPanel } from "../utils/eventIdeas";
import { DISCOUNT_PERCENT } from "../utils/referral";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { logout, restorePersonalAccount } from "../redux/authSlice";
import { goToListYourService } from "../utils/listYourService";
import { removeVendorFromCompare, clearVendorCompare, clearFinalisedVendor, setFilters } from "../redux/listingFiltersSlice";
import { useChatOverlay } from "../context/ChatContext";
import { useBookVendors } from "../context/BookVendorsContext";
import { usePriceEstimator } from "../context/PriceEstimatorContext";
import tendrLogo from "../assets/logos/tendr-logo-secondary.png";
import { FaChevronDown, FaTimes, FaInstagram, FaFacebookF, FaWhatsapp } from "react-icons/fa";
import SearchOverlay from "./SearchOverlay";
import CompareModal from "./CompareModal";
import DeleteAccountModal from "./DeleteAccountModal";
import TimelinePopup from "./TimelinePopup";
import BudgetPopup from "./BudgetPopup";
import ArtistsPreviewPopup from "./ArtistsPreviewPopup";

const font = "'Outfit', sans-serif";
const STEPS = ["Plan", "Browse", "Chat", "Pay"];
const PERFORMER_SERVICE_TYPES = new Set(['Singer', 'Band', 'Anchor', 'Choreographer', 'Musician', 'Emcee']);
const vendorPath = (svc, fromPlan) =>
  PERFORMER_SERVICE_TYPES.has(svc)
    ? `/artists/${encodeURIComponent(svc)}`
    : `/listings?serviceType=${encodeURIComponent(svc)}${fromPlan ? '&fromPlan=1' : ''}`;
const SIDEBAR_W = 220; // px
// How many currently-mounted HamburgerNav instances have applied the body.marginLeft
// sidebar offset — see the useLayoutEffect below for why this needs to be a count,
// not a boolean.
let sidebarMarginRefCount = 0;

const BASE_SPLITS = {
  Caterer:      { pct: 40, emoji: "🍽️", label: "Catering" },
  Decorator:    { pct: 25, emoji: "🎨", label: "Decoration" },
  Photographer: { pct: 20, emoji: "📸", label: "Photography" },
  "DJ Setup":   { pct: 15, emoji: "🎵", label: "DJ & Music" },
  Anchor:       { pct: 10, emoji: "🎤", label: "Anchor" },
  Transport:    { pct: 8,  emoji: "🚗", label: "Transport" },
  Mehendi:      { pct: 8,  emoji: "🌿", label: "Mehendi" },
  Makeup:       { pct: 12, emoji: "💄", label: "Makeup" },
};

function normalizeSplit(services, budget) {
  const raw   = services.map(s => ({ s, pct: BASE_SPLITS[s]?.pct ?? 10 }));
  const total = raw.reduce((a, b) => a + b.pct, 0);
  return raw.map(r => ({
    service: r.s,
    pct:    Math.round((r.pct / total) * 100),
    amount: Math.round((r.pct / total) * budget),
    emoji:  BASE_SPLITS[r.s]?.emoji ?? "✦",
    label:  BASE_SPLITS[r.s]?.label ?? r.s,
  }));
}

function fmtINR(n) { return `₹${Number(n).toLocaleString("en-IN")}`; }

// Converts a 6-digit hex color to an "r,g,b" string for embedding in rgba(...).
// Falls back to the default gold's rgb triple if given anything else.
function hexToRgbTriple(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "196,122,46";
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

// title: shown in center; showReviewPay: Review & Pay button; active: journey step
// noSidebar: force drawer mode (use on form-filling pages like EventPlanning)
// accentColor/accentColorLight: override the sidebar's gold brand accent — used on
// artist-type listing pages so the sidebar matches that type's card color.
export default function HamburgerNav({ title = "", showReviewPay = false, active = "", noSidebar = false, noCompare = false, showBack = false, hideTopBar = false, accentColor = "#C47A2E", accentColorLight = "#CCAB4A" }) {
  const gold       = accentColor;
  const goldLt     = accentColorLight;
  const goldRgb    = hexToRgbTriple(accentColor);
  const goldLtRgb  = hexToRgbTriple(accentColorLight);
  const navigate   = useNavigate();
  const location   = useLocation();
  const dispatch   = useDispatch();
  const { openVendorChat } = useChatOverlay();
  const { openBookVendors } = useBookVendors();
  const { openPriceEstimator } = usePriceEstimator();

  // Track viewport width — sidebar only on desktop (≥1024px)
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" && window.innerWidth >= 1024);
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  // Fixed sidebar mode = desktop AND not explicitly disabled
  const isSidebar = isDesktop && !noSidebar;

  // All state declared before any useEffect that references them
  const [sidebarOpen,   setSidebarOpen]   = useState(true);
  const [drawerOpen,    setDrawerOpen]    = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [profileOpen,   setProfileOpen]   = useState(false);
  const [savedOpen,       setSavedOpen]       = useState(false);
  const [searchOverlay,   setSearchOverlay]   = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [bookmarkTick,  setBookmarkTick]  = useState(0);
  const getSavedVendors = () => { try { return JSON.parse(localStorage.getItem("tendr_saved_vendors") || "[]"); } catch { return []; } };
  const removeSaved = (id) => { localStorage.setItem("tendr_saved_vendors", JSON.stringify(getSavedVendors().filter(v => v._id !== id))); setBookmarkTick(t => t + 1); };
  // Saved vendor mini-form (shown before opening profile)
  const [savedMiniForm, setSavedMiniForm] = useState({ eventType: "", date: "", location: "", guests: "", occasion: "" });
  const [savedMiniOpen, setSavedMiniOpen] = useState(false);
  const [savedVendorTarget, setSavedVendorTarget] = useState(null);
  const CITIES_LIST = ["Delhi", "Noida", "Greater Noida", "Ghaziabad"];
  const openSavedVendor = (v) => { setSavedVendorTarget(v); setSavedMiniOpen(true); setBookmarksOpen(false); };
  const [reviewPopup,   setReviewPopup]   = useState(false);
  const [searchQuery,      setSearchQuery]      = useState("");
  const [showSuggest,      setShowSuggest]      = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [timelinePopupOpen, setTimelinePopupOpen] = useState(false);
  const [budgetPopupOpen,   setBudgetPopupOpen]   = useState(false);
  const [artistsPopupOpen,  setArtistsPopupOpen]  = useState(false);
  const profileRef = useRef(null);

  const SEARCH_SUGGESTIONS = [
    { text: "Photographers in Delhi", cat: "Photographer", loc: "Delhi" },
    { text: "Caterers in Noida", cat: "Caterer", loc: "Noida" },
    { text: "DJ for birthday party", cat: "DJ Setup" },
    { text: "Wedding decorators", cat: "Decorator" },
    { text: "Photographers in Ghaziabad", cat: "Photographer", loc: "Ghaziabad" },
  ];
  const SVC_KW2 = { caterer: "Caterer", catering: "Caterer", food: "Caterer", decorator: "Decorator", decoration: "Decorator", decor: "Decorator", photographer: "Photographer", photography: "Photographer", dj: "DJ Setup", music: "DJ Setup" };
  const LOC_KW2 = { delhi: "Delhi", noida: "Noida", gurgaon: "Gurgaon", gurugram: "Gurgaon", ghaziabad: "Ghaziabad", "greater noida": "Greater Noida" };
  const PAGE_KW2 = { budget: "/budget-picker", "gift hamper": "/gifting", "gift hampers": "/gifting", hampers: "/gifting", cakes: "/gift-hampers-cakes", gifting: "/gifting", timeline: "/timeline-picker", invitation: "/invitation", flyer: "/invitation", invite: "/invitation", rsvp: "/invitation", "guest list": "/invitation", stationery: "/stationery", aftermovie: "/stationery", "decor analyser": "/decor-analyser", "decor analyzer": "/decor-analyser", "venue photo": "/decor-analyser", guides: "/guides", community: "/community" };

  const handleNavSearch = (q) => {
    const query = q || searchQuery;
    if (!query.trim()) return;
    const lower = query.toLowerCase();
    const pageHref = Object.entries(PAGE_KW2).find(([k]) => lower.includes(k))?.[1];
    if (pageHref) { navigate(pageHref); setSearchQuery(""); setShowSuggest(false); return; }
    const cats = [...new Set(Object.entries(SVC_KW2).filter(([k]) => lower.includes(k)).map(([,v]) => v))];
    const locs = [...new Set(Object.entries(LOC_KW2).filter(([k]) => lower.includes(k)).sort((a,b)=>b[0].length-a[0].length).map(([,v]) => v))];
    const budgetM = lower.match(/(?:under|below|₹)\s*(\d[\d,]*)\s*k?/i);
    const budget = budgetM ? parseFloat(budgetM[1].replace(/,/g,"")) * (/k\b/.test(budgetM[0]) ? 1000 : 1) : null;
    const isUnknown = query.trim().length > 2 && cats.length === 0 && locs.length === 0 && !budget;
    if (isUnknown) { navigate(`/search?unknown=1&q=${encodeURIComponent(query)}`); }
    else {
      const p = new URLSearchParams();
      if (cats.length) p.set("categories", cats.join(","));
      if (locs.length) p.set("locations", locs.join(","));
      if (budget) p.set("budget", budget);
      p.set("q", query);
      navigate(`/search?${p.toString()}`);
    }
    setSearchQuery(""); setShowSuggest(false);
  };

  const filteredSuggestions = searchQuery.length > 0
    ? SEARCH_SUGGESTIONS.filter(s => s.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : SEARCH_SUGGESTIONS.slice(0, 4);

  const { user, token } = useSelector((s) => s.auth);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  // Dual-identity account (picked vendor/coordinator at signup, or currently
  // viewing the professional side) — show Personal/Professional instead of a
  // single Dashboard button.
  const hasDualIdentity = !!user?.professional?.type || (() => {
    try { return !!localStorage.getItem("tendr_personal_token"); } catch { return false; }
  })();
  const compareSelected  = useSelector((s) => s.listingFilters.compareSelected || []);
  const finalisedVendors = useSelector((s) => s.listingFilters.finalisedVendors || {});
  const finalisedCount   = Object.keys(finalisedVendors).length;
  const ghCartCount      = useSelector(s => s.giftHamperCart?.items?.length || 0);

  // Push body content right when sidebar is active and open. Uses useLayoutEffect (not
  // useEffect) so this applies synchronously before paint, and ref-counts across mounts
  // (see sidebarMarginRefCount) because on a page-to-page navigation the outgoing and
  // incoming HamburgerNav instances can both be mounted at once — an unconditional clear
  // in the first one's cleanup would otherwise wipe out the margin the second just set,
  // hiding the first ~220px of the new page behind the (opaque) sidebar.
  useLayoutEffect(() => {
    if (isSidebar && sidebarOpen) {
      sidebarMarginRefCount++;
      document.body.style.marginLeft = `${SIDEBAR_W}px`;
      return () => {
        sidebarMarginRefCount = Math.max(0, sidebarMarginRefCount - 1);
        // Only the LAST sidebar instance to unmount clears the margin — during a route
        // transition into/out of a sidebar page, the outgoing and incoming HamburgerNav
        // can briefly both be mounted with this effect having already run on both, and
        // an unconditional clear in the first one's cleanup would wipe out the margin the
        // second one just set, leaving page content rendered behind the (opaque) sidebar.
        if (sidebarMarginRefCount === 0) document.body.style.marginLeft = "";
      };
    }
    document.body.style.marginLeft = "";
  }, [isSidebar, sidebarOpen]);
  const FALLBACK = "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=200&q=80";

  useEffect(() => {
    const h = (e) => { if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Listen for save/unsave events from VendorList_ListingPage to refresh sidebar count
  useEffect(() => {
    const onSaved = () => setBookmarkTick(t => t + 1);
    window.addEventListener("tendr:saved-updated", onSaved);
    window.addEventListener("tendr:timeline-saved", onSaved);
    window.addEventListener("tendr:budget-saved", onSaved);
    return () => { window.removeEventListener("tendr:saved-updated", onSaved); window.removeEventListener("tendr:timeline-saved", onSaved); window.removeEventListener("tendr:budget-saved", onSaved); };
  }, []);

  // Close any open panel/drawer on Esc
  useEffect(() => {
    const onEsc = () => {
      if (drawerOpen)       { setDrawerOpen(false);       return; }
      if (compareModalOpen) { setCompareModalOpen(false); return; }
      if (profileOpen)      { setProfileOpen(false);      return; }
      if (bookmarksOpen)    { setBookmarksOpen(false);    return; }
      if (savedOpen)        { setSavedOpen(false);        return; }
      if (searchOverlay)    { setSearchOverlay(false);    return; }
    };
    document.addEventListener("tendr:esc", onEsc);
    return () => document.removeEventListener("tendr:esc", onEsc);
  }, [drawerOpen, compareModalOpen, profileOpen, bookmarksOpen, savedOpen, searchOverlay]);

  // Check backend: if user has a paid EventPlan, silently clear Review & Pay state
  useEffect(() => {
    if (!token || !finalisedCount || user?.isAdmin) return;
    const BASE = import.meta.env.VITE_BASE_URL;
    fetch(`${BASE}/event-plans`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        const plans = data.plans || data.eventPlans || (Array.isArray(data) ? data : []);
        const hasPaid = plans.some(p => ["in_progress", "completed"].includes(p.status));
        if (hasPaid) {
          dispatch(clearFinalisedVendor());
          try {
            localStorage.removeItem("tendr_finalised");
            Object.keys(localStorage).filter(k => k.startsWith("finalisedVendors_")).forEach(k => localStorage.removeItem(k));
          } catch {}
        }
      })
      .catch(() => {});
  }, [token, finalisedCount]); // eslint-disable-line

  const close = () => setDrawerOpen(false);

  const listingServiceType  = useSelector((s) => s.listingFilters.serviceType);
  const formData            = useSelector((s) => s.eventPlanning.formData || {});
  const formEventType       = formData.eventType;
  const selectedVendors     = useSelector((s) => s.eventPlanning.selectedVendors || []);
  const bookingType         = useSelector((s) => s.eventPlanning.bookingType || "");

  // Form is fully filled only when ALL 5 fields are answered
  const isFormFilled = !!(
    (formData.eventType && formData.guests && formData.budget && formData.location && formData.date) ||
    finalisedCount > 0 ||
    (() => {
      try {
        const d = JSON.parse(localStorage.getItem("tendr_ep_session") || "{}");
        const fd = d.formData || {};
        return !!(fd.eventType && fd.guests && fd.budget && fd.location && fd.date);
      } catch { return false; }
    })()
  );
  // Disable Browse Vendors for logged-in non-admin customers who haven't filled the whole form
  const browseDisabled = false;

  // Pages where the user is deep in the vendor flow — always send to listings
  const vendorFlowPaths = ["/listings", "/vendor/", "/booking/review", "/booking/payment", "/chat", "/chats", "/dashboard", "/search"];
  const isOnVendorFlow = vendorFlowPaths.some(p => location.pathname.startsWith(p));
  const isHomePage = location.pathname === "/";

  // Floating cluster helpers
  const savedVendorCount = (() => { void bookmarkTick; return getSavedVendors().length; })();
  const hasActiveActions = finalisedCount > 0 || ghCartCount > 0 || compareSelected.length > 0 || savedVendorCount > 0;
  // Desktop: cluster only on home page; sidebar shows them on all other pages
  // Mobile: cluster on ALL pages but only when there are active items
  const shouldRenderCluster = isDesktop ? (isHomePage && hasActiveActions) : hasActiveActions;

  const [vendorPickerOpen, setVendorPickerOpen] = useState(false);

  const handleBrowseVendors = () => {
    setVendorPickerOpen(true);
  };


  const NAV_SECTIONS = [
    { label: "Vendors", items: [
      { label: "Book Vendors",       href: "/booking", activePaths: ["/booking", "/plan-event", "/listings", "/search", "/baat-karo"], onClickOverride: () => { close(); openBookVendors(); } },
      { label: "Artists",            href: "/artists", activePaths: ["/artists"], onClickOverride: () => setArtistsPopupOpen(true) },
      { label: "Plan an Occasion",   href: "/", onClickOverride: () => { close(); navigate("/?openOccasionFlow=1"); } },
      { label: "List Your Service",  href: "/vendor/register", onClickOverride: () => goToListYourService(navigate, { user, token }) },
    ]},
    { label: "Our Products", items: [
      { label: "Gift Hampers",          href: "/gifting" },
      { label: "Wedding Stationeries",  href: "/stationery" },
      { label: "Fun Activities",        href: "/fun-activities" },
    ]},
    { label: "Tools", items: [
      { label: "Decor Analyser", href: "/decor-analyser", activePaths: ["/decor-analyser"] },
      { label: "Timeline",         href: "/timeline-picker", activePaths: ["/timeline-picker","/timeline","/prebuilt-timeline"],
        onClickOverride: () => { try { const d = localStorage.getItem("tendr_timeline_v2"); const s = d ? JSON.parse(d) : null; if (s?.phases?.length > 0) { setTimelinePopupOpen(true); } else { window.open("/timeline-picker", "_blank"); } } catch { window.open("/timeline-picker", "_blank"); } } },
      { label: "Budget Allocator", href: "/budget-picker", activePaths: ["/budget-picker","/budget-allocator"],
        onClickOverride: () => { try { const d = localStorage.getItem("tendr_budget_v2"); const s = d ? JSON.parse(d) : null; if (s?.totalBudget) { setBudgetPopupOpen(true); } else { window.open("/budget-picker", "_blank"); } } catch { window.open("/budget-picker", "_blank"); } } },
      { label: "Price Estimator",  href: "/price-estimator", activePaths: ["/price-estimator"], onClickOverride: () => { close(); openPriceEstimator(); } },
      { label: "Find by Style",   href: "/find-by-style", activePaths: ["/find-by-style"] },
      { label: "Equipment Generator", href: "/equipment-generator", activePaths: ["/equipment-generator"], onClickOverride: () => { close(); window.open("/equipment-generator", "_blank"); } },
      { label: "Guest List & Invites", href: "/invitation", activePaths: ["/invitation"], onClickOverride: () => { close(); window.open("/invitation", "_blank"); } },
    ]},
    { label: "Community", items: [
      { label: "Guide Store",     href: "/guides",     activePaths: ["/guides"] },
      { label: "Community Wall",  href: "/community",  activePaths: ["/community"] },
    ]},
    ...(user?.isAdmin ? [{ label: "Memories", hideOnMobile: true, items: [
      { label: "Memories (Preview)", href: "/memories" },
    ]}] : []),
    { label: "Company", items: [
      { label: "🎁 Refer & Earn", href: "/dashboard#refer-earn", tag: `${DISCOUNT_PERCENT}% off`, onClickOverride: () => {
          close();
          if (!user?._id) { navigate("/login", { state: { returnTo: "/dashboard#refer-earn" } }); return; }
          navigate("/dashboard");
          setTimeout(() => document.getElementById("refer-earn")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
        } },
      { label: "About Us",   href: "/about-us" },
      { label: "Contact Us", href: "/contact-us" },
    ]},
  ];

  // ─────────────────────────────────────────────────────────────────────────
  // SIDEBAR MODE (desktop ≥1024px, default)
  // ─────────────────────────────────────────────────────────────────────────
  if (isSidebar) {
    return (
      <>
        {/* Collapse arrow — shows when sidebar is closed */}
        {!sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(true)}
            style={{ position: "fixed", left: 0, top: "50%", transform: "translateY(-50%)", zIndex: 201, width: 22, height: 48, background: "linear-gradient(180deg,#3D2410,#2C1A0C)", border: "none", borderRadius: "0 8px 8px 0", color: `${goldLt}`, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "3px 0 12px rgba(0,0,0,0.2)" }}
            title="Open navigation"
          >›</button>
        )}

        {/* Fixed left sidebar */}
        {sidebarOpen && (
        <aside style={{
          position: "fixed", left: 0, top: 0, zIndex: 200,
          width: SIDEBAR_W, height: "100vh",
          background: "radial-gradient(ellipse 140% 60% at 0% 0%, #6B3D1C 0%, transparent 55%), radial-gradient(ellipse 120% 50% at 100% 100%, #4A270F 0%, transparent 60%), linear-gradient(170deg,#55300F 0%,#331D0B 100%)",
          display: "flex", flexDirection: "column",
          boxShadow: "4px 0 24px rgba(0,0,0,0.15)",
          overflowY: "auto", overflowX: "hidden",
          fontFamily: font,
        }}>
          {/* Faint dot texture — the same quiet motif used on the tool-page heroes,
              so the sidebar reads as part of one design system instead of a flat
              brand-colour fill */}
          <div aria-hidden style={{ position: "fixed", left: 0, top: 0, width: SIDEBAR_W, height: "100vh", backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)", backgroundSize: "18px 18px", pointerEvents: "none", zIndex: 0 }} />
          <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", minHeight: "100%" }}>

          {/* Logo + collapse arrow */}
          <div style={{ padding: "22px 18px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div onClick={() => navigate("/")} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, background: `linear-gradient(145deg,#E3A857,${gold})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 3px 10px rgba(${goldRgb},0.45), inset 0 1px 0 rgba(255,255,255,0.25)` }}>
                <img src={tendrLogo} alt="" style={{ height: 18, display: "block" }} />
              </div>
              <div>
                <div style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: 19, fontWeight: 600, color: "#FFF3E0", lineHeight: 1 }}>tendr</div>
                <p style={{ fontSize: 9, color: "rgba(255,243,224,0.42)", margin: "3px 0 0", letterSpacing: "0.05em" }}>We Curate, You Celebrate</p>
              </div>
            </div>
            <button className="tap-target" onClick={() => setSidebarOpen(false)}
              style={{ width: 24, height: 24, borderRadius: "50%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.45)", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
              title="Close navigation"
            >‹</button>
          </div>

          {/* Back button — desktop sidebar */}
          {showBack && (
            <div style={{ padding: "10px 16px 0", flexShrink: 0 }}>
              <button
                onClick={() => navigate(-1)}
                style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 9, padding: "7px 14px", cursor: "pointer", color: `${goldLt}`, fontFamily: font, fontSize: 13, fontWeight: 700, width: "100%" }}
              >
                <span style={{ fontSize: 16 }}>←</span> Back
              </button>
            </div>
          )}

          {/* Search bar + suggestions */}
          <div style={{ padding: "10px clamp(10px,3vw,14px) 0", borderBottom: "1px solid rgba(255,255,255,0.08)", flexShrink: 0 }}>
            <style>{`.sb-search::placeholder{color:rgba(255,243,224,0.3);}`}</style>
            <div style={{ display: "flex", alignItems: "center", background: "rgba(0,0,0,0.18)", border: "1px solid rgba(255,255,255,0.09)", boxShadow: "inset 0 1px 3px rgba(0,0,0,0.25)", borderRadius: showSuggest && (searchQuery.length > 0 || true) ? "100px 100px 0 0" : 100 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgba(255,243,224,0.38)" strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink: 0, marginLeft: 11 }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                className="sb-search"
                type="text"
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setShowSuggest(true); }}
                onFocus={() => setShowSuggest(true)}
                onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
                onKeyDown={e => { if (e.key === "Enter") { handleNavSearch(); setShowSuggest(false); } }}
                placeholder="Search vendors, tools..."
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", padding: "9px 8px 9px 8px", fontSize: 12, color: "#FFF3E0", fontFamily: font }}
              />
              <button className="tap-target" onClick={() => { handleNavSearch(); setShowSuggest(false); }}
                style={{ width: 26, height: 26, margin: "0 3px 0 0", borderRadius: "50%", background: `rgba(${goldRgb},0.25)`, border: "none", cursor: "pointer", color: "#FFCC66", fontSize: 13, lineHeight: 1, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>›</button>
            </div>
            {/* Suggestions dropdown */}
            {showSuggest && (
              <div style={{ background: "rgba(20,10,5,0.97)", border: "1px solid rgba(255,255,255,0.08)", borderTop: "none", borderRadius: "0 0 8px 8px", overflow: "hidden", marginBottom: 8 }}>
                {filteredSuggestions.length === 0 && <div style={{ padding: "10px 12px", fontSize: 11, color: "rgba(255,255,255,0.4)" }}>Type to search...</div>}
                {filteredSuggestions.map((s, i) => (
                  <button key={i}
                    onMouseDown={() => { handleNavSearch(s.text); setShowSuggest(false); }}
                    style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 12px", background: "transparent", border: "none", fontSize: 11.5, color: "rgba(255,255,255,0.75)", cursor: "pointer", fontFamily: font, borderBottom: i < filteredSuggestions.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}
                    onMouseEnter={e => e.currentTarget.style.background = `rgba(${goldRgb},0.15)`}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    🔍 {s.text}
                  </button>
                ))}
              </div>
            )}
          </div>


          {/* Journey progress — shown when active prop is passed */}
          {active && (
            <div style={{ padding: "14px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
                <span style={{ width: 4, height: 4, borderRadius: "50%", background: "#FFCC66", flexShrink: 0 }} />
                <p style={{ fontSize: 9, fontWeight: 800, color: "rgba(255,204,102,0.8)", textTransform: "uppercase", letterSpacing: "0.16em", margin: 0 }}>Your Journey</p>
              </div>
              <style>{`@keyframes journey-pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,204,102,0.45)}50%{box-shadow:0 0 0 5px rgba(255,204,102,0)}}`}</style>
              <div style={{ display: "flex", alignItems: "center" }}>
                {STEPS.map((step, i) => {
                  const activeIdx = STEPS.indexOf(active);
                  const isDone   = i < activeIdx;
                  const isActive = i === activeIdx;
                  return (
                    <React.Fragment key={step}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, flexShrink: 0 }}>
                        <div style={{
                          width: isActive ? 25 : 22, height: isActive ? 25 : 22, borderRadius: "50%",
                          background: isDone ? `linear-gradient(145deg,#E3A857,${gold})` : isActive ? `linear-gradient(145deg,${gold},#8A4A1E)` : "rgba(255,255,255,0.06)",
                          border: isActive ? "2px solid #FFCC66" : isDone ? "2px solid rgba(227,168,87,0.5)" : "1.5px solid rgba(255,255,255,0.14)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: isActive ? 10 : 9, fontWeight: 800, color: isDone ? "#3A2008" : isActive ? "#FFF3E0" : "rgba(255,255,255,0.3)",
                          fontFamily: "'Cormorant Garamond', Georgia, serif",
                          animation: isActive ? "journey-pulse 2s ease-in-out infinite" : "none",
                          transition: "all 0.2s",
                        }}>
                          {isDone ? "✓" : i + 1}
                        </div>
                        <span style={{ fontSize: 9, fontWeight: isActive ? 700 : 400, color: isActive ? "#FFCC66" : isDone ? "#D9B47E" : "rgba(255,255,255,0.3)", whiteSpace: "nowrap" }}>{step}</span>
                      </div>
                      {i < STEPS.length - 1 && <div style={{ flex: 1, height: 2, background: isDone ? `linear-gradient(90deg,${gold},#E3A857)` : "rgba(255,255,255,0.08)", margin: "0 3px 15px", borderRadius: 2 }} />}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sign In — for logged-out users, shown prominently near top */}
          {!token && (
            <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column", gap: 7 }}>
              <button onClick={() => navigate("/login", { state: { returnTo: window.location.pathname + window.location.search } })}
                style={{ width: "100%", padding: "11px", borderRadius: 11, border: "1px solid rgba(255,255,255,0.3)", background: `linear-gradient(135deg,#E3A857,${gold})`, color: "#FFF3E0", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: `0 4px 14px rgba(${goldRgb},0.4), inset 0 1px 0 rgba(255,255,255,0.3)` }}>
                Sign In / Sign Up →
              </button>
              {compareSelected.length > 0 && (
                <button onClick={() => setCompareModalOpen(true)} style={{ width: "100%", padding: "7px", borderRadius: 7, border: `1.5px solid rgba(${goldRgb},0.35)`, background: `rgba(${goldRgb},0.1)`, color: `${goldLt}`, fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
                  🔀 Compare
                  <span style={{ background: `${goldLt}`, color: "#1C0900", borderRadius: 100, padding: "1px 7px", fontSize: 10, fontWeight: 800 }}>{compareSelected.length}</span>
                </button>
              )}
            </div>
          )}

          {/* User info */}
          {token && user && (
            <div style={{ padding: "14px 16px", borderBottom: `1px solid rgba(${goldRgb},0.1)` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <div style={{ width: 34, height: 34, borderRadius: "50%", background: `linear-gradient(135deg,${gold},${goldLt})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, fontWeight: 800, flexShrink: 0 }}>
                  {user.name?.[0]?.toUpperCase() || "U"}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name}</div>
                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 7 }}>
                {hasDualIdentity ? (
                  <>
                    <button onClick={() => { dispatch(restorePersonalAccount()); navigate("/dashboard"); }}
                      style={{ flex: 1, padding: "6px", borderRadius: 7, border: `1px solid rgba(${goldRgb},0.3)`, background: `rgba(${goldRgb},0.1)`, color: `${goldLt}`, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: font }}>Personal</button>
                    <button onClick={() => navigate("/account/professional")}
                      style={{ flex: 1, padding: "6px", borderRadius: 7, border: `1px solid rgba(${goldRgb},0.3)`, background: `rgba(${goldRgb},0.1)`, color: `${goldLt}`, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: font }}>Professional</button>
                  </>
                ) : (
                  <button onClick={() => {
                    if (user?.isAdmin) { navigate("/AdminDashboard"); return; }
                    if (user?.serviceType) {
                      navigate("/vendor/dashboard");
                      return;
                    }
                    navigate("/dashboard");
                  }} style={{ flex: 1, padding: "6px", borderRadius: 7, border: `1px solid rgba(${goldRgb},0.3)`, background: `rgba(${goldRgb},0.1)`, color: `${goldLt}`, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: font }}>Dashboard</button>
                )}
              </div>
              {/* Review & Pay if vendors finalised */}
              {!isHomePage && finalisedCount > 0 && (
                <button onClick={() => navigate("/booking/review")} style={{ width: "100%", marginTop: 7, padding: "7px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,#15803d,#22c55e)", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  Review & Pay ({finalisedCount}) →
                </button>
              )}
              {compareSelected.length > 0 && (
                <button onClick={() => setCompareModalOpen(true)} style={{ width: "100%", marginTop: 7, padding: "7px", borderRadius: 7, border: `1.5px solid rgba(${goldRgb},0.35)`, background: `rgba(${goldRgb},0.1)`, color: `${goldLt}`, fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
                  🔀 Compare Vendors
                  <span style={{ background: `${goldLt}`, color: "#1C0900", borderRadius: 100, padding: "1px 7px", fontSize: 10, fontWeight: 800 }}>{compareSelected.length}</span>
                </button>
              )}
            </div>
          )}

          {/* My Services checklist — only in normal (you-do-it) booking flow */}
          {selectedVendors.length > 0 && (location.pathname.startsWith('/listings') || location.pathname.startsWith('/vendor/')) && bookingType === 'you-do-it' && (
            <div style={{ padding: "10px 16px", borderBottom: `1px solid rgba(${goldRgb},0.1)` }}>
              <p style={{ fontSize: 9, fontWeight: 800, color: `rgba(${goldLtRgb},0.95)`, textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 8px" }}>My Services</p>
              {selectedVendors.map(svc => {
                const isBooked = !!finalisedVendors[svc];
                return (
                  <div key={svc} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <div style={{ width: 16, height: 16, borderRadius: "50%", flexShrink: 0, background: isBooked ? "#22c55e" : `rgba(${goldRgb},0.15)`, border: isBooked ? "none" : `1.5px solid rgba(${goldRgb},0.3)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#fff", fontWeight: 800 }}>
                      {isBooked ? "✓" : ""}
                    </div>
                    <span style={{ flex: 1, fontSize: 12, color: isBooked ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.55)", fontWeight: isBooked ? 700 : 400 }}>{svc}</span>
                    <button
                      onClick={() => navigate(vendorPath(svc, bookingType === 'you-do-it'))}
                      style={{ flexShrink: 0, padding: "3px 10px", borderRadius: 6, border: "none", background: isBooked ? "rgba(34,197,94,0.18)" : `rgba(${goldRgb},0.22)`, color: isBooked ? "#4ade80" : `${goldLt}`, fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: font }}
                    >
                      {isBooked ? "✓ Done" : "Browse →"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Nav sections */}
          <div style={{ padding: "10px 0" }}>
            {NAV_SECTIONS.map((sec, si) => (
              <div key={sec.label} style={{ marginBottom: 2 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 16px 6px" }}>
                  <span style={{ width: 3, height: 3, borderRadius: "50%", background: "rgba(255,204,102,0.7)", flexShrink: 0 }} />
                  <span style={{ fontSize: 9, fontWeight: 800, color: "rgba(255,204,102,0.85)", textTransform: "uppercase", letterSpacing: "0.16em", textAlign: "left" }}>{sec.label}</span>
                </div>
                {sec.items.map(item => {
                  const isSoon     = !!item.comingSoon;
                  const isDisabled = !!item.disabled;
                  const pathMatch = item.activeBookingType
                    ? (item.activePaths || []).some(p => location.pathname === p || location.pathname.startsWith(p))
                    : (location.pathname === item.href ||
                       (item.href !== "/" && location.pathname.startsWith(item.href)) ||
                       (item.activePaths || []).some(p => location.pathname === p || location.pathname.startsWith(p)));
                  const isActive = !isSoon && !isDisabled && pathMatch &&
                    (!item.activeBookingType || bookingType === item.activeBookingType);
                  const timelineSaved  = item.href === "/timeline-picker"  && (() => { try { const raw = localStorage.getItem("tendr_timeline_v2"); if (!raw) return false; const d = JSON.parse(raw); return d?.phases?.length > 0; } catch { return false; } })();
                  const budgetSaved    = item.href === "/budget-picker"     && (() => { try { const raw = localStorage.getItem("tendr_budget_v2"); if (!raw) return false; const d = JSON.parse(raw); return !!d?.totalBudget; } catch { return false; } })();
                  if (isSoon) {
                    return (
                      <div key={item.label} style={{ display: "flex", alignItems: "center", padding: "9px 16px", borderLeft: "3px solid transparent", gap: 10 }}>
                        <span style={{ fontSize: 13, color: "rgba(255,255,255,0.3)", fontFamily: font, textAlign: "left" }}>{item.label}</span>
                        <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", background: `rgba(${goldLtRgb},0.15)`, color: `${goldLt}`, padding: "2px 7px", borderRadius: 20, flexShrink: 0 }}>Soon</span>
                      </div>
                    );
                  }
                  if (isDisabled) {
                    return (
                      <div key={item.label} title="Fill your event details first" style={{ display: "flex", alignItems: "center", padding: "9px 16px", borderLeft: "3px solid transparent", opacity: 0.4, cursor: "not-allowed", gap: 10 }}>
                        <span style={{ fontSize: 13, color: "rgba(255,255,255,0.85)", fontFamily: font, textAlign: "left" }}>{item.label}</span>
                        <span style={{ fontSize: 9, fontWeight: 700, color: `${goldLt}`, flexShrink: 0 }}>fill form first</span>
                      </div>
                    );
                  }
                  return (
                    <button key={item.label}
                      className="ham-nav-btn"
                      onClick={() => { close(); item.onClickOverride ? item.onClickOverride() : navigate(item.href); }}
                      style={{
                        display: "flex", alignItems: "center",
                        width: "100%", textAlign: "left",
                        padding: "9px 16px", border: "none",
                        background: isActive ? `rgba(${goldRgb},0.18)` : "transparent",
                        fontSize: 13, fontWeight: isActive ? 700 : 500,
                        color: isActive ? "#FFCC66" : "#E8D9C5",
                        cursor: "pointer",
                        fontFamily: font, transition: "all 0.15s", borderRadius: 0,
                        borderLeft: isActive ? "3px solid #C9A84C" : "3px solid transparent",
                      }}
                      onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = `rgba(${goldRgb},0.1)`; e.currentTarget.style.color = "#fff"; } }}
                      onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#E8D9C5"; } }}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left", flex: 1 }}>{item.label}</span>
                      {item.tag && <span style={{ fontSize: 8, fontWeight: 800, color: `${goldLt}`, background: `rgba(${goldRgb},0.15)`, border: `1px solid rgba(${goldRgb},0.3)`, borderRadius: 100, padding: "1px 5px", flexShrink: 0, letterSpacing: "0.05em" }}>{item.tag.toUpperCase()}</span>}
                      {(timelineSaved || budgetSaved) && <span style={{ fontSize: 8, fontWeight: 800, color: "#22c55e", background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 100, padding: "1px 5px", flexShrink: 0, letterSpacing: "0.05em" }}>✓ CHECK</span>}
                    </button>
                  );
                })}
                {si < NAV_SECTIONS.length - 1 && (
                  <div style={{ height: 1, background: "linear-gradient(90deg,transparent,rgba(255,255,255,0.1),transparent)", margin: "6px 18px" }} />
                )}
              </div>
            ))}
          </div>

          {/* Bottom: logout */}
          {token && user && (
            <div style={{ padding: "12px 16px", borderTop: `1px solid rgba(${goldRgb},0.1)` }}>
              <button onClick={() => { dispatch(logout()); navigate("/"); }}
                style={{ width: "100%", padding: "8px", borderRadius: 8, border: "1px solid rgba(192,57,43,0.25)", background: "rgba(192,57,43,0.08)", color: "#e74c3c", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                Logout
              </button>
              {!user?.isAdmin && (
                <button onClick={() => setShowDeleteAccount(true)}
                  style={{ width: "100%", padding: "6px", marginTop: 4, borderRadius: 8, border: "none", background: "transparent", color: "rgba(192,57,43,0.5)", fontSize: 10.5, fontWeight: 500, cursor: "pointer", fontFamily: font }}>
                  Delete Account
                </button>
              )}
            </div>
          )}

          {/* Always reachable regardless of login state — required by App Store /
              Play Store review, not just present somewhere on the website. */}
          <div style={{ padding: "10px 16px 14px", display: "flex", justifyContent: "center", gap: 14, borderTop: token && user ? "none" : `1px solid rgba(${goldRgb},0.1)` }}>
            <button onClick={() => { close(); navigate("/privacy"); }}
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.35)", fontSize: 10.5, fontWeight: 500, cursor: "pointer", fontFamily: font, textDecoration: "underline" }}>
              Privacy Policy
            </button>
            <button onClick={() => { close(); navigate("/terms"); }}
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.35)", fontSize: 10.5, fontWeight: 500, cursor: "pointer", fontFamily: font, textDecoration: "underline" }}>
              Terms of Service
            </button>
          </div>
          </div>
        </aside>
        )}

        {/* Top bar for title — sits to the right of sidebar on desktop */}
        {title && (
          <div style={{
            position: "sticky", top: 0, zIndex: 100,
            height: 48, background: "rgba(255,252,245,0.97)",
            backdropFilter: "blur(16px)",
            borderBottom: `1px solid rgba(${goldRgb},0.1)`,
            boxShadow: "0 1px 8px rgba(139,69,19,0.05)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "0 24px", fontFamily: font,
          }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>{title}</span>
          </div>
        )}

        {/* Compare Vendors modal — proper side-by-side comparison */}
        <CompareModal open={compareModalOpen} onClose={() => setCompareModalOpen(false)} vendors={compareSelected} />

        <ArtistsPreviewPopup open={artistsPopupOpen} onClose={() => setArtistsPopupOpen(false)} />

        {/* Saved Vendors modal — sidebar mode */}
        {bookmarksOpen && (() => { const savedList = getSavedVendors(); return (
          <div style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)" }}
            onClick={() => setBookmarksOpen(false)}>
            <div style={{ width: "92%", maxWidth: 500, background: "#FFFCF5", borderRadius: 20, maxHeight: "80vh", display: "flex", flexDirection: "column", fontFamily: font, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}
              onClick={e => e.stopPropagation()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 22px", borderBottom: `1px solid rgba(${goldRgb},0.1)` }}>
                <h3 style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E", margin: 0 }}>♥ Saved Vendors ({savedList.length})</h3>
                <button className="tap-target" onClick={() => setBookmarksOpen(false)} style={{ width: 30, height: 30, borderRadius: "50%", background: "#f3f4f6", border: "none", cursor: "pointer", fontSize: 17, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
              </div>
              {savedList.length === 0 ? (
                <div style={{ padding: "40px 24px", textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontSize: 14 }}>No saved vendors yet.</div>
              ) : (
                <div style={{ overflowY: "auto", padding: "10px 16px", flex: 1 }}>
                  {savedList.map(v => (
                    <div key={v._id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 12, border: `1.5px solid rgba(${goldRgb},0.12)`, background: "#fff", marginBottom: 8 }}>
                      {v.image ? <img src={v.image} alt={v.name} style={{ width: 46, height: 38, objectFit: "cover", borderRadius: 8, flexShrink: 0 }} /> : <div style={{ width: 46, height: 38, borderRadius: 8, background: `rgba(${goldRgb},0.1)`, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🏷</div>}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "#2C1A0E", fontSize: 14 }}>{v.name}</div>
                        <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>{v.serviceType}{v.city ? ` · ${v.city}` : ""}</div>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                        <button onClick={() => openSavedVendor(v)}
                          style={{ fontSize: 12, padding: "5px 10px", borderRadius: 7, border: `1.5px solid rgba(${goldRgb},0.3)`, background: "#fff", color: `${gold}`, cursor: "pointer", fontWeight: 600 }}>View</button>
                        <button onClick={() => removeSaved(v._id)}
                          style={{ fontSize: 14, padding: "4px 8px", borderRadius: 7, border: "1.5px solid rgba(0,0,0,0.08)", background: "#f5f5f5", color: `${gold}`, cursor: "pointer" }}>♥</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ); })()}

        {/* Mini form — before opening saved vendor profile */}
        {savedMiniOpen && savedVendorTarget && (
          <>
            <div onClick={() => setSavedMiniOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 400, backdropFilter: "blur(3px)" }} />
            <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 401, background: "#FFFCF5", borderRadius: 20, width: "min(95vw,440px)", boxShadow: "0 24px 60px rgba(0,0,0,0.25)", fontFamily: font, overflow: "hidden" }}>
              <div style={{ padding: "16px 22px 12px", borderBottom: `1px solid rgba(${goldRgb},0.12)` }}>
                <h3 style={{ fontSize: 16, fontWeight: 900, color: "#2C1A0E", margin: "0 0 2px" }}>Quick Event Details</h3>
                <p style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>Viewing: <strong>{savedVendorTarget.name}</strong> · {savedVendorTarget.serviceType}</p>
              </div>
              <form onSubmit={(e) => {
                e.preventDefault();
                dispatch(setFilters({ eventType: savedMiniForm.eventType, locationType: savedMiniForm.location, date: savedMiniForm.date, guestCount: parseInt(savedMiniForm.guests) || 0 }));
                setSavedMiniOpen(false);
                window.open(`/vendor/${savedVendorTarget._id}`, "_blank");
                setSavedVendorTarget(null);
              }} style={{ padding: "16px 22px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Event Type *</label>
                  <select required value={savedMiniForm.eventType} onChange={e => setSavedMiniForm(p => ({ ...p, eventType: e.target.value }))}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: `1.5px solid rgba(${goldRgb},0.25)`, fontFamily: font, fontSize: 13, color: "#2C1A0E", outline: "none", background: "#fff" }}>
                    <option value="">Select event type</option>
                    {["Birthday", "1st Birthday", "Baby Shower", "Newborn Welcome", "Anniversary", "Housewarming", "Graduation", "Pre Wedding", "Get-together", "Office Party", "Festival", "Corporate Event", "Others"].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <EventIdeasPanel eventType={savedMiniForm.eventType} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>City *</label>
                  <select required value={savedMiniForm.location} onChange={e => setSavedMiniForm(p => ({ ...p, location: e.target.value }))}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: `1.5px solid rgba(${goldRgb},0.25)`, fontFamily: font, fontSize: 13, color: "#2C1A0E", outline: "none", background: "#fff" }}>
                    <option value="">Select city</option>
                    {CITIES_LIST.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Event Date *</label>
                  <input required type="date" value={savedMiniForm.date} min={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()}
                    onChange={e => { const d = new Date(); const t = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; if (e.target.value && e.target.value < t) return; setSavedMiniForm(p => ({ ...p, date: e.target.value })); }}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: `1.5px solid rgba(${goldRgb},0.25)`, fontFamily: font, fontSize: 13, color: "#2C1A0E", outline: "none", boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>No. of Guests *</label>
                  <input required type="number" min="1" placeholder="e.g. 50" value={savedMiniForm.guests}
                    onChange={e => setSavedMiniForm(p => ({ ...p, guests: e.target.value }))}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: `1.5px solid rgba(${goldRgb},0.25)`, fontFamily: font, fontSize: 13, color: "#2C1A0E", outline: "none", boxSizing: "border-box" }} />
                </div>
                <button type="submit"
                  style={{ width: "100%", marginTop: 4, padding: "12px", borderRadius: 11, border: "none", background: `linear-gradient(135deg,${gold},${goldLt})`, color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: font, boxShadow: `0 4px 14px rgba(${goldRgb},0.35)` }}>
                  View Vendor Profile ↗
                </button>
              </form>
            </div>
          </>
        )}

        <SearchOverlay isOpen={searchOverlay} onClose={() => setSearchOverlay(false)} />

        {/* Vendor picker popup — sidebar mode */}
        {vendorPickerOpen && (
          <>
            <div onClick={() => setVendorPickerOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 500, backdropFilter: "blur(4px)" }} />
            <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 501, background: "#FFFCF5", borderRadius: 20, padding: "24px", width: "min(90vw,520px)", boxShadow: "0 20px 60px rgba(139,69,19,0.22)", fontFamily: font }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", margin: 0 }}>Find a Vendor</h3>
                <button onClick={() => setVendorPickerOpen(false)} style={{ width: 40, height: 40, borderRadius: "50%", background: "#f3f4f6", border: "none", cursor: "pointer", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                {[
                  { emoji: "🎨", label: "Decorator",          href: "/search?categories=Decorator" },
                  { emoji: "🍽️", label: "Caterer",            href: "/search?categories=Caterer" },
                  { emoji: "📸", label: "Photographer",       href: "/search?categories=Photographer" },
                  { emoji: "🎵", label: "DJ Setup",           href: "/search?categories=DJ%20Setup" },
                  { emoji: "🎤", label: "Live Performances",  href: "/artists" },
                  { emoji: "🎁", label: "Gift Hampers",       href: "/gifting" },
                  { emoji: "🎭", label: "Fun Activities",     href: "/fun-activities" },
                ].map(cat => (
                  <button key={cat.label} onClick={() => { navigate(cat.href); setVendorPickerOpen(false); }}
                    style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "14px 6px", borderRadius: 12, border: `1.5px solid rgba(${goldRgb},0.18)`, background: "#fff", cursor: "pointer", fontFamily: font, transition: "all 0.15s", position: "relative" }}
                    onMouseEnter={e => { e.currentTarget.style.background = `rgba(${goldRgb},0.07)`; e.currentTarget.style.borderColor = `rgba(${goldRgb},0.3)`; }}
                    onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.borderColor = `rgba(${goldRgb},0.18)`; }}
                  >
                    <span style={{ fontSize: 26 }}>{cat.emoji}</span>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2C1A0E", textAlign: "center", lineHeight: 1.3 }}>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

      </>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // DRAWER MODE (mobile, or noSidebar=true)
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Compact sticky header — logo/search/the full menu are Home-only now
          (Navbar.jsx owns those there); every other page just gets a small
          back + title bar, relying on the bottom nav for getting around.
          Skipped entirely when hideTopBar is set (e.g. the Plan-an-Occasion
          wizard, which has its own compact breadcrumb/back header). */}
      {!hideTopBar && (
      <div style={{
        position: "sticky", top: 0, zIndex: 50,
        height: 44,
        background: "rgba(255,252,245,0.98)",
        backdropFilter: "blur(20px)",
        borderBottom: `1px solid rgba(${goldRgb},0.12)`,
        boxShadow: "0 2px 10px rgba(139,69,19,0.05)",
        display: "flex", alignItems: "center", gap: 8,
        padding: "0 14px",
        fontFamily: font,
      }}>
        <button
          onClick={() => navigate(-1)}
          style={{ display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", cursor: "pointer", padding: "4px 2px", flexShrink: 0, color: "#2C1A0E" }}
        >
          <span style={{ fontSize: 17, lineHeight: 1, color: `${gold}` }}>←</span>
          <span style={{ fontSize: 13, fontWeight: 700, fontFamily: font, color: "#2C1A0E" }}>Back</span>
        </button>

        {title && (
          <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, color: "#2C1A0E", textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </span>
        )}

        {/* Review & Pay button — shows when vendors finalised */}
        {finalisedCount > 0 && (
          <button
            onClick={() => setReviewPopup(true)}
            style={{ fontSize: 11.5, fontWeight: 700, padding: "5px 10px", borderRadius: 8, border: "none", background: `linear-gradient(135deg,${gold},${goldLt})`, color: "#fff", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", flexShrink: 0 }}
          >
            Review & Pay ({finalisedCount})
          </button>
        )}
      </div>
      )}

      {/* Slide-in Drawer */}
      {drawerOpen && (
        <>
          <div onClick={close} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 99991, backdropFilter: "blur(2px)" }} />
          <div style={{
            position: "fixed", left: 0, top: 0, height: "100dvh", width: 310,
            background: "#FFFCF5", zIndex: 99992,
            display: "flex", flexDirection: "column",
            animation: "drawerSlideIn 0.24s cubic-bezier(0.4,0,0.2,1)",
            boxShadow: "8px 0 48px rgba(139,69,19,0.22)",
            fontFamily: font,
            overflowY: "auto",
          }}>
            {/* Drawer header */}
            <div style={{ padding: "20px 20px 16px", background: "linear-gradient(135deg,#2C1A0E 0%,#4A2810 100%)", position: "relative", flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <div onClick={() => { navigate("/"); close(); }} style={{ cursor: "pointer" }}>
                  <img src={tendrLogo} alt="Tendr" style={{ height: 32, display: "block", filter: "brightness(1.1)" }} />
                  <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", margin: "5px 0 0", letterSpacing: "0.03em" }}>We Curate, You Celebrate</p>
                </div>
                <button className="tap-target" onClick={close} style={{ width: 32, height: 32, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.08)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: `${goldLt}` }}>
                  <FaTimes size={12} />
                </button>
              </div>

              {/* User info in header */}
              {token && user ? (
                <div style={{ marginTop: 16, padding: "12px 14px", background: "rgba(255,255,255,0.07)", borderRadius: 12, border: `1px solid rgba(${goldRgb},0.25)` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                    <div style={{ width: 38, height: 38, borderRadius: "50%", background: `linear-gradient(135deg,${gold},${goldLt})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 15, fontWeight: 800, flexShrink: 0 }}>
                      {user.name?.[0]?.toUpperCase() || "U"}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>{user.name}</div>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)" }}>{user.email}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {hasDualIdentity ? (
                      <>
                        <button onClick={() => { dispatch(restorePersonalAccount()); navigate("/dashboard"); close(); }}
                          style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: `1px solid rgba(${goldRgb},0.35)`, background: `rgba(${goldRgb},0.12)`, color: `${goldLt}`, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                          Personal
                        </button>
                        <button onClick={() => { navigate("/account/professional"); close(); }}
                          style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: `1px solid rgba(${goldRgb},0.35)`, background: `rgba(${goldRgb},0.12)`, color: `${goldLt}`, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                          Professional
                        </button>
                      </>
                    ) : (
                      <button onClick={() => {
                        if (user?.isAdmin) { navigate("/AdminDashboard"); close(); return; }
                        if (user?.serviceType) {
                          navigate("/vendor/dashboard");
                          close(); return;
                        }
                        navigate("/dashboard"); close();
                      }}
                        style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: `1px solid rgba(${goldRgb},0.35)`, background: `rgba(${goldRgb},0.12)`, color: `${goldLt}`, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                        Dashboard
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <button onClick={() => { navigate("/login", { state: { returnTo: window.location.pathname + window.location.search } }); close(); }}
                  style={{ width: "100%", marginTop: 14, padding: "10px", borderRadius: 9, border: "none", background: `linear-gradient(135deg,${gold},${goldLt})`, color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  Sign In
                </button>
              )}
            </div>

            {/* My Services — only in normal (you-do-it) booking flow */}
            {selectedVendors.length > 0 && (location.pathname.startsWith('/listings') || location.pathname.startsWith('/vendor/')) && bookingType === 'you-do-it' && (
              <div style={{ padding: "10px 16px", borderTop: `1px solid rgba(${goldRgb},0.12)`, background: `rgba(${goldRgb},0.04)` }}>
                <p style={{ fontSize: 9, fontWeight: 800, color: `${gold}`, textTransform: "uppercase", letterSpacing: "0.12em", margin: "0 0 7px" }}>My Services</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {selectedVendors.map(svc => {
                    const isBooked = !!finalisedVendors[svc];
                    return (
                      <div key={svc} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ width: 16, height: 16, borderRadius: "50%", flexShrink: 0, background: isBooked ? "#22c55e" : `rgba(${goldRgb},0.15)`, border: isBooked ? "none" : `1.5px solid rgba(${goldRgb},0.3)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#fff", fontWeight: 800 }}>
                          {isBooked ? "✓" : ""}
                        </div>
                        <span style={{ flex: 1, fontSize: 13, color: "#2C1A0E", fontWeight: 600 }}>{svc}</span>
                        <button onClick={() => { navigate(vendorPath(svc, bookingType === 'you-do-it')); close(); }}
                          style={{ flexShrink: 0, padding: "4px 11px", borderRadius: 7, border: "none", background: isBooked ? "rgba(34,197,94,0.15)" : `linear-gradient(135deg,${gold},${goldLt})`, color: isBooked ? "#15803d" : "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                          {isBooked ? "✓ Browse" : "Browse"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}


            {/* Nav sections */}
            <div style={{ padding: "12px 0", flex: 1 }}>
              {NAV_SECTIONS.map((sec, si) => (
                <div key={sec.label} style={{ marginBottom: 4 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: `${gold}`, textTransform: "uppercase", letterSpacing: "0.14em", padding: "10px 20px 6px" }}>
                    {sec.label}
                  </div>
                  {sec.items.map(item => (
                    item.comingSoon ? (
                      <div key={item.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px", opacity: 0.5 }}>
                        <span style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", fontFamily: font }}>{item.label}</span>
                        <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", background: `rgba(${goldRgb},0.1)`, color: `${gold}`, padding: "2px 7px", borderRadius: 20 }}>Coming Soon</span>
                      </div>
                    ) : item.disabled ? (
                      <div key={item.label} title="Fill your event details first" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px", opacity: 0.4, cursor: "not-allowed" }}>
                        <span style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", fontFamily: font }}>{item.label}</span>
                        <span style={{ fontSize: 9, fontWeight: 700, color: `${gold}` }}>fill form first</span>
                      </div>
                    ) : (
                      <button key={item.label}
                        onClick={() => { if (item.onClickOverride) { item.onClickOverride(); close(); } else { navigate(item.href); close(); } }}
                        style={{ display: "flex", alignItems: "center", width: "100%", textAlign: "left", padding: "10px 20px", border: "none", background: "transparent", fontSize: 14, fontWeight: 500, color: "#2C1A0E", cursor: "pointer", fontFamily: font, transition: "all 0.15s", borderRadius: 0 }}
                        onMouseEnter={e => { e.currentTarget.style.background = `rgba(${goldRgb},0.07)`; e.currentTarget.style.paddingLeft = "26px"; }}
                        onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.paddingLeft = "20px"; }}
                      >
                        <span style={{ flex: 1 }}>{item.label}</span>
                        {item.tag && <span style={{ fontSize: 9, fontWeight: 800, color: `${gold}`, background: `rgba(${goldRgb},0.12)`, border: `1px solid rgba(${goldRgb},0.25)`, borderRadius: 100, padding: "1px 6px", flexShrink: 0, letterSpacing: "0.05em" }}>{item.tag.toUpperCase()}</span>}
                      </button>
                    )
                  ))}
                  {si < NAV_SECTIONS.length - 1 && (
                    <div style={{ height: 1, background: `linear-gradient(90deg,transparent,rgba(${goldRgb},0.12),transparent)`, margin: "8px 20px" }} />
                  )}
                </div>
              ))}
            </div>

            {/* Social + Footer */}
            <div style={{ padding: "14px 20px calc(20px + env(safe-area-inset-bottom, 0px))", borderTop: `1px solid rgba(${goldRgb},0.1)`, flexShrink: 0 }}>
              {/* Social row */}
              <div style={{ display: "flex", gap: 10, justifyContent: "center", marginBottom: 14 }}>
                {[
                  { Icon: FaInstagram, href: "https://www.instagram.com/justtendrit?igsh=ZzlxcDhqOXo0dzVu&utm_source=qr", bg: null },
                  { Icon: FaFacebookF, href: "https://www.facebook.com/share/1RENaQTgyj/?mibextid=wwXIfr", bg: null },
                  { Icon: FaWhatsapp, href: "https://wa.me/919211668427", bg: "#25d366", color: "#fff" },
                ].map(({ Icon, href, bg, color }, i) => (
                  <a key={i} href={href} target="_blank" rel="noopener noreferrer"
                    style={{ width: 36, height: 36, borderRadius: "50%", background: bg || `rgba(${goldRgb},0.08)`, border: bg ? "none" : `1px solid rgba(${goldRgb},0.2)`, display: "flex", alignItems: "center", justifyContent: "center", color: color || `${gold}`, fontSize: 14, textDecoration: "none", transition: "all 0.2s" }}
                    onMouseEnter={e => { if (!bg) { e.currentTarget.style.background = `linear-gradient(135deg,${gold},${goldLt})`; e.currentTarget.style.color = "#fff"; } }}
                    onMouseLeave={e => { if (!bg) { e.currentTarget.style.background = `rgba(${goldRgb},0.08)`; e.currentTarget.style.color = `${gold}`; } }}
                  >
                    <Icon />
                  </a>
                ))}
              </div>

              {/* Logout if logged in */}
              {token && (
                <button onClick={() => { dispatch(logout()); navigate("/"); close(); }}
                  style={{ width: "100%", padding: "9px", borderRadius: 10, border: "1.5px solid #fca5a5", background: "#fff5f5", color: "#c0392b", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font, marginBottom: 10 }}>
                  Logout
                </button>
              )}
              {token && !user?.isAdmin && (
                <button onClick={() => { setShowDeleteAccount(true); close(); }}
                  style={{ width: "100%", padding: "7px", borderRadius: 10, border: "none", background: "transparent", color: "rgba(192,57,43,0.5)", fontSize: 11.5, fontWeight: 500, cursor: "pointer", fontFamily: font, marginBottom: 10 }}>
                  Delete Account
                </button>
              )}
              {/* Always reachable regardless of login state — required by App Store /
                  Play Store review, not just present somewhere on the website. */}
              <div style={{ display: "flex", justifyContent: "center", gap: 14, marginBottom: 10 }}>
                <button onClick={() => { navigate("/privacy"); close(); }}
                  style={{ background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: font, textDecoration: "underline" }}>
                  Privacy Policy
                </button>
                <button onClick={() => { navigate("/terms"); close(); }}
                  style={{ background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: font, textDecoration: "underline" }}>
                  Terms of Service
                </button>
              </div>
              <p style={{ fontSize: 11, color: "#bbb", textAlign: "center", margin: 0 }}>tendr.co.in · Delhi NCR</p>
            </div>
          </div>
        </>
      )}

      {/* Compare Vendors modal — drawer mode */}
      <CompareModal open={compareModalOpen} onClose={() => setCompareModalOpen(false)} vendors={compareSelected} />

      {/* Saved Vendors panel */}
      {bookmarksOpen && (() => { const savedList = getSavedVendors(); return (
        <div style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)" }}
          onClick={() => setBookmarksOpen(false)}>
          <div style={{ width: "92%", maxWidth: 500, background: "#FFFCF5", borderRadius: 20, maxHeight: "80vh", display: "flex", flexDirection: "column", fontFamily: font, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 22px", borderBottom: `1px solid rgba(${goldRgb},0.1)` }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E", margin: 0 }}>♥ Saved Vendors ({savedList.length})</h3>
              <button className="tap-target" onClick={() => setBookmarksOpen(false)} style={{ width: 30, height: 30, borderRadius: "50%", background: "#f3f4f6", border: "none", cursor: "pointer", fontSize: 17, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>
            {savedList.length === 0 ? (
              <div style={{ padding: "40px 24px", textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontSize: 14 }}>No saved vendors yet.<br />Tap ♡ on any vendor card to save them here.</div>
            ) : (
              <div style={{ overflowY: "auto", padding: "10px 16px", flex: 1 }}>
                {savedList.map(v => (
                  <div key={v._id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 12, border: `1.5px solid rgba(${goldRgb},0.12)`, background: "#fff", marginBottom: 8 }}>
                    {v.image ? <img src={v.image} alt={v.name} style={{ width: 46, height: 38, objectFit: "cover", borderRadius: 8, flexShrink: 0 }} /> : <div style={{ width: 46, height: 38, borderRadius: 8, background: `rgba(${goldRgb},0.1)`, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🏷</div>}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: "#2C1A0E", fontSize: 14, textAlign: "left" }}>{v.name}</div>
                      <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", textAlign: "left" }}>{v.serviceType}{v.city ? ` · ${v.city}` : ""}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button onClick={() => { setBookmarksOpen(false); navigate(`/vendor/${v._id}`); }}
                        style={{ fontSize: 12, padding: "5px 10px", borderRadius: 7, border: `1.5px solid rgba(${goldRgb},0.3)`, background: "#fff", color: `${gold}`, cursor: "pointer", fontWeight: 600 }}>View</button>
                      <button onClick={() => removeSaved(v._id)}
                        style={{ fontSize: 14, padding: "4px 8px", borderRadius: 7, border: "1.5px solid rgba(0,0,0,0.08)", background: "#f5f5f5", color: `${gold}`, cursor: "pointer" }}>♥</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ); })()}



      <SearchOverlay isOpen={searchOverlay} onClose={() => setSearchOverlay(false)} />

      {/* Vendor picker popup — drawer mode */}
      {vendorPickerOpen && (
        <>
          <div onClick={() => setVendorPickerOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 500, backdropFilter: "blur(4px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 501, background: "#FFFCF5", borderRadius: 20, padding: "24px", width: "min(92vw,420px)", boxShadow: "0 20px 60px rgba(139,69,19,0.22)", fontFamily: font }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", margin: 0 }}>Find a Vendor</h3>
              <button onClick={() => setVendorPickerOpen(false)} style={{ width: 40, height: 40, borderRadius: "50%", background: "#f3f4f6", border: "none", cursor: "pointer", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
              {[
                { emoji: "🎨", label: "Decorator",          href: "/search?categories=Decorator" },
                { emoji: "🍽️", label: "Caterer",            href: "/search?categories=Caterer" },
                { emoji: "📸", label: "Photographer",       href: "/search?categories=Photographer" },
                { emoji: "🎵", label: "DJ Setup",           href: "/search?categories=DJ%20Setup" },
                { emoji: "🎤", label: "Live Performances",  href: "/artists" },
                { emoji: "🎁", label: "Gift Hampers",       href: "/gifting" },
                { emoji: "🎭", label: "Fun Activities",     href: "/fun-activities" },
              ].map(cat => (
                <button key={cat.label} onClick={() => { navigate(cat.href); setVendorPickerOpen(false); }}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "12px 4px", borderRadius: 12, border: `1.5px solid rgba(${goldRgb},0.18)`, background: "#fff", cursor: "pointer", fontFamily: font, transition: "all 0.15s" }}
                  onMouseEnter={e => { e.currentTarget.style.background = `rgba(${goldRgb},0.07)`; e.currentTarget.style.borderColor = `rgba(${goldRgb},0.3)`; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.borderColor = `rgba(${goldRgb},0.18)`; }}
                >
                  <span style={{ fontSize: 24 }}>{cat.emoji}</span>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: "#2C1A0E", textAlign: "center", lineHeight: 1.3 }}>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <style>{`@keyframes drawerSlideIn { from { transform: translateX(-100%) } to { transform: translateX(0) } }`}</style>

      {/* Review & Pay popup */}
      {reviewPopup && (
        <>
          <div onClick={() => setReviewPopup(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 999, backdropFilter: "blur(3px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 1000, background: "#FFFCF5", borderRadius: 20, padding: "32px 28px", width: "90%", maxWidth: 400, boxShadow: "0 20px 60px rgba(139,69,19,0.2)", fontFamily: font, textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 14 }}>🎉</div>
            <h2 style={{ fontSize: 20, fontWeight: 900, color: "#2C1A0E", margin: "0 0 10px", letterSpacing: "-0.01em" }}>Ready to confirm?</h2>
            <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.65, margin: "0 0 24px" }}>
              Do you want to complete your booking, add more vendors, or go back home?
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                onClick={() => { setReviewPopup(false); navigate("/booking/review"); }}
                className="btn-primary"
                style={{ width: "100%", padding: "13px", fontSize: 15, fontFamily: font, boxShadow: `0 4px 14px rgba(${goldRgb},0.35)` }}
              >
                Continue to Payment →
              </button>
              <button
                onClick={() => { setReviewPopup(false); navigate("/listings"); }}
                style={{ width: "100%", padding: "13px", borderRadius: 12, border: `1.5px solid rgba(${goldRgb},0.3)`, background: "#fff", color: `${gold}`, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: font }}
              >
                Add More Vendors
              </button>
              <button
                onClick={() => { setReviewPopup(false); navigate("/"); }}
                style={{ width: "100%", padding: "10px", borderRadius: 12, border: "none", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, cursor: "pointer", fontFamily: font }}
              >
                Return to Home
              </button>
            </div>
          </div>
        </>
      )}

      {timelinePopupOpen && <TimelinePopup onClose={() => setTimelinePopupOpen(false)} />}
      {budgetPopupOpen   && <BudgetPopup   onClose={() => setBudgetPopupOpen(false)}   />}
      <ArtistsPreviewPopup open={artistsPopupOpen} onClose={() => setArtistsPopupOpen(false)} />
      {showDeleteAccount && <DeleteAccountModal onClose={() => setShowDeleteAccount(false)} />}
    </>
  );
}
