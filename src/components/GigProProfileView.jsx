import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { MapPin, Clock, CalendarCheck, Share2, CheckCircle2, MessageCircle } from "lucide-react";
import { performanceItemNoun, performanceTabName } from "../constants/performerCategories";
import { addToShortlist, removeFromShortlist, isInShortlist } from "./ShortlistFloat";

// ── Tokens ────────────────────────────────────────────────────────────────────
const BG      = "#2E1F12";   // warm sienna — lighter, less AI-brown
const SURF    = "#3A271A";
const CARD    = "#2A1C10";
const INK     = "#F5EDD8";
const MUTED   = "rgba(245,237,216,0.68)";
const DIM     = "rgba(245,237,216,0.4)";
// photo card width — used to align tabs
const PHOTO_W = 400;
const GOLD    = "#C49B30";
const GOLD_D  = "rgba(196,155,48,0.22)";
const font    = "'DM Sans', system-ui, sans-serif";
const serif   = "'Playfair Display', Georgia, serif";
// Light content area tokens
const CINK    = "#1C1205";
const CMUTED  = "rgba(28,18,5,0.58)";
const CDIM    = "rgba(28,18,5,0.36)";
const CBG     = "#F4EFE4";
const CSURF   = "#EBE5D7";
const CGOLD_D = "rgba(196,155,48,0.28)";

const FALLBACK = {
  Anchor:        "https://randomuser.me/api/portraits/men/45.jpg",
  Band:          "https://randomuser.me/api/portraits/men/67.jpg",
  Choreographer: "https://randomuser.me/api/portraits/women/26.jpg",
};

function fmt(n) { return n ? "₹" + Number(n).toLocaleString("en-IN") : "Price on request"; }

// Reads the real per-day availability calendar (keyed "YYYY-MM-DD", each day
// {slot1/slot2: 'available'|'booked'|'held', slot1HoldUntil/slot2HoldUntil}) instead
// of always showing a hardcoded "Available for Bookings" badge. No entry for a date
// means both slots are open, by the same convention the booking calendar itself uses.
function getAvailabilityStatus(availability) {
  const cal = availability || {};
  const dayIsOpen = (key) => {
    const day = cal[key];
    if (!day) return true;
    const now = Date.now();
    const slotOpen = (slot, holdUntil) => slot !== "booked" && !(slot === "held" && holdUntil && new Date(holdUntil).getTime() > now);
    return slotOpen(day.slot1, day.slot1HoldUntil) || slotOpen(day.slot2, day.slot2HoldUntil);
  };
  const toKey = (d) => d.toISOString().slice(0, 10);
  const today = new Date();
  for (let i = 0; i < 30; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    if (dayIsOpen(toKey(d))) {
      return i === 0
        ? { available: true, label: "Available for Bookings" }
        : { available: false, label: `Next available: ${d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}` };
    }
  }
  return { available: false, label: "Fully booked — message to check" };
}

function Stars({ r = 0, sz = 13 }) {
  return (
    <span style={{ display:"inline-flex", gap:1.5 }}>
      {[1,2,3,4,5].map(i => (
        <svg key={i} width={sz} height={sz} viewBox="0 0 24 24"
          fill={i <= Math.round(r) ? GOLD : "rgba(196,155,48,0.2)"} stroke="none">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
      ))}
    </span>
  );
}

function VerifiedBadge() {
  return (
    <span style={{ display:"inline-flex", alignItems:"center", justifyContent:"center", flexShrink:0, marginLeft:6, verticalAlign:"middle", color:GOLD }}>
      <CheckCircle2 size={24} strokeWidth={2} fill={GOLD} color="#1A1209"/>
    </span>
  );
}

function StatCircle({ type }) {
  const icons = {
    events: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
        <line x1="8" y1="14" x2="8.01" y2="14" strokeWidth="2.5"/>
        <line x1="12" y1="14" x2="12.01" y2="14" strokeWidth="2.5"/>
        <line x1="16" y1="14" x2="16.01" y2="14" strokeWidth="2.5"/>
        <line x1="8" y1="18" x2="8.01" y2="18" strokeWidth="2.5"/>
        <line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="2.5"/>
      </svg>
    ),
    experience: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    ),
    location: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
        <circle cx="12" cy="10" r="3"/>
      </svg>
    ),
  };
  return (
    <div style={{
      width:54, height:54, borderRadius:"50%",
      background:CARD,
      border:`1px solid rgba(196,155,48,0.32)`,
      display:"flex", alignItems:"center", justifyContent:"center",
      flexShrink:0,
    }}>
      {icons[type]}
    </div>
  );
}

// Removed heavy grain — replaced by background gradient variation

function BgDecor({ serviceType = "" }) {
  return (
    <div style={{ position:"absolute", inset:0, overflow:"hidden", pointerEvents:"none", zIndex:0 }}>
      {/* Directional light wash — from upper-right */}
      <div style={{ position:"absolute", top:0, right:0, width:"50%", height:"100%", background:"linear-gradient(210deg, rgba(200,140,50,0.07) 0%, transparent 65%)", pointerEvents:"none" }}/>
      {/* Barely-visible microphone — structural, not decorative */}
      <svg style={{ position:"absolute", right:"6%", bottom:"10%", opacity:0.018 }} width="80" height="160" viewBox="0 0 90 180">
        <rect x="25" y="0" width="40" height="76" rx="20" fill={INK}/>
        <path d="M8 66 Q8 110 45 110 Q82 110 82 66" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round"/>
        <line x1="45" y1="110" x2="45" y2="145" stroke={INK} strokeWidth="5"/>
        <line x1="24" y1="145" x2="66" y2="145" stroke={INK} strokeWidth="5" strokeLinecap="round"/>
      </svg>
    </div>
  );
}

// ── Main ───────────────────────────────────────────────────────────────────────
export default function GigProProfileView({ vendor, reviews = [], onBook, onChat, isDirectLink = false }) {
  const [tab, setTab] = useState("Portfolio");
  const [catFilter, setCatFilter] = useState("All");
  const [reviewIdx, setReviewIdx] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const [shareCopied, setShareCopied] = useState(false);
  const [hearted, setHearted] = useState(() => isInShortlist("Artist/Performer", vendor?._id));
  useEffect(() => { setHearted(isInShortlist("Artist/Performer", vendor?._id)); }, [vendor?._id]);
  const toggleHeart = () => {
    if (hearted) { removeFromShortlist("Artist/Performer", vendor._id); setHearted(false); }
    else { addToShortlist("Artist/Performer", vendor); setHearted(true); }
  };
  const HeartToggle = ({ size = 34 }) => (
    <button
      onClick={toggleHeart}
      aria-label={hearted ? "Remove from shortlist" : "Add to shortlist"}
      title={hearted ? "Remove from shortlist" : "Add to shortlist"}
      style={{ width: size, height: size, borderRadius: "50%", border: "1px solid rgba(196,122,46,0.25)", background: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 2px 8px rgba(28,9,0,0.1)" }}
    >
      <svg width={size * 0.48} height={size * 0.48} viewBox="0 0 24 24" fill={hearted ? "#C47A2E" : "none"} stroke={hearted ? "#C47A2E" : "#2C1A0E"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
    </button>
  );

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = vendor?.name ? `${vendor.name} on Tendr` : "Check out this performer on Tendr";
    const text = vendor?.serviceType ? `Book ${vendor.serviceType.toLowerCase()} services from ${vendor.name}` : title;
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); } catch {}
    } else {
      try { await navigator.clipboard.writeText(url); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch {}
    }
  };

  const rawPhotos  = vendor.portfolioPhotos || [];
  const allPhotos  = rawPhotos.map(p => typeof p === "string"
    ? { url: p, category: vendor.photoCategories?.[p] || "All" }
    : p);
  const photoCats  = ["All", ...Array.from(new Set(allPhotos.map(p => p.category).filter(c => c && c !== "All")))];
  const visible    = catFilter === "All" ? allPhotos : allPhotos.filter(p => p.category === catFilter);

  // mainPhotoIndex lets the vendor pick their hero shot from their own uploaded
  // photos (set from the dashboard) — falls back to the first photo, same as before,
  // when unset (-1) or out of range. Replaces the old `mainPhotoUrl`, which had no
  // input anywhere a vendor could actually set it.
  const mainIdx    = Number.isInteger(vendor.mainPhotoIndex) ? vendor.mainPhotoIndex : -1;
  const portrait   = (mainIdx >= 0 && allPhotos[mainIdx]?.url) || allPhotos[0]?.url || FALLBACK[vendor.serviceType] || FALLBACK.Anchor;
  const city       = vendor.city || vendor.location || vendor.address?.city || vendor.locations?.[0] || "";
  const rating     = Number(vendor.avgReviewScore) || 0;
  const events     = vendor.totalEventsCompleted || 0;
  const yrs        = vendor.yearsOfExperience || 0;
  const genres     = vendor.genres || [];
  const instr      = vendor.instruments || [];
  const social     = vendor.social || {};
  const highlights = vendor.highlights || [];
  const languages  = vendor.languages || [];
  const lineup     = vendor.lineup || [];
  const requirements = vendor.requirements || {};
  const hasRequirements = !!(requirements.travel || requirements.travelAreas?.length || requirements.setupTimeMinutes || requirements.soundSystemProvided
    || requirements.stageRequired || requirements.powerRequirement || requirements.spaceRequirement
    || requirements.advanceBookingDays || requirements.customRequestsNote || requirements.scriptSource
    || requirements.rehearsalAvailable || requirements.outfitArrangement || requirements.micCount
    || requirements.lightingRequirement || requirements.floorRequirement || requirements.costumeArrangement
    || vendor.technicalRiderUrl);
  const hostingResponsibilities = vendor.hostingResponsibilities || [];
  const audienceSizeExperience  = vendor.audienceSizeExperience  || [];
  const capabilityBadges        = vendor.capabilityBadges        || [];
  const audienceParticipation   = vendor.audienceParticipation   || [];
  const ageSuitability          = vendor.ageSuitability          || [];
  const equipmentProvided       = vendor.equipmentProvided       || [];
  const songRequestPolicy       = vendor.songRequestPolicy || {};
  const performanceAtmosphere   = vendor.performanceAtmosphere || [];
  const customMaterialPolicy    = vendor.customMaterialPolicy || {};
  const pkgs = (vendor.packages || []).map(p => ({
    ...p,
    items: Array.isArray(p.items) ? p.items : (p.items||"").split("\n").filter(Boolean),
  }));
  // performanceItems replaces the old free-text `setlist` ([String] of whole bullet-
  // point blobs that Mongoose cast into a single array element, so the entire
  // textarea rendered as one row). One row per song/segment/trick/act now.
  const performanceItems = Array.isArray(vendor.performanceItems) ? vendor.performanceItems : [];
  const videoItems = (vendor.mediaLinks || []).map(m => ({ ...m, kind: "video" }));
  const milestones = vendor.milestones || [];
  const notableClients = vendor.notableClients || [];
  const awards = vendor.awards || [];
  const secondaryCategories = vendor.secondaryCategories || [];
  const availabilityStatus = getAvailabilityStatus(vendor.availability);

  // Kept as a section heading inside the About tab (not its own tab anymore —
  // merged in so "who this performer is" lives in one place instead of two).
  const PERFORMANCE_TAB_LABEL = performanceTabName(vendor.serviceType);
  const tabs = ["Portfolio","About","Packages","Reviews"];

  const stats = [
    events > 0 && { type:"events",     val:`${events}+`,  label:"Events Done" },
    yrs > 0    && { type:"experience",  val:`${yrs}+ yrs`, label:"Experience"  },
    city       && { type:"location",    val:city,           label:"Based In"    },
  ].filter(Boolean);

  const PORT_SPANS = [
    { ar:"16/9", col:"span 2" }, { ar:"3/4",  col:"span 1" },
    { ar:"1/1",  col:"span 1" }, { ar:"4/3",  col:"span 1" },
    { ar:"16/9", col:"span 2" }, { ar:"3/4",  col:"span 1" },
    { ar:"1/1",  col:"span 1" }, { ar:"4/3",  col:"span 1" },
  ];

  // Rendered once in the desktop sidebar and, since .gp-sidebar is hidden
  // entirely on mobile, a second time inside the About tab (mobile-only via
  // .gp-goodtoknow-mobile) so phone users can see it at all.
  const renderGoodToKnow = () => (
    <div className="gp-sb-card">
      <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.1em", color:CMUTED, marginBottom:14 }}>Good to Know</div>
      {requirements.travelAreas?.length > 0 ? (
        <div className="gp-sb-row"><span className="gp-sb-icon"><MapPin size={12} color={GOLD} strokeWidth={1.8}/></span>Travels to: {requirements.travelAreas.join(", ")}</div>
      ) : requirements.travel && (
        <div className="gp-sb-row"><span className="gp-sb-icon"><MapPin size={12} color={GOLD} strokeWidth={1.8}/></span>Travel: {requirements.travel}</div>
      )}
      {requirements.travelAreas?.length > 0 && requirements.travel && (
        <div className="gp-sb-row" style={{ paddingLeft:20, fontSize:12, color:CDIM }}>{requirements.travel}</div>
      )}
      {!!requirements.setupTimeMinutes && (
        <div className="gp-sb-row"><span className="gp-sb-icon"><Clock size={13} color={GOLD} strokeWidth={1.8}/></span>Setup time: {requirements.setupTimeMinutes} min</div>
      )}
      {requirements.soundSystemProvided && (
        <div className="gp-sb-row">✓ Sound system provided</div>
      )}
      {requirements.stageRequired && (
        <div className="gp-sb-row">⚠ Needs a stage/performance area</div>
      )}
      {requirements.powerRequirement && (
        <div className="gp-sb-row">Power: {requirements.powerRequirement}</div>
      )}
      {requirements.spaceRequirement && (
        <div className="gp-sb-row">Space needed: {requirements.spaceRequirement}</div>
      )}
      {!!requirements.advanceBookingDays && (
        <div className="gp-sb-row">Book at least {requirements.advanceBookingDays} days ahead</div>
      )}
      {requirements.scriptSource && (
        <div className="gp-sb-row">Script: {requirements.scriptSource}</div>
      )}
      {requirements.rehearsalAvailable && (
        <div className="gp-sb-row">✓ Rehearsal availability</div>
      )}
      {requirements.outfitArrangement && (
        <div className="gp-sb-row">Outfit: {requirements.outfitArrangement}</div>
      )}
      {!!requirements.micCount && (
        <div className="gp-sb-row">Microphones needed: {requirements.micCount}</div>
      )}
      {requirements.lightingRequirement && (
        <div className="gp-sb-row">Lighting: {requirements.lightingRequirement}</div>
      )}
      {requirements.floorRequirement && (
        <div className="gp-sb-row">Floor: {requirements.floorRequirement}</div>
      )}
      {requirements.costumeArrangement && (
        <div className="gp-sb-row">Costumes: {requirements.costumeArrangement}</div>
      )}
      {requirements.customRequestsNote && (
        <div style={{ fontSize:12.5, color:CMUTED, marginTop:8, lineHeight:1.6 }}>{requirements.customRequestsNote}</div>
      )}
      {vendor.technicalRiderUrl && (
        <div className="gp-sb-row">
          <a href={vendor.technicalRiderUrl} target="_blank" rel="noopener noreferrer" style={{ color:GOLD, textDecoration:"none" }}>📄 Download technical rider</a>
        </div>
      )}
    </div>
  );

  return (
    <div className="gp-page" style={{ minHeight:"100vh", background:`linear-gradient(165deg, #3A2515 0%, ${BG} 38%, #261608 100%)`, fontFamily:font, color:INK, overflowX:"hidden" }}>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;0,800;1,400;1,700;1,800&family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300&family=Dancing+Script:wght@500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}

        .gp-hero{position:relative;display:flex;align-items:stretch;padding:40px 56px 72px;gap:32px;min-height:640px}

        .gp-photo-card{flex-shrink:0;width:420px;align-self:stretch;min-height:580px;border-radius:16px;overflow:hidden;position:relative;box-shadow:0 28px 70px rgba(0,0,0,.55),0 0 0 1px rgba(196,155,48,.1)}
        .gp-photo-card img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block}
        .gp-photo-gradient{position:absolute;inset:0;background:linear-gradient(to top,rgba(15,8,2,.96) 0%,rgba(15,8,2,.58) 22%,rgba(15,8,2,.22) 44%,rgba(15,8,2,.06) 64%,transparent 80%)}
        .gp-photo-blur-bot{position:absolute;bottom:0;left:0;right:0;height:40%;backdrop-filter:blur(1.5px);-webkit-backdrop-filter:blur(1.5px)}
        .gp-photo-cursive{position:absolute;bottom:48px;right:14px;font-family:'Dancing Script',cursive;font-size:17px;font-weight:500;color:rgba(237,224,197,.72);line-height:1.5;text-align:right;pointer-events:none;transform:rotate(-2deg)}
        .gp-green-dot{width:7px;height:7px;border-radius:50%;background:#3CCA6B;flex-shrink:0}

        .gp-info{flex:1 1 auto;min-width:320px;max-width:520px;display:flex;flex-direction:column;justify-content:center;padding-left:22px;border-left:2px solid rgba(196,155,48,0.28);position:relative;overflow:hidden}
        .gp-eyebrow{font-size:10.5px;font-weight:600;letter-spacing:.24em;text-transform:uppercase;color:${MUTED};margin-bottom:14px}
        .gp-name{font-family:'Playfair Display',Georgia,serif;font-size:clamp(3.2rem,4.5vw,5.2rem);font-weight:800;color:${INK};line-height:.88;margin-bottom:20px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;letter-spacing:-0.01em}
        .gp-meta-row{display:flex;align-items:center;gap:10px;margin-bottom:22px;flex-wrap:wrap}
        .gp-bio{font-size:16.5px;color:rgba(245,237,216,0.8);line-height:1.85;margin-bottom:28px;max-width:460px;font-weight:400}
        .gp-ctas{display:flex;flex-direction:column;align-items:stretch;gap:10px;margin-bottom:16px;max-width:360px}
        .gp-btn-book{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;padding:14px 28px;border-radius:100px;background:linear-gradient(135deg,#D4A940 0%,#B07E1A 100%);color:#1A1209;font-size:14.5px;font-weight:700;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;box-shadow:0 4px 20px rgba(196,155,48,.22);white-space:nowrap;transition:filter .15s}
        .gp-btn-book:hover{filter:brightness(1.07)}
        .gp-cta-row{display:flex;flex-direction:column;gap:8px}
        .gp-btn-secondary{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 20px;border-radius:100px;background:rgba(245,237,216,0.06);color:${INK};font-size:13.5px;font-weight:600;border:1px solid ${GOLD_D};cursor:pointer;font-family:'DM Sans',sans-serif;text-decoration:none;box-sizing:border-box;transition:background .15s}
        .gp-btn-secondary:hover{background:rgba(196,155,48,0.1)}
        .gp-reply-line{display:flex;align-items:center;gap:7px;font-size:12.5px;color:${DIM}}

        /* Mobile hero — hidden on desktop (shown instead of .gp-hero under the
           999px breakpoint below). Full-bleed photo, with the name/tagline/bio
           block sitting in normal flow below it on the plain cream background
           instead of overlaid on the photo — avoids the name/tagline/bio text
           getting visually swallowed by a very tall photo panel + the fixed
           chat bubble/bottom nav near the bottom of the viewport. */
        .gp-hero-mobile{display:none}
        .gp-hero-mobile-photo{position:relative;width:100%;aspect-ratio:4/5;overflow:hidden;background:#1C0A04}
        .gp-hero-mobile-photo img{width:100%;height:100%;object-fit:cover;object-position:center 18%;display:block}
        .gp-hero-mobile-overlay{position:relative;padding:18px 20px 2px;display:flex;flex-direction:column}
        .gp-hero-mobile-ctas{display:none}
        .gp-btn-secondary-light{display:flex;align-items:center;justify-content:center;gap:7px;padding:11px 12px;border-radius:100px;background:#fff;color:${GOLD};font-size:12.5px;font-weight:700;border:1.5px solid rgba(196,122,46,0.25);cursor:pointer;font-family:'DM Sans',sans-serif;text-decoration:none}
        .gp-reply-line-light{display:flex;align-items:center;gap:7px;font-size:12px;color:${CMUTED};margin-top:12px}

        .gp-v-divider{width:1px;align-self:stretch;background:linear-gradient(to bottom,transparent 5%,rgba(196,155,48,.22) 30%,rgba(196,155,48,.22) 70%,transparent 95%);flex-shrink:0;margin:24px 0}

        .gp-stats-panel{display:flex;align-items:center;gap:56px;flex-shrink:0}
        .gp-v-stats{display:flex;flex-direction:column;gap:26px}
        .gp-stat-row{display:flex;align-items:center;gap:14px}
        .gp-stat-val{font-family:'Playfair Display',Georgia,serif;font-size:23px;font-weight:800;line-height:1.1;color:${GOLD}}
        .gp-stat-label{font-size:10px;color:${MUTED};font-weight:600;margin-top:3px;text-transform:uppercase;letter-spacing:.1em}
        .gp-script-tagline{font-family:'Dancing Script',cursive;font-size:33px;font-weight:700;line-height:1.25;white-space:nowrap;color:rgba(245,220,136,0.68)}

        .gp-tabs{background:linear-gradient(180deg,${CSURF} 0%,${CBG} 100%);border-bottom:1px solid ${CGOLD_D};display:flex;padding:14px 56px;gap:10px;overflow-x:auto;scrollbar-width:none;position:sticky;top:0;z-index:50}
        .gp-tabs::-webkit-scrollbar{display:none}
        .gp-tab{position:relative;overflow:hidden;padding:9px 22px;border-radius:100px;background:transparent;border:1px solid ${CGOLD_D};cursor:pointer;color:${CDIM};font-size:13px;font-weight:500;font-family:'DM Sans',sans-serif;white-space:nowrap;transition:color .18s,border-color .18s,background .18s;flex-shrink:0}
        .gp-tab.on{color:${CINK};border-color:${GOLD};font-weight:600}
        .gp-tab:hover:not(.on){color:${CMUTED};border-color:rgba(196,155,48,.45);background:rgba(196,155,48,.06)}
        .gp-tab-pill{position:absolute;inset:0;background:rgba(196,155,48,.16);border-radius:100px;z-index:0}
        .gp-tab-label{position:relative;z-index:1}

        .gp-content{background:${CBG};padding:48px 56px 80px;position:relative;isolation:isolate}
        .gp-content::before{content:'';position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.05;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)'/%3E%3C/svg%3E");background-repeat:repeat}
        .gp-content>*{position:relative;z-index:1}

        @keyframes gpTileIn{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
        .gp-port-tile{animation:gpTileIn .5s cubic-bezier(.22,.61,.36,1) both;animation-delay:calc(var(--i,0) * 55ms)}
        .gp-content-grid{display:grid;grid-template-columns:1fr 296px;gap:48px;align-items:start}
        .gp-sidebar{position:sticky;top:80px;display:flex;flex-direction:column;gap:16px}
        .gp-goodtoknow-mobile{display:none}
        .gp-sb-card{background:${CSURF};border:1px solid ${CGOLD_D};border-radius:14px;padding:26px 24px}
        .gp-sb-btn-book{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;padding:13px;border-radius:100px;background:linear-gradient(135deg,#D4A940,#B07E1A);color:#1A1209;font-size:14px;font-weight:700;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;margin-bottom:10px;transition:filter .15s}
        .gp-sb-btn-book:hover{filter:brightness(1.07)}
        .gp-sb-divider{border:none;border-top:1px solid ${CGOLD_D};margin:18px 0}
        .gp-sb-row{display:flex;align-items:center;gap:9px;margin-bottom:11px;font-size:13px;color:${CMUTED}}
        .gp-sb-row:last-child{margin-bottom:0}
        .gp-sb-icon{flex-shrink:0;opacity:.7}

        .gp-port-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
        .gp-port-tile{position:relative;overflow:hidden;cursor:pointer;background:#0E0A06}
        .gp-port-tile img{width:100%;height:100%;object-fit:cover;display:block;opacity:.88;transition:transform .5s cubic-bezier(.25,.46,.45,.94),opacity .28s}
        .gp-port-tile:hover img{transform:scale(1.06);opacity:1}
        .gp-port-tile-ov{position:absolute;inset:0;background:linear-gradient(to top,rgba(10,6,2,.65) 0%,transparent 55%);opacity:0;transition:opacity .24s;display:flex;align-items:flex-end;padding:14px 16px}
        .gp-port-tile:hover .gp-port-tile-ov{opacity:1}
        .gp-port-cat{font-size:10.5px;font-weight:600;color:rgba(237,224,197,.8);text-transform:uppercase;letter-spacing:.1em}

        .gp-cat-pills{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:28px}
        .gp-cat-pill{padding:6px 16px;border-radius:100px;font-size:12px;font-weight:600;font-family:'DM Sans',sans-serif;cursor:pointer;letter-spacing:.04em;transition:all .15s}

        .gp-highlight-row{display:flex;gap:18px;padding:20px 0;border-bottom:1px solid ${GOLD_D}}
        .gp-tag{background:${SURF};border:1px solid ${GOLD_D};border-radius:100px;padding:7px 16px;font-size:12.5px;color:${MUTED};font-weight:500}
        .gp-setlist-row{display:flex;align-items:flex-start;gap:20px;padding:17px 0;border-bottom:1px solid ${GOLD_D}}
        .gp-pkg-card{border-radius:6px;padding:30px 34px;margin-bottom:12px}

        @media(max-width:999px){
          /* The old side-by-side dark "stage" hero is desktop-only now — a
             dedicated mobile hero (full-bleed photo + name faded onto it)
             renders instead; see .gp-hero-mobile below. */
          .gp-page{background:${CBG}!important}
          .gp-hero{display:none}
          .gp-hero-mobile{display:block}
          .gp-hero-mobile-ctas{display:block;background:${CBG};padding:14px 20px 20px}
          /* Only 4 tabs, always — fit them all in the row as equal-width
             segments instead of relying on an invisible horizontal scroll
             that clipped "Reviews" off the edge with no scroll affordance. */
          .gp-tabs{padding:10px 14px!important;gap:6px!important;overflow-x:visible!important}
          .gp-tab{flex:1 1 0!important;flex-shrink:1!important;padding:9px 4px!important;font-size:12px!important;text-align:center!important;white-space:nowrap!important}
          /* Desktop sizing (clamp up to 5.2rem, 16.5px bio, 1.05rem quote) reads
             as oversized on a narrow phone column, so mobile gets its own scale.
             .gp-bio's color flips too — on mobile it sits on the plain cream
             section below the photo now, not the dark desktop info panel. */
          .gp-name{font-size:clamp(1.9rem,8vw,2.4rem)!important;color:${CINK}!important}
          .gp-bio{font-size:14px!important;color:${CMUTED}!important}
          .gp-tagline-quote{font-size:0.92rem!important}
          .gp-v-divider,.gp-script-tagline{display:none}
          .gp-content{padding:28px 24px 80px}
          .gp-content-grid{grid-template-columns:1fr;gap:28px}
          .gp-sidebar{position:static;display:none}
          .gp-goodtoknow-mobile{display:block}
          .gp-port-grid{grid-template-columns:repeat(2,1fr)}
          /* These two are designed for the desktop side-column layout — a
             giant disconnected stat number and a photo-corner suggestion
             chip both read as clutter once stacked into a single mobile
             column, so they're dropped here rather than reflowed.
             !important because both set display inline (flex), which an
             external rule without it can never override. */
          .gp-stats-col,.gp-suggestion-slip{display:none!important}
        }
        @media(max-width:599px){
          .gp-port-grid{grid-template-columns:1fr}
          .gp-port-tile{grid-column:span 1!important}
        }
        @media (prefers-reduced-motion: reduce){
          .gp-port-tile{animation:none}
        }
      `}</style>

      {/* HERO */}
      <section className="gp-hero">
        {/* Stage atmosphere backdrop */}
        <div style={{ position:"absolute", inset:0, zIndex:0, overflow:"hidden" }}>
          {/* Blurred portrait — visible enough to add performer-specific texture */}
          <img src={portrait} alt="" aria-hidden="true" style={{ width:"100%", height:"100%", objectFit:"cover", objectPosition:"center 15%", filter:"blur(22px) brightness(0.35) saturate(0.55)", transform:"scale(1.06)", pointerEvents:"none" }}/>
          {/* Base warm veil — less opaque so portrait shows through */}
          <div style={{ position:"absolute", inset:0, background:"rgba(18,10,3,0.55)" }}/>
          {/* Stage floor light — strong warm amber sweep from bottom-center */}
          <div style={{ position:"absolute", bottom:"-15%", left:"10%", right:"10%", height:"70%", background:"radial-gradient(ellipse at 50% 100%, rgba(210,140,20,0.28) 0%, rgba(180,100,10,0.14) 38%, transparent 65%)", pointerEvents:"none" }}/>
          {/* Left fill — warm copper from the photo side */}
          <div style={{ position:"absolute", top:"10%", left:0, width:"45%", height:"80%", background:"radial-gradient(ellipse at 0% 50%, rgba(180,105,25,0.18) 0%, transparent 60%)", pointerEvents:"none" }}/>
          {/* Right warmth — keeps it from going cold on the stats side */}
          <div style={{ position:"absolute", top:"5%", right:"4%", width:320, height:520, borderRadius:"50%", background:"radial-gradient(ellipse, rgba(165,100,20,0.13) 0%, transparent 60%)", pointerEvents:"none" }}/>
          {/* Grain texture overlay for depth and richness */}
          <div style={{ position:"absolute", inset:0, backgroundImage:`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='250' height='250'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.72' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='250' height='250' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E")`, backgroundRepeat:"repeat", mixBlendMode:"soft-light", opacity:0.6, pointerEvents:"none" }}/>
          {/* Top vignette to keep nav readable */}
          <div style={{ position:"absolute", top:0, left:0, right:0, height:"28%", background:"linear-gradient(to bottom, rgba(8,4,1,0.55) 0%, transparent 100%)", pointerEvents:"none" }}/>
        </div>
        <BgDecor serviceType={vendor.serviceType || ""}/>

        {/* INFO — LEFT, editorial block */}
        <div className="gp-info" style={{ zIndex:1 }}>
          {/* Subtle cross-mark texture behind info */}
          <svg style={{ position:"absolute", inset:0, width:"100%", height:"100%", opacity:0.05, pointerEvents:"none" }} aria-hidden="true">
            <defs>
              <pattern id="cgx" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
                <line x1="14" y1="10" x2="14" y2="18" stroke={INK} strokeWidth="0.9"/>
                <line x1="10" y1="14" x2="18" y2="14" stroke={INK} strokeWidth="0.9"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cgx)"/>
          </svg>

          {/* Opening bracket — editorial accent */}
          <span style={{ display:"block", fontFamily:serif, fontSize:"2.8rem", fontWeight:400, color:GOLD, opacity:0.5, lineHeight:0.7, marginBottom:10 }}>[</span>

          <div style={{ display:"inline-flex", alignItems:"center", gap:7, background: availabilityStatus.available ? "rgba(34,197,94,0.12)" : "rgba(212,169,64,0.14)", color: availabilityStatus.available ? "#16A34A" : "#B07E1A", borderRadius:100, padding:"5px 13px", fontSize:12, fontWeight:700, marginBottom:16, border: `1px solid ${availabilityStatus.available ? "rgba(34,197,94,0.2)" : "rgba(212,169,64,0.3)"}` }}>
            <span style={{ width:7, height:7, borderRadius:"50%", background: availabilityStatus.available ? "#22C55E" : "#D4A940", display:"inline-block" }}/>
            {availabilityStatus.label}
          </div>

          <div className="gp-eyebrow">
            Professional {vendor.serviceType || "Performer"}
            {secondaryCategories.length > 0 && ` · also ${secondaryCategories.join(" · ")}`}
          </div>

          <h1 className="gp-name">
            {vendor.name}
            {vendor.profileVerified && <VerifiedBadge/>}
            <HeartToggle size={32}/>
          </h1>

          {/* Gold accent rule */}
          <div style={{ width:52, height:2, background:`linear-gradient(to right, ${GOLD}, transparent)`, marginBottom:20, flexShrink:0 }}/>

          <div className="gp-meta-row">
            {city && (
              <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:13.5, color:MUTED }}>
                <MapPin size={11} strokeWidth={2.5}/>{city}
              </span>
            )}
            {city && rating > 0 && <span style={{ color:"rgba(196,155,48,0.3)", fontSize:13 }}>|</span>}
            {rating > 0 && (
              <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}>
                <Stars r={rating} sz={13}/>
                <span style={{ fontSize:14, fontWeight:700, color:INK }}>{rating.toFixed(1)}</span>
                {reviews.length > 0 && <span style={{ fontSize:13, color:MUTED }}>({reviews.length})</span>}
              </span>
            )}
            {/* Content rating — prominent here rather than buried in About's chip list,
                since it affects whether a customer should book at all (mainly Stand-up
                Comedian, but shown for anyone who has set it). */}
            {vendor.contentRating && (
              <span style={{ fontSize:11.5, fontWeight:700, color:GOLD, border:`1px solid ${GOLD_D}`, borderRadius:100, padding:"4px 12px", letterSpacing:"0.02em" }}>
                {vendor.contentRating}
              </span>
            )}
          </div>

          {vendor.tagline && (
            <p className="gp-tagline-quote" style={{ fontFamily:serif, fontSize:"1.05rem", fontStyle:"italic", color:"#6B4B2A", lineHeight:1.6, marginBottom:20, maxWidth:460 }}>
              "{vendor.tagline}"
            </p>
          )}

          {vendor.bio && (
            <p className="gp-bio">
              {vendor.bio.length > 200 ? vendor.bio.slice(0,200)+"…" : vendor.bio}
            </p>
          )}

          <div className="gp-ctas">
            <button className="gp-btn-book" onClick={onBook || onChat}>
              <MessageCircle size={15} strokeWidth={2}/>
              Chat to Book
            </button>
            <div className="gp-cta-row">
              <button className="gp-btn-secondary" onClick={handleShare}>
                <Share2 size={14} strokeWidth={2}/>
                {shareCopied ? "Link copied!" : "Share"}
              </button>
            </div>
          </div>

          <div className="gp-reply-line">
            <div className="gp-green-dot"/>
            Typically replies in &lt; 2 hrs
          </div>
        </div>

        {/* Photo card — CENTER. The availability badge now lives in the info
            block above/below (one badge, not two) — see gp-info. */}
        <div className="gp-photo-card" style={{ zIndex:1 }}>
          <img src={portrait} alt={vendor.name}/>
          <div className="gp-photo-gradient"/>
          <div className="gp-photo-blur-bot"/>
          <div className="gp-photo-cursive">Turning Moments<br/>Into Memories</div>
        </div>

        {/* Vertical divider */}
        <div className="gp-v-divider" style={{ zIndex:1 }}/>

        {/* Stats — RIGHT (desktop only; reads as disconnected giant numbers once
            stacked under the photo on mobile, so it's hidden there instead —
            see .gp-stats-col in the mobile media query below) */}
        <div className="gp-stats-col" style={{ display:"flex", flexDirection:"column", gap:36, flexShrink:0, zIndex:1, minWidth:160, justifyContent:"center", alignItems:"flex-start" }}>
          {stats.map(s => (
            <div key={s.label}>
              <div style={{ fontFamily:serif, fontSize:"3.8rem", fontWeight:800, color:INK, lineHeight:1, letterSpacing:"-0.02em" }}>{s.val}</div>
              <div style={{ fontSize:13, fontWeight:600, color:"rgba(245,237,216,0.5)", textTransform:"uppercase", letterSpacing:"0.18em", marginTop:8 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Suggestion slip — discover more performers (desktop only; it's
            positioned for the photo's bottom-right corner, which doesn't
            exist in the same way once the hero stacks vertically on mobile —
            see .gp-suggestion-slip in the mobile media query below) */}
        <div className="gp-suggestion-slip" style={{
          position:"absolute", bottom:18, right:56, zIndex:2,
          display:"flex", alignItems:"center", gap:10,
          background:"rgba(12,7,2,0.9)", backdropFilter:"blur(16px) saturate(1.2)",
          border:"1px solid rgba(196,155,48,0.22)", borderRadius:12,
          padding:"8px 14px 8px 16px",
          boxShadow:"0 8px 28px rgba(0,0,0,0.4)",
        }}>
          <span style={{ fontSize:10, fontWeight:700, color:DIM, textTransform:"uppercase", letterSpacing:"0.13em", whiteSpace:"nowrap" }}>Also on Tendr</span>
          <div style={{ display:"flex", flexShrink:0 }}>
            {[FALLBACK.Band, FALLBACK.Choreographer, FALLBACK.Anchor].map((av, i) => (
              <div key={i} style={{ width:26, height:26, borderRadius:"50%", border:"1.5px solid rgba(20,10,2,0.75)", overflow:"hidden", marginLeft: i===0 ? 0 : -7, flexShrink:0, background:SURF }}>
                <img src={av} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}/>
              </div>
            ))}
          </div>
          <span style={{ fontSize:11.5, color:MUTED }}>DJs · Bands · Photographers</span>
          <button style={{ padding:"5px 13px", borderRadius:100, border:`1px solid rgba(196,155,48,0.38)`, background:"transparent", color:GOLD, fontSize:11, fontWeight:700, fontFamily:font, cursor:"pointer", whiteSpace:"nowrap", marginLeft:4 }}>
            Browse →
          </button>
        </div>
      </section>

      {/* MOBILE HERO — desktop-only hero above is hidden under 999px (see
          .gp-hero{display:none} in that media query); this full-bleed-photo
          version renders in its place. Name/tagline sit below the photo on
          the plain cream background (not overlaid on it) so a tall photo
          never visually crowds or hides them. */}
      <section className="gp-hero-mobile">
        <div className="gp-hero-mobile-photo">
          <img src={portrait} alt={vendor.name}/>
        </div>
        <div className="gp-hero-mobile-overlay">
          <div style={{ display:"inline-flex", alignSelf:"flex-start", alignItems:"center", gap:7, background: availabilityStatus.available ? "rgba(34,197,94,0.16)" : "rgba(212,169,64,0.18)", color: availabilityStatus.available ? "#16A34A" : "#A3760E", borderRadius:100, padding:"5px 13px", fontSize:11.5, fontWeight:700, marginBottom:10, border: `1px solid ${availabilityStatus.available ? "rgba(34,197,94,0.3)" : "rgba(212,169,64,0.35)"}` }}>
            <span style={{ width:7, height:7, borderRadius:"50%", background: availabilityStatus.available ? "#16A34A" : "#A3760E", display:"inline-block" }}/>
            {availabilityStatus.label}
          </div>

          <h1 className="gp-name" style={{ marginBottom:6 }}>{vendor.name}<HeartToggle size={28}/></h1>

          <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", fontSize:12.5, color:CMUTED, marginBottom:8 }}>
            {vendor.profileVerified && (
              <span style={{ color:"#16A34A", fontWeight:700 }}>✓ Verified</span>
            )}
            <span>Professional {vendor.serviceType || "Performer"}</span>
            {city && (
              <>
                <span style={{ opacity:0.5 }}>|</span>
                <span style={{ display:"inline-flex", alignItems:"center", gap:3 }}><MapPin size={11} strokeWidth={2.5}/>{city}</span>
              </>
            )}
          </div>

          {rating > 0 && (
            <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:8 }}>
              <Stars r={rating} sz={13}/>
              <span style={{ fontSize:13.5, fontWeight:700, color:CINK }}>{rating.toFixed(1)}</span>
              {reviews.length > 0 && <span style={{ fontSize:12, color:CDIM }}>({reviews.length} reviews)</span>}
            </div>
          )}

          {vendor.tagline && (
            <p className="gp-tagline-quote" style={{ fontFamily:serif, fontStyle:"italic", color:"#6B4B2A", margin:0 }}>
              "{vendor.tagline}"
            </p>
          )}
        </div>
      </section>

      <div className="gp-hero-mobile-ctas">
        {vendor.bio && (
          <p className="gp-bio" style={{ marginBottom:16 }}>
            {vendor.bio.length > 200 ? vendor.bio.slice(0,200)+"…" : vendor.bio}
          </p>
        )}
        <div className="gp-ctas" style={{ maxWidth:"none" }}>
          <button className="gp-btn-book" onClick={onBook || onChat}>
            <MessageCircle size={15} strokeWidth={2}/>
            Chat to Book
          </button>
          <div className="gp-cta-row">
            <button className="gp-btn-secondary-light" onClick={handleShare}>
              <Share2 size={14} strokeWidth={2}/>
              {shareCopied ? "Link copied!" : "Share"}
            </button>
          </div>
        </div>
        <div className="gp-reply-line-light">
          <div className="gp-green-dot"/>
          Typically replies in &lt; 2 hrs
        </div>
      </div>

      {/* TABS */}
      <div className="gp-tabs">
        {tabs.map(t => (
          <button key={t} className={`gp-tab${tab===t?" on":""}`} onClick={() => setTab(t)}>
            {tab === t && (
              <motion.span
                className="gp-tab-pill"
                layoutId="gp-tab-pill"
                transition={prefersReducedMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 34 }}
              />
            )}
            <span className="gp-tab-label">{t}</span>
          </button>
        ))}
      </div>

      {/* CONTENT */}
      <div className="gp-content">
        {/* Faint performer prop — content area watermark */}
        <svg aria-hidden="true" style={{ position:"absolute", right:48, bottom:120, opacity:0.04, pointerEvents:"none", zIndex:0 }} width="100" height="180" viewBox="0 0 90 180">
          <rect x="25" y="0" width="40" height="76" rx="20" fill={CINK}/>
          <path d="M8 66 Q8 110 45 110 Q82 110 82 66" fill="none" stroke={CINK} strokeWidth="6" strokeLinecap="round"/>
          <line x1="45" y1="110" x2="45" y2="145" stroke={CINK} strokeWidth="6"/>
          <line x1="24" y1="145" x2="66" y2="145" stroke={CINK} strokeWidth="6" strokeLinecap="round"/>
          <line x1="33" y1="22" x2="57" y2="22" stroke={CINK} strokeWidth="2.5"/>
          <line x1="33" y1="36" x2="57" y2="36" stroke={CINK} strokeWidth="2.5"/>
          <line x1="33" y1="50" x2="57" y2="50" stroke={CINK} strokeWidth="2.5"/>
        </svg>

        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.22, 0.61, 0.36, 1] }}
        >

        {/* PORTFOLIO — full width, no sidebar */}
        {tab === "Portfolio" && (
          allPhotos.length > 0 || videoItems.length > 0 ? (
            <div>
              {videoItems.length > 0 && (
                <div style={{ marginBottom: allPhotos.length > 0 ? 40 : 0 }}>
                  <div style={{ fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", color:MUTED, marginBottom:16 }}>Watch</div>
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(260px, 1fr))", gap:16 }}>
                    {videoItems.map((v, i) => {
                      const ytId = (v.url.match(/(?:youtu\.be\/|v=|\/embed\/)([A-Za-z0-9_-]{6,})/) || [])[1];
                      const platform = v.url.includes("instagram") ? "Instagram" : v.url.includes("soundcloud") ? "SoundCloud" : ytId ? "YouTube" : "Watch";
                      return (
                        <div key={v.id || i} style={{ borderRadius:12, overflow:"hidden", background:"#0E0A06", border:`1px solid ${GOLD_D}` }}>
                          {ytId ? (
                            <div style={{ position:"relative", aspectRatio:"16/9" }}>
                              <iframe
                                src={`https://www.youtube.com/embed/${ytId}`}
                                title={v.title || `${vendor.name} video ${i+1}`}
                                style={{ width:"100%", height:"100%", border:"none", display:"block" }}
                                allow="accelerometer; encrypted-media; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          ) : (
                            <a href={v.url} target="_blank" rel="noopener noreferrer"
                              style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:10, aspectRatio:"16/9", textDecoration:"none", color:MUTED }}>
                              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="1.6"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                              <span style={{ fontSize:12.5 }}>{platform} ↗</span>
                            </a>
                          )}
                          {(v.title || v.category) && (
                            <div style={{ padding:"10px 12px" }}>
                              {v.title && <div style={{ fontSize:12.5, color:INK, fontWeight:600 }}>{v.title}</div>}
                              {v.category && <div style={{ fontSize:10.5, color:DIM, textTransform:"uppercase", letterSpacing:"0.08em", marginTop:2 }}>{v.category}</div>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {allPhotos.length > 0 && (<>
              {photoCats.length > 1 && (
                <div className="gp-cat-pills">
                  {photoCats.map(c => (
                    <button key={c} className="gp-cat-pill"
                      onClick={() => setCatFilter(c)}
                      style={{
                        border:`1px solid ${catFilter===c ? GOLD : GOLD_D}`,
                        background:catFilter===c ? GOLD : "transparent",
                        color:catFilter===c ? "#1A1209" : MUTED,
                      }}>
                      {c}
                    </button>
                  ))}
                </div>
              )}
              <div className="gp-port-grid">
                {visible.map((p, i) => {
                  const url = typeof p === "string" ? p : p.url;
                  const cat = typeof p === "string" ? "" : (p.category || "");
                  const s   = PORT_SPANS[i % PORT_SPANS.length];
                  return (
                    <div key={i} className="gp-port-tile" style={{ gridColumn:s.col, aspectRatio:s.ar, '--i': i }}>
                      <img src={url} alt={`${vendor.name} ${i+1}`}/>
                      <div className="gp-port-tile-ov">
                        {cat && <span className="gp-port-cat">{cat}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
              </>)}
            </div>
          ) : (
            <div style={{ textAlign:"center", padding:"100px 20px" }}>
              <div style={{ fontFamily:serif, fontSize:"1.4rem", fontStyle:"italic", color:MUTED, marginBottom:10 }}>No portfolio yet</div>
              <p style={{ fontSize:13.5, color:DIM, maxWidth:240, margin:"0 auto", lineHeight:1.7 }}>
                Upload photos or add a video link from your dashboard to showcase past events.
              </p>
            </div>
          )
        )}

        {/* NON-PORTFOLIO: two-column layout with sticky sidebar */}
        {tab !== "Portfolio" && (
        <div className="gp-content-grid">
        <div> {/* left main column */}

        {/* ── ABOUT ── */}
        {tab === "About" && (
          <div>
            {vendor.bio && (
              <p style={{ fontSize:"clamp(14.5px,4vw,17px)", color:CMUTED, lineHeight:1.85, marginBottom:52, fontWeight:400 }}>
                {vendor.bio}
              </p>
            )}

            {highlights.filter(h=>h.label).length > 0 && (
              <div style={{ marginBottom:52 }}>
                <div style={{ fontFamily:serif, fontSize:"clamp(1.05rem,4.5vw,1.25rem)", fontWeight:700, color:CINK, marginBottom:32 }}>
                  Why people book {vendor.name?.split(" ")[0] || "this performer"}
                </div>
                {highlights.filter(h => h.label).map((h, i) => (
                  <div key={i} style={{ marginBottom:28 }}>
                    <div style={{ fontSize:"clamp(14px,4vw,16px)", fontWeight:700, color:CINK, marginBottom:6 }}>{h.label}</div>
                    {h.desc && <div style={{ fontSize:"clamp(13.5px,3.8vw,15px)", color:CMUTED, lineHeight:1.75, fontWeight:400 }}>{h.desc}</div>}
                  </div>
                ))}
              </div>
            )}

            {/* ── Performance / Setlist — merged in from its own former tab,
                right after bio/highlights so a performer's distinctive content
                stays near the top of the page. ── */}
            <div style={{ marginBottom:52 }}>
              <div style={{ fontSize:12, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:CDIM, marginBottom:8 }}>{PERFORMANCE_TAB_LABEL}</div>
              <div style={{ fontFamily:serif, fontSize:"clamp(1.15rem,5vw,1.5rem)", fontWeight:700, color:CINK, marginBottom:8 }}>The Experience</div>
              <p style={{ fontSize:"clamp(13.5px,3.8vw,15px)", color:CMUTED, lineHeight:1.75, marginBottom:(performanceItems.length > 0 || requirements.setLength) ? 8 : 44, fontWeight:400, maxWidth:460 }}>
                Here's how the performance unfolds — from setting the tone to leaving the room energised.
              </p>
              {(performanceItems.length > 0 || requirements.setLength) && (
                <p style={{ fontSize:12.5, color:CDIM, marginBottom:36, fontWeight:600 }}>
                  {performanceItems.length > 0 && `${performanceItems.length}+ ${performanceItemNoun(vendor.serviceType)} in repertoire`}
                  {performanceItems.length > 0 && requirements.setLength && "  ·  "}
                  {requirements.setLength && `Typical length: ${requirements.setLength}`}
                </p>
              )}

              {performanceItems.length > 0 ? (
                <div>
                  {performanceItems.map((item, i) => (
                    <div key={i} style={{ display:"grid", gridTemplateColumns:"32px 1fr", gap:"0 20px", marginBottom:32 }}>
                      <div style={{ fontSize:12, color:CDIM, fontVariantNumeric:"tabular-nums", paddingTop:4, fontWeight:500 }}>{String(i+1).padStart(2,"0")}</div>
                      <div>
                        <div style={{ fontSize:"clamp(15px,4.2vw,17.5px)", color:CINK, fontWeight:600, lineHeight:1.45 }}>{item.title}</div>
                        {item.note && <div style={{ fontSize:13.5, color:CDIM, marginTop:4 }}>{item.note}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding:"40px 0", textAlign:"center" }}>
                  <div style={{ fontFamily:serif, fontSize:"1.1rem", fontStyle:"italic", color:CMUTED, marginBottom:8 }}>Setlist coming soon</div>
                  <p style={{ fontSize:13.5, color:CDIM, lineHeight:1.7 }}>The performer's signature segments will appear here.</p>
                </div>
              )}

              {isDirectLink && social.showreel && (
                <div style={{ marginTop:28 }}>
                  <a href={social.showreel} target="_blank" rel="noopener noreferrer"
                    style={{ display:"inline-flex", alignItems:"center", gap:12, padding:"14px 32px", borderRadius:100, background:`linear-gradient(135deg,${GOLD},#9A7010)`, color:"#1A1000", textDecoration:"none", fontSize:14.5, fontWeight:700 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    Watch Full Showreel
                  </a>
                </div>
              )}
            </div>

            {lineup.filter(m => m.name).length > 0 && (
              <div style={{ marginBottom:52 }}>
                <div style={{ fontFamily:serif, fontSize:"clamp(1.05rem,4.5vw,1.25rem)", fontWeight:700, color:CINK, marginBottom:24 }}>Meet the Band</div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:20 }}>
                  {lineup.filter(m => m.name).map((m, i) => (
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:12, minWidth:160 }}>
                      <div style={{ width:48, height:48, borderRadius:"50%", overflow:"hidden", flexShrink:0, background:"rgba(196,155,48,0.12)", border:`1px solid ${CGOLD_D}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                        {m.photoUrl ? <img src={m.photoUrl} alt={m.name} style={{ width:"100%", height:"100%", objectFit:"cover" }}/> : <span style={{ fontSize:14, fontWeight:700, color:GOLD }}>{m.name[0]}</span>}
                      </div>
                      <div>
                        <div style={{ fontSize:14.5, fontWeight:700, color:CINK }}>{m.name}</div>
                        {m.role && <div style={{ fontSize:12.5, color:CDIM }}>{m.role}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {milestones.length > 0 && (
              <div style={{ marginBottom:52 }}>
                <div style={{ fontFamily:serif, fontSize:"clamp(1.05rem,4.5vw,1.25rem)", fontWeight:700, color:CINK, marginBottom:28 }}>Performance Journey</div>
                {milestones.map((m, i) => (
                  <div key={i} style={{ display:"grid", gridTemplateColumns:"70px 1fr", gap:16, marginBottom:20, paddingBottom:20, borderBottom: i < milestones.length - 1 ? `1px solid ${CGOLD_D}` : "none" }}>
                    <div style={{ fontSize:13, fontWeight:700, color:GOLD, fontFamily:serif }}>{m.year}</div>
                    <div style={{ fontSize:"clamp(13.5px,3.8vw,15px)", color:CMUTED, lineHeight:1.6 }}>{m.text}</div>
                  </div>
                ))}
              </div>
            )}

            {(notableClients.length > 0 || awards.length > 0) && (
              <div style={{ marginBottom:52, display:"flex", flexWrap:"wrap", gap:40 }}>
                {notableClients.length > 0 && (
                  <div style={{ flex:"1 1 220px" }}>
                    <div style={{ fontSize:12, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:CDIM, marginBottom:12 }}>Notable Clients / Venues</div>
                    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                      {notableClients.map((c, i) => <div key={i} style={{ fontSize:"clamp(13px,3.6vw,14.5px)", color:CMUTED }}>{c}</div>)}
                    </div>
                  </div>
                )}
                {awards.length > 0 && (
                  <div style={{ flex:"1 1 220px" }}>
                    <div style={{ fontSize:12, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:CDIM, marginBottom:12 }}>Awards & Recognition</div>
                    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                      {awards.map((a, i) => <div key={i} style={{ fontSize:"clamp(13px,3.6vw,14.5px)", color:CMUTED }}>🏆 {a}</div>)}
                    </div>
                  </div>
                )}
              </div>
            )}

            {(() => {
              const svc = vendor.serviceType;
              const chipStyle = { padding:"7px clamp(12px,4vw,18px)", borderRadius:20, background:"rgba(196,155,48,0.08)", border:`1px solid rgba(196,155,48,0.22)`, fontSize:"clamp(12.5px,3.4vw,14px)", color:CMUTED, fontWeight:500 };
              const sectionStyle = { marginBottom:36 };
              const labelStyle = { fontSize:12, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", color:CDIM, marginBottom:12 };
              const chipsStyle = { display:"flex", flexWrap:"wrap", gap:8 };

              const ChipGroup = ({ label, items }) => items?.length > 0 ? (
                <div style={sectionStyle}>
                  <div style={labelStyle}>{label}</div>
                  <div style={chipsStyle}>
                    {items.map(g => <span key={g} style={chipStyle}>{g}</span>)}
                  </div>
                </div>
              ) : null;

              const genres2     = vendor.genres || [];
              const instr2      = vendor.instruments || [];
              const languages   = vendor.languages || [];
              const danceStyles = vendor.danceStyles || [];
              const perfStyle   = vendor.performingStyle ? [vendor.performingStyle] : (Array.isArray(vendor.performingStyle) ? vendor.performingStyle : []);
              const suitableFor = vendor.specialties || vendor.eventTypes || vendor.suitableFor || [];
              const bandSize    = vendor.bandSize;
              const artForm     = vendor.performerArtForm;

              return (
                <div>
                  <ChipGroup label="Music Genres" items={genres2} />
                  <ChipGroup label="Instruments" items={instr2} />
                  <ChipGroup label="Dance Styles" items={danceStyles} />
                  <ChipGroup label="Art Form" items={artForm ? [artForm] : []} />
                  <ChipGroup label="Performing Style" items={Array.isArray(vendor.performingStyle) ? vendor.performingStyle : (vendor.performingStyle ? [vendor.performingStyle] : [])} />
                  <ChipGroup label="Languages" items={languages} />
                  <ChipGroup label="Suitable For" items={suitableFor} />
                  {bandSize && (
                    <div style={sectionStyle}>
                      <div style={labelStyle}>Band Size</div>
                      <span style={chipStyle}>{bandSize} members</span>
                    </div>
                  )}
                  {requirements.groupSize && (
                    <div style={sectionStyle}>
                      <div style={labelStyle}>Group Size Handled</div>
                      <span style={chipStyle}>{requirements.groupSize}</span>
                    </div>
                  )}
                  {svc === 'Anchor' ? (
                    <ChipGroup label="Hosting Responsibilities & Capabilities" items={[...hostingResponsibilities, ...capabilityBadges]} />
                  ) : (<>
                    <ChipGroup label="Hosting Responsibilities" items={hostingResponsibilities} />
                    <ChipGroup label="Capabilities" items={capabilityBadges} />
                  </>)}
                  <ChipGroup label="Audience Size Experience" items={audienceSizeExperience} />
                  <ChipGroup label="Audience Participation" items={audienceParticipation} />
                  <ChipGroup label="Age Suitability" items={ageSuitability} />
                  <ChipGroup label="Equipment Provided" items={equipmentProvided} />
                  <ChipGroup label="Performance Atmosphere" items={performanceAtmosphere} />
                  {songRequestPolicy.accepted && (
                    <div style={sectionStyle}>
                      <div style={labelStyle}>Song Requests</div>
                      <div style={{ fontSize:"clamp(12.5px,3.6vw,14px)", color:CMUTED, lineHeight:1.6 }}>
                        Accepts song requests
                        {songRequestPolicy.noticeDays ? ` — ${songRequestPolicy.noticeDays} day${Number(songRequestPolicy.noticeDays) > 1 ? 's' : ''} notice` : ''}
                        {songRequestPolicy.extraCharge ? ` (${songRequestPolicy.extraCharge})` : ''}
                      </div>
                    </div>
                  )}
                  {customMaterialPolicy.offered && (
                    <div style={sectionStyle}>
                      <div style={labelStyle}>Custom Material</div>
                      <div style={{ fontSize:"clamp(12.5px,3.6vw,14px)", color:CMUTED, lineHeight:1.6 }}>
                        Offers personalised/custom material
                        {customMaterialPolicy.infoNeeded ? ` — needs: ${customMaterialPolicy.infoNeeded}` : ''}
                        {customMaterialPolicy.prepDays ? ` (${customMaterialPolicy.prepDays} day${Number(customMaterialPolicy.prepDays) > 1 ? 's' : ''} notice)` : ''}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {isDirectLink && (social.showreel || social.instagram || social.youtube) && (
              <div style={{ marginTop:44, display:"flex", gap:28, flexWrap:"wrap" }}>
                {social.showreel && (
                  <a href={social.showreel} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize:13.5, color:GOLD, textDecoration:"none", borderBottom:`1px solid rgba(196,155,48,0.35)`, paddingBottom:2 }}>
                    Watch Showreel →
                  </a>
                )}
                {social.instagram && (
                  <a href={`https://instagram.com/${social.instagram.replace("@","")}`} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize:13.5, color:CDIM, textDecoration:"none" }}>
                    {social.instagram}
                  </a>
                )}
                {social.youtube && (
                  <a href={`https://${social.youtube.replace(/^https?:\/\//,"")}`} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize:13.5, color:CDIM, textDecoration:"none" }}>
                    YouTube
                  </a>
                )}
              </div>
            )}

            {/* Good to Know — desktop shows this in the sticky sidebar, which is
                hidden entirely on mobile, so it never reached phone users on any
                tab. This mobile-only copy lives inside the About tab instead. */}
            {hasRequirements && (
              <div className="gp-goodtoknow-mobile" style={{ marginTop:44 }}>
                {renderGoodToKnow()}
              </div>
            )}
          </div>
        )}

        {/* ── PACKAGES ── */}
        {tab === "Packages" && (
          <div>
            <p style={{ fontSize:"clamp(13.5px,3.8vw,15.5px)", color:CMUTED, lineHeight:1.75, marginBottom:44, fontWeight:400 }}>
              Choose the kind of experience you want for your event.
            </p>
            {pkgs.length === 0 && (
              <div style={{ padding:"60px 0", textAlign:"center" }}>
                <div style={{ fontFamily:serif, fontSize:"1.2rem", fontStyle:"italic", color:CMUTED, marginBottom:10 }}>No packages listed yet</div>
                <p style={{ fontSize:13.5, color:CDIM, lineHeight:1.7 }}>Contact the performer for pricing and availability.</p>
                <button onClick={onBook} style={{ marginTop:24, padding:"12px 28px", borderRadius:100, background:`linear-gradient(135deg,${GOLD},#9A7010)`, color:"#1A1000", border:"none", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:font }}>Request a Quote</button>
              </div>
            )}
            {pkgs.map((pkg, i) => {
              const featured = i === 1 || pkg.badge;
              return (
                <div key={i} style={{
                  marginBottom: 36,
                  padding: featured ? "clamp(22px,6vw,32px) clamp(18px,5vw,28px)" : "28px 0",
                  borderTop: featured ? "none" : `1px solid ${CGOLD_D}`,
                  background: featured ? "rgba(196,155,48,0.07)" : "transparent",
                  borderRadius: featured ? 10 : 0,
                  borderLeft: featured ? `3px solid ${GOLD}` : "none",
                  paddingLeft: featured ? "clamp(18px,5vw,28px)" : 0,
                }}>
                  <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:6, flexWrap:"wrap", gap:8 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                      <div style={{ fontFamily:serif, fontSize:"clamp(1.25rem,6vw,1.65rem)", fontWeight:700, color:CINK }}>{pkg.name}</div>
                      {pkg.configuration && (
                        <span style={{ fontSize:11, color:GOLD, border:`1px solid ${CGOLD_D}`, borderRadius:100, padding:"2px 10px", fontWeight:600 }}>{pkg.configuration}</span>
                      )}
                    </div>
                    {(pkg.badge || featured) && (
                      <span style={{ fontSize:11.5, color:GOLD, fontWeight:600, letterSpacing:"0.08em", paddingTop:8 }}>
                        {pkg.badge || "Recommended"}
                      </span>
                    )}
                  </div>
                  <div style={{ display:"flex", alignItems:"baseline", gap:10, marginBottom:pkg.bestFor ? 8 : 20 }}>
                    <span style={{ fontFamily:serif, fontSize:"clamp(1.6rem,7vw,2.3rem)", fontWeight:800, fontStyle:"italic", color:GOLD }}>{fmt(pkg.price)}</span>
                    {pkg.unit && <span style={{ fontSize:14, color:CDIM }}>{pkg.unit}</span>}
                    {pkg.duration && <span style={{ fontSize:12.5, color:CDIM, border:`1px solid ${CGOLD_D}`, borderRadius:100, padding:"3px 10px" }}>{pkg.duration}</span>}
                  </div>
                  {pkg.bestFor && (
                    <div style={{ fontSize:14, color:CDIM, marginBottom:20, fontStyle:"italic" }}>Ideal for {pkg.bestFor}</div>
                  )}
                  <div style={{ marginBottom:14 }}>
                    {pkg.items.map((item, j) => (
                      <div key={j} style={{ fontSize:"clamp(13.5px,3.8vw,15px)", color:CMUTED, lineHeight:1.7, paddingBlock:4, fontWeight:400 }}>
                        — {item}
                      </div>
                    ))}
                  </div>
                  {(pkg.performerCount || pkg.travelCharge || pkg.overtimeCharge) && (
                    <div style={{ display:"flex", flexWrap:"wrap", gap:16, marginBottom:14, fontSize:13, color:CDIM }}>
                      {pkg.performerCount && <span>👤 {pkg.performerCount} performer{Number(pkg.performerCount) > 1 ? "s" : ""}</span>}
                      {pkg.travelCharge && <span>🚗 {pkg.travelCharge}</span>}
                      {pkg.overtimeCharge && <span>⏱ Overtime: {pkg.overtimeCharge}</span>}
                    </div>
                  )}
                  {pkg.addOns?.length > 0 && (
                    <div style={{ marginBottom:22 }}>
                      <div style={{ fontSize:11.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.06em", color:CDIM, marginBottom:6 }}>Optional Add-ons</div>
                      {pkg.addOns.map((a, j) => (
                        <div key={j} style={{ fontSize:"clamp(12.5px,3.6vw,14px)", color:CMUTED, lineHeight:1.6 }}>+ {a}</div>
                      ))}
                    </div>
                  )}
                  <button onClick={onBook} style={{ padding:"10px 22px", borderRadius:100, background: featured ? `linear-gradient(135deg,${GOLD},#9A7010)` : "transparent", border: featured ? "none" : `1px solid ${CGOLD_D}`, color: featured ? "#1A1000" : CMUTED, fontSize:13, fontWeight:600, cursor:"pointer", fontFamily:font }}>
                    Book Now
                  </button>
                </div>
              );
            })}
            {pkgs.length > 0 && (
              <div style={{ paddingTop:20, borderTop:`1px solid ${CGOLD_D}` }}>
                <div style={{ fontSize:13, color:CDIM }}>
                  Need something different?&nbsp;
                  <button onClick={onChat} style={{ background:"none", border:"none", color:GOLD, fontSize:13, cursor:"pointer", fontFamily:font, textDecoration:"underline", textDecorationColor:"rgba(196,155,48,0.4)", padding:0 }}>
                    Ask about a custom package
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── REVIEWS ── */}
        {tab === "Reviews" && (
          <div>
            {reviews.length === 0 && (
              <div style={{ padding:"60px 0", textAlign:"center" }}>
                <div style={{ fontFamily:serif, fontSize:"1.2rem", fontStyle:"italic", color:CMUTED, marginBottom:10 }}>No reviews yet</div>
                <p style={{ fontSize:13.5, color:CDIM, lineHeight:1.7 }}>Be the first to book and leave a review.</p>
                <button onClick={onBook} style={{ marginTop:24, padding:"12px 28px", borderRadius:100, background:`linear-gradient(135deg,${GOLD},#9A7010)`, color:"#1A1000", border:"none", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:font }}>Book Now</button>
              </div>
            )}
            {rating > 0 && (
              <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:36, paddingBottom:28, borderBottom:`1px solid ${CGOLD_D}` }}>
                <div style={{ fontFamily:serif, fontSize:"clamp(2.2rem,8vw,3rem)", fontWeight:800, fontStyle:"italic", color:CINK, lineHeight:1 }}>{rating.toFixed(1)}</div>
                <div>
                  <Stars r={rating} sz={14}/>
                  <div style={{ fontSize:12.5, color:CDIM, marginTop:5 }}>{reviews.length} {reviews.length===1?"review":"reviews"}</div>
                </div>
              </div>
            )}

            {/* Stacked carousel — inspired by 21st.dev Reviews Carousel */}
            <div style={{ position:"relative", height:260, overflow:"visible" }}>
              {reviews.map((r, i) => {
                const offsetIndex = i - reviewIdx;
                const isBehind = offsetIndex < 0;
                const scale = prefersReducedMotion ? 1 : Math.min(Math.max(1 - offsetIndex * 0.07, 0.08), 2);
                const yVal  = prefersReducedMotion ? 0 : Math.max(offsetIndex * -28, -84);
                const name = r.consumerName || "Client";
                const initials = name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
                const rev = r.averageRating || r.ratings?.overall || 5;
                return (
                  <motion.div
                    key={i}
                    animate={{ y: yVal, scale, opacity: isBehind ? 0 : 1, filter: isBehind ? "blur(3px)" : "blur(0px)" }}
                    transition={{ type:"spring", stiffness:260, damping:22, mass:0.5, duration:0.25 }}
                    initial={false}
                    style={{
                      position:"absolute", top:0, left:0, right:0, boxSizing:"border-box",
                      zIndex: reviews.length - i,
                      pointerEvents: i === reviewIdx ? "auto" : "none",
                      background:"#FFFFFF",
                      borderRadius:18,
                      border:"1.5px solid rgba(196,155,48,0.16)",
                      padding:"20px 22px 18px",
                      boxShadow:"0 4px 24px rgba(28,18,5,0.07)",
                    }}
                  >
                    <div style={{ position:"relative", marginBottom:16 }}>
                      <div style={{ position:"absolute", top:-8, left:-4, fontSize:44, lineHeight:.8, color:"rgba(196,155,48,0.14)", fontFamily:"Georgia", pointerEvents:"none", userSelect:"none" }}>"</div>
                      <p style={{ fontSize:"clamp(13.5px,3.8vw,15px)", color:CMUTED, lineHeight:1.82, margin:0 }}>{r.reviewText}</p>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:12, borderTop:"1px solid rgba(196,155,48,0.12)", paddingTop:14 }}>
                      <div style={{ width:34, height:34, borderRadius:"50%", background:"rgba(196,155,48,0.1)", border:"1px solid rgba(196,155,48,0.28)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:700, color:"rgba(150,100,15,0.85)", flexShrink:0 }}>
                        {initials}
                      </div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:14, fontWeight:700, color:CINK }}>{name}</div>
                        <div style={{ fontSize:12, color:CDIM, marginTop:2 }}>{r.eventType || "Event"}{r.date ? ` · ${r.date}` : ""}</div>
                      </div>
                      <Stars r={rev} sz={13}/>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Navigation */}
            {reviews.length > 1 && (
              <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, marginTop:18 }}>
                <button
                  className="tap-target"
                  onClick={() => setReviewIdx(i => Math.max(0, i - 1))}
                  disabled={reviewIdx === 0}
                  style={{ width:28, height:28, borderRadius:"50%", border:`1px solid ${CGOLD_D}`, background:"rgba(244,239,228,0.8)", display:"flex", alignItems:"center", justifyContent:"center", cursor:reviewIdx===0?"default":"pointer", opacity:reviewIdx===0?.3:1, backdropFilter:"blur(8px)", transition:"opacity .15s", flexShrink:0 }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={CINK} strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                <div style={{ display:"flex", gap:6 }}>
                  {reviews.map((_, i) => (
                    <button key={i} onClick={() => setReviewIdx(i)} style={{ padding:0, border:"none", cursor:"pointer", width: i===reviewIdx ? 22 : 8, height:8, borderRadius:100, background: i===reviewIdx ? GOLD : "rgba(196,155,48,0.3)", transition:"all .2s" }}/>
                  ))}
                </div>
                <button
                  className="tap-target"
                  onClick={() => setReviewIdx(i => Math.min(reviews.length - 1, i + 1))}
                  disabled={reviewIdx === reviews.length - 1}
                  style={{ width:28, height:28, borderRadius:"50%", border:`1px solid ${CGOLD_D}`, background:"rgba(244,239,228,0.8)", display:"flex", alignItems:"center", justifyContent:"center", cursor:reviewIdx===reviews.length-1?"default":"pointer", opacity:reviewIdx===reviews.length-1?.3:1, backdropFilter:"blur(8px)", transition:"opacity .15s", flexShrink:0 }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={CINK} strokeWidth="2.5" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </div>
            )}
          </div>
        )}

        </div>

        {/* SIDEBAR */}
        <aside className="gp-sidebar">
          <div className="gp-sb-card">
            {/* Starting price */}
            {pkgs.length > 0 && (() => {
              const min = Math.min(...pkgs.map(p=>Number(p.price)||0).filter(p=>p>0));
              return min > 0 ? (
                <div style={{ marginBottom:20 }}>
                  <div style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:CMUTED, marginBottom:5 }}>Starting from</div>
                  <div style={{ fontFamily:serif, fontSize:"1.75rem", fontWeight:800, fontStyle:"italic", color:GOLD, lineHeight:1 }}>
                    ₹{min.toLocaleString("en-IN")}
                  </div>
                </div>
              ) : null;
            })()}
            <button className="gp-sb-btn-book" onClick={onChat}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              Chat to Book
            </button>

            <hr className="gp-sb-divider"/>

            {rating > 0 && (
              <div className="gp-sb-row">
                <Stars r={rating} sz={13}/>
                <span style={{ fontWeight:700, color:CINK, marginLeft:2 }}>{rating.toFixed(1)}</span>
                <span style={{ color:CDIM }}>({reviews.length} reviews)</span>
              </div>
            )}
            <div className="gp-sb-row">
              <span className="gp-sb-icon"><div style={{ width:7, height:7, borderRadius:"50%", background: availabilityStatus.available ? "#28A85A" : "#D4A940", boxShadow: availabilityStatus.available ? "0 0 6px rgba(40,168,90,0.5)" : "0 0 6px rgba(212,169,64,0.5)" }}/></span>
              {availabilityStatus.label}
            </div>
            <div className="gp-sb-row">
              <span className="gp-sb-icon"><Clock size={13} color={GOLD} strokeWidth={1.8}/></span>
              Replies in &lt; 2 hrs
            </div>
            {events > 0 && (
              <div className="gp-sb-row">
                <span className="gp-sb-icon"><CalendarCheck size={13} color={GOLD} strokeWidth={1.8}/></span>
                {events}+ events completed
              </div>
            )}
            {city && (
              <div className="gp-sb-row">
                <span className="gp-sb-icon"><MapPin size={12} color={GOLD} strokeWidth={1.8}/></span>
                {city}
              </div>
            )}

            <hr className="gp-sb-divider"/>

            <div style={{ fontSize:11, color:CDIM, textAlign:"center", lineHeight:1.7 }}>
              Secure booking &nbsp;·&nbsp; No hidden fees
              {vendor.profileVerified && (
                <><br/><span style={{ color:GOLD, opacity:0.7 }}>Tendr</span> verified performer</>
              )}
            </div>
          </div>

          {/* What to arrange before booking — compact checklist, not read as an essay */}
          {hasRequirements && renderGoodToKnow()}

          {/* Quick share */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10 }}>
            <button onClick={() => navigator.clipboard?.writeText(window.location.href)} style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 18px", borderRadius:100, background:"transparent", border:`1px solid ${CGOLD_D}`, color:CMUTED, fontSize:12.5, fontWeight:500, cursor:"pointer", fontFamily:font }}>
              <Share2 size={12} strokeWidth={1.8}/>
              Share Profile
            </button>
          </div>
        </aside>

        </div>
        )}

        </motion.div>
        </AnimatePresence>

      </div>
    </div>
  );
}
