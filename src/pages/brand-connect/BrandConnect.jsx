import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Sparkles, Sparkle, Store, Gift, Users, Calendar, MapPin, ArrowRight, ArrowLeft,
  ChevronDown, Check, ShieldCheck, Star, PartyPopper, Handshake, Package,
  Menu, X, Home, Compass, ListChecks, HelpCircle, UserRound,
  FlaskConical, SprayCan, Droplet, Flower2, Ribbon,
} from "lucide-react";
import { BC } from "../../data/brandConnectTheme";
import { OCCASIONS } from "../../data/occasions";
import tendrLogo from "../../assets/logos/tendr-logo-secondary.png";
import dholPlayerPhoto from "../../assets/fun-activities/dhol-player.jpeg";
import gameCoordinatorPhoto from "../../assets/fun-activities/game-coordinator.jpeg";
import CelebrationListingForm from "./CelebrationListingForm";
import BrandRegistrationForm from "./BrandRegistrationForm";

const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";

const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

// Restrained paper-grain texture for the hero background — a fractal-noise
// filter rendered to a tiny tile and repeated, not a photo, so it stays
// crisp and cheap at any viewport size.
const GRAIN_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

// Hero decorative elements — "products" float on the left, "celebration"
// props float on the right, leaving the centered headline/CTA column
// untouched. Desktop gets the full organic cluster; mobile gets a smaller
// subset tucked into the corners (see HERO_DECOR_MOBILE below).
const HERO_DECOR_DESKTOP = [
  { Icon: FlaskConical, side: "left", top: "16%", pos: "7%", size: 52, rotate: -14, color: BC.accent, float: true, delay: 0 },
  { Icon: SprayCan, side: "left", top: "40%", pos: "3%", size: 44, rotate: 9, color: "#C47A2E", float: false, delay: 0.4 },
  { Icon: Package, side: "left", top: "64%", pos: "9%", size: 58, rotate: -7, color: BC.accent, float: true, delay: 0.8 },
  { Icon: Droplet, side: "left", top: "85%", pos: "15%", size: 36, rotate: 15, color: "#C47A2E", float: false, delay: 1.2 },
  { Icon: Gift, side: "right", top: "15%", pos: "7%", size: 56, rotate: 13, color: BC.accent, float: true, delay: 0.2 },
  { Icon: Flower2, side: "right", top: "39%", pos: "3%", size: 46, rotate: -11, color: "#C47A2E", float: false, delay: 0.6 },
  { Icon: Ribbon, side: "right", top: "63%", pos: "10%", size: 42, rotate: 8, color: BC.accent, float: true, delay: 1 },
  { Icon: Sparkle, side: "right", top: "85%", pos: "16%", size: 32, rotate: -13, color: "#C47A2E", float: false, delay: 1.4 },
];

const HERO_DECOR_MOBILE = [
  { Icon: FlaskConical, side: "left", top: "6%", pos: "-4%", size: 34, rotate: -12, color: BC.accent },
  { Icon: Gift, side: "right", top: "6%", pos: "-4%", size: 36, rotate: 12, color: "#C47A2E" },
  { Icon: Sparkle, side: "left", top: "90%", pos: "-5%", size: 28, rotate: -10, color: "#C47A2E" },
  { Icon: Flower2, side: "right", top: "90%", pos: "-5%", size: 30, rotate: 10, color: BC.accent },
];

const NAV_LINKS = [
  { label: "Home", id: "bc-hero", icon: Home },
  { label: "Explore Brands", id: "bc-brands", icon: Store },
  { label: "Explore Celebrations", id: "bc-celebrations", icon: Compass },
  { label: "How It Works", id: "bc-how", icon: ListChecks },
  { label: "For Brands", id: "bc-how", tab: "brands", icon: Store },
  { label: "For Hosts", id: "bc-how", tab: "hosts", icon: PartyPopper },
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

function BCNav({ onBack, onListBrand, onListCelebration, onSetHowTab }) {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("bc-hero");
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  useEffect(() => {
    const sections = NAV_LINKS.map((l) => document.getElementById(l.id)).filter(Boolean);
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
          {/* Desktop left: back-to-Tendr only — hidden below 960px, replaced by the mobile back button */}
          <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", justifySelf: "start" }}>
            <button onClick={back}
              style={{ display: "flex", alignItems: "center", gap: 5, background: "transparent", border: "none", color: "#C47A2E", fontSize: 13, fontWeight: 700, padding: "8px 2px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
              <ArrowLeft size={14} /> Back to Tendr
            </button>
          </div>

          {/* Desktop center: logo + wordmark, true-centered regardless of how wide the side groups are — hidden below 960px */}
          <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", justifySelf: "center" }} onClick={() => goTo("bc-hero")}>
            <img src={tendrLogo} alt="Tendr" style={{ height: 28, objectFit: "contain" }} />
            <span style={{ fontFamily: serif, fontSize: 18, color: BC.accent, fontWeight: 400 }}>Brand Connect</span>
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

      {/* Row 2: nav links, desktop only, glossy strip */}
      <div className="bc-desktop-links" style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(233,242,237,0.6) 100%)", backdropFilter: "blur(16px) saturate(160%)", borderBottom: `1px solid ${BC.accentBorder}`, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.7)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "8px 24px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap" }}>
          {NAV_LINKS.map((l) => {
            const active = activeId === l.id;
            const Icon = l.icon;
            return (
              <button key={l.label} onClick={() => goTo(l.id, l.tab)}
                style={{ display: "flex", alignItems: "center", gap: 7, background: active ? BC.accentPale : "transparent", border: "none", borderRadius: 10, color: active ? BC.accent : BC.ink, opacity: active ? 1 : 0.68, fontSize: 14, fontWeight: active ? 700 : 500, padding: "8px 13px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", transition: "background 0.15s, opacity 0.15s" }}
              >{Icon && <Icon size={15} />}{l.label}</button>
            );
          })}
        </div>
      </div>

      {mobileOpen && (
        <div className="bc-mobile-panel" style={{ borderTop: `1px solid ${BC.accentBorder}`, background: "#fff", padding: "10px 16px 16px", display: "flex", flexDirection: "column", gap: 2 }}>
          {NAV_LINKS.map((l) => {
            const active = activeId === l.id;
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

function HeroDecorItem({ d, i }) {
  const reduceMotion = useReducedMotion();
  const Icon = d.Icon;
  const content = <Icon size={d.size} strokeWidth={1.1} />;
  const baseStyle = {
    position: "absolute", top: d.top, [d.side]: d.pos,
    color: d.color, opacity: 0.16,
    filter: "drop-shadow(0 6px 14px rgba(22,40,31,0.1))",
  };
  if (!d.float || reduceMotion) return <div aria-hidden style={{ ...baseStyle, transform: `rotate(${d.rotate}deg)` }}>{content}</div>;
  return (
    <motion.div aria-hidden style={baseStyle}
      animate={{ y: [0, -12, 0], rotate: [d.rotate, d.rotate + 4, d.rotate] }}
      transition={{ duration: 6 + i * 0.4, repeat: Infinity, ease: "easeInOut", delay: d.delay }}>
      {content}
    </motion.div>
  );
}

function HeroDecorLayer({ items, className }) {
  return (
    <div aria-hidden className={className} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {items.map((d, i) => <HeroDecorItem key={i} d={d} i={i} />)}
    </div>
  );
}

function Hero({ onSetHowTab }) {
  const goToHow = (tab) => { onSetHowTab?.(tab); scrollToId("bc-how"); };
  return (
    <section id="bc-hero" style={{ position: "relative", padding: "72px 24px 48px", overflow: "hidden", background: `linear-gradient(180deg, ${BC.cream} 0%, #fff 100%)` }}>
      <div aria-hidden style={{ position: "absolute", inset: 0, backgroundImage: GRAIN_BG, opacity: 0.035, mixBlendMode: "multiply", pointerEvents: "none" }} />
      <div aria-hidden style={{ position: "absolute", top: -120, right: -120, width: 420, height: 420, borderRadius: "50%", background: "radial-gradient(circle, rgba(31,111,92,0.14) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div aria-hidden style={{ position: "absolute", bottom: -100, left: -100, width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />
      <HeroDecorLayer items={HERO_DECOR_DESKTOP} className="bc-hero-decor-d" />
      <HeroDecorLayer items={HERO_DECOR_MOBILE} className="bc-hero-decor-m" />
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
        .bc-hero-decor-m { display: none; }
        @media (max-width: 720px) {
          .bc-hero-decor-d { display: none; }
          .bc-hero-decor-m { display: block; }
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
  return (
    <section style={{ padding: "64px 24px 72px", background: "#fff", position: "relative", overflow: "hidden" }}>
      <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "center", position: "relative" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.9rem,3.6vw,2.6rem)", color: BC.ink, fontWeight: 400, margin: "0 0 16px" }}>What is Tendr Brand Connect?</h2>
        <p className="bc-text-md" style={{ fontSize: 17, color: "rgba(22,40,31,0.72)", lineHeight: 1.75, maxWidth: 660, margin: "0 auto 46px" }}>
          Brand Connect brings brands into genuine social experiences — real celebrations, real guests — rather than relying only on conventional digital advertising. It's a chance to be part of a celebration, not a promise of guaranteed sales, conversions or customer acquisition.
        </p>
        <div className="bc-whatis-row" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap", overflowX: "auto" }}>
          {steps.map((s, i) => {
            const featured = i === 1;
            return (
              <React.Fragment key={s.label}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, minWidth: 108 }}>
                  <div style={{ width: 60, height: 60, borderRadius: 16, background: featured ? BC.accentPale : "rgba(22,40,31,0.05)", border: `1px solid ${featured ? BC.accentBorder : "rgba(22,40,31,0.1)"}`, display: "flex", alignItems: "center", justifyContent: "center", color: featured ? BC.accent : BC.ink }}>{s.icon}</div>
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: BC.ink, textAlign: "center" }}>{s.label}</span>
                </div>
                {i < steps.length - 1 && <ArrowRight className="bc-whatis-arrow" size={18} style={{ color: "rgba(22,40,31,0.25)", flexShrink: 0, marginBottom: 24 }} />}
              </React.Fragment>
            );
          })}
        </div>
      </div>
      <style>{`
        @media (max-width: 560px) {
          .bc-whatis-row { flex-direction: column !important; }
          .bc-whatis-arrow { transform: rotate(90deg); margin-bottom: 0 !important; }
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
      <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", textAlign: "center", padding: "0 24px 36px" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(243,247,244,0.75)", marginBottom: 10 }}>
          <Sparkle size={12} /> Brand Connect, in the wild
        </span>
        <p style={{ fontFamily: serif, fontWeight: 400, fontSize: "clamp(1.5rem,3vw,2.1rem)", color: "#F3F7F4", margin: 0, maxWidth: 620, textWrap: "balance" }}>
          Real celebrations. Real guests. Real moments worth being part of.
        </p>
      </div>
    </section>
  );
}

const COLLAB_ITEMS = [
  { who: "Brands", icon: Store, text: "List more than one product, each matched on its own" },
  { who: "Brands", icon: Calendar, text: "Select suitable occasions & specify sample quantities" },
  { who: "Brands", icon: Star, text: "Receive voluntary guest feedback & consent-based photos" },
  { who: "Hosts", icon: PartyPopper, text: "Discover emerging brands & introduce guests to new products" },
  { who: "Hosts", icon: Gift, text: "Receive complimentary products, subject to approval and availability" },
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

        {/* Right: flowing icon list, not a boxed grid */}
        <div style={{ padding: "36px 36px 30px" }}>
          {COLLAB_ITEMS.map((it, i) => {
            const Icon = it.icon;
            return (
              <div key={it.text} style={{ display: "flex", gap: 16, alignItems: "flex-start", padding: "15px 0", borderBottom: i < COLLAB_ITEMS.length - 1 ? "1px dashed rgba(22,40,31,0.1)" : "none" }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: "rgba(22,40,31,0.05)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: BC.accent }}><Icon size={18} /></div>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: BC.accent, textTransform: "uppercase", letterSpacing: "0.08em" }}>{it.who}</span>
                  <p style={{ margin: "3px 0 0", fontSize: 16, color: BC.ink, lineHeight: 1.5 }}>{it.text}</p>
                </div>
              </div>
            );
          })}
          <p style={{ fontSize: 13, color: "rgba(22,40,31,0.58)", marginTop: 18, lineHeight: 1.6 }}>Complimentary products don't mean every part of coordination or activation is necessarily free.</p>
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

      <div style={{ maxWidth: 1080, margin: "48px auto 0", position: "relative" }}>
        <p style={{ fontSize: 12.5, fontWeight: 700, color: "rgba(22,40,31,0.52)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 14, textAlign: "center" }}>Illustrative example — not a live listing</p>
        <div style={{ maxWidth: 440, margin: "0 auto", background: "#fff", border: `1px solid ${BC.accentBorder}`, borderRadius: 16, padding: 22, boxShadow: "0 8px 28px rgba(22,40,31,0.06)" }}>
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
        </div>
      </div>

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

      <div style={{ maxWidth: 1080, margin: "48px auto 0", padding: "0 24px" }}>
        <p style={{ fontSize: 12.5, fontWeight: 700, color: "rgba(22,40,31,0.52)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 14, textAlign: "center" }}>Illustrative example — not a live listing</p>
        <div style={{ maxWidth: 440, margin: "0 auto", background: BC.cream, border: "1px solid rgba(22,40,31,0.08)", borderRadius: 16, padding: 22 }}>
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
        </div>
      </div>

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
          <BCNav onBack={goBack} onListBrand={openBrand} onListCelebration={openCelebration} onSetHowTab={setHowTab} />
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
        @media (max-width: 640px) {
          .bc-page svg { transform: scale(0.85); }
          .bc-text-md { font-size: 14px !important; }
          .bc-text-step { font-size: 14.5px !important; }
        }
      `}</style>
    </div>
  );
}
