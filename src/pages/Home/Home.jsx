// src/pages/Home/Home.jsx
import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import ArtistsPreviewPopup from "../../components/ArtistsPreviewPopup";
import { useNavigate as useNav, useSearchParams } from "react-router-dom";
import { GUIDES } from "../guides/guideData";
import SEO from "../../components/SEO";
import { useNavigate } from "react-router-dom";
import "./Home.css";
import tendrLogo from "../../assets/logos/tendr-logo-secondary.png";
import PlatformFlow from "../../components/PlatformFlow";
import OccasionPlanner from "../../components/OccasionPlanner";
import BasicSpeedDial from "../../components/BasicSpeedDial";
import OccasionCardArt, { OCCASION_CARD_PALETTE } from "../../components/OccasionCardArt";
import Footer from "../../components/Footer";
import ChatNudge from "../../components/ChatNudge";
import { AnimatePresence, easeIn, motion } from "framer-motion";
import { FaFacebookF, FaInstagram, FaLinkedinIn } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import corpo from "../../assets/ui/corpo.jpg";
import heroCorporate from "../../assets/ui/hero-corporate.png";
import heroHouseParty from "../../assets/ui/hero-house-party.png";
import heroAnniversary from "../../assets/ui/hero-anniversary.png";
import heroBirthday from "../../assets/ui/hero-birthday.png";
import heroFestive from "../../assets/ui/hero-festive.png";
import CorporateLogin from "../../components/corporateEventPlanning.jsx";
import JourneyFlow from "../../components/JourneyFlow";
import useIsMobileOrTablet from "../../hooks/useIsMobileOrTablet";
import HomeTourFlow from "../../components/HomeTourFlow";
import introCelebration from "../../assets/intro/tendr-intro-01-celebration.jpg";
import introPlatform from "../../assets/intro/tendr-intro-02-platform.jpg";
import introExperience from "../../assets/intro/tendr-intro-03-experience.jpg";

// WhatsApp icon
import { FaWhatsapp } from "react-icons/fa";
import Navbar from "../../components/Navbar.jsx";
import SelectedVendorsFloat from "../../components/SelectedVendorsFloat";
import { useSelector, useDispatch } from "react-redux";
import { useBookVendors } from "../../context/BookVendorsContext";
import { setBookingType } from "../../redux/eventPlanningSlice";
import { clearVendorCompare } from "../../redux/listingFiltersSlice";
import { usePriceEstimator } from "../../context/PriceEstimatorContext";
import { FUN_ACTIVITIES } from "../../data/funActivitiesData";
import { addActivity } from "../../redux/funActivitiesCartSlice";
import { syncCartToBackend } from "../../utils/cartBookingSync";
import { OCCASIONS } from "../../data/occasions";
import { PARTY_PLACES } from "../../data/partyPlaces";
import { Gift, PartyPopper, Star, X, Check, Gamepad2, Zap, Handshake } from "lucide-react";
import { BC } from "../../data/brandConnectTheme";

const FunActivitiesLazy = React.lazy(() => import("../../components/FunActivitiesSection"));

const _ic = (d, sz = 16) => <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const OCCASION_ICONS = {
  "baby-shower":     _ic(<><path d="M12 2a5 5 0 0 1 5 5c0 5-5 11-5 11S7 12 7 7a5 5 0 0 1 5-5z"/><circle cx="12" cy="7" r="2"/></>),
  "newborn-welcome": _ic(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/><line x1="20" y1="8" x2="20" y2="14"/></>),
  "first-birthday":  _ic(<><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2 1 2 1"/><line x1="2" y1="21" x2="22" y2="21"/><line x1="7" y1="8" x2="7" y2="11"/><line x1="12" y1="6" x2="12" y2="11"/><line x1="17" y1="8" x2="17" y2="11"/></>),
  "naming-ceremony": _ic(<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></>),
  "birthday-party":  _ic(<><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2 1 2 1"/><line x1="2" y1="21" x2="22" y2="21"/><line x1="7" y1="8" x2="7" y2="11"/><line x1="12" y1="6" x2="12" y2="11"/><line x1="17" y1="8" x2="17" y2="11"/></>),
  "anniversary":     _ic(<><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></>),
  "housewarming":    _ic(<><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></>),
  "graduation":      _ic(<><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></>),
  "farewell":        _ic(<><path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></>),
  "retirement":      _ic(<><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></>),
  "get-together":    _ic(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>),
  "wedding":         _ic(<><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></>),
  "bachelorette":    _ic(<><path d="M6 3h12l4 6-10 13L2 9z"/><path d="M2 9h20"/></>),
  "kitty-party":     _ic(<><path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></>),
  "office-party":    _ic(<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></>),
  "diwali-party":    _ic(<><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/><path d="M12 6v4l3 3"/></>),
  "holi-party":      _ic(<><circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/></>),
  "navratri-garba":  _ic(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></>),
};

const HUB_ROUTES = {
  "birthday-party":  "/birthday-hub",
  "first-birthday":  "/first-birthday-hub",
  "anniversary":     "/anniversary-hub",
  "baby-shower":     "/baby-shower-hub",
  "newborn-welcome": "/newborn-welcome-hub",
  "housewarming":    "/housewarming-hub",
  "graduation":      "/graduation-hub",
  "farewell":        "/farewell-hub",
  "retirement":      "/retirement-hub",
  "office-party":    "/office-party-hub",
  "get-together":    "/get-together-hub",
  "kitty-party":     "/kitty-party-hub",
  "naming-ceremony": "/naming-ceremony-hub",
  "wedding":         "/wedding-hub",
  "bachelorette":    "/bachelorette-hub",
  "diwali-party":    "/diwali-party-hub",
  "holi-party":      "/holi-party-hub",
  "navratri-garba":  "/navratri-garba-hub",
};

// Occasion slug -> the occasion name used as a key in src/data/pricingData.json.
// Most occasion names match directly; only these two differ.
const PRICE_ESTIMATOR_OCCASION = {
  "birthday-party": "Birthday",
  "anniversary":    "Anniversary",
};

const HERO_FEATURES = [
  {
    tag: "Budget Allocator",
    headline: "Split your budget across every category",
    desc: "Divide your total budget across catering, decor, photography, DJ and more — and track every rupee in real time.",
    where: "Planning Tools → Budget Allocator",
    href: "/budget-picker",
    emoji: "💰",
  },
  {
    tag: "Gift Hampers",
    headline: "Custom gift hampers delivered to your door",
    desc: "Order personalised gift hampers and curated kits for birthdays, anniversaries and every occasion.",
    where: "Gift Hampers",
    href: "/gifting",
    emoji: "🎁",
  },
  {
    tag: "Stationery by Tendr",
    headline: "Design beautiful stationery for your wedding",
    desc: "Create custom wedding invitations, menus and stationery with our ready-made designer templates.",
    where: "Memories → Stationery by Tendr",
    href: "/stationery",
    emoji: "💌",
  },
  {
    tag: "Stationery by Tendr",
    headline: "Beautiful stationery for every celebration",
    desc: "From invitations to menus and table cards — order premium printed stationery delivered to your door.",
    where: "Stationery by Tendr",
    href: "/stationery",
    emoji: "💍",
  },
  // { tag: "Decor Finder", headline: "Discover your perfect decoration theme", href: "/decor-finder", emoji: "🎨" }, // disabled
  {
    tag: "For Vendors",
    headline: "Register your business & get booked on Tendr",
    desc: "List your services on Delhi NCR's fastest-growing event platform and connect directly with verified customers.",
    where: "Vendors → Register as Vendor",
    href: "/vendor/register",
    emoji: "🏪",
  },
];

const CELEBRATION_PHOTOS = [
  { url: heroBirthday,    label: "Birthday Celebration" },
  { url: heroAnniversary, label: "Anniversary Decoration" },
  { url: heroHouseParty,  label: "House Party" },
  { url: heroFestive,     label: "Festive Celebration" },
  { url: heroCorporate,   label: "Corporate Event" },
];

const FAQS = [
  { q: "Is Tendr free to use?", a: "Browsing vendors, saving favourites and filling your event form is completely free. You only pay when you confirm your booking and proceed to payment." },
  { q: "What is the difference between 'I'll Find My Vendors' and 'Tendr Plans It For Me'?", a: "'I'll Find My Vendors' lets you browse and shortlist vendors yourself, then chat with them to confirm pricing. 'Tendr Plans It For Me' means our concierge team selects the right vendors for your event and handles the coordination — you just review and approve." },
  { q: "How do I know if vendors are trustworthy?", a: "Every vendor on Tendr goes through a manual verification process before being listed. They are checked for legitimacy, experience and service quality. You can also see their ratings, years of experience and portfolio before reaching out." },
  { q: "When do I pay, and is my payment safe?", a: "Payment happens only after you have chatted with vendors, reviewed the full price breakdown and confirmed everything. We never charge before you are satisfied with the quote." },
  { q: "What if I need to cancel my booking?", a: "You can raise a change request or cancellation directly from your dashboard. Our team will guide you through the process. Refer to our Cancellation Policy for details on refunds." },
  { q: "How long does it take to get vendor quotes?", a: "Once your chat is approved, most vendors respond within a few hours. Price confirmation typically happens within 24–48 hours of starting the conversation." },
  { q: "What cities does Tendr currently serve?", a: "We currently operate across Delhi, Noida, Greater Noida and Ghaziabad — covering all major event venues across the NCR region." },
  { q: "What happens if there is no activity on my chat for 24 hours?", a: "If neither you nor the vendor sends a message for 24 hours, the chat request and conversation are automatically removed from our system and your booking moves to Cancelled status. This keeps our platform clean and responsive. Simply start a new chat request if you would like to reconnect with the vendor." },
  { q: "How do I open a chat with a vendor I was already talking to?", a: "Go to your Dashboard → Chats tab to see all your active vendor conversations and open them directly. You can also click the Saved Vendors icon in the top-right corner and tap 'Chat' next to any saved vendor. Alternatively, visit the vendor's profile page and click 'Request to Chat' to start a new conversation." },
];

const GUIDE_PHOTOS = {
  "event-budget-blueprint":   heroFestive,
  "corporate-event-playbook": heroCorporate,
  "house-party-handbook":     heroHouseParty,
};

function TipsByTendrSection() {
  const navigate = useNav();
  const serif = "'Cormorant Garamond', Georgia, serif";
  const sans  = "'Outfit', sans-serif";
  const guides = GUIDES.slice(0, 3);

  return (
    <section id="home-journal" style={{ background: "#FFFCF5", fontFamily: sans }}>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "72px 24px 80px" }}>

        {/* ── Header ── */}
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 24, flexWrap: "wrap", marginBottom: 40 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(180,83,9,0.5)", textTransform: "uppercase", letterSpacing: "0.24em", marginBottom: 10, fontFamily: sans }}>
              Tendr Journal
            </div>
            <h2 style={{ fontFamily: serif, fontSize: "clamp(1.8rem,3.5vw,2.5rem)", fontWeight: 400, color: "#2C1A0E", letterSpacing: "-0.01em", lineHeight: 1.1, margin: "0 0 8px" }}>
              Read before you plan.
            </h2>
            <p style={{ fontSize: 13.5, color: "rgba(44,26,14,0.48)", margin: 0, lineHeight: 1.6 }}>
              The stuff that saves you money before you've spent it.
            </p>
          </div>
          <button
            onClick={() => navigate("/guides")}
            style={{ background: "none", border: "1px solid rgba(196,122,46,0.3)", color: "#C47A2E", fontSize: 12.5, cursor: "pointer", fontFamily: sans, padding: "10px 18px", minHeight: 44, borderRadius: 100, whiteSpace: "nowrap", flexShrink: 0, transition: "all 0.15s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.06)"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.6)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "none"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.3)"; }}
          >
            All guides →
          </button>
        </div>

        {/* ── Guide cards — 3 columns ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 28, marginBottom: 52 }}
        >
          {guides.map((guide, i) => (
            <div
              key={guide.slug}
              className="tap-scale"
              onClick={() => navigate(`/guides/${guide.slug}`)}
              style={{ cursor: "pointer" }}
              onMouseEnter={e => { e.currentTarget.querySelector("img").style.transform = "scale(1.04)"; e.currentTarget.querySelector(".guide-title").style.color = "#C47A2E"; }}
              onMouseLeave={e => { e.currentTarget.querySelector("img").style.transform = "scale(1)"; e.currentTarget.querySelector(".guide-title").style.color = "#2C1A0E"; }}
            >
              {/* Image */}
              <div style={{ overflow: "hidden", borderRadius: 4, aspectRatio: "3/2", marginBottom: 16 }}>
                <img
                  src={GUIDE_PHOTOS[guide.slug] || heroFestive}
                  alt={guide.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform 0.5s ease" }}
                />
              </div>
              {/* Meta */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.18em", fontFamily: sans }}>
                  {i === 0 ? "Featured" : guide.tags?.[0] || "Guide"}
                </span>
                {guide.readTime && (
                  <>
                    <span style={{ color: "rgba(44,26,14,0.2)", fontSize: 10 }}>·</span>
                    <span style={{ fontSize: 12, color: "rgba(44,26,14,0.4)", fontFamily: sans }}>{guide.readTime}</span>
                  </>
                )}
              </div>
              <h3 className="guide-title" style={{ fontFamily: serif, fontSize: "clamp(1.25rem,1.8vw,1.5rem)", fontWeight: 400, color: "#2C1A0E", margin: "0 0 7px", lineHeight: 1.2, transition: "color 0.18s" }}>
                {guide.title}
              </h3>
              {guide.subtitle && (
                <p style={{ fontSize: 13, color: "rgba(44,26,14,0.5)", margin: "0 0 12px", lineHeight: 1.55, fontFamily: sans }}>
                  {guide.subtitle}
                </p>
              )}
              <span style={{ fontSize: 12.5, color: "#C47A2E", fontFamily: sans, fontWeight: 600 }}>Read →</span>
            </div>
          ))}
        </motion.div>

        {/* ── Community strip ── */}
        <motion.div
          id="home-community"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.42, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{ borderTop: "1px solid rgba(44,26,14,0.1)", paddingTop: 36, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 20 }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(180,83,9,0.5)", textTransform: "uppercase", letterSpacing: "0.24em", marginBottom: 8, fontFamily: sans }}>Community</div>
            <h3 style={{ fontFamily: serif, fontSize: "clamp(1.4rem,2.4vw,1.9rem)", fontWeight: 400, color: "#2C1A0E", margin: "0 0 6px", lineHeight: 1.15 }}>
              Steal their setup.
            </h3>
            <p style={{ fontSize: 13.5, color: "rgba(44,26,14,0.48)", margin: 0, lineHeight: 1.6, fontFamily: sans }}>
              Photos and ideas from people who just pulled one off.
            </p>
          </div>
          <button
            onClick={() => navigate("/community")}
            style={{ background: "none", border: "1px solid rgba(196,122,46,0.3)", color: "#C47A2E", fontSize: 12.5, cursor: "pointer", fontFamily: sans, padding: "11px 22px", minHeight: 44, borderRadius: 100, whiteSpace: "nowrap", flexShrink: 0, transition: "all 0.15s" }}
            onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.06)"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.6)"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "none"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.3)"; }}
          >
            Explore community →
          </button>
        </motion.div>

      </div>
    </section>
  );
}

const FAQ_GROUPS = [
  { category: "Getting Started", indices: [0, 6, 8] },
  { category: "Planning",        indices: [1] },
  { category: "Vendors",         indices: [2, 5] },
  { category: "Booking & Payments", indices: [3, 4, 7] },
];

function FaqSection() {
  const [open, setOpen] = React.useState(null);
  const navigate = useNavigate();
  const serif = "'Cormorant Garamond', Georgia, serif";
  const sans  = "'Outfit', sans-serif";
  const gold  = "#CCAB4A";
  const goldFaint = "rgba(204,171,74,0.40)";

  let runNum = 0;
  const numberedGroups = FAQ_GROUPS.map(({ category, indices }) => ({
    category,
    qs: indices.map(idx => ({ ...FAQS[idx], num: ++runNum, idx })),
  }));

  const CAT_ICONS = {
    "Getting Started": <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>,
    "Planning":        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
    "Vendors":         <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    "Booking & Payments": <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
  };

  return (
    <section style={{ background: "#0A0704", padding: "80px 24px 88px", fontFamily: sans }}>
      <style>{`
        .faq-browse-btn:hover { border-color: ${gold} !important; background: rgba(204,171,74,0.08) !important; }
        .faq-chat-btn:hover { background: rgba(204,171,74,0.10) !important; border-color: ${gold} !important; }
        .faq-row-btn:hover .faq-q-text { color: #FFF8EC !important; }
      `}</style>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>

        {/* ── Two-column header ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.52, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 72, gap: 32, flexWrap: "wrap" }}
        >
          {/* Left: title + CTA */}
          <div style={{ flex: "1 1 400px", maxWidth: 560 }}>
            {/* HELP CENTER label */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 22 }}>
              <div style={{ flex: 1, height: 1, background: goldFaint, maxWidth: 28 }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: gold, textTransform: "uppercase", letterSpacing: "0.22em", display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11 }}>✦</span> HELP CENTER <span style={{ fontSize: 11 }}>✦</span>
              </span>
              <div style={{ flex: 1, height: 1, background: goldFaint, maxWidth: 28 }} />
            </div>
            {/* Title */}
            <h2 style={{ fontFamily: serif, fontSize: "clamp(2.6rem,4.8vw,4.2rem)", fontWeight: 700, color: "#FFF8EC", letterSpacing: "-0.01em", margin: "0 0 18px", lineHeight: 1.05 }}>
              Frequently<br/>Asked Questions
            </h2>
            {/* Subtitle */}
            <p style={{ fontSize: 15, color: "rgba(255,248,236,0.42)", margin: "0 0 32px", lineHeight: 1.65, maxWidth: 400 }}>
              Everything you need to know before you start planning.
            </p>
            {/* Browse button */}
            <button
              className="faq-browse-btn"
              onClick={() => navigate("/faq")}
              style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 22px", borderRadius: 10, border: `1.5px solid ${goldFaint}`, background: "transparent", color: gold, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: sans, letterSpacing: "0.01em", transition: "all 0.18s" }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              Browse all guides →
            </button>
          </div>

          {/* Right: decorative SVG illustration */}
          <div style={{ flexShrink: 0, display: "flex", justifyContent: "flex-end", alignItems: "flex-end", alignSelf: "flex-end", opacity: 0.9, maxWidth: "100%" }}>
            <svg width="290" height="220" viewBox="0 0 290 220" fill="none" style={{ display: "block", maxWidth: "100%", height: "auto" }}>
              {/* Dotted grid background */}
              {Array.from({ length: 8 }).map((_, row) =>
                Array.from({ length: 10 }).map((_, col) => (
                  <circle key={`${row}-${col}`} cx={col * 28 + 14} cy={row * 26 + 10} r="1.2" fill="rgba(204,171,74,0.18)" />
                ))
              )}
              {/* Large book */}
              <rect x="110" y="28" width="88" height="118" rx="4" fill="#1A1208" stroke="rgba(204,171,74,0.35)" strokeWidth="1.2"/>
              <rect x="110" y="28" width="8" height="118" rx="2" fill="rgba(204,171,74,0.20)"/>
              {/* Gold spine line */}
              <line x1="118" y1="28" x2="118" y2="146" stroke={gold} strokeWidth="0.7" strokeOpacity="0.5"/>
              {/* Book title */}
              <text x="154" y="80" textAnchor="middle" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="14" fontWeight="700" fill={gold} opacity="0.85">Questions?</text>
              {/* Question mark circle */}
              <circle cx="154" cy="108" r="18" stroke="rgba(204,171,74,0.30)" strokeWidth="1.2" fill="rgba(204,171,74,0.06)"/>
              <text x="154" y="114" textAnchor="middle" fontFamily="Georgia, serif" fontSize="18" fill="rgba(204,171,74,0.55)" fontWeight="400">?</text>
              {/* Gold decorative lines on book */}
              <line x1="128" y1="56" x2="190" y2="56" stroke="rgba(204,171,74,0.20)" strokeWidth="0.8"/>
              <line x1="128" y1="140" x2="190" y2="140" stroke="rgba(204,171,74,0.20)" strokeWidth="0.8"/>
              {/* Small book beside it */}
              <rect x="202" y="68" width="52" height="78" rx="3" fill="#120E06" stroke="rgba(204,171,74,0.25)" strokeWidth="1"/>
              <rect x="202" y="68" width="5" height="78" rx="1.5" fill="rgba(204,171,74,0.15)"/>
              <line x1="210" y1="86" x2="248" y2="86" stroke="rgba(204,171,74,0.18)" strokeWidth="0.8"/>
              <line x1="210" y1="92" x2="248" y2="92" stroke="rgba(204,171,74,0.12)" strokeWidth="0.8"/>
              <line x1="210" y1="98" x2="240" y2="98" stroke="rgba(204,171,74,0.12)" strokeWidth="0.8"/>
              {/* Vase */}
              <path d="M58 146 C52 130 44 110 50 90 C54 76 74 72 78 90 C84 110 76 130 70 146 Z" fill="#1A1208" stroke="rgba(204,171,74,0.30)" strokeWidth="1.2"/>
              <ellipse cx="64" cy="148" rx="14" ry="4" fill="#120E06" stroke="rgba(204,171,74,0.25)" strokeWidth="1"/>
              {/* Dried branches */}
              <line x1="64" y1="88" x2="42" y2="48" stroke="rgba(204,171,74,0.40)" strokeWidth="1.2"/>
              <line x1="64" y1="88" x2="64" y2="38" stroke="rgba(204,171,74,0.40)" strokeWidth="1.2"/>
              <line x1="64" y1="88" x2="86" y2="52" stroke="rgba(204,171,74,0.40)" strokeWidth="1.2"/>
              <circle cx="42" cy="46" r="3" fill="rgba(204,171,74,0.50)"/>
              <circle cx="37" cy="42" r="2" fill="rgba(204,171,74,0.35)"/>
              <circle cx="46" cy="40" r="2" fill="rgba(204,171,74,0.35)"/>
              <circle cx="64" cy="36" r="3" fill="rgba(204,171,74,0.50)"/>
              <circle cx="59" cy="32" r="2" fill="rgba(204,171,74,0.35)"/>
              <circle cx="69" cy="32" r="2" fill="rgba(204,171,74,0.35)"/>
              <circle cx="86" cy="50" r="3" fill="rgba(204,171,74,0.50)"/>
              <circle cx="90" cy="46" r="2" fill="rgba(204,171,74,0.35)"/>
              <circle cx="82" cy="44" r="2" fill="rgba(204,171,74,0.35)"/>
              {/* Candle / lantern */}
              <rect x="238" y="110" width="34" height="40" rx="4" fill="#120E06" stroke="rgba(204,171,74,0.25)" strokeWidth="1"/>
              {/* Candle glow */}
              <ellipse cx="255" cy="108" rx="10" ry="8" fill="rgba(204,140,40,0.18)"/>
              <path d="M252 108 Q255 98 258 108" stroke="rgba(204,140,40,0.6)" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
              <circle cx="255" cy="108" r="2.5" fill="rgba(255,180,60,0.80)"/>
              {/* Lantern grid lines */}
              <line x1="238" y1="126" x2="272" y2="126" stroke="rgba(204,171,74,0.18)" strokeWidth="0.8"/>
              <line x1="255" y1="110" x2="255" y2="150" stroke="rgba(204,171,74,0.14)" strokeWidth="0.8"/>
              {/* Shadow/surface line */}
              <line x1="30" y1="150" x2="270" y2="150" stroke="rgba(204,171,74,0.10)" strokeWidth="1"/>
            </svg>
          </div>
        </motion.div>

        {/* ── FAQ groups ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          {numberedGroups.map(({ category, qs }, gi) => (
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.44, delay: gi * 0.06, ease: [0.25, 0.46, 0.45, 0.94] }}
            >
              {/* Section header: icon circle + label + line */}
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", border: `1.5px solid ${goldFaint}`, background: "rgba(204,171,74,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {CAT_ICONS[category]}
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, color: gold, textTransform: "uppercase", letterSpacing: "0.22em", whiteSpace: "nowrap" }}>{category}</span>
                <div style={{ flex: 1, height: 1, background: "rgba(204,171,74,0.18)" }} />
              </div>

              {/* FAQ cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {qs.map(({ q, a, num, idx }) => {
                  const key = `${category}-${idx}`;
                  const isOpen = open === key;
                  return (
                    <div
                      key={key}
                      style={{ background: "#161008", borderRadius: 14, border: `1px solid ${isOpen ? "rgba(204,171,74,0.18)" : "rgba(255,248,236,0.05)"}`, overflow: "hidden", transition: "border-color 0.18s" }}
                    >
                      <button
                        className="faq-row-btn"
                        onClick={() => setOpen(isOpen ? null : key)}
                        style={{ width: "100%", display: "flex", alignItems: "center", padding: "18px 22px", background: "none", border: "none", cursor: "pointer", gap: 16, textAlign: "left", WebkitAppearance: "none" }}
                      >
                        {/* Number badge */}
                        <span style={{ minWidth: 34, height: 26, borderRadius: 7, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,248,236,0.07)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, color: "rgba(255,248,236,0.28)", fontFamily: serif, flexShrink: 0, letterSpacing: "0.04em" }}>
                          {String(num).padStart(2, "0")}
                        </span>
                        {/* Question */}
                        <span className="faq-q-text" style={{ flex: 1, fontSize: 15, fontWeight: 400, color: isOpen ? "#FFF8EC" : "rgba(255,248,236,0.76)", lineHeight: 1.45, fontFamily: sans, transition: "color 0.16s" }}>
                          {q}
                        </span>
                        {/* Plus icon */}
                        <motion.span
                          animate={{ rotate: isOpen ? 45 : 0 }}
                          transition={{ type: "spring", stiffness: 380, damping: 26 }}
                          style={{ flexShrink: 0, color: isOpen ? gold : goldFaint, display: "flex" }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                          </svg>
                        </motion.span>
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            key="ans"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
                            style={{ overflow: "hidden" }}
                          >
                            <p style={{ fontSize: 14, color: "rgba(255,248,236,0.46)", lineHeight: 1.8, margin: 0, padding: "2px 22px 22px 24px", maxWidth: 700 }}>{a}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Still have questions card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.4, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{ marginTop: 52, background: "#161008", borderRadius: 18, border: "1px solid rgba(255,248,236,0.07)", padding: "26px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* Headset icon circle */}
            <div style={{ width: 52, height: 52, borderRadius: "50%", border: `1.5px solid ${goldFaint}`, background: "rgba(204,171,74,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 18v-6a9 9 0 0 1 18 0v6"/>
                <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#FFF8EC", marginBottom: 4, fontFamily: sans }}>Still have questions?</div>
              <div style={{ fontSize: 13, color: "rgba(255,248,236,0.38)", lineHeight: 1.5 }}>Our support team is here to help you plan the perfect event.</div>
            </div>
          </div>
          <button
            className="faq-chat-btn"
            onClick={() => navigate("/contact-us")}
            style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "13px 22px", borderRadius: 10, border: `1.5px solid ${goldFaint}`, background: "transparent", color: gold, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: sans, transition: "all 0.18s", whiteSpace: "nowrap" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            Chat with us →
          </button>
        </motion.div>

      </div>
    </section>
  );
}

const BASE_URL = import.meta.env.VITE_BASE_URL;

const GH_FALLBACKS = [
  { _id: "f1", name: "Birthday Surprise Box", category: "Gift Box",    pricePerUnit: 1299, images: ["https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=400&q=75"] },
  { _id: "f2", name: "Anniversary Hamper",    category: "Hamper",      pricePerUnit: 1899, images: ["https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=400&q=75"] },
  { _id: "f3", name: "Wedding Sweet Box",     category: "Sweet Box",   pricePerUnit: 899,  images: ["https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=400&q=75"] },
  { _id: "f4", name: "Celebration Cake",      category: "Cake",        pricePerUnit: 1499, images: ["https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&q=75"] },
  { _id: "f5", name: "Corporate Gift Set",    category: "Corporate",   pricePerUnit: 2499, images: ["https://images.unsplash.com/photo-1512909006721-3d6018887383?w=400&q=75"] },
  { _id: "f6", name: "Premium Gift Hamper",   category: "Hamper",      pricePerUnit: 3499, images: ["https://images.unsplash.com/photo-1607082349566-187342175e2f?w=400&q=75"] },
];

const GALLERY_FALLBACKS = {
  "Decoration":        "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=600&h=400&q=80",
  "Entertainment":     "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=600&h=400&q=80",
  "Catering":          "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=600&h=400&q=80",
  "Photography":       "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&h=400&q=80",
  "Full Event Setup":  "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=600&h=400&q=80",
  "Corporate Events":  "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=600&h=400&q=80",
};

// ── Website intro overlay (mobile/tablet-only first visit, homepage only) ───
const INTRO_TOTAL = 3;
const IB  = "#FFFCF5";
const IT  = "#2C1A0E";
const IM  = "rgba(107, 58, 31, 0.7)";
const IG  = "#C47A2E";
const IGL = "#CCAB4A";
const IB2 = "rgba(196,122,46,0.16)";
const ISERIF = "'Cormorant Garamond', Georgia, serif";

const INTRO_SLIDES_DATA = [
  { image: introCelebration, headline: "Your celebrations deserve better planning.", desc: "From birthdays to house parties, bring everything you need for a memorable celebration together in one place." },
  { image: introPlatform, headline: "Everything for your celebration. All in one place.", desc: "Discover event services, create invitations, manage guest lists, collect RSVPs and organise gifts without the hassle." },
  { image: introExperience, headline: "You plan the celebration. We'll help bring it to life.", desc: "Spend less time coordinating and more time enjoying the moments that matter." },
];

// Mobile/tablet-only, homepage-only first-visit intro — 3 screens using the
// brand's real illustrated assets. Swipe, arrow-key and dot navigation all
// drive the same slide index; `onDone(showedAround)` tells the caller whether
// to follow up with the welcome popup + tour (true, "Show me around") or stop
// here entirely (false, any Skip action).
function WebsiteIntro({ onDone }) {
  const [slide, setSlide] = React.useState(0);
  const [dir, setDir] = React.useState(1);
  const [isLandscapeTablet, setIsLandscapeTablet] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(min-width: 768px) and (orientation: landscape)");
    const onChange = () => setIsLandscapeTablet(mql.matches);
    onChange();
    mql.addEventListener ? mql.addEventListener("change", onChange) : mql.addListener(onChange);
    return () => { mql.removeEventListener ? mql.removeEventListener("change", onChange) : mql.removeListener(onChange); };
  }, []);

  // Hide the global mobile bottom nav while this full-screen overlay is up —
  // same window.__tendrDrawers registry MobileBottomNav/FirstTimeExperience
  // already use, so it doesn't paint on top of (or intercept clicks meant for)
  // this intro's own full-width buttons.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.__tendrDrawers) window.__tendrDrawers = new Set();
    window.__tendrDrawers.add("intro");
    window.dispatchEvent(new Event("tendr:drawer"));
    return () => {
      window.__tendrDrawers?.delete("intro");
      window.dispatchEvent(new Event("tendr:drawer"));
    };
  }, []);

  const skip = () => onDone(false);
  const showMeAround = () => onDone(true);
  const goNext = () => { if (slide < INTRO_TOTAL - 1) { setDir(1); setSlide(s => s + 1); } };
  const goPrev = () => { if (slide > 0) { setDir(-1); setSlide(s => s - 1); } };
  const goTo   = (i) => { setDir(i > slide ? 1 : -1); setSlide(i); };

  // Keyboard nav — external keyboard on iPad.
  React.useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slide]); // eslint-disable-line

  const sv = {
    enter: (d) => ({ x: d > 0 ? "100%" : "-60%", opacity: 0 }),
    center: { x: 0, opacity: 1, transition: { duration: 0.34, ease: [0.4, 0, 0.2, 1] } },
    exit:  (d) => ({ x: d > 0 ? "-20%" : "100%", opacity: 0, transition: { duration: 0.22, ease: [0.4, 0, 0.2, 1] } }),
  };

  const data = INTRO_SLIDES_DATA[slide];
  const isLast = slide === INTRO_TOTAL - 1;

  const header = (
    <div style={{ display:"flex", alignItems:"center",
      padding:"calc(14px + env(safe-area-inset-top,0px)) 20px 0", flexShrink:0 }}>
      <button onClick={() => goTo(0)} style={{ background:"none", border:"none", cursor:"pointer", padding:0, display:"flex", alignItems:"center" }} aria-label="Tendr home">
        <img src={tendrLogo} alt="Tendr" style={{ height:24, display:"block" }} />
      </button>
    </div>
  );

  // Note: the old "photo on top, text panel below" portrait layout (imageEl + body)
  // was replaced by a full-bleed per-slide overlay built inline below. `body` and
  // `header` remain in use for the landscape-tablet split-screen layout only.

  const body = (
    <motion.div
      drag="x" dragConstraints={{ left:0, right:0 }} dragElastic={0.12}
      onDragEnd={(e, info) => {
        if (info.offset.x < -60 && slide < INTRO_TOTAL - 1) goNext();
        else if (info.offset.x > 60 && slide > 0) goPrev();
      }}
      style={{ flex:1, minHeight:0, display:"flex", flexDirection:"column", touchAction:"pan-y" }}
    >
      <div style={{ flex:1, minHeight:0, overflowY:"auto", padding:"22px 24px 4px", display:"flex", flexDirection:"column", justifyContent: isLandscapeTablet ? "center" : "flex-start" }}>
        <AnimatePresence initial={false} custom={dir} mode="wait">
          <motion.div key={slide} custom={dir} variants={sv} initial="enter" animate="center" exit="exit">
            <h2 style={{ fontFamily:ISERIF, fontSize:"clamp(1.56rem,4.6vw,1.8rem)", fontWeight:600, color:IT, lineHeight:1.18, margin:"0 0 10px", letterSpacing:"-0.01em" }}>
              {data.headline}
            </h2>
            <p style={{ fontSize:14.5, fontWeight:400, color:IM, lineHeight:1.55, margin:0 }}>
              {data.desc}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Progress dots */}
      <div style={{ display:"flex", justifyContent:"center", gap:6, alignItems:"center", padding:"14px 0 4px" }}>
        {Array.from({ length: INTRO_TOTAL }).map((_,i) => (
          <motion.button key={i} aria-label={`Go to screen ${i+1}`} onClick={() => goTo(i)}
            animate={{ width: i === slide ? 22 : 7, background: i === slide ? IG : IB2 }}
            transition={{ duration:0.2 }}
            style={{ height:7, borderRadius:100, cursor:"pointer", border:"none", padding:0 }}
          />
        ))}
      </div>

      {/* Nav buttons — screen-dependent. Last screen drops Back entirely and
          is just the single full-width primary action, since at that point
          the intro is finished and there's nothing left to go "back" into
          (and no skip option — Show me around is the only way forward). */}
      <div style={{ padding:"12px 0 calc(env(safe-area-inset-bottom,12px) + 18px)", display:"flex", alignItems:"center", gap:10 }}>
        {!isLast && slide > 0 ? (
          <button onClick={goPrev} style={{ minWidth:44, minHeight:44, padding:"0 18px", borderRadius:11, background:"rgba(44,26,14,0.05)", border:"1px solid rgba(44,26,14,0.12)", cursor:"pointer", fontSize:13.5, fontWeight:700, color:IT, fontFamily:"'Outfit',sans-serif" }}>
            ← Back
          </button>
        ) : null}
        <button onClick={isLast ? showMeAround : goNext}
          style={{ flex:1, minHeight:48, padding:"0 22px", background:`linear-gradient(135deg,${IG},${IGL})`,
            border:"none", borderRadius:12, color:"#fff", fontWeight:700, fontSize:15,
            fontFamily:"'Outfit',sans-serif", cursor:"pointer", boxShadow:`0 4px 16px ${IG}55` }}>
          {isLast ? "Show me around →" : "Next →"}
        </button>
      </div>
    </motion.div>
  );

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.38 } }}
      className="tin-root"
      style={{ position:"fixed", inset:0, zIndex:9999, background:IB,
        display:"flex", flexDirection: isLandscapeTablet ? "row" : "column",
        overflow:"hidden", fontFamily:"'Outfit',sans-serif" }}
    >
      <style>{`
        @media (prefers-reduced-motion: reduce){
          .tin-root *{animation:none!important;transition:none!important;}
        }
      `}</style>
      {isLandscapeTablet ? (
        <>
          <div style={{ width:"50%", height:"100%", flexShrink:0, overflow:"hidden", background:IB }}>
            <img src={data.image} alt="" aria-hidden style={{ width:"100%", height:"100%", objectFit:"contain", objectPosition:"center", display:"block" }} />
          </div>
          <div style={{ width:"50%", display:"flex", flexDirection:"column", minHeight:0 }}>
            {header}
            {body}
          </div>
        </>
      ) : (
        // Mobile: one full-bleed photo per slide — headline, description, dots
        // and the nav buttons all sit directly over the photo (behind a dark
        // scrim for legibility) instead of a separate text panel below it.
        <motion.div
          drag="x" dragConstraints={{ left:0, right:0 }} dragElastic={0.12}
          onDragEnd={(e, info) => {
            if (info.offset.x < -60 && slide < INTRO_TOTAL - 1) goNext();
            else if (info.offset.x > 60 && slide > 0) goPrev();
          }}
          style={{ position:"absolute", inset:0, touchAction:"pan-y" }}
        >
          <AnimatePresence initial={false} custom={dir} mode="wait">
            <motion.div key={slide} custom={dir} variants={sv} initial="enter" animate="center" exit="exit" style={{ position:"absolute", inset:0 }}>
              <img src={data.image} alt="" aria-hidden style={{ position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover", objectPosition:"center" }} />
              <div aria-hidden style={{ position:"absolute", inset:0, background:"linear-gradient(180deg, rgba(20,10,3,0.08) 0%, rgba(20,10,3,0.05) 32%, rgba(20,10,3,0.55) 62%, rgba(20,10,3,0.9) 100%)" }} />
              <div style={{ position:"absolute", left:0, right:0, bottom:0, padding:"0 24px calc(env(safe-area-inset-bottom,14px) + 20px)" }}>
                <h2 style={{ fontFamily:ISERIF, fontSize:"clamp(1.56rem,4.6vw,1.8rem)", fontWeight:600, color:"#FFF8EC", lineHeight:1.18, margin:"0 0 10px", letterSpacing:"-0.01em", textShadow:"0 2px 14px rgba(0,0,0,0.5)" }}>
                  {data.headline}
                </h2>
                <p style={{ fontSize:14.5, fontWeight:400, color:"rgba(255,248,236,0.85)", lineHeight:1.55, margin:"0 0 18px", textShadow:"0 1px 8px rgba(0,0,0,0.4)" }}>
                  {data.desc}
                </p>
                <div style={{ display:"flex", justifyContent:"center", gap:6, alignItems:"center", padding:"0 0 16px" }}>
                  {Array.from({ length: INTRO_TOTAL }).map((_,i) => (
                    <motion.button key={i} aria-label={`Go to screen ${i+1}`} onClick={() => goTo(i)}
                      animate={{ width: i === slide ? 22 : 7, background: i === slide ? "#fff" : "rgba(255,255,255,0.35)" }}
                      transition={{ duration:0.2 }}
                      style={{ height:7, borderRadius:100, cursor:"pointer", border:"none", padding:0 }}
                    />
                  ))}
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  {!isLast && slide > 0 ? (
                    <button onClick={goPrev} style={{ minWidth:44, minHeight:44, padding:"0 18px", borderRadius:11, background:"rgba(255,255,255,0.14)", border:"1px solid rgba(255,255,255,0.3)", cursor:"pointer", fontSize:13.5, fontWeight:700, color:"#fff", fontFamily:"'Outfit',sans-serif" }}>
                      ← Back
                    </button>
                  ) : null}
                  <button onClick={isLast ? showMeAround : goNext}
                    style={{ flex:1, minHeight:48, padding:"0 22px", background:`linear-gradient(135deg,${IG},${IGL})`,
                      border:"none", borderRadius:12, color:"#fff", fontWeight:700, fontSize:15,
                      fontFamily:"'Outfit',sans-serif", cursor:"pointer", boxShadow:`0 4px 16px ${IG}55` }}>
                    {isLast ? "Show me around →" : "Next →"}
                  </button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Logo + Skip — persist across slides, overlaid on the photo */}
          <button onClick={() => goTo(0)} aria-label="Tendr home"
            style={{ position:"absolute", top:"calc(14px + env(safe-area-inset-top,0px))", left:16, zIndex:2, background:"none", border:"none", cursor:"pointer", padding:0, display:"flex", alignItems:"center", filter:"drop-shadow(0 2px 6px rgba(0,0,0,0.35))" }}>
            <img src={tendrLogo} alt="Tendr" style={{ height:24, display:"block" }} />
          </button>
          {!isLast && (
            <button onClick={skip}
              style={{ position:"absolute", top:"calc(16px + env(safe-area-inset-top,0px))", right:16, zIndex:2, background:"rgba(0,0,0,0.25)", border:"1px solid rgba(255,255,255,0.3)", borderRadius:100, padding:"6px 14px", cursor:"pointer", fontSize:12.5, fontWeight:600, color:"#fff", fontFamily:"'Outfit',sans-serif" }}>
              Skip
            </button>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

const Home = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { openBookVendors } = useBookVendors();
  const { openPriceEstimator } = usePriceEstimator();
  const bookingType = useSelector((s) => s.eventPlanning.bookingType);
  const formEventName = useSelector((s) => s.eventPlanning.formData.eventName);
  const showVendorScreen = useSelector((s) => s.eventPlanning.showVendorScreen);
  const { user } = useSelector((s) => s.auth);
  const formData = useSelector((s) => s.eventPlanning.formData);
  const hasEventDetails = !!(formData.eventType && formData.guests && formData.date && formData.location);

  const handlePlanEvent = () => {
    // If form already filled and service screen was shown, go back to service selection
    if (bookingType && formEventName) {
      navigate("/plan-event/form");
    } else {
      navigate("/booking");
    }
  };

  const [scrolled, setScrolled] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstall, setShowInstall] = useState(false);

  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); setShowInstall(true); };
    window.addEventListener('beforeinstallprompt', handler);
    // Hide if already installed
    window.addEventListener('appinstalled', () => setShowInstall(false));
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setShowInstall(false);
    setInstallPrompt(null);
  };

  const [heroSearch, setHeroSearch] = useState("");
  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPrev, setHeroPrev] = useState(null);
  const [heroFading, setHeroFading] = useState(false);
  const [galleryByCategory, setGalleryByCategory] = useState({});
  const [galleryLoaded, setGalleryLoaded] = useState(false);
  const [ghSamplePhotos, setGhSamplePhotos] = useState([]);
  const [glimpseCounter, setGlimpseCounter] = useState(0);
  const [featureIdx, setFeatureIdx]   = useState(0);
  const [featureVisible, setFeatureVisible] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideVisible, setSlideVisible] = useState(true);
  const faCarouselRef = useRef(null);
  const occRef = useRef(null);
  const [htwStep, setHtwStep] = useState(0);
  const [faModal, setFaModal] = useState(null);
  const [faCarouselActive, setFaCarouselActive] = useState(0);
  const faTouchStartX = useRef(null);
  const [vendorStripOpen, setVendorStripOpen] = useState(false);
  const [showPerformerModal, setShowPerformerModal] = useState(false);
  const openPerformerModal = () => setShowPerformerModal(true);
  const [ghProducts, setGhProducts] = useState([]);
  const ghCarouselRef = useRef(null);
  const [plannerOccasion, setPlannerOccasion] = useState(null);
  const [activePath, setActivePath] = useState(null);
  const [pathsRevealed, setPathsRevealed] = useState(false);
  const [occasionFlow, setOccasionFlow] = useState(null); // null | "grid" | occasionObject
  const [occasionSearch, setOccasionSearch] = useState("");
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [hoveredOcc, setHoveredOcc] = useState(null);
  const [occModal, setOccModal] = useState(null);
  // Whether the "you have a plan in progress" banner was dismissed for the
  // current opening of the Plan-an-Occasion modal — reset every time it
  // (re)opens, from whichever trigger (hero button, sidebar/bottom-nav link).
  const [draftBannerDismissed, setDraftBannerDismissed] = useState(false);
  // Mobile/tablet-only first-visit intro (3 screens) + the optional welcome-
  // popup/tour that can follow it. Separate from, and in addition to, the
  // existing global FirstTimeExperience mascot prompt (unchanged, still runs
  // on every route/device as before) — see HomeTourFlow.jsx for how the two
  // avoid double-prompting the same mobile/tablet visitor.
  const isMobileOrTablet = useIsMobileOrTablet();
  const [showIntro, setShowIntro] = useState(() => {
    try { return !localStorage.getItem("tendr_intro_seen"); } catch { return true; }
  });
  const [homeTourActive, setHomeTourActive] = useState(false);
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const occ = searchParams.get("occasion");
    if (occ) setPlannerOccasion(occ);
  }, []);
  // Lets "Plan an Occasion" in the sidebar/bottom-nav open the same picker
  // modal the homepage's own hero button does, from any page — those links
  // navigate to "/?openOccasionFlow=1" and this reacts whether that's a full
  // navigation or just a query-string change while already on the homepage.
  useEffect(() => {
    if (searchParams.get("openOccasionFlow") === "1") {
      setOccasionFlow("grid");
      setOccasionSearch("");
    }
  }, [searchParams]);
  useEffect(() => { if (occasionFlow === "grid") setDraftBannerDismissed(false); }, [occasionFlow]);
  const scrollFaCarousel = (dir) => {
    const el = faCarouselRef.current;
    if (!el) return;
    const card = el.querySelector(".fa-carousel-card");
    const cardW = card ? card.offsetWidth + 16 : 220;
    el.scrollBy({ left: dir * cardW, behavior: "smooth" });
  };

  const FEATURE_SLIDES = [
    { id: "smart-planner",  tag: "Smart Planner",        icon: "✨", iconBg: "linear-gradient(135deg,#C47A2E,#CCAB4A)", headline: "Your complete vendor package, built in seconds",          desc: "Tell us your event once. We match caterers, decorators, photographers and DJs within your budget. You confirm, we coordinate everything.", where: "Booking → Tendr Plans It For Me", href: "/booking",          accent: "#C47A2E" },
    { id: "browse-vendors", tag: "Browse Vendors",        icon: "🔍", iconBg: "linear-gradient(135deg,#7A4A1E,#C47A2E)",  headline: "Find the right vendor. Compare. Chat. Book.",              desc: "Browse top-rated vendors in Delhi NCR. Compare profiles side by side, chat directly, and lock in your price — all in one place.", where: "Vendors → Browse Vendors", href: "/listings",          accent: "#7A4A1E" },
    { id: "timeline",       tag: "Event Timeline",        icon: "⏱️", iconBg: "linear-gradient(135deg,#2C1A0E,#7A4A1E)",  headline: "Every milestone, perfectly timed",                        desc: "Build a day-by-day countdown. Download a timeline slip you can share with every vendor on your list.", where: "Our Products → Timeline", href: "/timeline-picker",  accent: "#2C1A0E" },
    // { id: "decor-finder", tag: "Decor Finder", icon: "🎨", href: "/decor-finder", accent: "#C47A2E" }, // disabled
    { id: "budget",         tag: "Budget Allocator",      icon: "💰", iconBg: "linear-gradient(135deg,#7A4A1E,#CCAB4A)",  headline: "Know exactly what you can afford — before you start",     desc: "Set your budget per service. We filter and sort vendors so every option you see is within reach.", where: "Our Products → Budget Allocator", href: "/budget-picker",    accent: "#7A4A1E" },
    { id: "gift-hampers",   tag: "Gift Hampers",           icon: "🎁", iconBg: "linear-gradient(135deg,#C47A2E,#CCAB4A)",  headline: "The perfect gift, delivered to the door",                 desc: "Curated hampers for birthdays, anniversaries and corporate celebrations.", where: "Gift Hampers", href: "/gifting",  accent: "#C47A2E" },
    { id: "fun-activities",  tag: "Fun Activities",        icon: "🎭", iconBg: "linear-gradient(135deg,#C47A2E,#E8A84A)",  headline: "Add magic, games & live entertainment to any event",     desc: "Magic shows, game coordinators, dhol players, live teddy, stone art and more — fixed prices, confirmed in 2 hours.", where: "Fun Activities", href: "/fun-activities", accent: "#C47A2E" },
    { id: "stationery",      tag: "Wedding Stationeries",  icon: "💒", iconBg: "linear-gradient(135deg,#7A3A1E,#C47A2E)",  headline: "Your wedding, beautifully told — no templates, ever",    desc: "Itineraries, invitations, money envelopes, hashtag packages, coffee table booklets and more — each piece crafted exclusively for you.", where: "Wedding Stationeries", href: "/stationery", accent: "#7A3A1E" },
    { id: "baat-karo",      tag: "Baat Karo",             icon: "💬", iconBg: "linear-gradient(135deg,#25D366,#128C7E)",  headline: "Just tell us — Tendr team will handle the rest",          desc: "Write your requirements in Hindi, English or Hinglish. Our team replies on WhatsApp with vendor options, pricing and availability — no forms, no hassle.", where: "Booking → Baat Karo", href: "/baat-karo", accent: "#128C7E" },
  ];

  const goToSlide = (idx) => {
    if (heroFading) return;
    setHeroPrev(heroIndex);
    setHeroFading(true);
    setTimeout(() => {
      setHeroIndex(idx);
      setHeroPrev(null);
      setHeroFading(false);
    }, 420);
  };

  // Build hero slideshow from gallery photos + gift hamper samples
  const heroPhotos = (() => {
    const allPhotos = Object.values(galleryByCategory).flat().filter(p => p.imageUrl);
    return allPhotos.map(p => ({ url: p.imageUrl, label: p.category }));
  })();

  const heroNext = () => goToSlide((heroIndex + 1) % heroPhotos.length);
  const heroPrevSlide = () =>
    goToSlide((heroIndex - 1 + heroPhotos.length) % heroPhotos.length);

  useEffect(() => {
    if (!galleryLoaded || heroPhotos.length === 0) return;
    const t = setInterval(heroNext, 4500);
    return () => clearInterval(t);
  }, [heroIndex, heroFading, galleryLoaded, heroPhotos.length]);

  useEffect(() => {
    const t = setInterval(() => {
      setFeatureVisible(false);
      setTimeout(() => {
        setFeatureIdx(i => (i + 1) % HERO_FEATURES.length);
        setFeatureVisible(true);
      }, 400);
    }, 5000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setSlideVisible(false);
      setTimeout(() => {
        setSlideIdx(i => (i + 1) % FEATURE_SLIDES.length);
        setSlideVisible(true);
      }, 400);
    }, 5000);
    return () => clearInterval(t);
  }, [FEATURE_SLIDES.length]);

  useEffect(() => {
    const handleScroll = () => {
      const isScrolled = window.scrollY > 100;
      setScrolled(isScrolled);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    let retryCount = 0;
    const STATIC_FALLBACK = {
      Decoration: [
        { imageUrl: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=900&q=80", label: "Decoration" },
        { imageUrl: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=900&q=80", label: "Decoration" },
      ],
      Photography: [
        { imageUrl: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=900&q=80", label: "Photography" },
      ],
      Catering: [
        { imageUrl: "https://images.unsplash.com/photo-1567521464027-f127ff144326?w=900&q=80", label: "Catering" },
      ],
    };

    const fetchGallery = () => {
      fetch(`${BASE_URL}/gallery`)
        .then(r => r.ok ? r.json() : { grouped: {} })
        .then(d => {
          if (d.grouped && Object.keys(d.grouped).length > 0) {
            setGalleryByCategory(d.grouped);
            setGalleryLoaded(true);
          } else if (retryCount < 2) {
            retryCount++;
            setTimeout(fetchGallery, 3000);
          } else {
            // Use static fallback after 2 retries
            setGalleryByCategory(STATIC_FALLBACK);
            setGalleryLoaded(true);
          }
        })
        .catch(() => {
          if (retryCount < 2) {
            retryCount++;
            setTimeout(fetchGallery, 3000);
          } else {
            setGalleryByCategory(STATIC_FALLBACK);
            setGalleryLoaded(true);
          }
        });
    };
    fetchGallery();
  }, []);

  useEffect(() => {
    const GH_HERO_FALLBACK = GH_FALLBACKS.map(p => ({
      url: p.images[0].replace("w=400&q=75", "w=900&q=80"),
      label: p.name,
    }));
    fetch(`${BASE_URL}/admin/gift-hamper-samples`)
      .then(r => r.ok ? r.json() : { samples: [] })
      .then(d => {
        if (d.samples?.length) {
          setGhSamplePhotos(d.samples.map(s => ({ url: s.url, label: s.name || "Gift Hamper" })));
        } else {
          setGhSamplePhotos(GH_HERO_FALLBACK);
        }
      })
      .catch(() => setGhSamplePhotos(GH_HERO_FALLBACK));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setGlimpseCounter(c => c + 1), 2500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    fetch(`${BASE_URL}/gift-hampers/products`)
      .then(r => r.ok ? r.json() : { products: [] })
      .then(d => { if (d.products?.length) setGhProducts(d.products); })
      .catch(() => {});
  }, []);


  // Logo should navigate to the home route (works from other pages as well)
  const handleLogoClick = (e) => {
    e.preventDefault();
    navigate("/");
  };

  const handleWhatsAppClick = (e) => {
    e.preventDefault();
    window.open("https://wa.me/9211668427", "_blank");
  };

  const handleSignInClick = (e) => {
    e.preventDefault();
    navigate("/login");
  };

  // removed sign up - not needed per requirements

  const handleBookingSelect = (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val === "corporate") {
      navigate("/corporate/login"); // your corporate booking route
    } else if (val === "celebration") {
      navigate("/booking"); // general booking / choose booking
    }
    // reset select to default (optional)
    e.target.selectedIndex = 0;
  };

  const handleVendorSelect = (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val === "register") {
      navigate("/vendor/register");
    } else if (val === "portfolio") {
      navigate("/listings"); // vendor listings / portfolio area
    }
    e.target.selectedIndex = 0;
  };

  const handledropdownChange = (event) => {
    const selectedValue = event.target.value;
    if (!selectedValue) return;
    if (selectedValue === "timeline") {
      navigate("/timeline-picker");
    } else if (selectedValue === "Budget Allocator") {
      navigate("/budget-allocator");
    } else if (selectedValue === "invitation") {
      navigate("/stationery");
    } else if (selectedValue === "our-products") {
      // Gift Hampers disabled
    }
    event.target.selectedIndex = 0;
  };

  const handleGiftHampersClick = (e) => {
    e.preventDefault();
    navigate("/gifting");
  };

  const handlePartnerClick = (e) => {
    e.preventDefault();
    navigate("/vendor/register");
  };

  const handleCorporateClick = (e) => {
    e.preventDefault();
    navigate("/corporate-signup");
  };

  const services = [
    {
      id: 1,
      title: "Photography",
      image:
        "https://artincontext.org/wp-content/uploads/2022/07/What-Is-the-Definition-of-Fine-Art-Photography.avif",
    },
    {
      id: 2,
      title: "Entertainment",
      image:
        "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&h=300&fit=crop",
    },
    {
      id: 3,
      title: "Decor",
      image:
        "https://images.unsplash.com/photo-1469371670807-013ccf25f16a?w=400&h=300&fit=crop",
    },
    {
      id: 4,
      title: "Catering",
      image:
        "https://images.unsplash.com/photo-1551218808-94e220e084d2?w=400&h=300&fit=crop",
    },
  ];

  const events = [
    {
      id: 1,
      title: "Sangeet Night",
      image:
        "https://images.unsplash.com/photo-1619529398688-b99e1cc3c4e5?auto=format&fit=crop&w=600&h=400&q=80",
    },
    {
      id: 2,
      title: "Holi Celebration",
      image:
        "https://images.unsplash.com/photo-1576473550018-d9fa22c3fb47?auto=format&fit=crop&w=600&h=400&q=80",
    },
    {
      id: 3,
      title: "Diwali Gala",
      image:
        "https://images.unsplash.com/photo-1604014237800-1c9102c219da?auto=format&fit=crop&w=600&h=400&q=80",
    },
    {
      id: 4,
      title: "Wedding Reception",
      image:
        "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=600&h=400&q=80",
    },
    {
      id: 5,
      title: "Birthday Bash",
      image:
        "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=600&h=400&q=80",
    },
    {
      id: 6,
      title: "Gala Dinner",
      image:
        "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=600&h=400&q=80",
    },
  ];

  const features = [
    {
      id: 1,
      icon: "🏢",
      title: "Corporate Events",
      description: "Meetings, conferences, and seminars",
    },
    {
      id: 2,
      icon: "🎯",
      title: "Team Building",
      description: "Engaging activities and workshops",
    },
    {
      id: 3,
      icon: "🏆",
      title: "Award Ceremonies",
      description: "Recognition events and galas",
    },
  ];

  const isSignedIn = !!user;

  return (
    <div className="App">
      {/* Website intro — mobile/tablet + homepage only, shown once per device */}
      <AnimatePresence>
        {showIntro && isMobileOrTablet && (
          <WebsiteIntro
            key="intro"
            onDone={(showedAround) => {
              try { localStorage.setItem("tendr_intro_seen", "1"); } catch {}
              if (!showedAround) {
                // Skipped — no welcome popup, also suppress the old global
                // mascot prompt so this device isn't asked twice.
                try { localStorage.setItem("tendr-ftv-done", "1"); } catch {}
              }
              setShowIntro(false);
              setTimeout(() => {
                try { window.scrollTo({ top: 0, behavior: "instant" }); } catch {
                  document.documentElement.scrollTop = 0;
                  document.body.scrollTop = 0;
                }
                if (showedAround) setHomeTourActive(true);
              }, showedAround ? 500 : 0);
            }}
          />
        )}
      </AnimatePresence>

      {/* Welcome popup + 4-pointer tour — only right after "Show me around" */}
      <HomeTourFlow active={homeTourActive && isMobileOrTablet} onClose={() => setHomeTourActive(false)} />

      <SEO title="Tendr — Celebration & Event Planning Platform in Delhi NCR" description="Plan birthdays, anniversaries, balloon decorations, surprise parties, baby showers, house parties and corporate events across Delhi, Noida, Gurgaon, Ghaziabad and Greater Noida. Compare 100+ verified vendors and book instantly." path="/" />
      {/* Speed dial (floating) */}
      <div
        className={`sticky bottom-2 right-1 z-50 transform transition-all duration-500 ${
          scrolled
            ? "opacity-100 scale-100"
            : "opacity-0 scale-75 pointer-events-none"
        }`}
      >
        <BasicSpeedDial />
      </div>
      <SelectedVendorsFloat />

      {/* Header / Navbar — transparent over the hero photo on mobile until scrolled */}
      <Navbar handleLogoClick={handleLogoClick} tendrLogo={tendrLogo} handleGiftHampersClick={handleGiftHampersClick} handleSignInClick={handleSignInClick} heroOverlay />

      {/* Hero Section */}
      <section
        id="home-hero"
        className="hero-section-wrap"
        style={{
          height: "92vh",
          minHeight: "auto",
          paddingTop: 84,
          background: "#1C0E04",
          display: "flex",
          alignItems: "stretch",
          fontFamily: "'Outfit', sans-serif",
          overflow: "hidden",
        }}
      >
        {/* Mobile-only background photo */}
        <img
          className="hero-mobile-photo-bg"
          src="/hero-mobile-bg.png"
          alt=""
          aria-hidden
          style={{ display: "none", position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top", zIndex: 0, filter: "brightness(1.12)" }}
        />
        {/* Dark overlay so cream text stays readable over the bright photo — a
            warm brown tint (matching the brand ink, not flat black) plus a
            slightly stronger band through the middle where the headline sits,
            for a more cinematic, premium read without flattening the photo. */}
        <div
          className="hero-mobile-photo-overlay"
          aria-hidden
          style={{ display: "none", position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(20,10,3,0.14) 0%, rgba(20,10,3,0.24) 45%, rgba(20,10,3,0.46) 100%)", zIndex: 1 }}
        />
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "stretch",
            flex: 1,
            position: "relative",
            zIndex: 2,
          }}
          className="hero-split"
        >
          {/* ── Left: fixed hero headline + CTA ── */}
          <div style={{ flex: "0 0 48%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 56px 0 64px", position: "relative", overflow: "hidden" }}>
            {/* Primary ambient orb — top right (Apple Glow Hero pattern). Hidden on
                the mobile hero (hero-decor-fx): spec asks for a plainer, photo-led
                look there with no extra decorative gradients. */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", top: "-22%", right: "-16%", width: 520, height: 520, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.28) 0%, rgba(196,122,46,0.1) 40%, transparent 70%)", pointerEvents: "none" }} />
            {/* Secondary ambient orb — bottom left */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", bottom: "-18%", left: "-14%", width: 420, height: 420, borderRadius: "50%", background: "radial-gradient(circle, rgba(204,171,74,0.16) 0%, transparent 65%)", pointerEvents: "none" }} />
            {/* Centre warmth — mid-depth glow */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", top: "38%", left: "42%", transform: "translate(-50%,-50%)", width: 480, height: 360, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(196,122,46,0.07) 0%, transparent 72%)", pointerEvents: "none" }} />
            {/* Fine grid texture — replaces dot grid for more editorial feel */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(204,171,74,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(204,171,74,0.04) 1px, transparent 1px)", backgroundSize: "44px 44px", pointerEvents: "none" }} />
            {/* Large decorative "T" lettermark — watermark behind content */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", top: "-8%", left: "-12%", fontFamily: "'Cormorant Garamond',Georgia,serif", fontSize: "min(50vw, 480px)", fontWeight: 700, fontStyle: "italic", color: "rgba(196,122,46,0.042)", lineHeight: 1, pointerEvents: "none", userSelect: "none", WebkitUserSelect: "none", letterSpacing: "-0.03em", zIndex: 0 }}>T</div>
            {/* Top horizontal hairline accent */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", top: 0, left: "18%", right: "18%", height: 1, background: "linear-gradient(90deg, transparent, rgba(196,122,46,0.32), transparent)", pointerEvents: "none" }} />
            {/* Right-edge gold hairline separator */}
            <div aria-hidden className="hero-decor-fx" style={{ position: "absolute", top: "6%", bottom: "6%", right: 0, width: 1, background: "linear-gradient(180deg, transparent, rgba(196,122,46,0.4) 28%, rgba(204,171,74,0.48) 72%, transparent)", pointerEvents: "none" }} />


            {/* Headline block — stagger entrance (ui-ux-pro-max: stagger-sequence, spring-physics) */}
            <div className="home-hero-text-block" style={{ marginBottom: 28 }}>

              <motion.h1
                className="home-hero-h1"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.08 }}
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(2.3rem, 3.8vw, 3.6rem)", fontWeight: 800, lineHeight: 1.04, color: "#F8F3E8", marginBottom: 16, letterSpacing: "-0.03em", position: "relative", zIndex: 1, textShadow: "0 4px 24px rgba(0,0,0,0.65)" }}
              >
                Everything your<br />event needs.&nbsp;
                <span style={{ position: "relative", display: "inline-block" }}>
                  {/* Glow halo behind gradient text — Apple Glow Hero pattern. Hidden
                      on the mobile hero (hero-decor-fx) for a plainer, on-spec look. */}
                  <span aria-hidden className="hero-decor-fx" style={{ position: "absolute", inset: "-8px -12px", borderRadius: 12, background: "radial-gradient(ellipse, rgba(196,122,46,0.38) 0%, transparent 72%)", filter: "blur(12px)", pointerEvents: "none" }} />
                  <em className="home-hero-oneplace" style={{ fontStyle: "italic", fontWeight: 700, background: "linear-gradient(135deg,#C47A2E 0%,#D4A848 50%,#CCAB4A 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text", position: "relative" }}>
                    One place.
                  </em>
                </span>
              </motion.h1>

              <motion.p
                className="home-hero-para"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.16 }}
                style={{ fontSize: 14, fontWeight: 400, color: "rgba(255,247,235,0.9)", lineHeight: 1.75, maxWidth: 348, margin: 0, letterSpacing: "0.005em", position: "relative", zIndex: 1, textShadow: "0 1px 8px rgba(0,0,0,0.5)" }}
              >
                Birthdays, anniversaries, house parties and more — find verified vendors, plan every detail, and book everything across Delhi NCR.
              </motion.p>
            </div>

            {/* CTA row — primary action dominant, seasonal events subordinate (ui-ux-pro-max: primary-action) */}
            <motion.div
              className="home-hero-cta-wrap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.24 }}
              style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", position: "relative", zIndex: 1 }}
              data-tour="hero-ctas"
            >
              {/* Primary CTA */}
              <button
                onClick={openBookVendors}
                className="home-hero-cta home-hero-cta-primary"
                style={{ background: "linear-gradient(135deg, #C47A2E 0%, #D4A848 100%)", color: "#fff", fontSize: 14.5, fontWeight: 600, letterSpacing: "0.02em", padding: "11px 28px", borderRadius: 11, border: "none", cursor: "pointer", boxShadow: "0 4px 22px rgba(196,122,46,0.5)", transition: "transform 0.22s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.22s", fontFamily: "'Outfit', sans-serif", whiteSpace: "nowrap" }}
                onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 12px 36px rgba(196,122,46,0.65)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 4px 22px rgba(196,122,46,0.5)"; }}
              >
                Book Vendors →
              </button>

              {/* Plan an Occasion — secondary CTA */}
              <button
                onClick={() => { setOccasionFlow("grid"); setOccasionSearch(""); }}
                className="home-hero-cta home-hero-cta-secondary"
                style={{ background: "rgba(196,122,46,0.12)", color: "#FFF8EC", fontSize: 14.5, fontWeight: 600, letterSpacing: "0.02em", padding: "10px 22px", borderRadius: 11, border: "1.5px solid rgba(204,171,74,0.55)", cursor: "pointer", transition: "all 0.2s", fontFamily: "'Outfit', sans-serif", whiteSpace: "nowrap", boxShadow: "0 2px 12px rgba(0,0,0,0.18)" }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(196,122,46,0.85)"; e.currentTarget.style.background = "rgba(196,122,46,0.2)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(204,171,74,0.55)"; e.currentTarget.style.background = "rgba(196,122,46,0.12)"; }}
              >
                Plan an Occasion ✦
              </button>

            </motion.div>

            {/* Social proof trust bar — below CTAs */}
            <motion.div
              className="home-hero-trust"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.34 }}
              style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 22, position: "relative", zIndex: 1, flexWrap: "wrap" }}
            >
              <span style={{ fontSize: 11, color: "rgba(255,247,235,0.85)", fontFamily: "'Outfit',sans-serif", letterSpacing: "0.04em", textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}>100+ verified vendors</span>
              <div style={{ width: 1, height: 14, background: "rgba(204,171,74,0.45)", flexShrink: 0 }} />
              <span style={{ fontSize: 11, color: "rgba(255,247,235,0.85)", fontFamily: "'Outfit',sans-serif", letterSpacing: "0.04em", textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}>Delhi · Noida · NCR</span>
            </motion.div>

          </div>

          {/* ── Right: photo carousel ── */}
          <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "0 0 0 32px",
                overflow: "hidden",
                boxShadow: "-8px 0 40px rgba(139,69,19,0.15)",
                background: "#2C1A0E",
              }}
            >
              {/* Skeleton while gallery fetches */}
              {!galleryLoaded && (
                <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
                  <div className="ske-dark" style={{ position: "absolute", inset: 0, borderRadius: 0 }} />
                  {/* Simulated photo regions */}
                  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: 0, padding: "12% 10%" }}>
                    <div className="ske-dark" style={{ flex: 1, borderRadius: 10, marginBottom: 8, opacity: 0.7 }} />
                    <div style={{ display: "flex", gap: 8, height: "28%" }}>
                      <div className="ske-dark" style={{ flex: 1, borderRadius: 8, opacity: 0.6 }} />
                      <div className="ske-dark" style={{ flex: 1, borderRadius: 8, opacity: 0.5 }} />
                    </div>
                  </div>
                  {/* Category label skeleton at bottom */}
                  <div style={{ position: "absolute", bottom: 14, left: 16 }}>
                    <div className="ske-dark" style={{ height: 14, width: 80, opacity: 0.8 }} />
                  </div>
                </div>
              )}
              {/* Current photo — only shown when gallery loaded */}
              {galleryLoaded && heroPhotos.length > 0 && (
              <img
                key={heroIndex}
                src={heroPhotos[Math.min(heroIndex, heroPhotos.length - 1)].url}
                alt={heroPhotos[Math.min(heroIndex, heroPhotos.length - 1)].label}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center 20%",
                  animation: "heroFadeIn 0.42s ease",
                }}
              />
              )}

              {/* Left-edge blend — covers the dark strip at the column boundary */}
              <div
                style={{
                  position: "absolute",
                  top: 0, left: 0, bottom: 0,
                  width: 72,
                  background: "linear-gradient(to right, #1C0E04 0%, transparent 100%)",
                  pointerEvents: "none",
                  zIndex: 1,
                }}
              />

              {/* Gradient overlay at bottom */}
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: "45%",
                  background: "linear-gradient(to top, rgba(30,15,5,0.72) 0%, transparent 100%)",
                  pointerEvents: "none",
                }}
              />

              {/* Mobile glass search bar — absolute overlay on photos, hidden on desktop via CSS */}
              <form
                onSubmit={handleHeroSearch}
                className="mobile-hero-search"
                style={{ display: "none" }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2.5" strokeLinecap="round" flexShrink="0" style={{ flexShrink: 0 }}>
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input
                  type="text"
                  value={heroSearch}
                  onChange={e => setHeroSearch(e.target.value)}
                  placeholder="Search vendors, decorators, DJ..."
                  className="mobile-hero-search-input"
                />
                {heroSearch && (
                  <button
                    type="button"
                    onClick={() => setHeroSearch("")}
                    style={{ background: "none", border: "none", color: "rgba(255,255,255,0.7)", cursor: "pointer", padding: 0, lineHeight: 1, flexShrink: 0, display: "flex" }}
                  ><X size={16} /></button>
                )}
              </form>

              {/* Event label */}
              <div
                style={{
                  position: "absolute",
                  bottom: 20,
                  left: 20,
                  color: "#fff",
                  fontSize: 16,
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                  textShadow: "0 1px 4px rgba(0,0,0,0.4)",
                }}
              >
                {galleryLoaded && heroPhotos.length > 0 ? heroPhotos[Math.min(heroIndex, heroPhotos.length - 1)].label : ""}
              </div>

              {/* Prev arrow */}
              <button
                onClick={heroPrevSlide}
                style={{
                  position: "absolute",
                  left: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "rgba(255,255,255,0.22)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(255,255,255,0.3)",
                  color: "#fff",
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  fontSize: 18,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "background 0.2s",
                  zIndex: 2,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.38)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.22)")}
              >
                ‹
              </button>

              {/* Next arrow */}
              <button
                onClick={heroNext}
                style={{
                  position: "absolute",
                  right: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "rgba(255,255,255,0.22)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(255,255,255,0.3)",
                  color: "#fff",
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  fontSize: 18,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "background 0.2s",
                  zIndex: 2,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.38)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.22)")}
              >
                ›
              </button>

              {/* Dot indicators removed */}
            </div>
          </div>
        </div>
      </section>

      {/* ── Browse by Category ── */}
      <section style={{ background: "#FFFCF5", padding: "20px 24px", fontFamily: "'Outfit', sans-serif", borderBottom: "1px solid rgba(28,14,4,0.07)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto" }}>
          <div className="cat-strip" style={{ display: "flex", gap: 8, overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none" }}>
            {/* Artists tile — first in strip */}
            <button
              className="cat-tile"
              onClick={openPerformerModal}
              style={{
                flexShrink: 0, position: "relative", overflow: "hidden", borderRadius: 12,
                border: "none", cursor: "pointer", minWidth: 80, flex: "1 1 0", padding: 0,
                fontFamily: "'Outfit', sans-serif", transition: "transform 0.18s, box-shadow 0.18s",
                boxShadow: "0 2px 8px rgba(28,14,4,0.1)",
              }}
              onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.04)"; e.currentTarget.style.boxShadow = "0 6px 20px rgba(28,14,4,0.18)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 2px 8px rgba(28,14,4,0.1)"; }}
            >
              <picture style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
                <source media="(min-width: 900px)" srcSet="/occasions/desktop/Artists.png" />
                <img src="/occasions/mobile/Artists.png" alt="Artists & Performers" loading="lazy"
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </picture>
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "linear-gradient(transparent, rgba(28,14,4,0.72))", padding: "18px 6px 7px", display: "flex", justifyContent: "center" }}>
                <span style={{ fontSize: 10, fontWeight: 800, color: "#fff", letterSpacing: "0.02em", textAlign: "center", lineHeight: 1.2 }}>Artists</span>
              </div>
            </button>
            {[
              { label: "Caterer",        type: "Caterer",      href: null,          photoMob: "/occasions/mobile/Caterer.png",              photoDesk: "/occasions/desktop/Caterer.png" },
              { label: "Decorator",      type: "Decorator",    href: null,          photoMob: "/occasions/mobile/Decorator.png",            photoDesk: "/occasions/desktop/Decorator.png" },
              { label: "Photographer",   type: "Photographer", href: null,          photoMob: "/occasions/mobile/Photographer.png",         photoDesk: "/occasions/desktop/Photographer.png" },
              { label: "DJ Setup",       type: "DJ Setup",     href: null,          photoMob: "/occasions/mobile/DJ.png",                   photoDesk: "/occasions/desktop/DJ.png" },
              { label: "Gift Hampers",   type: null,           href: "/gifting", photoMob: "/occasions/mobile/Gift%20hampers.png", photoDesk: "/occasions/desktop/Gift_hampers.png" },
              { label: "Stationery",     type: null,           href: "/stationery", photoMob: "/occasions/mobile/Event_stationaries.png",   photoDesk: "/occasions/desktop/Event_stationaries.png" },
              { label: "Fun Activities", type: null,           href: "/fun-activities", photoMob: "/occasions/mobile/Fun_activities.png",   photoDesk: "/occasions/desktop/Fun_activities.png" },
            ].map(({ label, type, href, photoMob, photoDesk }) => (
              <button
                key={label}
                className="cat-tile"
                onClick={() => href ? navigate(href) : navigate(`/listings?serviceType=${encodeURIComponent(type)}`)}
                style={{
                  flexShrink: 0, position: "relative", overflow: "hidden", borderRadius: 12,
                  border: "none", cursor: "pointer", minWidth: 80, flex: "1 1 0", padding: 0,
                  fontFamily: "'Outfit', sans-serif", transition: "transform 0.18s, box-shadow 0.18s",
                  boxShadow: "0 2px 8px rgba(28,14,4,0.1)",
                }}
                onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.04)"; e.currentTarget.style.boxShadow = "0 6px 20px rgba(28,14,4,0.18)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 2px 8px rgba(28,14,4,0.1)"; }}
              >
                <picture style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
                  <source media="(min-width: 900px)" srcSet={photoDesk} />
                  <img src={photoMob} alt={label} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                </picture>
              </button>
            ))}
          </div>
          <style>{`
            .cat-strip::-webkit-scrollbar{display:none}
            .cat-tile { height: 80px; }
            @media (min-width: 900px) {
              .cat-tile { height: 108px; min-width: 112px !important; border-radius: 14px !important; }
            }
          `}</style>

          <ArtistsPreviewPopup open={showPerformerModal} onClose={() => setShowPerformerModal(false)} />
        </div>
      </section>

      {/* ── Mobile photo strip — Editorial Image Hero pattern (felipemenezes098/hero-05) ── */}
      {/* Shows below hero on mobile, hidden on desktop */}
      <div className="home-mob-img-strip" style={{ display: "none", background: "#1C0E04", paddingBottom: 0, overflowX: "auto", WebkitOverflowScrolling: "touch", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>
        <style>{`.home-mob-img-strip::-webkit-scrollbar{display:none}`}</style>
        <div style={{ display: "flex", gap: 10, padding: "0 20px 20px" }}>
          {CELEBRATION_PHOTOS.map((p, i) => (
            <div key={i} style={{ flexShrink: 0, width: "72vw", maxWidth: 280, borderRadius: 16, overflow: "hidden", position: "relative", scrollSnapAlign: "start", aspectRatio: "3/4" }}>
              <img src={p.url} alt={p.label} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} loading="lazy" />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(28,14,4,0.72) 0%, transparent 55%)", pointerEvents: "none" }} />
              <span style={{ position: "absolute", bottom: 14, left: 14, fontSize: 11, fontWeight: 700, color: "#FFF8EC", fontFamily: "'Outfit',sans-serif", letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.88 }}>{p.label}</span>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes heroFadeIn {
          from { opacity: 0; transform: scale(1.04); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes tendrPing {
          0%   { transform: scale(0.85); opacity: 0.9; }
          70%  { transform: scale(1.9);  opacity: 0; }
          100% { transform: scale(0.85); opacity: 0; }
        }
        .hero-desktop-search { display: flex !important; }
        @keyframes heroPhotoDrift {
          0%   { transform: scale(1.06) translate(0, 0); }
          50%  { transform: scale(1.14) translate(-1.5%, -1%); }
          100% { transform: scale(1.06) translate(0, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-mobile-photo-bg { animation: none !important; }
        }
        @media (max-width: 900px) {
          .hero-mobile-photo-bg { display: block !important; animation: heroPhotoDrift 22s ease-in-out infinite; }
          .hero-mobile-photo-overlay { display: block !important; }
          /* Shorter than a full screen so the category strip comes into view
             sooner without scrolling, and so the space-between gap below the
             trust bar (see div:first-child below) shrinks along with it
             instead of stretching to fill a full 100dvh. */
          .hero-section-wrap { height: 84dvh !important; min-height: 560px !important; position: relative !important; overflow: hidden !important; }
          .hero-split { min-height: 0 !important; flex: 1 !important; }
          .hero-split { flex-direction: column !important; }
          .hero-split > div:first-child {
            flex: 1 !important;
            padding: 60px 24px 52px !important;
            display: flex !important;
            flex-direction: column !important;
            /* space-between (not center) so the headline still starts at a fixed
               offset below the navbar/promo-pills overlay — centering let tall
               content overflow upward past the column's own top edge and under
               the pills when there wasn't enough vertical room to center it.
               space-between keeps that same fixed top offset but spreads the
               headline/CTA/trust-bar blocks across the rest of the column's
               height instead of leaving it empty below the trust bar. */
            justify-content: space-between !important;
          }
          .home-hero-h1 { font-size: clamp(2.25rem, 8vw, 3rem) !important; line-height: 1.1 !important; margin-bottom: 18px !important; }
          .home-hero-para { font-size: 14.5px !important; max-width: 420px !important; }
          .hero-split > div:last-child { display: none !important; }
          .hero-mobile-cats {
            display: flex !important;
            flex-direction: column !important;
            order: 5 !important;
            margin-top: 24px !important;
            margin-bottom: 0 !important;
          }
          .hero-mobile-cats::-webkit-scrollbar { display: none; }
          .hero-desktop-search { display: none !important; }
          .home-hero-cta-wrap { flex-wrap: nowrap !important; gap: 8px !important; }
          /* The column now uses space-between (see .hero-split > div:first-child
             above) to spread its own gaps across the available height, so this
             only needs a modest base margin rather than the full gap itself. */
          .home-hero-text-block { margin-bottom: 20px !important; }
          /* Smaller CTAs, styled to echo the search bar's glass treatment so
             they read as part of the same family rather than a separate pair
             of buttons. */
          .home-hero-cta { flex: 1 !important; padding: 9px 6px !important; font-size: 12px !important; border-radius: 10px !important; text-align: center !important; justify-content: center !important; white-space: normal !important; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
          .home-hero-cta:active { transform: scale(0.95) !important; }
          /* Plainer, photo-led mobile hero per spec: drop the ambient glow/grid/
             watermark decoration and the multi-stop gradient-clip headline text. */
          .hero-decor-fx { display: none !important; }
          .home-hero-oneplace { background: none !important; -webkit-text-fill-color: #E0BC65 !important; color: #E0BC65 !important; }
          .home-hero-cta-primary { background: linear-gradient(135deg, #C28B35 0%, #E0BC65 100%) !important; color: #2C1A0E !important; border: 1px solid rgba(248,243,232,0.35) !important; }
          .home-hero-cta-secondary { background: rgba(28,14,4,0.5) !important; border: 1px solid rgba(248,243,232,0.35) !important; color: #F8F3E8 !important; }
          .occ-strip-label { font-size: 13px !important; }
        }
        /* Narrow phones (360-380px) — both CTAs must still sit side by side,
           so tighten padding/font further here rather than ever stacking them. */
        @media (max-width: 380px) {
          .home-hero-cta-wrap { gap: 6px !important; }
          .home-hero-cta { padding: 10px 4px !important; font-size: 12px !important; }
        }
        .occ-strip-label { font-size: 16px; }
      `}</style>

      {/* ── Plan by Occasion ── */}
      <section id="plan-by-occasion" data-tour="occasion-strip" style={{ background: "#F1E7D9", padding: "72px 28px 80px", fontFamily: "'Outfit', sans-serif", position: "relative", overflow: "hidden" }}>
        {/* Soft decorative shapes + sparse gold sparkles — kept low-opacity so the cards stay the focus */}
        <div aria-hidden style={{ position: "absolute", top: "-12%", right: "-8%", width: 420, height: 420, borderRadius: "50%", background: "radial-gradient(circle, rgba(185,120,80,0.12) 0%, transparent 70%)", pointerEvents: "none" }} />
        <div aria-hidden style={{ position: "absolute", bottom: "-18%", left: "-10%", width: 480, height: 480, borderRadius: "50%", background: "radial-gradient(circle, rgba(185,120,80,0.09) 0%, transparent 70%)", pointerEvents: "none" }} />
        {[[6, 14], [92, 10], [12, 88], [88, 92], [48, 6]].map(([lx, ty], i) => (
          <svg key={i} aria-hidden width="14" height="14" viewBox="0 0 24 24" style={{ position: "absolute", left: `${lx}%`, top: `${ty}%`, opacity: 0.3, pointerEvents: "none" }}>
            <path d="M12 2l2.3 7.2L22 12l-7.7 2.8L12 22l-2.3-7.2L2 12l7.7-2.8z" fill="#B97850" />
          </svg>
        ))}

        <div style={{ maxWidth: 1120, margin: "0 auto", position: "relative" }}>

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ marginBottom: 40 }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, color: "#B97850", letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: 10 }}>Tendr · Celebrate Your Way</div>
            <h2 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1.9rem,3.4vw,2.7rem)", fontWeight: 500, color: "#302017", margin: 0, lineHeight: 1.12 }}>
              Every occasion has a story.
            </h2>
            <p style={{ fontFamily: "'Outfit', sans-serif", fontSize: 14.5, color: "rgba(48,32,23,0.62)", margin: "8px 0 0", lineHeight: 1.5 }}>
              Find the right way to celebrate your special moments.
            </p>
          </motion.div>

          {/* Single-row strip — hover-reveal: non-hovered cards dim */}
          <div style={{ position: "relative" }}>
          <div className="occ-strip" style={{ display: "flex", gap: 10, overflowX: "auto", scrollbarWidth: "none", msOverflowStyle: "none", paddingBottom: 6 }}>
            {[
              { label: "Birthday",        photo: "/occasions/birthday-mobile.png" },
              { label: "Anniversary",     photo: "/occasions/anniversary-mobile.png" },
              { label: "Baby Shower",     photo: "/occasions/baby-shower-mobile.png" },
              { label: "First Birthday",  photo: "/occasions/birthday-mobile.png" },
              { label: "House Party",     photo: "/occasions/house-party-mobile.png" },
              { label: "Housewarming",    photo: "/occasions/housewarming-mobile.png" },
              { label: "Get Together",    photo: "/occasions/get-together-mobile.png" },
              { label: "Naming Ceremony", photo: "/occasions/naming-ceremony-mobile.png" },
              { label: "Newborn Welcome", photo: "/occasions/baby-shower-mobile.png" },
              { label: "Kitty Party",     photo: "/occasions/kitty-party-mobile.png" },
              { label: "Graduation",      photo: "/occasions/get-together-mobile.png" },
              { label: "Office Party",    photo: "/occasions/get-together-mobile.png" },
              { label: "Wedding",         photo: "/occasions/anniversary-mobile.png" },
              { label: "Bachelorette",    photo: "/occasions/birthday-mobile.png" },
              { label: "Farewell",        photo: "/occasions/get-together-mobile.png" },
              { label: "Retirement",      photo: "/occasions/get-together-mobile.png" },
              { label: "Diwali Party",    photo: "/occasions/housewarming-mobile.png" },
              { label: "Holi Party",      photo: "/occasions/house-party-mobile.png" },
              { label: "Navratri Garba",  photo: "/occasions/house-party-mobile.png" },
            ].map(({ label, photo }, i) => {
              const slugMap = {
                "Birthday":"birthday-party","Anniversary":"anniversary","Baby Shower":"baby-shower",
                "First Birthday":"first-birthday","House Party":"get-together","Housewarming":"housewarming",
                "Get Together":"get-together","Naming Ceremony":"naming-ceremony",
                "Newborn Welcome":"newborn-welcome",
                "Kitty Party":"kitty-party","Graduation":"graduation",
                "Office Party":"office-party","Wedding":"wedding","Bachelorette":"bachelorette",
                "Farewell":"farewell","Retirement":"retirement","Diwali Party":"diwali-party",
                "Holi Party":"holi-party","Navratri Garba":"navratri-garba",
              };
              const hubMap = {
                "birthday-party":"/birthday-hub","first-birthday":"/first-birthday-hub",
                "anniversary":"/anniversary-hub","baby-shower":"/baby-shower-hub",
                "newborn-welcome":"/newborn-welcome-hub",
                "get-together":"/get-together-hub","housewarming":"/housewarming-hub",
                "naming-ceremony":"/naming-ceremony-hub","graduation":"/graduation-hub",
                "office-party":"/office-party-hub","kitty-party":"/kitty-party-hub",
                "wedding":"/wedding-hub","bachelorette":"/bachelorette-hub",
                "farewell":"/farewell-hub","retirement":"/retirement-hub",
                "diwali-party":"/diwali-party-hub","holi-party":"/holi-party-hub",
                "navratri-garba":"/navratri-garba-hub",
              };
              const slug = slugMap[label] || "birthday-party";
              const _occ = OCCASIONS.find(o => o.id === slug) || {};
              const emoji = _occ.icon || "🎉";
              // "House Party" and "Get Together" both navigate to the same "get-together"
              // occasion page (no separate slug exists for House Party) — but the card art
              // should still look distinct, so look the palette up by label for this one case.
              const paletteKey = label === "House Party" ? "house-party" : slug;
              const pal = OCCASION_CARD_PALETTE[paletteKey] || OCCASION_CARD_PALETTE["birthday-party"];
              const accent = pal.footer;
              const isHovered = hoveredOcc === label;
              const isDimmed  = hoveredOcc !== null && !isHovered;
              return (
                <motion.button
                  key={label}
                  onClick={() => {
                    setOccModal({ label, slug, hub: hubMap[slug] || "/birthday-hub", photo, icon: emoji, color: accent, step: 1 });
                  }}
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 22, delay: i * 0.04 }}
                  whileHover={{ y: -6, scale: 1.03 }}
                  onHoverStart={() => setHoveredOcc(label)}
                  onHoverEnd={() => setHoveredOcc(null)}
                  className="occ-strip-card"
                  style={{
                    position: "relative",
                    flexShrink: 0,
                    width: 136,
                    height: 200,
                    borderRadius: 20,
                    overflow: "hidden",
                    border: `1px solid ${isHovered ? accent + "55" : "rgba(48,32,23,0.08)"}`,
                    background: pal.bg2,
                    cursor: "pointer",
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    opacity: isDimmed ? 0.55 : 1,
                    transition: "opacity 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
                    boxShadow: isHovered
                      ? `0 16px 36px rgba(48,32,23,0.18), 0 0 0 1.5px ${accent}55`
                      : "0 2px 10px rgba(48,32,23,0.08)",
                  }}
                >
                  {/* Illustration area — top 62% */}
                  <motion.div
                    animate={{ scale: isHovered ? 1.06 : 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 24 }}
                    style={{ flex: "0 0 62%", position: "relative", overflow: "hidden" }}
                  >
                    <OccasionCardArt slug={paletteKey} />
                  </motion.div>

                  {/* Dark occasion-specific footer — bottom 38% */}
                  <div className="occ-strip-footer" style={{
                    flex: "0 0 38%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "10px 12px 14px",
                    background: accent,
                    position: "relative",
                    gap: 6,
                  }}>
                    <span className="occ-strip-title" style={{
                      fontFamily: "'Cormorant Garamond', Georgia, serif",
                      fontWeight: 700,
                      fontStyle: "italic",
                      color: "#FFF8EC",
                      fontSize: label.length > 10 ? 13.5 : 15,
                      lineHeight: 1.2,
                      textAlign: "center",
                      letterSpacing: "-0.01em",
                    }}>
                      {label}
                    </span>
                    <motion.div
                      className="occ-strip-explore"
                      animate={{ opacity: isHovered ? 1 : 0.6, x: isHovered ? 2 : 0 }}
                      transition={{ duration: 0.18 }}
                      style={{
                        display: "flex", alignItems: "center", gap: 4,
                      }}
                    >
                      <span style={{ fontSize: 8.5, color: "#FFF8EC", fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase" }}>Explore</span>
                      <span style={{ fontSize: 10, color: "#FFF8EC", lineHeight: 1 }}>→</span>
                    </motion.div>
                  </div>

                  {/* Hover border glow */}
                  <motion.div
                    animate={{ opacity: isHovered ? 1 : 0 }}
                    transition={{ duration: 0.18 }}
                    style={{ position: "absolute", inset: 0, borderRadius: 19, border: `1.5px solid ${accent}70`, pointerEvents: "none" }}
                  />
                </motion.button>
              );
            })}
          </div>

          <div style={{ position: "absolute", right: 0, top: 0, bottom: 6, width: 80, background: "linear-gradient(to right, transparent, #F1E7D9)", pointerEvents: "none", zIndex: 1 }} />
          </div>
          <style>{`
            .occ-strip::-webkit-scrollbar { display: none; }
            @media (max-width: 480px) {
              .occ-strip-card { width: 108px !important; height: 152px !important; border-radius: 13px !important; }
              /* Footer padding/type shrink along with the card so "Explore →" always
                 has room — at the unshrunk sizes above, it could run past the
                 smaller card's footer and get clipped by the card's overflow:hidden. */
              .occ-strip-footer { padding: 6px 8px 8px !important; gap: 3px !important; }
              .occ-strip-title { font-size: 11.5px !important; line-height: 1.1 !important; }
              .occ-strip-explore span:first-child { font-size: 7px !important; }
              .occ-strip-explore span:last-child { font-size: 8.5px !important; }
            }
          `}</style>
        </div>
      </section>
      {/* ── END Plan by Occasion ── */}

      {/* ── Which path is for you ── */}
      {(() => {
        const PATHS = [
          {
            title: "Browse & Search",
            hook: "You know exactly what you want",
            tag: "Self-directed",
            steps: [
              { n: "01", text: "Search by vendor type — Photographer, Caterer, DJ, Decorator" },
              { n: "02", text: "Filter by location and budget, compare profiles side by side" },
              { n: "03", text: "Chat directly to confirm price — no middlemen, no commission" },
            ],
            cta: "Browse Vendors",
            action: () => navigate("/listings"),
          },
          {
            title: "Smart Planning",
            hook: "You want the best vendors for your budget",
            tag: "Guided",
            steps: [
              { n: "01", text: "Tell us your event type, date, guest count and total budget" },
              { n: "02", text: "We shortlist verified vendors that fit your requirements" },
              { n: "03", text: "Review, chat and confirm — we handle all the matching" },
            ],
            cta: "Start Planning",
            action: () => {
              dispatch(clearVendorCompare());
              dispatch(setBookingType("let-us-do-it"));
              navigate("/plan-event/form?bookingType=let-us-do-it");
            },
          },
          {
            title: "By Occasion",
            hook: "You have an occasion in mind",
            tag: "Occasion-first",
            steps: [
              { n: "01", text: "Pick your celebration — Birthday, Anniversary, House Party…" },
              { n: "02", text: "Browse curated ideas and vendor packages for that occasion" },
              { n: "03", text: "Book everything in one place, all in under 10 minutes" },
            ],
            cta: "Pick Occasion",
            action: () => document.getElementById("plan-by-occasion")?.scrollIntoView({ behavior: "smooth" }),
          },
          {
            title: "Baat Karo",
            hook: "You'd rather just type it out",
            tag: "Just chat",
            steps: [
              { n: "01", text: "Type your requirement in plain words — no forms, no categories" },
              { n: "02", text: "The Tendr Team picks it up and replies right in the chat" },
              { n: "03", text: "Share details and we match you with the right vendors" },
            ],
            cta: "Start Chatting",
            action: () => navigate("/baat-karo?from=book-vendors"),
          },
        ];
        const ap = activePath !== null ? PATHS[activePath] : null;
        return (
          <section style={{ background: "#F5EFE6", padding: "48px 28px 52px", fontFamily: "'Outfit', sans-serif" }}>
            <div style={{ maxWidth: 680, margin: "0 auto" }}>

              {/* Discovery gate — single button until revealed */}
              {!pathsRevealed ? (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32 }}
                  style={{ textAlign: "center" }}
                >
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#B8956A", textTransform: "uppercase", letterSpacing: "0.18em", margin: "0 0 10px" }}>Not sure where to start?</p>
                  <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 700, color: "#1C0E04", margin: "0 0 28px", lineHeight: 1.1, letterSpacing: "-0.025em" }}>
                    Find the right way<br/>to plan your event
                  </h2>
                  <motion.button
                    onClick={() => setPathsRevealed(true)}
                    whileTap={{ scale: 0.97 }}
                    style={{ display: "inline-flex", alignItems: "center", gap: 10, background: "#1C0E04", color: "#FFF8EC", fontSize: 14.5, fontWeight: 600, padding: "14px 28px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 20px rgba(28,14,4,0.22)", letterSpacing: "0.01em" }}
                    onMouseEnter={e => { e.currentTarget.style.background = "#2C1A0E"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = "#1C0E04"; }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#CCAB4A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                    Find out which path is right for you
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#B8956A", textTransform: "uppercase", letterSpacing: "0.18em", margin: "0 0 8px" }}>How do you want to plan?</p>
                  <p style={{ fontSize: 15, color: "rgba(28,14,4,0.55)", margin: "0 0 20px", lineHeight: 1.5 }}>Pick the approach that fits your style.</p>

                  {/* 3 cards */}
                  <div className="path-strip" style={{ display: "flex", gap: 10, marginBottom: ap ? 14 : 0, flexWrap: "wrap" }}>
                    {PATHS.map((p, i) => (
                      <button
                        key={i}
                        onClick={() => setActivePath(activePath === i ? null : i)}
                        style={{
                          flex: "1 1 160px",
                          textAlign: "left",
                          cursor: "pointer",
                          fontFamily: "'Outfit', sans-serif",
                          background: activePath === i ? "#fff" : "rgba(255,255,255,0.58)",
                          borderRadius: 14,
                          padding: "16px 18px",
                          border: `1.5px solid ${activePath === i ? "rgba(196,122,46,0.32)" : "rgba(196,122,46,0.1)"}`,
                          borderLeft: `3px solid ${activePath === i ? "#C47A2E" : "rgba(196,122,46,0.15)"}`,
                          boxShadow: activePath === i ? "0 4px 16px rgba(196,122,46,0.13)" : "none",
                          transition: "all 0.2s",
                          outline: "none",
                        }}
                      >
                        <span style={{ fontSize: 9.5, fontWeight: 700, color: activePath === i ? "#C47A2E" : "#B8956A", textTransform: "uppercase", letterSpacing: "0.16em", display: "block", marginBottom: 6 }}>{p.tag}</span>
                        <span style={{ fontSize: 15, fontWeight: 700, color: activePath === i ? "#1C0E04" : "#4A2C0E", display: "block", lineHeight: 1.15, marginBottom: 4 }}>{p.title}</span>
                        <span style={{ fontSize: 12, color: activePath === i ? "#6B3A1F" : "rgba(107,69,40,0.52)", display: "block", lineHeight: 1.45 }}>{p.hook}</span>
                      </button>
                    ))}
                  </div>

                  {/* Expandable steps panel */}
                  {ap && (
                    <motion.div
                      key={activePath}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: [0.25, 0.46, 0.45, 0.94] }}
                      style={{ background: "#1C0E04", borderRadius: 16, padding: "24px 28px", position: "relative", overflow: "hidden" }}
                    >
                      <div aria-hidden style={{ position: "absolute", top: -50, right: -30, width: 160, height: 160, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.14) 0%, transparent 70%)", pointerEvents: "none" }} />
                      <p style={{ fontSize: 10, fontWeight: 700, color: "rgba(196,122,46,0.65)", textTransform: "uppercase", letterSpacing: "0.2em", margin: "0 0 6px" }}>How it works</p>
                      <p style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1rem,2vw,1.25rem)", fontWeight: 600, fontStyle: "italic", color: "rgba(255,247,235,0.9)", margin: "0 0 20px", lineHeight: 1.3 }}>{ap.hook}</p>
                      <div className="path-steps-row" style={{ display: "flex", gap: 0, marginBottom: 22 }}>
                        {ap.steps.map(({ n, text }, i) => (
                          <div key={n} style={{ flex: 1, paddingRight: i < 2 ? 18 : 0, borderRight: i < 2 ? "1px solid rgba(255,247,235,0.07)" : "none", paddingLeft: i > 0 ? 18 : 0 }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(196,122,46,0.55)", letterSpacing: "0.1em", display: "block", marginBottom: 7, fontFamily: "monospace" }}>{n}</span>
                            <p style={{ fontSize: 12.5, color: "rgba(255,247,235,0.7)", margin: 0, lineHeight: 1.6 }}>{text}</p>
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={ap.action}
                        style={{ background: "linear-gradient(135deg,#C47A2E,#D4A848)", color: "#fff", fontSize: 13.5, fontWeight: 600, padding: "11px 26px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "'Outfit',sans-serif", boxShadow: "0 4px 18px rgba(196,122,46,0.38)", letterSpacing: "0.02em", transition: "transform 0.2s, box-shadow 0.2s" }}
                        onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 10px 28px rgba(196,122,46,0.5)"; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 4px 18px rgba(196,122,46,0.38)"; }}
                      >
                        {ap.cta} →
                      </button>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </div>
            <style>{`
              @media (max-width: 640px) {
                .path-strip { flex-direction: column !important; }
                .path-steps-row { flex-direction: column !important; gap: 14px !important; }
                .path-steps-row > div { border-right: none !important; border-bottom: 1px solid rgba(255,247,235,0.07) !important; padding: 0 0 14px 0 !important; }
                .path-steps-row > div:last-child { border-bottom: none !important; padding-bottom: 0 !important; }
              }
            `}</style>
          </section>
        );
      })()}

      {/* ── Everything for your celebration — removed ── */}
      {false && <section data-tour="efc-section" style={{ background: "#ffffff", padding: "72px 28px 80px", fontFamily: "'Outfit', sans-serif" }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.48, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 36, flexWrap: "wrap", gap: 16 }}
          >
            <div>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: "clamp(1.9rem,3.2vw,2.6rem)", fontWeight: 700, color: "#1C0E04", margin: 0, lineHeight: 1.04, letterSpacing: "-0.03em" }}>
                Everything for your celebration
              </h2>
            </div>
          </motion.div>

          {/* Bento grid — 4 cols, warm tiles, stagger entrance (21st.dev bento + ui-ux-pro-max stagger-sequence) */}
          <div className="efc-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            {[
              { label: "Wedding Stationeries", desc: "Invitations, itineraries & thank you cards", href: "/stationery", span: 2,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,4 12,13 22,4"/></svg> },
              { label: "Event Timeline",       desc: "Day-by-day countdown for your event",        href: "/timeline-picker", span: 1,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="14" x2="8" y2="14" strokeWidth={2.5}/><line x1="12" y1="14" x2="16" y2="14"/></svg> },
              { label: "Budget Allocator",     desc: "Track every rupee across all categories",    href: "/budget-picker", span: 1,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M20 12V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5z"/><path d="M20 12h-4a2 2 0 0 0 0 4h4"/></svg> },
              { label: "Fun Activities",       desc: "Magic shows, games & live entertainment",    href: "/fun-activities", span: 1,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> },
              { label: "Find by Style",        desc: "Upload a photo, match your vibe",            href: "/find-by-style", span: 1,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> },
              { label: "Gift Hampers",         desc: "Curated hampers delivered to your door",     href: "/gifting", span: 2,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M20 12v10H4V12"/><path d="M22 7H2v5h20V7z"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C10 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C14 2 12 7 12 7z"/></svg> },
              { label: "Upcoming Events",      desc: "See your confirmed bookings & documents",    href: "__upcoming__", span: 1,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> },
              { label: "Tips by Tendr",        desc: "Free guides, ideas and planning checklists", href: "/guides", span: 1,
                icon: <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M9 21h6M12 3a6 6 0 0 1 6 6c0 2.22-1.21 4.17-3 5.2V17H9v-2.8C7.21 13.17 6 11.22 6 9a6 6 0 0 1 6-6z"/></svg> },
            ].map(({ label, desc, href, icon, span }, i) => (
              <motion.div
                key={label}
                className="efc-tile"
                onClick={() => {
                  if (href === "__upcoming__") {
                    if (isSignedIn) navigate("/dashboard", { state: { scrollTo: "upcoming-events" } });
                    else navigate("/login", { state: { returnTo: "/dashboard" } });
                  } else navigate(href);
                }}
                /* stagger entrance (ui-ux-pro-max: stagger-sequence, spring-physics) */
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ type: "spring", stiffness: 240, damping: 22, delay: i * 0.04 }}
                whileHover={{ y: -4, scale: 1.01 }}
                style={{
                  gridColumn: span > 1 ? `span ${span}` : undefined,
                  background: "#fff",
                  border: "1px solid rgba(196,122,46,0.12)",
                  borderRadius: 16,
                  padding: span > 1 ? "24px 26px" : "20px 20px 18px",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: span > 1 ? 14 : 10,
                  boxShadow: "0 1px 4px rgba(28,14,4,0.04)",
                  transition: "border-color 0.22s, box-shadow 0.22s",
                  position: "relative",
                  overflow: "hidden",
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(196,122,46,0.3)"; e.currentTarget.style.boxShadow = "0 8px 28px rgba(196,122,46,0.12)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(196,122,46,0.12)"; e.currentTarget.style.boxShadow = "0 1px 4px rgba(28,14,4,0.04)"; }}
              >
                {/* Icon pill */}
                <div style={{ width: 42, height: 42, borderRadius: 12, background: "linear-gradient(135deg, rgba(196,122,46,0.1) 0%, rgba(204,171,74,0.07) 100%)", display: "flex", alignItems: "center", justifyContent: "center", color: "#C47A2E", flexShrink: 0 }}>
                  {icon}
                </div>

                {/* Label + arrow */}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6 }}>
                  <span style={{ fontSize: span > 1 ? 15 : 13.5, fontWeight: 600, color: "#1C0E04", lineHeight: 1.28, fontFamily: "'Outfit', sans-serif" }}>{label}</span>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0, marginTop: 2, color: "rgba(196,122,46,0.4)" }}>
                    <path d="M2.5 7h9M8 3.5 11.5 7 8 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>

                {/* Description */}
                <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5, display: "block" }}>{desc}</span>

                {/* Wide tile: subtle warm wash at bottom-right */}
                {span > 1 && (
                  <div aria-hidden style={{ position: "absolute", bottom: -20, right: -20, width: 100, height: 100, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.06) 0%, transparent 70%)", pointerEvents: "none" }} />
                )}
              </motion.div>
            ))}
          </div>

          <style>{`
            @media (max-width: 640px) {
              .efc-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 8px !important; overflow-x: unset !important; }
              .efc-tile { min-width: unset !important; max-width: unset !important; flex-shrink: unset !important; padding: 14px 12px 12px !important; gap: 8px !important; }
              .efc-tile[style*="span 2"] { grid-column: span 2 !important; }
            }
            @media (min-width: 641px) and (max-width: 900px) {
              .efc-grid { grid-template-columns: repeat(2,1fr) !important; }
              .efc-tile[style*="span 2"] { grid-column: span 2 !important; }
            }
          `}</style>
        </div>
      </section>}

      {/* ── Live Entertainment Add-ons — coverflow carousel ── */}
      <section data-tour="fun-activities-section" style={{ background:"#0C0600", padding:"48px 0 52px", fontFamily:"'Outfit', sans-serif", overflow:"hidden" }}>
        <style>{`
          .fa-cov-outer { overflow:hidden; position:relative; height:340px; }
          .fa-cov-track { display:flex; gap:16px; align-items:center; height:100%; will-change:transform; }
          .fa-cov-card { flex-shrink:0; width:250px; height:320px; border-radius:14px; overflow:hidden; position:relative; cursor:pointer; }
          @media(max-width:640px){
            .fa-cov-outer { height:272px; }
            .fa-cov-card { width:198px; height:254px; }
          }
          .fa-cov-view-btn { transition: transform 0.18s cubic-bezier(0.34,1.56,0.64,1), background 0.2s, box-shadow 0.2s; }
          .fa-cov-view-btn:hover { transform: translateY(-1px) scale(1.04); background:#D4893A; box-shadow: 0 6px 16px rgba(0,0,0,0.35); }
          .fa-cov-view-btn:active { transform: scale(0.94); }
        `}</style>

        {/* Header */}
        <div style={{ maxWidth:1100, margin:"0 auto", padding:"0 24px 28px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={{ fontSize:11, fontWeight:700, color:"rgba(196,122,46,0.65)", textTransform:"uppercase", letterSpacing:"0.14em", marginBottom:6 }}>Add-ons</div>
            <h2 style={{ fontSize:"clamp(1.5rem,2.8vw,2.1rem)", fontWeight:800, color:"#FFF8EC", margin:0, letterSpacing:"-0.02em", lineHeight:1.1 }}>
              Live Entertainment
            </h2>
          </div>
          <button onClick={() => navigate("/fun-activities")}
            style={{ background:"rgba(196,122,46,0.1)", border:"1px solid rgba(196,122,46,0.22)", color:"#CCAB4A", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"'Outfit',sans-serif", padding:"8px 16px", borderRadius:8, letterSpacing:"0.02em", whiteSpace:"nowrap", flexShrink:0 }}>
            See all →
          </button>
        </div>

        {/* Coverflow carousel */}
        {(() => {
          const acts = FUN_ACTIVITIES.slice(0, 8);
          const mob = typeof window !== "undefined" && window.innerWidth < 640;
          const CW = mob ? 198 : 250; // card width px
          const GAP = mob ? 10 : 16;  // flex gap px
          const step = CW + GAP;
          // translateX so active card center sits at 50% of container
          const trackX = `calc(50% - ${faCarouselActive * step + CW / 2}px)`;

          const handlePrev = () => setFaCarouselActive(c => Math.max(c - 1, 0));
          const handleNext = () => setFaCarouselActive(c => Math.min(c + 1, acts.length - 1));

          return (
            <>
              <div
                className="fa-cov-outer"
                onTouchStart={e => { faTouchStartX.current = e.touches[0].clientX; }}
                onTouchEnd={e => {
                  const dx = e.changedTouches[0].clientX - (faTouchStartX.current ?? 0);
                  if (Math.abs(dx) > 40) dx < 0 ? handleNext() : handlePrev();
                }}
              >
                <div
                  className="fa-cov-track"
                  style={{ transform:`translateX(${trackX})`, transition:"transform 0.42s cubic-bezier(0.25,0.46,0.45,0.94)" }}
                >
                  {acts.map((act, i) => {
                    const off = Math.abs(i - faCarouselActive);
                    const scale   = [1, 0.80, 0.63, 0.50][Math.min(off, 3)];
                    const opacity = [1, 0.72, 0.42, 0.18][Math.min(off, 3)];
                    const isC = off === 0;
                    return (
                      <div
                        key={act.id}
                        className="fa-cov-card"
                        onClick={() => setFaModal(act)}
                        style={{
                          transform: `scale(${scale})`,
                          opacity,
                          transition: "transform 0.42s cubic-bezier(0.25,0.46,0.45,0.94), opacity 0.35s, box-shadow 0.35s",
                          boxShadow: isC ? "0 24px 64px rgba(0,0,0,0.78), 0 0 0 1.5px rgba(196,122,46,0.28)" : "0 6px 20px rgba(0,0,0,0.45)",
                          zIndex: 10 - off,
                          position: "relative",
                        }}
                      >
                        <img src={act.image} alt={act.name} loading="lazy"
                          style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                        <div style={{ position:"absolute", inset:0, background: isC
                          ? "linear-gradient(to top, rgba(4,2,0,0.95) 0%, rgba(4,2,0,0.12) 52%, transparent 100%)"
                          : "linear-gradient(to top, rgba(4,2,0,0.82) 0%, rgba(4,2,0,0.45) 60%, rgba(4,2,0,0.22) 100%)"
                        }} />
                        {isC && (
                          <div style={{ position:"absolute", bottom:0, left:0, right:0, padding:"18px 16px" }}>
                            <div style={{ fontSize:15, fontWeight:800, color:"#FFF8EC", marginBottom:4, lineHeight:1.2 }}>{act.name}</div>
                            <div style={{ fontSize:13, fontWeight:700, color:"#CCAB4A", marginBottom:10, fontVariantNumeric:"tabular-nums" }}>from ₹{act.price.toLocaleString()}</div>
                            <button
                              className="fa-cov-view-btn"
                              onClick={(e) => { e.stopPropagation(); setFaModal(act); }}
                              style={{ display:"inline-block", background:"#C47A2E", color:"#fff", fontSize:11, fontWeight:800, padding:"7px 16px", borderRadius:7, letterSpacing:"0.05em", border:"none", cursor:"pointer", fontFamily:"inherit" }}
                            >View Details</button>
                          </div>
                        )}
                        {!isC && (
                          <div style={{ position:"absolute", bottom:0, left:0, right:0, padding:"12px 13px" }}>
                            <div style={{ fontSize:12.5, fontWeight:700, color:"rgba(255,248,236,0.9)", lineHeight:1.3 }}>{act.name}</div>
                            <div style={{ fontSize:11, fontWeight:600, color:"rgba(204,171,74,0.75)", marginTop:2, fontVariantNumeric:"tabular-nums" }}>₹{act.price.toLocaleString()}</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Controls */}
              <div style={{ display:"flex", justifyContent:"center", alignItems:"center", gap:14, marginTop:18, padding:"0 24px" }}>
                <button
                  onClick={handlePrev}
                  disabled={faCarouselActive === 0}
                  aria-label="Previous"
                  style={{ width:34, height:34, borderRadius:"50%", border:"1px solid rgba(196,122,46,0.3)", background:"rgba(196,122,46,0.08)", color:"#CCAB4A", fontSize:15, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", opacity: faCarouselActive === 0 ? 0.3 : 1, transition:"opacity 0.2s", fontFamily:"inherit" }}
                >←</button>
                <div style={{ display:"flex", gap:5, alignItems:"center" }}>
                  {acts.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setFaCarouselActive(i)}
                      aria-label={`Go to ${i + 1}`}
                      style={{ width: i === faCarouselActive ? 22 : 6, height:6, borderRadius:3, border:"none", background: i === faCarouselActive ? "#C47A2E" : "rgba(255,240,210,0.2)", cursor:"pointer", padding:0, transition:"all 0.3s cubic-bezier(0.25,0.46,0.45,0.94)" }}
                    />
                  ))}
                </div>
                <button
                  onClick={handleNext}
                  disabled={faCarouselActive === acts.length - 1}
                  aria-label="Next"
                  style={{ width:34, height:34, borderRadius:"50%", border:"1px solid rgba(196,122,46,0.3)", background:"rgba(196,122,46,0.08)", color:"#CCAB4A", fontSize:15, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", opacity: faCarouselActive === acts.length - 1 ? 0.3 : 1, transition:"opacity 0.2s", fontFamily:"inherit" }}
                >→</button>
              </div>
            </>
          );
        })()}
      </section>

      {/* ── Gift Hampers ── */}
      <section data-tour="gift-hampers-section" style={{ position: "relative", padding: "72px 24px 80px", fontFamily: "'Outfit', sans-serif", overflow: "hidden" }}>
        {/* Background image */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "url('https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=1600&auto=format&q=70')", backgroundSize: "cover", backgroundPosition: "center" }} />
        {/* Dark overlay */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(12,5,0,0.91) 0%,rgba(18,8,2,0.84) 55%,rgba(10,4,0,0.93) 100%)" }} />
        {/* Gold shimmer blobs */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle at 20% 40%,rgba(196,122,46,0.09),transparent 45%), radial-gradient(circle at 80% 65%,rgba(204,171,74,0.07),transparent 40%)", pointerEvents: "none" }} />
        <div style={{ maxWidth: 680, margin: "0 auto", position: "relative" }}>
          <motion.div
            initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div style={{ display:"flex", alignItems:"center", gap:10, margin:"0 0 20px" }}>
              <div style={{ width:28, height:1.5, background:"#C47A2E", flexShrink:0 }} />
              <span style={{ fontSize:12, fontWeight:700, color:"#C47A2E", letterSpacing:"0.12em", textTransform:"uppercase" }}>Gift Hampers</span>
            </div>
            <h2 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(2.2rem,4vw,3.4rem)", fontWeight: 500, color: "#F5ECD8", margin: "0 0 20px", lineHeight: 1.08, letterSpacing: "-0.01em" }}>
              The perfect gift,<br />delivered.
            </h2>
            <p style={{ fontSize: 16, color: "rgba(245,236,216,0.62)", margin: "0 0 38px", lineHeight: 1.75, maxWidth: 480 }}>
              Curated hampers for birthdays, anniversaries and corporate celebrations — delivered fresh across Delhi NCR.
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
              <button
                onClick={() => navigate("/gifting")}
                style={{ background: "#C47A2E", color: "#fff", fontSize: 14, fontWeight: 600, padding: "13px 28px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "'Outfit',sans-serif", letterSpacing: "0.01em" }}
              >Browse Hampers →</button>
              <button onClick={() => navigate("/gift-hampers-cakes?quiz=true")}
                style={{ background: "transparent", color: "rgba(204,171,74,0.75)", fontSize: 13, fontWeight: 600, padding: 0, border: "none", cursor: "pointer", fontFamily: "'Outfit',sans-serif", textDecoration: "underline", textDecorationColor: "rgba(204,171,74,0.3)", textUnderlineOffset: "4px", display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Gift size={13} /> Find Your Gift
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Tendr Brand Connect ── */}
      <section data-tour="brand-connect-section" style={{ position: "relative", padding: "72px 24px 80px", fontFamily: "'Outfit', sans-serif", overflow: "hidden", background: BC.dark }}>
        {/* Background image */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "url('https://images.unsplash.com/photo-1513682121497-80211f36a7d3?w=1600&auto=format&q=70')", backgroundSize: "cover", backgroundPosition: "center", opacity: 0.35 }} />
        {/* Dark overlay */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(10,21,18,0.88) 0%,rgba(10,21,18,0.82) 55%,rgba(10,21,18,0.93) 100%)" }} />
        {/* Teal shimmer blobs */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle at 20% 40%,rgba(31,111,92,0.22),transparent 45%), radial-gradient(circle at 80% 65%,rgba(61,148,132,0.16),transparent 40%)", pointerEvents: "none" }} />
        <div style={{ maxWidth: 680, margin: "0 auto", position: "relative" }}>
          <motion.div
            initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div style={{ display:"flex", alignItems:"center", gap:10, margin:"0 0 20px" }}>
              <div style={{ width:28, height:1.5, background: BC.accentLight, flexShrink:0 }} />
              <span style={{ fontSize:12, fontWeight:700, color: BC.accentLight, letterSpacing:"0.12em", textTransform:"uppercase" }}>New · Tendr Brand Connect</span>
            </div>
            <h2 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(2.2rem,4vw,3.4rem)", fontWeight: 500, color: "#F3F7F4", margin: "0 0 20px", lineHeight: 1.08, letterSpacing: "-0.01em" }}>
              Where brands become<br />part of the celebration.
            </h2>
            <p style={{ fontSize: 16, color: "rgba(243,247,244,0.65)", margin: "0 0 38px", lineHeight: 1.75, maxWidth: 480 }}>
              Discover emerging brands offering complimentary samples and curated party packs for your celebration — or bring your own brand into real Delhi NCR celebrations.
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
              <button
                onClick={() => navigate("/brand-connect")}
                style={{ background: BC.gradient, color: "#fff", fontSize: 14, fontWeight: 600, padding: "13px 28px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "'Outfit',sans-serif", letterSpacing: "0.01em", display: "inline-flex", alignItems: "center", gap: 8 }}
              ><Handshake size={15} /> Explore Brand Connect →</button>
              <button onClick={() => navigate("/brand-connect")}
                style={{ background: "transparent", color: BC.accentLight, fontSize: 13, fontWeight: 600, padding: 0, border: "none", cursor: "pointer", fontFamily: "'Outfit',sans-serif", textDecoration: "underline", textDecorationColor: "rgba(61,148,132,0.4)", textUnderlineOffset: "4px" }}>
                List your brand or celebration
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Trust bar ── */}
      <section style={{ background: "#1C0E04", padding: "52px 24px 60px", fontFamily: "'Outfit', sans-serif", position: "relative", overflow: "hidden" }}>

        {/* SVG film-grain */}
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 0 }} aria-hidden="true">
          <filter id="trust-grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="4" stitchTiles="stitch" /></filter>
          <rect width="100%" height="100%" filter="url(#trust-grain)" opacity="0.052" />
        </svg>
        {/* Horizontal ledger lines */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(204,171,74,0.038) 1px, transparent 1px)", backgroundSize: "100% 44px", pointerEvents: "none", zIndex: 0 }} />
        {/* Gold glows — stronger */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(ellipse 55% 85% at 10% 55%, rgba(204,171,74,0.16), transparent), radial-gradient(ellipse 50% 75% at 90% 30%, rgba(196,122,46,0.14), transparent), radial-gradient(ellipse 40% 60% at 50% 50%, rgba(180,100,20,0.08), transparent)", pointerEvents: "none", zIndex: 0 }} />
        {/* Top & bottom hairlines */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: "linear-gradient(to right, transparent, rgba(204,171,74,0.38) 30%, rgba(204,171,74,0.38) 70%, transparent)", zIndex: 1 }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 1, background: "linear-gradient(to right, transparent, rgba(204,171,74,0.22) 30%, rgba(204,171,74,0.22) 70%, transparent)", zIndex: 1 }} />
        {/* Concentric gauge rings — unique to this trust section */}
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 520, height: 520, borderRadius: "50%", border: "1px solid rgba(204,171,74,0.045)", pointerEvents: "none", zIndex: 0 }} />
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 370, height: 370, borderRadius: "50%", border: "1px solid rgba(204,171,74,0.055)", pointerEvents: "none", zIndex: 0 }} />
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 220, height: 220, borderRadius: "50%", border: "1px solid rgba(204,171,74,0.07)", pointerEvents: "none", zIndex: 0 }} />

        <div style={{ maxWidth: 1060, margin: "0 auto", position: "relative", zIndex: 1 }}>
          {/* Header */}
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: "clamp(1.4rem,2.4vw,1.9rem)", fontWeight: 700, color: "#FFF8EC", margin: 0, lineHeight: 1.1, letterSpacing: "-0.01em" }}>
              Trusted by Delhi NCR.
            </h2>
          </div>

          {/* Stats */}
          <motion.div
            className="trust-bar-grid"
            style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 2, borderRadius: 16, overflow: "hidden", border: "1px solid rgba(204,171,74,0.1)" }}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
          >
            {[
              {
                num: "100%",
                label: "Manually Verified",
                sub: "Every vendor personally reviewed before listing",
                icon: <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#CCAB4A" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>,
              },
              {
                num: "5,000+",
                label: "Events Delivered",
                sub: "Collectively by our network across Delhi NCR",
                icon: <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#CCAB4A" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
              },
              {
                num: "24 hrs",
                label: "Response Guarantee",
                sub: "A real person responds to every booking request",
                icon: <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#CCAB4A" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
              },
            ].map(({ num, label, sub, icon }, i, arr) => (
              <motion.div
                key={label}
                variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 280, damping: 24 } } }}
                style={{ padding: "32px 28px 28px", background: "rgba(255,255,255,0.025)", position: "relative", textAlign: "center" }}
              >
                {i < arr.length - 1 && (
                  <div style={{ position: "absolute", right: 0, top: "20%", bottom: "20%", width: 1, background: "rgba(204,171,74,0.1)" }} />
                )}
                {/* Icon */}
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: "rgba(204,171,74,0.08)", border: "1px solid rgba(204,171,74,0.18)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {icon}
                  </div>
                </div>
                {/* Number */}
                <div style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 300, color: "#CCAB4A", lineHeight: 1, marginBottom: 8, letterSpacing: "-0.01em" }}>{num}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#F5EDD9", marginBottom: 6, letterSpacing: "0.01em" }}>{label}</div>
                <div style={{ fontSize: 12, color: "rgba(245,237,217,0.4)", lineHeight: 1.5, maxWidth: 190, margin: "0 auto" }}>{sub}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>

        <style>{`
          @media (max-width: 640px) {
            .trust-bar-grid { display: flex !important; flex-direction: column !important; overflow-x: unset !important; scroll-snap-type: none !important; border-radius: 14px !important; }
            .trust-bar-grid > div { min-width: unset !important; flex-shrink: 0 !important; scroll-snap-align: unset !important; padding: 24px 20px !important; }
          }
        `}</style>
      </section>

      {false && <JourneyFlow />}

      {/* Plan summary icon lives in the Navbar — no strip here */}

      {/* ── Wedding Stationeries Section ── */}
      {(() => {
        const STAT_CATS = [
          {
            icon: "📋",
            label: "Itineraries",
            sub: "3-Fold style",
            from: "From ₹650",
            overlay: "linear-gradient(0deg,rgba(14,22,80,0.88) 0%,rgba(30,43,110,0.5) 50%,rgba(40,55,140,0.18) 100%)",
            desc: "3-Fold — tri-panel schedule design, fully personalised",
            img: "https://images.unsplash.com/photo-1519741497674-611481863552?w=600&auto=format&q=75",
          },
          {
            icon: "💌",
            label: "Invitations",
            sub: "3 premium styles",
            from: "Price on request",
            overlay: "linear-gradient(0deg,rgba(80,25,5,0.9) 0%,rgba(130,55,15,0.55) 50%,rgba(160,80,20,0.2) 100%)",
            desc: "Pull-Out · Open Door · Roll-Up — luxury personalised designs",
            img: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=600&auto=format&q=75",
          },
          {
            icon: "💝",
            label: "Thank You Card",
            sub: "Heartfelt gratitude",
            from: "From ₹90",
            overlay: "linear-gradient(0deg,rgba(90,20,40,0.92) 0%,rgba(150,50,80,0.6) 50%,rgba(190,80,110,0.2) 100%)",
            desc: "A6 — elegant personalised thank you cards for all your guests",
            img: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=600&auto=format&q=75",
          },
          {
            icon: "🪧",
            label: "Welcome Card",
            sub: "Grand entrance",
            from: "From ₹220",
            overlay: "linear-gradient(0deg,rgba(8,40,20,0.92) 0%,rgba(20,90,50,0.6) 50%,rgba(30,120,70,0.2) 100%)",
            desc: "A4 — stunning printed welcome sign for your ceremony entrance",
            img: "https://images.unsplash.com/photo-1507692049790-de58290a4334?w=600&auto=format&q=75",
          },
        ];

        const SECTION_BG = "https://images.unsplash.com/photo-1507692049790-de58290a4334?w=1600&auto=format&q=70";

        return (
          <section style={{ position: "relative", padding: "56px 24px 64px", fontFamily: "'Outfit', sans-serif", overflow: "hidden" }}>
            {/* Background image */}
            <div style={{ position: "absolute", inset: 0, backgroundImage: `url('${SECTION_BG}')`, backgroundSize: "cover", backgroundPosition: "center", }} />
            {/* Dark overlay on top of bg image */}
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(18,8,2,0.88) 0%,rgba(25,12,4,0.82) 60%,rgba(18,8,2,0.9) 100%)" }} />
            {/* Gold shimmer blobs */}
            <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle at 15% 30%,rgba(204,171,74,0.07),transparent 40%), radial-gradient(circle at 85% 70%,rgba(196,122,46,0.06),transparent 40%)", pointerEvents: "none" }} />

            <div style={{ maxWidth: 1160, margin: "0 auto", position: "relative" }}>
              {/* Header */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55 }}
                style={{ textAlign: "center", marginBottom: 36 }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, marginBottom: 20 }}>
                  <div style={{ flex: 1, maxWidth: 100, height: 1, background: "linear-gradient(90deg,transparent,rgba(204,171,74,0.5))" }} />
                  <span style={{ color: "#CCAB4A", fontSize: 12, letterSpacing: "0.2em" }}>✦ ✦ ✦</span>
                  <div style={{ flex: 1, maxWidth: 100, height: 1, background: "linear-gradient(90deg,rgba(204,171,74,0.5),transparent)" }} />
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:9, margin:"0 0 16px" }}>
                  <div style={{ width:24, height:1.5, background:"#CCAB4A", flexShrink:0 }} />
                  <span style={{ fontSize:13, fontWeight:500, color:"#CCAB4A" }}>Crafted with Love · Delhi NCR</span>
                </div>
                <h2 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(2rem,4vw,3.2rem)", fontWeight: 300, color: "#FFF8EC", margin: "0 0 12px", letterSpacing: "0.02em", fontStyle: "italic", lineHeight: 1.05 }}>
                  Wedding Stationeries
                </h2>
                <p style={{ fontSize: 14, color: "rgba(255,248,236,0.72)", margin: "0 auto 24px", maxWidth: 400, lineHeight: 1.65 }}>
                  Fully personalised for your wedding — invitations, itineraries, thank you cards and more.
                </p>
                <button
                  onClick={() => navigate("/stationery")}
                  style={{ display: "inline-block", padding: "12px 32px", borderRadius: 100, border: "1.5px solid rgba(204,171,74,0.35)", background: "transparent", color: "#CCAB4A", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Outfit',sans-serif", letterSpacing: "0.05em", transition: "all 0.22s" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "linear-gradient(135deg,#C47A2E,#CCAB4A)"; e.currentTarget.style.color = "#fff"; e.currentTarget.style.border = "1.5px solid transparent"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#CCAB4A"; e.currentTarget.style.border = "1.5px solid rgba(204,171,74,0.35)"; }}
                >
                  View All Stationery →
                </button>
              </motion.div>

              {/* Category cards */}
              <div className="stat-home-grid2" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
                {STAT_CATS.map((cat, i) => (
                  <motion.div
                    key={cat.label}
                    initial={{ opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: i * 0.09 }}
                    onClick={() => navigate("/stationery")}
                    style={{ borderRadius: 18, overflow: "hidden", cursor: "pointer", position: "relative", minHeight: 240, display: "flex", flexDirection: "column", justifyContent: "flex-end", boxShadow: "0 8px 32px rgba(0,0,0,0.55)", transition: "transform 0.28s, box-shadow 0.28s", border: "1px solid rgba(255,255,255,0.08)" }}
                    onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-8px) scale(1.015)"; e.currentTarget.style.boxShadow = "0 24px 60px rgba(0,0,0,0.65)"; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = "none"; e.currentTarget.style.boxShadow = "0 8px 32px rgba(0,0,0,0.55)"; }}
                  >
                    {/* Photo background */}
                    <img
                      src={cat.img}
                      alt={cat.label}
                      loading="lazy"
                      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.4s" }}
                      onError={e => { e.target.style.display = "none"; }}
                    />
                    {/* Colour-tinted gradient overlay */}
                    <div style={{ position: "absolute", inset: 0, background: cat.overlay }} />


                    {/* Content bottom */}
                    <div style={{ position: "relative", zIndex: 2, padding: "0 20px 22px" }}>
                      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.15em", textTransform: "uppercase", color: "rgba(255,255,255,0.62)", marginBottom: 5 }}>{cat.sub}</div>
                      <div style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: 23, fontWeight: 400, color: "#fff", lineHeight: 1.15, marginBottom: 7 }}>{cat.label}</div>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.68)", lineHeight: 1.4, marginBottom: 12 }}>{cat.desc}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#CCAB4A" }}>{cat.from}</div>
                        <div style={{ fontSize: 10, fontWeight: 500, color: "rgba(255,255,255,0.55)", letterSpacing: "0.06em" }}>EXPLORE →</div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div style={{ textAlign: "center", marginTop: 24 }}>
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.28)", fontStyle: "italic" }}>Design prices shown. Printing &amp; delivery charged separately.</p>
              </div>
            </div>
            <style>{`
              @media(max-width:900px){.stat-home-grid2{grid-template-columns:repeat(2,1fr)!important;gap:14px!important;}}
              @media(max-width:560px){
                .stat-home-grid2{
                  display:flex!important;
                  overflow-x:auto!important;
                  scroll-snap-type:x mandatory!important;
                  gap:12px!important;
                  padding:4px 24px 14px!important;
                  margin:0 -24px!important;
                  -webkit-overflow-scrolling:touch;
                  scrollbar-width:none;
                }
                .stat-home-grid2::-webkit-scrollbar{display:none}
                .stat-home-grid2>div{flex:0 0 80%!important;scroll-snap-align:start!important;min-width:0!important;}
              }
            `}</style>
          </section>
        );
      })()}

      {/* Events Portfolio Gallery */}
      <section style={{ background: "#F8F5F0", padding: "56px 24px 60px", fontFamily: "'Outfit', sans-serif" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>

          {/* Editorial split header */}
          <div className="portfolio-header-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px 72px", alignItems: "end", marginBottom: 36 }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:9, margin:"0 0 16px" }}>
                <div style={{ width:24, height:1.5, background:"#C47A2E", flexShrink:0 }} />
                <span style={{ fontSize:13, fontWeight:500, color:"#C47A2E" }}>From the field</span>
              </div>
              <h2 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(2rem,4vw,3rem)", fontWeight: 300, color: "#1C0E04", letterSpacing: "0.01em", margin: 0, lineHeight: 1.06 }}>
                Real work.<br />Real vendors.
              </h2>
            </div>
            <p style={{ fontSize: 15, color: "#6B3A1F", maxWidth: 400, lineHeight: 1.72, margin: 0 }}>
              Every photo here is from a verified Tendr vendor's actual portfolio — showing exactly what they've delivered for clients across Delhi NCR.
            </p>
          </div>

          <motion.div
            style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}
            className="events-portfolio-grid"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
          >
            {[
              { title: "Decoration",         slug: "decoration",    key: "Decoration" },
              { title: "DJ & Entertainment", slug: "entertainment",  key: "Entertainment" },
              { title: "Photography",        slug: "photography",   key: "Photography" },
              { title: "Catering",           slug: "catering",      key: "Catering" },
            ].map(({ title, slug, key }, catIdx) => {
              const catPhotos = galleryByCategory[key] || [];
              const imgIdx = catPhotos.length > 0
                ? Math.floor((glimpseCounter + catIdx * 2) / 1) % catPhotos.length
                : 0;
              const img = catPhotos[imgIdx]?.imageUrl || GALLERY_FALLBACKS[key];
              return (
              <motion.div key={title}
                variants={{ hidden: { opacity: 0, y: 32 }, visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 280, damping: 24 } } }}
                className="portfolio-tile"
                onClick={() => navigate(`/gallery/${slug}`)}
                style={{ position: "relative", borderRadius: 18, overflow: "hidden", cursor: "pointer", background: "#2C1A0E" }}
                onMouseEnter={e => { e.currentTarget.querySelector(".portfolio-tile-overlay").style.opacity = "1"; e.currentTarget.querySelector(".portfolio-tile-img").style.transform = "scale(1.04)"; }}
                onMouseLeave={e => { e.currentTarget.querySelector(".portfolio-tile-overlay").style.opacity = "0"; e.currentTarget.querySelector(".portfolio-tile-img").style.transform = "scale(1)"; }}
              >
                {/* Photo — 3:4 aspect */}
                <div className="portfolio-img-wrap" style={{ aspectRatio: "3/4", overflow: "hidden" }}>
                  <img key={img} src={img} alt={title} className="portfolio-tile-img"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", animation: "glimpseFade 0.6s ease", transition: "transform 0.5s cubic-bezier(0.25,0.46,0.45,0.94)" }} />
                </div>

                {/* Permanent bottom gradient + label */}
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(20,8,0,0.78) 0%, rgba(20,8,0,0.15) 45%, transparent 75%)", pointerEvents: "none" }} />
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "20px 20px 18px", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
                  <div>
                    <span style={{ fontSize: 16, fontWeight: 600, color: "#fff", letterSpacing: "0.01em", textShadow: "0 1px 6px rgba(0,0,0,0.4)", display: "block", lineHeight: 1.2 }}>{title}</span>
                  </div>
                  {catPhotos.length > 1 && (
                    <div style={{ display: "flex", gap: 4 }}>
                      {catPhotos.slice(0, Math.min(catPhotos.length, 5)).map((_, di) => (
                        <div key={di} style={{ width: 4, height: 4, borderRadius: "50%", background: di === imgIdx % Math.min(catPhotos.length, 5) ? "#CCAB4A" : "rgba(255,255,255,0.35)", transition: "background 0.3s" }} />
                      ))}
                    </div>
                  )}
                </div>

                {/* Hover overlay — explore CTA */}
                <div className="portfolio-tile-overlay" style={{ position: "absolute", inset: 0, background: "rgba(196,122,46,0.12)", backdropFilter: "blur(1px)", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity 0.28s ease", pointerEvents: "none" }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#fff", background: "rgba(196,122,46,0.9)", borderRadius: 100, padding: "8px 20px", letterSpacing: "0.05em" }}>Explore →</span>
                </div>
              </motion.div>
            ); })}
          </motion.div>
        </div>
        <style>{`
          .portfolio-header-grid { }
          @media (max-width: 720px) { .portfolio-header-grid { grid-template-columns: 1fr !important; gap: 16px !important; } }
          @media (max-width: 900px) { .events-portfolio-grid { grid-template-columns: repeat(2, 1fr) !important; } }
          @media (max-width: 520px) {
            .events-portfolio-grid {
              display: flex !important;
              overflow-x: auto !important;
              scroll-snap-type: x mandatory !important;
              gap: 12px !important;
              padding: 4px 2px 14px !important;
              margin: 0 -24px !important;
              padding-left: 24px !important;
              -webkit-overflow-scrolling: touch;
              scrollbar-width: none;
            }
            .events-portfolio-grid::-webkit-scrollbar { display: none; }
            .events-portfolio-grid > div {
              flex: 0 0 58% !important;
              scroll-snap-align: start !important;
              min-width: 0 !important;
            }
            .portfolio-img-wrap { aspect-ratio: 4/5 !important; }
          }
          @keyframes glimpseFade { from { opacity: 0.4; } to { opacity: 1; } }
        `}</style>
      </section>


      {/* ── Party Places — hidden from production, page not in router (see router.jsx) ── */}
      {false && (
      <section style={{ background: "linear-gradient(180deg, #FBF4EA 0%, #FFFCF5 100%)", padding: "48px 24px 52px", fontFamily: "'Outfit', sans-serif", borderTop: "1px solid rgba(196,122,46,0.1)" }}>
        <div style={{ maxWidth: 1060, margin: "0 auto" }}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 32, flexWrap: "wrap", gap: 16 }}
          >
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:8, margin:"0 0 12px" }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <span style={{ fontSize:11, fontWeight:700, color:"#C47A2E", letterSpacing:"0.12em", textTransform:"uppercase" }}>Party Places</span>
              </div>
              <h2 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1.9rem,3.5vw,2.8rem)", fontWeight: 600, color: "#1C0E04", letterSpacing: "-0.01em", lineHeight: 1.1, margin: "0 0 10px" }}>
                Private venues for<br/>your next celebration
              </h2>
              <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: 0, lineHeight: 1.7, maxWidth: 400 }}>
                Villas, farmhouses &amp; terraces across Delhi NCR — bookable with your Tendr vendors included.
              </p>
            </div>
            <button
              onClick={() => navigate("/party-places")}
              style={{ padding: "11px 22px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", whiteSpace: "nowrap", flexShrink: 0, boxShadow: "0 4px 14px rgba(196,122,46,0.28)" }}
            >
              Browse All Venues →
            </button>
          </motion.div>

          {/* 3-col grid: 1 featured wide + 2 standard */}
          <motion.div
            className="party-places-grid"
            initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.1 }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
            style={{ display: "grid", gridTemplateColumns: "1.45fr 1fr 1fr", gap: 16 }}
          >
            {/* Featured card */}
            <motion.div
              className="pp-featured"
              variants={{ hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 280, damping: 26 } } }}
              onClick={() => navigate(`/party-places/${PARTY_PLACES[0].id}`)}
              style={{ borderRadius: 16, overflow: "hidden", cursor: "pointer", position: "relative", minHeight: 340 }}
              whileHover={{ scale: 1.012, transition: { type: "spring", stiffness: 340, damping: 28 } }}
            >
              <img src={PARTY_PLACES[0].coverPhoto} alt={PARTY_PLACES[0].name} loading="lazy"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", position: "absolute", inset: 0 }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(28,14,4,0.85) 0%, rgba(28,14,4,0.1) 55%, transparent 100%)" }} />
              {/* Top badges */}
              <div style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ background: "rgba(28,14,4,0.55)", backdropFilter: "blur(8px)", borderRadius: 100, padding: "4px 12px" }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: "#fff", textTransform: "capitalize" }}>{PARTY_PLACES[0].type}</span>
                </div>
                {PARTY_PLACES[0].rating >= 4.8 && (
                  <div style={{ background: "rgba(196,122,46,0.9)", borderRadius: 100, padding: "4px 10px", display: "flex", alignItems: "center", gap: 4 }}>
                    <Star size={9} fill="#fff" color="#fff" />
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: "#fff" }}>{PARTY_PLACES[0].rating}</span>
                  </div>
                )}
              </div>
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "24px 22px" }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: "#fff", marginBottom: 5, lineHeight: 1.25 }}>{PARTY_PLACES[0].name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>{PARTY_PLACES[0].location}</span>
                  <span style={{ width: 3, height: 3, borderRadius: "50%", background: "rgba(255,255,255,0.3)" }} />
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>up to {PARTY_PLACES[0].maxGuests} guests</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "#CCAB4A" }}>from ₹{PARTY_PLACES[0].roomPrice.toLocaleString("en-IN")}</div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.5)", background: "rgba(255,255,255,0.08)", borderRadius: 8, padding: "4px 10px", border: "1px solid rgba(255,255,255,0.12)" }}>View Details →</div>
                </div>
              </div>
            </motion.div>

            {/* Two standard cards */}
            {PARTY_PLACES.slice(1, 3).map((place) => (
              <motion.div
                key={place.id}
                variants={{ hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 280, damping: 26 } } }}
                onClick={() => navigate(`/party-places/${place.id}`)}
                style={{ borderRadius: 16, overflow: "hidden", background: "#fff", cursor: "pointer", boxShadow: "0 4px 16px rgba(139,69,19,0.09)", display: "flex", flexDirection: "column" }}
                whileHover={{ y: -4, boxShadow: "0 10px 28px rgba(139,69,19,0.14)", transition: { type: "spring", stiffness: 340, damping: 26 } }}
              >
                <div style={{ position: "relative", paddingBottom: "58%", flexShrink: 0 }}>
                  <img src={place.coverPhoto} alt={place.name} loading="lazy"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(28,14,4,0.45) 0%, transparent 55%)" }} />
                  <div style={{ position: "absolute", top: 12, left: 12, right: 12, display: "flex", justifyContent: "space-between" }}>
                    <div style={{ background: "rgba(28,14,4,0.55)", backdropFilter: "blur(6px)", borderRadius: 100, padding: "3px 10px" }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", textTransform: "capitalize" }}>{place.type}</span>
                    </div>
                    {place.rating >= 4.8 && (
                      <div style={{ background: "rgba(196,122,46,0.9)", borderRadius: 100, padding: "3px 9px", display: "flex", alignItems: "center", gap: 3 }}>
                        <Star size={9} fill="#fff" color="#fff" />
                        <span style={{ fontSize: 10, fontWeight: 700, color: "#fff" }}>{place.rating}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ padding: "14px 16px 18px", flex: 1, display: "flex", flexDirection: "column" }}>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: "#1C0E04", marginBottom: 4, lineHeight: 1.25 }}>{place.name}</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                    <span>{place.location}</span>
                    <span style={{ width: 2, height: 2, borderRadius: "50%", background: "#C4B09A" }} />
                    <span>≤ {place.maxGuests} guests</span>
                  </div>
                  <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#C47A2E" }}>from ₹{place.roomPrice.toLocaleString("en-IN")}</div>
                    <div style={{ fontSize: 10.5, fontWeight: 600, color: "#C47A2E", opacity: 0.7 }}>View →</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
          <style>{`
            .pp-featured { min-height: 340px !important; }
            @media (max-width: 768px) {
              .party-places-grid { grid-template-columns: 1fr 1fr !important; }
              .pp-featured { grid-column: span 2 !important; min-height: 260px !important; }
            }
            @media (max-width: 540px) {
              .party-places-grid { display: flex !important; overflow-x: auto !important; scroll-snap-type: x mandatory !important; gap: 14px !important; padding-bottom: 12px !important; margin: 0 -24px !important; padding-left: 24px !important; scrollbar-width: none; grid-template-rows: unset !important; }
              .party-places-grid::-webkit-scrollbar { display: none; }
              .pp-featured { grid-column: unset !important; flex: 0 0 78% !important; scroll-snap-align: start !important; min-height: 300px !important; }
              .party-places-grid > div:not(.pp-featured) { flex: 0 0 68% !important; scroll-snap-align: start !important; }
            }
          `}</style>
        </div>
      </section>
      )}

      {/* ── Tips by Tendr ── */}
      <TipsByTendrSection />

      {/* Become a Partner — vendor strip */}
      <section style={{ background: "#1C0E04", padding: "28px 28px 30px", fontFamily: "'Outfit', sans-serif", position: "relative", overflow: "hidden" }}>
        <style>{`
          @keyframes vt { from { transform: translateX(0); } to { transform: translateX(-50%); } }
          .vd-ticker { display: flex; gap: 8px; width: max-content; animation: vt 26s linear infinite; }
          .vd-ticker:hover { animation-play-state: paused; }
          .vend-inner { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
          .vend-left { flex-shrink: 0; max-width: 250px; }
          @media (max-width: 767px) {
            .vend-inner { flex-direction: column; align-items: flex-start; gap: 14px; }
            .vend-left { max-width: 100%; }
            .vend-ticker-wrap { width: 100%; }
          }
        `}</style>

        {/* SVG film-grain */}
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 0 }} aria-hidden="true">
          <filter id="vend-grain"><feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="4" stitchTiles="stitch" /></filter>
          <rect width="100%" height="100%" filter="url(#vend-grain)" opacity="0.052" />
        </svg>
        {/* Diagonal stripe texture */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(45deg, transparent, transparent 20px, rgba(204,171,74,0.022) 20px, rgba(204,171,74,0.022) 21px)", pointerEvents: "none", zIndex: 0 }} />
        {/* Amber glows — balanced both sides */}
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0,
          backgroundImage: "radial-gradient(ellipse 60% 130% at 2% 50%, rgba(196,122,46,0.24), transparent), radial-gradient(ellipse 50% 110% at 98% 50%, rgba(204,171,74,0.16), transparent), radial-gradient(ellipse 45% 35% at 50% 110%, rgba(196,122,46,0.08), transparent)"
        }} />
        {/* Top & bottom hairlines */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: "linear-gradient(to right, transparent 0%, rgba(204,171,74,0.42) 25%, rgba(204,171,74,0.42) 75%, transparent 100%)", zIndex: 1 }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 1, background: "linear-gradient(to right, transparent 0%, rgba(204,171,74,0.2) 25%, rgba(204,171,74,0.2) 75%, transparent 100%)", zIndex: 1 }} />
        {/* Oversized italic serif watermark — distinct from other sections */}
        <div aria-hidden style={{ position: "absolute", left: -30, top: "50%", transform: "translateY(-50%)", fontSize: "clamp(10rem,28vw,18rem)", fontFamily: "'Cormorant Garamond',Georgia,serif", fontWeight: 800, fontStyle: "italic", color: "rgba(196,122,46,0.03)", lineHeight: 1, userSelect: "none", pointerEvents: "none", zIndex: 0, letterSpacing: "-0.04em" }}>V</div>

        <div className="vend-inner" style={{ maxWidth: 1100, margin: "0 auto", position: "relative", zIndex: 2 }}>

          {/* Left: badge + headlines */}
          <div className="vend-left">
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#22c55e", display: "inline-block", boxShadow: "0 0 0 3px rgba(34,197,94,0.22), 0 0 10px rgba(34,197,94,0.38)" }} />
              <span style={{ fontSize: 10, fontWeight: 800, color: "#CCAB4A", letterSpacing: "0.16em", textTransform: "uppercase" }}>For Event Professionals</span>
            </div>
            <p style={{ margin: "0 0 5px", fontSize: 18, fontWeight: 800, color: "#FFF8EC", letterSpacing: "-0.02em", lineHeight: 1.15 }}>
              Are you an event professional?
            </p>
            <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,248,236,0.46)", lineHeight: 1.5 }}>
              Join Tendr any way you like.
            </p>
          </div>

          {/* Centre: scrolling ticker */}
          <div className="vend-ticker-wrap" style={{ flex: 1, overflow: "hidden", maskImage: "linear-gradient(to right,transparent,black 8%,black 92%,transparent)", WebkitMaskImage: "linear-gradient(to right,transparent,black 8%,black 92%,transparent)", minWidth: 0 }}>
            <div className="vd-ticker">
              {[...["DJ", "Emcee", "Photographer", "Decorator", "Caterer", "Band", "Videographer", "Florist", "Anchor", "Makeup Artist", "Event Planner", "Dhol Player"], ...["DJ", "Emcee", "Photographer", "Decorator", "Caterer", "Band", "Videographer", "Florist", "Anchor", "Makeup Artist", "Event Planner", "Dhol Player"]].map((t, i) => (
                <span key={i} style={{ flexShrink: 0, fontSize: 12, fontWeight: 600, color: "#CCAB4A", background: "rgba(204,171,74,0.07)", border: "1px solid rgba(204,171,74,0.2)", borderRadius: 100, padding: "8px 18px", whiteSpace: "nowrap" }}>{t}</span>
              ))}
            </div>
          </div>

          {/* Right: CTAs */}
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <button
              onClick={() => navigate("/for-vendors")}
              style={{ padding: "11px 22px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "'Outfit',sans-serif", cursor: "pointer", whiteSpace: "nowrap", boxShadow: "0 0 22px rgba(196,122,46,0.38)" }}
            >
              Join Tendr →
            </button>
            <button
              onClick={() => navigate("/vendor/login")}
              style={{ padding: "11px 16px", borderRadius: 10, border: "1px solid rgba(255,248,236,0.13)", background: "rgba(255,255,255,0.04)", color: "rgba(255,248,236,0.52)", fontSize: 13, fontWeight: 500, fontFamily: "'Outfit',sans-serif", cursor: "pointer", whiteSpace: "nowrap" }}
            >
              Log in
            </button>
          </div>

        </div>
      </section>

      {/* ── FAQ ── */}
      <FaqSection />

      {/* Footer */}
      <Footer />

      <ChatNudge />

      {/* ── Fun Activity detail modal ── */}
      {faModal && (
        <>
          <div onClick={() => setFaModal(null)} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.46)", backdropFilter: "blur(3px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 2001, width: "min(92vw,440px)", maxHeight: "82vh", borderRadius: 22, background: "#FFFCF5", boxShadow: "0 24px 72px rgba(44,26,14,0.28)", overflow: "hidden", fontFamily: "'Outfit',sans-serif", display: "flex", flexDirection: "column" }}>
            {/* Gradient photo header — fixed, not scrollable */}
            <div style={{ background: "linear-gradient(135deg,#FFF3E0,#FFE0B2)", padding: "32px 24px 24px", position: "relative", textAlign: "center", flexShrink: 0 }}>
              <div style={{ fontSize: 64, lineHeight: 1, marginBottom: 12 }}>{faModal.emoji}</div>
              <h3 style={{ fontSize: 20, fontWeight: 900, color: "#2C1A0E", margin: "0 0 4px", lineHeight: 1.2 }}>{faModal.name}</h3>
              <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
                <span style={{ fontSize: 15, fontWeight: 800, color: "#C47A2E" }}>₹{faModal.price.toLocaleString()}{faModal.perUnit ? <span style={{ fontSize: 11, fontWeight: 500 }}> /{faModal.unitLabel}</span> : ""}</span>
                {faModal.duration && <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", alignSelf: "center" }}>· {faModal.duration}</span>}
                {faModal.guests && <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", alignSelf: "center" }}>· {faModal.guests}</span>}
              </div>
              <button onClick={() => setFaModal(null)} className="tap-target" style={{ position: "absolute", top: 12, right: 14, width: 30, height: 30, borderRadius: "50%", background: "rgba(44,26,14,0.12)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#2C1A0E" }}><X size={14} /></button>
            </div>
            {/* Scrollable body */}
            <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px 8px" }}>
              <p style={{ fontSize: 13.5, color: "#4A2810", lineHeight: 1.65, margin: "0 0 16px" }}>{faModal.desc}</p>
              {faModal.includes?.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>What's Included</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {faModal.includes.map((item, idx) => (
                      <span key={idx} style={{ fontSize: 11.5, background: "rgba(196,122,46,0.08)", color: "#2C1A0E", borderRadius: 100, padding: "3px 10px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}><Check size={11} /> {item}</span>
                    ))}
                  </div>
                </div>
              )}
              {faModal.perfectFor?.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#2C1A0E", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Perfect For</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {faModal.perfectFor.map((p, idx) => (
                      <span key={idx} style={{ fontSize: 12, color: "#6B3A1F", background: "rgba(196,122,46,0.08)", borderRadius: 100, padding: "4px 11px", fontFamily: "'Outfit',sans-serif" }}>✨ {p}</span>
                    ))}
                  </div>
                </div>
              )}
              {faModal.tags?.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {faModal.tags.map((t, idx) => (
                    <span key={idx} style={{ fontSize: 10, color: "#C47A2E", background: "rgba(196,122,46,0.12)", padding: "2px 8px", borderRadius: 100, fontWeight: 700 }}>#{t}</span>
                  ))}
                </div>
              )}
            </div>
            {/* Sticky footer — Save to Cart always visible */}
            <div style={{ flexShrink: 0, padding: "12px 24px 20px", borderTop: "1px solid rgba(196,122,46,0.12)", background: "#FFFCF5" }}>
              <button
                className="fa-cov-view-btn"
                onClick={() => {
                  dispatch(addActivity({ id: faModal.id, name: faModal.name, emoji: faModal.emoji, price: faModal.price, perUnit: faModal.perUnit, unitLabel: faModal.unitLabel }));
                  syncCartToBackend(localStorage.getItem('tendr_token'), 'fun-activities');
                  setFaModal(null);
                }}
                style={{ width: "100%", padding: "13px", borderRadius: 14, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "'Outfit',sans-serif", boxShadow: "0 4px 16px rgba(196,122,46,0.35)", letterSpacing: "0.01em" }}>
                🛒 Save to Cart
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Occasion Planner Modal ── */}
      {plannerOccasion !== null && (
        <OccasionPlanner
          initialOccasion={plannerOccasion || null}
          onClose={() => setPlannerOccasion(null)}
        />
      )}


      {/* ── Plan an Occasion Flow ── */}
      {occasionFlow && (() => {
        const f = "'Outfit', sans-serif";
        const ser = "'Cormorant Garamond', Georgia, serif";
        const CHAMP = "#C4973A";

        const FLOW_GROUPS = [
          { label: "PERSONAL", desc: "Celebrate life's beautiful moments", icon: "gift", ids: ["baby-shower","newborn-welcome","naming-ceremony","birthday-party","housewarming","bachelorette","kitty-party","get-together","diwali-party","holi-party","navratri-garba"] },
          { label: "MILESTONES", desc: "Mark your important achievements", icon: "flag", ids: ["first-birthday","anniversary","graduation","farewell","retirement"] },
        ];
        const BUSINESS_IDS = ["office-party"];

        const searchTrim = occasionSearch.trim().toLowerCase();
        const filtered = OCCASIONS.filter(o =>
          !searchTrim ||
          o.name.toLowerCase().includes(searchTrim) ||
          (o.localName || "").toLowerCase().includes(searchTrim)
        );

        const closeFlow = () => { setOccasionFlow(null); setOccasionSearch(""); };

        // An in-progress OccasionDetail wizard leaves a `tendr-plan-<slug>`
        // draft with `step > 0` — the same signal PlanSummaryModal's
        // floating "In Planning…" button already uses to resume. Surface it
        // here too so re-opening "Plan an Occasion" offers Continue/Start
        // New instead of silently dropping back into a fresh picker.
        let draftOcc = null;
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith("tendr-plan-")) {
              const d = JSON.parse(localStorage.getItem(k) || "null");
              if (d && d.step > 0) {
                const occ = OCCASIONS.find(o => o.id === k.replace("tendr-plan-", ""));
                if (occ) { draftOcc = occ; break; }
              }
            }
          }
        } catch {}

        const pickOcc = (o) => {
          closeFlow();
          const hub = HUB_ROUTES[o.id];
          setOccModal({ label: o.name, slug: o.id, hub: hub || null, icon: o.icon || "🎉", color: o.color || CHAMP, step: hub ? 1 : 2 });
        };

        const renderRow = (occ, num) => (
          <button
            key={occ.id}
            className="occ-flow-row"
            onClick={() => pickOcc(occ)}
          >
            {num != null && (
              <span className="occ-num">{String(num).padStart(2, "0")}</span>
            )}
            <span className="occ-name-wrap">
              <span className="occ-name">{occ.name}</span>
              {occ.localName && <span className="occ-hinglish">{occ.localName}</span>}
            </span>
            <span className="occ-flow-arr">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>
        );

        // Portal straight to document.body — the router's page-transition wrapper
        // keeps a permanent transform/will-change on <Outlet/>'s container, which
        // turns any position:fixed descendant's containing block into that full
        // page (not the viewport). On a tall page like this one, a "fixed,
        // top:50%" modal then centers on the page's total height instead of what's
        // actually visible, landing far off-screen from true center once scrolled.
        return createPortal(
          <>
            <style>{`
              .occ-flow-row {
                display: flex; align-items: center; gap: 16px;
                width: 100%; padding: 16px 4px;
                border: none;
                border-bottom: 1px solid rgba(0,0,0,0.06);
                background: transparent; cursor: pointer;
                font-family: ${f}; font-size: 15px; font-weight: 600;
                color: #2C1A0E; text-align: left;
                transition: background 0.14s;
              }
              .occ-flow-row:last-child { border-bottom: none; }
              .occ-flow-row:hover { background: rgba(196,122,46,0.05); border-radius: 8px; }
              .occ-num {
                font-family: ${ser}; font-size: 12px; font-weight: 500;
                color: ${CHAMP}; flex-shrink: 0; min-width: 24px;
                letter-spacing: 0.03em; line-height: 1;
              }
              .occ-name-wrap { flex: 1; display: flex; flex-direction: column; gap: 1px; }
              .occ-name { line-height: 1.3; }
              .occ-hinglish {
                font-size: 11px; font-weight: 400; color: transparent;
                transition: color 0.14s; font-family: ${f};
              }
              .occ-flow-row:hover .occ-hinglish { color: rgba(196,122,46,0.55); }
              .occ-flow-arr {
                color: rgba(44,26,14,0.3); flex-shrink: 0;
                transition: color 0.14s;
              }
              .occ-flow-row:hover .occ-flow-arr { color: ${CHAMP}; }
              .occ-flow-body::-webkit-scrollbar { display: none; }
              @media (max-width: 620px) {
                .occ-flow-columns { flex-direction: column !important; }
                .occ-flow-col { padding: 0 18px 16px !important; border-right: none !important; border-bottom: 1px solid rgba(0,0,0,0.07); }
                .occ-flow-col:last-child { border-bottom: none; }
                .occ-flow-or-circle { display: none; }
                .occ-flow-business { padding: 0 18px 24px !important; }
                .occ-flow-row { padding: 12px 4px !important; font-size: 13.5px !important; gap: 12px !important; }
                .occ-num { font-size: 11px !important; min-width: 20px !important; }
                .occ-flow-header { padding: 18px 18px 14px !important; }
                .occ-flow-eyebrow { font-size: 9.5px !important; margin-bottom: 4px !important; }
                .occ-flow-title { font-size: 1.35rem !important; margin-bottom: 10px !important; }
                .occ-flow-search-bar { padding: 0 14px !important; }
                .occ-flow-search-input { padding: 9px 0 !important; }
                .occ-roomcode-footer { padding: 10px 18px 11px !important; }
                .occ-roomcode-label { font-size: 9px !important; margin-bottom: 5px !important; }
                .occ-roomcode-input { padding: 9px 11px !important; min-height: 42px !important; }
                .occ-roomcode-btn { padding: 9px 16px !important; min-height: 42px !important; font-size: 13px !important; }
              }
            `}</style>

            {/* Backdrop */}
            <div
              onClick={closeFlow}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 9000 }}
            />

            {/* Modal */}
            <div style={{
              position: "fixed", top: "50%", left: "50%",
              transform: "translate(-50%,-50%)",
              zIndex: 9001, width: "min(96vw, 820px)",
              maxHeight: "80dvh",
              background: "#FFFFFF",
              borderRadius: 18,
              border: "1px solid rgba(196,122,46,0.12)",
              display: "flex", flexDirection: "column",
              boxShadow: "0 24px 80px rgba(0,0,0,0.22)",
              overflow: "hidden",
              position: "fixed",
            }}>
              {/* Header */}
              <div className="occ-flow-header" style={{ padding: "28px 32px 22px", borderBottom: "1px solid rgba(0,0,0,0.07)", flexShrink: 0, position: "relative" }}>
                <button
                  className="tap-target"
                  onClick={closeFlow}
                  style={{ position: "absolute", top: 22, right: 22, width: 32, height: 32, borderRadius: "50%", background: "rgba(44,26,14,0.06)", border: "1px solid rgba(44,26,14,0.08)", color: "rgba(44,26,14,0.55)", lineHeight: 1, cursor: "pointer", fontFamily: f, display: "flex", alignItems: "center", justifyContent: "center" }}
                ><X size={16} /></button>
                <p className="occ-flow-eyebrow" style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.18em", margin: "0 0 6px", fontFamily: f }}>PLAN AN OCCASION</p>
                <h2 className="occ-flow-title" style={{ fontFamily: ser, fontSize: "clamp(1.5rem,5vw,2.2rem)", fontWeight: 700, color: "#2C1A0E", margin: "0 0 16px", lineHeight: 1.1 }}>What are you planning?</h2>

                {draftOcc && !draftBannerDismissed && (
                  <div style={{ background: "rgba(196,122,46,0.08)", border: "1.5px solid rgba(196,122,46,0.25)", borderRadius: 14, padding: "14px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 24, flexShrink: 0 }}>{draftOcc.icon || "📋"}</span>
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: "#2C1A0E", fontFamily: f }}>You have a plan in progress</div>
                      <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", fontFamily: f }}>{draftOcc.name} — pick up where you left off, or start something new below.</div>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                      <button
                        onClick={() => { closeFlow(); navigate(`/occasions/${draftOcc.id}`); }}
                        style={{ padding: "9px 16px", borderRadius: 10, border: "none", background: "#C47A2E", color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: f, whiteSpace: "nowrap" }}
                      >Continue →</button>
                      <button
                        onClick={() => setDraftBannerDismissed(true)}
                        style={{ padding: "9px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: f, whiteSpace: "nowrap" }}
                      >Start New</button>
                    </div>
                  </div>
                )}

                {/* Search */}
                <div className="occ-flow-search-bar" style={{ display: "flex", alignItems: "center", gap: 10, background: "#F8F5F0", border: "1.5px solid rgba(0,0,0,0.1)", borderRadius: 100, padding: "0 20px" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(107, 58, 31, 0.7)" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  <input
                    className="occ-flow-search-input"
                    value={occasionSearch}
                    onChange={e => setOccasionSearch(e.target.value)}
                    placeholder="Search occasions…"
                    style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontSize: 14, fontFamily: f, color: "#2C1A0E", padding: "13px 0" }}
                  />
                  {occasionSearch && (
                    <button onClick={() => setOccasionSearch("")} style={{ background: "none", border: "none", color: "rgba(44,26,14,0.35)", cursor: "pointer", padding: 0, lineHeight: 1, display: "flex" }}><X size={18} /></button>
                  )}
                </div>
              </div>

              {/* Body */}
              <div className="occ-flow-body" style={{ overflowY: "auto", flex: 1, scrollbarWidth: "none", paddingBottom: 80 }}>
                {searchTrim ? (
                  /* Search results: flat numbered list */
                  <div style={{ padding: "0 26px 24px" }}>
                    {filtered.length === 0 ? (
                      <p style={{ color: "rgba(44,26,14,0.36)", fontSize: 13.5, fontFamily: f, padding: "20px 0", margin: 0 }}>No occasions found.</p>
                    ) : (
                      filtered.map((o, i) => renderRow(o, i + 1))
                    )}
                  </div>
                ) : (
                  /* Two-column directory */
                  <>
                    <div className="occ-flow-columns" style={{ display: "flex", position: "relative" }}>
                      {FLOW_GROUPS.map((group, gi) => (
                        <div key={group.label} className="occ-flow-col" style={{ flex: 1, padding: "0 32px 28px", borderRight: gi === 0 ? "1px solid rgba(0,0,0,0.07)" : "none" }}>
                          {/* Category header with icon */}
                          <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "22px 0 18px" }}>
                            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#F5F0E8", border: "1.5px solid rgba(196,122,46,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              {group.icon === "gift" ? (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/>
                                  <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>
                                </svg>
                              ) : (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>
                                </svg>
                              )}
                            </div>
                            <div>
                              <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.18em", color: "#2C1A0E", margin: 0, fontFamily: f, borderBottom: "2px solid #2C1A0E", paddingBottom: 2, display: "inline-block" }}>{group.label}</p>
                              <p style={{ fontSize: 12, fontStyle: "italic", color: "rgba(44,26,14,0.45)", margin: "4px 0 0", fontFamily: ser, fontWeight: 400 }}>{group.desc}</p>
                            </div>
                          </div>
                          {group.ids.map((id, rowIdx) => {
                            const occ = OCCASIONS.find(o => o.id === id);
                            return occ ? renderRow(occ, rowIdx + 1) : null;
                          })}
                        </div>
                      ))}
                      {/* OR circle centered on divider line */}
                      <div className="occ-flow-or-circle" style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 34, height: 34, borderRadius: "50%", background: "#fff", border: "1px solid rgba(0,0,0,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: "rgba(44,26,14,0.45)", letterSpacing: "0.06em", fontFamily: f, zIndex: 2, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>OR</div>
                    </div>

                    {/* Business — full width with centered divider label */}
                    <div className="occ-flow-business" style={{ padding: "0 32px 32px", position: "relative" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "4px 0 14px" }}>
                        <div style={{ flex: 1, height: 1, background: "rgba(0,0,0,0.07)" }} />
                        <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(44,26,14,0.4)", textTransform: "uppercase", letterSpacing: "0.22em", fontFamily: f }}>BUSINESS</span>
                        <div style={{ flex: 1, height: 1, background: "rgba(0,0,0,0.07)" }} />
                      </div>
                      {BUSINESS_IDS.map(id => {
                        const occ = OCCASIONS.find(o => o.id === id);
                        return occ ? renderRow(occ) : null;
                      })}
                      {/* Champagne SVG decoration */}
                      <div style={{ position: "absolute", bottom: 8, right: 24, pointerEvents: "none", userSelect: "none" }}>
                        <svg width="88" height="100" viewBox="0 0 88 100" fill="none" stroke="#C4973A" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.28 }}>
                          <path d="M44 2v3M42.5 3.5h3M41 1.5l1 1M47 1.5l-1 1M41 6.5l1-1M47 6.5l-1-1"/>
                          <path d="M22 10v2.5M20.8 11.3h2.5M20 9.5l.8.8M24 9.5l-.8.8M20 14l.8-.8M24 14l-.8-.8"/>
                          <path d="M67 8v2.5M65.8 9.3h2.5M65 7.5l.8.8M69 7.5l-.8.8M65 12l.8-.8M69 12l-.8-.8"/>
                          <g transform="rotate(-12 30 72)">
                            <path d="M18 18 C18 18 14 46 20 52 L40 52 C46 46 42 18 42 18 Z"/>
                            <line x1="30" y1="52" x2="30" y2="78"/>
                            <line x1="22" y1="78" x2="38" y2="78"/>
                          </g>
                          <g transform="rotate(12 58 72)">
                            <path d="M46 18 C46 18 42 46 48 52 L68 52 C74 46 70 18 70 18 Z"/>
                            <line x1="58" y1="52" x2="58" y2="78"/>
                            <line x1="50" y1="78" x2="66" y2="78"/>
                          </g>
                        </svg>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Sticky join-room footer */}
              <div className="occ-roomcode-footer" style={{ position:"sticky", bottom:0, background:"#FFFFFF", borderTop:"1px solid rgba(0,0,0,0.07)", padding:"12px 24px 14px", paddingBottom:"max(14px,env(safe-area-inset-bottom,14px))", flexShrink:0 }}>
                <div className="occ-roomcode-label" style={{ fontSize:10, fontWeight:700, color:"#C47A2E", textTransform:"uppercase", letterSpacing:"0.14em", marginBottom:7, display:"flex", alignItems:"center", gap:5 }}><PartyPopper size={11} /> Already have a room code?</div>
                <div style={{ display:"flex", gap:8 }}>
                  <input
                    className="occ-roomcode-input"
                    value={roomCodeInput}
                    onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6))}
                    onKeyDown={e => e.key === "Enter" && roomCodeInput.length === 6 && (navigate(`/join-room?code=${roomCodeInput}`), closeFlow())}
                    placeholder="ABC123"
                    maxLength={6}
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    style={{ flex:1, padding:"12px 14px", borderRadius:12, border:`1.5px solid ${roomCodeInput.length===6?"#C47A2E80":"rgba(0,0,0,0.12)"}`, background:"#F8F5F0", color:"#2C1A0E", fontSize:16, fontWeight:800, outline:"none", letterSpacing:"0.20em", fontFamily:"'Outfit',sans-serif", textTransform:"uppercase", transition:"border-color 0.18s, box-shadow 0.18s", WebkitAppearance:"none", appearance:"none", boxShadow:roomCodeInput.length===6?"0 0 0 3px rgba(196,122,46,0.15)":"none", minHeight:48, boxSizing:"border-box" }}
                  />
                  <button
                    className="occ-roomcode-btn"
                    onClick={() => { if (roomCodeInput.length === 6) { navigate(`/join-room?code=${roomCodeInput}`); closeFlow(); } }}
                    disabled={roomCodeInput.length < 6}
                    style={{ padding:"12px 20px", borderRadius:12, border:"none", background:roomCodeInput.length===6?"#C47A2E":"rgba(0,0,0,0.07)", color:roomCodeInput.length===6?"#fff":"rgba(44,26,14,0.30)", fontSize:14, fontWeight:700, cursor:roomCodeInput.length===6?"pointer":"default", transition:"all 0.18s", whiteSpace:"nowrap", WebkitTapHighlightColor:"transparent", touchAction:"manipulation", minHeight:48, flexShrink:0 }}
                  >Join →</button>
                </div>
              </div>
            </div>
          </>,
          document.body
        );
      })()}

      {/* ── Occasion Strip: two-step modal ── */}
      {occModal && (()=>{
        const f="'Outfit',sans-serif";
        const ser="'Cormorant Garamond',Georgia,serif";
        const g="#C47A2E";
        const step=occModal.step||1;
        return createPortal(
          <div
            style={{position:"fixed",inset:0,zIndex:3000,background:"rgba(8,4,0,0.7)",backdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}
            onClick={()=>setOccModal(null)}
          >
            <style>{`
              @keyframes occm-in{from{opacity:0;transform:scale(0.92) translateY(16px)}to{opacity:1;transform:scale(1) translateY(0)}}
              @keyframes occm-slide{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}
            `}</style>
            <div
              style={{background:"#FDFAF5",borderRadius:28,overflow:"hidden",maxWidth:380,width:"100%",boxShadow:"0 36px 90px rgba(28,9,0,0.38)",animation:"occm-in 0.26s cubic-bezier(0.22,1,0.36,1)"}}
              onClick={e=>e.stopPropagation()}
            >
              {/* emoji + name header */}
              <div style={{background:`linear-gradient(135deg,${occModal.color||"#C47A2E"}18 0%,${occModal.color||"#C47A2E"}08 100%)`,borderBottom:`1px solid ${occModal.color||"#C47A2E"}22`,padding:"24px 20px 20px",textAlign:"center",position:"relative"}}>
                {step===2&&occModal.hub&&(
                  <button onClick={()=>setOccModal(m=>({...m,step:1}))} style={{position:"absolute",top:14,left:14,background:"rgba(28,9,0,0.08)",border:"none",color:"rgba(28,9,0,0.45)",fontSize:11,fontWeight:600,borderRadius:100,padding:"4px 12px",cursor:"pointer",fontFamily:f}}>← Back</button>
                )}
                <div style={{fontSize:48,lineHeight:1,marginBottom:10}}>{occModal.icon||"🎉"}</div>
                <p style={{fontSize:10,color:occModal.color||"#C47A2E",fontWeight:700,letterSpacing:"0.14em",textTransform:"uppercase",margin:"0 0 4px",fontFamily:f}}>{step===1?"Choose":"How to plan"}</p>
                <p style={{fontFamily:ser,fontSize:22,fontWeight:500,color:"#1C0900",margin:0,lineHeight:1.15}}>{occModal.label}</p>
              </div>

              <div style={{padding:"20px 20px 24px",animation:"occm-slide 0.2s ease both"}}>
                {step===1&&(
                  <div style={{display:"flex",flexDirection:"column",gap:9}}>
                    {/* Party Hub */}
                    {occModal.hub&&(<button
                      onClick={()=>{setOccModal(null);navigate(occModal.hub);}}
                      style={{display:"flex",alignItems:"center",gap:14,padding:"15px 16px",borderRadius:16,border:"none",background:"#1C0900",cursor:"pointer",textAlign:"left",fontFamily:f,transition:"opacity 0.14s"}}
                      onMouseEnter={e=>e.currentTarget.style.opacity="0.88"}
                      onMouseLeave={e=>e.currentTarget.style.opacity="1"}
                    >
                      <div style={{width:42,height:42,borderRadius:13,background:"rgba(255,255,255,0.1)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,color:"#fff"}}><Gamepad2 size={20} /></div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:15,fontWeight:700,color:"#fff",marginBottom:2}}>Party Hub</div>
                        <div style={{fontSize:11.5,color:"rgba(255,255,255,0.5)",lineHeight:1.4}}>Games, tools & activities</div>
                      </div>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                    </button>)}
                    {/* Plan the Party */}
                    <button
                      onClick={()=>setOccModal(m=>({...m,step:2}))}
                      style={{display:"flex",alignItems:"center",gap:14,padding:"15px 16px",borderRadius:16,border:`1.5px solid rgba(196,122,46,0.2)`,background:"rgba(196,122,46,0.04)",cursor:"pointer",textAlign:"left",fontFamily:f,transition:"all 0.16s"}}
                      onMouseEnter={e=>{e.currentTarget.style.background="rgba(196,122,46,0.09)";e.currentTarget.style.borderColor="#C47A2E";}}
                      onMouseLeave={e=>{e.currentTarget.style.background="rgba(196,122,46,0.04)";e.currentTarget.style.borderColor="rgba(196,122,46,0.2)";}}
                    >
                      <div style={{width:42,height:42,borderRadius:13,background:`linear-gradient(135deg,${g},#D4A848)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,boxShadow:"0 4px 12px rgba(196,122,46,0.28)",color:"#fff"}}>{_ic(<><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></>, 20)}</div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:15,fontWeight:700,color:"#1C0900",marginBottom:2}}>Plan the Party</div>
                        <div style={{fontSize:11.5,color:"rgba(28,9,0,0.5)",lineHeight:1.4}}>Vendors, timeline & full blueprint</div>
                      </div>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={g} strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                    </button>
                  </div>
                )}

                {step===2&&(
                  <div style={{display:"flex",flexDirection:"column",gap:9,animation:"occm-slide 0.2s ease both"}}>
                    {/* With Theme */}
                    <button
                      onClick={()=>{setOccModal(null);navigate(`/occasions/${occModal.slug}?planMode=with`);}}
                      style={{display:"flex",alignItems:"center",gap:14,padding:"15px 16px",borderRadius:16,border:"none",
                        background:`linear-gradient(135deg,rgba(196,122,46,0.12),rgba(196,122,46,0.04))`,
                        cursor:"pointer",textAlign:"left",fontFamily:f,transition:"transform 0.15s,box-shadow 0.15s",boxShadow:"0 2px 10px rgba(196,122,46,0.1)"}}
                      onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 8px 22px rgba(196,122,46,0.2)";}}
                      onMouseLeave={e=>{e.currentTarget.style.transform="none";e.currentTarget.style.boxShadow="0 2px 10px rgba(196,122,46,0.1)";}}
                    >
                      <div style={{width:42,height:42,borderRadius:13,background:`linear-gradient(135deg,${g},#D4A848)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,boxShadow:"0 4px 12px rgba(196,122,46,0.3)",color:"#fff"}}>{_ic(<><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10c1.1 0 2-.9 2-2v-.5c0-.28-.1-.53-.26-.74-.16-.21-.24-.47-.24-.76 0-.55.45-1 1-1h1.46c2.5 0 4.54-2.04 4.54-4.54C22 6.75 17.52 2 12 2z"/><circle cx="7.5" cy="12.5" r="1"/><circle cx="10.5" cy="8.5" r="1"/><circle cx="14.5" cy="8.5" r="1"/><circle cx="17" cy="12.5" r="1"/></>, 20)}</div>
                      <div style={{flex:1}}>
                        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}>
                          <span style={{fontSize:15,fontWeight:700,color:"#1C0900"}}>Plan with a Theme</span>
                          <span style={{fontSize:11,fontWeight:800,color:"#fff",background:g,borderRadius:100,padding:"1px 7px",letterSpacing:"0.06em",textTransform:"uppercase"}}>Best</span>
                        </div>
                        <div style={{fontSize:11.5,color:"rgba(28,9,0,0.5)",lineHeight:1.4}}>Choose a look — we tailor everything to it</div>
                      </div>
                    </button>
                    {/* Jump in */}
                    <button
                      onClick={()=>{setOccModal(null);navigate(`/occasions/${occModal.slug}?planMode=without`);}}
                      style={{display:"flex",alignItems:"center",gap:14,padding:"15px 16px",borderRadius:16,border:`1.5px solid rgba(28,9,0,0.08)`,background:"#fff",cursor:"pointer",textAlign:"left",fontFamily:f,transition:"all 0.16s"}}
                      onMouseEnter={e=>{e.currentTarget.style.borderColor="rgba(196,122,46,0.25)";e.currentTarget.style.background="rgba(196,122,46,0.03)";}}
                      onMouseLeave={e=>{e.currentTarget.style.borderColor="rgba(28,9,0,0.08)";e.currentTarget.style.background="#fff";}}
                    >
                      <div style={{width:42,height:42,borderRadius:13,background:"rgba(28,9,0,0.05)",border:"1.5px solid rgba(28,9,0,0.07)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,color:"#1C0900"}}><Zap size={20} /></div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:15,fontWeight:700,color:"#1C0900",marginBottom:2}}>Jump Straight In</div>
                        <div style={{fontSize:11.5,color:"rgba(28,9,0,0.5)",lineHeight:1.4}}>Skip theme — go directly to vendors</div>
                      </div>
                    </button>
                  </div>
                )}

                <button onClick={()=>setOccModal(null)} style={{display:"block",width:"100%",marginTop:12,padding:"9px 0",border:"none",background:"none",color:"rgba(28,9,0,0.3)",fontSize:12,cursor:"pointer",fontFamily:f}}>Cancel</button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
};

export default Home;
