import React, { useState, useRef } from "react";
import { useDispatch } from "react-redux";
import { FUN_ACTIVITIES } from "../data/funActivitiesData";
import { addActivity } from "../redux/funActivitiesCartSlice";
import { syncCartToBackend } from "../utils/cartBookingSync";

const F     = "'Outfit', sans-serif";
const GOLD  = "#C47A2E";
const BROWN = "#2C1A0E";

// ── Quick View Modal (center screen) ─────────────────────────────────────────
function ActivityModal({ activity, onClose, onAddToCart }) {
  const isMob = window.innerWidth < 768;
  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.52)", zIndex: 100000, backdropFilter: "blur(4px)" }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "min(94vw,520px)", maxHeight: isMob ? "82vh" : "90vh", overflowY: "auto", background: "#FFFCF5", borderRadius: isMob ? 18 : 22, zIndex: 100001, fontFamily: F, boxShadow: "0 28px 70px rgba(0,0,0,0.22)" }}>

        {/* Hero image header */}
        <div style={{ position: "relative", height: isMob ? 180 : 240, borderRadius: isMob ? "18px 18px 0 0" : "22px 22px 0 0", overflow: "hidden", flexShrink: 0 }}>
          <img src={activity.image} alt={activity.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.15) 60%, transparent 100%)", pointerEvents: "none" }} />
          <button className="tap-target" onClick={onClose} style={{ position: "absolute", top: 10, right: 10, width: 32, height: 32, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.45)", color: "#fff", fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>×</button>
          {/* Name + price overlay at bottom */}
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: isMob ? "12px 14px" : "16px 20px", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
            <h2 style={{ fontSize: isMob ? 18 : 22, fontWeight: 900, color: "#fff", margin: 0, fontFamily: F, textShadow: "0 1px 6px rgba(0,0,0,0.5)" }}>{activity.name}</h2>
            <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontSize: 9, color: "rgba(255,255,255,0.7)", fontWeight: 700, letterSpacing: "0.08em", fontFamily: F }}>{activity.price === 0 ? "FREE" : "FIXED PRICE"}</span>
              <span style={{ fontSize: isMob ? 18 : 22, fontWeight: 900, color: "#CCAB4A", fontFamily: F, lineHeight: 1 }}>
                {activity.price === 0 ? "Free" : `₹${activity.price.toLocaleString("en-IN")}`}
                {activity.price > 0 && activity.perUnit && <span style={{ fontSize: isMob ? 10 : 12, fontWeight: 600, color: "rgba(255,255,255,0.75)" }}> {activity.unitLabel}</span>}
              </span>
            </div>
          </div>
        </div>

        <div style={{ padding: isMob ? "14px 16px calc(20px + env(safe-area-inset-bottom, 16px))" : "20px 24px calc(24px + env(safe-area-inset-bottom, 20px))" }}>
          {/* Info pills */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: isMob ? 10 : 14 }}>
            <span style={{ fontSize: isMob ? 11 : 12, color: "rgba(107, 58, 31, 0.7)", background: "#F9F5F0", padding: isMob ? "4px 10px" : "5px 12px", borderRadius: 100, fontFamily: F }}>⏱ {activity.duration}</span>
            <span style={{ fontSize: isMob ? 11 : 12, color: "rgba(107, 58, 31, 0.7)", background: "#F9F5F0", padding: isMob ? "4px 10px" : "5px 12px", borderRadius: 100, fontFamily: F }}>👥 {activity.guests}</span>
            <span style={{ fontSize: isMob ? 11 : 12, color: GOLD, background: `${GOLD}12`, padding: isMob ? "4px 10px" : "5px 12px", borderRadius: 100, fontWeight: 700, fontFamily: F }}>🎭 Fun Activity</span>
          </div>

          {/* Description */}
          <p style={{ fontSize: isMob ? 12 : 14, color: "#6B3A1F", lineHeight: 1.6, margin: `0 0 ${isMob ? 10 : 16}px`, fontFamily: F }}>{activity.desc}</p>

          {/* What's included */}
          <div style={{ background: "rgba(196,122,46,0.04)", borderRadius: 12, padding: isMob ? "10px 12px" : "14px 16px", marginBottom: isMob ? 10 : 16, border: `1px solid ${GOLD}18` }}>
            <p style={{ fontSize: 11, fontWeight: 800, color: GOLD, textTransform: "uppercase", letterSpacing: "0.08em", margin: `0 0 ${isMob ? 7 : 10}px`, fontFamily: F }}>What's Included</p>
            {activity.includes.map((item, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 7, marginBottom: 4 }}>
                <span style={{ color: GOLD, fontSize: 11, marginTop: 2 }}>✓</span>
                <span style={{ fontSize: isMob ? 11 : 13, color: BROWN, fontFamily: F }}>{item}</span>
              </div>
            ))}
          </div>

          {/* Perfect for */}
          <div style={{ marginBottom: isMob ? 10 : 18 }}>
            <p style={{ fontSize: 11, fontWeight: 800, color: BROWN, textTransform: "uppercase", letterSpacing: "0.08em", margin: `0 0 ${isMob ? 6 : 8}px`, fontFamily: F }}>Perfect For</p>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {activity.perfectFor.map(p => (
                <span key={p} style={{ fontSize: isMob ? 11 : 12, color: "#6B3A1F", background: "rgba(196,122,46,0.08)", padding: isMob ? "4px 10px" : "5px 12px", borderRadius: 100, fontFamily: F }}>✨ {p}</span>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: isMob ? 14 : 20 }}>
            {activity.tags.map(t => (
              <span key={t} style={{ fontSize: 10, color: GOLD, background: `${GOLD}12`, padding: "2px 8px", borderRadius: 100, fontWeight: 700, fontFamily: F }}>#{t}</span>
            ))}
          </div>

          {/* CTAs */}
          <button onClick={() => { onAddToCart(activity); onClose(); }}
            style={{ width: "100%", padding: isMob ? "12px" : "13px", borderRadius: 11, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: isMob ? 14 : 15, fontWeight: 800, cursor: "pointer", fontFamily: F, boxShadow: "0 4px 14px rgba(196,122,46,0.35)" }}>
            🛒 Save to Cart
          </button>
          <p style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", textAlign: "center", margin: "7px 0 0", fontFamily: F }}>
            Fixed price · Confirmed within 2 hrs · WhatsApp updates
          </p>
        </div>
      </div>
    </>
  );
}

// ── Single Card ───────────────────────────────────────────────────────────────
export function FunActivityCard({ activity, onQuickView, onAddToCart, isAiPick = false }) {
  const isMobile = window.innerWidth < 768;
  return (
    <div onClick={() => onQuickView(activity)}
      style={{ borderRadius: 11, overflow: "hidden", position: "relative", cursor: "pointer", aspectRatio: "3/4", transition: "transform 0.22s ease", minWidth: isMobile ? 114 : 160, flex: "0 0 auto", outline: isAiPick ? "2px solid #C47A2E" : "none", boxShadow: isAiPick ? "0 0 0 3px rgba(196,122,46,0.18)" : undefined }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-6px)"; }}
      onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}>

      <img src={activity.image} alt={activity.name} loading="lazy"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(28,14,4,0.92) 0%, rgba(28,14,4,0.28) 52%, transparent 100%)" }} />

      {/* AI Pick banner */}
      {isAiPick && (
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", padding: "4px 0", textAlign: "center", zIndex: 3 }}>
          <span style={{ fontSize: 8.5, fontWeight: 800, color: "#fff", letterSpacing: "0.08em", fontFamily: F }}>✨ FOR YOU</span>
        </div>
      )}

      {/* Price badge */}
      <div style={{ position: "absolute", top: isAiPick ? 26 : 10, right: 10, background: "rgba(28,14,4,0.62)", backdropFilter: "blur(6px)", borderRadius: 5, padding: "3px 8px" }}>
        <span style={{ fontSize: isMobile ? 10 : 10.5, fontWeight: 700, color: "#CCAB4A", fontFamily: F }}>₹{activity.price.toLocaleString("en-IN")}</span>
      </div>

      {/* Cart button */}
      <button
        onClick={e => { e.stopPropagation(); onAddToCart(activity); }}
        style={{ position: "absolute", top: isAiPick ? 26 : 10, left: 10, background: "rgba(28,14,4,0.62)", backdropFilter: "blur(6px)", borderRadius: 7, padding: "9px 10px", minHeight: 36, display: "flex", alignItems: "center", border: "1px solid rgba(196,122,46,0.38)", cursor: "pointer", fontFamily: F }}
      >
        <span style={{ fontSize: 9.5, fontWeight: 700, color: "#CCAB4A" }}>+ Cart</span>
      </button>

      {/* Bottom text */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: isMobile ? "8px 8px 10px" : "13px 13px 15px" }}>
        <div style={{ fontSize: isMobile ? 10.5 : 12.5, fontWeight: 700, color: "#fff", lineHeight: 1.3, marginBottom: 3, fontFamily: F }}>{activity.name}</div>
        <div style={{ fontSize: 10, color: "rgba(255,255,255,0.55)", lineHeight: 1.4, fontFamily: F }}>{activity.duration} · {activity.guests}</div>
      </div>
    </div>
  );
}

// ── Main Section Component ────────────────────────────────────────────────────
export default function FunActivitiesSection({ heading, subheading, activities = FUN_ACTIVITIES, grid = false }) {
  const dispatch = useDispatch();
  const [quickView, setQuickView] = useState(null);
  const scrollRef = useRef(null);

  // Read AI personalisation from sessionStorage (set by EventPlanning wizard)
  const aiPickIds = (() => {
    try {
      const recs = JSON.parse(sessionStorage.getItem('tendr_ai_recs') || 'null');
      return new Set(recs?.funActivityIds || []);
    } catch { return new Set(); }
  })();

  const pickedActivities = activities.filter(a => aiPickIds.has(a.id));
  const otherActivities  = activities.filter(a => !aiPickIds.has(a.id));

  const handleAddToCart = (activity) => {
    dispatch(addActivity({ id: activity.id, name: activity.name, emoji: activity.emoji, price: activity.price, perUnit: activity.perUnit, unitLabel: activity.unitLabel }));
    syncCartToBackend(localStorage.getItem('tendr_token'), 'fun-activities');
  };

  const scroll = (dir) => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  const renderCard = (a) => (
    <FunActivityCard key={a.id} activity={a} onQuickView={setQuickView} onAddToCart={handleAddToCart} isAiPick={aiPickIds.has(a.id)} />
  );

  return (
    <>
      <div style={{ fontFamily: F }}>
        {(heading || subheading) && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
            <div>
              {heading    && <h2 style={{ fontSize: "clamp(1.3rem,3vw,1.8rem)", fontWeight: 900, color: BROWN, margin: "0 0 5px", letterSpacing: "-0.01em", fontFamily: F }}>{heading}</h2>}
              {subheading && <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: 0, fontFamily: F }}>{subheading}</p>}
            </div>
          </div>
        )}

        {/* AI-personalised "For You" section */}
        {pickedActivities.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: GOLD, fontFamily: F }}>✨ Picked for your event</span>
              <div style={{ height: 1, flex: 1, background: "rgba(196,122,46,0.2)" }} />
            </div>
            <div style={{ display: "flex", gap: 14, overflowX: "auto", paddingBottom: 4, scrollbarWidth: "none" }}>
              {pickedActivities.map(renderCard)}
            </div>
            {otherActivities.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "18px 0 12px" }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", fontFamily: F }}>All activities</span>
                <div style={{ height: 1, flex: 1, background: "rgba(0,0,0,0.08)" }} />
              </div>
            )}
          </div>
        )}

        {grid ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(175px,1fr))", gap: 14 }}>
            {(pickedActivities.length > 0 ? otherActivities : activities).map(renderCard)}
          </div>
        ) : (
          <div style={{ position: "relative" }}>
            <div ref={scrollRef} style={{ display: "flex", gap: 14, overflowX: "auto", paddingBottom: 8, scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
              {(pickedActivities.length > 0 ? otherActivities : activities).map(renderCard)}
            </div>
            {activities.length > 3 && (
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 10 }}>
                {["←", "→"].map((dir, i) => (
                  <button key={dir} className="tap-target" onClick={() => scroll(i === 0 ? -1 : 1)}
                    style={{ width: 34, height: 34, borderRadius: "50%", border: `1.5px solid ${GOLD}30`, background: "#fff", color: GOLD, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F }}>
                    {dir}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {quickView && <ActivityModal activity={quickView} onClose={() => setQuickView(null)} onAddToCart={a => { handleAddToCart(a); setQuickView(null); }} />}
    </>
  );
}
