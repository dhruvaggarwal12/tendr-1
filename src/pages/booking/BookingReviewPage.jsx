import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { clearCart } from "../../redux/giftHamperCartSlice";
import { selectFunCartItems, selectFunCartTotal, clearFunCart, addActivity } from "../../redux/funActivitiesCartSlice";
import { FUN_ACTIVITIES } from "../../data/funActivitiesData";
import SEO from "../../components/SEO";
import { isValidFormat, parseCode, applyDiscount, DISCOUNT_PERCENT } from "../../utils/referral";
import { generateEventDetailsPDF } from "../../utils/pdfGenerator";

const BASE_URL = import.meta.env.VITE_BASE_URL;
import { clearFinalisedVendor } from "../../redux/listingFiltersSlice";
import { resetEventPlanning } from "../../redux/eventPlanningSlice";
import ListingsNav from "../../components/ListingsNav";
import HamburgerNav from "../../components/HamburgerNav";
import JourneyProgress from "../../components/JourneyProgress";
import BasicSpeedDial from "../../components/BasicSpeedDial";
import PerformerSuggestions from "../../components/PerformerSuggestions";
import QRCode from "qrcode";
import { GIG_PRO_TYPES } from "../../constants/performerCategories";

const PRICE_RANGES = {
  Caterer:      [50000,  300000],
  Decorator:    [30000,  200000],
  Photographer: [20000,  150000],
  "DJ Setup":   [15000,   80000],
  Venue:       [100000, 1000000],
  Makeup:       [10000,   75000],
  Mehndi:        [8000,   50000],
  Band:          [25000, 150000],
  Planner:       [50000, 300000],
  Other:         [20000, 100000],
};

const seedRandom = (str = "") => {
  let s = 0;
  for (let i = 0; i < str.length; i++) s += str.charCodeAt(i);
  const x = Math.sin(s + 1) * 10000;
  return x - Math.floor(x);
};

const vendorPrice = (vendor) => {
  const cat = vendor?.serviceType || vendor?.primaryService || "Other";
  const [min, max] = PRICE_RANGES[cat] || PRICE_RANGES.Other;
  const r = seedRandom(vendor?._id || cat);
  return Math.round((min + r * (max - min)) / 1000) * 1000;
};

const formatINR = (n) => "Rs." + Number(n).toLocaleString("en-IN");
const SERIF = "'Cormorant Garamond', Georgia, serif";

const LABEL_MAP = {
  eventName:      "Event Name",
  eventType:      "Event Type",
  guests:         "Guests",
  location:       "Location",
  date:           "Date",
};

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=400&q=80";

const ChevronIcon = ({ open }) => (
  <svg
    width="18" height="18" viewBox="0 0 18 18" fill="none"
    style={{ transition: "transform 0.22s ease", transform: open ? "rotate(180deg)" : "rotate(0deg)", flexShrink: 0 }}
  >
    <path d="M4.5 6.75L9 11.25L13.5 6.75" stroke="rgba(107, 58, 31, 0.7)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ── Terms & Conditions content ────────────────────────────────────────────────
const TC_CONTENT = {
  General: {
    title: "General Terms",
    icon: "📋",
    points: [
      "The advance you pay locks in your vendors and date. No one else gets your slot after this.",
      "Final balance is due as per the schedule we share after confirmation — usually split into 1–2 parts.",
      "Cancellation refunds: 7+ days before → 50% back · 3–6 days before → 25% back · Under 72 hours → no refund, vendors have already blocked their time · Same-day or next-day bookings → no refund applies at all.",
      "If something changes on your end (guest count, venue, timing) — tell us 5 days before and we'll sort it. Last minute changes may cost extra.",
      "If a vendor cancels on you — that's on us to fix. Full refund of advance or we find you a replacement, your call.",
    ],
  },
  Decorator: {
    title: "Decorator",
    icon: "🎨",
    points: [
      "Whatever design, palette, and theme we've finalised — that's what gets executed. Changes after this point may cost extra.",
      "Please make sure the venue allows the team in 2–3 hours before the event. If they can't get access on time, we can't guarantee the setup will be complete — that's not on them.",
      "Decoration involves tape, pins, and sometimes small fixings on walls. Minor marks or nail holes are a normal part of the process — please check with your venue in advance if this is a concern.",
      "Props, stands, and equipment go back with the decorator after the event. Please make sure nothing is missing or damaged by guests.",
    ],
  },
  Caterer: {
    title: "Caterer",
    icon: "🍽️",
    points: [
      "Final headcount is locked 48 hours before. Food is prepared based on that number — we can't refund for fewer guests after that point.",
      "If you have any allergies or specific dietary needs in your guest list, please tell us now if you haven't already.",
      "We strongly suggest tasting the food before service begins — if anything needs adjusting, that's the right time to flag it. Changes after service has started may not be possible.",
      "Please do a quick plate and utensil count with the team before service starts — this avoids any confusion at the end of the event.",
      "Extra time beyond the agreed service window will be billed separately.",
    ],
  },
  "DJ Setup": {
    title: "DJ",
    icon: "🎧",
    points: [
      "Share your must-play and do-not-play songs before the event — the earlier the better.",
      "The booking covers the agreed number of hours. Short breaks of 5–10 minutes are normal. If you want to extend beyond the agreed time, that'll be charged at the hourly rate we agreed on.",
      "Please make sure the venue has a proper, stable power connection ready. Technical issues from bad or unstable power aren't the DJ's fault.",
      "If the venue has a noise curfew or local authorities ask to stop early — that's outside anyone's control and no refund applies for time lost due to that.",
    ],
  },
  Photographer: {
    title: "Photographer / Videographer",
    icon: "📸",
    points: [
      "At the start of the event, please take 2 minutes to introduce the photographer to key people — parents, couple, close family — and share who the important moments are with. This makes a huge difference to the final album.",
      "Edited photos come within 15–21 days. Videos take longer — 30–45 days depending on the package.",
      "If you have a shot list, share it before the event. We'll do our best but can't guarantee every shot, especially in crowded or outdoor settings.",
      "Raw/unedited files are only included if it was part of your package.",
    ],
  },
};

// Map vendor serviceType → T&C key
const TC_KEY_MAP = {
  Decorator:    "Decorator",
  Caterer:      "Caterer",
  "DJ Setup":   "DJ Setup",
  Photographer: "Photographer",
  Videographer: "Photographer",
};

function TnCModal({ onClose, vendorTypes }) {
  const font = "'Outfit', sans-serif";
  const relevantKeys = ["General", ...vendorTypes.map(t => TC_KEY_MAP[t]).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i)];

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 10200, background: "rgba(10,4,0,0.7)", backdropFilter: "blur(6px)" }} />
      <div style={{
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        zIndex: 10201, width: "min(92vw, 560px)", maxHeight: "80vh",
        background: "#FFFCF5", borderRadius: 20, display: "flex", flexDirection: "column",
        boxShadow: "0 32px 80px rgba(44,26,14,0.25)", fontFamily: font,
        border: "1px solid rgba(201,135,58,0.2)",
      }}>
        {/* Header */}
        <div style={{ padding: "18px 22px 14px", borderBottom: "1px solid rgba(201,135,58,0.12)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E" }}>Terms & Conditions</div>
            <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Please read before confirming your booking</div>
          </div>
          <button className="tap-target" onClick={onClose} style={{ width: 30, height: 30, borderRadius: "50%", border: "1px solid rgba(201,135,58,0.2)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
        </div>

        {/* Scrollable content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "18px 22px 24px" }}>
          {relevantKeys.map((key, idx) => {
            const section = TC_CONTENT[key];
            if (!section) return null;
            return (
              <div key={key} style={{ marginBottom: idx < relevantKeys.length - 1 ? 24 : 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 16 }}>{section.icon}</span>
                  <span style={{ fontSize: 13, fontWeight: 800, color: "#2C1A0E", textTransform: "uppercase", letterSpacing: "0.06em" }}>{section.title}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {section.points.map((pt, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                      <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#C9873A", flexShrink: 0, marginTop: 7 }} />
                      <span style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.6 }}>{pt}</span>
                    </div>
                  ))}
                </div>
                {idx < relevantKeys.length - 1 && <div style={{ height: 1, background: "rgba(201,135,58,0.1)", marginTop: 20 }} />}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div style={{ padding: "14px 22px", borderTop: "1px solid rgba(201,135,58,0.12)", flexShrink: 0 }}>
          <button onClick={onClose} style={{ width: "100%", padding: "11px", borderRadius: 11, border: "none", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
            Got it
          </button>
        </div>
      </div>
    </>
  );
}

// ── People Also Get — horizontal scroll product section ─────────────────────
const GIFT_HAMPER_CARDS = [
  { id: "gh-1", name: "Birthday Hamper", image: "https://images.unsplash.com/photo-1607344645866-009c320b63e0?w=400&q=80", price: "₹799 – ₹2,499", desc: "Curated birthday gift hampers with chocolates, candles, personalised cards & more.", tags: ["Birthday", "Gift"] },
  { id: "gh-2", name: "Anniversary Box", image: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=400&q=80", price: "₹1,199 – ₹3,999", desc: "Premium anniversary hampers with wine glasses, chocolates, and personalised keepsakes.", tags: ["Anniversary", "Luxury"] },
  { id: "gh-3", name: "Festive Hamper", image: "https://images.unsplash.com/photo-1512909006721-3d6018887383?w=400&q=80", price: "₹599 – ₹1,999", desc: "Beautifully packed festive hampers perfect for Diwali, Rakhi & other celebrations.", tags: ["Festive", "Gift"] },
  { id: "gh-4", name: "Custom Cake", image: "https://images.unsplash.com/photo-1558636508-e0db3814bd1d?w=400&q=80", price: "₹899 – ₹4,999", desc: "Personalised photo or theme cakes delivered fresh across Delhi NCR.", tags: ["Cake", "Custom"] },
];

function PeopleAlsoGet({ faItems, dispatch, navigate, addActivity }) {
  const [paxModal, setPaxModal] = React.useState(null); // { type: "activity"|"hamper", item }

  const font = "'Outfit', sans-serif";
  const serif = "'Cormorant Garamond', Georgia, serif";

  // First 5 fun activities as product cards
  const activityCards = FUN_ACTIVITIES.slice(0, 5);

  return (
    <div style={{ marginTop: 40, marginBottom: 8, background: "#F5EEE5", border: "1px solid rgba(201,135,58,0.12)", borderRadius: 16, padding: "20px 18px 22px" }}>
      <style>{`
        .pag-scroll::-webkit-scrollbar { display: none; }
        .pag-scroll { -ms-overflow-style: none; scrollbar-width: none; }
        .pag-card { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .pag-card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(44,26,14,0.13) !important; }
      `}</style>

      {/* Section header — zone 2 of the page */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16, paddingRight: 4, gap: 12 }}>
        <div>
          <p style={{ fontSize: 10.5, fontWeight: 700, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 4px" }}>02 — Optional Additions</p>
          <h3 style={{ fontFamily: serif, fontSize: 24, fontWeight: 600, color: "#1C0A04", margin: "0 0 4px", lineHeight: 1.2 }}>Make your celebration extra special</h3>
          <p style={{ fontSize: 12.5, color: "#8a6a4a", margin: 0 }}>Discover a few more things to make the day memorable.</p>
        </div>
        <button onClick={() => navigate("/fun-activities")} style={{ fontSize: 11, fontWeight: 700, color: "#C9873A", background: "none", border: "none", cursor: "pointer", fontFamily: font, padding: 0, textDecoration: "underline", textUnderlineOffset: 2, flexShrink: 0, whiteSpace: "nowrap", marginTop: 2 }}>
          View all →
        </button>
      </div>

      {/* Fun Activities row */}
      <p style={{ fontSize: 11, fontWeight: 700, color: "#6B3A1F", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 10px" }}>Fun Activities</p>
      <div className="pag-scroll" style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 4, marginBottom: 20 }}>
        {activityCards.map(act => {
          const alreadyAdded = faItems.some(i => i.id === act.id);
          return (
            <div key={act.id} className="pag-card" onClick={() => setPaxModal({ type: "activity", item: act })}
              style={{ flexShrink: 0, width: 140, borderRadius: 14, overflow: "hidden", background: "#fff", border: "1px solid rgba(201,135,58,0.14)", boxShadow: "0 2px 10px rgba(44,26,14,0.06)", cursor: "pointer" }}>
              <div style={{ height: 115, overflow: "hidden" }}>
                <img src={act.image} alt={act.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} loading="lazy" />
              </div>
              <div style={{ padding: "9px 10px 10px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#1C0A04", marginBottom: 2, lineHeight: 1.3 }}>{act.name}</div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#C9873A", marginBottom: 6 }}>₹{act.price.toLocaleString("en-IN")}</div>
                <button onClick={e => { e.stopPropagation(); if (!alreadyAdded) dispatch(addActivity(act)); }}
                  style={{ width: "100%", padding: "6px 0", borderRadius: 8, border: "none", background: alreadyAdded ? "rgba(201,135,58,0.12)" : "linear-gradient(135deg,#C9873A,#CCAB4A)", color: alreadyAdded ? "#C9873A" : "#fff", fontSize: 11, fontWeight: 700, cursor: alreadyAdded ? "default" : "pointer", fontFamily: font, touchAction: "manipulation" }}>
                  {alreadyAdded ? "✓ Added" : "Add +"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gift Hampers & Cakes row */}
      <p style={{ fontSize: 11, fontWeight: 700, color: "#6B3A1F", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 10px" }}>Gift Hampers &amp; Cakes</p>
      <div className="pag-scroll" style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 4 }}>
        {GIFT_HAMPER_CARDS.map(g => (
          <div key={g.id} className="pag-card" onClick={() => setPaxModal({ type: "hamper", item: g })}
            style={{ flexShrink: 0, width: 140, borderRadius: 14, overflow: "hidden", background: "#fff", border: "1px solid rgba(201,135,58,0.14)", boxShadow: "0 2px 10px rgba(44,26,14,0.06)", cursor: "pointer" }}>
            <div style={{ height: 115, overflow: "hidden" }}>
              <img src={g.image} alt={g.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} loading="lazy" />
            </div>
            <div style={{ padding: "9px 10px 10px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#1C0A04", marginBottom: 2, lineHeight: 1.3 }}>{g.name}</div>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "#C9873A", marginBottom: 6 }}>{g.price}</div>
              <button onClick={e => { e.stopPropagation(); navigate("/gift-hampers-cakes"); }}
                style={{ width: "100%", padding: "6px 0", borderRadius: 8, border: "none", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font, touchAction: "manipulation" }}>
                Browse →
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Product Quick-View Modal */}
      {paxModal && (
        <>
          <div onClick={() => setPaxModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(10,4,0,0.65)", zIndex: 10200, backdropFilter: "blur(8px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 10201, background: "#FFFCF5", borderRadius: 22, width: "90%", maxWidth: 400, maxHeight: "88vh", display: "flex", flexDirection: "column", boxShadow: "0 28px 72px rgba(28,10,4,0.35)", overflow: "hidden", fontFamily: font }}>
            {/* Photo */}
            <div style={{ position: "relative", height: 200, flexShrink: 0 }}>
              <img src={paxModal.item.image} alt={paxModal.item.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(28,10,4,0.7) 0%, transparent 50%)" }} />
              <button className="tap-target" onClick={() => setPaxModal(null)}
                style={{ position: "absolute", top: 12, right: 12, width: 32, height: 32, borderRadius: "50%", border: "none", background: "rgba(28,10,4,0.6)", color: "#fff", fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(4px)" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
              <div style={{ position: "absolute", bottom: 14, left: 16 }}>
                <div style={{ fontSize: 16, fontFamily: serif, fontWeight: 400, color: "#FFF8EC", marginBottom: 3 }}>{paxModal.item.name}</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#CCAB4A" }}>
                  {paxModal.type === "activity" ? `₹${paxModal.item.price.toLocaleString("en-IN")}` : paxModal.item.price}
                </div>
              </div>
            </div>
            {/* Body */}
            <div style={{ padding: "18px 20px", overflowY: "auto", flex: 1 }}>
              {paxModal.type === "activity" && (
                <>
                  <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
                    {[{ label: "Duration", val: paxModal.item.duration }, { label: "Guests", val: paxModal.item.guests }].map(({ label, val }) => (
                      <div key={label} style={{ flex: 1, background: "rgba(201,135,58,0.07)", borderRadius: 10, padding: "8px 10px" }}>
                        <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 3 }}>{label}</div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#1C0A04" }}>{val}</div>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.65, margin: "0 0 14px" }}>{paxModal.item.desc}</p>
                  {paxModal.item.includes?.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                      <p style={{ fontSize: 10, fontWeight: 700, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 8px" }}>What's included</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                        {paxModal.item.includes.map((inc, i) => (
                          <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: "#4A2C0E" }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#C9873A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}><polyline points="20 6 9 17 4 12"/></svg>
                            {inc}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              {paxModal.type === "hamper" && (
                <>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                    {paxModal.item.tags.map(t => <span key={t} style={{ fontSize: 10, fontWeight: 700, color: "#C9873A", background: "rgba(201,135,58,0.1)", borderRadius: 100, padding: "3px 10px", border: "1px solid rgba(201,135,58,0.2)" }}>{t}</span>)}
                  </div>
                  <p style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.65, margin: "0 0 8px" }}>{paxModal.item.desc}</p>
                  <p style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>Customisation available. Delivery across Delhi NCR.</p>
                </>
              )}
            </div>
            {/* Footer CTA */}
            <div style={{ padding: "12px 20px", paddingBottom: "max(16px, env(safe-area-inset-bottom))", borderTop: "1px solid rgba(201,135,58,0.1)", flexShrink: 0 }}>
              {paxModal.type === "activity" ? (() => {
                const alreadyAdded = false; // simplified — full form handled on activities page
                return (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => { dispatch(addActivity(paxModal.item)); setPaxModal(null); }}
                      style={{ flex: 1, padding: "12px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font, touchAction: "manipulation" }}>
                      Add to Event
                    </button>
                    <button onClick={() => navigate("/fun-activities")}
                      style={{ padding: "12px 16px", borderRadius: 12, border: "1.5px solid rgba(201,135,58,0.3)", background: "#fff", color: "#C9873A", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                      See All
                    </button>
                  </div>
                );
              })() : (
                <button onClick={() => { setPaxModal(null); navigate("/gift-hampers-cakes"); }}
                  style={{ width: "100%", padding: "13px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font, touchAction: "manipulation" }}>
                  Browse Gift Hampers →
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const BookingReviewPage = () => {
  const navigate  = useNavigate();
  const location  = useLocation();
  const dispatch  = useDispatch();
  const token     = useSelector((s) => s.auth.token);
  const faItems    = useSelector(selectFunCartItems);
  const faTotal    = useSelector(selectFunCartTotal);
  const faBooking  = (() => { try { return JSON.parse(sessionStorage.getItem("fa_booking")  || "null"); } catch { return null; } })();
  const currentUser = useSelector((s) => s.auth.user);
  const myOrderConversationId = (() => { try { return localStorage.getItem('tendr:my-order-finalised') || null; } catch { return null; } })();
  const [myOrderPlans, setMyOrderPlans] = useState([]);
  const [showConfirmPopup, setShowConfirmPopup] = useState(false);
  const [tcAgreed, setTcAgreed]     = useState(false);
  const [showTcModal, setShowTcModal] = useState(false);
  // Artist/performer bookings pay via an in-app UPI QR shown on this page,
  // instead of the WhatsApp hand-off every other vendor category uses.
  // null = closed, { amount, vendorName, upiId, dataUri } = ready, { error, vendorName } = no UPI on file.
  const [payQrModal, setPayQrModal] = useState(null);
  const [payQrLoading, setPayQrLoading] = useState(false);

  // Referral code state — persisted to sessionStorage so navigating away and back doesn't lose it
  const [referralInput, setReferralInput] = useState(() => sessionStorage.getItem("wr_referralInput") || "");
  const [referralState, setReferralState] = useState(null);
  const [appliedCode, setAppliedCode] = useState(() => sessionStorage.getItem("wr_appliedCode") || null);
  const [referralExpanded, setReferralExpanded] = useState(false);

  const validateReferral = () => {
    const raw = parseCode(referralInput);
    if (!isValidFormat(raw)) { setReferralState("invalid"); return; }
    // Own-code and existence checks happen server-side at /referrals/apply (customer codes
    // now rotate monthly — see backend routes/referral.js — so there's no local value to
    // compare against here anymore); this just accepts anything correctly formatted for the
    // discount preview, same as before.
    setAppliedCode(raw);
    setReferralState("valid");
  };

  const removeReferral = () => {
    setAppliedCode(null);
    setReferralState(null);
    setReferralInput("");
  };

  const finalisedVendors = useSelector((s) => s.listingFilters.finalisedVendors || {});
  const compareSelected  = useSelector((s) => s.listingFilters.compareSelected || []);
  const formData         = useSelector((s) => s.eventPlanning.formData || {});
  const categoryBudgets  = useSelector((s) => s.eventPlanning.categoryBudgets || {});
  const bookingType      = useSelector((s) => s.eventPlanning.bookingType);
  const isLetUsDoIt      = bookingType === "let-us-do-it";

  // Smart Plan detection — Concierge entry with _id "concierge" means customer finalised a Smart Plan
  const isSmartPlan = !!(finalisedVendors.Concierge?.[0]?._id === "concierge" || finalisedVendors.Concierge?._id === "concierge");
  const smartPlanData = (() => {
    if (!isSmartPlan) return null;
    try { return JSON.parse(localStorage.getItem("tendr_smart_plan") || "null"); } catch { return null; }
  })();
  // Live vendorSlots (with admin-set quotedPrice/priceFinalized per category) — the
  // localStorage snapshot above is only the plan as it was at creation, so this polls
  // the real document the same way admin's chat-panel price inputs write to it.
  const [liveSmartPlan, setLiveSmartPlan] = useState(null);
  useEffect(() => {
    if (!isSmartPlan || !smartPlanData?._id) return;
    const poll = () => {
      fetch(`${BASE_URL}/smart-plans/${smartPlanData._id}`)
        .then(r => r.ok ? r.json() : null)
        .then(data => { if (data?.plan) setLiveSmartPlan(data.plan); })
        .catch(() => {});
    };
    poll();
    const interval = setInterval(poll, 20000);
    return () => clearInterval(interval);
  }, [isSmartPlan, smartPlanData?._id]);
  const smartPlanSlots = liveSmartPlan?.vendorSlots || smartPlanData?.vendorSlots || [];
  const smartPlanAnyFinalized = smartPlanSlots.some(slot => slot.priceFinalized);
  // Once admin has priced and locked at least one category, the real total only counts
  // what's actually locked in — same "unfinalized prices don't count" rule My Order uses.
  const smartPlanTotal = smartPlanAnyFinalized
    ? smartPlanSlots.reduce((s, slot) => s + (slot.priceFinalized ? (Number(slot.quotedPrice) || 0) : 0), 0)
    : smartPlanSlots.reduce((s, slot) => s + (Number(slot.estimatedCost) || 0), 0);
  const fmtBudget = (n) => n ? `₹${Number(n).toLocaleString("en-IN")}` : null;

  // Corporate features — admin only
  const isCorporate  = formData.eventType === "Corporate Event" && user?.isAdmin;
  const headcount    = parseInt(formData.guests) || 0;
  const [gstReceived, setGstReceived] = useState({}); // { [serviceType]: bool }

  // Redirect to dashboard if booking already submitted or paid (no active items pending)
  useEffect(() => {
    if (!token) return;
    const hasActiveVendors = Object.keys(finalisedVendors).length > 0;
    if (hasActiveVendors || faItems.length > 0 || myOrderConversationId) return;
    fetch(`${BASE_URL}/event-plans`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        const plans = data.plans || data.eventPlans || (Array.isArray(data) ? data : []);
        const hasAnyBooking = plans.some(p => ["submitted", "draft", "in_progress", "completed"].includes(p.status));
        if (hasAnyBooking) {
          navigate("/dashboard", { replace: true });
        }
      })
      .catch(() => {});
  }, [token]); // eslint-disable-line

  // Normalize finalisedVendors — values are now arrays of vendors per category
  const normEntries = Object.entries(finalisedVendors).map(([cat, val]) => [
    cat, Array.isArray(val) ? val : [val],
  ]);

  // Selected vendor per category (defaults to first in each category)
  const [selectedPerCat, setSelectedPerCat] = useState(() => {
    const init = {};
    Object.entries(finalisedVendors).forEach(([cat, val]) => {
      const arr = Array.isArray(val) ? val : [val];
      if (arr[0]) init[cat] = arr[0]._id;
    });
    return init;
  });
  const selectVendorForCat = (cat, vendorId) =>
    setSelectedPerCat(prev => ({ ...prev, [cat]: vendorId }));

  // vendorEntries for backward-compat: use the SELECTED vendor per category
  const vendorEntries = normEntries.map(([cat, arr]) => {
    const selId = selectedPerCat[cat];
    const selVendor = arr.find(v => v._id === selId) || arr[0];
    return [cat, selVendor];
  });

  const [showContinuePopup, setShowContinuePopup] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const handleDownloadPlan = async () => {
    setPdfLoading(true);
    try {
      const confirmedVendors = vendorEntries.map(([cat, v]) => ({
        _id: v?._id,
        name: v?.name || cat,
        serviceType: cat,
      }));
      const vendorPricing = Object.fromEntries(
        Object.values(priceMap)
          .filter(p => p.amount && p.vendorName)
          .map(p => [p.vendorName, p.amount])
      );
      await generateEventDetailsPDF({
        eventSummary: {
          ...formData,
          categoryBudgets,
          bookingType,
        },
        confirmedVendors,
        pinnedMessages: pinnedMap,
        vendorPricing,
        userName: currentUser?.name || currentUser?.fullName || currentUser?.phone || "",
      });
    } finally {
      setPdfLoading(false);
    }
  };

  // Fetch real prices, booking summary and pinned messages from vendor conversations
  const [priceMap, setPriceMap] = useState({});
  const [summaryMap, setSummaryMap] = useState({});
  const [pinnedMap, setPinnedMap] = useState({}); // { vendorId: [pinnedMsg, ...] }
  useEffect(() => {
    if (!token) return;
    fetch(`${BASE_URL}/conversations`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then(r => r.ok ? r.json() : { conversations: [] })
      .then(async data => {
        const pm = {};
        const sm = {};
        const pinned = {};
        const convList = data.conversations || [];

        convList.forEach(c => {
          const vid = c.vendorId?._id || c.vendorId;
          const key = vid ? vid.toString() : (c.serviceType ? `__svc__${c.serviceType}` : null);
          if (!key) return;
          if (c.vendorPrice?.amount > 0) {
            pm[key] = {
              amount: c.vendorPrice.amount, vendorName: c.vendorPrice.vendorName || "Tendr Team", service: c.vendorPrice.service || c.serviceType, confirmed: true,
              vendorUpiId: c.vendorId?.upiId || "", vendorServiceType: c.vendorId?.serviceType || "",
            };
          }
          if (c.bookingSummary) sm[key] = c.bookingSummary;
          // Try pinned from list response first
          if (c.pinnedMessages?.length) {
            pinned[key] = c.pinnedMessages.map(m => typeof m === "string" ? m : m.content || m.text || "");
          }
        });

        // For conversations where pinned is still empty, fetch individual to get full pinnedMessages
        const toFetch = convList.filter(c => {
          const vid = c.vendorId?._id || c.vendorId;
          const key = vid ? vid.toString() : (c.serviceType ? `__svc__${c.serviceType}` : null);
          return key && !pinned[key];
        });

        await Promise.allSettled(toFetch.map(c =>
          fetch(`${BASE_URL}/conversations/${c._id}`, {
            headers: { Authorization: `Bearer ${token}` },
            credentials: "include",
          })
            .then(r => r.ok ? r.json() : null)
            .then(full => {
              if (!full) return;
              const vid = c.vendorId?._id || c.vendorId;
              const key = vid ? vid.toString() : (c.serviceType ? `__svc__${c.serviceType}` : null);
              if (!key) return;
              const msgs = full.pinnedMessages || full.conversation?.pinnedMessages || [];
              if (msgs.length) pinned[key] = msgs.map(m => typeof m === "string" ? m : m.content || m.text || "");
            })
            .catch(() => {})
        ));

        setPriceMap(pm);
        setSummaryMap(sm);
        setPinnedMap(pinned);
      })
      .catch(() => {});
  }, [token]);

  // Fetch My Order event plans (for per-category prices on Review & Pay)
  useEffect(() => {
    if (!token || !myOrderConversationId) return;
    fetch(`${BASE_URL}/event-plans`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.plans) setMyOrderPlans(data.plans); })
      .catch(() => {});
  }, [token, myOrderConversationId]); // eslint-disable-line

  // Auto-refresh every 20s so admin price/pinned updates appear without reload
  useEffect(() => {
    if (!token) return;
    const refresh = async () => {
      try {
        const r = await fetch(`${BASE_URL}/conversations`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include",
        });
        const data = r.ok ? await r.json() : { conversations: [] };
        const convList = data.conversations || [];

        const pm = {};
        const sm = {};
        const pinned = {};

        // First pass — read list response
        convList.forEach(c => {
          const vid = c.vendorId?._id || c.vendorId;
          const key = vid ? vid.toString() : (c.serviceType ? `__svc__${c.serviceType}` : null);
          if (!key) return;
          if (c.vendorPrice?.amount > 0) pm[key] = {
            amount: c.vendorPrice.amount, vendorName: c.vendorPrice.vendorName || "Tendr Team", service: c.vendorPrice.service || c.serviceType, confirmed: true,
            vendorUpiId: c.vendorId?.upiId || "", vendorServiceType: c.vendorId?.serviceType || "",
          };
          if (c.bookingSummary) sm[key] = c.bookingSummary;
          // Always reset pinned — use empty array if list says no pins
          pinned[key] = (c.pinnedMessages || []).map(m => typeof m === "string" ? m : m.content || m.text || "").filter(Boolean);
        });

        // Second pass — individual fetches to get authoritative pinnedMessages from DB
        await Promise.allSettled(convList.map(async c => {
          const vid = c.vendorId?._id || c.vendorId;
          const key = vid ? vid.toString() : (c.serviceType ? `__svc__${c.serviceType}` : null);
          if (!key) return;
          try {
            const r2 = await fetch(`${BASE_URL}/conversations/${c._id}`, {
              headers: { Authorization: `Bearer ${token}` },
              credentials: "include",
            });
            if (!r2.ok) return;
            const full = await r2.json();
            const msgs = full.pinnedMessages || full.conversation?.pinnedMessages || [];
            // Always overwrite with authoritative DB value (handles unpins too)
            pinned[key] = msgs.map(m => typeof m === "string" ? m : m.content || m.text || "").filter(Boolean);
          } catch {}
        }));

        setPriceMap(pm);
        setSummaryMap(sm);
        setPinnedMap(pinned);
      } catch {}
    };

    const interval = setInterval(refresh, 20000);
    return () => clearInterval(interval);
  }, [token]);

  const priceKey = (vendor) =>
    vendor?._id ? vendor._id.toString() : (vendor?.serviceType ? `__svc__${vendor.serviceType}` : null);
  const getPrice = (vendor) => priceMap[priceKey(vendor)]?.amount ?? null;
  const isConfirmed = (vendor) => !!priceMap[priceKey(vendor)]?.confirmed;
  // Artist/performer bookings pay via an in-app UPI QR instead of the WhatsApp
  // hand-off every other vendor category uses — see the Pay button handler below.
  const isArtistVendor = (vendor) =>
    GIG_PRO_TYPES.includes(vendor?.serviceType) || GIG_PRO_TYPES.includes(priceMap[priceKey(vendor)]?.vendorServiceType);
  const getVendorUpiId = (vendor) => priceMap[priceKey(vendor)]?.vendorUpiId || "";

  const prices = vendorEntries.reduce((acc, [key, v]) => {
    acc[key] = getPrice(v);
    return acc;
  }, {});
  // For Smart Plan: use the estimated slot total directly; otherwise use admin-confirmed priceMap
  const confirmedTotal = isSmartPlan
    ? smartPlanTotal
    : Object.values(prices).filter(p => p !== null).reduce((a, b) => a + b, 0);
  const allConfirmed = isSmartPlan
    ? (smartPlanSlots.length > 0 && smartPlanSlots.every(slot => slot.priceFinalized))
    : vendorEntries.every(([, v]) => isConfirmed(v));
  const anyPriceUnset = isSmartPlan
    ? smartPlanSlots.some(slot => !slot.priceFinalized)
    : vendorEntries.some(([, v]) => getPrice(v) === null);

  // My Order (Fun Activities / Gift Hampers / Stationery / vendor-enquiry shortlist, priced
  // by admin in chat) — only a plan admin has actually finalized counts toward what's charged.
  // A typed-but-not-yet-finalized quotedPrice is shown in the list below as "Price pending",
  // same as before, but never added to the real total or the payment amount.
  const myOrderFinalizedPlans = myOrderPlans.filter(p => p.priceFinalized);
  const myOrderFinalizedTotal = myOrderFinalizedPlans.reduce((s, p) => s + (p.quotedPrice || 0), 0);
  // Pure My Order checkout: nothing from the traditional vendor/Fun-Activities booking flow
  // is in play, so Proceed should go straight to real payment instead of the WhatsApp hand-off.
  const isPureMyOrderCheckout = myOrderFinalizedTotal > 0 && confirmedTotal === 0 && faTotal === 0 && !isSmartPlan;
  // Artist/performer checkout: every finalised vendor here is an artist/performer
  // category with a confirmed price — pay via an in-app UPI QR instead of the
  // WhatsApp hand-off (that hand-off still applies to every other vendor category,
  // and to a mixed cart that includes a non-artist vendor).
  const isArtistCheckout = !isSmartPlan && !isPureMyOrderCheckout && vendorEntries.length > 0
    && vendorEntries.every(([, v]) => isArtistVendor(v) && isConfirmed(v));

  // Platform fee: ₹200 flat for Smart Plan; tiered for regular bookings
  const topRatedCount = vendorEntries.filter(([, v]) => v?.isTopRated).length;
  const normalCount   = vendorEntries.filter(([, v]) => !v?.isTopRated).length;
  const topRatedFee   = topRatedCount > 0 ? 250 : 0;
  const normalFee     = normalCount === 0 ? 0
    : topRatedCount > 0 ? 100   // any normals alongside top-rated = flat ₹100
    : normalCount === 1 ? 100   // only 1 normal vendor
    : 200;                      // 2+ normals, no top-rated = ₹200
  const platformFee   = isSmartPlan ? 200 : vendorEntries.length > 0 ? topRatedFee + normalFee : 0;
  // Any referral code (customer or vendor) waives the platform fee entirely
  const effectivePlatformFee = appliedCode ? 0 : platformFee;

  // Accordion: first vendor open by default
  const [openKeys, setOpenKeys] = useState(() =>
    vendorEntries.length > 0 ? { [vendorEntries[0][0]]: true } : {}
  );
  const toggleOpen = (key) =>
    setOpenKeys((prev) => ({ ...prev, [key]: !prev[key] }));

  const [notes, setNotes] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("wr_notes") || "{}"); } catch { return {}; }
  });

  // Persist referral + notes so coming back from chat doesn't lose progress
  useEffect(() => {
    if (appliedCode) sessionStorage.setItem("wr_appliedCode", appliedCode);
    else sessionStorage.removeItem("wr_appliedCode");
  }, [appliedCode]);
  useEffect(() => { sessionStorage.setItem("wr_referralInput", referralInput); }, [referralInput]);
  useEffect(() => { sessionStorage.setItem("wr_notes", JSON.stringify(notes)); }, [notes]);
  const [saving, setSaving] = useState(false);
  const selectedVendors   = useSelector((s) => s.eventPlanning.selectedVendors || []);
  const selectedPerformer = useSelector((s) => s.eventPlanning.selectedPerformer || null);
  const handleRemove = (serviceType) => dispatch(clearFinalisedVendor(serviceType));

  const saveEventPlan = async () => {
    if (!token) return null;
    try {
      // Use only the SELECTED vendor per category, not the full array
      const finalisedVendorIds = {};
      let isBaatKaroBooking = false;
      vendorEntries.forEach(([serviceType, vendor]) => {
        if (vendor?._id) finalisedVendorIds[serviceType] = vendor._id;
        else isBaatKaroBooking = true;
      });
      const res = await fetch(`${BASE_URL}/event-plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        credentials: "include",
        body: JSON.stringify({
          bookingType: isBaatKaroBooking ? "let-us-do-it" : (bookingType || "you-do-it"),
          isBaatKaro: isBaatKaroBooking,
          eventName: formData.eventName || "My Event",
          eventType: formData.eventType || "Other",
          guests: formData.guests || "0",
          budget: "See category budgets",
          categoryBudgets,
          location: formData.location || "Delhi",
          date: formData.date || new Date().toISOString().split("T")[0],
          additionalInfo: formData.additionalInfo || "",
          selectedServices: selectedVendors,
          finalisedVendors: finalisedVendorIds,
          selectedPerformer: selectedPerformer || undefined,
          platformFee,
          eventTime: formData.eventTime || (() => { try { return localStorage.getItem('tendr_event_time') || ''; } catch { return ''; } })(),
          personName: (() => { try { return localStorage.getItem('tendr_person_name') || ''; } catch { return ''; } })(),
          venueAddress: (() => { try { return localStorage.getItem('tendr_venue_address') || ''; } catch { return ''; } })(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.conversationId) {
        // Same flag My Order sets (VendorChatModal.jsx) — makes this booking's EventPlans
        // (now one per finalised vendor/category, not one shared plan) show up on a later
        // Review & Pay / dashboard visit via the existing myOrderPlans fetch.
        try { localStorage.setItem('tendr:my-order-finalised', data.conversationId); } catch {}
      }
      return res.ok ? data.eventPlan?._id : null;
    } catch {
      return null;
    }
  };

  if (vendorEntries.length === 0 && faItems.length === 0) {
    return (
      <div style={{ minHeight: "100vh", background: "#F9F6F1", fontFamily: "'Outfit', sans-serif", display: "flex", flexDirection: "column" }}>
        <BasicSpeedDial />
        <HamburgerNav title="Review & Pay" active="Pay" />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, color: "rgba(107, 58, 31, 0.7)" }}>
          <div style={{ fontSize: 48 }}>📋</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: "#2C1A0E", margin: 0 }}>Nothing to review yet</h2>
          <p style={{ fontSize: 15, margin: 0 }}>Finalise a vendor, add gift hampers or fun activities to your cart.</p>
          <button
            onClick={() => navigate(-1)}
            style={{ marginTop: 8, padding: "10px 28px", borderRadius: 10, border: "none", background: "linear-gradient(135deg, #C9873A, #CCAB4A)", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const hasEventDetails = Object.entries(LABEL_MAP).some(([k]) => formData[k]);
  // Drives whether the 300px sidebar column is reserved at all — a booking with
  // no event-planning form filled in and no fun activities (e.g. a pure gift
  // hamper / My Order review) has nothing to put there, and reserving the
  // column anyway left a huge dead strip of empty space to the left of the
  // vendor cards.
  const hasSidebarContent = hasEventDetails || faItems.length > 0;

  return (
    <div style={{ minHeight: "100vh", background: "#F9F6F1", fontFamily: "'Outfit', sans-serif", display: "flex", flexDirection: "column" }}>
      <style>{`
        @media (max-width: 768px) {
          .booking-review-grid {
            grid-template-columns: 1fr !important;
            gap: 0 !important;
          }
          .booking-review-sidebar {
            order: -1;
          }
          .booking-review-main {
            min-width: 0 !important;
          }
        }
        .booking-mobile-cta {
          display: none !important;
        }
      `}</style>
      <SEO title="Review & Pay" description="Review your booking details and confirm payment on Tendr." path="/booking/review" noIndex={true} />
      <BasicSpeedDial />
      <HamburgerNav title="Review & Pay" active="Pay" />

      {/* Extra bottom clearance (vs. a flat 40px) keeps the final checkout button clear
          of the globally fixed floating chat button (bottom:22px, ~56px tall). */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "clamp(16px,4vw,32px) clamp(14px,3vw,24px) 96px", width: "100%", boxSizing: "border-box" }}>

        {/* Page title */}
        <div style={{ marginBottom: 20, display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <button
              onClick={() => navigate(-1)}
              style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, cursor: "pointer", padding: "0 0 8px", fontFamily: "'Outfit', sans-serif" }}
            >
              ← Back
            </button>
            <h1 style={{ fontFamily: SERIF, fontSize: 28, fontWeight: 600, color: "#2C1A0E", margin: "0 0 4px" }}>Review & Book</h1>
            <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>Review your event details and finalised vendors before confirming.</p>
          </div>
          {vendorEntries.length > 0 && (
            <button
              onClick={handleDownloadPlan}
              disabled={pdfLoading}
              style={{
                display: "flex", alignItems: "center", gap: 7,
                padding: "9px 18px", borderRadius: 12,
                border: "1.5px solid rgba(201,135,58,0.35)",
                background: "#fff", color: "#C9873A",
                fontSize: 13, fontWeight: 700, cursor: pdfLoading ? "wait" : "pointer",
                fontFamily: "'Outfit', sans-serif",
                boxShadow: "0 2px 8px rgba(201,135,58,0.1)",
                transition: "all 0.18s", flexShrink: 0, opacity: pdfLoading ? 0.7 : 1,
              }}
              onMouseEnter={e => { if (!pdfLoading) { e.currentTarget.style.background = "linear-gradient(135deg,#C9873A,#CCAB4A)"; e.currentTarget.style.color = "#fff"; e.currentTarget.style.border = "1.5px solid transparent"; }}}
              onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.color = "#C9873A"; e.currentTarget.style.border = "1.5px solid rgba(201,135,58,0.35)"; }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              {pdfLoading ? "Generating…" : "Download Plan"}
            </button>
          )}
        </div>

        <div className="booking-review-grid booking-review-main" style={hasSidebarContent
          ? { display: "grid", gridTemplateColumns: "300px 1fr", gap: 24, alignItems: "start" }
          : { display: "grid", gridTemplateColumns: "1fr", gap: 0, alignItems: "start", maxWidth: 760, margin: "0 auto" }
        }>

          {/* ── LEFT: Sidebar (sticky wrapper) — only reserved when it has something to show ── */}
          {hasSidebarContent && (
          <div className="booking-review-sidebar" style={{ position: "sticky", top: 80, display: "flex", flexDirection: "column", gap: 16 }}>

            {/* Event Details card — shows whenever event planning form is filled */}
            {hasEventDetails && (
              <div style={{ background: "#fff", borderRadius: 18, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 4px 18px rgba(139,69,19,0.07)", padding: 24 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#2C1A0E", margin: "0 0 16px", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ background: "linear-gradient(135deg, #C9873A, #CCAB4A)", borderRadius: 8, width: 28, height: 28, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>📝</span>
                  Event Details
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
                  {Object.entries(LABEL_MAP).map(([key, label]) => {
                    const val = formData[key];
                    if (!val && val !== 0) return null;
                    return (
                      <div key={key}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 2 }}>{label}</div>
                        <div style={{ fontSize: 14, color: "#2C1A0E", fontWeight: 500 }}>{val}</div>
                      </div>
                    );
                  })}
                  {Object.keys(categoryBudgets).length > 0 && (
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Budgets</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {Object.entries(categoryBudgets).map(([cat, amt]) => (
                          <div key={cat} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#2C1A0E" }}>
                            <span style={{ fontWeight: 500 }}>{cat}</span>
                            <span style={{ fontWeight: 700, color: "#C9873A" }}>{fmtBudget(amt)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Fun Activity Details — full form per activity */}
            {faItems.length > 0 && (
              <div style={{ background: "#fff", borderRadius: 18, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 4px 18px rgba(139,69,19,0.07)", padding: 20 }}>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", margin: "0 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ background: "linear-gradient(135deg, #C9873A, #CCAB4A)", borderRadius: 8, width: 24, height: 24, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>🎭</span>
                  Fun Activities
                </h2>
                {faItems.map((item, idx) => (
                  <div key={item.id} style={{ marginBottom: idx < faItems.length - 1 ? 14 : 0, paddingBottom: idx < faItems.length - 1 ? 14 : 0, borderBottom: idx < faItems.length - 1 ? "1px solid rgba(201,135,58,0.1)" : "none" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{item.emoji} {item.name}</span>
                      {item.totalPrice > 0 && <span style={{ fontSize: 13, fontWeight: 800, color: "#C9873A", flexShrink: 0, marginLeft: 6 }}>₹{Number(item.totalPrice).toLocaleString("en-IN")}</span>}
                    </div>
                    {item.form ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 12, color: "rgba(107, 58, 31, 0.7)", background: "#F9F6F1", borderRadius: 8, padding: "8px 10px", lineHeight: 1.55 }}>
                        {item.form.eventType && <span>🎉 {item.form.eventType}</span>}
                        {item.form.date && <span>📅 {item.form.date}</span>}
                        {item.form.time && <span>⏰ {item.form.time}</span>}
                        {item.form.address && <span>📍 {item.form.address}</span>}
                        {item.form.guests && <span>👥 {item.form.guests} guests</span>}
                        {(item.form.name || item.form.phone) && <span>👤 {[item.form.name, item.form.phone].filter(Boolean).join(" · ")}</span>}
                        {item.form.notes && <span>📝 {item.form.notes}</span>}
                      </div>
                    ) : (
                      <div style={{ fontSize: 11, color: "#c0392b" }}>⚠ Event details not filled</div>
                    )}
                  </div>
                ))}
                {faTotal > 0 && faItems.length > 1 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800, color: "#C9873A", borderTop: "1px solid rgba(201,135,58,0.15)", paddingTop: 8, marginTop: 10 }}>
                    <span>Activities Total</span>
                    <span>₹{faTotal.toLocaleString("en-IN")}</span>
                  </div>
                )}
              </div>
            )}

          </div>
          )}

          {/* ── RIGHT: Vendor cards grouped by service category ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>

            {/* Zone 1 — the booking review itself */}
            <div style={{ marginBottom: 18 }}>
              <p style={{ fontSize: 10.5, fontWeight: 700, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 4px" }}>01 — Your Booking</p>
              <h2 style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 600, color: "#2C1A0E", margin: "0 0 14px" }}>Review your selected services</h2>
              {/* Price pending banner — narrower and less dominant than a full-width alert */}
              {anyPriceUnset && (
                <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 12, padding: "10px 16px", display: "flex", gap: 10, alignItems: "flex-start", maxWidth: 560 }}>
                  <span style={{ fontSize: 16, flexShrink: 0, lineHeight: 1.3 }}>⏳</span>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 700, color: "#C9873A", margin: "0 0 2px" }}>Pricing in progress — sit tight!</p>
                    <p style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", margin: 0, lineHeight: 1.45 }}>We're confirming prices with your vendors and will notify you once ready.</p>
                  </div>
                </div>
              )}
            </div>

            {/* ── Smart Plan breakdown — replaces per-vendor cards ── */}
            {isSmartPlan && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                  <span style={{ fontSize: 20 }}>✨</span>
                  <h3 style={{ fontSize: 16, fontWeight: 900, color: "#2C1A0E", margin: 0, letterSpacing: "-0.01em" }}>Smart Plan Breakdown</h3>
                </div>
                <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 3px 14px rgba(139,69,19,0.06)", overflow: "hidden" }}>
                  {smartPlanSlots.length > 0 ? smartPlanSlots.map((slot, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", borderBottom: i < smartPlanSlots.length - 1 ? "1px solid rgba(201,135,58,0.08)" : "none" }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>{slot.category}</div>
                        {slot.vendorName && <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>{slot.vendorName}</div>}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: slot.priceFinalized ? "#15803d" : "#C9873A", fontStyle: slot.priceFinalized ? "normal" : "italic" }}>
                        {slot.priceFinalized
                          ? `✓ ₹${Number(slot.quotedPrice).toLocaleString("en-IN")}`
                          : slot.estimatedCost ? `₹${Number(slot.estimatedCost).toLocaleString("en-IN")} (estimate)` : "TBC"}
                      </div>
                    </div>
                  )) : (
                    <div style={{ padding: "20px 18px", fontSize: 13, color: "rgba(107, 58, 31, 0.7)" }}>
                      Your Smart Plan is being finalized. Vendor costs will appear here.
                    </div>
                  )}
                  {/* Pricing note */}
                  <div style={{ background: "rgba(201,135,58,0.04)", padding: "10px 18px", borderTop: "1px solid rgba(201,135,58,0.08)" }}>
                    <p style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", margin: 0, lineHeight: 1.5 }}>
                      💡 {smartPlanAnyFinalized ? "Prices marked ✓ are locked in. The rest are still estimates." : "These are estimated costs. Final prices will be confirmed by the Tendr team before payment."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Regular vendor cards — hidden for Smart Plan */}
            {!isSmartPlan && normEntries.map(([serviceType, candidateArr], catIdx) => {
              const vendor = vendorEntries.find(([k]) => k === serviceType)?.[1] || candidateArr[0];
              const price = prices[serviceType];
              const isOpen = !!openKeys[serviceType];
              const multipleVendors = candidateArr.length > 1;

              const SERVICE_ICONS = { "DJ Setup": "🎵", Caterer: "🍽️", Decorator: "🎨", Photographer: "📸", GiftHamper: "🎁", Cake: "🎂", Makeup: "💄", Venue: "🏛️", Mehndi: "🖐️", Band: "🎶", Planner: "📋" };
              return (
                <div key={serviceType} style={{ marginBottom: 20 }}>

                  {/* Category partition + heading */}
                  {catIdx > 0 && (
                    <div style={{ height: 1, background: "linear-gradient(90deg,transparent,rgba(201,135,58,0.3),transparent)", margin: "0 0 18px" }} />
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                    <span style={{ fontSize: 20 }}>{SERVICE_ICONS[serviceType] || "🛎️"}</span>
                    <h3 style={{ fontSize: 16, fontWeight: 900, color: "#2C1A0E", margin: 0, letterSpacing: "-0.01em" }}>{serviceType}</h3>
                    <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", fontWeight: 500 }}>
                      {candidateArr.length} vendor{candidateArr.length > 1 ? "s" : ""} finalised
                    </span>
                  </div>

                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    border: "1.5px solid rgba(139,69,19,0.1)",
                    boxShadow: "0 3px 14px rgba(139,69,19,0.06)",
                    overflow: "hidden",
                    transition: "box-shadow 0.2s",
                  }}
                >
                  {/* Multi-vendor selector — shown when category has more than 1 vendor */}
                  {multipleVendors && (
                    <div style={{ background: "rgba(201,135,58,0.04)", borderBottom: "1px solid rgba(201,135,58,0.1)", padding: "10px 18px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                          Select 1 {serviceType}
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)" }}>
                          1 of {candidateArr.length} selected
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {candidateArr.map((v) => {
                          const vid = v._id;
                          const isSelected = selectedPerCat[serviceType] === vid;
                          const vPrice = priceMap[priceKey(v)]?.amount;
                          const vPins = pinnedMap[priceKey(v)] || [];
                          return (
                            <div
                              key={vid}
                              onClick={() => selectVendorForCat(serviceType, vid)}
                              style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${isSelected ? "#C9873A" : "rgba(201,135,58,0.15)"}`, background: isSelected ? "rgba(201,135,58,0.06)" : "#fff", cursor: "pointer", transition: "all 0.15s" }}
                            >
                              {/* Radio button */}
                              <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${isSelected ? "#C9873A" : "#ddd"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 }}>
                                {isSelected && <div style={{ width: 9, height: 9, borderRadius: "50%", background: "#C9873A" }} />}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <span style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{v.name}</span>
                                  {vPrice ? (
                                    <span style={{ fontSize: 13, fontWeight: 800, color: "#15803d" }}>{formatINR(vPrice)}</span>
                                  ) : (
                                    <span style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>Price pending</span>
                                  )}
                                </div>
                                {vPins.length > 0 && (
                                  <div style={{ marginTop: 4 }}>
                                    {vPins.slice(0, 2).map((p, pi) => (
                                      <div key={pi} style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", display: "flex", gap: 4, lineHeight: 1.4 }}>
                                        <span>📌</span><span>{p}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Accordion header — always visible */}
                  <button
                    onClick={() => toggleOpen(serviceType)}
                    className="booking-vendor-card"
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: "16px 20px",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      textAlign: "left",
                      borderBottom: isOpen ? "1px solid rgba(139,69,19,0.08)" : "none",
                      fontFamily: "'Outfit', sans-serif",
                    }}
                  >
                    {isLetUsDoIt ? (
                      <div style={{ width: 52, height: 52, borderRadius: 12, background: "linear-gradient(135deg, #C9873A, #CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 22 }}>
                        ✨
                      </div>
                    ) : (
                      <img
                        src={vendor.image || vendor.coverImage || (vendor.images && vendor.images[0]) || FALLBACK_IMG}
                        alt={vendor.name}
                        style={{ width: 52, height: 52, borderRadius: 12, objectFit: "cover", border: "2px solid rgba(204,171,74,0.3)", flexShrink: 0 }}
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#2C1A0E", marginBottom: 3 }}>
                        {isLetUsDoIt ? "Tendr" : (vendor.name || vendor.businessName || "Vendor")}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: (pinnedMap[priceKey(vendor)] || []).length ? 6 : 0 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: "#C9873A", background: "rgba(201,135,58,0.1)", borderRadius: 100, padding: "3px 10px" }}>
                          {isLetUsDoIt ? "Concierge Planning" : serviceType}
                        </span>
                        {!isLetUsDoIt && vendor.city && <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>{vendor.city}</span>}
                      </div>
                      {/* Pinned messages — always visible */}
                      {(pinnedMap[priceKey(vendor)] || []).length > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          {(pinnedMap[priceKey(vendor)] || []).map((msg, i) => (
                            <div key={i} style={{ fontSize: 12, color: "#6B3A1F", background: "#fffaf3", border: "1.5px solid rgba(201,135,58,0.22)", borderRadius: 8, padding: "6px 10px", whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.5, display: "flex", gap: 5, alignItems: "flex-start" }}>
                              <span style={{ flexShrink: 0 }}>📌</span><span>{msg}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: "right", marginRight: 8, flexShrink: 0 }}>
                      {price !== null ? (
                        <>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#15803d", background: "rgba(21,128,61,0.1)", borderRadius: 100, padding: "3px 10px", marginBottom: 4, display: "inline-block" }}>✓ Confirmed</div>
                          <div style={{ fontSize: 17, fontWeight: 800, color: "#15803d" }}>{formatINR(price)}</div>
                        </>
                      ) : (
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#C9873A", background: "rgba(201,135,58,0.1)", borderRadius: 100, padding: "3px 10px" }}>⏳ Awaiting Quote</div>
                      )}
                    </div>
                    <ChevronIcon open={isOpen} />
                    {/* GST Invoice toggle — corporate admin only */}
                    {isCorporate && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setGstReceived(p => ({ ...p, [serviceType]: !p[serviceType] })); }}
                        style={{ flexShrink: 0, padding: "4px 10px", borderRadius: 8, border: `1.5px solid ${gstReceived[serviceType] ? "rgba(21,128,61,0.4)" : "rgba(201,135,58,0.25)"}`, background: gstReceived[serviceType] ? "rgba(21,128,61,0.08)" : "transparent", color: gstReceived[serviceType] ? "#15803d" : "rgba(107, 58, 31, 0.7)", fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit',sans-serif" }}
                        title="Toggle GST Invoice received">
                        {gstReceived[serviceType] ? "✓ GST" : "GST?"}
                      </button>
                    )}
                  </button>

                  {/* Accordion body — collapses */}
                  {isOpen && (
                    <div>
                      {/* Quick stats */}
                      {[
                        vendor.yearsOfExperience != null && ("Exp: " + vendor.yearsOfExperience + " yrs"),
                        (vendor.totalEventsCompleted ?? vendor.eventsCompleted) != null && ("Events: " + (vendor.totalEventsCompleted ?? vendor.eventsCompleted)),
                        vendor.teamSize != null && ("Team: " + vendor.teamSize),
                        vendor.avgReviewScore != null && ("Rating: " + vendor.avgReviewScore),
                      ].filter(Boolean).length > 0 && (
                        <div style={{ display: "flex", gap: 8, padding: "12px 20px 4px", flexWrap: "wrap" }}>
                          {[
                            vendor.yearsOfExperience != null && ("Exp: " + vendor.yearsOfExperience + " yrs"),
                            (vendor.totalEventsCompleted ?? vendor.eventsCompleted) != null && ("Events: " + (vendor.totalEventsCompleted ?? vendor.eventsCompleted)),
                            vendor.teamSize != null && ("Team: " + vendor.teamSize),
                            vendor.avgReviewScore != null && ("Rating: " + vendor.avgReviewScore),
                          ].filter(Boolean).map((fact, i) => (
                            <span key={i} style={{ fontSize: 12, fontWeight: 500, color: "#7A4A1E", background: "rgba(204,171,74,0.1)", border: "1px solid rgba(204,171,74,0.2)", borderRadius: 8, padding: "4px 10px" }}>
                              {fact}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Event details from form — always shown */}
                      {Object.entries(LABEL_MAP).some(([k]) => formData[k]) && (
                        <div style={{ padding: "12px 20px 4px" }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                            <span>📋</span> Your Event Details
                          </div>
                          <div style={{ background: "#F9F6F1", border: "1.5px solid rgba(201,135,58,0.15)", borderRadius: 10, padding: "10px 14px", display: "flex", flexDirection: "column", gap: 5 }}>
                            {Object.entries(LABEL_MAP).map(([key, label]) => {
                              const val = formData[key];
                              if (!val && val !== 0) return null;
                              return (
                                <div key={key} style={{ display: "flex", gap: 8, fontSize: 12.5, color: "#2C1A0E" }}>
                                  <span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", minWidth: 64 }}>{label}:</span>
                                  <span>{val}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}


                      {/* Additional requirements textarea */}
                      <div style={{ padding: "10px 20px 16px" }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", marginBottom: 6 }}>Additional Requirements</div>
                        <textarea
                          placeholder={"Any special requests for " + (vendor.name || "this vendor") + "?"}
                          value={notes[serviceType] || ""}
                          onChange={(e) => setNotes((p) => ({ ...p, [serviceType]: e.target.value }))}
                          rows={2}
                          style={{ width: "100%", minHeight: 76, border: "1.5px solid rgba(139,69,19,0.15)", borderRadius: 10, padding: "9px 12px", fontSize: 13, fontFamily: "'Outfit', sans-serif", color: "#2C1A0E", background: "#fffcf7", resize: "vertical", outline: "none", boxSizing: "border-box" }}
                        />
                      </div>

                      {/* Remove */}
                      <div style={{ padding: "0 20px 14px", display: "flex", justifyContent: "flex-end" }}>
                        <button
                          onClick={() => handleRemove(serviceType)}
                          style={{ fontSize: 12, fontWeight: 600, padding: "6px 16px", borderRadius: 8, border: "1.5px solid rgba(192,57,43,0.25)", background: "rgba(192,57,43,0.05)", color: "#C0392B", cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}
                        >
                          Remove Vendor
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                </div>
              );
            })}

            {/* ── Additional requirements from EventPlanning form ── */}
            {formData.additionalInfo && (
              <div
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  border: "1.5px solid rgba(139,69,19,0.1)",
                  boxShadow: "0 3px 14px rgba(139,69,19,0.06)",
                  padding: "18px 20px",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E", marginBottom: 8, display: "flex", alignItems: "center", gap: 7 }}>
                  <span style={{ background: "rgba(201,135,58,0.1)", borderRadius: 8, width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>📌</span>
                  Additional Requirements
                </div>
                <p style={{ fontSize: 14, color: "#6B3A1F", margin: 0, lineHeight: 1.6 }}>{formData.additionalInfo}</p>
              </div>
            )}

            {/* Fun Activities — standalone card, visible on mobile too */}
            {faItems.length > 0 && (
              <div style={{ marginBottom: 20, background: "#fff", borderRadius: 16, border: "1.5px solid rgba(201,135,58,0.12)", boxShadow: "0 3px 14px rgba(139,69,19,0.06)", padding: "18px 20px" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ background: "linear-gradient(135deg, #C9873A, #CCAB4A)", borderRadius: 8, width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>🎭</span>
                  Fun Activities
                </div>
                {faItems.map((item, idx) => (
                  <div key={item.id} style={{ marginBottom: idx < faItems.length - 1 ? 14 : 0, paddingBottom: idx < faItems.length - 1 ? 14 : 0, borderBottom: idx < faItems.length - 1 ? "1px solid rgba(201,135,58,0.1)" : "none" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>{item.emoji} {item.name}</span>
                      <span style={{ fontSize: 14, fontWeight: 800, color: "#2C1A0E", flexShrink: 0, marginLeft: 8 }}>
                        {item.totalPrice ? `₹${Number(item.totalPrice).toLocaleString("en-IN")}` : "TBC"}
                      </span>
                    </div>
                    {item.form ? (
                      <div style={{ background: "#F9F6F1", borderRadius: 10, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, color: "#6B3A1F", lineHeight: 1.5 }}>
                        {item.form.eventType && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Event:</span>{item.form.eventType}</div>}
                        {item.form.date && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Date:</span>{item.form.date}</div>}
                        {item.form.time && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Time:</span>{item.form.time}</div>}
                        {item.form.address && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Venue:</span>{item.form.address}</div>}
                        {item.form.guests && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Guests:</span>{item.form.guests}</div>}
                        {item.form.name && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Contact:</span>{item.form.name}{item.form.phone ? ` · ${item.form.phone}` : ""}</div>}
                        {item.form.notes && <div><span style={{ fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", display: "inline-block", minWidth: 62 }}>Notes:</span>{item.form.notes}</div>}
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: "#c0392b" }}>⚠ Event details not filled — go back to add details</div>
                    )}
                  </div>
                ))}
                {faTotal > 0 && faItems.length > 1 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, color: "#C9873A", borderTop: "1px solid rgba(201,135,58,0.15)", paddingTop: 10, marginTop: 10 }}>
                    <span>Activities Total</span>
                    <span>₹{faTotal.toLocaleString("en-IN")}</span>
                  </div>
                )}
              </div>
            )}

            {/* ── My Order section — per-category prices + pinned messages ── */}
            {myOrderConversationId && myOrderPlans.length > 0 && (
              <div style={{ marginBottom: 20, background: "#fff", borderRadius: 16, border: "1.5px solid rgba(201,135,58,0.12)", boxShadow: "0 3px 14px rgba(139,69,19,0.06)", padding: "18px 20px" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ background: "linear-gradient(135deg, #C9873A, #CCAB4A)", borderRadius: 8, width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>📦</span>
                  My Order
                </div>
                {(() => {
                  const BOOKING_LABELS = { 'occasions': 'Occasions', 'fun-activities': 'Fun Activities', 'stationery': 'Wedding Stationery', 'gift-hampers': 'Gift Hampers', 'you-do-it': 'You Do It', 'let-us-do-it': 'Let Us Do It', 'vendor-enquiry': 'Vendor' };
                  return myOrderPlans.map((plan, idx) => (
                    <div key={plan._id} style={{ marginBottom: idx < myOrderPlans.length - 1 ? 14 : 0, paddingBottom: idx < myOrderPlans.length - 1 ? 14 : 0, borderBottom: idx < myOrderPlans.length - 1 ? "1px solid rgba(201,135,58,0.1)" : "none" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>
                          {plan.vendorName || BOOKING_LABELS[plan.bookingType] || plan.bookingType}
                        </span>
                        <span style={{ fontSize: 14, fontWeight: 800, color: plan.priceFinalized ? "#15803d" : "rgba(107, 58, 31, 0.7)", fontStyle: plan.priceFinalized ? "normal" : "italic" }}>
                          {plan.priceFinalized ? `✓ ₹${plan.quotedPrice.toLocaleString("en-IN")}` : plan.quotedPrice > 0 ? `₹${plan.quotedPrice.toLocaleString("en-IN")} (not yet finalized)` : "Price pending"}
                        </span>
                      </div>
                      {Array.isArray(plan.items) && plan.items.length > 0 && (
                        <div style={{ marginTop: 6, paddingLeft: 2, display: "flex", flexDirection: "column", gap: 3 }}>
                          {plan.items.map((it, ii) => (
                            <div key={ii} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>
                              <span>{it.name}{it.qty > 1 ? ` ×${it.qty}` : ""}</span>
                              {it.price > 0 && <span>₹{it.price.toLocaleString("en-IN")}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ));
                })()}
                {(pinnedMap["__svc__My Order"] || []).length > 0 && (
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(201,135,58,0.1)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>Pinned Messages</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {(pinnedMap["__svc__My Order"] || []).map((msg, mi) => (
                        <div key={mi} style={{ display: "flex", gap: 6, alignItems: "flex-start", fontSize: 12.5, color: "#6B3A1F", lineHeight: 1.5 }}>
                          <span style={{ flexShrink: 0 }}>📌</span>
                          <span>{msg}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {myOrderFinalizedPlans.length > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800, color: "#C9873A", borderTop: "1px solid rgba(201,135,58,0.15)", paddingTop: 10, marginTop: 10 }}>
                    <span>My Order Total</span>
                    <span>₹{myOrderFinalizedTotal.toLocaleString("en-IN")}</span>
                  </div>
                )}
              </div>
            )}

            {/* ── People Also Get — horizontal scroll with product cards ── */}
            <PeopleAlsoGet faItems={faItems} dispatch={dispatch} navigate={navigate} addActivity={addActivity} />

            {/* ── Total + Proceed ── the checkout: a stronger border than the review cards
                above signals this is a different, final section of the page ── */}
            <div className="booking-sidebar-proceed"
              style={{
                background: "#fff",
                borderRadius: 16,
                border: "1.5px solid rgba(201,135,58,0.22)",
                boxShadow: "0 4px 20px rgba(139,69,19,0.09)",
                padding: "22px 22px 24px",
                marginTop: 40,
              }}
            >
              <p style={{ fontSize: 10.5, fontWeight: 700, color: "#C9873A", textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 4px" }}>03 — Final Details</p>
              <h3 style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 600, color: "#2C1A0E", margin: "0 0 18px" }}>Almost ready!</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 9, marginBottom: 16 }}>
                {vendorEntries.map(([serviceType, vendor]) => (
                  <div key={serviceType} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, color: "#6B3A1F" }}>
                    <span style={{ fontWeight: 500 }}>{isLetUsDoIt ? "Tendr" : (vendor.name || serviceType)}</span>
                    <span style={{ fontWeight: 600, color: prices[serviceType] !== null ? "#2C1A0E" : "#bbb", fontStyle: prices[serviceType] === null ? "italic" : "normal" }}>
                      {prices[serviceType] !== null ? formatINR(prices[serviceType]) : "Pending"}
                    </span>
                  </div>
                ))}
                {myOrderConversationId && myOrderPlans.map(plan => {
                  const BOOKING_LABELS = { 'occasions': 'Occasions', 'fun-activities': 'Fun Activities', 'stationery': 'Stationery', 'gift-hampers': 'Gift Hampers', 'you-do-it': 'You Do It', 'let-us-do-it': 'Let Us Do It', 'vendor-enquiry': 'Vendor' };
                  const planLabel = plan.vendorName || BOOKING_LABELS[plan.bookingType] || plan.bookingType;
                  return (
                    <div key={plan._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, color: "#6B3A1F" }}>
                      <span style={{ fontWeight: 500 }}>{planLabel}</span>
                      <span style={{ fontWeight: 600, color: plan.priceFinalized ? "#2C1A0E" : "#bbb", fontStyle: plan.priceFinalized ? "normal" : "italic" }}>
                        {plan.priceFinalized ? formatINR(plan.quotedPrice) : "Pending"}
                      </span>
                    </div>
                  );
                })}

                {/* Referral discount line */}
                {appliedCode && (confirmedTotal + faTotal + myOrderFinalizedTotal) > 0 && (() => {
                  const { discount } = applyDiscount(confirmedTotal + faTotal + myOrderFinalizedTotal);
                  return (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, color: "#15803d" }}>
                      <span style={{ fontWeight: 600 }}>🎁 Referral Discount ({DISCOUNT_PERCENT}%)</span>
                      <span style={{ fontWeight: 700 }}>− {formatINR(discount)}</span>
                    </div>
                  );
                })()}

                {/* Vendor subtotal */}
                {confirmedTotal > 0 && faTotal > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "rgba(107, 58, 31, 0.7)", marginBottom: 4 }}>
                    <span>Vendors subtotal</span>
                    <span style={{ fontWeight: 600 }}>{formatINR(confirmedTotal)}</span>
                  </div>
                )}

                {/* Fun Activities subtotal */}
                {faTotal > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "rgba(107, 58, 31, 0.7)", marginBottom: 4 }}>
                    <span>Fun Activities subtotal</span>
                    <span style={{ fontWeight: 600 }}>₹{faTotal.toLocaleString("en-IN")}</span>
                  </div>
                )}

                {/* My Order subtotal */}
                {myOrderFinalizedTotal > 0 && (confirmedTotal > 0 || faTotal > 0) && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "rgba(107, 58, 31, 0.7)", marginBottom: 4 }}>
                    <span>My Order subtotal</span>
                    <span style={{ fontWeight: 600 }}>₹{myOrderFinalizedTotal.toLocaleString("en-IN")}</span>
                  </div>
                )}

                {/* Tax + fee breakdown */}
                {(() => {
                  const rawSum = confirmedTotal + faTotal + myOrderFinalizedTotal;
                  if (rawSum <= 0) return null;
                  const discountedSum = appliedCode ? applyDiscount(rawSum).finalTotal : rawSum;
                  const gstAmount = Math.round(discountedSum * 0.18);
                  const grandTotal = discountedSum + gstAmount + effectivePlatformFee;
                  return (
                    <>
                      <div style={{ borderTop: "1px dashed rgba(139,69,19,0.15)", paddingTop: 10, marginTop: 4 }}>
                        {/* Subtotal */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: "#6B3A1F", marginBottom: 7 }}>
                          <span style={{ fontWeight: 600 }}>Subtotal</span>
                          <span style={{ fontWeight: 600 }}>{formatINR(discountedSum)}</span>
                        </div>
                        {/* GST */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: "#6B3A1F", marginBottom: 7 }}>
                          <span style={{ fontWeight: 600 }}>GST (18%)</span>
                          <span style={{ fontWeight: 600 }}>+ {formatINR(gstAmount)}</span>
                        </div>
                        {/* Platform fee */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: "#6B3A1F", marginBottom: 10 }}>
                          <span style={{ fontWeight: 600 }}>Platform Fee</span>
                          {appliedCode
                            ? <span style={{ fontWeight: 700, color: "#15803d", display: "flex", alignItems: "center", gap: 4 }}><s style={{ color: "rgba(107, 58, 31, 0.7)", fontWeight: 400 }}>₹{platformFee}</s> FREE</span>
                            : <span style={{ fontWeight: 600 }}>+ ₹{platformFee}</span>
                          }
                        </div>
                      </div>
                      {/* Grand Total */}
                      <div style={{ borderTop: "1.5px solid rgba(139,69,19,0.1)", paddingTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 18, fontWeight: 800, color: "#2C1A0E" }}>
                        <span>{anyPriceUnset ? "Confirmed So Far" : "Grand Total"}</span>
                        <span style={{ color: allConfirmed ? "#15803d" : "#C9873A" }}>
                          {formatINR(grandTotal)}
                        </span>
                      </div>
                      <p style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", margin: "6px 0 0" }}>
                        {allConfirmed
                          ? "✓ All prices confirmed by Tendr team. Includes 18% GST."
                          : anyPriceUnset
                          ? "⏳ Some vendor quotes are still being confirmed. You'll be notified when all prices are ready."
                          : "Prices confirmed in chat. Includes 18% GST."}
                      </p>
                    </>
                  );
                })()}

                {/* Corporate: cost per head + export button */}
                {isCorporate && headcount > 0 && confirmedTotal > 0 && (
                  <div style={{ marginTop: 10, padding: "10px 14px", background: "rgba(124,58,237,0.06)", borderRadius: 10, border: "1px solid rgba(124,58,237,0.18)" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#7c3aed" }}>
                      💼 Cost per Employee: <span style={{ fontSize: 15, fontWeight: 900 }}>{formatINR(Math.round(confirmedTotal / headcount))}</span>
                      <span style={{ fontSize: 11, fontWeight: 500, color: "rgba(107, 58, 31, 0.7)", marginLeft: 6 }}>({headcount} employees)</span>
                    </div>
                    {formData.companyName && <div style={{ fontSize: 11, color: "#7c3aed", marginTop: 2, opacity: 0.8 }}>🏢 {formData.companyName}</div>}
                  </div>
                )}
                {isCorporate && (
                  <button
                    onClick={() => {
                      const total = confirmedTotal;
                      const lines = [
                        "CORPORATE EVENT — APPROVAL SUMMARY",
                        "=".repeat(40),
                        `Company: ${formData.companyName || "—"}`,
                        `Event: ${formData.eventType || "—"}`,
                        `Date: ${formData.date || "—"}`,
                        `Location: ${formData.location || "—"}`,
                        `Employees: ${formData.guests || "—"}`,
                        "",
                        "VENDOR BREAKDOWN",
                        "-".repeat(40),
                        ...vendorEntries.map(([svc, v]) => `${svc}: ${prices[svc] !== null ? formatINR(prices[svc]) : "TBC"} — ${v.name || "Vendor"}`),
                        "-".repeat(40),
                        `TOTAL: ${formatINR(total)}`,
                        headcount > 0 ? `Cost per Employee: ${formatINR(Math.round(total / headcount))}` : "",
                        "",
                        "GST Invoice Status:",
                        ...vendorEntries.map(([svc]) => `  ${svc}: ${gstReceived[svc] ? "✓ Received" : "Pending"}`),
                        "",
                        "Generated by Tendr · tendr.co.in",
                      ].filter(Boolean).join("\n");
                      const blob = new Blob([lines], { type: "text/plain" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a"); a.href = url; a.download = `${formData.companyName || "event"}-approval-summary.txt`; a.click();
                      URL.revokeObjectURL(url);
                    }}
                    style={{ marginTop: 8, width: "100%", padding: "10px", borderRadius: 10, border: "1.5px solid rgba(124,58,237,0.3)", background: "rgba(124,58,237,0.06)", color: "#7c3aed", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit',sans-serif" }}>
                    📄 Export for Manager Approval
                  </button>
                )}
              </div>

              {/* Referral code — a compact expandable row instead of an always-open form */}
              <div style={{ marginBottom: 16 }}>
                {appliedCode ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f0fdf4", border: "1.5px solid #bbf7d0", borderRadius: 10, padding: "10px 14px" }}>
                    <div>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#15803d" }}>✓ Referral code applied — {DISCOUNT_PERCENT}% off!</span>
                      <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 2, fontFamily: "'Courier New', monospace" }}>{appliedCode}</div>
                    </div>
                    <button onClick={removeReferral} style={{ border: "none", background: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, cursor: "pointer", padding: "4px 8px" }}>✕ Remove</button>
                  </div>
                ) : !referralExpanded ? (
                  <button onClick={() => setReferralExpanded(true)}
                    style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", background: "none", border: "1px solid rgba(201,135,58,0.18)", borderRadius: 10, padding: "9px 14px", cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)" }}>Have a referral code?</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#C9873A" }}>Enter code ›</span>
                  </button>
                ) : (
                  <div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        autoFocus
                        value={referralInput}
                        onChange={e => { setReferralInput(e.target.value.toUpperCase()); setReferralState(null); }}
                        placeholder="TNDR-XXXXXX"
                        style={{ flex: 1, padding: "9px 12px", borderRadius: 9, border: `1.5px solid ${referralState === "invalid" || referralState === "own" ? "#fca5a5" : "rgba(201,135,58,0.25)"}`, fontSize: 14, fontFamily: "'Courier New', monospace", outline: "none", color: "#2C1A0E", textTransform: "uppercase" }}
                        onFocus={e => (e.currentTarget.style.borderColor = "#C9873A")}
                        onBlur={e => (e.currentTarget.style.borderColor = referralState === "invalid" || referralState === "own" ? "#fca5a5" : "rgba(201,135,58,0.25)")}
                      />
                      <button onClick={validateReferral}
                        style={{ padding: "9px 18px", borderRadius: 9, border: "none", background: "rgba(201,135,58,0.1)", color: "#C9873A", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", whiteSpace: "nowrap" }}>
                        Apply
                      </button>
                    </div>
                    {referralState === "invalid" && <p style={{ fontSize: 11, color: "#c0392b", margin: "4px 0 0" }}>Invalid referral code. Check and try again.</p>}
                    {referralState === "own" && <p style={{ fontSize: 11, color: "#c0392b", margin: "4px 0 0" }}>You can't use your own referral code.</p>}
                  </div>
                )}
              </div>

              {/* Trust badges — single row */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14, justifyContent: "center" }}>
                {[
                  { icon: "🔒", text: "Secure Payment" },
                  { icon: "✅", text: "Verified Vendors" },
                  { icon: "🔄", text: "Easy Cancellation" },
                  { icon: "📞", text: "Support Available" },
                ].map(({ icon, text }) => (
                  <div key={text} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", background: "rgba(201,135,58,0.07)", borderRadius: 100, padding: "5px 12px", border: "1px solid rgba(201,135,58,0.15)" }}>
                    <span style={{ fontSize: 13 }}>{icon}</span> {text}
                  </div>
                ))}
              </div>

              {/* T&C checkbox — larger, easier to click */}
              <div onClick={() => setTcAgreed(a => !a)} style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 14, padding: "14px", background: "rgba(201,135,58,0.05)", borderRadius: 10, border: `1.5px solid ${tcAgreed ? "rgba(201,135,58,0.35)" : "rgba(201,135,58,0.15)"}`, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  id="tc-agree"
                  checked={tcAgreed}
                  onChange={e => setTcAgreed(e.target.checked)}
                  onClick={e => e.stopPropagation()}
                  style={{ marginTop: 1, width: 20, height: 20, accentColor: "#C9873A", flexShrink: 0, cursor: "pointer" }}
                />
                <label htmlFor="tc-agree" onClick={e => e.stopPropagation()} style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.5, cursor: "pointer" }}>
                  I have read and agree to the{" "}
                  <span
                    onClick={e => { e.preventDefault(); e.stopPropagation(); setShowTcModal(true); }}
                    style={{ color: "#C9873A", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}
                  >
                    Terms & Conditions
                  </span>
                </label>
              </div>

              {anyPriceUnset ? (
                <div style={{ width: "100%", padding: "14px", borderRadius: 12, background: "#f3f4f6", color: "#9ca3af", fontSize: 15, fontWeight: 700, fontFamily: "'Outfit', sans-serif", textAlign: "center", border: "1.5px dashed #d1d5db" }}>
                  ⏳ Waiting for all quotes to be confirmed
                </div>
              ) : (
                <button
                  disabled={saving || !tcAgreed}
                  onClick={() => setShowConfirmPopup(true)}
                  style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: !tcAgreed ? "#e5e7eb" : "linear-gradient(135deg, #C9873A, #CCAB4A)", color: !tcAgreed ? "#9ca3af" : "#fff", fontSize: 16, fontWeight: 700, fontFamily: "'Outfit', sans-serif", cursor: !tcAgreed ? "not-allowed" : "pointer", boxShadow: !tcAgreed ? "none" : "0 4px 14px rgba(201,135,58,0.35)", transition: "all 0.2s" }}
                >
                  {isArtistCheckout ? "Proceed to Pay →" : "Proceed to WhatsApp →"}
                </button>
              )}
              {!tcAgreed && !anyPriceUnset && (
                <p style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", textAlign: "center", margin: "6px 0 0" }}>Please agree to the terms to continue</p>
              )}

            </div>
          </div>
        </div>
      </div>

      {/* Selected performer banner */}
      {selectedPerformer && (
        <div style={{ padding: "0 24px 16px", maxWidth: 860, margin: "0 auto" }}>
          <div style={{ borderRadius: 14, border: "1.5px solid #C9873A", background: "linear-gradient(135deg,rgba(201,135,58,0.08),rgba(204,171,74,0.05))", padding: "16px 20px", fontFamily: "'Outfit', sans-serif", display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: 30, flexShrink: 0 }}>{selectedPerformer.emoji}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#2C1A0E", marginBottom: 3 }}>
                {selectedPerformer.label} requested
              </div>
              <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.4 }}>
                We'll recommend the best {selectedPerformer.label.toLowerCase()} for your event and include it in your booking request.
              </div>
            </div>
            <a href={`/listings?serviceType=${encodeURIComponent(selectedPerformer.type)}`} style={{ flexShrink: 0, padding: "7px 14px", borderRadius: 10, background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
              Browse →
            </a>
          </div>
        </div>
      )}

      {/* Performer suggestions — persistent section at bottom of page */}
      <div style={{ padding: "20px 24px 24px", maxWidth: 860, margin: "0 auto" }}>
        <PerformerSuggestions
          title="People also book for their events"
          excludeType={selectedPerformer?.type}
          wrapStyle={{ background: "#FFFCF5", borderRadius: 14, padding: "16px 18px", border: "1.5px solid rgba(201,135,58,0.15)" }}
        />
      </div>

      {/* Mobile-only fixed checkout bar */}
      <div className="booking-mobile-cta" style={{ flexDirection: "column", gap: 0, padding: 0, paddingBottom: 0 }}>
        {/* Price breakdown — clean card design */}
        {(confirmedTotal + faTotal + myOrderFinalizedTotal) > 0 && (() => {
          const raw = confirmedTotal + faTotal + myOrderFinalizedTotal;
          const disc = appliedCode ? applyDiscount(raw).finalTotal : raw;
          const gst = Math.round(disc * 0.18);
          const total = disc + gst + effectivePlatformFee;
          return (
            <div style={{ width: "100%", padding: "10px 16px 8px", borderBottom: "1px solid rgba(201,135,58,0.1)" }}>
              {/* Line items row */}
              <div style={{ display: "flex", gap: 0, marginBottom: 6, overflowX: "auto", scrollbarWidth: "none" }}>
                <style>{`.mob-price-row::-webkit-scrollbar{display:none}`}</style>
                {[
                  ...vendorEntries.filter(([cat]) => prices[cat] !== null).map(([cat, v]) => ({ label: v?.name || cat, val: formatINR(prices[cat]) })),
                  ...(faTotal > 0 ? [{ label: "Activities", val: formatINR(faTotal) }] : []),
                  ...(myOrderFinalizedTotal > 0 ? [{ label: "My Order", val: formatINR(myOrderFinalizedTotal) }] : []),
                  { label: "GST 18%", val: `+${formatINR(gst)}` },
                  { label: appliedCode ? "Platform" : "Platform", val: appliedCode ? "FREE" : `+₹${platformFee}` },
                ].map(({ label, val }, i, arr) => (
                  <div key={label} style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                    <div style={{ textAlign: "center", paddingRight: 8, paddingLeft: i === 0 ? 0 : 8, borderLeft: i === 0 ? "none" : "1px solid rgba(201,135,58,0.15)" }}>
                      <div style={{ fontSize: 10, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", whiteSpace: "nowrap", marginBottom: 1 }}>{label}</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: val.startsWith("+") ? "#6B3A1F" : "#2C1A0E", whiteSpace: "nowrap" }}>{val}</div>
                    </div>
                  </div>
                ))}
              </div>
              {/* Grand total row */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", letterSpacing: "0.04em", textTransform: "uppercase" }}>Grand Total</span>
                <span style={{ fontSize: 18, fontWeight: 900, color: allConfirmed ? "#15803d" : "#C9873A", fontVariantNumeric: "tabular-nums" }}>{formatINR(total)}</span>
              </div>
            </div>
          );
        })()}

        {/* T&C + CTA row */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "10px 16px", paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" id="tc-agree-mob" checked={tcAgreed} onChange={e => setTcAgreed(e.target.checked)}
              style={{ width: 15, height: 15, accentColor: "#C9873A", flexShrink: 0, cursor: "pointer" }} />
            <label htmlFor="tc-agree-mob" style={{ fontSize: 12, color: "#6B3A1F", lineHeight: 1.4, cursor: "pointer" }}>
              I agree to the{" "}
              <span onClick={() => setShowTcModal(true)} style={{ color: "#C9873A", fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}>
                Terms & Conditions
              </span>
            </label>
          </div>
          {anyPriceUnset ? (
            <div style={{ width: "100%", padding: "11px", borderRadius: 12, background: "#f3f4f6", color: "#9ca3af", fontSize: 13, fontWeight: 700, textAlign: "center", border: "1.5px dashed #d1d5db", fontFamily: "'Outfit', sans-serif" }}>
              ⏳ Waiting for quotes
            </div>
          ) : (
            <button disabled={saving || !tcAgreed} onClick={() => setShowConfirmPopup(true)}
              style={{ width: "100%", padding: "13px", borderRadius: 12, border: "none", background: !tcAgreed ? "#e5e7eb" : "linear-gradient(135deg,#C9873A,#CCAB4A)", color: !tcAgreed ? "#9ca3af" : "#fff", fontSize: 15, fontWeight: 700, cursor: !tcAgreed || saving ? "not-allowed" : "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: !tcAgreed ? "none" : "0 3px 14px rgba(201,135,58,0.35)", transition: "all 0.2s", touchAction: "manipulation" }}>
              {isArtistCheckout ? "Proceed to Pay →" : "Proceed to WhatsApp →"}
            </button>
          )}
        </div>
      </div>

      {/* ── Confirmation popup — root level so it renders on BOTH mobile and desktop ── */}
      {showConfirmPopup && (
        <>
          <div onClick={() => setShowConfirmPopup(false)} style={{ position: "fixed", inset: 0, background: "rgba(10,4,0,0.6)", zIndex: 10100, backdropFilter: "blur(6px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 10101, background: "#FFFCF5", borderRadius: 22, padding: "28px 24px", width: "90%", maxWidth: 400, boxShadow: "0 24px 64px rgba(28,10,4,0.3)", fontFamily: "'Outfit', sans-serif", textAlign: "center" }}>
            {/* Icon */}
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </div>
            <h2 style={{ fontSize: 19, fontWeight: 800, color: "#1C0A04", margin: "0 0 8px" }}>Ready to confirm?</h2>
            <p style={{ fontSize: 13, color: "#7A5A3A", lineHeight: 1.65, margin: "0 0 22px" }}>
              {isPureMyOrderCheckout
                ? "You'll be taken to secure payment to complete this booking."
                : isArtistCheckout
                ? "A UPI payment QR will open — scan it with any UPI app to pay."
                : "We'll open WhatsApp with your full booking details. The Tendr team will coordinate everything from there."}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <button disabled={saving || payQrLoading} onClick={async () => {
                const vendorFaTotal = confirmedTotal + faTotal + myOrderFinalizedTotal;
                const discTotal = appliedCode ? applyDiscount(vendorFaTotal).finalTotal : vendorFaTotal;
                const finalAmount = discTotal + Math.round(discTotal * 0.18) + effectivePlatformFee;

                // Pure My Order checkout (shortlist categories finalized by admin in chat,
                // nothing from the traditional vendor/Fun-Activities flow) — go straight to
                // real payment instead of the WhatsApp hand-off.
                if (isPureMyOrderCheckout) {
                  setShowConfirmPopup(false);
                  navigate("/booking/payment", {
                    state: {
                      eventPlanIds: myOrderFinalizedPlans.map(p => p._id),
                      totalAmount: finalAmount,
                    },
                  });
                  return;
                }

                // Artist/performer checkout — show a UPI payment QR on this page instead
                // of handing off to WhatsApp. Payment is confirmed manually afterwards
                // (admin/artist marks Paid on the booking card), same as every other
                // vendor category's eventual payment — this just skips the WhatsApp step.
                if (isArtistCheckout) {
                  const [, artistVendor] = vendorEntries[0];
                  const upiId = getVendorUpiId(artistVendor);
                  setShowConfirmPopup(false);
                  if (!upiId) {
                    setPayQrModal({ error: true, vendorName: artistVendor?.name || "the artist" });
                    return;
                  }
                  setPayQrLoading(true);
                  try {
                    const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(artistVendor?.name || "Tendr")}&am=${confirmedTotal}&cu=INR&tn=${encodeURIComponent("Tendr booking")}`;
                    const dataUri = await QRCode.toDataURL(upiLink, { width: 240, margin: 1, color: { dark: "#2C1A0E", light: "#FFFCF5" } });
                    setPayQrModal({ amount: confirmedTotal, vendorName: artistVendor?.name || "Tendr", upiId, dataUri });
                  } catch {
                    setPayQrModal({ error: true, vendorName: artistVendor?.name || "the artist" });
                  } finally {
                    setPayQrLoading(false);
                  }
                  return;
                }

                const pinnedLines = (() => {
                  const allPinned = [];
                  Object.values(pinnedMap).forEach(msgs => {
                    msgs.forEach(text => { if (text) allPinned.push(`  • ${text}`); });
                  });
                  return allPinned.length > 0 ? ["", "*Pinned Notes:*", ...allPinned] : [];
                })();
                const lines = [
                  `*New Booking — ${formData.eventName || formData.eventType || "Event"}*`,
                  "",
                  `*Event:* ${formData.eventType || "—"}`,
                  formData.date     ? `*Date:* ${formData.date}` : null,
                  formData.location ? `*Location:* ${formData.location}` : null,
                  formData.guests   ? `*Guests:* ${formData.guests}` : null,
                  ...(isSmartPlan && smartPlanSlots.length > 0 ? [
                    "",
                    "*Smart Plan Breakdown:*",
                    ...smartPlanSlots.map(s => `• ${s.category}: Rs.${Number(s.estimatedCost || 0).toLocaleString("en-IN")}${s.vendorName ? ` (${s.vendorName})` : ""}`),
                  ] : vendorEntries.length > 0 ? [
                    "",
                    "*Finalised Vendors:*",
                    ...vendorEntries.map(([cat, v]) =>
                      `• ${cat}: ${v?.name || "Tendr"} — ${prices[cat] !== null ? "Rs." + Number(prices[cat]).toLocaleString("en-IN") : "TBC"}`
                    ),
                  ] : []),
                  ...(selectedPerformer ? ["", `*Live Performance:* ${selectedPerformer.emoji} ${selectedPerformer.label} (Tendr will recommend the best option)`] : []),
                  ...pinnedLines,
                  ...(myOrderFinalizedPlans.length > 0 ? [
                    "",
                    "*My Order:*",
                    ...myOrderFinalizedPlans.map(p => `• ${p.bookingType === 'vendor-enquiry' && p.vendorName ? p.vendorName : p.bookingType} — Rs.${Number(p.quotedPrice || 0).toLocaleString("en-IN")}`),
                  ] : []),
                  ...(faItems.length > 0 ? [
                    "",
                    "*Fun Activities:*",
                    ...faItems.filter(i => i.form).map(i => [
                      `• ${i.name} — Rs.${Number(i.totalPrice || 0).toLocaleString("en-IN")}`,
                      `   Date: ${i.form.date} · Time: ${i.form.time}`,
                      `   Address: ${i.form.address}`,
                      `   Guests: ${i.form.guests} · ${i.form.eventType}`,
                      i.form.name ? `   Contact: ${i.form.name} · ${i.form.phone}` : null,
                      i.form.notes ? `   Notes: ${i.form.notes}` : null,
                    ].filter(Boolean).join("\n")),
                  ] : []),
                  "",
                  effectivePlatformFee > 0 ? `*Platform Fee:* Rs.${Number(effectivePlatformFee).toLocaleString("en-IN")}` : null,
                  appliedCode ? `*Referral Code:* ${appliedCode}` : null,
                  `*Grand Total (incl. 18% GST):* Rs.${Number(finalAmount).toLocaleString("en-IN")}`,
                  "",
                  currentUser?.name ? `*Customer:* ${currentUser.name}` : null,
                  currentUser?.phoneNumber || currentUser?.phone ? `*Phone:* ${currentUser.phoneNumber || currentUser.phone}` : null,
                ].filter(Boolean).join("\n");
                window.open(`https://wa.me/919211668427?text=${encodeURIComponent(lines)}`, "_blank");
                setSaving(true);
                saveEventPlan().then(eventPlanId => {
                  if (appliedCode && token && eventPlanId) {
                    fetch(`${BASE_URL}/referrals/apply`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, credentials: "include", body: JSON.stringify({ code: appliedCode, orderId: eventPlanId }) }).catch(() => {});
                  }
                }).catch(() => {});
                vendorEntries.forEach(([, v]) => { if (v?._id) localStorage.setItem(`tendr:booking-submitted:${v._id}`, "1"); });
                sessionStorage.removeItem("wr_appliedCode");
                sessionStorage.removeItem("wr_referralInput");
                sessionStorage.removeItem("wr_notes");
                sessionStorage.removeItem("fa_booking");
                dispatch(resetEventPlanning());
                dispatch(clearFunCart());
                setSaving(false);
                setShowConfirmPopup(false);
                navigate("/dashboard", { replace: true });
              }}
                style={{ width: "100%", padding: "13px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", fontSize: 15, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 14px rgba(201,135,58,0.35)", touchAction: "manipulation" }}>
                {saving ? "Saving…" : payQrLoading ? "Preparing QR…" : isPureMyOrderCheckout ? "Proceed to Payment →" : isArtistCheckout ? "Proceed to Pay →" : "Confirm & Send to Tendr →"}
              </button>
              <button onClick={() => { setShowConfirmPopup(false); navigate("/listings"); }}
                style={{ width: "100%", padding: "12px", borderRadius: 12, border: "1.5px solid rgba(201,135,58,0.3)", background: "#fff", color: "#C9873A", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                Add More Vendors
              </button>
              <button onClick={() => { setShowConfirmPopup(false); navigate("/"); }}
                style={{ width: "100%", padding: "9px", borderRadius: 12, border: "none", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                Return to Home
              </button>
            </div>
          </div>
        </>
      )}

      {/* Artist/performer UPI payment QR — shown instead of the WhatsApp hand-off */}
      {payQrModal && (
        <>
          <div onClick={() => setPayQrModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(10,4,0,0.6)", zIndex: 10100, backdropFilter: "blur(6px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 10101, background: "#FFFCF5", borderRadius: 22, padding: "28px 24px", width: "90%", maxWidth: 380, boxShadow: "0 24px 64px rgba(28,10,4,0.3)", fontFamily: "'Outfit', sans-serif", textAlign: "center" }}>
            {payQrModal.error ? (
              <>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: "#1C0A04", margin: "0 0 10px" }}>Payment details aren't ready yet</h2>
                <p style={{ fontSize: 13, color: "#7A5A3A", lineHeight: 1.6, margin: "0 0 20px" }}>
                  {payQrModal.vendorName} hasn't added UPI payment details yet. Please contact Tendr support and we'll sort out payment directly.
                </p>
                <a href={`https://wa.me/919211668427?text=${encodeURIComponent(`Hi, I'd like to pay for my booking with ${payQrModal.vendorName} but no payment QR is available yet.`)}`} target="_blank" rel="noreferrer"
                  style={{ display: "block", width: "100%", padding: "13px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C9873A,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, textDecoration: "none", boxSizing: "border-box", marginBottom: 9 }}>
                  Contact Tendr on WhatsApp →
                </a>
              </>
            ) : (
              <>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: "#1C0A04", margin: "0 0 4px" }}>Scan to pay</h2>
                <p style={{ fontSize: 13, color: "#7A5A3A", margin: "0 0 16px" }}>₹{Number(payQrModal.amount).toLocaleString("en-IN")} to {payQrModal.vendorName}</p>
                <img src={payQrModal.dataUri} alt="UPI payment QR" style={{ width: 220, height: 220, borderRadius: 10, border: "1px solid rgba(201,135,58,0.25)", margin: "0 auto 16px", display: "block" }} />
                <p style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.6, margin: "0 0 18px" }}>
                  Scan with any UPI app to pay. Payment is confirmed manually once received — no need to upload a screenshot.
                </p>
              </>
            )}
            <button onClick={() => setPayQrModal(null)}
              style={{ width: "100%", padding: "11px", borderRadius: 12, border: "1.5px solid rgba(201,135,58,0.3)", background: "#fff", color: "#C9873A", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
              Done
            </button>
          </div>
        </>
      )}

      {/* T&C Modal */}
      {showTcModal && (
        <TnCModal
          onClose={() => setShowTcModal(false)}
          vendorTypes={vendorEntries.map(([cat]) => cat)}
        />
      )}

    </div>
  );
};

export default BookingReviewPage;
