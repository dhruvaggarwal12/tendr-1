import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { addVendorToCompare, removeVendorFromCompare } from "../../redux/listingFiltersSlice.js";
import { EventIdeasPanel } from "../../utils/eventIdeas";
import BasicSpeedDial from "../../components/BasicSpeedDial";
import SelectedVendorsFloat from "../../components/SelectedVendorsFloat";
import HamburgerNav from "../../components/HamburgerNav";
import SEO, { categoryTitle, categoryDescription } from "../../components/SEO";
import tendrLogo from "../../assets/logos/tendr-logo-secondary.png";
import VendorList_ListingPage from "../../components/VendorList_ListingPage";
import { useBookVendors } from "../../context/BookVendorsContext";
import { X, Lightbulb, Image as ImageIcon, AlertTriangle, Download } from "lucide-react";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";

const CATEGORY_MAP = {
  Photographer: { label: "Photography Vendors", color: "#C47A2E" },
  Caterer: { label: "Catering Vendors", color: "#C47A2E" },
  "DJ Setup": { label: "DJ & Music Vendors", color: "#C47A2E" },
  Decorator: { label: "Decoration Vendors", color: "#C47A2E" },
};

function QuickEventForm({ vendor, onClose, onSubmit }) {
  const [form, setForm] = useState({
    eventName: "", eventType: "", guests: "",
    budget: "", location: "", date: "", additionalInfo: "",
  });
  const [errors, setErrors] = useState({});

  const change = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
    setErrors((p) => ({ ...p, [e.target.name]: "" }));
  };

  const validate = () => {
    const e = {};
    if (!form.eventName.trim()) e.eventName = "Required";
    if (!form.eventType) e.eventType = "Required";
    if (!form.guests) e.guests = "Required";
    if (!form.budget) e.budget = "Required";
    if (!form.location) e.location = "Required";
    if (!form.date) e.date = "Required";
    return e;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    onSubmit(form);
  };

  const inputCls = (field) => ({
    width: "100%", padding: "11px 14px", borderRadius: 10, fontSize: 14,
    fontFamily: font, color: "#2C1A0E", background: "#fff", outline: "none",
    boxSizing: "border-box", transition: "border-color 0.18s",
    border: `1.5px solid ${errors[field] ? "#c0392b" : "rgba(196,122,46,0.3)"}`,
  });

  const labelCls = { display: "block", fontSize: 12.5, fontWeight: 600, color: "#6B3A1F", marginBottom: 5, fontFamily: font };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={onClose}>
      <div style={{ background: "#FFFCF5", borderRadius: 20, padding: "28px 28px", maxWidth: 560, width: "100%", maxHeight: "90vh", overflowY: "auto", fontFamily: font, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}
        onClick={(e) => e.stopPropagation()}>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#2C1A0E", margin: "0 0 4px" }}>Your Event Details</h2>
            <p style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>Tell us about your event to view {vendor?.name}'s profile</p>
          </div>
          <button className="tap-target" onClick={onClose} style={{ border: "none", background: "#f3f4f6", borderRadius: "50%", width: 32, height: 32, cursor: "pointer", fontSize: 16, color: "#555", lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 16px" }}>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelCls}>Event Name *</label>
            <input name="eventName" placeholder="e.g. Priya's Birthday" value={form.eventName} onChange={change} style={inputCls("eventName")} />
            {errors.eventName && <p style={{ fontSize: 11, color: "#c0392b", margin: "3px 0 0" }}>{errors.eventName}</p>}
          </div>

          <div>
            <label style={labelCls}>Event Type *</label>
            <select name="eventType" value={form.eventType} onChange={change} style={inputCls("eventType")}>
              <option value="">Select</option>
              {["Get-together","Birthday","1st Birthday","Baby Shower","Newborn Welcome","Office Party","Anniversary","Housewarming","Graduation","Pre Wedding","Festival","Corporate Event","Others"].map(t => <option key={t}>{t}</option>)}
            </select>
            {errors.eventType && <p style={{ fontSize: 11, color: "#c0392b", margin: "3px 0 0" }}>{errors.eventType}</p>}
            <EventIdeasPanel eventType={form.eventType} />
          </div>

          <div>
            <label style={labelCls}>Guests *</label>
            <input name="guests" type="number" placeholder="e.g. 100" value={form.guests} onChange={change} style={inputCls("guests")} />
            {errors.guests && <p style={{ fontSize: 11, color: "#c0392b", margin: "3px 0 0" }}>{errors.guests}</p>}
          </div>

          <div>
            <label style={labelCls}>Budget *</label>
            <select name="budget" value={form.budget} onChange={change} style={inputCls("budget")}>
              <option value="">Select</option>
              {["Under ₹1,000","₹1,000 - ₹5,000","₹5,000 - ₹10,000","₹10,000 - ₹25,000","₹25,000 - ₹50,000","Over ₹50,000"].map(b => <option key={b}>{b}</option>)}
            </select>
            {errors.budget && <p style={{ fontSize: 11, color: "#c0392b", margin: "3px 0 0" }}>{errors.budget}</p>}
          </div>

          <div>
            <label style={labelCls}>Location *</label>
            <select name="location" value={form.location} onChange={change} style={inputCls("location")}>
              <option value="">Select</option>
              {["Delhi","Noida","Greater Noida","Ghaziabad"].map(l => <option key={l}>{l}</option>)}
            </select>
            {errors.location && <p style={{ fontSize: 11, color: "#c0392b", margin: "3px 0 0" }}>{errors.location}</p>}
          </div>

          <div>
            <label style={labelCls}>Event Date *</label>
            <input name="date" type="date" value={form.date} onChange={e => { const d = new Date(); const t = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; if (e.target.value && e.target.value < t) return; change(e); }} style={inputCls("date")} min={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()} />
            {errors.date && <p style={{ fontSize: 11, color: "#c0392b", margin: "3px 0 0" }}>{errors.date}</p>}
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelCls}>Additional Requirements</label>
            <textarea name="additionalInfo" rows={2} placeholder="e.g. outdoor setup, microphone, projector..." value={form.additionalInfo} onChange={change}
              style={{ ...inputCls("additionalInfo"), resize: "vertical" }} />
          </div>

          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, marginTop: 4 }}>
            <button type="button" onClick={onClose}
              style={{ flex: 1, padding: "12px", borderRadius: 10, border: "1.5px solid rgba(139,69,19,0.2)", background: "#fff", color: "#6B3A1F", fontSize: 14, fontWeight: 600, fontFamily: font, cursor: "pointer" }}>
              Cancel
            </button>
            <button type="submit"
              style={{ flex: 2, padding: "12px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: font, cursor: "pointer", boxShadow: "0 4px 14px rgba(196,122,46,0.3)" }}>
              View Profile →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function TopRatedVendors() {
  const navigate = useNavigate();
  const { openBookVendors } = useBookVendors();
  const { category } = useParams();
  const token = useSelector((s) => s.auth.token);
  const dispatch = useDispatch();
  const compareSelected = useSelector((s) => s.listingFilters.compareSelected);
  const toggleCompare = (vendor) => {
    const exists = compareSelected.find((v) => v._id === vendor._id);
    if (exists) dispatch(removeVendorFromCompare(vendor._id));
    else dispatch(addVendorToCompare(vendor));
  };

  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [showHowToBook, setShowHowToBook] = useState(true);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [pendingScroll, setPendingScroll] = useState(() => {
    const saved = sessionStorage.getItem("listings_scroll_y");
    if (saved) { sessionStorage.removeItem("listings_scroll_y"); return Number(saved); }
    return null;
  });
  useEffect(() => { const t = setTimeout(() => setShowTip(true), 20000); return () => clearTimeout(t); }, []);

  const info = CATEGORY_MAP[category] || { label: `${category} Vendors`, color: "#C47A2E" };

  const loadVendors = () => {
    setLoading(true);
    setFetchError(false);
    fetch(`${BASE_URL}/vendors?serviceTypes=${category}&isTopRated=true&sortBy=rankingScore&limit=20`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => setVendors(d.vendors || []))
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!pendingScroll) window.scrollTo(0, 0);
    loadVendors();
  }, [category]);

  useEffect(() => {
    if (pendingScroll !== null && !loading && vendors.length > 0) {
      const y = pendingScroll;
      setPendingScroll(null);
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "instant" })));
    }
  }, [loading, vendors.length, pendingScroll]);

  return (
    <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: font }}>
      <BasicSpeedDial />
      <SelectedVendorsFloat />

      {/* Main Navbar */}
      <SEO
        title={categoryTitle(category)}
        description={categoryDescription(category)}
        path={`/top-rated/${category || ""}`}
        breadcrumbs={[{ name: "Home", path: "/" }, { name: "Browse Vendors", path: "/listings" }, { name: category || "Vendors", path: `/top-rated/${category || ""}` }]}
        schema={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "name": categoryTitle(category),
          "description": categoryDescription(category),
          "url": `https://tendr.co.in/top-rated/${category || ""}`,
          "provider": { "@type": "Organization", "name": "Tendr", "url": "https://tendr.co.in" },
          "about": vendors.length > 0 ? {
            "@type": "ItemList",
            "name": `Top Rated ${category || "Event Vendors"} in Delhi NCR`,
            "numberOfItems": vendors.length,
            "itemListElement": vendors.slice(0, 10).map((v, i) => ({
              "@type": "ListItem",
              "position": i + 1,
              "name": v.name,
              "url": `https://tendr.co.in/vendor/${v._id}`,
              "item": {
                "@type": "LocalBusiness",
                "name": v.name,
                "description": v.bio || `${v.serviceType || category} in ${v.city || "Delhi NCR"}`,
                "image": v.image || v.portfolioPhotos?.[0],
                "aggregateRating": v.avgReviewScore ? {
                  "@type": "AggregateRating",
                  "ratingValue": v.avgReviewScore.toFixed(1),
                  "bestRating": "5",
                  "worstRating": "1",
                  "ratingCount": v.reviewCount || 1,
                } : undefined,
              },
            })),
          } : undefined,
        }}
      />
      <HamburgerNav />
      {/* Category bar — chips on desktop, dropdown on mobile — sticky */}
      <div style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(255,252,245,0.97)", borderBottom: "1px solid rgba(139,69,19,0.1)", padding: "0 12px", WebkitBackdropFilter: "blur(10px)", backdropFilter: "blur(10px)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", height: 52, display: "flex", alignItems: "center", gap: 8 }}>

          {/* Mobile: compact dropdown */}
          <div className="top-rated-mobile-select" style={{ display: "none", alignItems: "center", gap: 8, width: "100%" }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", flexShrink: 0 }}>Category:</span>
            <select
              value={category}
              onChange={e => navigate(`/top-rated/${e.target.value}`)}
              style={{ flex: 1, padding: "7px 12px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#2C1A0E", fontSize: 14, fontWeight: 700, fontFamily: font, cursor: "pointer", outline: "none", accentColor: "#C47A2E" }}>
              {Object.entries(CATEGORY_MAP).map(([key, val]) => (
                <option key={key} value={key}>{val.label}</option>
              ))}
            </select>
          </div>

          {/* Desktop: chips row */}
          <div className="top-rated-desktop-chips" style={{ display: "flex", alignItems: "center", gap: 8, overflowX: "auto" }}>
            <button onClick={() => navigate("/")} style={{ fontSize: 13, fontWeight: 600, color: "#6B3A1F", background: "rgba(139,69,19,0.06)", border: "1px solid rgba(139,69,19,0.18)", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontFamily: font, flexShrink: 0 }}>
              ← Home
            </button>
            {Object.keys(CATEGORY_MAP).map((cat) => (
              <button key={cat} onClick={() => navigate(`/top-rated/${cat}`)}
                style={{ padding: "6px 16px", borderRadius: 8, border: "1.5px solid", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: font, transition: "all 0.18s", flexShrink: 0, whiteSpace: "nowrap",
                  borderColor: cat === category ? "#C47A2E" : "rgba(139,69,19,0.2)",
                  background: cat === category ? "#C47A2E" : "transparent",
                  color: cat === category ? "#fff" : "#6B3A1F",
                }}>
                {CATEGORY_MAP[cat].label.split(" ")[0]}
              </button>
            ))}
          </div>

        </div>
      </div>
      <style>{`
        @media (max-width: 640px) {
          .top-rated-mobile-select { display: flex !important; }
          .top-rated-desktop-chips { display: none !important; }
        }
      `}</style>

      {/* Header */}
      <div style={{ background: "linear-gradient(160deg, #1C0A04 0%, #2C1A0E 100%)", padding: "52px 32px 44px", textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 80% at 50% 120%, rgba(196,122,46,0.18) 0%, transparent 70%)", pointerEvents: "none" }} />
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "#CCAB4A", marginBottom: 12, position: "relative" }}>Top Rated · Delhi NCR</p>
        <h1 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(2rem, 5vw, 3.2rem)", fontWeight: 300, color: "#FAF7F2", letterSpacing: "0.02em", margin: "0 0 14px", lineHeight: 1.15, position: "relative" }}>
          {info.label}
        </h1>
        <p style={{ fontSize: 14, color: "rgba(255,248,236,0.6)", margin: 0, fontFamily: font, position: "relative" }}>Verified vendors, handpicked for quality</p>
        <div style={{ width: 48, height: 2, background: "linear-gradient(90deg,#C47A2E,#CCAB4A)", borderRadius: 100, margin: "20px auto 0", position: "relative" }} />
      </div>

      {/* How to book strip */}
      {showHowToBook && (
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "16px 16px 0" }}>
          <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", borderRadius: 12, padding: "10px 14px", fontFamily: font, boxShadow: "0 4px 16px rgba(44,26,14,0.18)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ display: "inline-flex", alignItems: "center" }}><Lightbulb size={14} style={{ marginRight: 5 }} /><span style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", fontWeight: 500 }}>How to book:</span></span>
              <button className="tap-target" onClick={() => setShowHowToBook(false)} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", color: "rgba(255,255,255,0.5)", cursor: "pointer", width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><X size={12} /></button>
            </div>
            <div style={{ display: "flex", gap: 6, overflowX: "auto", scrollbarWidth: "none" }}>
              {[{ step: "1", label: "Quick View" }, { step: "→" }, { step: "2", label: "Request to Chat" }, { step: "→" }, { step: "3", label: "Finalise Vendor" }, { step: "→" }, { step: "4", label: "Review & Pay" }].map((item, i) =>
                item.label ? <span key={i} style={{ background: "rgba(204,171,74,0.22)", color: "#CCAB4A", fontWeight: 700, fontSize: 12, padding: "3px 10px", borderRadius: 100, whiteSpace: "nowrap", flexShrink: 0 }}>{item.step}. {item.label}</span>
                : <span key={i} style={{ color: "rgba(204,171,74,0.4)", fontSize: 11, flexShrink: 0, alignSelf: "center" }}>›</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* See Gallery — Decorator page, desktop only */}
      {category === "Decorator" && window.innerWidth >= 768 && (
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "16px 16px 0", display: "flex", gap: 8 }}>
          <button
            onClick={async () => {
              setGalleryOpen(true);
              if (galleryPhotos.length > 0) return;
              setGalleryLoading(true);
              try {
                const res = await fetch(`${BASE_URL}/gallery`);
                const data = await res.json();
                setGalleryPhotos((data.grouped?.["Decoration"] || []).map(p => p.imageUrl || p.url || p).filter(Boolean));
              } catch {} finally { setGalleryLoading(false); }
            }}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 100, background: "rgba(196,122,46,0.06)", border: "1.5px solid rgba(196,122,46,0.18)", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}
          ><ImageIcon size={14} /> See Gallery</button>
        </div>
      )}

      {/* Vendor list — uses same VendorList_ListingPage as Search & Listings for QuickView + pre-chat form */}
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 16px 80px" }}>
        {/* 20-sec save tip */}
        {showTip && (
          <div style={{ position: "fixed", bottom: "calc(61px + env(safe-area-inset-bottom,0px))", left: "50%", transform: "translateX(-50%)", zIndex: 100010, background: "#FFFCF5", borderRadius: 14, padding: "14px 18px", boxShadow: "0 8px 32px rgba(44,26,14,0.2)", border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: font, maxWidth: 320, width: "90%" }}>
            <button onClick={() => setShowTip(false)} style={{ position: "absolute", top: 8, right: 10, background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", lineHeight: 1, display: "flex" }}><X size={14} /></button>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#2C1A0E", marginBottom: 4, display: "flex", alignItems: "center", gap: 5 }}><Lightbulb size={14} /> Don't lose a great vendor</div>
            <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5 }}>Tap the <strong>Save button</strong> on any vendor card to bookmark them. Find saved vendors in the floating icon anytime.</div>
          </div>
        )}
        {fetchError ? (
          <div style={{ textAlign: "center", padding: "60px 0" }}>
            <div style={{ marginBottom: 14, display: "flex", justifyContent: "center" }}><AlertTriangle size={40} /></div>
            <p style={{ color: "rgba(107, 58, 31, 0.7)", fontSize: 16, marginBottom: 18 }}>Couldn't load vendors. Please try again.</p>
            <button onClick={loadVendors} style={{ padding: "10px 28px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}>Try Again</button>
          </div>
        ) : (
          <VendorList_ListingPage
            vendors={vendors}
            serviceType={category}
            isLoading={loading}
            isLoggedIn={!!token}
            hideCompare={true}
            requireFormBeforeChat={true}
            compareSelected={compareSelected}
            onToggleCompare={toggleCompare}
          />
        )}

        {/* Browse All Vendors — starts normal booking flow from first question */}
        {!fetchError && (
          <div style={{ textAlign: "center", padding: "20px 0 40px" }}>
            <div style={{ height: 1, background: "rgba(196,122,46,0.12)", marginBottom: 28 }} />
            <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", marginBottom: 16 }}>
              Want to plan your full event and compare all vendors?
            </p>
            <button
              onClick={() => openBookVendors()}
              className="btn-primary"
              style={{ padding: "13px 32px", fontSize: 15, fontFamily: font, boxShadow: "0 4px 16px rgba(196,122,46,0.35)" }}>
              Browse All Vendors — Start Planning →
            </button>
          </div>
        )}
      </div>

      {/* Gallery modal */}
      {galleryOpen && (
        <div onClick={() => setGalleryOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#FFFCF5", borderRadius: 20, width: "min(92vw,900px)", maxHeight: "85vh", display: "flex", flexDirection: "column", fontFamily: font, boxShadow: "0 24px 80px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 22px", borderBottom: "1px solid rgba(196,122,46,0.12)" }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", margin: 0, display: "flex", alignItems: "center", gap: 7 }}><ImageIcon size={16} /> Decoration Gallery</h3>
              <button className="tap-target" onClick={() => setGalleryOpen(false)} style={{ width: 32, height: 32, borderRadius: "50%", background: "#f3f4f6", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
            </div>
            <div style={{ overflowY: "auto", padding: 16, flex: 1 }}>
              {galleryLoading ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: "rgba(107, 58, 31, 0.7)", fontSize: 14 }}>Loading gallery...</div>
              ) : galleryPhotos.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: "rgba(107, 58, 31, 0.7)", fontSize: 14 }}>No photos available.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                  {galleryPhotos.map((url, i) => (
                    <div key={i} style={{ position: "relative", borderRadius: 12, overflow: "hidden", aspectRatio: "4/3" }}>
                      <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                      <a href={url} download target="_blank" rel="noreferrer" style={{ position: "absolute", bottom: 8, right: 8, width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", textDecoration: "none" }}><Download size={14} /></a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
