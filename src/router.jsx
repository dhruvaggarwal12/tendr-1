import { createBrowserRouter, Outlet, ScrollRestoration, Navigate, useLocation, useSearchParams, useNavigate, useNavigationType } from "react-router-dom";
import { lazy, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import DashboardIntroPopup from "./components/DashboardIntroPopup";
import CoordinatorIntroPopup from "./components/CoordinatorIntroPopup";
import MobileBottomNav from "./components/MobileBottomNav";
import UpcomingEventNudge from "./components/UpcomingEventNudge";
import FirstTimeExperience from "./components/FirstTimeExperience";
import { fetchEventData } from "./redux/eventPlanningSlice";
import { syncProgressOnLogin } from "./utils/progressSync";
import { useChatOverlay } from "./context/ChatContext";
import useIsMobileOrTablet from "./hooks/useIsMobileOrTablet";
import { BC } from "./data/brandConnectTheme";

function AppInit() {
  const dispatch = useDispatch();
  const token = useSelector((s) => s.auth.token);
  const { openExistingChat } = useChatOverlay();
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (token) {
      dispatch(fetchEventData(token));
      syncProgressOnLogin(token);
    }
  }, [token, dispatch]);

  // Deep link from a WhatsApp notify message (?openChat=<conversationId>) —
  // auto-opens the My Order chat overlay once logged in, then strips the
  // param so a refresh doesn't re-open it.
  useEffect(() => {
    const openChat = searchParams.get("openChat");
    if (!openChat || !token) return;
    openExistingChat(openChat, { _id: "all-bookings", name: "Tendr Team", serviceType: "My Order" });
    const next = new URLSearchParams(searchParams);
    next.delete("openChat");
    setSearchParams(next, { replace: true });
  }, [searchParams, token, openExistingChat, setSearchParams]);

  // Global Esc key: close the topmost visible modal
  useEffect(() => {
    const handler = (e) => {
      if (e.key !== "Escape") return;
      // Let components that listen to this event handle it first
      document.dispatchEvent(new CustomEvent("tendr:esc"));
      // Also click the topmost × / ✕ close button inside a fixed overlay
      const btns = [...document.querySelectorAll("button")];
      const closeBtn = btns.reverse().find((b) => {
        const t = b.textContent.trim();
        if (t !== "×" && t !== "✕") return false;
        let el = b.parentElement;
        while (el && el !== document.body) {
          if (getComputedStyle(el).position === "fixed") return true;
          el = el.parentElement;
        }
        return false;
      });
      closeBtn?.click();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  return null;
}

// Desktop keeps a plain opacity fade — it never touches `transform`, so it
// can't affect position:fixed descendants (modals, sheets, sidebars).
const fadeVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
};

// Mobile/tablet gets a real directional slide instead — forward navigation
// enters from the right, back (browser/gesture back) enters from the left,
// matching native app navigation. This DOES put a live `transform:
// translateX()` on this wrapper for the ~0.3s the transition runs, which
// creates a new containing block for every position:fixed element inside
// the routed page for that window — the same mechanism that previously
// broke modals/sidebars when a transform was left on at rest (see git
// history). Knowingly accepted here in exchange for the app-like feel;
// if a fixed modal/sheet/sidebar renders oddly for an instant during
// navigation, that's this tradeoff, not a separate bug.
const slideVariants = {
  enter: (c) => (c.variant === "sheet" ? { opacity: 0 } : { x: c.direction === "back" ? "-100%" : "100%", y: 0 }),
  center: { x: 0, y: 0, opacity: 1 },
  exit: (c) => (c.variant === "sheet" ? { opacity: 0 } : { x: c.direction === "back" ? "100%" : "-100%", y: 0 }),
};

// Brand Connect is a separate "space" from the rest of Tendr (own nav, own
// back-to-Tendr link) — entering/leaving it plays a camera-shutter iris
// wipe (see ShutterOverlay) instead of the ordinary slide/fade, so the page
// content itself just needs a plain cross-fade underneath that wipe.
const SHEET_ROUTES = ["/brand-connect", "/tendr-shop"];
const isSheetPath = (p) => SHEET_ROUTES.some((r) => p.startsWith(r));

// A full-screen iris wipe: a circular mask closes in from the edges to fully
// cover the screen, then opens back out — "shutter closing and opening" —
// with a spinning aperture ring for the "round and round" motion while the
// screen is covered. One-shot: mounts on navigation in/out of a sheet route,
// unmounts itself via onAnimationComplete once the sequence finishes.
function ShutterOverlay({ onDone }) {
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (!reduceMotion) return;
    onDone?.();
  }, [reduceMotion, onDone]);
  if (reduceMotion) return null;
  return (
    <motion.div
      aria-hidden
      style={{
        position: "fixed", inset: 0, zIndex: 9000, pointerEvents: "none",
        display: "flex", alignItems: "center", justifyContent: "center",
        background: `radial-gradient(circle, ${BC.accentLight} 0%, ${BC.dark} 78%)`,
      }}
      initial={{ clipPath: "circle(0% at 50% 50%)" }}
      animate={{ clipPath: ["circle(0% at 50% 50%)", "circle(75% at 50% 50%)", "circle(0% at 50% 50%)"] }}
      transition={{ duration: 0.7, times: [0, 0.48, 1], ease: "easeInOut" }}
      onAnimationComplete={onDone}
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 0.7, ease: "linear" }}
        style={{
          width: 64, height: 64, borderRadius: "50%",
          border: "3px solid rgba(255,255,255,0.18)",
          borderTopColor: "rgba(255,255,255,0.9)",
          borderRightColor: "#C47A2E",
        }}
      />
    </motion.div>
  );
}

function PageTransition() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType(); // "POP" (back/forward buttons) | "PUSH" | "REPLACE"
  const isMobileOrTablet = useIsMobileOrTablet();
  const direction = navigationType === "POP" ? "back" : "forward";
  const variant = isSheetPath(pathname) ? "sheet" : "default";

  const prevPathRef = useRef(pathname);
  const [shutterKey, setShutterKey] = useState(null);
  useEffect(() => {
    const prev = prevPathRef.current;
    if (prev !== pathname && (isSheetPath(prev) || isSheetPath(pathname))) {
      setShutterKey(`${prev}->${pathname}-${Date.now()}`);
    }
    prevPathRef.current = pathname;
  }, [pathname]);

  const shutter = shutterKey && <ShutterOverlay key={shutterKey} onDone={() => setShutterKey(null)} />;

  if (!isMobileOrTablet) {
    return (
      <>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={pathname}
            variants={fadeVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.18, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
        {shutter}
      </>
    );
  }

  return (
    <div style={{ position: "relative", overflowX: "hidden", width: "100%" }}>
      <AnimatePresence mode="popLayout" initial={false} custom={{ direction, variant }}>
        <motion.div
          key={pathname}
          custom={{ direction, variant }}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={variant === "sheet"
            ? { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </AnimatePresence>
      {shutter}
    </div>
  );
}

const HUB_MIN_KEY = 'tendr-hub-min';
const HUB_WIN_W = 148;
const HUB_WIN_H = 64;
const HUB_WIN_MARGIN = 12;

// Minimized Party Hub — a small draggable window parked top-right by default.
// Tapping it (without dragging) restores the full hub; its own × fully closes
// the minimized session instead of restoring.
function FloatingHubBubble() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [hubState, setHubState] = useState(null);
  const [pos, setPos] = useState(null); // { x, y } — top-left corner
  const dragRef = useRef({ dragging: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  useEffect(() => {
    const read = () => {
      try {
        const raw = sessionStorage.getItem(HUB_MIN_KEY);
        setHubState(raw ? JSON.parse(raw) : null);
      } catch { setHubState(null); }
    };
    read();
    window.addEventListener('tendr:hub-minimized', read);
    return () => window.removeEventListener('tendr:hub-minimized', read);
  }, [pathname]);

  // Default position: top-right, clear of the safe area — set fresh each time a hub is minimized.
  useEffect(() => {
    if (!hubState) { setPos(null); return; }
    setPos({ x: window.innerWidth - HUB_WIN_W - HUB_WIN_MARGIN, y: HUB_WIN_MARGIN + 44 });
  }, [hubState]);

  const clamp = (x, y) => ({
    x: Math.min(Math.max(x, HUB_WIN_MARGIN), window.innerWidth - HUB_WIN_W - HUB_WIN_MARGIN),
    y: Math.min(Math.max(y, HUB_WIN_MARGIN), window.innerHeight - HUB_WIN_H - HUB_WIN_MARGIN),
  });

  const onPointerDown = (e) => {
    if (!pos) return;
    dragRef.current = { dragging: true, moved: false, startX: e.clientX, startY: e.clientY, originX: pos.x, originY: pos.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d.dragging) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) d.moved = true;
    if (d.moved) setPos(clamp(d.originX + dx, d.originY + dy));
  };
  const onPointerUp = () => {
    const d = dragRef.current;
    if (d.dragging && !d.moved) restore(); // a tap, not a drag — restore the full hub
    dragRef.current.dragging = false;
  };

  if (!hubState || !pos) return null;
  if (pathname === hubState.path || pathname.endsWith('-hub')) return null;

  const restore = () => {
    try { sessionStorage.removeItem(HUB_MIN_KEY); } catch {}
    setHubState(null);
    navigate(hubState.path);
  };
  const closeHub = (e) => {
    e.stopPropagation();
    try { sessionStorage.removeItem(HUB_MIN_KEY); } catch {}
    setHubState(null);
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      title={`${hubState.name} Hub — tap to reopen, drag to move`}
      style={{
        position: 'fixed', left: pos.x, top: pos.y, width: HUB_WIN_W, height: HUB_WIN_H,
        zIndex: 8000, borderRadius: 16,
        background: 'linear-gradient(135deg, #1a0d30 0%, #0d0520 100%)',
        border: '1.5px solid rgba(196,151,58,0.6)',
        boxShadow: '0 8px 28px rgba(0,0,0,0.45), 0 0 0 1px rgba(196,151,58,0.15)',
        display: 'flex', alignItems: 'center', gap: 9, padding: '0 10px',
        cursor: 'grab', touchAction: 'none', userSelect: 'none',
        animation: 'hub-bubble-pop 0.26s cubic-bezier(0.22,1,0.36,1) both',
      }}
    >
      <style>{`
        @keyframes hub-bubble-pop {
          from { opacity: 0; transform: scale(0.88); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
      <span style={{ fontSize: 24, lineHeight: 1, flexShrink: 0 }}>{hubState.emoji}</span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 11.5, fontWeight: 800, color: '#FFF8EC', lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hubState.name}</div>
        <div style={{ fontSize: 8.5, fontWeight: 700, color: 'rgba(196,151,58,0.85)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Party Hub</div>
      </div>
      <button
        onClick={closeHub}
        onPointerDown={e => e.stopPropagation()}
        aria-label="Close minimized hub"
        style={{
          flexShrink: 0, width: 20, height: 20, borderRadius: '50%', border: 'none',
          background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.65)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
  );
}

// Root layout — FloatingChatButton + VendorChatModal remain in App.jsx
// because they already use router.state + router.navigate() directly
// (not useNavigate/useLocation hooks), so they don't need Router context.
function RootLayout() {
  return (
    <>
      <AppInit />
      <ScrollRestoration />
      <DashboardIntroPopup />
      <CoordinatorIntroPopup />
      <MobileBottomNav />
      <PageTransition />
      <UpcomingEventNudge />
      <FloatingHubBubble />
      <FirstTimeExperience />
    </>
  );
}

// ── Eagerly loaded (critical path — loaded on first visit) ──────────────────
import Home             from "./pages/Home/Home";
import Auth             from "./pages/customer/Auth";
import VendorList       from './pages/customer/VendorList';
import VendorDetails    from './pages/customer/VendorDetails';
import SearchResults    from './pages/search/SearchResults.jsx';
import NotFound         from "./pages/shared/NotFound";
import ErrorPage        from "./components/ErrorPage";
import OtpVerification  from "./pages/customer/OtpVerification";
// Eagerly loaded — Chats accessed via bottom nav, must not show blank Suspense screen
import CustomerChatList from "./pages/customer/Chats";

// ── Lazy loaded (not on critical path — split into separate chunks) ─────────
const CoordinatorRegister = lazy(() => import("./pages/coordinator/CoordinatorRegister"));
const CoordinatorLogin    = lazy(() => import("./pages/coordinator/Login"));
const CoordinatorDashboard= lazy(() => import("./pages/coordinator/Dashboard"));
const CoordinatorLanding  = lazy(() => import("./pages/coordinator/CoordinatorLanding"));
const WeddingApp          = lazy(() => import("./wedding-stationery/WeddingApp"));
const EventPlanningForm   = lazy(() => import("./pages/customer/EventPlanning.jsx"));
const EventPlanning       = lazy(() => import("./pages/customer/EventPlanning.jsx"));
const AdminDashboard      = lazy(() => import("./pages/admin/Dashboard"));
const VendorRegistration  = lazy(() => import("./pages/vendor/Registration"));
const ApplicationStatus   = lazy(() => import("./pages/vendor/ApplicationStatus"));
const VendorOnboarding    = lazy(() => import("./pages/vendor/Onboarding"));
const VendorDashboard     = lazy(() => import("./pages/vendor/DashboardGate"));
const VendorProfile       = lazy(() => import("./pages/vendor/Profile"));
const VendorBookings      = lazy(() => import("./pages/vendor/Bookings"));
const VendorChatList      = lazy(() => import("./pages/vendor/ChatList"));
const VendorDirectChatPage = lazy(() => import("./pages/vendor/DirectChatPage"));
const VendorChat          = lazy(() => import("./pages/vendor/Chat"));
const DirectChat          = lazy(() => import("./pages/guest/DirectChat"));
const ShortlistReviewPage = lazy(() => import("./pages/shortlist/ShortlistReviewPage"));
const EventChallenge      = lazy(() => import("./pages/referral/EventChallenge"));
const SharedGiftList      = lazy(() => import("./pages/gifthampers/SharedGiftList"));
const VendorHowToUse     = lazy(() => import("./pages/vendor/HowToUse"));
const VendorPricing      = lazy(() => import("./pages/vendor/Pricing"));
const VendorLogin        = lazy(() => import("./pages/vendor/VendorLogin"));
const VendorDemo         = lazy(() => import("./pages/vendor/VendorDemo"));
const DemoDashboard         = lazy(() => import("./pages/vendor/DemoDashboard"));
const CoordinatorDemoDash   = lazy(() => import("./pages/vendor/CoordinatorDemoDash"));
const ServiceDemoDashboard  = lazy(() => import("./pages/vendor/ServiceDemoDashboard"));
const CorporateLogin      = lazy(() => import("./pages/corporate/Login"));
const CorporateSignup     = lazy(() => import("./pages/corporate/SignUp.jsx"));
const CorporateBooking    = lazy(() => import("./pages/corporate/Booking"));
const CorporateDashboard  = lazy(() => import('./pages/corporate/Dashboard.jsx'));
const UserDashboard       = lazy(() => import("./pages/customer/Dashboard"));
const ProfessionalAccount = lazy(() => import("./pages/customer/ProfessionalAccount"));
// CustomerChatList = eagerly loaded above (not lazy — must not show blank Suspense fallback)
const Chat                = lazy(() => import('./pages/customer/Chat'));
const ChooseBooking       = lazy(() => import("./pages/customer/ChooseBooking"));
const BaatKaro            = lazy(() => import("./pages/customer/BaatKaro"));
const ServiceChat         = lazy(() => import("./pages/customer/ServiceChat"));
const GiftHampersCakes    = lazy(() => import('./pages/customer/GiftHampersCakes'));
const GiftingHub          = lazy(() => import('./pages/customer/GiftingHub'));
const HamperBuilder       = lazy(() => import('./pages/gifting/HamperBuilder'));
const CheckboxPicker         = lazy(() => import('./pages/checkbox/CheckboxPicker'));
const EquipmentGenerator     = lazy(() => import('./pages/tools/EquipmentGenerator'));
const PrebuiltCheckbox       = lazy(() => import('./pages/checkbox/PrebuiltCheckbox'));
// const DecorFinder      = lazy(() => import('./pages/tools/DecorFinder.jsx')); // disabled
const DecorAnalyzerPage  = lazy(() => import('./pages/tools/DecorAnalyzerPage.jsx'));
const FindByStyle         = lazy(() => import('./pages/customer/FindByStyle.jsx'));
const DesignYourEvent     = lazy(() => import('./pages/design/DesignYourEvent.jsx'));
const GuestList           = lazy(() => import('./pages/tools/GuestList.jsx'));
const PaymentTracker      = lazy(() => import('./pages/tools/PaymentTracker.jsx'));
const CategoryGallery     = lazy(() => import('./pages/gallery/CategoryGallery.jsx'));
const TimelineBuilder     = lazy(() => import('./pages/timeline/TimelineBuilder'));
const Timeline            = lazy(() => import('./pages/timeline/Timeline'));
const TimelinePicker      = lazy(() => import('./pages/timeline/TimelinePicker'));
const BudgetPicker        = lazy(() => import('./pages/budget/BudgetPicker.jsx'));
const BudgetAllocator     = lazy(() => import('./pages/budget/BudgetAllocator.jsx'));
const PriceEstimator      = lazy(() => import('./pages/budget/PriceEstimator.jsx'));
const WeddingStationery   = lazy(() => import('./pages/stationery/WeddingStationery.jsx'));
const StationeryCustomizer= lazy(() => import('./pages/stationery/StationeryCustomizer.jsx'));
const BookingReviewPage   = lazy(() => import('./pages/booking/BookingReviewPage'));
const PaymentSelectionPage= lazy(() => import('./pages/booking/PaymentSelectionPage'));
const PaymentProcessing   = lazy(() => import('./pages/booking/PaymentProcessingPage'));
const PaymentSuccessPage  = lazy(() => import('./pages/booking/PaymentSuccessPage'));
const PaymentFailedPage   = lazy(() => import('./pages/booking/PaymentFailedPage'));
const BookingConfirmation = lazy(() => import('./pages/booking/BookingConfirmation'));
const ArtistsPage           = lazy(() => import('./pages/artists/ArtistsPage'));
const ArtistListingsPage    = lazy(() => import('./pages/artists/ArtistListingsPage'));
const ReviewForm          = lazy(() => import('./pages/review/ReviewForm'));
const FeedbackForm        = lazy(() => import('./pages/review/FeedbackForm'));
const ContractPage        = lazy(() => import('./pages/vendor/ContractPage'));
const RatePage            = lazy(() => import('./pages/vendor/RatePage'));
const VendorLinktree      = lazy(() => import('./pages/vendor/LinktreePage'));
const GuidesStore         = lazy(() => import('./pages/guides/GuidesStore'));
const GuidePreview        = lazy(() => import('./pages/guides/GuidePreview'));
const GuideReader         = lazy(() => import('./pages/guides/GuideReader'));
const RefundPolicy        = lazy(() => import("./pages/info/RefundPolicy"));
const CancellationPolicy  = lazy(() => import("./pages/info/CancellationPolicy"));
const PrivacyPolicy       = lazy(() => import("./pages/info/PrivacyPolicy"));
const TermsOfService      = lazy(() => import("./pages/info/TermsOfService"));
const ContactUs           = lazy(() => import("./pages/info/ContactUs.jsx"));
const AboutUs             = lazy(() => import("./pages/info/AboutUs.jsx"));
const InstallApp          = lazy(() => import("./pages/install/InstallApp.jsx"));
const OccasionsPage       = lazy(() => import("./pages/occasions/OccasionsPage.jsx"));
const OccasionDetail      = lazy(() => import("./pages/occasions/OccasionDetail.jsx"));
const MemoriesPage        = lazy(() => import("./pages/memories/MemoriesPage.jsx"));
const MemoryProfile       = lazy(() => import("./pages/memories/MemoryProfile.jsx"));
const CommunityWall       = lazy(() => import("./pages/community/CommunityWall.jsx"));
const CelebrationHub      = lazy(() => import("./pages/celebration-hub/CelebrationHub.jsx"));
const FunActivitiesPage   = lazy(() => import("./pages/fun-activities/FunActivitiesPage.jsx"));
const HomeWeddingPlanner  = lazy(() => import("./pages/home-wedding/HomeWeddingPlanner.jsx"));
const MyEvent             = lazy(() => import("./pages/customer/MyEvent.jsx"));
const VendorLanding       = lazy(() => import("./pages/vendor/VendorLanding.jsx"));
const ForVendors          = lazy(() => import("./pages/vendor/ForVendors.jsx"));
const TopRatedVendors     = lazy(() => import("./pages/customer/TopRatedVendors.jsx"));
const HousePartyHub       = lazy(() => import("./pages/house-party/HousePartyHub.jsx"));
const PotluckJoin         = lazy(() => import("./pages/house-party/PotluckJoin.jsx"));
const InviteRSVP          = lazy(() => import("./pages/house-party/InviteRSVP.jsx"));
const PartyRecap          = lazy(() => import("./pages/house-party/PartyRecap.jsx"));
const PhotoWallPage       = lazy(() => import("./pages/house-party/PhotoWallPage.jsx"));
const InvitationFlyerPicker = lazy(() => import("./pages/invitation/InvitationFlyerPicker.jsx"));
const TemplateGallery      = lazy(() => import("./pages/invitation/TemplateGallery.jsx"));
const InvitationCustomizer = lazy(() => import("./pages/invitation/InvitationCustomizer.jsx"));
const CustomTemplateRequest = lazy(() => import("./pages/invitation/CustomTemplateRequest.jsx"));
const InvitationStudio     = lazy(() => import("./pages/invitation/InvitationStudio.jsx"));
const StudioCustomizer     = lazy(() => import("./pages/invitation/StudioCustomizer.jsx"));
const OccasionHub         = lazy(() => import("./pages/occasion-hub/OccasionHub.jsx"));
const BrandConnect        = lazy(() => import("./pages/brand-connect/BrandConnect.jsx"));
const JoinRoom            = lazy(() => import("./pages/JoinRoom.jsx"));
const PujaKits            = lazy(() => import("./pages/puja-kits/PujaKits.jsx"));
const TendrShop           = lazy(() => import("./pages/shop/TendrShop.jsx"));
const PartyRoomPage       = lazy(() => import("./pages/party-room/PartyRoomPage.jsx"));
// const PartyPlacesPage     = lazy(() => import("./pages/party-places/PartyPlacesPage.jsx"));
// const PartyPlaceProfile   = lazy(() => import("./pages/party-places/PartyPlaceProfile.jsx"));


import LaunchLivePage from "./pages/LaunchLivePage";

// Wrapper: force remount when ?type changes so hooks reinitialise with correct mock data
function DemoDashboardKeyed() {
  const [p] = useSearchParams();
  return <DemoDashboard key={p.get("type") || "Anchor"} />;
}
function ServiceDemoKeyed() {
  const [p] = useSearchParams();
  return <ServiceDemoDashboard key={p.get("type") || "Caterer"} />;
}

const router = createBrowserRouter([
  {
    path: "/launch-live",
    element: <LaunchLivePage />,
  },
  {
    element: <RootLayout />,
    children: [
  {
    path: "/",
    element: <Home />,
    errorElement: <ErrorPage />
  },
  {
    path: "/brand-connect",
    element: <BrandConnect />,
    errorElement: <ErrorPage />
  },
  {
    path: "/tendr-shop",
    element: <TendrShop />,
    errorElement: <ErrorPage />
  },
  {
    path: '/timeline-picker',
    element: <TimelinePicker />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/timeline',
    element: <TimelineBuilder />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/prebuilt-timeline',
    element: <Timeline />,
    errorElement: <ErrorPage />,
  },
  
{
    path: '/my-event',
    element: <MyEvent />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/corporate',
    element: <CorporateBooking />,
    errorElement: <ErrorPage />
  },
  
  {
    path: '/corporate/booking',
    element: <CorporateBooking />,
    errorElement: <ErrorPage />
  },
  { path: '/become-coordinator',     element: <CoordinatorLanding />,  errorElement: <ErrorPage /> },
  { path: '/coordinator/register',  element: <CoordinatorRegister />, errorElement: <ErrorPage /> },
  { path: '/coordinator/login',     element: <CoordinatorLogin />,    errorElement: <ErrorPage /> },
  { path: '/coordinator/dashboard', element: <CoordinatorDashboard />,errorElement: <ErrorPage /> },
  {
    path: '/corporateEventPlanning',
    element: <CorporateLogin />,
    errorElement: <ErrorPage />
  },

  {
    path: "/AdminDashboard",
    element: <AdminDashboard />,
    errorElement: <ErrorPage />
  },
  // lowercase alias so /admin/dashboard also works
  { path: "/admin/dashboard", element: <Navigate to="/AdminDashboard" replace /> },
  {
    path: "/CorporateDashboard",
    element: <CorporateDashboard />,
    errorElement: <ErrorPage />
  },
  // Corporate Login navigates to /corporate/dashboard — route it here
  { path: "/corporate/dashboard", element: <CorporateDashboard />, errorElement: <ErrorPage /> },
  // Friendly alias for corporate login (was /corporateEventPlanning)
  { path: "/corporate/login", element: <CorporateLogin />, errorElement: <ErrorPage /> },
  {
    path: '/otp',
    element: <OtpVerification />,
    errorElement: <ErrorPage />
  },
  { 
    path: '*', 
    element: <NotFound />,
    errorElement: <ErrorPage />
  },
  {
    path: '/UserDashboard',
    element: <UserDashboard />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/dashboard',
    element: <UserDashboard />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/account/professional',
    element: <ProfessionalAccount />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/corporate-signup',
    element: <CorporateSignup />,
    errorElement: <ErrorPage />,
  },
  //     {
  //       path: '/login',
  //   element: <CustomerAuth />,
  //   errorElement: <ErrorPage />
  // },
  //     {
  //   path: '/signup',
  //   element: <CustomerAuth />,
  //   errorElement: <ErrorPage />
  // },

  // Old PascalCase registration URL — redirect to the current onboarding flow
  { path: "/VendorRegistration", element: <Navigate to="/vendor/register" replace /> },
  { 
    path: '/plan-event/form', 
    element: <EventPlanning />, 
    errorElement: <ErrorPage />
  },
  {
    path: '/chat',
    element: <Chat />,
    errorElement: <ErrorPage />,
  },
  {
    // legacy route — redirect to listings to avoid duplicate canonical
    path: '/VendorDetails',
    element: <Navigate to="/listings" replace />,
  },
  {
    // preferred dynamic route
    path: '/vendor/:id',
    element: <VendorDetails />,
    errorElement: <ErrorPage />,
  },

  { 
    path: "/listings", 
    element: <VendorList />, 
    errorElement: <ErrorPage /> 
  },

  {
    path: "/listings/:vendorType",
    element: <VendorList />,
    errorElement: <ErrorPage />
  },

  {
    path: "/artists",
    element: <ArtistsPage />,
    errorElement: <ErrorPage />
  },

  {
    path: "/artists/:serviceType",
    element: <ArtistListingsPage />,
    errorElement: <ErrorPage />
  },

// Auth
  { 
    path: "/login", 
    element: <Auth />, errorElement: <ErrorPage /> 
  },

  { 
    path: "/signup", 
    element: <Auth />, 
    errorElement: <ErrorPage /> 
  },
  {
    path: '/CorporateBooking',
    element: <CorporateBooking />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/vendor',
    errorElement: <ErrorPage />,
    children: [
      { path: "register",      element: <VendorOnboarding /> },
      { path: "registration",  element: <VendorRegistration /> },
      { path: "status",    element: <ApplicationStatus /> },
      { path: "dashboard", element: <VendorDashboard /> },
      { path: "profile",   element: <VendorProfile /> },
      { path: "bookings",  element: <VendorBookings /> },
      { path: "chats",     element: <VendorChatList /> },
      { path: "chat",      element: <VendorChat /> },
      { path: "direct-chat/:conversationId", element: <VendorDirectChatPage /> },
      { path: "guide",     element: <VendorHowToUse /> },
      { path: "pricing",   element: <VendorPricing /> },
      { path: "login",     element: <VendorLogin /> },
      { path: "demo",      element: <VendorDemo /> },
      { path: "demo-dashboard",    element: <DemoDashboardKeyed /> },
      { path: "service-demo",      element: <ServiceDemoKeyed /> },
      { path: "coordinator-dash",  element: <CoordinatorDemoDash /> },
    ],
  },

  // Guest direct chat (no auth required — vendor-direct conversations)
  {
    path: "/chat/direct/:conversationId",
    element: <DirectChat />,
    errorElement: <ErrorPage />
  },

  // Shortlist review — Fun Activities / Gift Hampers / Wedding Stationery, before Send to Chat
  {
    path: "/my-extras",
    element: <ShortlistReviewPage />,
    errorElement: <ErrorPage />
  },
  {
    path: "/referral/challenge",
    element: <EventChallenge />,
    errorElement: <ErrorPage />
  },
  {
    path: "/gift-list/:shareToken",
    element: <SharedGiftList />,
    errorElement: <ErrorPage />
  },

  // Customer chat list (you-do-it)
  {
    path: "/chats",
    element: <CustomerChatList />,
    errorElement: <ErrorPage />
  },

  // Booking entry
  {
    path: "/booking",
    element: <ChooseBooking />,
    errorElement: <ErrorPage />
  },
  {
    path: "/baat-karo",
    element: <BaatKaro />,
    errorElement: <ErrorPage />
  },
  {
    path: "/gift-hampers/chat",
    element: <ServiceChat serviceType="Gift Hampers" />,
    errorElement: <ErrorPage />
  },
  {
    path: "/occasions/chat",
    element: <ServiceChat serviceType="Occasions" />,
    errorElement: <ErrorPage />
  },
    {
      path: "/booking/review",
      element: <BookingReviewPage />
    },
    {
      path: "/booking/payment",
      element: <PaymentSelectionPage />
    },
    {
      path: "/booking/payment-processing",
      element: <PaymentProcessing />
    },
    {
      path: "/booking/payment-success",
      element: <PaymentSuccessPage />
    },
    {
      path: "/booking/payment-failed",
      element: <PaymentFailedPage />
    },
    {
      path: "/booking/confirmation",
      element: <BookingConfirmation />
    },
    {
      path: "/review",
      element: <ReviewForm />,
      errorElement: <ErrorPage />,
    },
    {
      path: "/contract/:token",
      element: <ContractPage />,
    },
    {
      path: "/rate/:token",
      element: <RatePage />,
    },
    {
      path: "/links/:vendorId",
      element: <VendorLinktree />,
    },
    {
      path: "/feedback",
      element: <FeedbackForm />,
      errorElement: <ErrorPage />,
    },

  // Info pages
  {
    path: "/contact-us",
    element: <ContactUs />,
    errorElement: <ErrorPage />
  },

  {
    path: "/about-us",
    element: <AboutUs />,
    errorElement: <ErrorPage />
  },

  { 
    path: "/refund-policy", 
    element: <RefundPolicy />, 
    errorElement: <ErrorPage /> 
  },

  {
    path: "/cancellation-policy",
    element: <CancellationPolicy />,
    errorElement: <ErrorPage />
  },
  {
    path: "/privacy",
    element: <PrivacyPolicy />,
    errorElement: <ErrorPage />
  },
  {
    path: "/terms",
    element: <TermsOfService />,
    errorElement: <ErrorPage />
  },
  {
    path: "/install",
    element: <InstallApp />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/occasions",
    element: <OccasionsPage />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/occasions/:slug",
    element: <OccasionDetail />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/community",
    element: <CommunityWall />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/celebration-hub",
    element: <CelebrationHub />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/fun-activities",
    element: <FunActivitiesPage />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/home-wedding-planner",
    element: <HomeWeddingPlanner />,
    errorElement: <ErrorPage />,
  },

  {
    path: "/event-planning",
    element: <EventPlanningForm />,
    errorElement: <ErrorPage />
  },

  {
    path: "/puja-kits",
    element: <PujaKits />,
    errorElement: <ErrorPage />,
  },

  {
    path: '/budget-picker',
    element: <BudgetPicker />,
    errorElement: <ErrorPage />
  },
  {
    path: '/budget-allocator',
    element: <BudgetAllocator />,
    errorElement: <ErrorPage />
  },
  {
    path: '/price-estimator',
    element: <PriceEstimator />,
    errorElement: <ErrorPage />
  },
  {
    path: '/gift-hampers-cakes',
    element: <GiftHampersCakes />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/hamper-builder',
    element: <HamperBuilder />,
    errorElement: <ErrorPage />,
  },
  {
    path: '/gifting',
    element: <GiftingHub />,
    errorElement: <ErrorPage />,
  },
  { path: '/checklist-picker', element: <CheckboxPicker />,         errorElement: <ErrorPage /> },
  { path: '/equipment-generator', element: <EquipmentGenerator />, errorElement: <ErrorPage /> },
  { path: '/prebuilt-checklist',element: <PrebuiltCheckbox />,      errorElement: <ErrorPage /> },
  { path: '/memories', element: <MemoriesPage />, errorElement: <ErrorPage /> },
  { path: '/memories/:id', element: <MemoryProfile />, errorElement: <ErrorPage /> },
  { path: '/stationery', element: <WeddingStationery />, errorElement: <ErrorPage /> },
  { path: '/stationery/:id', element: <StationeryCustomizer />, errorElement: <ErrorPage /> },
  { path: '/payment-tracker', element: <PaymentTracker />, errorElement: <ErrorPage /> },
  { path: '/guest-list', element: <GuestList />, errorElement: <ErrorPage /> },
  // { path: '/decor-finder', element: <DecorFinder />, errorElement: <ErrorPage /> }, // disabled
  { path: '/decor-analyser', element: <DecorAnalyzerPage />, errorElement: <ErrorPage /> },
  { path: '/find-by-style', element: <FindByStyle />, errorElement: <ErrorPage /> },
  { path: '/design-your-event', element: <DesignYourEvent />, errorElement: <ErrorPage /> },
  { path: '/search', element: <SearchResults />, errorElement: <ErrorPage /> },
  { path: '/gallery/:category', element: <CategoryGallery />, errorElement: <ErrorPage /> },
  { path: '/guides', element: <GuidesStore />, errorElement: <ErrorPage /> },
  { path: '/guides/:slug', element: <GuidePreview />, errorElement: <ErrorPage /> },
  { path: '/guides/:slug/read', element: <GuideReader />, errorElement: <ErrorPage /> },

  // ── House Party Hub ─────────────────────────────────────────────────────
  { path: '/house-party', element: <HousePartyHub />, errorElement: <ErrorPage /> },
  { path: '/play', element: <PartyRoomPage />, errorElement: <ErrorPage /> },
  { path: '/house-party/potluck/:roomId', element: <PotluckJoin />, errorElement: <ErrorPage /> },
  { path: '/house-party/invite/:inviteId', element: <InviteRSVP />, errorElement: <ErrorPage /> },
  { path: '/house-party/recap/:partyId', element: <PartyRecap />, errorElement: <ErrorPage /> },
  { path: '/house-party/photo-wall/:wallId', element: <PhotoWallPage />, errorElement: <ErrorPage /> },
  { path: '/join-room', element: <JoinRoom />, errorElement: <ErrorPage /> },

  // ── Invitation Builder ──────────────────────────────────────────────────
  { path: '/invitation', element: <InvitationFlyerPicker />, errorElement: <ErrorPage /> },
  { path: '/invitation/templates/:eventType', element: <TemplateGallery />, errorElement: <ErrorPage /> },
  { path: '/invitation/customize', element: <InvitationCustomizer />, errorElement: <ErrorPage /> },
  { path: '/invitation/customize/:eventType/:id', element: <InvitationCustomizer />, errorElement: <ErrorPage /> },
  { path: '/invitation/custom-request/:eventType', element: <CustomTemplateRequest />, errorElement: <ErrorPage /> },
  { path: '/invitation/studio', element: <InvitationStudio />, errorElement: <ErrorPage /> },
  { path: '/invitation/studio/customize', element: <StudioCustomizer />, errorElement: <ErrorPage /> },

  { path: '/birthday-hub', element: <OccasionHub occasion="birthday" />, errorElement: <ErrorPage /> },
  { path: '/first-birthday-hub', element: <OccasionHub occasion="first-birthday" />, errorElement: <ErrorPage /> },
  { path: '/anniversary-hub', element: <OccasionHub occasion="anniversary" />, errorElement: <ErrorPage /> },
  { path: '/baby-shower-hub', element: <OccasionHub occasion="baby-shower" />, errorElement: <ErrorPage /> },
  { path: '/newborn-welcome-hub', element: <OccasionHub occasion="newborn-welcome" />, errorElement: <ErrorPage /> },
  { path: '/housewarming-hub', element: <OccasionHub occasion="housewarming" />, errorElement: <ErrorPage /> },
  { path: '/get-together-hub', element: <OccasionHub occasion="get-together" />, errorElement: <ErrorPage /> },
  { path: '/kitty-party-hub', element: <OccasionHub occasion="kitty-party" />, errorElement: <ErrorPage /> },
  { path: '/naming-ceremony-hub', element: <OccasionHub occasion="naming-ceremony" />, errorElement: <ErrorPage /> },
  { path: '/office-party-hub', element: <OccasionHub occasion="office-party" />, errorElement: <ErrorPage /> },
  { path: '/graduation-hub', element: <OccasionHub occasion="graduation" />, errorElement: <ErrorPage /> },
  { path: '/wedding-hub', element: <OccasionHub occasion="wedding" />, errorElement: <ErrorPage /> },
  { path: '/bachelorette-hub', element: <OccasionHub occasion="bachelorette" />, errorElement: <ErrorPage /> },
  { path: '/farewell-hub', element: <OccasionHub occasion="farewell" />, errorElement: <ErrorPage /> },
  { path: '/retirement-hub', element: <OccasionHub occasion="retirement" />, errorElement: <ErrorPage /> },
  { path: '/diwali-party-hub', element: <OccasionHub occasion="diwali-party" />, errorElement: <ErrorPage /> },
  { path: '/holi-party-hub', element: <OccasionHub occasion="holi-party" />, errorElement: <ErrorPage /> },
  { path: '/navratri-garba-hub', element: <OccasionHub occasion="navratri-garba" />, errorElement: <ErrorPage /> },


  // { path: '/party-places',      element: <PartyPlacesPage />,   errorElement: <ErrorPage /> },
  // { path: '/party-places/:id', element: <PartyPlaceProfile />, errorElement: <ErrorPage /> },
  { path: '/top-rated/:category', element: <TopRatedVendors />, errorElement: <ErrorPage /> },


  // ── Vendor landing (for-vendors info + dashboard tour) ─────────────────
  { path: '/for-vendors', element: <ForVendors />, errorElement: <ErrorPage /> },

  // ── Programmatic vendor SEO landing pages (/decorator-in-delhi, etc.) ───
  { path: '/:slug', element: <VendorLanding />, errorElement: <ErrorPage /> },

  // ── Wedding Stationery Sub-App (/wedding/*) ──────────────────────────────
  // Remove this route to disable the sub-app completely
  {
    path: "/wedding/*",
    element: <WeddingApp />,
    errorElement: <ErrorPage />,
  },
  // ─────────────────────────────────────────────────────────────────────────
  ], // end children of RootLayout
  }, // end RootLayout route
]);


export default router;