import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { OCCASIONS } from "../../data/occasions";
import HamburgerNav from "../../components/HamburgerNav";
import SEO from "../../components/SEO";
import tendrLogoImg from "../../assets/logos/tendr-logo-secondary.png";

const font = "'Outfit', sans-serif";

export default function OccasionsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const filtered = OCCASIONS.filter(o =>
    !search.trim() ||
    o.name.toLowerCase().includes(search.toLowerCase()) ||
    (o.localName || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ minHeight: "100vh", background: "#FFFAF5", fontFamily: font }}>
      <SEO title="What Are You Celebrating? — Tendr" description="Plan your occasion — décor ideas, gift suggestions, activities and vendor recommendations for every celebration." path="/occasions" />
      <HamburgerNav active="Occasions" hideTopBar />

      {/* Festive hero */}
      <div style={{
        background: "linear-gradient(135deg,#FFF0F8 0%,#FFFBEB 33%,#EFF6FF 66%,#F0FDF4 100%)",
        padding: "44px 24px 36px",
        textAlign: "center",
        borderBottom: "1px solid rgba(196,122,46,0.08)",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Decorative blobs */}
        <div style={{ position:"absolute", top:-40, left:-30, width:180, height:180, borderRadius:"50%", background:"rgba(244,114,182,0.08)", pointerEvents:"none" }} />
        <div style={{ position:"absolute", bottom:-30, right:-20, width:140, height:140, borderRadius:"50%", background:"rgba(96,165,250,0.07)", pointerEvents:"none" }} />

        {/* Back — the global top bar is hidden on this page, so this is the only way back */}
        <button className="tap-target" onClick={() => navigate(-1)} style={{ position:"absolute", top:"max(14px, env(safe-area-inset-top))", left:16, zIndex:2, width:34, height:34, borderRadius:"50%", border:"1.5px solid rgba(196,122,46,0.2)", background:"rgba(255,255,255,0.85)", color:"rgba(107, 58, 31, 0.7)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>

        {/* Brand mark */}
        <img src={tendrLogoImg} alt="tendr" style={{ position:"absolute", top:"max(18px, calc(env(safe-area-inset-top) + 4px))", left:60, zIndex:2, height:26, width:"auto" }} />

        <div style={{ position:"relative" }}>
          <div style={{ fontSize: 42, letterSpacing: 6, marginBottom: 14, lineHeight: 1 }}>🎂 💍 🍼 🎓</div>
          <p style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 10px" }}>🎉 Plan by Occasion</p>
          <h1 style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: "clamp(1.8rem,4vw,2.8rem)",
            fontWeight: 400,
            color: "#2C1A0E",
            margin: "0 0 8px",
            letterSpacing: "0.01em",
          }}>What are you celebrating?</h1>
          <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: "0 auto 20px", maxWidth: 360, lineHeight: 1.55 }}>
            Tap an occasion to explore décor ideas, gift suggestions and planning checklists.
          </p>

          {/* Search pill inside hero */}
          <div style={{ maxWidth: 380, margin: "0 auto", display: "flex", alignItems: "center", background: "#fff", border: "1.5px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "0 16px", gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(107, 58, 31, 0.7)" strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink: 0 }}>
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search occasions…"
              style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontSize: 14, fontFamily: font, color: "#2C1A0E", padding: "11px 0" }}
            />
            {search && (
              <button onClick={() => setSearch("")} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, padding: 0, lineHeight: 1 }}>✕</button>
            )}
          </div>
        </div>
      </div>

      {/* Card grid */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 20px 80px" }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 24px", background: "#fff", borderRadius: 16, border: "1.5px dashed rgba(196,122,46,0.2)" }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>🎉</div>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#2C1A0E", margin: "0 0 4px" }}>No occasions found</p>
            <p style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>Try a different search term</p>
          </div>
        ) : (
          <>
          <style>{`
            .occ-pg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:14px; }
            @media(max-width:560px){
              .occ-pg-grid { grid-template-columns:repeat(2,1fr)!important; gap:7px!important; }
              .occ-pg-cover { height:70px!important; }
              .occ-pg-info  { padding:6px 8px 8px!important; }
              .occ-pg-name  { font-size:11px!important; }
            }
          `}</style>
          <div className="occ-pg-grid">
            {filtered.map(occasion => (
              <button
                key={occasion.id}
                onClick={() => navigate(`/occasions/${occasion.id}`)}
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  border: "1.5px solid rgba(196,122,46,0.1)",
                  overflow: "hidden",
                  cursor: "pointer",
                  textAlign: "left",
                  boxShadow: "0 2px 10px rgba(139,69,19,0.05)",
                  transition: "transform 0.18s, box-shadow 0.18s",
                  fontFamily: font,
                  padding: 0,
                }}
                onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "0 10px 28px rgba(139,69,19,0.12)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 2px 10px rgba(139,69,19,0.05)"; }}
              >
                {/* Icon banner — no stock photo */}
                <div className="occ-pg-cover" style={{ height: 120, overflow: "hidden", position: "relative", background: `linear-gradient(160deg,${occasion.color || "#C47A2E"}3d,${occasion.color || "#C47A2E"}14)` }}>
                  <span aria-hidden style={{ position: "absolute", top: "8%", right: "10%", fontSize: 20, opacity: 0.35, transform: "rotate(10deg)" }}>✨</span>
                  <span aria-hidden style={{ position: "absolute", bottom: "12%", right: "20%", fontSize: 16, opacity: 0.3, transform: "rotate(-8deg)" }}>🎊</span>
                  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ fontSize: 44, filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.1))" }}>{occasion.icon}</span>
                  </div>
                </div>
                {/* Name only — no tagline, no chips */}
                <div className="occ-pg-info" style={{ padding: "10px 13px 12px" }}>
                  <div className="occ-pg-name" style={{ fontSize: 13, fontWeight: 800, color: "#2C1A0E", lineHeight: 1.25 }}>{occasion.name}</div>
                  {occasion.localName && (
                    <div style={{ fontSize: 10, color: "#C47A2E", fontWeight: 600, marginTop: 2 }}>{occasion.localName}</div>
                  )}
                </div>
              </button>
            ))}

            {/* Plan your own event card — always shown */}
            {!search.trim() && (
              <button
                onClick={() => navigate("/occasions/custom")}
                style={{
                  background: "linear-gradient(135deg,rgba(196,122,46,0.07) 0%,rgba(196,122,46,0.03) 100%)",
                  borderRadius: 16,
                  border: "1.5px dashed rgba(196,122,46,0.35)",
                  overflow: "hidden",
                  cursor: "pointer",
                  textAlign: "left",
                  boxShadow: "none",
                  transition: "transform 0.18s, box-shadow 0.18s, border-color 0.18s",
                  fontFamily: font,
                  padding: 0,
                }}
                onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "0 10px 28px rgba(139,69,19,0.10)"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.6)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.35)"; }}
              >
                <div className="occ-pg-cover" style={{ height: 120, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", position: "relative" }}>
                  <span style={{ fontSize: 44 }}>✨</span>
                </div>
                <div className="occ-pg-info" style={{ padding: "10px 13px 12px" }}>
                  <div className="occ-pg-name" style={{ fontSize: 13, fontWeight: 800, color: "#C47A2E", lineHeight: 1.25 }}>Your occasion not here?</div>
                  <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", fontWeight: 500, marginTop: 3, lineHeight: 1.4 }}>Tell us about it — we'll help you plan it</div>
                </div>
              </button>
            )}
          </div>
          </>
        )}
      </div>
    </div>
  );
}
