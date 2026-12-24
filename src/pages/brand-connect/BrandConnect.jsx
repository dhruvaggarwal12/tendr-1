import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Sparkles, Sparkle, Store, Gift, Users, Calendar, MapPin, ArrowRight, ArrowLeft,
  ChevronDown, Check, ShieldCheck, Star, PartyPopper, Handshake, Package,
  Menu, X, Home, Compass, HelpCircle, UserRound,
} from "lucide-react";
import { BC } from "../../data/brandConnectTheme";
import { OCCASIONS } from "../../data/occasions";
import tendrLogo from "../../assets/logos/tendr-logo-secondary.png";
import dholPlayerPhoto from "../../assets/fun-activities/dhol-player.jpeg";
import gameCoordinatorPhoto from "../../assets/fun-activities/game-coordinator.jpeg";
import celebrationKitPhoto from "../../assets/ui/celebration-kit.jpeg";
import CelebrationListingForm from "./CelebrationListingForm";
import BrandRegistrationForm from "./BrandRegistrationForm";

const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";

const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

// Restrained paper-grain texture for the hero background — a fractal-noise
// filter rendered to a tiny tile and repeated, not a photo, so it stays
// crisp and cheap at any viewport size.
const GRAIN_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

// Hero periphery — soft abstract organic gradient shapes plus a faded,
// edge-cropped glimpse of a real Tendr product/gift photo on each side.
// Replaces the earlier scattered decorative icon silhouettes (gift boxes,
// bottles, flowers, ribbons), which read as playful/childish rather than
// premium editorial. Shapes use asymmetric border-radius for an organic
// (not perfectly circular) silhouette; the photo is masked with a radial
// fade so it blends into the cream background instead of sitting in a
// rectangular frame. Mobile gets the same elements, just smaller and
// pushed further off-canvas (see the clamp()s and media query below) —
// not a separate composition, to keep this simple and avoid obstructing
// the headline on narrow screens.
const HERO_BLOBS = [
  { top: "-10%", left: "-10%", size: 380, radius: "58% 42% 65% 35% / 45% 60% 40% 55%", tint: "linear-gradient(135deg, rgba(31,111,92,0.16), rgba(239,245,241,0.45))" },
  { bottom: "-14%", right: "-8%", size: 360, radius: "42% 58% 35% 65% / 55% 40% 60% 45%", tint: "linear-gradient(135deg, rgba(196,122,46,0.14), rgba(250,250,247,0.4))" },
];

// "For Brands" / "For Hosts" both point at the How It Works section and
// just pick its tab — no separate plain "How It Works" entry alongside
// them, since all three sharing one target id made every one of them
// light up together whenever that section was in view (see `active` below).
const NAV_LINKS = [
  { label: "Home", id: "bc-hero", icon: Home },
  { label: "Explore Brands", id: "bc-brands", icon: Store },
  { label: "Explore Celebrations", id: "bc-celebrations", icon: Compass },
  { label: "For Brands", id: "bc-how", tab: "brands", icon: Store, group: "how" },
  { label: "For Hosts", id: "bc-how", tab: "hosts", icon: PartyPopper, group: "how" },
  { label: "FAQs", id: "bc-faq", icon: HelpCircle },
];

const BRAND_STEPS = [
  "Register your brand",
  "Add your products — each gets its own listing",
  "Get discovered by matching celebrations, or receive recommendations",
  "Review and approve the match",
  "Prepare and deliver complimentary samples",
  "Receive activation insights and feedback",
  "Participate in future celebrations",
];

const HOST_STEPS = [
  "List your upcoming celebration",
  "Select your product preferences",
  "Discover relevant brands",
  "Submit or review collaboration requests",
  "Confirm the collaboration",
  "Receive products",
  "Celebrate and share optional feedback",
];

const BRAND_BENEFITS = [
  "Reach relevant audiences", "Introduce products in natural social settings", "Build brand awareness",
  "Enable real product experiences", "Receive direct consumer feedback", "Discover new customer segments",
  "Generate potential repeat purchases", "Access measurable activation insights",
];

const HOST_BENEFITS = [
  "Discover emerging and independent brands", "Access complimentary product sampling opportunities",
  "Enhance the guest experience with something new", "Discover products relevant to the occasion",
  "Simplify product sourcing for your celebration", "Access curated brand recommendations",
  "Coordinate everything through one platform",
];

const FAQS = [
  { q: "What is Tendr Brand Connect?", a: "A platform within Tendr that connects emerging, independent and homegrown brands with people hosting real celebrations — through complimentary product sampling." },
  { q: "How can my brand participate?", a: "Tap \"List Your Brand\" and tell us about your brand — then add every product you'd like to sample, each reviewed and matched on its own. Our team verifies every brand before anything goes live." },
  { q: "How can I list my celebration?", a: "Tap \"List Your Celebration\" and share your occasion, date and what you're open to. We'll follow up with suitable brand options." },
  { q: "What is complimentary product sampling?", a: "Brands provide products at no cost to selected celebrations in exchange for genuine product exposure and optional guest feedback — subject to approval and availability." },
  { q: "Are complimentary products guaranteed?", a: "No. Sampling depends on brand approval, product availability and fit for your specific celebration." },
  { q: "Can I select specific brands?", a: "You can express interest in a brand you like. Whether it's confirmed depends on that brand's approval and availability." },
  { q: "Who handles product delivery?", a: "Brands deliver (or hand off for collection) directly to the host, coordinated between the two with Tendr tracking the handoff and confirming it actually happened." },
  { q: "Is there any cost involved?", a: "No — Brand Connect is complimentary sampling only. There's no product cost to hosts and no paid party packs." },
  { q: "How is guest feedback collected?", a: "Through a simple QR code at the celebration — guests can share feedback voluntarily, without needing to register." },
  { q: "What happens if my celebration is cancelled?", a: "Let us know as early as possible so brands aren't dispatching products unnecessarily — we'll help you cancel or reschedule the collaboration." },
  { q: "Where is Brand Connect available?", a: "We're starting in Delhi NCR, with more cities planned as the platform grows." },
];

function IntroOverlay() {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      style={{ position: "fixed", inset: 0, zIndex: 4000, background: BC.gradient, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 14 }}
    >
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.45 }}>
        <Handshake size={40} color="#fff" strokeWidth={1.6} />
      </motion.div>
      <motion.p
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}
        style={{ color: "#fff", fontFamily: serif, fontSize: "clamp(1.3rem,3vw,1.8rem)", fontWeight: 400, margin: 0, letterSpacing: "0.01em", textAlign: "center", padding: "0 24px" }}
      >
        Connecting brands with life's celebrations.
      </motion.p>
    </motion.div>
  );
}

function BCNav({ onBack, onListBrand, onListCelebration, onSetHowTab, howTab }) {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("bc-hero");
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  useEffect(() => {
    const uniqueIds = [...new Set(NAV_LINKS.map((l) => l.id))];
    const sections = uniqueIds.map((id) => document.getElementById(id)).filter(Boolean);
    if (sections.length === 0) return;

    const visible = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.intersectionRatio);
          else visible.delete(entry.target.id);
        }
        if (visible.size === 0) return;
        const topMost = [...visible.entries()].sort((a, b) => b[1] - a[1])[0][0];
        if (topMost !== activeIdRef.current) setActiveId(topMost);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const goTo = (id, tab) => { setMobileOpen(false); if (tab) onSetHowTab?.(tab); scrollToId(id); };
  const back = onBack || (() => navigate("/"));

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 500 }}>
      {/* Row 1: back + wordmark on the left, CTAs + profile on the right */}
      <div style={{ background: "rgba(243,247,244,0.97)", backdropFilter: "blur(14px)", borderBottom: `1px solid ${BC.accentBorder}` }}>
        <div className="bc-nav-row1" style={{ maxWidth: 1280, margin: "0 auto", padding: "14px 24px", display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 20 }}>
          {/* Desktop left: logo + back-to-Tendr together — hidden below 960px, replaced by the mobile back button */}
          <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", gap: 10, justifySelf: "start" }}>
            <img src={tendrLogo} alt="Tendr" style={{ height: 26, objectFit: "contain", flexShrink: 0 }} />
            <button onClick={back}
              style={{ display: "flex", alignItems: "center", gap: 5, background: "transparent", border: "none", color: "#C47A2E", fontSize: 13, fontWeight: 700, padding: "8px 2px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
              <ArrowLeft size={14} /> Back to Tendr
            </button>
          </div>

          {/* Desktop center: "Brand Connect" wordmark alone, true-centered regardless of how wide the side groups are, bold and large — hidden below 960px */}
          <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", cursor: "pointer", justifySelf: "center" }} onClick={() => goTo("bc-hero")}>
            <span style={{ fontFamily: serif, fontSize: 24, color: BC.accent, fontWeight: 700 }}>Brand Connect</span>
          </div>

          {/* Mobile back button — shown only below 960px, sits on the left */}
          <button className="bc-mobile-back" onClick={back}
            style={{ display: "none", alignItems: "center", gap: 5, background: "transparent", border: "none", color: "#C47A2E", fontSize: 13, fontWeight: 700, padding: "8px 2px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", flexShrink: 0 }}>
            <ArrowLeft size={14} /> Back to Tendr
          </button>

          {/* Desktop right: List Your Brand / List Your Celebration / profile icon — hidden below 960px */}
          <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0, justifySelf: "end" }}>
            <button onClick={onListCelebration}
              style={{ background: "#fff", color: BC.ink, fontSize: 13, fontWeight: 700, padding: "9px 16px", borderRadius: 100, border: "1.5px solid rgba(22,40,31,0.16)", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
              List Your Celebration
            </button>
            <button onClick={onListBrand}
              style={{ background: BC.gradient, color: "#fff", fontSize: 13, fontWeight: 700, padding: "9px 16px", borderRadius: 100, border: "none", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
              List Your Brand
            </button>
            <button onClick={() => goTo("bc-activity")} aria-label="My Activity"
              style={{ width: 38, height: 38, borderRadius: "50%", background: "rgba(22,40,31,0.06)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: BC.ink, flexShrink: 0 }}>
              <UserRound size={18} />
            </button>
          </div>

          {/* Mobile right group: Brand Connect wordmark + hamburger — shown only below 960px, sits on the right */}
          <div className="bc-mobile-right" style={{ display: "none", alignItems: "center", gap: 10, marginLeft: "auto", flexShrink: 0 }}>
            <span onClick={() => goTo("bc-hero")} style={{ fontFamily: serif, fontSize: 15, color: BC.accent, fontWeight: 400, cursor: "pointer", whiteSpace: "nowrap" }}>Brand Connect</span>
            <button onClick={() => setMobileOpen((o) => !o)} aria-label="Toggle menu"
              style={{ background: "rgba(22,40,31,0.06)", border: "none", borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: BC.ink, flexShrink: 0 }}>
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: nav links, desktop only, glossy strip. "For Brands"/"For Hosts"
          share bc-how with the rest of that section's tab state, so a link
          is only treated as active when BOTH its target section is in view
          AND (for the tab pair) its own tab is the one currently selected —
          otherwise both would light up together any time bc-how is visible. */}
      <div className="bc-desktop-links" style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(233,242,237,0.6) 100%)", backdropFilter: "blur(16px) saturate(160%)", borderBottom: `1px solid ${BC.accentBorder}`, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.7)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "8px 24px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap" }}>
          {NAV_LINKS.map((l, i) => {
            const active = activeId === l.id && (!l.tab || l.tab === howTab);
            const Icon = l.icon;
            const divider = l.group === "how" && NAV_LINKS[i - 1]?.group !== "how";
            return (
              <React.Fragment key={l.label}>
                {divider && <span aria-hidden style={{ width: 1, height: 18, background: "rgba(22,40,31,0.14)", margin: "0 4px", flexShrink: 0 }} />}
                <button className="bc-nav-link" onClick={() => goTo(l.id, l.tab)}
                  style={{ display: "flex", alignItems: "center", gap: 7, background: active ? BC.accentPale : "transparent", border: "none", borderRadius: 10, color: active ? BC.accent : BC.ink, opacity: active ? 1 : 0.68, fontSize: 14, fontWeight: active ? 700 : 500, padding: "8px 13px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", transition: "background 0.15s, opacity 0.15s" }}
                >{Icon && <Icon size={15} />}{l.label}</button>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {mobileOpen && (
        <div className="bc-mobile-panel" style={{ borderTop: `1px solid ${BC.accentBorder}`, background: "#fff", padding: "10px 16px 16px", display: "flex", flexDirection: "column", gap: 2 }}>
          {NAV_LINKS.map((l) => {
            const active = activeId === l.id && (!l.tab || l.tab === howTab);
            const Icon = l.icon;
            return (
              <button key={l.label} onClick={() => goTo(l.id, l.tab)}
                style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "transparent", borderLeft: active ? `3px solid ${BC.accent}` : "3px solid transparent", borderTop: "none", borderRight: "none", borderBottom: "none", color: BC.ink, opacity: active ? 1 : 0.7, fontSize: 15, fontWeight: active ? 700 : 500, padding: "12px 9px", borderRadius: 0, cursor: "pointer", fontFamily: font }}>
                {Icon && <Icon size={17} />}{l.label}
              </button>
            );
          })}
          <button onClick={() => goTo("bc-activity")}
            style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "transparent", border: "none", borderLeft: activeId === "bc-activity" ? `3px solid ${BC.accent}` : "3px solid transparent", color: BC.ink, opacity: activeId === "bc-activity" ? 1 : 0.7, fontSize: 15, fontWeight: activeId === "bc-activity" ? 700 : 500, padding: "12px 9px", cursor: "pointer", fontFamily: font }}>
            <UserRound size={17} /> My Activity
          </button>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button onClick={() => { setMobileOpen(false); onListCelebration?.(); }}
              style={{ flex: 1, background: "#fff", color: BC.ink, fontSize: 13, fontWeight: 700, padding: "11px 0", borderRadius: 100, border: "1.5px solid rgba(22,40,31,0.16)", cursor: "pointer", fontFamily: font }}>
              List Your Celebration
            </button>
            <button onClick={() => { setMobileOpen(false); onListBrand?.(); }}
              style={{ flex: 1, background: BC.gradient, color: "#fff", fontSize: 13, fontWeight: 700, padding: "11px 0", borderRadius: 100, border: "none", cursor: "pointer", fontFamily: font }}>
              List Your Brand
            </button>
          </div>
        </div>
      )}

      <style>{`
        .bc-nav-link:hover { background: rgba(22,40,31,0.045); }
        @media (max-width: 960px) {
          .bc-desktop-links { display: none !important; }
          .bc-mobile-back { display: flex !important; }
          .bc-mobile-right { display: flex !important; }
          .bc-nav-row1 { display: flex !important; justify-content: space-between !important; }
        }
      `}</style>
    </div>
  );
}

function HeroBlob({ b }) {
  return (
    <div aria-hidden style={{ position: "absolute", top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: "clamp(180px, 30vw, " + b.size + "px)", aspectRatio: "1/1", borderRadius: b.radius, background: b.tint, pointerEvents: "none" }} />
  );
}

// A faded, edge-cropped glimpse of a real Tendr celebration-kit photo (gift
// box, ribbon, balloons) — masked with a radial fade so it reads as a soft
// peripheral presence blending into the cream ground, not a photo in a box.
function HeroPeripheralPhoto({ side }) {
  const reduceMotion = useReducedMotion();
  const mask = "radial-gradient(ellipse 60% 65% at 50% 50%, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.35) 55%, transparent 78%)";
  return (
    <motion.div
      aria-hidden
      className={`bc-hero-photo bc-hero-photo-${side}`}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9, delay: 0.2, ease: "easeOut" }}
      style={{
        position: "absolute", top: "50%", [side]: "-9%", transform: "translateY(-50%)",
        width: "clamp(160px, 24vw, 380px)", aspectRatio: "1/1",
        backgroundImage: `url(${celebrationKitPhoto})`, backgroundSize: "cover",
        backgroundPosition: side === "left" ? "22% 45%" : "78% 55%",
        WebkitMaskImage: mask, maskImage: mask,
        filter: "saturate(0.8)", pointerEvents: "none",
      }}
    />
  );
}

function Hero({ onSetHowTab }) {
  const goToHow = (tab) => { onSetHowTab?.(tab); scrollToId("bc-how"); };
  return (
    <section id="bc-hero" style={{ position: "relative", padding: "72px 24px 48px", overflow: "hidden", background: `linear-gradient(180deg, ${BC.cream} 0%, #fff 100%)` }}>
      <div aria-hidden style={{ position: "absolute", inset: 0, backgroundImage: GRAIN_BG, opacity: 0.035, mixBlendMode: "multiply", pointerEvents: "none" }} />
      {HERO_BLOBS.map((b, i) => <HeroBlob key={i} b={b} />)}
      <div aria-hidden style={{ position: "absolute", top: -120, right: -120, width: 420, height: 420, borderRadius: "50%", background: "radial-gradient(circle, rgba(31,111,92,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div aria-hidden style={{ position: "absolute", bottom: -100, left: -100, width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />
      <HeroPeripheralPhoto side="left" />
      <HeroPeripheralPhoto side="right" />
      <div style={{ maxWidth: 780, margin: "0 auto", position: "relative", textAlign: "center" }}>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, background: BC.accentPale, border: `1px solid ${BC.accentBorder}`, color: BC.accent, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", padding: "7px 18px", borderRadius: 100, marginBottom: 24 }}>
            <Sparkles size={13} /> Tendr Brand Connect
          </span>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08 }}
          style={{ fontFamily: serif, fontWeight: 400, fontSize: "clamp(2.3rem,5.4vw,3.7rem)", color: BC.ink, lineHeight: 1.12, margin: "0 0 22px", textWrap: "balance" }}>
          Where Brands Become Part of Life's Celebrations.
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.16 }}
          className="bc-text-md"
          style={{ fontSize: 17.5, color: "rgba(22,40,31,0.74)", lineHeight: 1.75, maxWidth: 600, margin: "0 auto 32px" }}>
          Connect with real people through meaningful celebrations. Discover emerging brands, experience new products and create memorable moments — through Tendr Brand Connect.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.24 }}
          style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={() => goToHow("brands")}
            style={{ background: BC.gradient, color: "#fff", fontSize: 16, fontWeight: 700, padding: "15px 30px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: font, boxShadow: "0 8px 24px rgba(31,111,92,0.28)", display: "flex", alignItems: "center", gap: 9 }}>
            <Store size={17} /> I'm a Brand
          </button>
          <button onClick={() => goToHow("hosts")}
            style={{ background: "#fff", color: BC.ink, fontSize: 16, fontWeight: 700, padding: "15px 30px", borderRadius: 12, border: "1.5px solid rgba(22,40,31,0.18)", cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", gap: 9 }}>
            <PartyPopper size={17} /> I'm Hosting a Celebration
          </button>
        </motion.div>
        <p style={{ fontSize: 13.5, color: "rgba(22,40,31,0.55)", marginTop: 16 }}>Now live in Delhi NCR · more cities coming soon</p>
      </div>
      <style>{`
        @media (max-width: 640px) {
          .bc-hero-photo { width: clamp(110px, 32vw, 180px) !important; opacity: 0.6 !important; }
          .bc-hero-photo-left { top: auto !important; bottom: -6% !important; transform: none !important; left: -14% !important; }
          .bc-hero-photo-right { top: -6% !important; bottom: auto !important; transform: none !important; right: -14% !important; }
        }
      `}</style>
    </section>
  );
}

function WhatIs() {
  const steps = [
    { icon: <Store size={21} />, label: "Brand" },
    { icon: <Handshake size={21} />, label: "Tendr Brand Connect" },
    { icon: <PartyPopper size={21} />, label: "Celebration" },
    { icon: <Package size={21} />, label: "Product Discovery" },
    { icon: <Star size={21} />, label: "Feedback & Engagement" },
  ];
  const trackRef = useRef(null);
  const [activeStep, setActiveStep] = useState(0);

  // On mobile this row becomes a one-slide-per-screen swipeable carousel
  // (CSS below), so scrollLeft / track width is already a clean step index.
  const onTrackScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    setActiveStep(Math.max(0, Math.min(steps.length - 1, idx)));
  };
  const goToStep = (i) => {
    const next = Math.max(0, Math.min(steps.length - 1, i));
    setActiveStep(next);
    trackRef.current?.children[next]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  return (
    <section style={{ padding: "64px 24px 72px", background: "#fff", position: "relative", overflow: "hidden" }}>
      <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "center", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: BC.ink, fontWeight: 400, margin: "0 0 16px" }}>What is Tendr Brand Connect?</h2>
        <p className="bc-text-md" style={{ fontSize: 17, color: "rgba(22,40,31,0.72)", lineHeight: 1.75, maxWidth: 660, margin: "0 auto 46px" }}>
          Brand Connect brings brands into genuine social experiences — real celebrations, real guests — rather than relying only on conventional digital advertising. It's a chance to be part of a celebration, not a promise of guaranteed sales, conversions or customer acquisition.
        </p>
        <div className="bc-whatis-carousel" style={{ position: "relative" }}>
          <button className="bc-whatis-nav bc-whatis-prev" onClick={() => goToStep(activeStep - 1)} disabled={activeStep === 0} aria-label="Previous step">
            <ArrowLeft size={20} />
          </button>
          <div className="bc-whatis-row" ref={trackRef} onScroll={onTrackScroll}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap", overflowX: "auto" }}>
            {steps.map((s, i) => {
              const featured = i === 1;
              return (
                <React.Fragment key={s.label}>
                  <div className="bc-whatis-slide" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, minWidth: 108 }}>
                    <div className="bc-whatis-icon" style={{ width: 60, height: 60, borderRadius: 16, background: featured ? BC.accentPale : "rgba(22,40,31,0.05)", border: `1px solid ${featured ? BC.accentBorder : "rgba(22,40,31,0.1)"}`, display: "flex", alignItems: "center", justifyContent: "center", color: featured ? BC.accent : BC.ink }}>{s.icon}</div>
                    <span className="bc-whatis-label" style={{ fontSize: 13.5, fontWeight: 600, color: BC.ink, textAlign: "center" }}>{s.label}</span>
                  </div>
                  {i < steps.length - 1 && <ArrowRight className="bc-whatis-arrow" size={18} style={{ color: "rgba(22,40,31,0.25)", flexShrink: 0, marginBottom: 24 }} />}
                </React.Fragment>
              );
            })}
          </div>
          <button className="bc-whatis-nav bc-whatis-next" onClick={() => goToStep(activeStep + 1)} disabled={activeStep === steps.length - 1} aria-label="Next step">
            <ArrowRight size={20} />
          </button>
        </div>
        <div className="bc-whatis-dots">
          {steps.map((_, i) => (
            <button key={i} className="bc-whatis-dot" aria-label={`Go to step ${i + 1}`} data-active={i === activeStep} onClick={() => goToStep(i)} />
          ))}
        </div>
      </div>
      <style>{`
        .bc-whatis-nav, .bc-whatis-dots { display: none; }
        @media (max-width: 640px) {
          .bc-whatis-row {
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            scroll-snap-type: x mandatory;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: none;
            padding: 6px 0 2px;
          }
          .bc-whatis-row::-webkit-scrollbar { display: none; }
          .bc-whatis-slide { flex: 0 0 100% !important; scroll-snap-align: center; min-width: 0 !important; }
          .bc-whatis-arrow { display: none !important; }
          .bc-page .bc-whatis-icon { width: 96px !important; height: 96px !important; border-radius: 24px !important; }
          .bc-page .bc-whatis-icon svg { transform: scale(1.9) !important; }
          .bc-whatis-label { font-size: 17px !important; }
          .bc-whatis-nav {
            display: flex !important; position: absolute; top: 48px; z-index: 2;
            width: 36px; height: 36px; border-radius: 50%; align-items: center; justify-content: center;
            background: rgba(255,255,255,0.92); border: 1px solid rgba(22,40,31,0.12); color: ${BC.ink};
            cursor: pointer; box-shadow: 0 4px 12px rgba(22,40,31,0.1);
          }
          .bc-whatis-nav:disabled { opacity: 0.35; cursor: default; }
          .bc-whatis-prev { left: -4px; }
          .bc-whatis-next { right: -4px; }
          .bc-whatis-dots { display: flex !important; justify-content: center; gap: 7px; margin-top: 16px; }
          .bc-whatis-dot { width: 7px; height: 7px; border-radius: 50%; border: none; padding: 0; background: rgba(22,40,31,0.18); cursor: pointer; }
          .bc-whatis-dot[data-active="true"] { background: ${BC.accent}; width: 18px; border-radius: 4px; }
        }
      `}</style>
    </section>
  );
}

function PhotoBand() {
  const reduceMotion = useReducedMotion();
  return (
    <section style={{ position: "relative", height: "clamp(240px,38vw,460px)", overflow: "hidden", background: BC.dark }}>
      <motion.img src={dholPlayerPhoto} alt="Guests dancing together at a real celebration"
        initial={{ scale: 1.1 }}
        animate={reduceMotion ? {} : { scale: [1.1, 1.22, 1.1] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 42%" }} />
      <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(10,21,18,0.4) 0%, rgba(10,21,18,0.22) 45%, rgba(10,21,18,0.82) 100%)" }} />
      <div style={{ position: "relative", height: "100%", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 24px" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(243,247,244,0.8)", marginBottom: 14 }}>
          <Sparkle size={13} /> Brand Connect, in the wild
        </span>
        <p style={{ fontFamily: serif, fontWeight: 400, fontSize: "clamp(1.9rem,4.2vw,2.8rem)", color: "#F3F7F4", margin: "0 auto", maxWidth: 680, textWrap: "balance", lineHeight: 1.25 }}>
          Real celebrations. Real guests. Real moments worth being part of.
        </p>
      </div>
    </section>
  );
}

// Grouped by who it's for — one "Brands"/"Hosts" header per group instead of
// repeating that label on every row, which also shortens the whole panel
// (several rows' worth of vertical space, most noticeable once this stacks
// under the photo panel on mobile).
const COLLAB_GROUPS = [
  {
    who: "Brands",
    items: [
      { icon: Store, text: "List more than one product, each matched on its own" },
      { icon: Calendar, text: "Select suitable occasions & specify sample quantities" },
      { icon: Star, text: "Receive voluntary guest feedback & consent-based photos" },
    ],
  },
  {
    who: "Hosts",
    items: [
      { icon: PartyPopper, text: "Discover emerging brands & introduce guests to new products" },
      { icon: Gift, text: "Receive complimentary products, subject to approval and availability" },
    ],
  },
];

function CollaborationModels() {
  return (
    <div style={{ maxWidth: 940, margin: "0 auto" }}>
      <div className="bc-collab-grid" style={{ display: "grid", gridTemplateColumns: "minmax(240px,340px) 1fr", background: "#fff", border: `1px solid ${BC.accentBorder}`, borderRadius: 20, overflow: "hidden" }}>
        {/* Left identity panel */}
        <div style={{ backgroundImage: `linear-gradient(145deg, rgba(31,111,92,0.92), rgba(61,148,132,0.88)), url(${gameCoordinatorPhoto})`, backgroundSize: "cover", backgroundPosition: "center", padding: "40px 34px", display: "flex", flexDirection: "column", justifyContent: "center", position: "relative", overflow: "hidden" }}>
          <div aria-hidden style={{ position: "absolute", top: -40, right: -40, width: 170, height: 170, borderRadius: "50%", background: "rgba(255,255,255,0.08)" }} />
          <div aria-hidden style={{ position: "absolute", bottom: -30, left: -20, width: 110, height: 110, borderRadius: "50%", background: "rgba(255,255,255,0.06)" }} />
          <Gift size={36} color="#fff" style={{ marginBottom: 20, position: "relative" }} />
          <h3 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,2.6vw,2rem)", fontWeight: 400, color: "#fff", margin: "0 0 16px", lineHeight: 1.2, position: "relative" }}>
            Complimentary <em style={{ fontStyle: "italic" }}>Product Sampling</em>
          </h3>
          <p style={{ fontSize: 15.5, color: "rgba(255,255,255,0.88)", lineHeight: 1.65, margin: 0, position: "relative" }}>
            Brand Connect runs on complimentary sampling only — products at no cost, in exchange for genuine exposure and optional feedback.
          </p>
        </div>

        {/* Right: one labeled group per side (Brands, Hosts), not a flat
            list repeating the label on every row */}
        <div style={{ padding: "26px 30px 20px" }}>
          {COLLAB_GROUPS.map((g, gi) => (
            <div key={g.who} style={{ marginBottom: gi < COLLAB_GROUPS.length - 1 ? 14 : 0, paddingBottom: gi < COLLAB_GROUPS.length - 1 ? 14 : 0, borderBottom: gi < COLLAB_GROUPS.length - 1 ? `1px solid ${BC.accentBorder}` : "none" }}>
              <p style={{ margin: "0 0 6px", fontSize: 11, fontWeight: 700, color: BC.accent, textTransform: "uppercase", letterSpacing: "0.08em" }}>{g.who}</p>
              {g.items.map((it, i) => {
                const Icon = it.icon;
                return (
                  <div key={it.text} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "9px 0", borderBottom: i < g.items.length - 1 ? "1px dashed rgba(22,40,31,0.1)" : "none" }}>
                    <div style={{ width: 32, height: 32, borderRadius: 9, background: "rgba(22,40,31,0.05)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: BC.accent }}><Icon size={16} /></div>
                    <p style={{ margin: 0, fontSize: 14.5, color: BC.ink, lineHeight: 1.45 }}>{it.text}</p>
                  </div>
                );
              })}
            </div>
          ))}
          <p style={{ fontSize: 12, color: "rgba(22,40,31,0.55)", marginTop: 14, lineHeight: 1.55 }}>Complimentary products don't mean every part of coordination or activation is necessarily free.</p>
        </div>
      </div>
      <style>{`
        @media (max-width: 640px) {
          .bc-collab-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

function ExploreBrandsSection({ onListBrand }) {
  return (
    <section id="bc-brands" style={{ padding: "76px 24px", background: BC.cream, position: "relative", overflow: "hidden" }}>
      <div aria-hidden style={{ position: "absolute", top: "8%", left: "-10%", width: 380, height: 380, borderRadius: "50%", background: "radial-gradient(circle, rgba(31,111,92,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div aria-hidden style={{ position: "absolute", bottom: "4%", right: "-8%", width: 340, height: 340, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.09) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ maxWidth: 1080, margin: "0 auto 40px", textAlign: "center", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: BC.ink, fontWeight: 400, margin: "0 0 14px" }}>Explore Brands</h2>
        <p className="bc-text-md" style={{ fontSize: 16.5, color: "rgba(22,40,31,0.68)", maxWidth: 580, margin: "0 auto", lineHeight: 1.6 }}>How brands bring products into real celebrations.</p>
      </div>
      <CollaborationModels />

      <div style={{ textAlign: "center", marginTop: 44, position: "relative" }}>
        <button onClick={onListBrand}
          style={{ background: BC.gradient, color: "#fff", fontSize: 15.5, fontWeight: 700, padding: "14px 28px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: font, display: "inline-flex", alignItems: "center", gap: 8 }}>
          List Your Brand <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}

function ExploreCelebrationsSection({ onListCelebration }) {
  const marqueeOccasions = [...OCCASIONS, ...OCCASIONS];
  return (
    <section id="bc-celebrations" style={{ padding: "76px 0", background: "#fff" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto 40px", padding: "0 24px", textAlign: "center" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: BC.ink, fontWeight: 400, margin: "0 0 14px" }}>Explore Celebrations</h2>
        <p className="bc-text-md" style={{ fontSize: 16.5, color: "rgba(22,40,31,0.68)", maxWidth: 580, margin: "0 auto", lineHeight: 1.6 }}>Brand Connect supports every occasion already on Tendr.</p>
      </div>

      {/* Moving strip of occasion names — a continuous ticker instead of a static grid */}
      <div className="bc-marquee-wrap" style={{ position: "relative", overflow: "hidden" }}>
        <div aria-hidden style={{ position: "absolute", inset: "0 auto 0 0", width: 70, background: "linear-gradient(90deg, #fff, rgba(255,255,255,0))", zIndex: 2, pointerEvents: "none" }} />
        <div aria-hidden style={{ position: "absolute", inset: "0 0 0 auto", width: 70, background: "linear-gradient(270deg, #fff, rgba(255,255,255,0))", zIndex: 2, pointerEvents: "none" }} />
        <div className="bc-marquee-track" style={{ display: "flex", gap: 16, width: "max-content" }}>
          {marqueeOccasions.map((occ, i) => (
            <div key={`${occ.id}-${i}`} style={{ display: "flex", alignItems: "center", gap: 10, background: BC.cream, border: "1px solid rgba(22,40,31,0.08)", borderRadius: 100, padding: "14px 24px", whiteSpace: "nowrap", flexShrink: 0 }}>
              <span style={{ fontSize: 22 }}>{occ.icon}</span>
              <span style={{ fontSize: 16, fontWeight: 700, color: BC.ink }}>{occ.name}</span>
            </div>
          ))}
        </div>
      </div>
      <style>{`
        .bc-marquee-track { animation: bcCelebrationsMarquee 42s linear infinite; }
        .bc-marquee-wrap:hover .bc-marquee-track { animation-play-state: paused; }
        @keyframes bcCelebrationsMarquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .bc-marquee-track { animation: none; } }
      `}</style>

      <div style={{ textAlign: "center", marginTop: 44 }}>
        <button onClick={onListCelebration}
          style={{ background: "#fff", color: BC.ink, fontSize: 15.5, fontWeight: 700, padding: "14px 28px", borderRadius: 10, border: "1.5px solid rgba(22,40,31,0.18)", cursor: "pointer", fontFamily: font, display: "inline-flex", alignItems: "center", gap: 8 }}>
          List Your Celebration <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}

const BENEFIT_ICONS = [Users, Sparkles, ShieldCheck, Package, Star, Gift, Handshake, Check];

// The two illustrative example cards (a sample brand listing, a sample
// celebration listing) used to sit as their own heavy blocks at the end of
// Explore Brands / Explore Celebrations — two separate sections' worth of
// space for what's just a mockup screenshot. Merged into one card that
// lives inside How It Works & What You Get instead, swapping with the same
// Brands/Hosts tab that already drives the rest of that section.
function IllustrativeExampleCard({ tab, dark }) {
  return (
    <div style={{ maxWidth: 1080, margin: "54px auto 0", position: "relative" }}>
      <p style={{ fontSize: 12.5, fontWeight: 700, color: dark ? "rgba(243,247,244,0.55)" : "rgba(22,40,31,0.52)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 14, textAlign: "center" }}>
        Illustrative example — not a live listing
      </p>
      <AnimatePresence mode="wait">
        {tab === "brands" ? (
          <motion.div key="brand-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}
            style={{ maxWidth: 440, margin: "0 auto", background: "#fff", border: `1px solid ${BC.accentBorder}`, borderRadius: 16, padding: 22, boxShadow: "0 8px 28px rgba(22,40,31,0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: BC.ink, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16 }}>LB</div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: BC.ink }}>Little Bloom Co.</span>
                  <ShieldCheck size={14} style={{ color: BC.accent }} />
                </div>
                <span style={{ fontSize: 12.5, color: "rgba(22,40,31,0.68)" }}>Home fragrance & candles</span>
              </div>
            </div>
            <p style={{ fontSize: 13.5, color: "rgba(22,40,31,0.68)", lineHeight: 1.6, margin: "0 0 14px" }}>Hand-poured soy candles & reed diffusers, sized for housewarmings and get-togethers.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
              {["Sampling", "Housewarming", "Get-Together", "Delhi NCR"].map((t) => (
                <span key={t} style={{ fontSize: 11.5, fontWeight: 600, color: BC.ink, background: "rgba(22,40,31,0.06)", borderRadius: 100, padding: "4px 10px" }}>{t}</span>
              ))}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button disabled style={{ flex: 1, background: "transparent", border: "1px solid rgba(22,40,31,0.16)", color: BC.ink, fontSize: 13.5, fontWeight: 700, padding: "10px 0", borderRadius: 8, fontFamily: font, cursor: "default", opacity: 0.6 }}>View Brand</button>
              <button disabled style={{ flex: 1, background: BC.accentPale, border: "none", color: BC.accent, fontSize: 13.5, fontWeight: 700, padding: "10px 0", borderRadius: 8, fontFamily: font, cursor: "default", opacity: 0.6 }}>Request Collaboration</button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="celebration-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}
            style={{ maxWidth: 440, margin: "0 auto", background: "#fff", border: "1px solid rgba(22,40,31,0.1)", borderRadius: 16, padding: 22, boxShadow: "0 8px 28px rgba(22,40,31,0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <PartyPopper size={18} style={{ color: BC.accent }} />
              <span style={{ fontSize: 16, fontWeight: 700, color: BC.ink }}>Housewarming</span>
              <span style={{ marginLeft: "auto", fontSize: 11.5, fontWeight: 700, color: "#16a34a", background: "rgba(22,163,74,0.1)", borderRadius: 100, padding: "4px 10px" }}>Verified host</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
              <span style={{ fontSize: 13.5, color: "rgba(22,40,31,0.68)", display: "flex", alignItems: "center", gap: 6 }}><Calendar size={13} /> 14 Jan 2027</span>
              <span style={{ fontSize: 13.5, color: "rgba(22,40,31,0.68)", display: "flex", alignItems: "center", gap: 6 }}><MapPin size={13} /> Noida, Sector 62</span>
              <span style={{ fontSize: 13.5, color: "rgba(22,40,31,0.68)", display: "flex", alignItems: "center", gap: 6 }}><Users size={13} /> ~35 guests · Adults</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
              {["Complimentary Sampling", "Home fragrance", "Pooja essentials"].map((t) => (
                <span key={t} style={{ fontSize: 11.5, fontWeight: 600, color: BC.ink, background: "rgba(22,40,31,0.06)", borderRadius: 100, padding: "4px 10px" }}>{t}</span>
              ))}
            </div>
            <button disabled style={{ width: "100%", background: BC.accentPale, border: "none", color: BC.accent, fontSize: 13.5, fontWeight: 700, padding: "10px 0", borderRadius: 8, fontFamily: font, cursor: "default", opacity: 0.6 }}>Express Interest</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Merges the old separate "How It Works" + "Benefits for Brands/Hosts" sections
// into one: a shared Brands/Hosts tab drives both a left-side process timeline
// and a right-side benefits list, instead of three stacked block sections.
function HowAndBenefits({ tab, setTab, onListBrand, onListCelebration }) {
  const dark = tab === "hosts";
  const steps = tab === "brands" ? BRAND_STEPS : HOST_STEPS;
  const benefits = tab === "brands" ? BRAND_BENEFITS : HOST_BENEFITS;
  const [activeStep, setActiveStep] = useState(0);
  useEffect(() => { setActiveStep(0); }, [tab]);
  return (
    <section id="bc-how" style={{ padding: "80px 24px", background: dark ? BC.dark : "#fff", position: "relative", overflow: "hidden", transition: "background 0.4s ease" }}>
      <div aria-hidden style={{ position: "absolute", top: "-12%", right: "-8%", width: 420, height: 420, borderRadius: "50%", background: dark ? "radial-gradient(circle, rgba(61,148,132,0.2) 0%, transparent 70%)" : "radial-gradient(circle, rgba(31,111,92,0.08) 0%, transparent 70%)", pointerEvents: "none", transition: "background 0.4s ease" }} />

      <div style={{ maxWidth: 1080, margin: "0 auto", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(2rem,3.8vw,2.7rem)", color: dark ? "#F3F7F4" : BC.ink, fontWeight: 400, margin: "0 0 14px", textAlign: "center" }}>How It Works &amp; What You Get</h2>
        <p className="bc-text-md" style={{ fontSize: 16.5, color: dark ? "rgba(243,247,244,0.65)" : "rgba(22,40,31,0.6)", textAlign: "center", maxWidth: 580, margin: "0 auto 30px", lineHeight: 1.6 }}>
          The process and the payoff, side by side — pick whichever side of Brand Connect you're on.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 50 }}>
          {[{ id: "brands", label: "For Brands" }, { id: "hosts", label: "For Hosts" }].map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ background: tab === t.id ? BC.gradient : (dark ? "rgba(255,255,255,0.08)" : "#fff"), color: tab === t.id ? "#fff" : (dark ? "#F3F7F4" : BC.ink), border: `1.5px solid ${tab === t.id ? "transparent" : (dark ? "rgba(255,255,255,0.2)" : "rgba(22,40,31,0.16)")}`, fontSize: 15, fontWeight: 700, padding: "11px 26px", borderRadius: 100, cursor: "pointer", fontFamily: font }}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px,1fr))", gap: 50 }}>
          {/* Left: How it works — numbered timeline */}
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: dark ? BC.accentLight : BC.accent, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 20px" }}>How it works</p>
            <div style={{ position: "relative" }}>
              {steps.map((s, i) => {
                const reached = i <= activeStep;
                const connectorReached = i < activeStep;
                return (
                  <motion.div key={s} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.6 }}
                    onViewportEnter={() => setActiveStep((a) => Math.max(a, i))}
                    transition={{ duration: 0.35, delay: i * 0.05 }}
                    style={{ display: "flex", alignItems: "flex-start", gap: 16, position: "relative", paddingBottom: i < steps.length - 1 ? 26 : 0 }}>
                    {i < steps.length - 1 && (
                      <div aria-hidden style={{ position: "absolute", left: 15, top: 32, bottom: 0, width: 2, background: connectorReached ? BC.accent : (dark ? "rgba(255,255,255,0.12)" : "rgba(22,40,31,0.1)"), transition: "background 0.4s ease" }} />
                    )}
                    <span style={{ width: 32, height: 32, borderRadius: "50%", background: reached ? BC.gradient : (dark ? "rgba(255,255,255,0.1)" : "rgba(22,40,31,0.06)"), color: reached ? "#fff" : (dark ? "#F3F7F4" : BC.ink), fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, position: "relative", zIndex: 1, transition: "background 0.35s ease, color 0.35s ease" }}>{i + 1}</span>
                    <span className="bc-text-step" style={{ fontSize: 16.5, color: dark ? "rgba(243,247,244,0.88)" : BC.ink, paddingTop: 5, lineHeight: 1.5, fontWeight: reached ? 600 : 400 }}>{s}</span>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Right: Benefits — icon rows, no boxed grid */}
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: dark ? BC.accentLight : BC.accent, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 20px" }}>What you get</p>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {benefits.map((b, i) => {
                const Icon = BENEFIT_ICONS[i % BENEFIT_ICONS.length];
                return (
                  <motion.div key={b} initial={{ opacity: 0, x: 10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 0.35, delay: i * 0.05 }}
                    style={{ display: "flex", alignItems: "flex-start", gap: 14, padding: "13px 0", borderBottom: i < benefits.length - 1 ? `1px dashed ${dark ? "rgba(255,255,255,0.1)" : "rgba(22,40,31,0.1)"}` : "none" }}>
                    <Icon size={19} style={{ color: dark ? BC.accentLight : BC.accent, flexShrink: 0, marginTop: 2 }} />
                    <span className="bc-text-step" style={{ fontSize: 16.5, color: dark ? "rgba(243,247,244,0.88)" : BC.ink, lineHeight: 1.5 }}>{b}</span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        <IllustrativeExampleCard tab={tab} dark={dark} />

        <div style={{ textAlign: "center", marginTop: 50 }}>
          <button onClick={tab === "brands" ? onListBrand : onListCelebration}
            style={{ background: BC.gradient, color: "#fff", fontSize: 15.5, fontWeight: 700, padding: "14px 30px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: font, display: "inline-flex", alignItems: "center", gap: 8 }}>
            {tab === "brands" ? "List Your Brand" : "List Your Celebration"} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

function MyActivity() {
  return (
    <section id="bc-activity" style={{ padding: "76px 24px", background: BC.cream, position: "relative", overflow: "hidden" }}>
      <div style={{ maxWidth: 820, margin: "0 auto", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: BC.ink, fontWeight: 400, margin: "0 0 12px", textAlign: "center" }}>My Activity</h2>
        <p className="bc-text-md" style={{ fontSize: 15.5, color: "rgba(22,40,31,0.68)", textAlign: "center", maxWidth: 500, margin: "0 auto 36px", lineHeight: 1.6 }}>Signed in with your existing Tendr account. Nothing to show yet — list a brand or celebration to start tracking it here.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))", gap: 18 }}>
          {[
            { label: "My Brand", items: ["Product listings", "Collaboration requests", "Upcoming & completed activations", "Activation reports"] },
            { label: "My Celebrations", items: ["Collaboration requests", "Confirmed brands", "Upcoming deliveries", "Completed collaborations"] },
          ].map((c) => (
            <div key={c.label} style={{ background: "#fff", border: "1px solid rgba(22,40,31,0.12)", borderRadius: 16, padding: "24px 24px" }}>
              <p style={{ fontSize: 16, fontWeight: 700, color: BC.ink, margin: "0 0 14px" }}>{c.label}</p>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14.5, color: "rgba(22,40,31,0.65)", lineHeight: 1.9 }}>
                {c.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <section id="bc-faq" style={{ padding: "76px 24px", background: "#fff", position: "relative", overflow: "hidden" }}>
      <div style={{ maxWidth: 740, margin: "0 auto", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: BC.ink, fontWeight: 400, margin: "0 0 32px", textAlign: "center" }}>Frequently Asked Questions</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {FAQS.map((f, i) => (
            <div key={f.q} style={{ border: "1px solid rgba(22,40,31,0.1)", borderRadius: 12, overflow: "hidden" }}>
              <button onClick={() => setOpen(open === i ? -1 : i)}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "17px 18px", background: open === i ? "rgba(22,40,31,0.04)" : "#fff", border: "none", cursor: "pointer", textAlign: "left", fontFamily: font }}>
                <span style={{ fontSize: 15.5, fontWeight: 600, color: BC.ink }}>{f.q}</span>
                <ChevronDown size={17} style={{ color: BC.ink, flexShrink: 0, transform: open === i ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }} />
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} style={{ overflow: "hidden" }}>
                    <p style={{ fontSize: 14.5, color: "rgba(22,40,31,0.65)", lineHeight: 1.7, margin: 0, padding: "0 18px 18px" }}>{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingCTA({ onListBrand, onListCelebration, onBack }) {
  return (
    <section style={{ padding: "68px 24px 80px", background: BC.dark, textAlign: "center", position: "relative", overflow: "hidden" }}>
      <div aria-hidden style={{ position: "absolute", top: "-20%", left: "50%", transform: "translateX(-50%)", width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(61,148,132,0.18) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ maxWidth: 580, margin: "0 auto", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: "#F3F7F4", fontWeight: 400, margin: "0 0 16px" }}>Ready to get started?</h2>
        <p style={{ fontSize: 15, color: "rgba(243,247,244,0.6)", lineHeight: 1.7, margin: "0 0 30px" }}>We're reviewing every brand and celebration by hand while Brand Connect finds its feet in Delhi NCR — so expect a personal follow-up, not an instant match.</p>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap", marginBottom: 22 }}>
          <button onClick={onListBrand}
            style={{ background: BC.gradient, color: "#fff", fontSize: 15.5, fontWeight: 700, padding: "14px 28px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: font }}>List Your Brand</button>
          <button onClick={onListCelebration}
            style={{ background: "transparent", color: "#F3F7F4", fontSize: 15.5, fontWeight: 700, padding: "14px 28px", borderRadius: 10, border: "1.5px solid rgba(243,247,244,0.3)", cursor: "pointer", fontFamily: font }}>List Your Celebration</button>
        </div>
        <button onClick={onBack} style={{ background: "transparent", border: "none", color: "rgba(243,247,244,0.5)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font, textDecoration: "underline", textUnderlineOffset: 3 }}>
          ← Back to Tendr
        </button>
      </div>
    </section>
  );
}

export default function BrandConnect() {
  const navigate = useNavigate();
  const [showIntro, setShowIntro] = useState(true);
  const [modal, setModal] = useState(null);
  const [howTab, setHowTab] = useState("brands");

  useEffect(() => {
    const t = setTimeout(() => setShowIntro(false), 1300);
    return () => clearTimeout(t);
  }, []);

  const goBack = () => navigate("/");
  const openBrand = () => setModal("brand");
  const openCelebration = () => setModal("celebration");

  return (
    <div className="bc-page" style={{ fontFamily: font, background: BC.cream, minHeight: "100vh" }}>
      <Helmet>
        <title>Tendr Brand Connect — Bring Your Brand Into Real Celebrations</title>
        <meta name="description" content="Tendr Brand Connect connects emerging and homegrown brands with real celebrations across Delhi NCR — through complimentary product sampling." />
      </Helmet>

      <AnimatePresence>{showIntro && <IntroOverlay />}</AnimatePresence>

      {/* Mounted only once the intro overlay clears, so each section's own
          entrance motion (fade/slide-in) actually plays on reveal instead of
          finishing off-screen behind the overlay before anyone sees it. */}
      {!showIntro && (
        <>
          <BCNav onBack={goBack} onListBrand={openBrand} onListCelebration={openCelebration} onSetHowTab={setHowTab} howTab={howTab} />
          <Hero onSetHowTab={setHowTab} />
          <WhatIs />
          <PhotoBand />
          <ExploreBrandsSection onListBrand={openBrand} />
          <ExploreCelebrationsSection onListCelebration={openCelebration} />
          <HowAndBenefits tab={howTab} setTab={setHowTab} onListBrand={openBrand} onListCelebration={openCelebration} />
          <MyActivity />
          <FAQ />
          <ClosingCTA onListBrand={openBrand} onListCelebration={openCelebration} onBack={goBack} />
        </>
      )}

      <AnimatePresence>
        {modal === "brand" && <BrandRegistrationForm onClose={() => setModal(null)} />}
        {modal === "celebration" && <CelebrationListingForm onClose={() => setModal(null)} />}
      </AnimatePresence>

      {/* Mobile reads a bit smaller overall — icons and the larger body
          paragraphs/list text, specifically, rather than scaling the whole
          page (a transform-scale wrapper was tried here and reverted: it
          left a reserved, unscrollable gap at the bottom of the page equal
          to the shrink amount, since transforms don't affect layout flow). */}
      <style>{`
        /* The nav is sticky, not fixed-above-content, so a plain
           scrollIntoView lands each section's heading right behind it —
           looking like the link scrolled to the wrong spot. Reserve space
           for the nav's actual height (two rows on desktop, one on mobile,
           where row 2 is hidden) so the heading clears it. */
        .bc-page section[id^="bc-"] { scroll-margin-top: 128px; }
        @media (max-width: 960px) {
          .bc-page section[id^="bc-"] { scroll-margin-top: 76px; }
        }
        @media (max-width: 640px) {
          .bc-page svg { transform: scale(0.85); }
          .bc-text-md { font-size: 14px !important; }
          .bc-text-step { font-size: 14.5px !important; }
        }
      `}</style>
    </div>
  );
}
