import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { loadPlan, PlanSummaryModal } from "./PlanSummaryModal";
import { useBookVendors } from "../context/BookVendorsContext";
import { usePriceEstimator } from "../context/PriceEstimatorContext";
import { setBookingType } from "../redux/eventPlanningSlice";
import { clearVendorCompare } from "../redux/listingFiltersSlice";
import { logout, restorePersonalAccount } from "../redux/authSlice";
import { goToListYourService } from "../utils/listYourService";
import ArtistsPreviewPopup from "./ArtistsPreviewPopup";

const font = "'Outfit', sans-serif";

const HIDE_PATHS = [
  "/booking/payment", "/booking/payment-processing",
  "/booking/payment-success", "/booking/payment-failed",
  "/booking/confirmation", "/booking/review",
  "/login", "/signup", "/otp", "/vendor/register",
  "/chat", "/brand-connect",
];

// Exact-match paths where bottom nav should be hidden (marketing landing pages — not "/", which is the homepage)
const HIDE_EXACT = ["/for-vendors", "/launch-live"];

const ic = (d, extra) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}{extra}</svg>
);
const CATEGORIES = [
  { icon: ic(<><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></>), label: "Photography", path: "/search?categories=Photographer" },
  { icon: ic(<><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/></>), label: "Catering", path: "/search?categories=Caterer" },
  { icon: ic(<><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></>), label: "DJ & Music", path: "/search?categories=DJ" },
  { icon: ic(<><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.47-1.125-.29-.289-.47-.688-.47-1.125A1.64 1.64 0 0 1 14.828 17h1.93C19.858 17 22 14.858 22 12 22 6.477 17.523 2 12 2z"/></>), label: "Decoration", path: "/search?categories=Decorator" },
  { icon: ic(<><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></>), label: "Gift Hampers", path: "/gifting" },
  { icon: ic(<><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></>), label: "Wedding Stationeries", path: "/stationery" },
];

const NAV_COLORS = {
  Home:     { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  Browse:   { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  "Book Vendors":     { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  "Plan an Occasion": { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  Tools: { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  Plan:     { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  Profile:  { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  Menu:     { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
  Tips:     { active: "#C47A2E", bg: "rgba(196,122,46,0.14)", shadow: "rgba(196,122,46,0.5)" },
};

const NAV_ICONS = {
  Home: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? color : "none"} stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1V9.5z"/>
      <polyline points="9 21 9 12 15 12 15 21"/>
    </svg>
  ),
  Browse: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2.2" strokeLinecap="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  ),
  "Book Vendors": (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2 3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 01-8 0"/>
    </svg>
  ),
  "Plan an Occasion": (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  Plan: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  "My Event": (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  Chats: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
    </svg>
  ),
  Profile: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  ),
  Menu: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="6" x2="20" y2="6"/>
      <line x1="4" y1="12" x2="20" y2="12"/>
      <line x1="4" y1="18" x2="20" y2="18"/>
    </svg>
  ),
  Tools: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="6" height="6" rx="1"/><rect x="9" y="3" width="6" height="6" rx="1"/><rect x="16" y="3" width="6" height="6" rx="1"/>
      <rect x="2" y="11" width="6" height="6" rx="1"/><rect x="9" y="11" width="6" height="6" rx="1"/><rect x="16" y="11" width="6" height="6" rx="1"/>
    </svg>
  ),
  Tips: (on, color) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={on ? color : "rgba(255,247,237,0.72)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a7 7 0 015.29 11.56l-.01.01A4.98 4.98 0 0015 17v1H9v-1a4.98 4.98 0 00-2.28-3.43A7 7 0 0112 2z"/>
      <line x1="9" y1="21" x2="15" y2="21"/>
    </svg>
  ),
};

function BottomNavInner() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const bookingType = useSelector((s) => s.eventPlanning.bookingType);
  const { openBookVendors } = useBookVendors();
  const { openPriceEstimator } = usePriceEstimator();
  const { token, user } = useSelector((s) => s.auth);
  const finalisedVendors = useSelector((s) => s.listingFilters?.finalisedVendors || {});
  const finalisedCount = Object.keys(finalisedVendors).length;

  // Show "My Event" dot on Plan tab when a plan/draft exists
  const hasActivePlan = React.useMemo(() => {
    try {
      const plan = localStorage.getItem('tendr_smart_plan');
      const session = localStorage.getItem('tendr_ep_session');
      if (plan) return true;
      if (session) {
        const s = JSON.parse(session);
        const fd = s.formData || {};
        return !!(fd.eventType || fd.date || fd.location);
      }
    } catch {}
    return false;
  }, [location.pathname]);

  const [visible, setVisible] = useState(true);
  // Manually collapsed via the arrow handle — independent of the scroll-based
  // auto-hide above; stays down until the user taps the handle again.
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [artistsPopupOpen, setArtistsPopupOpen] = useState(false);
  // My Event popup state
  const [myEventModal, setMyEventModal] = useState(null); // null | 'mini' | 'full'
  const [activePlan, setActivePlan] = useState(null);
  const scrollTimer = useRef(null);

  // Hide while scrolling, show 400ms after scroll stops
  useEffect(() => {
    const onScroll = () => {
      setVisible(false);
      clearTimeout(scrollTimer.current);
      scrollTimer.current = setTimeout(() => setVisible(true), 400);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(scrollTimer.current); };
  }, []);

  // Publish how much bottom clearance the nav currently needs as a CSS var, so a
  // page's own fixed/sticky footer (e.g. OccasionDetail's step footer) can track
  // it and close the gap the collapsed handle leaves behind instead of always
  // reserving room for the full-height bar.
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--mobile-nav-clearance",
      navCollapsed ? "calc(44px + env(safe-area-inset-bottom, 0px))" : "calc(72px + env(safe-area-inset-bottom, 0px))"
    );
  }, [navCollapsed]);

  // Close sheets + reset visible on route change
  useEffect(() => {
    setVisible(true);
    setBrowseOpen(false);
    setProductsOpen(false);
    setPlanOpen(false);
    setTipsOpen(false);
    setProfileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Listen for drawer open/close events (WS cart, quick view, etc.)
  useEffect(() => {
    const h = () => setDrawerOpen((window.__tendrDrawers?.size || 0) > 0);
    window.addEventListener('tendr:drawer', h);
    return () => window.removeEventListener('tendr:drawer', h);
  }, []);

  const shouldHide =
    HIDE_PATHS.some((p) => location.pathname.startsWith(p)) ||
    HIDE_EXACT.includes(location.pathname) ||
    location.pathname.endsWith('-hub');
  if (shouldHide) return null;
  if (drawerOpen) return null;

  const fromPlan = location.pathname === "/listings" && new URLSearchParams(location.search).get("fromPlan") === "1";

  const isActive = (paths, label) => {
    if (fromPlan) {
      if (label === "My Event") return true;
      if (label === "Browse") return false;
    }
    return paths.some((p) => p === "/" ? location.pathname === "/" : location.pathname.startsWith(p));
  };

  const PRODUCTS = [
    { icon: ic(<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>), label: "Timeline",         href: "/timeline-picker" },
    { icon: ic(<><path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></>), label: "Budget Allocator", href: "/budget-picker" },
    { icon: ic(<><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="11" y2="15"/><line x1="14" y1="15" x2="16" y2="15"/><line x1="8" y1="18" x2="11" y2="18"/><line x1="14" y1="18" x2="16" y2="18"/></>), label: "Price Estimator", href: "/price-estimator" },
    { icon: ic(<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></>), label: "Find by Style",    href: "/find-by-style" },
    { icon: ic(<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/><path d="M19 3l.6 1.6L21 5l-1.4.6L19 7l-.6-1.4L17 5l1.4-.4z"/></>), label: "Decor Analyser", href: "/decor-analyser" },
    { icon: ic(<><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.1-3.1a4 4 0 0 1-5.1 5.1L7.6 19.4a1.5 1.5 0 0 1-2.1-2.1l8.1-8.1a4 4 0 0 1 5.1-5.1z"/></>), label: "Equipment Generator", path: "/equipment-generator", newTab: true },
    { icon: ic(<><rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></>), label: "Guest List & Invites", href: "/invitation" },
    { icon: ic(<><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8"/><path d="M16.5 8a2.5 2.5 0 0 0 0-5C13 3 12 8 12 8"/></>), label: "Refer & Earn",    href: "/dashboard#refer-earn" },
  ];

  const items = [
    { label: "Home",     paths: ["/"],                                onTap: () => navigate("/") },
    { label: "Book Vendors", displayLabel: "Book", paths: ["/booking","/plan-event","/listings","/search","/baat-karo"], onTap: () => {
        setProductsOpen(false); setTipsOpen(false);
        setBrowseOpen(o => !o);
      }},
    { label: "Tools", paths: ["/checklist","/timeline","/budget","/decor"], onTap: () => { setBrowseOpen(false); setTipsOpen(false); setProductsOpen(o => !o); } },
    { label: "Plan an Occasion", paths: [], onTap: () => {
        setBrowseOpen(false); setProductsOpen(false); setTipsOpen(false);
        navigate("/?openOccasionFlow=1");
      }},
    { label: "Tips", paths: ["/guides","/community"], onTap: () => { setBrowseOpen(false); setProductsOpen(false); setPlanOpen(false); setTipsOpen(o => !o); } },
    { label: "Menu",
      paths: ["/dashboard","/AdminDashboard","/vendor/dashboard","/vendor/demo-dashboard","/vendor/service-demo","/vendor/coordinator-dash","/coordinator/dashboard"],
      onTap: () => {
        setBrowseOpen(false); setProductsOpen(false); setTipsOpen(false);
        setMenuOpen(o => !o);
      }
    },
  ];

  // Shared "go to your account" routing — used by the Menu sheet's
  // Sign In/Sign Up row once the user is actually logged in.
  const goToAccount = () => {
    // Coordinator: separate localStorage-based auth (not in Redux)
    if (!token) {
      try {
        if (localStorage.getItem("tendr_coordinator_token")) { navigate("/coordinator/dashboard"); return; }
      } catch {}
      navigate("/login");
      return;
    }
    if (user?.isAdmin) { navigate("/AdminDashboard"); return; }
    // Dual-identity account (picked vendor/coordinator at signup, or
    // currently viewing the professional side) — show Personal/Professional/
    // Logout instead of jumping straight to one of them.
    const hasDualIdentity = !!user?.professional?.type || (() => {
      try { return !!localStorage.getItem("tendr_personal_token"); } catch { return false; }
    })();
    if (hasDualIdentity) {
      setProfileOpen(o => !o);
      return;
    }
    // Vendor: Redux user has serviceType
    if (user?.serviceType) {
      navigate("/vendor/dashboard");
      return;
    }
    navigate("/dashboard");
  };

  return (
    <div className="mobile-bottom-nav-root">

      <ArtistsPreviewPopup open={artistsPopupOpen} onClose={() => setArtistsPopupOpen(false)} />

      {/* ── My Event: mini popup (draft / pre-chat) ── */}
      {myEventModal === 'mini' && activePlan && (
        <>
          <div onClick={() => setMyEventModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.45)',zIndex:99993,pointerEvents:'auto' }} />
          <div style={{
            position:'fixed', bottom:'calc(82px + env(safe-area-inset-bottom,0px))',
            left:16, right:16, zIndex:99994, pointerEvents:'auto',
            background:'#FFFCF5', borderRadius:20,
            boxShadow:'0 -8px 40px rgba(44,26,14,0.22)',
            padding:'18px 20px', fontFamily:font,
            border:'1.5px solid rgba(196,122,46,0.2)',
            animation:'sheet-up 0.24s cubic-bezier(0.4,0,0.2,1)',
          }}>
            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16}}>
              <div style={{width:40,height:40,borderRadius:12,background:'linear-gradient(135deg,#B45309,#C47A2E)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,flexShrink:0}}>📋</div>
              <div>
                <div style={{fontSize:14,fontWeight:700,color:'#2C1A0E'}}>Planning in progress</div>
                <div style={{fontSize:12,color:'rgba(107, 58, 31, 0.7)'}}>{activePlan.eventDetails?.eventType || activePlan.eventType || 'Your event'}</div>
              </div>
            </div>
            <button
              onClick={() => {
                setMyEventModal(null);
                // If an OccasionDetail plan is in progress, return to that page
                let slug = null;
                try {
                  for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.startsWith('tendr-plan-')) {
                      const d = JSON.parse(localStorage.getItem(k) || 'null');
                      if (d && d.step > 0) { slug = k.replace('tendr-plan-', ''); break; }
                    }
                  }
                } catch {}
                navigate(slug ? `/occasions/${slug}` : '/plan-event/form');
              }}
              style={{width:'100%',padding:'13px 0',borderRadius:14,background:'linear-gradient(135deg,#C47A2E,#CCAB4A)',color:'#fff',fontSize:14,fontWeight:700,border:'none',cursor:'pointer',fontFamily:font,boxShadow:'0 4px 16px rgba(196,122,46,0.35)'}}
            >
              Continue Planning →
            </button>
          </div>
        </>
      )}

      {/* ── My Event: full modal (post-chat) ── */}
      {myEventModal === 'full' && activePlan && (() => {
        const eventDate = activePlan.eventDetails?.date || activePlan.date || '';
        const daysLeft = eventDate ? Math.ceil((new Date(eventDate) - Date.now()) / 86400000) : null;
        return (
          <PlanSummaryModal
            plan={activePlan}
            daysLeft={daysLeft}
            isDraft={activePlan._draft === true}
            onClose={() => setMyEventModal(null)}
            onDismiss={() => {
              try { localStorage.removeItem('tendr_smart_plan'); localStorage.removeItem('tendr_ep_session'); } catch {}
              setActivePlan(null); setMyEventModal(null);
            }}
            navigate={navigate}
          />
        );
      })()}

      {/* Browse category picker — pops up just above the bottom nav */}
      <AnimatePresence>
      {browseOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="browse-bd"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setBrowseOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 99991, pointerEvents: "auto" }}
          />
          {/* Sheet — sits just above the nav bar */}
          <motion.div
            key="browse-sheet"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.8 }}
            style={{
            position: "fixed", bottom: "calc(82px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0,
            zIndex: 99992, pointerEvents: "auto",
            background: "#FFFCF5",
            borderRadius: "20px 20px 0 0",
            boxShadow: "0 -6px 32px rgba(139,69,19,0.18)",
            padding: "10px 20px 20px",
            fontFamily: font,
          }}>
            {/* Handle */}
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(196,122,46,0.25)" }} />
            </div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", textAlign: "center", margin: "0 0 12px" }}>What would you like to book?</p>

            {/* Top-level category grid — picking "Vendors" opens the existing
                browse/build-a-package/get-a-package/baat-karo chooser; the
                other four go straight to their own flow. */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))", gap: 8, marginBottom: 10 }}>
              {[
                { icon: ic(<><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></>), label: "Artists", action: () => setArtistsPopupOpen(true) },
                { icon: NAV_ICONS["Book Vendors"](true, "#6B3A1F"), label: "Vendors", action: () => openBookVendors() },
                { icon: CATEGORIES[4].icon, label: "Gift Hampers", path: "/gifting" },
                { icon: CATEGORIES[5].icon, label: "Wedding Stationeries", path: "/stationery" },
                { icon: ic(<><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></>), label: "Fun Activities", path: "/fun-activities" },
              ].map(({ icon, label, path, action }) => (
                <button key={label}
                  onClick={() => { setBrowseOpen(false); if (action) action(); else navigate(path); }}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 6px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.15)", background: "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", transition: "background 0.15s", position: "relative" }}
                  onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.06)"}
                  onTouchEnd={e => e.currentTarget.style.background = "#fff"}
                >
                  <span style={{ color: "#6B3A1F", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transform: "scale(0.73)" }}>{icon}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#2C1A0E", textAlign: "center", lineHeight: 1.25 }}>{label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </>
      )}
      </AnimatePresence>

      {/* Plan options sheet */}
      <AnimatePresence>
      {planOpen && (
        <>
          <motion.div key="plan-bd" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.18 }}
            onClick={() => setPlanOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 99991, pointerEvents: "auto" }} />
          <motion.div key="plan-sheet" initial={{ y:"100%" }} animate={{ y:0 }} exit={{ y:"100%" }} transition={{ type:"spring", stiffness:380, damping:30, mass:0.8 }}
            style={{ position: "fixed", bottom: "calc(82px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0, zIndex: 99992, pointerEvents: "auto", background: "#FFFCF5", borderRadius: "20px 20px 0 0", boxShadow: "0 -6px 32px rgba(139,69,19,0.18)", padding: "10px 20px 20px", fontFamily: font }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(196,122,46,0.25)" }} />
            </div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", textAlign: "center", margin: "0 0 14px" }}>How do you want to plan?</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { icon: ic(<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>), title: "Build a Package", desc: "Pick one vendor per category yourself", path: null, active: bookingType === "you-do-it" && location.pathname.startsWith("/plan-event"), action: () => { setPlanOpen(false); dispatch(clearVendorCompare()); dispatch(setBookingType("you-do-it")); navigate("/plan-event/form?bookingType=you-do-it"); } },
                { icon: ic(<><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></>), title: "Get a Package", desc: "Tell us once, we build your full package", path: null, active: bookingType === "let-us-do-it" && location.pathname.startsWith("/plan-event"), action: () => { setPlanOpen(false); dispatch(clearVendorCompare()); dispatch(setBookingType("let-us-do-it")); navigate("/plan-event/form?bookingType=let-us-do-it"); } },
                { icon: ic(<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>), title: "Baat Karo", desc: "Likh do apni requirements — Tendr Team yahin reply karegi", path: "/baat-karo?from=book-vendors", active: location.pathname === "/baat-karo", green: true },
                { icon: ic(<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>), title: "Plan by Occasion", desc: "Birthday, Anniversary, House Party & more", path: null, active: false, action: () => { setPlanOpen(false); navigate("/"); setTimeout(() => document.getElementById("plan-by-occasion")?.scrollIntoView({ behavior: "smooth" }), 150); } },
              ].map(({ icon, title, desc, path, active, green, action }) => (
                <button key={title}
                  onClick={() => { if (action) { action(); } else { navigate(path); setPlanOpen(false); } }}
                  style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: `1.5px solid ${active ? (green ? "rgba(37,211,102,0.5)" : "rgba(196,122,46,0.5)") : "rgba(196,122,46,0.15)"}`, background: active ? (green ? "rgba(37,211,102,0.06)" : "rgba(196,122,46,0.06)") : "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                  onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.08)"}
                  onTouchEnd={e => e.currentTarget.style.background = active ? (green ? "rgba(37,211,102,0.06)" : "rgba(196,122,46,0.06)") : "#fff"}>
                  <span style={{ color: green ? "#25D366" : "#6B3A1F", display: "flex", alignItems: "center", flexShrink: 0 }}>{icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", display: "flex", alignItems: "center", gap: 6 }}>
                      {title}
                      {active && <span style={{ fontSize: 9, fontWeight: 800, color: green ? "#25D366" : "#C47A2E", background: green ? "rgba(37,211,102,0.12)" : "rgba(196,122,46,0.1)", borderRadius: 100, padding: "2px 7px" }}>Active</span>}
                    </div>
                    <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>{desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        </>
      )}
      </AnimatePresence>

      {/* Our Products popup sheet */}
      <AnimatePresence>
      {productsOpen && (
        <>
          <motion.div key="products-bd" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.18 }}
            onClick={() => setProductsOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 99991, pointerEvents: "auto" }} />
          <motion.div key="products-sheet" initial={{ y:"100%" }} animate={{ y:0 }} exit={{ y:"100%" }} transition={{ type:"spring", stiffness:380, damping:30, mass:0.8 }}
            style={{ position: "fixed", bottom: "calc(82px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0, zIndex: 99992, pointerEvents: "auto", background: "#FFFCF5", borderRadius: "20px 20px 0 0", boxShadow: "0 -6px 32px rgba(139,69,19,0.18)", padding: "10px 20px 20px", fontFamily: font }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(196,122,46,0.25)" }} />
            </div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", textAlign: "center", margin: "0 0 14px" }}>Our Tools</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10 }}>
              {PRODUCTS.map(({ icon, label, href, newTab, path }) => {
                const savedKey = label === "Timeline" ? "tendr_timeline_v2" : label === "Budget Allocator" ? "tendr_budget_v2" : null;
                const isSaved = savedKey ? (() => { try { return !!localStorage.getItem(savedKey); } catch { return false; } })() : false;
                return (
                  <button key={label}
                    onClick={() => {
                      if (label === "Price Estimator") { openPriceEstimator(); }
                      else if (label === "Refer & Earn") {
                        if (!user?._id) { navigate("/login", { state: { returnTo: "/dashboard#refer-earn" } }); }
                        else { navigate("/dashboard"); setTimeout(() => document.getElementById("refer-earn")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400); }
                      }
                      else if (newTab) { window.open(path, "_blank"); }
                      else { navigate(href); }
                      setProductsOpen(false);
                    }}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "13px 14px", borderRadius: 14, border: `1.5px solid ${isSaved ? "rgba(34,197,94,0.3)" : "rgba(196,122,46,0.15)"}`, background: isSaved ? "rgba(34,197,94,0.04)" : "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", position: "relative" }}
                    onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.06)"}
                    onTouchEnd={e => e.currentTarget.style.background = isSaved ? "rgba(34,197,94,0.04)" : "#fff"}
                  >
                    <span style={{ color: "#6B3A1F", display: "flex", alignItems: "center", flexShrink: 0 }}>{icon}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E", textAlign: "left", lineHeight: 1.3, flex: 1 }}>{label}</span>
                    {isSaved && <span style={{ fontSize: 9, fontWeight: 800, color: "#22c55e", background: "rgba(34,197,94,0.12)", borderRadius: 100, padding: "2px 7px", flexShrink: 0 }}>✓ Saved</span>}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
      </AnimatePresence>

      {/* Tips by Tendr popup sheet */}
      <AnimatePresence>
      {tipsOpen && (
        <>
          <motion.div key="tips-bd" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.18 }}
            onClick={() => setTipsOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 99991, pointerEvents: "auto" }} />
          <motion.div key="tips-sheet" initial={{ y:"100%" }} animate={{ y:0 }} exit={{ y:"100%" }} transition={{ type:"spring", stiffness:380, damping:30, mass:0.8 }}
            style={{ position: "fixed", bottom: "calc(82px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0, zIndex: 99992, pointerEvents: "auto", background: "#FFFCF5", borderRadius: "20px 20px 0 0", boxShadow: "0 -6px 32px rgba(139,69,19,0.18)", padding: "10px 20px 24px", fontFamily: font, borderTop: "1px solid rgba(196,122,46,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(196,122,46,0.25)" }} />
            </div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", textAlign: "center", margin: "0 0 16px" }}>Tips by Tendr</p>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {/* Guide Store */}
              <button
                onClick={() => { navigate("/guides"); setTipsOpen(false); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "15px 16px", borderRadius: 14, border: "1px solid rgba(196,122,46,0.2)", background: "#fff", cursor: "pointer", fontFamily: font, textAlign: "left", boxShadow: "0 2px 8px rgba(196,122,46,0.08)" }}
                onTouchStart={(e) => e.currentTarget.style.background = "rgba(196,122,46,0.06)"}
                onTouchEnd={(e) => e.currentTarget.style.background = "#fff"}
              >
                <span style={{ color: "#C47A2E", display: "flex", alignItems: "center", flexShrink: 0 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                </span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>Guide Store</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Free event planning guides — unlock with WhatsApp</div>
                </div>
              </button>
              {/* Community Wall */}
              <button
                onClick={() => { navigate("/community"); setTipsOpen(false); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "15px 16px", borderRadius: 14, border: "1px solid rgba(196,122,46,0.2)", background: "#fff", cursor: "pointer", fontFamily: font, textAlign: "left", boxShadow: "0 2px 8px rgba(196,122,46,0.08)" }}
                onTouchStart={(e) => e.currentTarget.style.background = "rgba(196,122,46,0.06)"}
                onTouchEnd={(e) => e.currentTarget.style.background = "#fff"}
              >
                <span style={{ color: "#C47A2E", display: "flex", alignItems: "center", flexShrink: 0 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>Community Wall</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>See real events shared by customers — photos, setups, ideas</div>
                </div>
              </button>
            </div>
          </motion.div>
        </>
      )}
      </AnimatePresence>

      {/* Personal / Professional / Logout sheet — dual-identity accounts only */}
      <AnimatePresence>
      {profileOpen && (
        <>
          <motion.div key="profile-bd" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.18 }}
            onClick={() => setProfileOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 99991, pointerEvents: "auto" }} />
          <motion.div key="profile-sheet" initial={{ y:"100%" }} animate={{ y:0 }} exit={{ y:"100%" }} transition={{ type:"spring", stiffness:380, damping:30, mass:0.8 }}
            style={{ position: "fixed", bottom: "calc(82px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0, zIndex: 99992, pointerEvents: "auto", background: "#FFFCF5", borderRadius: "20px 20px 0 0", boxShadow: "0 -6px 32px rgba(139,69,19,0.18)", padding: "10px 20px 20px", fontFamily: font }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(196,122,46,0.25)" }} />
            </div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", textAlign: "center", margin: "0 0 14px" }}>Your account</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                onClick={() => { setProfileOpen(false); dispatch(restorePersonalAccount()); navigate("/dashboard"); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.15)", background: "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.08)"}
                onTouchEnd={e => e.currentTarget.style.background = "#fff"}
              >
                <span style={{ color: "#6B3A1F", display: "flex", alignItems: "center", flexShrink: 0 }}>{ic(<><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></>)}</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>Personal</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Your customer account</div>
                </div>
              </button>
              <button
                onClick={() => { setProfileOpen(false); navigate("/account/professional"); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.15)", background: "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.08)"}
                onTouchEnd={e => e.currentTarget.style.background = "#fff"}
              >
                <span style={{ color: "#6B3A1F", display: "flex", alignItems: "center", flexShrink: 0 }}>{ic(<><path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></>)}</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>Professional</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Your vendor / coordinator dashboard</div>
                </div>
              </button>
              <button
                onClick={() => { setProfileOpen(false); dispatch(logout()); navigate("/"); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1.5px solid rgba(220,38,38,0.18)", background: "rgba(220,38,38,0.04)", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                onTouchStart={e => e.currentTarget.style.background = "rgba(220,38,38,0.1)"}
                onTouchEnd={e => e.currentTarget.style.background = "rgba(220,38,38,0.04)"}
              >
                <span style={{ color: "#DC2626", display: "flex", alignItems: "center", flexShrink: 0 }}>{ic(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>)}</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#DC2626" }}>Logout</div>
              </button>
            </div>
          </motion.div>
        </>
      )}
      </AnimatePresence>

      {/* Menu sheet — Refer & Earn / Sign In-Sign Up / List Your Service */}
      <AnimatePresence>
      {menuOpen && (
        <>
          <motion.div key="menu-bd" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} transition={{ duration:0.18 }}
            onClick={() => setMenuOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 99991, pointerEvents: "auto" }} />
          <motion.div key="menu-sheet" initial={{ y:"100%" }} animate={{ y:0 }} exit={{ y:"100%" }} transition={{ type:"spring", stiffness:380, damping:30, mass:0.8 }}
            style={{ position: "fixed", bottom: "calc(82px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0, zIndex: 99992, pointerEvents: "auto", background: "#FFFCF5", borderRadius: "20px 20px 0 0", boxShadow: "0 -6px 32px rgba(139,69,19,0.18)", padding: "10px 20px 20px", fontFamily: font }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(196,122,46,0.25)" }} />
            </div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", textAlign: "center", margin: "0 0 14px" }}>Menu</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  if (!user?._id) { navigate("/login", { state: { returnTo: "/dashboard#refer-earn" } }); }
                  else { navigate("/dashboard"); setTimeout(() => document.getElementById("refer-earn")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400); }
                }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.15)", background: "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.08)"}
                onTouchEnd={e => e.currentTarget.style.background = "#fff"}
              >
                <span style={{ color: "#6B3A1F", display: "flex", alignItems: "center", flexShrink: 0 }}>{ic(<><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8"/><path d="M16.5 8a2.5 2.5 0 0 0 0-5C13 3 12 8 12 8"/></>)}</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>Refer & Earn</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Invite friends, earn rewards</div>
                </div>
              </button>
              <button
                onClick={() => { setMenuOpen(false); goToAccount(); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.15)", background: "#fff", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.08)"}
                onTouchEnd={e => e.currentTarget.style.background = "#fff"}
              >
                <span style={{ color: "#6B3A1F", display: "flex", alignItems: "center", flexShrink: 0 }}>{ic(<><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></>)}</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>{token ? "My Account" : "Sign Up / Sign In"}</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>{token ? "View your dashboard" : "Create an account or log in"}</div>
                </div>
              </button>
              <button
                onClick={() => { setMenuOpen(false); goToListYourService(navigate, { user, token }); }}
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.35)", background: "rgba(196,122,46,0.06)", cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.08)", textAlign: "left" }}
                onTouchStart={e => e.currentTarget.style.background = "rgba(196,122,46,0.12)"}
                onTouchEnd={e => e.currentTarget.style.background = "rgba(196,122,46,0.06)"}
              >
                <span style={{ color: "#C47A2E", display: "flex", alignItems: "center", flexShrink: 0 }}>{ic(<><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></>)}</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#7A4A1E" }}>List Your Service</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Register as a vendor on Tendr</div>
                </div>
              </button>
            </div>
          </motion.div>
        </>
      )}
      </AnimatePresence>

      {/* Bottom nav bar */}
      <nav
        className="mobile-bottom-nav"
        data-tour="mobile-bottom-nav"
        style={{
          position: "fixed",
          bottom: "calc(14px + env(safe-area-inset-bottom, 0px))", left: 16, right: 16,
          zIndex: 99990,
          height: 48,
          borderRadius: 26,
          background: "rgba(26,15,6,0.55)",
          backdropFilter: "blur(20px) saturate(160%)",
          WebkitBackdropFilter: "blur(20px) saturate(160%)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 12px 32px rgba(10,6,2,0.35)",
          display: "flex",
          alignItems: "center",
          transform: (visible && !navCollapsed) ? "translateX(0)" : "translateX(130%)",
          transition: "transform 0.22s ease",
          pointerEvents: (visible && !navCollapsed) ? "auto" : "none",
          fontFamily: font,
          boxSizing: "border-box",
        }}
      >
        {/* Collapse handle — small tab on the side edge of the bar, not overlapping its top */}
        <button
          onClick={() => setNavCollapsed(true)}
          aria-label="Hide navigation bar"
          title="Hide navigation bar"
          style={{
            position: "absolute", top: "50%", right: -14, transform: "translateY(-50%)",
            width: 16, height: 40, borderRadius: "0 10px 10px 0",
            background: "rgba(255,252,245,0.96)", backdropFilter: "blur(16px)",
            border: "1.5px solid rgba(196,122,46,0.28)", borderLeft: "none",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", pointerEvents: "auto", WebkitTapHighlightColor: "transparent",
          }}
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="rgba(107, 58, 31, 0.7)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
        </button>
        {items.map(({ label, displayLabel, paths, onTap }) => {
          const active = isActive(paths, label);
          const Icon = NAV_ICONS[label];
          const isBrowseActive = label === "Browse" && browseOpen;
          const isOn = active || isBrowseActive;
          const navColor = NAV_COLORS[label] || NAV_COLORS.Home;
          // Green dot: Products tab gets a dot if any tool has been saved
          const hasProductsSaved = label === "Tools" && (() => {
            try {
              return !!localStorage.getItem("tendr_timeline_v2") ||
                     !!localStorage.getItem("tendr_budget_v2");
            } catch { return false; }
          })();
          return (
            <button
              key={label}
              onClick={onTap}
              data-tour={`mob-nav-${label.toLowerCase()}`}
              style={{
                flex: 1, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                gap: 1, border: "none",
                background: isOn ? navColor.bg : "transparent",
                cursor: "pointer", padding: "2px 0 1px",
                position: "relative",
                WebkitTapHighlightColor: "transparent",
                outline: "none", fontFamily: font,
                transition: "background 0.18s",
                touchAction: "manipulation",
              }}
            >
              {/* Active bar at top */}
              <div style={{
                position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)",
                width: isOn ? 22 : 0, height: 2.5, borderRadius: "0 0 6px 6px",
                background: navColor.active,
                boxShadow: isOn ? `0 2px 8px ${navColor.shadow}` : "none",
                transition: "width 0.22s cubic-bezier(0.4,0,0.2,1), box-shadow 0.22s",
              }} />
              {/* Icon wrapper with colored glow ring when active */}
              <div style={{
                position: "relative",
                padding: isOn ? "2px 4px" : "0",
                borderRadius: 8,
                background: isOn ? `${navColor.active}18` : "transparent",
                transition: "all 0.18s",
                transform: "scale(0.56)",
              }}>
                {Icon(isOn, navColor.active)}
                {hasProductsSaved && (
                  <div style={{ position: "absolute", top: isOn ? 2 : -2, right: isOn ? 3 : -3, width: 7, height: 7, borderRadius: "50%", background: "#22c55e", border: "1.5px solid #FFFCF5" }} />
                )}
                {label === "My Event" && hasActivePlan && (
                  <div style={{ position: "absolute", top: isOn ? 2 : -2, right: isOn ? 3 : -3, width: 7, height: 7, borderRadius: "50%", background: "#C47A2E", border: "1.5px solid #FFFCF5" }} />
                )}
              </div>
              <span style={{
                fontSize: 7.8, fontWeight: isOn ? 700 : 500,
                color: isOn ? navColor.active : "rgba(255,247,237,0.72)",
                lineHeight: 1.15, letterSpacing: "0.01em",
                transition: "color 0.18s, font-weight 0.18s",
                minHeight: 12, display: "flex", alignItems: "center", justifyContent: "center",
                textAlign: "center", maxWidth: "100%", padding: "0 2px",
              }}>
                {displayLabel || label}
              </span>
              {/* Active dot below label */}
              <div style={{
                width: isOn ? 3.5 : 0, height: 3.5, borderRadius: "50%",
                background: navColor.active,
                marginTop: 2,
                transition: "width 0.22s cubic-bezier(0.4,0,0.2,1)",
              }} />
            </button>
          );
        })}
      </nav>

      {/* Re-expand handle — only shown once the bar has been manually collapsed. Kept well
          clear of the absolute screen edge and above every other floating element's z-index,
          since some embedded in-app browsers (e.g. WhatsApp's) don't report safe-area-inset
          reliably, which could otherwise push a flush-to-edge tap target off-screen. */}
      {navCollapsed && (
        <button
          onClick={() => setNavCollapsed(false)}
          aria-label="Show navigation bar"
          title="Show navigation bar"
          style={{
            position: "fixed", bottom: "calc(6px + env(safe-area-inset-bottom, 0px))", right: 24,
            zIndex: 999999, width: 44, height: 68, borderRadius: 100,
            background: "rgba(255,252,245,0.96)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
            border: "1.5px solid rgba(196,122,46,0.28)",
            boxShadow: "0 2px 12px rgba(139,69,19,0.22)",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", WebkitTapHighlightColor: "transparent", pointerEvents: "auto",
            touchAction: "manipulation",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(107, 58, 31, 0.7)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
        </button>
      )}

      <style>{`
        @keyframes sheet-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
        /* Hide EVERYTHING in this portal on desktop — the entire root wrapper */
        @media (min-width: 768px) { .mobile-bottom-nav-root { display: none !important; } }
        @media (max-height: 450px) { .mobile-bottom-nav-root { display: none !important; } }
      `}</style>
    </div>
  );
}

export default function MobileBottomNav() {
  return createPortal(<BottomNavInner />, document.body);
}
