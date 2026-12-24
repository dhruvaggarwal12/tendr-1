import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Store, Gift, Users, Calendar, MapPin, ArrowRight, ArrowLeft,
  ChevronDown, Check, ShieldCheck, Star, PartyPopper, Handshake, Package,
  Menu, X,
} from "lucide-react";
import { BC } from "../../data/brandConnectTheme";
import { OCCASIONS } from "../../data/occasions";
import tendrLogo from "../../assets/logos/tendr-logo-secondary.png";
import CelebrationListingForm from "./CelebrationListingForm";
import BrandRegistrationForm from "./BrandRegistrationForm";

const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";

const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

const NAV_LINKS = [
  { label: "Home", id: "bc-hero" },
  { label: "Explore Brands", id: "bc-brands" },
  { label: "Explore Celebrations", id: "bc-celebrations" },
  { label: "How It Works", id: "bc-how" },
  { label: "For Brands", id: "bc-for-brands" },
  { label: "For Hosts", id: "bc-for-hosts" },
  { label: "FAQs", id: "bc-faq" },
  { label: "My Activity", id: "bc-activity" },
];

const EXAMPLE_PRODUCTS = {
  "birthday-party": "Party favours · personalised cakes · return gifts",
  "first-birthday": "Baby-safe toys · soft plush · keepsake boxes",
  "baby-shower": "Skincare minis · diaper hampers · mocktail mixers",
  "newborn-welcome": "Baby essentials · welcome kits · organic skincare",
  "naming-ceremony": "Sweet boxes · pooja kits · personalised favours",
  "anniversary": "Home fragrance · gourmet hampers · personalised gifts",
  "housewarming": "Home fragrance · plants · pooja kits",
  "graduation": "Stationery · tech accessories · snack boxes",
  "farewell": "Personalised keepsakes · photo frames · snack boxes",
  "retirement": "Wellness hampers · tea & coffee sets · keepsakes",
  "office-party": "Corporate gifting packs · snack boxes · desk accessories",
  "get-together": "Snack boxes · beverages · party games",
  "bachelorette": "Beauty minis · mocktail kits · fun accessories",
  "diwali-party": "Sweets · dry fruits · home fragrance · diyas",
  "holi-party": "Organic colours · skincare · snacks",
  "navratri-garba": "Accessories · snacks · festive favours",
  "kitty-party": "Snack boxes · beverages · party favours",
};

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

function BCNav({ onBack, onListBrand, onListCelebration }) {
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

  const goTo = (id) => { setMobileOpen(false); scrollToId(id); };
  const back = onBack || (() => navigate("/"));

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 500, background: "rgba(243,247,244,0.95)", backdropFilter: "blur(14px)", borderBottom: `1px solid ${BC.accentBorder}` }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "12px 24px", display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, cursor: "pointer" }} onClick={() => goTo("bc-hero")}>
          <img src={tendrLogo} alt="Tendr" style={{ height: 26, objectFit: "contain" }} />
          <span style={{ width: 1, height: 16, background: BC.accentBorder }} />
          <span style={{ fontFamily: serif, fontSize: 16, color: BC.accent, fontWeight: 400 }}>Brand Connect</span>
        </div>

        {/* Desktop nav links — hidden below 960px, replaced by the hamburger menu */}
        <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", gap: 1, flex: 1, minWidth: 0 }}>
          {NAV_LINKS.map((l) => {
            const active = activeId === l.id;
            return (
              <button key={l.id} onClick={() => goTo(l.id)}
                style={{ background: "transparent", border: "none", borderBottom: active ? `2px solid ${BC.accent}` : "2px solid transparent", color: BC.ink, opacity: active ? 1 : 0.62, fontSize: 13, fontWeight: active ? 700 : 500, padding: "7px 11px 5px", borderRadius: 0, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", transition: "border-color 0.15s, opacity 0.15s" }}
              >{l.label}</button>
            );
          })}
        </div>

        <div className="bc-desktop-links" style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <button onClick={onListCelebration}
            style={{ background: "#fff", color: BC.ink, fontSize: 12.5, fontWeight: 700, padding: "8px 14px", borderRadius: 100, border: "1.5px solid rgba(22,40,31,0.16)", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
            List Celebration
          </button>
          <button onClick={onListBrand}
            style={{ background: BC.gradient, color: "#fff", fontSize: 12.5, fontWeight: 700, padding: "8px 14px", borderRadius: 100, border: "none", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
            List Brand
          </button>
          <button onClick={back}
            style={{ display: "flex", alignItems: "center", gap: 5, background: "transparent", border: "none", color: "#C47A2E", fontSize: 12.5, fontWeight: 700, padding: "8px 4px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}
          >
            <ArrowLeft size={13} /> Tendr
          </button>
        </div>

        {/* Mobile hamburger — shown only below 960px */}
        <button className="bc-mobile-toggle" onClick={() => setMobileOpen((o) => !o)} aria-label="Toggle menu"
          style={{ display: "none", marginLeft: "auto", background: "rgba(22,40,31,0.06)", border: "none", borderRadius: 10, width: 40, height: 40, alignItems: "center", justifyContent: "center", cursor: "pointer", color: BC.ink, flexShrink: 0 }}>
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="bc-mobile-panel" style={{ borderTop: `1px solid ${BC.accentBorder}`, background: "#fff", padding: "10px 16px 16px", display: "flex", flexDirection: "column", gap: 2 }}>
          {NAV_LINKS.map((l) => {
            const active = activeId === l.id;
            return (
              <button key={l.id} onClick={() => goTo(l.id)}
                style={{ textAlign: "left", background: "transparent", borderLeft: active ? `3px solid ${BC.accent}` : "3px solid transparent", borderTop: "none", borderRight: "none", borderBottom: "none", color: BC.ink, opacity: active ? 1 : 0.7, fontSize: 14.5, fontWeight: active ? 700 : 500, padding: "11px 9px", borderRadius: 0, cursor: "pointer", fontFamily: font }}>
                {l.label}
              </button>
            );
          })}
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button onClick={() => { setMobileOpen(false); onListCelebration?.(); }}
              style={{ flex: 1, background: "#fff", color: BC.ink, fontSize: 13, fontWeight: 700, padding: "11px 0", borderRadius: 100, border: "1.5px solid rgba(22,40,31,0.16)", cursor: "pointer", fontFamily: font }}>
              List Celebration
            </button>
            <button onClick={() => { setMobileOpen(false); onListBrand?.(); }}
              style={{ flex: 1, background: BC.gradient, color: "#fff", fontSize: 13, fontWeight: 700, padding: "11px 0", borderRadius: 100, border: "none", cursor: "pointer", fontFamily: font }}>
              List Brand
            </button>
          </div>
          <button onClick={() => { setMobileOpen(false); back(); }}
            style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center", background: "transparent", border: "none", color: "#C47A2E", fontSize: 12.5, fontWeight: 700, padding: "12px 0 2px", cursor: "pointer", fontFamily: font }}>
            <ArrowLeft size={13} /> Back to Tendr
          </button>
        </div>
      )}

      <style>{`
        @media (max-width: 960px) {
          .bc-desktop-links { display: none !important; }
          .bc-mobile-toggle { display: flex !important; }
        }
      `}</style>
    </div>
  );
}

function Hero() {
  return (
    <section id="bc-hero" style={{ position: "relative", padding: "76px 24px 72px", overflow: "hidden", background: `linear-gradient(180deg, ${BC.cream} 0%, #fff 100%)` }}>
      <div aria-hidden style={{ position: "absolute", top: -120, right: -120, width: 420, height: 420, borderRadius: "50%", background: "radial-gradient(circle, rgba(31,111,92,0.14) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div aria-hidden style={{ position: "absolute", bottom: -100, left: -100, width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(196,122,46,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ maxWidth: 760, margin: "0 auto", position: "relative", textAlign: "center" }}>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: BC.accentPale, border: `1px solid ${BC.accentBorder}`, color: BC.accent, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", padding: "6px 16px", borderRadius: 100, marginBottom: 22 }}>
            <Sparkles size={12} /> Tendr Brand Connect
          </span>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08 }}
          style={{ fontFamily: serif, fontWeight: 400, fontSize: "clamp(2.1rem,5vw,3.4rem)", color: BC.ink, lineHeight: 1.12, margin: "0 0 20px", textWrap: "balance" }}>
          Where Brands Become Part of Life's Celebrations.
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.16 }}
          style={{ fontSize: 16, color: "rgba(22,40,31,0.68)", lineHeight: 1.75, maxWidth: 560, margin: "0 auto 34px" }}>
          Connect with real people through meaningful celebrations. Discover emerging brands, experience new products and create memorable moments — through Tendr Brand Connect.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.24 }}
          style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={() => scrollToId("bc-for-brands")}
            style={{ background: BC.gradient, color: "#fff", fontSize: 15, fontWeight: 700, padding: "14px 28px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: font, boxShadow: "0 8px 24px rgba(31,111,92,0.28)", display: "flex", alignItems: "center", gap: 8 }}>
            <Store size={16} /> I'm a Brand
          </button>
          <button onClick={() => scrollToId("bc-for-hosts")}
            style={{ background: "#fff", color: BC.ink, fontSize: 15, fontWeight: 700, padding: "14px 28px", borderRadius: 12, border: "1.5px solid rgba(22,40,31,0.18)", cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", gap: 8 }}>
            <PartyPopper size={16} /> I'm Hosting a Celebration
          </button>
        </motion.div>
        <p style={{ fontSize: 12.5, color: "rgba(22,40,31,0.45)", marginTop: 22 }}>Now live in Delhi NCR · more cities coming soon</p>
      </div>
    </section>
  );
}

function WhatIs() {
  const steps = [
    { icon: <Store size={18} />, label: "Brand" },
    { icon: <Handshake size={18} />, label: "Tendr Brand Connect" },
    { icon: <PartyPopper size={18} />, label: "Celebration" },
    { icon: <Package size={18} />, label: "Product Discovery" },
    { icon: <Star size={18} />, label: "Feedback & Engagement" },
  ];
  return (
    <section style={{ padding: "64px 24px", background: "#fff" }}>
      <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "center" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: BC.ink, fontWeight: 400, margin: "0 0 14px" }}>What is Tendr Brand Connect?</h2>
        <p style={{ fontSize: 15, color: "rgba(22,40,31,0.65)", lineHeight: 1.7, maxWidth: 620, margin: "0 auto 40px" }}>
          Brand Connect brings brands into genuine social experiences — real celebrations, real guests — rather than relying only on conventional digital advertising. It's a chance to be part of a celebration, not a promise of guaranteed sales, conversions or customer acquisition.
        </p>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, flexWrap: "wrap", overflowX: "auto" }}>
          {steps.map((s, i) => {
            const featured = i === 1;
            return (
              <React.Fragment key={s.label}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, minWidth: 96 }}>
                  <div style={{ width: 52, height: 52, borderRadius: 14, background: featured ? BC.accentPale : "rgba(22,40,31,0.05)", border: `1px solid ${featured ? BC.accentBorder : "rgba(22,40,31,0.1)"}`, display: "flex", alignItems: "center", justifyContent: "center", color: featured ? BC.accent : BC.ink }}>{s.icon}</div>
                  <span style={{ fontSize: 12, fontWeight: 600, color: BC.ink, textAlign: "center" }}>{s.label}</span>
                </div>
                {i < steps.length - 1 && <ArrowRight size={16} style={{ color: "rgba(22,40,31,0.25)", flexShrink: 0, marginBottom: 22 }} />}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CollaborationModels() {
  return (
    <div style={{ maxWidth: 680, margin: "0 auto" }}>
      <div style={{ background: "#fff", border: `1px solid ${BC.accentBorder}`, borderRadius: 18, padding: "32px 30px" }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(22,40,31,0.06)", display: "flex", alignItems: "center", justifyContent: "center", color: BC.ink, marginBottom: 16 }}><Gift size={20} /></div>
        <h3 style={{ fontFamily: serif, fontSize: 20, fontWeight: 400, color: BC.ink, margin: "0 0 10px" }}>Complimentary Product Sampling</h3>
        <p style={{ fontSize: 13.5, color: "rgba(22,40,31,0.6)", lineHeight: 1.6, margin: "0 0 16px" }}>Brand Connect runs on complimentary sampling only — brands provide products at no cost to selected celebrations, in exchange for genuine exposure and optional feedback.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px,1fr))", gap: 20 }}>
          <div>
            <p style={{ fontSize: 11.5, fontWeight: 700, color: BC.accent, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 8px" }}>Brands can</p>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "rgba(22,40,31,0.7)", lineHeight: 1.8 }}>
              <li>List more than one product, each matched on its own</li>
              <li>Select suitable occasions & specify sample quantities</li>
              <li>Receive voluntary guest feedback & consent-based photos</li>
            </ul>
          </div>
          <div>
            <p style={{ fontSize: 11.5, fontWeight: 700, color: BC.accent, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 8px" }}>Hosts can</p>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "rgba(22,40,31,0.7)", lineHeight: 1.8 }}>
              <li>Discover emerging brands & introduce guests to new products</li>
              <li>Receive complimentary products, subject to approval and availability</li>
            </ul>
          </div>
        </div>
        <p style={{ fontSize: 11.5, color: "rgba(22,40,31,0.45)", marginTop: 18, lineHeight: 1.6 }}>Complimentary products don't mean every part of coordination or activation is necessarily free.</p>
      </div>
    </div>
  );
}

function ExploreBrandsSection({ onListBrand }) {
  return (
    <section id="bc-brands" style={{ padding: "72px 24px", background: BC.cream }}>
      <div style={{ maxWidth: 1080, margin: "0 auto 36px", textAlign: "center" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: BC.ink, fontWeight: 400, margin: "0 0 12px" }}>Explore Brands</h2>
        <p style={{ fontSize: 14.5, color: "rgba(22,40,31,0.6)", maxWidth: 560, margin: "0 auto" }}>How brands bring products into real celebrations.</p>
      </div>
      <CollaborationModels />

      <div style={{ maxWidth: 1080, margin: "44px auto 0" }}>
        <p style={{ fontSize: 11.5, fontWeight: 700, color: "rgba(22,40,31,0.4)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12, textAlign: "center" }}>Illustrative example — not a live listing</p>
        <div style={{ maxWidth: 420, margin: "0 auto", background: "#fff", border: `1px solid ${BC.accentBorder}`, borderRadius: 16, padding: 20, boxShadow: "0 8px 28px rgba(22,40,31,0.06)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: BC.ink, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 15 }}>LB</div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ fontSize: 14.5, fontWeight: 700, color: BC.ink }}>Little Bloom Co.</span>
                <ShieldCheck size={13} style={{ color: BC.accent }} />
              </div>
              <span style={{ fontSize: 11.5, color: "rgba(22,40,31,0.5)" }}>Home fragrance & candles</span>
            </div>
          </div>
          <p style={{ fontSize: 12.5, color: "rgba(22,40,31,0.6)", lineHeight: 1.6, margin: "0 0 12px" }}>Hand-poured soy candles & reed diffusers, sized for housewarmings and get-togethers.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
            {["Sampling", "Housewarming", "Get-Together", "Delhi NCR"].map((t) => (
              <span key={t} style={{ fontSize: 10.5, fontWeight: 600, color: BC.ink, background: "rgba(22,40,31,0.06)", borderRadius: 100, padding: "3px 9px" }}>{t}</span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled style={{ flex: 1, background: "transparent", border: "1px solid rgba(22,40,31,0.16)", color: BC.ink, fontSize: 12.5, fontWeight: 700, padding: "9px 0", borderRadius: 8, fontFamily: font, cursor: "default", opacity: 0.6 }}>View Brand</button>
            <button disabled style={{ flex: 1, background: BC.accentPale, border: "none", color: BC.accent, fontSize: 12.5, fontWeight: 700, padding: "9px 0", borderRadius: 8, fontFamily: font, cursor: "default", opacity: 0.6 }}>Request Collaboration</button>
          </div>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: 40 }}>
        <button onClick={onListBrand}
          style={{ background: BC.gradient, color: "#fff", fontSize: 14.5, fontWeight: 700, padding: "13px 26px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: font, display: "inline-flex", alignItems: "center", gap: 8 }}>
          List Your Brand <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

function ExploreCelebrationsSection({ onListCelebration }) {
  return (
    <section id="bc-celebrations" style={{ padding: "72px 24px", background: "#fff" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto 36px", textAlign: "center" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: BC.ink, fontWeight: 400, margin: "0 0 12px" }}>Explore Celebrations</h2>
        <p style={{ fontSize: 14.5, color: "rgba(22,40,31,0.6)", maxWidth: 580, margin: "0 auto" }}>Brand Connect supports every occasion already on Tendr.</p>
      </div>

      <div style={{ maxWidth: 1080, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px,1fr))", gap: 12 }}>
        {OCCASIONS.map((occ) => (
          <div key={occ.id} style={{ background: BC.cream, border: "1px solid rgba(22,40,31,0.07)", borderRadius: 14, padding: "16px 15px", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 18 }}>{occ.icon}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: BC.ink, lineHeight: 1.25 }}>{occ.name}</span>
            </div>
            <span style={{ fontSize: 11, color: "rgba(22,40,31,0.55)", lineHeight: 1.5 }}>{EXAMPLE_PRODUCTS[occ.id] || "Return gifts · party favours"}</span>
          </div>
        ))}
      </div>

      <div style={{ maxWidth: 1080, margin: "44px auto 0" }}>
        <p style={{ fontSize: 11.5, fontWeight: 700, color: "rgba(22,40,31,0.4)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12, textAlign: "center" }}>Illustrative example — not a live listing</p>
        <div style={{ maxWidth: 420, margin: "0 auto", background: BC.cream, border: "1px solid rgba(22,40,31,0.08)", borderRadius: 16, padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <PartyPopper size={16} style={{ color: BC.accent }} />
            <span style={{ fontSize: 14.5, fontWeight: 700, color: BC.ink }}>Housewarming</span>
            <span style={{ marginLeft: "auto", fontSize: 10.5, fontWeight: 700, color: "#16a34a", background: "rgba(22,163,74,0.1)", borderRadius: 100, padding: "3px 9px" }}>Verified host</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 14 }}>
            <span style={{ fontSize: 12, color: "rgba(22,40,31,0.6)", display: "flex", alignItems: "center", gap: 6 }}><Calendar size={12} /> 14 Jan 2027</span>
            <span style={{ fontSize: 12, color: "rgba(22,40,31,0.6)", display: "flex", alignItems: "center", gap: 6 }}><MapPin size={12} /> Noida, Sector 62</span>
            <span style={{ fontSize: 12, color: "rgba(22,40,31,0.6)", display: "flex", alignItems: "center", gap: 6 }}><Users size={12} /> ~35 guests · Adults</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
            {["Complimentary Sampling", "Home fragrance", "Pooja essentials"].map((t) => (
              <span key={t} style={{ fontSize: 10.5, fontWeight: 600, color: BC.ink, background: "rgba(22,40,31,0.06)", borderRadius: 100, padding: "3px 9px" }}>{t}</span>
            ))}
          </div>
          <button disabled style={{ width: "100%", background: BC.accentPale, border: "none", color: BC.accent, fontSize: 12.5, fontWeight: 700, padding: "9px 0", borderRadius: 8, fontFamily: font, cursor: "default", opacity: 0.6 }}>Express Interest</button>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: 40 }}>
        <button onClick={onListCelebration}
          style={{ background: "#fff", color: BC.ink, fontSize: 14.5, fontWeight: 700, padding: "13px 26px", borderRadius: 10, border: "1.5px solid rgba(22,40,31,0.18)", cursor: "pointer", fontFamily: font, display: "inline-flex", alignItems: "center", gap: 8 }}>
          List Your Celebration <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

function HowItWorks() {
  const [tab, setTab] = useState("brands");
  const steps = tab === "brands" ? BRAND_STEPS : HOST_STEPS;
  return (
    <section id="bc-how" style={{ padding: "72px 24px", background: BC.cream }}>
      <div style={{ maxWidth: 780, margin: "0 auto" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: BC.ink, fontWeight: 400, margin: "0 0 24px", textAlign: "center" }}>How It Works</h2>
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 30 }}>
          {[{ id: "brands", label: "For Brands" }, { id: "hosts", label: "For Hosts" }].map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ background: tab === t.id ? BC.gradient : "#fff", color: tab === t.id ? "#fff" : BC.ink, border: `1.5px solid ${tab === t.id ? "transparent" : "rgba(22,40,31,0.16)"}`, fontSize: 13.5, fontWeight: 700, padding: "9px 20px", borderRadius: 100, cursor: "pointer", fontFamily: font }}>
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {steps.map((s, i) => (
            <motion.div key={s} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 0.35, delay: i * 0.04 }}
              style={{ display: "flex", alignItems: "flex-start", gap: 14, padding: "13px 0", borderBottom: i < steps.length - 1 ? "1px dashed rgba(22,40,31,0.12)" : "none" }}>
              <span style={{ width: 26, height: 26, borderRadius: "50%", background: "rgba(22,40,31,0.06)", color: BC.ink, fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</span>
              <span style={{ fontSize: 14, color: BC.ink, paddingTop: 3, lineHeight: 1.5 }}>{s}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ForAudienceSection({ id, audience, benefits, onCta, ctaLabel, dark }) {
  return (
    <section id={id} style={{ padding: "72px 24px", background: dark ? BC.dark : "#fff" }}>
      <div style={{ maxWidth: 820, margin: "0 auto", textAlign: "center" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: dark ? "#F3F7F4" : BC.ink, fontWeight: 400, margin: "0 0 28px" }}>Benefits for {audience}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px,1fr))", gap: 10, marginBottom: 36 }}>
          {benefits.map((b) => (
            <div key={b} style={{ display: "flex", alignItems: "center", gap: 9, background: dark ? "rgba(255,255,255,0.05)" : BC.cream, border: `1px solid ${dark ? "rgba(255,255,255,0.1)" : "rgba(22,40,31,0.08)"}`, borderRadius: 11, padding: "11px 13px", textAlign: "left" }}>
              <Check size={15} style={{ color: BC.accentLight, flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: dark ? "rgba(243,247,244,0.85)" : "rgba(22,40,31,0.78)", lineHeight: 1.4 }}>{b}</span>
            </div>
          ))}
        </div>
        <button onClick={onCta}
          style={{ background: BC.gradient, color: "#fff", fontSize: 14.5, fontWeight: 700, padding: "13px 28px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: font, display: "inline-flex", alignItems: "center", gap: 8 }}>
          {ctaLabel} <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

function MyActivity() {
  return (
    <section id="bc-activity" style={{ padding: "72px 24px", background: BC.cream }}>
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: BC.ink, fontWeight: 400, margin: "0 0 10px", textAlign: "center" }}>My Activity</h2>
        <p style={{ fontSize: 13.5, color: "rgba(22,40,31,0.6)", textAlign: "center", maxWidth: 480, margin: "0 auto 32px" }}>Signed in with your existing Tendr account. Nothing to show yet — list a brand or celebration to start tracking it here.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))", gap: 16 }}>
          {[
            { label: "My Brand", items: ["Product listings", "Collaboration requests", "Upcoming & completed activations", "Activation reports"] },
            { label: "My Celebrations", items: ["Collaboration requests", "Confirmed brands", "Upcoming deliveries", "Completed collaborations"] },
          ].map((c) => (
            <div key={c.label} style={{ background: "#fff", border: "1px solid rgba(22,40,31,0.12)", borderRadius: 16, padding: "22px 22px" }}>
              <p style={{ fontSize: 14.5, fontWeight: 700, color: BC.ink, margin: "0 0 12px" }}>{c.label}</p>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "rgba(22,40,31,0.55)", lineHeight: 1.9 }}>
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
    <section id="bc-faq" style={{ padding: "72px 24px", background: "#fff" }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: BC.ink, fontWeight: 400, margin: "0 0 28px", textAlign: "center" }}>Frequently Asked Questions</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {FAQS.map((f, i) => (
            <div key={f.q} style={{ border: "1px solid rgba(22,40,31,0.1)", borderRadius: 12, overflow: "hidden" }}>
              <button onClick={() => setOpen(open === i ? -1 : i)}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "15px 16px", background: open === i ? "rgba(22,40,31,0.04)" : "#fff", border: "none", cursor: "pointer", textAlign: "left", fontFamily: font }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: BC.ink }}>{f.q}</span>
                <ChevronDown size={16} style={{ color: BC.ink, flexShrink: 0, transform: open === i ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }} />
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} style={{ overflow: "hidden" }}>
                    <p style={{ fontSize: 13.5, color: "rgba(22,40,31,0.65)", lineHeight: 1.7, margin: 0, padding: "0 16px 16px" }}>{f.a}</p>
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
    <section style={{ padding: "64px 24px 76px", background: BC.dark, textAlign: "center" }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <h2 style={{ fontFamily: serif, fontSize: "clamp(1.6rem,3vw,2.2rem)", color: "#F3F7F4", fontWeight: 400, margin: "0 0 14px" }}>Ready to get started?</h2>
        <p style={{ fontSize: 13.5, color: "rgba(243,247,244,0.6)", lineHeight: 1.7, margin: "0 0 28px" }}>We're reviewing every brand and celebration by hand while Brand Connect finds its feet in Delhi NCR — so expect a personal follow-up, not an instant match.</p>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap", marginBottom: 20 }}>
          <button onClick={onListBrand}
            style={{ background: BC.gradient, color: "#fff", fontSize: 14.5, fontWeight: 700, padding: "13px 26px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: font }}>List Your Brand</button>
          <button onClick={onListCelebration}
            style={{ background: "transparent", color: "#F3F7F4", fontSize: 14.5, fontWeight: 700, padding: "13px 26px", borderRadius: 10, border: "1.5px solid rgba(243,247,244,0.3)", cursor: "pointer", fontFamily: font }}>List Your Celebration</button>
        </div>
        <button onClick={onBack} style={{ background: "transparent", border: "none", color: "rgba(243,247,244,0.5)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: font, textDecoration: "underline", textUnderlineOffset: 3 }}>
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

  useEffect(() => {
    const t = setTimeout(() => setShowIntro(false), 1300);
    return () => clearTimeout(t);
  }, []);

  const goBack = () => navigate("/");
  const openBrand = () => setModal("brand");
  const openCelebration = () => setModal("celebration");

  return (
    <div style={{ fontFamily: font, background: BC.cream, minHeight: "100vh" }}>
      <Helmet>
        <title>Tendr Brand Connect — Bring Your Brand Into Real Celebrations</title>
        <meta name="description" content="Tendr Brand Connect connects emerging and homegrown brands with real celebrations across Delhi NCR — through complimentary product sampling." />
      </Helmet>

      <AnimatePresence>{showIntro && <IntroOverlay />}</AnimatePresence>

      <BCNav onBack={goBack} onListBrand={openBrand} onListCelebration={openCelebration} />
      <Hero />
      <WhatIs />
      <ExploreBrandsSection onListBrand={openBrand} />
      <ExploreCelebrationsSection onListCelebration={openCelebration} />
      <HowItWorks />
      <ForAudienceSection id="bc-for-brands" audience="Brands" benefits={BRAND_BENEFITS} onCta={openBrand} ctaLabel="List Your Brand" />
      <ForAudienceSection id="bc-for-hosts" audience="Hosts" benefits={HOST_BENEFITS} onCta={openCelebration} ctaLabel="List Your Celebration" dark />
      <MyActivity />
      <FAQ />
      <ClosingCTA onListBrand={openBrand} onListCelebration={openCelebration} onBack={goBack} />

      <AnimatePresence>
        {modal === "brand" && <BrandRegistrationForm onClose={() => setModal(null)} />}
        {modal === "celebration" && <CelebrationListingForm onClose={() => setModal(null)} />}
      </AnimatePresence>
    </div>
  );
}
