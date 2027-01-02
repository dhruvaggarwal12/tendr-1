import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useChatOverlay } from "../../context/ChatContext";
import { usePriceEstimator } from "../../context/PriceEstimatorContext";

const BASE_URL = import.meta.env.VITE_BASE_URL;
import { setMultipleFormData, setBookingType, setSelectedPerformer } from "../../redux/eventPlanningSlice";
import { PERFORMER_TYPES } from "../../components/PerformerSuggestions";
import { getVendors } from "../../apis/vendorApi";
import { getOccasionById } from "../../data/occasions";
import { getEntryExperienceById, entryEmoji } from "../../data/entryExperiences";
import { DECOR_FOCUS_AREAS, DECOR_FOCUS_AREA_IDS } from "../../data/decorFocusAreas";
import { ALL_INDIAN_CITIES, SERVICED_CITIES } from "../../data/indianCities";
import { FUN_ACTIVITIES } from "../../data/funActivitiesData";
import { saveResumeUrl } from "../../utils/planningResume";
import { fetchPriceBenchmark, blendWithBenchmark } from "../../utils/priceEstimator";
import { priceRangeOf, approxCost } from "../../utils/occasionPricingLookup";
import { recommendPackageTier, rankRecommendedCategories, getCategoryDataConfidence, getEvidenceBackedCategories } from "../../utils/occasionRecommendationEngine";
import packageCalibration from "../../data/packageCalibration.json";
import packageContentCalibration from "../../data/packageContentCalibration.json";
import decorFocusAreaCalibration from "../../data/decorFocusAreaCalibration.json";
import activityOccasionCalibration from "../../data/activityOccasionCalibration.json";
import occasionTimelineResearch from "../../data/occasionTimelineResearch.json";
import HamburgerNav from "../../components/HamburgerNav";
import SEO from "../../components/SEO";
import tendrLogoImg from "../../assets/logos/tendr-logo-secondary.png";
import PerformerSuggestions from "../../components/PerformerSuggestions";
import DecorAnalyzer from "../../components/DecorAnalyzer";
import EntryExperiences, { getEntryExperienceSuggestions } from "../../components/EntryExperiences";
import { useRecommendationTracking } from "../../hooks/useRecommendationTracking";
import AuthModal from "../../components/AuthModal.jsx";
import { eventExpiry, SEVEN_DAYS, scheduleSyncToServer } from "../../utils/progressSync";

/* ── tokens ── */
const font  = "'Outfit', sans-serif";
const serif = "'Cormorant Garamond', Georgia, serif";
// Brand defaults — used as-is when planning without a theme. When planning WITH a theme,
// OccasionDetail() shadows these with theme-derived values (see themeColor()) so the whole
// flow from step 3 onward reads as "this event, in this theme" rather than generic brand gold.
const BRAND_GOLD   = "#C47A2E";
const BRAND_GOLD_LT= "#D4A848";
const BRAND_BORDER = "rgba(196,122,46,0.2)";
const bg    = "#FDFAF5";
const ink   = "#1C0900";
const muted = "rgba(28,9,0,0.55)";

const HUB_ROUTES = {
  "birthday-party":"\/birthday-hub","first-birthday":"\/birthday-hub",
  "anniversary":"\/anniversary-hub","baby-shower":"\/baby-shower-hub",
  "office-party":"\/office-party-hub",
  "newborn-welcome":"\/newborn-welcome-hub",
  "housewarming":"\/housewarming-hub","get-together":"\/get-together-hub",
  "naming-ceremony":"\/naming-ceremony-hub",
  "kitty-party":"\/kitty-party-hub","graduation":"\/graduation-hub",
  "wedding":"\/wedding-hub","bachelorette":"\/bachelorette-hub",
  "farewell":"\/farewell-hub","retirement":"\/retirement-hub",
  "diwali-party":"\/diwali-party-hub","holi-party":"\/holi-party-hub",
  "navratri-garba":"\/navratri-garba-hub",
};

const OCC_ACCENT = {
  "birthday-party":"#E86060","first-birthday":"#F0A050","baby-shower":"#D4856E",
  "anniversary":"#C47A2E","housewarming":"#E0A030","get-together":"#5080D0",
  "office-party":"#5878C0","farewell":"#9070D0","retirement":"#C06030",
  "graduation":"#4878B8","navratri-garba":"#F0A020","diwali":"#E8900A",
  "holi":"#D040A0","bachelorette":"#E878B8","wedding":"#C05080",
  "naming-ceremony":"#D08040","newborn-welcome":"#60A090",
  "house-party":"#E87840","dussehra":"#D04040",
};

/* ── lookup tables ── */
const AGE_GROUPS = [
  { id:"Toddlers", label:"Toddlers", sub:"0–5 yrs", icon:"👶" },
  { id:"Kids",     label:"Kids",     sub:"6–12 yrs", icon:"🧒" },
  { id:"Teens",    label:"Teens",    sub:"13–19 yrs", icon:"🧑" },
  { id:"Adults",   label:"Adults",   sub:"20–60 yrs", icon:"👨" },
  { id:"Seniors",  label:"Seniors",  sub:"60+ yrs",   icon:"👴" },
];

const VENUE_TYPES = [
  { id:"Home / Apartment",  icon:"🏠" },
  { id:"Garden / Lawn",     icon:"🌿" },
  { id:"Restaurant",        icon:"🍽️" },
  { id:"Rooftop / Terrace", icon:"🌆" },
  { id:"Community Centre",  icon:"🏢" },
  { id:"Outdoor / Open Air",icon:"☀️" },
];

// Canonical venue classification used by the recommendation logic below (the
// generic Lighting/Sound boost, venueBucketOf, and the conditional-exclusion
// rules) -- exact matches against VENUE_TYPES' real ids, not substring
// guessing. venueType can only ever be one of these 6 ids or "" (set from the
// venue picker buttons / restored from a saved snapshot of one), so a venue
// never matches more than one bucket here, unlike the old substring checks
// which also listed "farmhouse"/"banquet"/"hall" -- words that don't appear
// in any of the 6 real options and so could never actually match anything.
const OUTDOOR_VENUE_TYPES = new Set(["Garden / Lawn", "Outdoor / Open Air", "Rooftop / Terrace"]);
const HALL_VENUE_TYPES = new Set(["Community Centre"]);

const ALL_VENDORS = [
  "Decorator","Caterer","DJ","Photographer","Videographer",
  "Florist","Entertainer","Photo Booth","Live Band","Emcee / Host",
  "Lighting Setup","Sound System","Balloon Artist","Cake Artist",
];

// Pre-written quick-pick options shown in the notes prompt before either planning
// flow starts — tapping one appends its text to the free-text box rather than
// replacing it, so a customer can combine several plus their own typed detail.
const NOTES_CHIPS = [
  "It's a surprise party",
  "Guests are mostly family",
  "Vegetarian food only",
  "Kid-friendly setup",
  "Keep it budget-friendly",
  "Outdoor / open-air venue",
  "Minimal noise after 10pm",
  "Wheelchair-accessible venue",
];

// A few ALL_VENDORS display labels don't match the backend's SERVICE_TYPES enum exactly
// (the backend already has an equivalent under a different string). Translate only at
// the POST/PATCH boundary — never rename ALL_VENDORS itself, since these exact strings
// are used as lookup keys in ~30 places across this file (getVendorTips, getVendorPackages,
// getRecommended, buildItinerary, notesKeywords, etc.).
const SERVICE_TYPE_BACKEND_MAP = { "Live Band":"Band", "Emcee / Host":"Emcee/Host", "Cake Artist":"Cake", "DJ":"DJ Setup" };
const toBackendServiceType = v => SERVICE_TYPE_BACKEND_MAP[v] || v;

// Live overlay for calibratedPrice() below — ALL_VENDORS display type -> real,
// live category pricing ({avgPrice, sampleSize} from GET /event-plans/category-pricing,
// the same pool the vendor dashboard's "Market Pricing" insight and the standalone
// Price Estimator already read from), or undefined until fetched / no real data yet.
// Lives at module scope (like the static packageCalibration import it overlays)
// since this is global reference data, not specific to any one customer's plan —
// read directly by calibratedPrice() instead of threaded through the many nested
// pure functions (buildPlanText, buildEventSummary, computeSelectedVendorsBudget,
// etc.) that eventually call it. Populated by an effect further down this file.
const realCategoryPricingCache = {};

// Presentational copy + images for the Services step's card picker (spec section 4).
// Purely cosmetic — keyed by the exact ALL_VENDORS strings, never renamed/translated.
const SERVICE_CARD_INFO = {
  "Decorator":      { emoji:"🎊", props:["🎈","✨","🌸"], description:"Backdrops, balloons, florals and lighting that set the scene." },
  "Caterer":        { emoji:"🍽️", props:["🍲","🥂","🍰"], description:"Buffets, live counters and multi-cuisine menus for your guest count." },
  "DJ":             { emoji:"🎧", props:["🎵","💿","🔊"], description:"Music, mixing and dance-floor energy for the whole event." },
  "Photographer":   { emoji:"📷", props:["📸","✨","🖼️"], description:"Candid and traditional coverage to capture every moment." },
  "Videographer":   { emoji:"🎥", props:["🎬","📽️","✨"], description:"Cinematic highlight reels and full-event video coverage." },
  "Florist":        { emoji:"💐", props:["🌸","🌷","🍃"], description:"Fresh floral arrangements for stages, tables and entryways." },
  "Entertainer":    { emoji:"🎭", props:["🎪","🎶","✨"], description:"Dancers, performers and acts that keep guests engaged." },
  "Photo Booth":    { emoji:"📸", props:["🎉","🕶️","🖼️"], description:"Props, backdrops and instant prints guests love." },
  "Live Band":      { emoji:"🎸", props:["🎷","🥁","🎶"], description:"Live musicians for a warmer, more personal soundtrack." },
  "Emcee / Host":   { emoji:"🎤", props:["🎙️","✨","🗣️"], description:"A confident host to keep the event flowing smoothly." },
  "Lighting Setup": { emoji:"💡", props:["✨","🕯️","🌟"], description:"Ambient and stage lighting that transforms any venue." },
  "Sound System":   { emoji:"🔊", props:["🎚️","🎵","📢"], description:"Clear, powerful audio for speeches, music and announcements." },
  "Balloon Artist": { emoji:"🎈", props:["🎊","🎀","✨"], description:"Balloon decor, arches and sculptures for a festive look." },
  "Cake Artist":    { emoji:"🎂", props:["🍰","🍫","✨"], description:"Custom cakes and desserts designed around your theme." },
};

/* catering service styles — shown inside the Caterer tip card */
const CATERING_STYLES = [
  "Buffet — self serve",
  "Buffet + waiter service",
  "Plated meal",
  "Live counters",
  "Finger foods / cocktail",
  "High tea",
  "Dessert station only",
  "Custom — I'll discuss",
];

const CAKE_OPTS = ["Single Tier","Multi-Tier","Cupcake Tower","Jar Cakes","Themed Cake","No Cake","Custom"];

/* ── cuisine / menu builder data ── */
const CUISINES = [
  { id:"north-indian",  label:"North Indian",   icon:"🍛" },
  { id:"south-indian",  label:"South Indian",   icon:"🍚" },
  { id:"chinese",       label:"Chinese",        icon:"🥢" },
  { id:"continental",   label:"Continental",    icon:"🥗" },
  { id:"mughlai",       label:"Mughlai",        icon:"🍖" },
  { id:"street-food",   label:"Street Food",    icon:"🌮" },
  { id:"mixed",         label:"Mix of Everything", icon:"🎉" },
  { id:"desserts-only", label:"Desserts Only",  icon:"🍰" },
];

const MENU_ITEMS = {
  "north-indian":  { Starters:["Paneer Tikka","Hara Bhara Kabab","Aloo Tikki","Dahi Puri","Samosa","Chicken Tikka","Seekh Kabab","Veg Spring Rolls"], Mains:["Dal Makhani","Paneer Butter Masala","Chole","Rajma","Aloo Gobi","Butter Chicken","Mutton Curry","Fish Curry","Mix Veg"], Breads:["Tandoori Roti","Butter Naan","Garlic Naan","Paratha","Kulcha","Puri"], Rice:["Steamed Rice","Jeera Rice","Veg Biryani","Chicken Biryani","Mutton Biryani","Pulao"], Desserts:["Gulab Jamun","Kheer","Gajar Ka Halwa","Ras Malai","Kulfi","Ice Cream","Jalebi","Ladoo"], Beverages:["Lassi (sweet)","Lassi (salted)","Chaas","Nimbu Pani","Rose Sharbat","Mango Panna"] },
  "south-indian":  { Starters:["Masala Dosa","Vada","Idli","Uttapam","Mysore Bonda","Medu Vada"], Mains:["Sambar","Rasam","Avial","Kootu","Chettinad Chicken","Fish Curry (Malabar)","Egg Curry"], Breads:["Appam","Idiappam","Poori","Parotta"], Rice:["Plain Rice","Lemon Rice","Tamarind Rice","Coconut Rice","Curd Rice","Biryani (Hyderabadi)"], Desserts:["Payasam","Mysore Pak","Sweet Pongal","Banana Halwa","Paal Paniyaram"], Beverages:["Filter Coffee","Tender Coconut","Buttermilk","Panakam"] },
  "chinese":       { Starters:["Veg Manchurian","Chicken Manchurian","Chilli Paneer","Chilli Chicken","Crispy Corn","Spring Rolls","Veg Momos","Chicken Momos"], Mains:["Veg Hakka Noodles","Chicken Hakka Noodles","Schezwan Noodles","Kung Pao Chicken","Sweet & Sour Veg","Fried Rice"], Breads:["Garlic Bread","Steamed Buns"], Rice:["Veg Fried Rice","Egg Fried Rice","Chicken Fried Rice","Schezwan Fried Rice"], Desserts:["Banana Fritters","Honey Noodles","Date Pancake","Ice Cream"], Beverages:["Lychee Mocktail","Green Tea","Lemonade","Virgin Mojito"] },
  "continental":   { Starters:["Bruschetta","Cream of Mushroom Soup","Garden Salad","Caesar Salad","Stuffed Mushrooms","Garlic Bread"], Mains:["Pasta Arrabiata","Pasta Alfredo","Grilled Chicken","Grilled Fish","Pizza (assorted)","Baked Vegetables"], Breads:["Dinner Rolls","Garlic Bread","Focaccia","Ciabatta"], Rice:["Herb Rice","Spanish Rice","Risotto"], Desserts:["Chocolate Mousse","Tiramisu","Cheesecake","Panna Cotta","Brownie with Ice Cream"], Beverages:["Lemonade","Iced Tea","Virgin Sangria","Mocktail of the Day"] },
  "mughlai":       { Starters:["Galouti Kabab","Kakori Kabab","Chicken Seekh","Boti Kabab","Shami Kabab","Malai Tikka"], Mains:["Mutton Rogan Josh","Chicken Korma","Nihari","Keema Matar","Paneer Shahi Kofta","Dal Bukhara"], Breads:["Sheermal","Warqi Paratha","Rumali Roti","Naan","Tandoori Roti"], Rice:["Mutton Biryani","Chicken Biryani","Zafrani Pulao","Yakhni Pulao"], Desserts:["Shahi Tukda","Phirni","Sewai Kheer","Halwa"], Beverages:["Rose Sharbat","Thandai","Kesar Milk","Kala Khatta"] },
  "street-food":   { Starters:["Pani Puri","Dahi Puri","Bhel Puri","Sev Puri","Aloo Tikki Chaat","Raj Kachori"], Mains:["Pav Bhaji","Chole Bhature","Frankie / Kathi Roll","Vada Pav","Corn Chaat","Dahi Vada"], Breads:["Pav","Kulcha","Rumali Roti"], Rice:["Masala Khichdi","Veg Pulao"], Desserts:["Kulfi on Stick","Jalebi","Rabri","Malpua","Meetha Pani with Gol Gappe"], Beverages:["Aam Panna","Jaljeera","Sugarcane Juice","Nimbu Soda","Lassi"] },
  "mixed":         { Starters:["Paneer Tikka","Chicken Tikka","Spring Rolls","Bruschetta","Dahi Puri","Momos"], Mains:["Dal Makhani","Butter Chicken","Pasta","Stir Fry Veg","Chole","Fish Curry"], Breads:["Naan","Garlic Bread","Roti","Paratha"], Rice:["Jeera Rice","Veg Biryani","Chicken Biryani","Fried Rice"], Desserts:["Gulab Jamun","Ice Cream","Brownie","Kheer","Cake Slices"], Beverages:["Lemonade","Lassi","Iced Tea","Nimbu Pani"] },
  "desserts-only": { Starters:[], Mains:[], Breads:[], Rice:[], Desserts:["Gulab Jamun","Jalebi","Kheer","Ras Malai","Gajar Ka Halwa","Brownie","Tiramisu","Cheesecake","Kulfi","Ice Cream (3 flavours)","Malpua","Rabri","Chocolate Fondue","Cake Pops","Mini Cupcakes"], Beverages:["Hot Chocolate","Milkshakes (3 flavours)","Rose Milk","Cold Coffee"] },
};
const MENU_CATEGORIES = ["Starters","Mains","Breads","Rice","Desserts","Beverages"];

// Real, bookable fun-activity catalog (src/data/funActivitiesData.js) reformatted
// to this picker's item shape — same products shown on the standalone Fun
// Activities page, so selecting one here adds it to the real funActivitiesCart
// (see toggleActivity below), not just a cosmetic plan-text line.
function formatActivityPrice(a){
  if(a.price===0) return "Free";
  return `₹${a.price.toLocaleString("en-IN")}${a.perUnit?` ${a.unitLabel||"per unit"}`:""}`;
}

/* ── bookable entertainment master list ──
   The "shows" category (Laser/Drone/Fireworks/Projection Mapping/Pro Photo Booth/Magic
   Show) was removed entirely — it only ever had Tendr's own placeholder pricing with no
   real sourced data behind it, and no research pass is planned to fix that. Only the
   real, catalog-backed Fun Activities list remains. */
/* Maps each Fun Activity's own real `perfectFor` labels (funActivitiesData.js) to this
   app's actual occasion ids, so the catalog can be curated per occasion instead of
   showing all 8 activities everywhere. Occasion types with no equivalent in this app's
   occasion list (e.g. "Weddings", "Sangeet", "Mehendi functions", "College fests" — see
   src/data/occasions.js) are left out rather than force-mapped to an unrelated occasion. */
const ACTIVITY_OCCASION_MAP_BASE = {
  "game-coordinator": ["birthday-party","first-birthday","office-party","get-together"],
  "magic-show":       ["birthday-party","first-birthday","office-party","anniversary"],
  "live-teddy":       ["birthday-party","first-birthday","baby-shower","get-together"],
  "name-plate-making":["birthday-party","office-party","anniversary"],
  "stone-art":        ["birthday-party","baby-shower","diwali-party","holi-party","navratri-garba"],
  "dhol":             ["diwali-party","holi-party","navratri-garba","get-together"],
  "bouncy-castle":    ["birthday-party","first-birthday","get-together"],
  "tattoo-artist":    ["birthday-party","office-party","diwali-party","holi-party"],
};
// Real Delhi NCR vendor/event evidence (Tendr_Fun_Activities_Occasion_Fit_Delhi_NCR.pdf,
// merged 2026-12-18) — additive on top of the hand-picked map above, never a replacement,
// same pattern as decorFocusAreaCalibration/packageContentCalibration: an occasion already
// hand-picked for an activity stays even if this research pass didn't re-confirm it, and
// every High/Medium-confirmed pair not already hand-picked gets added, with zero code
// changes needed when a future research pass extends activityOccasionCalibration.json.
const ACTIVITY_OCCASION_MAP = Object.fromEntries(
  Object.entries(ACTIVITY_OCCASION_MAP_BASE).map(([activityId, base]) => {
    const researched = Object.keys(activityOccasionCalibration[activityId] || {});
    return [activityId, [...new Set([...base, ...researched])]];
  })
);

const ALL_ACTIVITIES = {
  games: FUN_ACTIVITIES.map(a=>({
    id:a.id, name:a.name, icon:a.emoji, desc:a.desc,
    price:formatActivityPrice(a), priceValue:a.price, perUnit:!!a.perUnit, unitLabel:a.unitLabel||"",
    tags:a.tags||[], occasions:ACTIVITY_OCCASION_MAP[a.id]||[],
  })),
};

const ACTIVITY_TYPES = [
  { key:"games",      label:"Fun Activities", icon:"🎉",  singular:"Activity" },
];

const ALL_ACTIVITY_ITEMS = Object.values(ALL_ACTIVITIES).flat();

/* ── score + filter activities for this occasion ── */
function getActivitySuggestions(occasion, {ageGroups=[], theme=null}) {
  const id  = occasion?.id||"";
  const hasKids   = (ageGroups||[]).includes("Kids")||(ageGroups||[]).includes("Toddlers");
  const hasSeniors= (ageGroups||[]).includes("Seniors");
  const mixedAge  = hasKids && hasSeniors;
  const tags = (theme?.tags||[]).join(" ").toLowerCase();
  const result = {};
  for(const {key} of ACTIVITY_TYPES) {
    const scored = (ALL_ACTIVITIES[key]||[]).map(a => {
      let score = 0;
      // Items with no curated occasions list always clear the filter below —
      // occasions is now populated for all 8 real Fun Activities (ACTIVITY_OCCASION_MAP),
      // so this branch only matters if a future catalog addition skips curation.
      if(a.occasions.length ? a.occasions.includes(id) : true) score += 4;
      if(hasKids && a.tags.includes("kids")) score += 2;
      if(!hasKids && a.tags.includes("kids") && !a.tags.some(t=>["all","food","adult","craft"].includes(t))) score -= 2;
      if(hasSeniors && a.tags.includes("adult")) score += 1;
      // Mixed age conflict: penalise the loud act, boost quiet/visual ones.
      // DJ/Live Band/Emcee are vendor categories booked separately (not Fun Activities),
      // so the only genuinely "loud" item left in this 8-item catalog is the dhol player.
      if(mixedAge && a.id==="dhol") score -= 3;
      if(mixedAge && ["stone-art","tattoo-artist","name-plate-making","live-teddy"].includes(a.id)) score += 2;
      if(tags.includes("bollywood") && a.id==="dhol") score += 2;
      if(id==="office-party" && a.id==="game-coordinator") score += 3;
      if((id==="baby-shower"||id==="first-birthday") && a.id==="live-teddy") score += 3;
      return {...a, score};
    }).filter(a=>a.score>0).sort((a,b)=>b.score-a.score);
    // "games" is the only category now — the real, fixed Fun Activities catalog —
    // so show all of it rather than truncating.
    result[key] = scored;
  }
  return result;
}

/* ── event itinerary builder ── */
// "6:30 PM" -> minutes since midnight, for shifting the itinerary below.
function parseClockTime(str) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((str||"").trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (/pm/i.test(m[3])) h += 12;
  return h*60 + Number(m[2]);
}
function formatClockTime(mins) {
  const norm = ((mins % 1440) + 1440) % 1440;
  let h = Math.floor(norm/60), mm = norm%60;
  const ampm = h>=12 ? "PM" : "AM";
  h = h % 12; if (h===0) h = 12;
  return `${h}:${String(mm).padStart(2,"0")} ${ampm}`;
}
// Half-hour presets from 7 AM to 11:30 PM — a dropdown of real values instead of a free-text
// time, since all that's needed is an approximate start, not a minute-exact one.
const EVENT_START_TIME_OPTIONS = Array.from({length:34},(_,i)=>formatClockTime(7*60+i*30));

// Anniversary Celebration's only real, paired guest-count-linked timing evidence
// (occasionTimelineResearch.json's guestCountEvidence: 50 guests = 180 total min,
// 100 guests = 210 total min, concentrated mostly in dinner). Each entry's minutes are
// added to every slot AFTER the named slot's title, once that title has been passed —
// the named slot itself keeps its usual time; everything downstream of it drifts later.
const ANNIVERSARY_GUEST_COUNT_DELTAS = [
  { afterTitle: "Guests Arrive", minutes: 5 },
  { afterTitle: "Dinner / Starters Served", minutes: 20 },
  { afterTitle: "Speeches & Memory Sharing", minutes: 5 },
  { afterTitle: "Couple Games", minutes: 5 },
  { afterTitle: "Live Music Set", minutes: 5 },
];

// Scales linearly from 0 at the sourced low-guest data point to the full observed
// delta at the sourced high-guest point (and beyond), rather than inventing a data
// point past what Tendr_Event_Day_Timeline_Research.pdf actually measured. No other
// occasion gets a guest-count time adjustment — the same research found guest count
// alone is not a reliable duration predictor everywhere else.
// Real event-day duration research (occasionTimelineResearch.json, 3 commissioned
// passes — see the file's own _meta note) gives a researched min–max total length
// per occasion. The hand-written slot templates above were each timed independently
// and can run noticeably longer or shorter than real events of that kind actually
// do — this nudges the gaps between slots (anchored on the first slot, which is
// already aligned to the customer's real start time) just enough to bring the whole
// evening's total length back inside that real range, without touching which moments
// happen, their order, or their wording. Deliberately a RANGE check, not a single
// target: a template already inside the researched min–max is left exactly as
// written, since the research itself says that length is normal. Skipped entirely
// for an occasion with no researched range yet (e.g. Graduation Celebration).
function applyResearchedDuration(slotsIn, occasionName) {
  if (!slotsIn.length) return slotsIn;
  const research = occasionTimelineResearch[occasionName];
  const min = research?.minDurationMinutes, max = research?.maxDurationMinutes;
  if (min == null || max == null) return slotsIn;
  const firstMin = parseClockTime(slotsIn[0].time);
  const lastMin = parseClockTime(slotsIn[slotsIn.length - 1].time);
  if (firstMin == null || lastMin == null || lastMin <= firstMin) return slotsIn;
  const templateSpan = lastMin - firstMin;
  const target = templateSpan < min ? min : templateSpan > max ? max : null;
  if (target == null) return slotsIn;
  const scale = target / templateSpan;
  return slotsIn.map((s, i) => i === 0 ? s : { ...s, time: formatClockTime(firstMin + Math.round((parseClockTime(s.time) - firstMin) * scale)) });
}

function applyAnniversaryGuestCountDeltas(slotsIn, occasionName, guests) {
  if (occasionName !== "Anniversary Celebration" || !slotsIn.length) return slotsIn;
  const bands = occasionTimelineResearch["Anniversary Celebration"]?.guestCountEvidence?.guestBands;
  const lowGuests = bands?.[0]?.guests ?? 50;
  const highGuests = bands?.[1]?.guests ?? 100;
  const scale = guests<=lowGuests ? 0 : guests>=highGuests ? 1 : (guests-lowGuests)/(highGuests-lowGuests);
  if (scale<=0) return slotsIn;
  let cumulative = 0;
  return slotsIn.map(s => {
    const out = cumulative ? {...s, time: formatClockTime(parseClockTime(s.time)+cumulative)} : s;
    const bump = ANNIVERSARY_GUEST_COUNT_DELTAS.find(d=>d.afterTitle===s.title);
    if (bump) cumulative += Math.round(bump.minutes*scale);
    return out;
  });
}

function buildItinerary(occasion, {guests=20, vendors=[], selectedActivities=[], venueType="", ageGroups=[], startTime=""}) {
  const id        = occasion?.id||"";
  const hasKids   = (ageGroups||[]).includes("Kids")||(ageGroups||[]).includes("Toddlers");
  const hasCaterer= vendors.includes("Caterer");
  const hasDJ     = vendors.includes("DJ");
  const hasBand   = vendors.includes("Live Band");
  const hasPhotog = vendors.includes("Photographer")||vendors.includes("Videographer");
  const hasDecor  = vendors.includes("Decorator");
  const hasAnchor = vendors.includes("Emcee / Host");
  const hasEntertainment = selectedActivities.length>0;

  const slots = [];
  const add = (time, title, desc, type="normal") => slots.push({time, title, desc, type});

  const isOffice  = id==="office-party";
  const isAnniv   = id==="anniversary";
  const isHouse   = id==="housewarming";
  const isBirthday= id==="birthday-party"||id==="first-birthday";
  const isBabyEvt = ["baby-shower","newborn-welcome","naming-ceremony"].includes(id);

  if(isOffice) {
    add("6:30 PM","Venue Setup & Sound Check","Decorator, AV team and caterer finalize setup — 1 hr before guests","setup");
    add("7:00 PM","Doors Open — Team Arrives","Welcome desk with name badges, background music, welcome mocktail served");
    add("7:15 PM","Networking & Mingling","Starters served, team members mingle freely — no formal agenda yet");
    if(hasAnchor) add("7:45 PM","Opening Address & Welcome","Anchor introduces the evening — MD/Director gives year-in-review address","highlight");
    else add("7:45 PM","Welcome by Leadership","Opening speech by management, team acknowledgements");
    if(hasCaterer) add("8:15 PM","Dinner Buffet Opens","Full buffet service begins — team seated or mingling");
    if(selectedActivities.includes("game-coordinator")) add("8:30 PM","Team Game / Activity Round",hasAnchor?"Anchor leads the team activity — games led by a dedicated game coordinator":"Team activity begins — games led by a dedicated game coordinator","fun");
    if(selectedActivities.includes("magic-show")) add("9:00 PM","Live Entertainment Set","Performer takes the stage — magic show","fun");
    add("9:30 PM","🏆 Awards & Recognition Ceremony","Category winners announced, trophies / mementos presented on stage","highlight");
    if(hasDJ||hasBand) add("10:15 PM","Dance Floor Opens","DJ / Band kicks in — high energy floor, everyone joins");
    add("11:00 PM","Desserts & Group Photo","Dessert station opens, all-team group photo, event wraps up");
    add("11:30 PM","Farewell","Event concludes — team disperses");
  } else if(isAnniv) {
    add("6:30 PM","Venue Setup Finalized","Decorator ensures candles lit, flowers fresh, music cued","setup");
    add("7:00 PM","Guests Arrive","Welcome drinks served — soft background music playing");
    if(hasPhotog) add("7:15 PM","Candid Arrival Shots","Photographer captures guests arriving and mingling");
    add("7:30 PM","💍 Couple's Grand Entry","Couple enters to their chosen song — first golden moment of the evening","highlight");
    if(hasCaterer) add("7:45 PM","Dinner / Starters Served","Starters served at tables or buffet opens");
    if(hasAnchor) add("8:00 PM","Anchor Sets the Tone","Anchor welcomes everyone and guides the evening flow");
    add("8:15 PM","Speeches & Memory Sharing","Family and friends share favourite memories — toasts raised","highlight");
    if(selectedActivities.includes("game-coordinator")) add("8:30 PM","Couple Games","Shoe game, predictions, audience participation — hilarious & heartwarming","fun");
    if(hasBand) add("8:30 PM","Live Music Set","Band plays romantic hits — background music during dinner","fun");
    add("9:00 PM","🎂 Anniversary Cake Cutting","Cake cutting with family gathered — beautiful captured moment","highlight");
    if(hasDJ||hasBand) add("9:30 PM","Dance Floor Opens","Couple's first dance, then open floor for all guests","fun");
    add("10:30 PM","Desserts & Group Photos","Dessert table opens, family group photo, guests depart");
  } else if(isBabyEvt&&id==="baby-shower") {
    add("11:00 AM","Venue Setup","Decorator finalizes pastel setup, caterer prepares high tea","setup");
    add("11:30 AM","Guests Arrive","Welcome tea, snacks served — guests settle and mingle");
    add("12:00 PM","Baby Shower Games Begin","Host leads the group — bingo, prediction cards, price guessing","fun");
    if(selectedActivities.includes("stone-art")) add("12:30 PM","Stone Art Station","Guests paint keepsake stone art as a craft activity for the baby","fun");
    if(hasCaterer) add("1:00 PM","Lunch / High Tea Served","Full food service — guests eat and chat");
    add("1:45 PM","Gift Opening Ceremony","Mom-to-be opens all gifts, guests cheer and react — lots of photos","highlight");
    add("2:15 PM","🎂 Cake Cutting","Baby shower cake cut — theme moment","highlight");
    if(hasPhotog) add("2:30 PM","Group Photo Session","Full group with mom-to-be, individual portraits");
    add("3:00 PM","Return Gifts & Farewell","Guests receive return gifts and the event wraps up warmly");
  } else if(id==="first-birthday") {
    add("10:30 AM","Setup","Decorator and caterer finalize — balloon arch, kids setup all ready","setup");
    add("11:00 AM","Guests Arrive","Welcome drinks for adults, juice for kids — little ones start playing");
    if(hasPhotog) add("11:15 AM","Candid Play Shots","Photographer captures the birthday baby and guests arriving");
    if(selectedActivities.some(a=>["magic-show","live-teddy"].includes(a))) add("11:30 AM","Kids Entertainment Show","Magic show / mascot visit — little guests completely hooked","fun");
    if(hasCaterer) add("12:00 PM","Lunch / Kids Menu Opens","Kids meal + adult buffet begins");
    add("12:45 PM","🎂 Smash Cake Moment","Birthday baby gets their own smash cake — this is THE photo moment","highlight");
    add("1:00 PM","Main Cake Cutting","Everyone gathers, Happy Birthday sung, family cake cut together","highlight");
    if(hasPhotog) add("1:15 PM","Group & Portrait Photos","Family portraits, full group shot, baby solo shots");
    add("2:00 PM","Return Gifts & Farewell","Kids receive return gifts, parents collect belongings, event ends");
  } else if(isHouse) {
    add("9:30 AM","Puja Setup","Priest sets up, flowers and diyas arranged, family prepares","setup");
    add("10:00 AM","Griha Pravesh Puja","Priest conducts housewarming ceremony — family blessings, sacred rituals","highlight");
    add("11:00 AM","First Entry — Grihapravesh","Family / couple enters the new home with aarti and milk boil","highlight");
    add("11:30 AM","House Tour & Blessings Round","Guests tour the home, elders bless each room");
    if(hasCaterer) add("12:30 PM","Lunch Served","Traditional housewarming meal — guests seated");
    add("1:30 PM","Gifts & Community Blessings","Gifts placed in the home, informal gifting and blessings");
    if(selectedActivities.includes("game-coordinator")) add("2:30 PM","Post-lunch Fun","Group games — keeping the celebration alive after lunch","fun");
    add("4:00 PM","Evening Chai & Mithai","Tea, sweets served, guests enjoy the new home space");
    add("5:30 PM","Farewell","Event wraps up — guests depart with blessings");
  } else {
    // Default: birthday-party, get-together
    add("5:30 PM","Venue & Setup Complete","All décor, stalls and setup ready before guests arrive","setup");
    add("6:00 PM","Doors Open — Guests Arrive",hasPhotog?"Photographer captures arrivals — candid entry shots":"Welcome drinks served, guests arrive and settle in");
    if(selectedActivities.some(a=>["tattoo-artist","stone-art"].includes(a))) add("6:30 PM","Activity Stalls Running","Tattoo art / stone art station running — queues forming","fun");
    if(hasCaterer) add("7:00 PM","Starters Served","Starter round begins — waiters serve / live counter opens");
    if(hasAnchor) add("7:30 PM","Anchor Kicks Off","Anchor welcomes guests, sets the mood, introductions made");
    if(selectedActivities.includes("game-coordinator")) add("7:45 PM","Games & Group Activity","Main activity session — high energy, everyone participates","fun");
    if(selectedActivities.includes("magic-show")) add("8:00 PM","Live Performance / Show","Magic show takes centre stage — the wow moment of the evening","highlight");
    if(hasCaterer) add("8:30 PM","Main Course Opens","Dinner buffet begins — full service");
    add("9:00 PM","🎂 Cake Cutting","Everyone gathers for the birthday moment — candles lit, song sung","highlight");
    if(hasDJ||hasBand) add("9:30 PM","Dance Floor Opens / Live Music","DJ set / band takes the stage — everyone on the floor","fun");
    add("10:45 PM","Desserts & Group Photo","Dessert station opens, big group photo, event begins to wind down");
    add("11:00 PM","Farewell","Guests receive return gifts and head home — event concludes");
  }

  const visible = slots.filter(s=>s.type!=="setup");

  // Shift every slot by the gap between the customer's real approx. start time and the
  // template's assumed one, so "Guests Arrive" lands on the time they actually gave us
  // (collected as a required field in step 1) instead of a generic placeholder hour.
  const wantedStart = parseClockTime(startTime);
  const templateStart = visible.length ? parseClockTime(visible[0].time) : null;
  const shifted = (wantedStart!=null && templateStart!=null && wantedStart!==templateStart)
    ? visible.map(s=>({...s, time: formatClockTime(parseClockTime(s.time)+(wantedStart-templateStart))}))
    : visible;

  // Real event-day timeline research (Tendr_Event_Day_Timeline_Research.pdf, 13 Dec
  // 2026) found that guest count alone is NOT a reliable duration predictor — venue
  // slots commonly stay fixed even when attendance doubles (e.g. a kids'-party venue
  // selling the same 3-hour slot for both 20-50 and 50-120 guests). A previous version
  // of this function stretched every occasion's slots by guest count uniformly; that
  // guess is now unsupported and has been removed. The one occasion with real, paired
  // guest-count-linked evidence is Anniversary Celebration (see
  // occasionTimelineResearch.json's guestCountEvidence) — only that occasion gets a
  // guest-count time adjustment, scaled from the real 50-vs-100-guest data points and
  // weighted toward dinner, where almost all of the real extra time was observed.
  // Bring the whole template's total length back inside the real researched range
  // first (applyResearchedDuration), THEN layer Anniversary's own more precise
  // guest-count evidence on top of that corrected baseline — so the two never
  // fight each other, and Anniversary still gets its sharper adjustment last.
  const lengthCorrected = applyResearchedDuration(shifted, occasion?.name);
  const g = Number(guests) || 0;
  const paced = applyAnniversaryGuestCountDeltas(lengthCorrected, occasion?.name, g);

  // Outdoor venues lose natural light at dusk, so it's worth flagging on the very
  // first moment guests see the space — same OUTDOOR_VENUE_TYPES set the
  // recommendation/venue-boost logic above uses.
  if (OUTDOOR_VENUE_TYPES.has(venueType) && paced.length) {
    paced[0] = {...paced[0], desc: `${paced[0].desc} (outdoor venue — have lighting ready before dusk)`};
  }

  return paced;
}

// True when any slot falls between midnight and 5 AM — not a bug (a late
// chosen start time correctly shifts the whole evening forward), but worth
// a gentle heads-up since it's easy to pick a late start time in step 1
// without realising how far it pushes the farewell.
function itineraryRunsLate(slots) {
  return (slots||[]).some(s=>{
    const mins=parseClockTime(s.time);
    return mins!=null && mins<300; // before 5:00 AM
  });
}

// Old DECOR_CATEGORIES names → closest new focus-area id, so an in-progress
// localStorage draft saved before this redesign doesn't lose its decor picks.
const LEGACY_DECOR_CATEGORY_MAP = {
  "Backdrop & Wall":"stage-backdrop", "Balloons":"hall-space", "Flowers":"table-seating",
  "Lighting":"lighting", "Table & Seating":"table-seating", "Entry & Walkway":"entrance",
  "Photo Corner":"photo-booth", "Theme Items":"personalised",
};
function migrateDecorAreaKeys(customDecorObj){
  if(!customDecorObj) return customDecorObj;
  const out={};
  Object.entries(customDecorObj).forEach(([key,items])=>{
    const newKey = DECOR_FOCUS_AREAS[key] ? key : (LEGACY_DECOR_CATEGORY_MAP[key]||key);
    out[newKey]=[...new Set([...(out[newKey]||[]),...items])];
  });
  return out;
}

/* Venue type → decor focus areas that don't realistically fit there, trimmed from
   auto-suggestions/defaults only (never from the manual area picker).
   Corrected per real Delhi NCR vendor evidence (Tendr_Decor_Venue_Feasibility_
   and_Occasion_Defaults_Delhi_NCR.pdf, merged 2026-12-18): "hall-space" ("Space
   Accents" — freestanding pillars, pedestals, corner installations) and a
   compact/portable "stage-backdrop" are both High/Medium-confirmed at every one
   of the six venue types — neither assumes an actual hall or elevated stage, so
   neither is excluded anywhere any more. The one pairing the research could NOT
   confirm (Partial, 2/4) is Restaurant x fabric ceiling draping — vendors
   document it for corporate cafeterias/lounges, not restaurant dining rooms, so
   that one exclusion stays until a venue/decorator confirms it. */
const VENUE_UNSUITABLE_DECOR_AREAS = {
  "Home / Apartment":  [],
  "Garden / Lawn":      [],
  "Restaurant":         ["ceiling-draping"],
  "Rooftop / Terrace":  [],
  "Community Centre":   [],
  "Outdoor / Open Air": [],
};
// Fallback order used to backfill a pick dropped for venue fit, roughly most- to
// least- universally appropriate across venues.
const DECOR_AREA_FALLBACK_ORDER = ["table-seating","personalised","entrance","lighting","photo-booth","stage-backdrop","ceiling-draping","hall-space"];

/* Per-occasion decor-area defaults, replacing the old guessed if/else chain with
   real Delhi NCR vendor package evidence (Tendr_Decor_Venue_Feasibility_and_
   Occasion_Defaults_Delhi_NCR.pdf, merged 2026-12-18) — repeated/explicit
   package inclusions used as a relevance proxy, not measured booking
   popularity, per the research's own caveat. Graduation has only 2 High/
   Medium-confirmed areas; its third slot is an unconfirmed filler, not
   research-backed, flagged here rather than silently presented as equally
   solid. */
const OCCASION_DECOR_DEFAULTS = {
  "birthday-party":   ["stage-backdrop","personalised","table-seating"],
  "first-birthday":   ["stage-backdrop","personalised","table-seating"],
  "baby-shower":      ["stage-backdrop","personalised","table-seating"],
  "newborn-welcome":  ["entrance","stage-backdrop","personalised"],
  "naming-ceremony":  ["stage-backdrop","personalised","table-seating"],
  "anniversary":      ["stage-backdrop","table-seating","lighting"],
  "housewarming":     ["entrance","hall-space","stage-backdrop"],
  "graduation":       ["stage-backdrop","personalised","entrance"], // entrance: unconfirmed filler
  "farewell":         ["stage-backdrop","personalised","photo-booth"],
  "retirement":       ["stage-backdrop","personalised","entrance"],
  "office-party":     ["stage-backdrop","personalised","entrance"],
  "get-together":     ["personalised","lighting","table-seating"],
  "bachelorette":     ["stage-backdrop","personalised","lighting"],
  "diwali-party":     ["lighting","entrance","photo-booth"],
  "holi-party":       ["entrance","photo-booth","personalised"],
  "navratri-garba":   ["stage-backdrop","lighting","entrance"],
  "kitty-party":      ["table-seating","entrance","photo-booth"], // personalised swapped for entrance 1 Jan 2027: Tendr_Decor_Focus_Area_Evidence.pdf confirms entrance at Medium but only Low evidence for personalised props here
};

/* ── Suggest 3 of the 8 focus areas based on occasion/venue/guest count,
   optionally biased by areas matched from an analysed venue photo ── */
function getSuggestedDecorFocusAreas(occasion, {venueType="", guests=20, matchedAreas=[]}={}) {
  const id=occasion?.id||"";
  const venue=venueType.toLowerCase();
  const outdoor=venue.includes("garden")||venue.includes("outdoor")||venue.includes("farmhouse")||venue.includes("rooftop")||venue.includes("terrace");
  const large=Number(guests)>=100;
  let picks=OCCASION_DECOR_DEFAULTS[id]||["stage-backdrop","entrance","lighting"];
  if(outdoor&&!picks.includes("lighting")) picks=[picks[0],picks[1],"lighting"];
  if(large&&!picks.includes("hall-space")) picks=[picks[0],picks[1],"hall-space"];

  const unsuitable=VENUE_UNSUITABLE_DECOR_AREAS[venueType]||[];
  if(unsuitable.length&&picks.some(p=>unsuitable.includes(p))){
    const kept=picks.filter(p=>!unsuitable.includes(p));
    const fill=DECOR_AREA_FALLBACK_ORDER.filter(a=>!unsuitable.includes(a)&&!kept.includes(a));
    picks=[...kept,...fill].slice(0,3);
  }

  if(matchedAreas.length){
    return [...new Set([...matchedAreas,...picks])].slice(0,3);
  }
  return picks.slice(0,3);
}

/* ── Suggested food quick-picks per occasion ── */
const SUGGESTED_FOOD = {
  default:          ["Mini sandwiches","Pasta","Fruit platter","Cupcakes","Cookies","Mocktails","Juices","Tea & coffee","Fries","Brownies"],
  "birthday-party": ["Mini burgers","Pizza bites","Pasta","Fruit cups","Cupcakes","Cookies","Mocktails","Fries","Brownie bites","Popcorn"],
  "first-birthday": ["Mini sandwiches","Fruit cups","Cupcakes","Cookies","Juices","Fries","Mini pizza","Cake pops","Milkshakes","Veggie sticks"],
  "baby-shower":    ["Mini sandwiches","Fruit cups","Mocktails","Juices","Tea & coffee","Cupcakes","Cookies","Pastries","Brownie bites","Fruit platter"],
  "anniversary":    ["Welcome mocktail","Soup","Pasta","Grilled items","Salad","Dessert platter","Cake slices","Tea & coffee","Bread rolls","Fruit platter"],
  "housewarming":   ["Puri sabzi","Halwa","Mithai","Chaat","Tea & coffee","Fruit platter","Juices","Lassi","Samosa","Cookies"],
  "get-together":   ["Chaat counter","Mini sliders","Pasta","Mocktails","Fruit cups","Cookies","Fries","Tea & coffee","Brownie bites","Popcorn"],
  "naming-ceremony":["Puri sabzi","Halwa","Mithai","Kheer","Tea & coffee","Fruit platter","Juices","Lassi","Sweets box","Prasad"],
  "office-party":   ["Sandwiches","Wraps","Salad bar","Mocktail bar","Tea & coffee","Mini desserts","Cookies","Fries","Pasta","Fruit platter"],
};

// One menu touch per theme mood, layered onto the mid-tier catering option so the
// theme shows up in what's actually served, not just how the page looks.
function themedCateringTouch(tags) {
  if(tags.includes("bollywood")||tags.includes("indian")||tags.includes("desi")) return "Live chaat / pani puri counter with regional specialties";
  if(tags.includes("pastel")||tags.includes("floral")) return "High-tea styling with floral-themed mini desserts";
  if(tags.includes("neon")||tags.includes("glow")||tags.includes("disco")) return "Late-night snack bar with a neon-lit dessert station";
  if(tags.includes("gold")||tags.includes("elegant")||tags.includes("glam")) return "Plated fine-dining presentation with premium garnish";
  if(tags.includes("jungle")||tags.includes("safari")||tags.includes("nature")||tags.includes("green")) return "Live BBQ / grill station with rustic plating";
  if(tags.includes("minimal")||tags.includes("white")||tags.includes("modern")) return "Clean, minimalist plated service";
  if(tags.includes("royal")||tags.includes("mughal")) return "Mughlai specialty counter with a royal thali presentation";
  if(tags.includes("corporate")||tags.includes("professional")) return "Branded napkins and professional plated service";
  if(tags.includes("colourful")||tags.includes("rainbow")) return "Candy-colour dessert bar with rainbow treats";
  return null;
}

/* ── 3 personalised catering style options ── */
function getCateringOptions(occasion, {guests=20, venueType="", ageGroups=[], budget=0, theme=null}) {
  const id     = occasion?.id||"";
  const venue  = venueType.toLowerCase();
  const ages   = ageGroups;
  const b      = Number(budget)||0;
  const hasKids= ages.includes("Kids")||ages.includes("Toddlers");
  const isBig  = guests>50;
  const isFormal= venue.includes("banquet")||venue.includes("hall");
  const isOutdoor= venue.includes("garden")||venue.includes("outdoor")||venue.includes("rooftop")||venue.includes("farmhouse");
  const tags   = (theme?.tags||[]).join(" ").toLowerCase();
  const themeTouch = themedCateringTouch(tags);
  const withTouch = (dishes) => themeTouch ? [...dishes, themeTouch] : dishes;
  /* occasion-specific overrides */
  const isOffice    = id==="office-party";
  const isAnniv     = id==="anniversary";
  const isBabyEvent = id==="baby-shower"||id==="newborn-welcome"||id==="naming-ceremony"||id==="first-birthday";
  const isHouse     = id==="housewarming";

  let tiers;
  if(isOffice) tiers = [
    { style:"Corporate Buffet", tagline:"Professional, clean — works for all teams", tier:"Budget-friendly", icon:"🍽️", dishes:["Sandwiches & wraps station","Salad bar","1 veg + 1 non-veg main","Dal + rice","Dessert corner"] },
    { style:"Buffet + Live Counters", tagline:"Popular for office dos — interactive and fun", tier:"Mid-range", icon:"🧑‍🍳", popular:true, dishes:withTouch(["Waiter-served starters","Live pasta / pizza counter","2 mains","Mocktail bar","Dessert table"]) },
    { style:"Full Service Dinner", tagline:"Awards night or annual party — premium feel", tier:"Premium", icon:"✨", dishes:["Welcome drink + starters","Plated main course","Live dessert station","Custom menu cards","Dedicated service staff"] },
  ];

  else if(isAnniv) tiers = [
    { style:"Intimate Dinner Setup", tagline:"Romantic plating, courses served at the table", tier:"Budget-friendly", icon:"🍽️", dishes:["Welcome champagne mocktail","Soup + salad","Plated main with 2 sides","Candle-lit dessert presentation"] },
    { style:"Buffet + Live Counter", tagline:"Great for a larger anniversary with family & friends", tier:"Mid-range", icon:"🧑‍🍳", popular:true, dishes:withTouch(["Starter round by waiter","3 mains + live pasta/chaat counter","Salad bar","Dessert table with couple's cake"]) },
    { style:"Full Waiter Service", tagline:"Formal, sophisticated — a true celebration dinner", tier:"Premium", icon:"✨", dishes:["Multi-course plated meal","4+ mains with accompaniments","Custom anniversary cake served","Personalised menu cards"] },
  ];

  else if(isBabyEvent) tiers = [
    { style:"Light Snacks & High Tea", tagline:"Ideal for daytime baby events — easy, elegant", tier:"Budget-friendly", icon:"☕", dishes:["Sandwiches & wraps","Mini pastries & biscuits","Juice / mocktail bar","Fruit platter","Cake station"] },
    { style:"Buffet with Kids Corner", tagline:"Feeds all ages — most popular for baby events", tier:"Mid-range", icon:"🍽️", popular:true, dishes:withTouch(["1 veg + 1 non-veg main","Dal + rice + roti","Kids corner: mini pizza & fries","Dessert table","Juice station (no aerated drinks)"]) },
    { style:"Finger Food & Live Counters", tagline:"Fun and casual — great if guests will be standing", tier:"Mid-range", icon:"🧆", dishes:["Live chaat counter","Mini sandwiches & sliders","Healthy fruit skewers","Cake + dessert table","Mocktails"] },
  ];

  else if(isHouse) tiers = [
    { style:"Traditional Thali", tagline:"Warm, homely, auspicious — perfect for housewarming", tier:"Budget-friendly", icon:"🍛", dishes:["Puja prasad (halwa/puri)","Full North/South Indian thali","Dal + rice + roti","Sweet mithai plate","Aam panna / chaas"] },
    { style:"Buffet with Live Starters", tagline:"Traditional + a touch of fun — crowd pleaser", tier:"Mid-range", icon:"🧑‍🍳", popular:true, dishes:withTouch(["Live chaat / samosa counter","Thali-style mains","Dessert platter","Fresh juices + mocktails"]) },
    { style:"Full Buffet & Service", tagline:"If you want to go all out for the housewarming", tier:"Premium", icon:"✨", dishes:["Welcome sherbet + starters","4 mains + dal + rice + breads","Live dessert counter","Service staff throughout"] },
  ];

  /* default (birthday-party, get-together, etc.) */
  else tiers = [
    {
      style: isOutdoor ? "Finger Food & Live Counters" : "Simple Buffet",
      tagline: isOutdoor ? "Great for outdoor, casual events" : "Self-serve, easy for any size",
      tier:"Budget-friendly",
      icon:"🍽️",
      dishes: isOutdoor
        ? ["Live chaat counter","Mini sandwiches & sliders","Grilled section",hasKids?"Kids snack corner":"Mocktail bar"]
        : ["2 mains (veg + non-veg)","Dal + rice + roti","Starters section",hasKids?"Kids corner":"Basic dessert"],
    },
    {
      style: (isFormal||isBig) ? "Buffet + Waiter Service" : "Buffet + Live Counter",
      tagline: (isFormal||isBig) ? "Most popular for halls & big events" : "Fun, interactive — guests love it",
      tier:"Mid-range", icon:"🧑‍🍳", popular:true,
      dishes: withTouch((isFormal||isBig)
        ? ["Waiter-served starters","3 mains + live counter",hasKids?"Kids corner":"Salad bar","Dessert table"]
        : ["Live chaat / pav bhaji counter","2–3 mains",hasKids?"Kids corner":"Salad bar","Dessert station"]),
    },
    {
      style:"Full Waiter Service",
      tagline:"Elegant, course-by-course dining",
      tier:"Premium",
      icon:"✨",
      dishes:["Welcome drink + amuse-bouche","Plated starters","4+ mains with sides","Curated dessert table","Custom menu cards"],
    },
  ];

  // Real occasion/age-group/guest-count-matched Caterer research (packageContentCalibration
  // .json's _catererEnrichment, same mechanism getVendorPackages uses for every other
  // category) — added to the Premium tier only, same "fullest picture" convention.
  const extraDishes = getEnrichmentExtras("Caterer", {occasionName: occasion?.name, guests, venueType, ageGroups, theme});
  if (extraDishes.length) {
    tiers = tiers.map(t => t.tier === "Premium"
      ? { ...t, dishes: [...new Set([...t.dishes, ...extraDishes])] }
      : t);
  }
  return tiers;
}

// One decor item per theme mood, layered onto the mid-tier decor option of every
// occasion branch below — mirrors themedCateringTouch's role for catering.
function themedDecorTouch(tags) {
  if(tags.includes("pastel")||tags.includes("floral")) return "Fresh floral centrepieces in soft pastel tones";
  if(tags.includes("neon")||tags.includes("glow")||tags.includes("disco")) return "Neon sign with the celebrant's name/age";
  if(tags.includes("bollywood")||tags.includes("indian")||tags.includes("desi")) return "Marigold garlands and colourful dupatta draping";
  if(tags.includes("gold")||tags.includes("elegant")||tags.includes("glam")) return "Gold balloon arch with warm uplighting";
  if(tags.includes("jungle")||tags.includes("safari")||tags.includes("nature")||tags.includes("green")) return "Tropical leaf backdrop with terracotta pot accents";
  if(tags.includes("minimal")||tags.includes("white")||tags.includes("modern")) return "White balloon wall with geometric frames";
  if(tags.includes("royal")||tags.includes("mughal")) return "Regal drapery with chandelier-style lighting";
  if(tags.includes("colourful")||tags.includes("rainbow")) return "Rainbow balloon garland with cloud cutouts";
  return null;
}

/* ── 3 personalised decorator style options (occasion-aware) ── */
function getDecorOptions(occasion, {guests=20, venueType="", theme=null, ageGroups=[]}) {
  const id     = occasion?.id||"";
  const venue  = venueType.toLowerCase();
  const tags   = (theme?.tags||[]).join(" ").toLowerCase();
  const decorTouch = themedDecorTouch(tags);
  const withDecorTouch = (items) => decorTouch ? [...items, decorTouch] : items;
  const outdoor= venue.includes("garden")||venue.includes("outdoor")||venue.includes("farmhouse")||venue.includes("rooftop");
  const hasKids= (ageGroups||[]).includes("Kids")||(ageGroups||[]).includes("Toddlers");
  const isBaby = ["baby-shower","newborn-welcome","first-birthday","naming-ceremony"].includes(id);
  const isAnniv= id==="anniversary";
  const isOffice=id==="office-party";
  const isHouse= id==="housewarming";

  let tiers;
  if(isBaby) tiers = [
    { style:"Soft & Sweet",       tagline:"Pastel setup — gentle, airy, baby-perfect",       tier:"Budget-friendly", icon:"🍼", items:["Pastel balloon clusters at entry","Soft backdrop with baby motifs","Table centrepieces","Cradle / highchair decor"] },
    { style:"Full Baby Setup",    tagline:"Full venue coverage — most popular for baby events",tier:"Mid-range",      icon:"🎀",popular:true, items:withDecorTouch(["Balloon arch at entry","Themed backdrop + name board","All table décor","Dedicated cake/gift table area"]) },
    { style:"Premium Baby Event", tagline:"Every corner styled, photo-ready throughout",      tier:"Premium",         icon:"✨", items:["Custom floral installation","Balloon ceiling or canopy","Personalised name / age banner","Photo corner with full props","Cake table centrepiece"] },
  ];
  else if(isAnniv) tiers = [
    { style:"Romantic Essentials",tagline:"Intimate candle-lit setup — couple-focused",       tier:"Budget-friendly", icon:"🕯️",items:["Fairy light backdrop","Rose & candle centrepieces","Couple photo timeline wall","Welcome garland at entry"] },
    { style:"Full Celebration",   tagline:"Guests + couple — full venue dressed beautifully", tier:"Mid-range",       icon:"💍",popular:true,items:withDecorTouch(["Floral arch at entry","Backdrop + couple photos","All table décor (candles + flowers)",outdoor?"String lights overhead":"Balloon ceiling or draping"]) },
    { style:"Grand Anniversary",  tagline:"Golden or silver jubilee — nothing held back",     tier:"Premium",         icon:"👑", items:["Floral wall or floral arch installation","Custom milestone backdrop (25/50 years)","Lighting setup included","Photo corner + memory wall","Floating candles or lantern arrangement"] },
  ];
  else if(isOffice) tiers = [
    { style:"Corporate Clean",    tagline:"Professional branded setup — minimal & sharp",     tier:"Budget-friendly", icon:"🏢", items:["Company branding backdrop","Branded table signage","Clean floral centrepieces","Award / recognition display area"] },
    { style:"Corporate Festive",  tagline:"Professional + a warm festive feel",               tier:"Mid-range",       icon:"🎊",popular:true,items:withDecorTouch(["Branded backdrop + balloon columns","Themed table décor","Recognition board / award wall","Photo corner with company branding"]) },
    { style:"Premium Office Event",tagline:"Awards night or big team party — full setup",     tier:"Premium",         icon:"✨", items:["Full venue branding","Stage décor for awards ceremony","LED lighting + ambience","Photo wall + step & repeat backdrop","Custom table naming"] },
  ];
  else if(isHouse) tiers = [
    { style:"Auspicious & Warm",  tagline:"Traditional feel — flowers, diyas, warm tones",   tier:"Budget-friendly", icon:"🪔", items:["Marigold garlands at entry","Diya clusters on tables","Traditional flower centrepieces","Welcome rangoli at door"] },
    { style:"Full House Décor",   tagline:"Entire home / venue dressed — most popular",       tier:"Mid-range",       icon:"🏠",popular:true,items:withDecorTouch(["Flower arch at main entrance","Table centrepieces for all areas","Living room focal point (arch or wall)",outdoor?"String lights in garden":"Fairy light interior setup"]) },
    { style:"Grand Housewarming", tagline:"Statement event — every room styled",              tier:"Premium",         icon:"✨", items:["Full venue transformation","Outdoor lighting setup","Custom welcome board","Flower wall installation","Puja area decorated separately"] },
  ];
  else tiers = [
    { style:"Simple & Sweet",   tagline:"Looks great, stays within budget", tier:"Budget-friendly", icon:"🎈", items:["Balloon clusters at entry","Simple backdrop wall","Table centrepieces",tags.includes("floral")?"Floral accents":"Colour-matched props"] },
    { style:"Full Venue Setup", tagline:"Covers the whole venue — most popular", tier:"Mid-range",    icon:"🎨",popular:true,items:[outdoor?"String lights overhead":"Balloon ceiling","Themed backdrop + arch","All table décor",hasKids?"Character balloons & props":tags.includes("floral")?"Fresh floral centrepieces":"Premium centrepieces"] },
    { style:"Showstopper",      tagline:"Every corner transformed, fully custom", tier:"Premium",     icon:"👑", items:[tags.includes("neon")?"Custom neon sign":tags.includes("floral")?"Floor-to-ceiling floral wall":"Full venue transformation","Themed entry arch","Custom backdrop + photo corner","Lighting setup included"] },
  ];

  // Real occasion/theme-matched Decorator research (packageContentCalibration.json's
  // _decoratorEnrichment, same mechanism getVendorPackages uses for every other
  // category) — added to the Premium tier only, same "fullest picture" convention.
  // Separate from, and additive alongside, buildDecorDisplayItems' own focus-area items.
  const extraItems = getEnrichmentExtras("Decorator", {occasionName: occasion?.name, guests, venueType, ageGroups, theme});
  if (extraItems.length) {
    tiers = tiers.map(t => t.tier === "Premium"
      ? { ...t, items: [...new Set([...t.items, ...extraItems])] }
      : t);
  }
  return tiers;
}

// A few DECOR_FOCUS_AREAS items are coded to a birthday/anniversary-style numbered
// milestone or a cartoon character theme (e.g. a real baby-shower plan this app
// generated showed "Milestone-number display" and "Character cutouts" — neither
// belongs at a baby shower). They stay in DECOR_FOCUS_AREAS's own item lists
// unchanged (so an occasion that does want them still can, and the manual item
// picker keeps full user control); this only trims them out of auto-populated
// defaults/suggestions for occasions where they don't fit.
const MILESTONE_CODED_DECOR_ITEMS = ["Character cutouts", "Milestone-number display", "Age / milestone numbers"];
const MILESTONE_FIT_OCCASIONS = ["birthday-party", "first-birthday", "anniversary", "graduation"];
// boostFn, when passed, is (areaId, itemText) => a real-customer-data-informed
// weight (see applyPlanInsightsBoost) — used to float items that real customers
// actually keep to the top of their own research/generic tier, without ever
// letting real data move an item OUT of its tier (research still always leads
// generic absent strong evidence otherwise). Omitted entirely for callers that
// don't have `planInsights` in scope (e.g. the PDF generator path) — behavior
// there is byte-for-byte what it was before this existed.
function getDecorAreaItems(areaId, occasionId, boostFn=null) {
  const items = DECOR_FOCUS_AREAS[areaId]?.items || [];
  const base = MILESTONE_FIT_OCCASIONS.includes(occasionId) ? items : items.filter(item => !MILESTONE_CODED_DECOR_ITEMS.includes(item));
  // Real Delhi NCR vendor evidence (Tendr_Decor_Focus_Area_Research_Delhi_NCR.pdf,
  // merged 2026-12-17) — additive on top of the generic list above, never a
  // replacement, same pattern as packageContentCalibration's byOccasion enrichment.
  const researched = occasionId && decorFocusAreaCalibration[occasionId]?.[areaId]?.items;
  const merged = (researched && researched.length) ? [...new Set([...researched, ...base])] : base;
  if (!boostFn) return merged;
  const researchedSet = new Set(researched || []);
  return merged
    .map((item, origIdx) => ({ item, origIdx, tier: researchedSet.has(item) ? 1 : 0, boost: boostFn(areaId, item) }))
    .sort((a, b) => (b.tier - a.tier) || (b.boost - a.boost) || (a.origIdx - b.origIdx))
    .map(o => o.item);
}

// Turns a decor option's item list into one plain-English paragraph, personalised
// with what's actually been filled in so far (occasion, guest count, venue).
// Combines the occasion-style package's base items with the full item list of
// every focus area the customer picked, so "What's included" genuinely reflects
// what they selected (not just a generic occasion template).
function buildDecorDisplayItems(opt, decorFocusAreas=[], occasionId=null, boostFn=null) {
  const base = opt.items || [];
  const fromAreas = decorFocusAreas.flatMap(id => getDecorAreaItems(id, occasionId, boostFn));
  return [...new Set([...base, ...fromAreas])];
}

/* ── generic paragraph for any category's package tier (used by every category
   that isn't Decorator/Caterer, which have their own richer paragraph builders) ── */
// Plain, simple sentences — written the way you'd explain this to someone who
// has never planned an event before, not formal/technical phrasing.
function buildGenericPackageParagraph(type, pkg, {occasionName="your event", guests=20, venueType=""}={}) {
  const venueClause = venueType ? ` at your ${venueType.toLowerCase()}` : "";
  return `This is the ${pkg.label} option for ${type} at your ${guests}-guest ${occasionName}${venueClause}. ${pkg.note||""}. You can see exactly what's included below.`;
}

function buildCateringParagraph(opt, {occasionName="your event", guests=20, venueType=""}={}) {
  const venueClause = venueType ? ` at your ${venueType.toLowerCase()}` : "";
  const tierPlain = opt.tier==="Premium" ? "the most expensive, full option" : opt.tier==="Mid-range" ? "a mid-priced, balanced option" : "the simplest, lowest-cost option";
  return `This is the ${opt.style} menu for your ${guests}-guest ${occasionName}${venueClause}. ${opt.tagline}. It's ${tierPlain} — the dishes you'll get are listed below.`;
}

/* ── lightweight client-side photo resize — same approach as DecorAnalyzer.jsx's
   resizeImage(), duplicated here since this is a plain, non-AI upload gate (not
   worth coupling to that component's export surface for one small helper). ── */
function resizeVenuePhoto(file, maxPx=1200) {
  return new Promise((resolve)=>{
    const img=new Image();
    const url=URL.createObjectURL(file);
    img.onload=()=>{
      URL.revokeObjectURL(url);
      const scale=Math.min(1,maxPx/Math.max(img.width,img.height));
      const w=Math.round(img.width*scale), h=Math.round(img.height*scale);
      const canvas=document.createElement("canvas");
      canvas.width=w; canvas.height=h;
      canvas.getContext("2d").drawImage(img,0,0,w,h);
      resolve(canvas.toDataURL("image/jpeg",0.82));
    };
    img.src=url;
  });
}

/* ── equipment calculator ── */
function getEquipment(id, guests) {
  const g=guests, t=Math.ceil(g/6);
  const common=[
    {cat:"Seating & Tables",items:[{name:"Folding chairs",qty:`${g+5} chairs`},{name:"Tables (6-seater)",qty:`${t} tables`}]},
    {cat:"Serving",items:[{name:"Disposable plates",qty:`${Math.ceil(g*1.5)} pcs`},{name:"Cups / glasses",qty:`${g*2} pcs`},{name:"Napkins",qty:`${g*3} pcs`},{name:"Serving spoons",qty:"5–6 pcs"},{name:"Garbage bags",qty:"4–5 bags"}]},
  ];
  const extra={
    "birthday-party":[{cat:"Décor",items:[{name:"Balloon bouquets",qty:`${Math.ceil(g/3)}`},{name:"Fairy lights",qty:"3 sets"},{name:"Photo backdrop",qty:"1"},{name:"Birthday banner",qty:"1"}]},{cat:"Entertainment",items:[{name:g>40?"Sound system":"Bluetooth speaker",qty:g>40?"1 system":"1–2"},{name:"Cake knife+server",qty:"1 set"}]}],
    "first-birthday":[{cat:"Décor",items:[{name:"Balloon arch",qty:"1"},{name:"Theme backdrop",qty:"1"},{name:"Highchair deco kit",qty:"1 set"}]},{cat:"Baby Safety",items:[{name:"Soft play mat",qty:"1–2"},{name:"Baby gate",qty:"1–2"}]}],
    "baby-shower":[{cat:"Décor",items:[{name:"Pastel balloon clusters",qty:`${Math.ceil(g/5)}`},{name:"Fairy lights",qty:"2–3 sets"},{name:"Floral centrepieces",qty:`${t} pcs`}]},{cat:"Activity Supplies",items:[{name:"Plain onesies",qty:`${Math.ceil(g*0.5)}`},{name:"Fabric markers",qty:"6–8"}]}],
    "anniversary":[{cat:"Décor",items:[{name:"Candles",qty:`${Math.ceil(g/2)} pcs`},{name:"Flower centrepieces",qty:`${t} pcs`},{name:"Fairy lights",qty:"3 sets"}]},{cat:"Table Setting",items:[{name:"Champagne glasses",qty:`${g+5}`},{name:"Cloth napkins",qty:`${g}`},{name:"Table runners",qty:`${t}`}]}],
    "housewarming":[{cat:"Décor",items:[{name:"Welcome floral arch",qty:"1"},{name:"Indoor fairy lights",qty:"2 sets"},{name:"Potted plants",qty:"3–4"}]},{cat:"Serving",items:[{name:"Serving trays",qty:`${Math.ceil(g/10)}`},{name:"Chafing dishes",qty:"4–5 pcs"}]}],
    "get-together":[{cat:"Entertainment",items:[{name:"Bluetooth speaker",qty:"1–2"},{name:"Board games",qty:"2–3"}]}],
    "naming-ceremony":[{cat:"Ceremony",items:[{name:"Marigold garlands",qty:"4–6"},{name:"Diyas",qty:"10–15"},{name:"Puja thali",qty:"1–2 sets"}]},{cat:"Décor",items:[{name:"Fabric backdrop",qty:"1"},{name:"Fairy lights",qty:"2 sets"}]}],
    "graduation":[{cat:"Décor",items:[{name:"Graduation balloon arch",qty:"1"},{name:"Memory photo wall",qty:"1"}]}],
    "farewell":[{cat:"Décor",items:[{name:"Memory photo wall",qty:"1"},{name:"Farewell banner",qty:"1"}]},{cat:"Keepsakes",items:[{name:"Memory scrapbook",qty:"1"}]}],
    "retirement":[{cat:"Décor",items:[{name:"Retirement banner",qty:"1"},{name:"Career memory wall",qty:"1"}]}],
    "newborn-welcome":[{cat:"Décor",items:[{name:"Flower arch",qty:"1"},{name:"Welcome balloons",qty:`${Math.ceil(g/4)}`}]}],
    "office-party":[
      {cat:"AV & Presentation",items:[{name:"Projector + screen / LED display",qty:"1"},{name:"Wireless lapel mic (CEO/speaker)",qty:"2"},{name:"Handheld wireless mic (emcee)",qty:"1"},{name:"Click presenter / slide remote",qty:"1"},{name:"HDMI + USB-C adapters",qty:"3–4"}]},
      {cat:"Stage & Awards",items:[{name:"Podium / lectern",qty:"1"},{name:"Award table with drape",qty:"1"},{name:"Step-and-repeat branded backdrop",qty:"1"},{name:"Spotlights on stage",qty:"2"}]},
      {cat:"Décor",items:[{name:"Balloon arch or clusters",qty:`${Math.ceil(g/30)} sets`},{name:"Table centrepieces",qty:`${t}`},{name:"Fairy lights / ambient lighting",qty:"3–4 sets"}]},
    ],
  };
  return [...common,...(extra[id]||[])];
}

/* ── theme helpers ── */
// Blends a hex color toward white by `amt` (0-1) — used to derive a "light" companion
// shade for theme-driven gradients, mirroring the brand's gold/goldLt pairing.
function lightenHex(hex, amt=0.3) {
  const h = hex.replace("#","");
  const r = parseInt(h.substring(0,2),16), g = parseInt(h.substring(2,4),16), b = parseInt(h.substring(4,6),16);
  const mix = (c) => Math.round(c + (255-c)*amt).toString(16).padStart(2,"0");
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}
// Returns "r,g,b" for use inside an rgba(...) string.
function hexToRgb(hex) {
  const h = hex.replace("#","");
  return `${parseInt(h.substring(0,2),16)},${parseInt(h.substring(2,4),16)},${parseInt(h.substring(4,6),16)}`;
}

// ── Dynamic occasion hero illustration ──────────────────────────────────────
// Tendr has 18+ occasions and no photo library, so instead of one bespoke
// illustration per occasion (unmaintainable) or a generic banner for all of
// them (flat), occasions are grouped into a handful of visual "families" that
// share a small SVG prop set (balloon, confetti, gift box, etc.), tinted with
// that occasion's own `color` from data/occasions.js. Anything uncategorized
// falls back to a generic sparkle + the occasion's own emoji icon.
function heroFamily(slug) {
  if (["birthday-party","first-birthday"].includes(slug)) return "birthday";
  if (["baby-shower","newborn-welcome","naming-ceremony"].includes(slug)) return "baby";
  if (["anniversary"].includes(slug)) return "anniversary";
  if (["housewarming","get-together","kitty-party","office-party","bachelorette"].includes(slug)) return "party";
  if (["farewell","retirement","graduation"].includes(slug)) return "milestone";
  if (["diwali-party","holi-party","navratri-garba"].includes(slug)) return "festival";
  return "generic";
}

const HeroBalloon = ({ x, y, size=22, fill, rotate=0 }) => (
  <g transform={`translate(${x},${y}) rotate(${rotate})`}>
    <ellipse cx="0" cy="0" rx={size*0.42} ry={size*0.5} fill={fill} />
    <path d={`M0 ${size*0.48} Q${size*0.12} ${size*0.66} 0 ${size*0.84}`} stroke={fill} strokeWidth="1" fill="none" opacity="0.6" />
    <path d={`M${-size*0.07} ${size*0.46} L0 ${size*0.54} L${size*0.07} ${size*0.46}Z`} fill={fill} />
  </g>
);
const HeroConfetti = ({ x, y, size=6, fill, shape="rect", rotate=0 }) => (
  shape==="circle"
    ? <circle cx={x} cy={y} r={size/2} fill={fill} opacity="0.85" />
    : <rect x={x-size/2} y={y-size/2} width={size} height={size} fill={fill} opacity="0.85" rx="1.2" transform={`rotate(${rotate} ${x} ${y})`} />
);
const HeroStar = ({ x, y, size=10, fill }) => (
  <path fill={fill} opacity="0.9" d={`M${x} ${y-size/2} L${x+size*0.12} ${y-size*0.12} L${x+size/2} ${y-size*0.1} L${x+size*0.18} ${y+size*0.08} L${x+size*0.28} ${y+size/2} L${x} ${y+size*0.26} L${x-size*0.28} ${y+size/2} L${x-size*0.18} ${y+size*0.08} L${x-size/2} ${y-size*0.1} L${x-size*0.12} ${y-size*0.12} Z`} />
);
const HeroHeart = ({ x, y, size=14, fill }) => (
  <g transform={`translate(${x},${y})`} fill={fill}>
    <circle cx={-size*0.22} cy={-size*0.12} r={size*0.3} />
    <circle cx={size*0.22} cy={-size*0.12} r={size*0.3} />
    <path d={`M${-size*0.5} ${-size*0.1} Q0 ${size*0.55} ${size*0.5} ${-size*0.1} Q${size*0.3} ${size*0.1} 0 ${size*0.38} Q${-size*0.3} ${size*0.1} ${-size*0.5} ${-size*0.1}Z`} />
  </g>
);
const HeroGiftBox = ({ x, y, size=24, fill, ribbon="#fff" }) => (
  <g transform={`translate(${x-size/2},${y-size/2})`}>
    <rect x="0" y={size*0.32} width={size} height={size*0.68} fill={fill} rx="2" />
    <rect x="0" y={size*0.42} width={size} height={size*0.14} fill={ribbon} opacity="0.9" />
    <rect x={size*0.43} y={size*0.32} width={size*0.14} height={size*0.68} fill={ribbon} opacity="0.9" />
    <circle cx={size*0.38} cy={size*0.2} r={size*0.13} fill="none" stroke={ribbon} strokeWidth="2" />
    <circle cx={size*0.62} cy={size*0.2} r={size*0.13} fill="none" stroke={ribbon} strokeWidth="2" />
  </g>
);
const HeroFlower = ({ x, y, size=16, fill, center="#FFD36E" }) => (
  <g transform={`translate(${x},${y})`}>
    {[0,72,144,216,288].map(a => (
      <ellipse key={a} cx="0" cy={-size*0.3} rx={size*0.16} ry={size*0.3} fill={fill} opacity="0.9" transform={`rotate(${a})`} />
    ))}
    <circle r={size*0.14} fill={center} />
  </g>
);
const HeroCake = ({ x, y, size=30, fill, accent="#fff" }) => (
  <g transform={`translate(${x-size/2},${y-size/2})`}>
    <rect x="0" y={size*0.5} width={size} height={size*0.42} fill={fill} rx="2" />
    <rect x={size*0.08} y={size*0.3} width={size*0.84} height={size*0.24} fill={accent} opacity="0.9" rx="2" />
    <line x1={size*0.5} y1={size*0.05} x2={size*0.5} y2={size*0.3} stroke={accent} strokeWidth="2" />
    <ellipse cx={size*0.5} cy="0" rx="2.5" ry="4" fill="#FFD36E" />
  </g>
);
const HeroMusicNote = ({ x, y, size=16, fill }) => (
  <g transform={`translate(${x},${y})`} fill={fill}>
    <ellipse cx="0" cy={size*0.4} rx={size*0.22} ry={size*0.16} />
    <rect x={size*0.18} y={-size*0.5} width="2" height={size*0.92} />
    <path d={`M${size*0.2} ${-size*0.5} Q${size*0.52} ${-size*0.4} ${size*0.2} ${-size*0.08}`} stroke={fill} strokeWidth="2" fill="none" />
  </g>
);
const HeroDiya = ({ x, y, size=22, fill, flame="#FFB347" }) => (
  <g transform={`translate(${x-size/2},${y-size/2})`}>
    <path d={`M0 ${size*0.48} Q${size*0.5} ${size*0.86} ${size} ${size*0.48} Q${size*0.5} ${size*0.3} 0 ${size*0.48}Z`} fill={fill} />
    <ellipse cx={size*0.5} cy={size*0.16} rx={size*0.08} ry={size*0.22} fill={flame} />
  </g>
);

// Composes the right-biased prop scatter for a given family — left side stays clear
// for the occasion name/tagline overlay.
function renderHeroScene(family, c1, c2) {
  const gold3 = "#FFD36E";
  switch (family) {
    case "birthday": return <>
      <HeroCake x={300} y={72} size={34} fill="#fff" accent={c1} />
      <HeroBalloon x={250} y={38} size={22} fill={c1} rotate={-8} />
      <HeroBalloon x={340} y={30} size={20} fill={gold3} rotate={10} />
      <HeroStar x={365} y={70} size={11} fill="#fff" />
      <HeroGiftBox x={225} y={90} size={22} fill={c2} ribbon="#fff" />
      <HeroConfetti x={280} y={20} fill={gold3} />
      <HeroConfetti x={310} y={100} shape="circle" fill="#fff" />
      <HeroConfetti x={200} y={50} shape="circle" fill={gold3} size={5} />
    </>;
    case "baby": return <>
      <HeroFlower x={240} y={40} size={18} fill={c1} />
      <HeroFlower x={360} y={35} size={15} fill={c2} />
      <HeroBalloon x={290} y={34} size={24} fill={c1} rotate={-6} />
      <HeroBalloon x={330} y={70} size={18} fill={gold3} rotate={8} />
      <g transform="translate(205,78)"><rect width="20" height="20" rx="4" fill={c2} /><circle cx="10" cy="10" r="3" fill="#fff" opacity="0.8" /></g>
      <g transform="translate(232,92)"><rect width="18" height="18" rx="4" fill={gold3} /><circle cx="9" cy="9" r="2.6" fill="#fff" opacity="0.8" /></g>
      <HeroStar x={375} y={75} size={9} fill="#fff" />
    </>;
    case "anniversary": return <>
      <HeroHeart x={290} y={50} size={26} fill={c1} />
      <HeroHeart x={340} y={75} size={16} fill={gold3} />
      <HeroHeart x={245} y={80} size={14} fill={c2} />
      <HeroFlower x={360} y={35} size={14} fill={c2} />
      <g transform="translate(210,30)"><rect x="0" y="10" width="4" height="18" fill={gold3} rx="1.5" /><ellipse cx="2" cy="8" rx="2.2" ry="3.4" fill="#FFB347" /></g>
      <HeroStar x={222} y={60} size={8} fill="#fff" />
    </>;
    case "party": return <>
      <HeroMusicNote x={255} y={42} size={18} fill={c1} />
      <HeroMusicNote x={310} y={70} size={15} fill={gold3} />
      <HeroMusicNote x={360} y={40} size={16} fill={c2} />
      <HeroBalloon x={220} y={78} size={18} fill={c1} rotate={-10} />
      <HeroConfetti x={290} y={20} fill={gold3} rotate={20} />
      <HeroConfetti x={340} y={95} shape="circle" fill="#fff" />
      <HeroConfetti x={235} y={35} shape="circle" fill={c2} size={5} />
      <HeroConfetti x={380} y={65} fill="#fff" size={5} />
    </>;
    case "milestone": return <>
      <HeroGiftBox x={260} y={60} size={26} fill={c1} ribbon={gold3} />
      <HeroGiftBox x={330} y={85} size={18} fill={c2} ribbon="#fff" />
      <HeroStar x={300} y={30} size={12} fill={gold3} />
      <HeroStar x={360} y={55} size={9} fill="#fff" />
      <HeroStar x={225} y={40} size={8} fill="#fff" />
      <HeroBalloon x={385} y={30} size={16} fill={c1} rotate={8} />
    </>;
    case "festival": return <>
      <HeroDiya x={260} y={80} size={24} fill={c1} />
      <HeroDiya x={310} y={88} size={20} fill={c2} />
      <HeroDiya x={355} y={78} size={18} fill={gold3} />
      <HeroStar x={240} y={35} size={10} fill={gold3} />
      <HeroStar x={290} y={25} size={8} fill="#fff" />
      <HeroStar x={340} y={32} size={9} fill={c1} />
      <HeroConfetti x={370} y={50} shape="circle" fill={c2} size={5} />
      <HeroConfetti x={225} y={55} shape="circle" fill={gold3} size={5} />
    </>;
    default: return <>
      <HeroStar x={300} y={40} size={13} fill={gold3} />
      <HeroStar x={350} y={70} size={10} fill="#fff" />
      <HeroStar x={255} y={70} size={9} fill={c1} />
      <HeroConfetti x={320} y={95} fill={c2} rotate={15} />
      <HeroConfetti x={270} y={30} shape="circle" fill="#fff" size={5} />
      <HeroConfetti x={375} y={45} shape="circle" fill={gold3} size={5} />
    </>;
  }
}

function themeColor(tags=[]) {
  const t=tags.join(" ").toLowerCase();
  if(t.includes("pastel")||t.includes("floral")||t.includes("pink")||t.includes("blush")||t.includes("instagram")) return "#FFB6C1";
  if(t.includes("neon")||t.includes("glow")||t.includes("disco")) return "#A855F7";
  if(t.includes("green")||t.includes("nature")||t.includes("garden")||t.includes("jungle")||t.includes("casual")) return "#4D8C6F";
  if(t.includes("navy")||t.includes("stars")) return "#2D3A8C";
  if(t.includes("bollywood")||t.includes("indian")||t.includes("desi")||t.includes("ethnic")||t.includes("saree")) return "#FF6B35";
  if(t.includes("red")||t.includes("red-carpet")||t.includes("romantic")) return "#C0392B";
  if(t.includes("royal")||t.includes("mughal")||t.includes("palace")) return "#6B3FA0";
  if(t.includes("gold")||t.includes("elegant")||t.includes("glam")||t.includes("luxe")||t.includes("golden-jubilee")) return "#D4A848";
  if(t.includes("corporate")||t.includes("professional")||t.includes("office")) return "#4A6FA5";
  if(t.includes("travel")||t.includes("destination")||t.includes("world")||t.includes("freedom")) return "#2A9D8F";
  if(t.includes("rooftop")||t.includes("outdoor")||t.includes("water")||t.includes("pool")||t.includes("spa")) return "#5FA8D3";
  if(t.includes("yellow")||t.includes("bee")||t.includes("bright")||t.includes("optimistic")) return "#E8B339";
  if(t.includes("casino")||t.includes("dark")||t.includes("gothic")) return "#3A3A3A";
  if(t.includes("silver")) return "#9CA3AF";
  if(t.includes("minimal")||t.includes("white")||t.includes("modern")||t.includes("classic")) return "#A09080";
  if(t.includes("colourful")||t.includes("rainbow")||t.includes("confetti")||t.includes("lego")) return "#E54B8A";
  return BRAND_GOLD;
}

function themeEmoji(tags=[]) {
  const t=tags.join(" ").toLowerCase();
  if(t.includes("bollywood")||t.includes("indian")||t.includes("dance")) return "💃";
  if(t.includes("neon")||t.includes("glow")||t.includes("rave")) return "🌈";
  if(t.includes("floral")||t.includes("garden")||t.includes("flower")) return "🌸";
  if(t.includes("pastel")||t.includes("pink")||t.includes("baby")) return "🩷";
  if(t.includes("gold")||t.includes("glam")||t.includes("royal")) return "👑";
  if(t.includes("elegant")||t.includes("luxury")||t.includes("red-carpet")) return "✨";
  if(t.includes("jungle")||t.includes("safari")||t.includes("animal")) return "🦁";
  if(t.includes("nature")||t.includes("green")||t.includes("earth")) return "🌿";
  if(t.includes("stars")||t.includes("dreamy")||t.includes("navy")||t.includes("night")) return "⭐";
  if(t.includes("minimal")||t.includes("modern")||t.includes("white")||t.includes("clean")) return "🤍";
  if(t.includes("red")||t.includes("romantic")||t.includes("valentine")) return "🌹";
  if(t.includes("brown")||t.includes("bear")||t.includes("cute")||t.includes("teddy")) return "🧸";
  if(t.includes("clouds")||t.includes("sky")||t.includes("blue")) return "☁️";
  if(t.includes("entrance")||t.includes("arch")) return "🌺";
  if(t.includes("personal")||t.includes("footprint")) return "💝";
  if(t.includes("sufi")||t.includes("ghazal")||t.includes("classical")) return "🎵";
  if(t.includes("retro")||t.includes("vintage")) return "📷";
  if(t.includes("dark")||t.includes("black")||t.includes("gothic")) return "🖤";
  return "🎨";
}

// A handful of related motifs per theme family — used to scatter a few different icons as
// ambient background decoration, instead of repeating the single themeEmoji() pick everywhere.
function themeProps(tags=[]) {
  const t=tags.join(" ").toLowerCase();
  if(t.includes("bollywood")||t.includes("indian")||t.includes("dance")) return ["💃","🎵","🪔","✨"];
  if(t.includes("neon")||t.includes("glow")||t.includes("rave")) return ["🌈","💿","⚡","🎉"];
  if(t.includes("floral")||t.includes("garden")||t.includes("flower")) return ["🌸","🌷","🌺","🍃"];
  if(t.includes("pastel")||t.includes("pink")||t.includes("baby")) return ["🩷","🎀","🧸","⭐"];
  if(t.includes("gold")||t.includes("glam")||t.includes("royal")) return ["👑","✨","🎊","🥂"];
  if(t.includes("elegant")||t.includes("luxury")||t.includes("red-carpet")) return ["✨","🥂","🎩","💎"];
  if(t.includes("jungle")||t.includes("safari")||t.includes("animal")) return ["🦁","🐾","🌿","🦋"];
  if(t.includes("nature")||t.includes("green")||t.includes("earth")) return ["🌿","🍃","🌳","🦋"];
  if(t.includes("stars")||t.includes("dreamy")||t.includes("navy")||t.includes("night")) return ["⭐","🌙","✨","🪐"];
  if(t.includes("minimal")||t.includes("modern")||t.includes("white")||t.includes("clean")) return ["🤍","◻️","✨"];
  if(t.includes("red")||t.includes("romantic")||t.includes("valentine")) return ["🌹","💕","🕯️","✨"];
  if(t.includes("brown")||t.includes("bear")||t.includes("cute")||t.includes("teddy")) return ["🧸","🎈","🍼","⭐"];
  if(t.includes("clouds")||t.includes("sky")||t.includes("blue")) return ["☁️","⭐","🎈","🩵"];
  if(t.includes("entrance")||t.includes("arch")) return ["🌺","🎈","✨"];
  if(t.includes("personal")||t.includes("footprint")) return ["💝","🎈","✨"];
  if(t.includes("sufi")||t.includes("ghazal")||t.includes("classical")) return ["🎵","🕯️","✨"];
  if(t.includes("retro")||t.includes("vintage")) return ["📷","🎞️","✨"];
  if(t.includes("dark")||t.includes("black")||t.includes("gothic")) return ["🖤","🕯️","✨"];
  if(t.includes("corporate")||t.includes("professional")||t.includes("office")) return ["🎉","🎊","⭐"];
  if(t.includes("colourful")||t.includes("rainbow")||t.includes("confetti")||t.includes("lego")) return ["🎊","🎉","🌈","⭐"];
  return ["🎈","🎉","✨"];
}

// Picks a representative emoji for a gift-idea card from its name/description, instead of
// always showing a generic 🎁 — used wherever a stock photo used to stand in for the gift.
function giftEmoji(name="", desc=""){
  const t=(name+" "+desc).toLowerCase();
  if(t.includes("hamper")||t.includes("basket")) return "🧺";
  if(t.includes("photo")||t.includes("frame")||t.includes("album")) return "🖼️";
  if(t.includes("candle")) return "🕯️";
  if(t.includes("flower")||t.includes("floral")||t.includes("bouquet")) return "💐";
  if(t.includes("cake")||t.includes("dessert")||t.includes("sweet")||t.includes("chocolate")) return "🍰";
  if(t.includes("jewel")||t.includes("necklace")||t.includes("bracelet")||t.includes("ring")) return "💍";
  if(t.includes("book")||t.includes("journal")||t.includes("card")) return "📔";
  if(t.includes("spa")||t.includes("pamper")||t.includes("mask")||t.includes("skincare")) return "🧖";
  if(t.includes("tech")||t.includes("gadget")||t.includes("speaker")||t.includes("earphone")) return "🎧";
  if(t.includes("blanket")||t.includes("swaddle")||t.includes("clothing")||t.includes("outfit")) return "🧸";
  if(t.includes("toy")||t.includes("game")) return "🧩";
  if(t.includes("makeup")||t.includes("cosmetic")||t.includes("beauty")) return "💄";
  if(t.includes("plant")||t.includes("succulent")) return "🪴";
  if(t.includes("tea")||t.includes("coffee")) return "☕";
  if(t.includes("box")||t.includes("kit")||t.includes("set")) return "📦";
  return "🎁";
}

/* ── vendor recommendations based on theme + age groups + venue ── */
// Checks that a single extra category's estimated cost doesn't eat an unreasonable
// chunk of the customer's total budget before it gets auto-suggested — a category
// that alone would consume most of the budget isn't a good recommendation regardless
// of how strong the evidence behind it is. Never blocks when budget/guests/cost can't
// be estimated yet (early in the flow, before those are set) — it only tightens the
// suggestion once there's actually something to compare against.
function categoryFitsBudget(category, occasionName, budget, guests, venueType, theme, ageGroups) {
  if (!budget || !guests) return true;
  const cost = estimateCategoryCost(category, occasionName, { guests, venueType, theme, ageGroups });
  if (cost == null) return true;
  return cost <= budget * 0.4;
}

// The real-data-backed foundation that replaces the old hardcoded per-occasion
// category list: whichever of the 5 "always core" categories (Caterer, Decorator,
// Photographer, Videographer, DJ — see occasionCategoryEvidence.json) have
// confirmed real-world evidence for this specific occasion. A custom ("My Event")
// occasion has no evidence-dataset entry at all — there's no fixed name to look
// up — so it keeps using its own free-text keyword match (getCustomRecommended(),
// stored on occasion.vendorCategories for that one case only) instead of falling
// through to an empty foundation.
function getEssentialCategories(occasion) {
  if (occasion.id === "custom") return occasion.vendorCategories || [];
  return getEvidenceBackedCategories(occasion.name).core.filter(c => ALL_VENDORS.includes(c));
}

// Birthday-type occasions where Balloon Artist is kept in the recommended tier
// by explicit product decision, not real data — research (strict guest-matched
// pricing and standard/default-inclusion checks) came back empty for this
// category everywhere, since the real market sells balloon décor by setup
// size/enquiry, never tied to a guest count or treated as a default inclusion.
const BALLOON_RECOMMENDED_OCCASIONS = new Set(["birthday-party","first-birthday","baby-shower","kitty-party"]);

// Mirrors guestBandOf()/venueBucketOf() in tendr_backend_dhruv/src/routes/recommendations.js
// exactly, so a categoryInsights key built here matches one the backend returns.
function guestBandOf(guestCount) {
  const g = Number(guestCount) || 0;
  if (g < 30) return "small";
  if (g < 100) return "medium";
  if (g < 300) return "large";
  return "xlarge";
}
function venueBucketOf(venueType) {
  if (OUTDOOR_VENUE_TYPES.has(venueType)) return "outdoor";
  if (HALL_VENUE_TYPES.has(venueType)) return "hall";
  return "other";
}
const CATEGORY_INSIGHT_PROMOTE_THRESHOLD = 0.5; // conversion rate above which real bookings promote a category

function getRecommended(occasion, theme, ageGroups, venueType, budget, guests, categoryInsights) {
  const recs = new Set(getEssentialCategories(occasion));
  if(BALLOON_RECOMMENDED_OCCASIONS.has(occasion.id)) recs.add("Balloon Artist");
  if(OUTDOOR_VENUE_TYPES.has(venueType)) {
    recs.add("Lighting Setup");
    recs.add("Sound System"); // open-air needs amplification, not just lighting
  }
  if(HALL_VENUE_TYPES.has(venueType)) {
    recs.add("Sound System");
    recs.add("Lighting Setup"); // enclosed hall-type venues benefit from both, not just audio
  }
  // Age group conflict: Kids + Seniors together → quiet activities, no DJ
  const hasKids  = ageGroups.includes("Kids")||ageGroups.includes("Toddlers");
  const hasTeen  = ageGroups.includes("Teens");
  const hasSenior= ageGroups.includes("Seniors");
  if(hasKids && hasSenior) {
    // Mixed age: boost visual/craft activities, skip loud entertainment
    recs.add("Photo Booth"); recs.add("Balloon Artist");
  } else if(hasKids) {
    recs.add("Entertainer"); recs.add("Balloon Artist");
  }
  if(hasTeen && !hasSenior) { recs.add("DJ"); recs.add("Photo Booth"); }
  if(hasSenior && !hasKids) { recs.add("Live Band"); }

  // Real-data-backed expansion: a category not already in the real-evidence
  // foundation above still deserves a spot here when actual guest-banded
  // research found a real vendor pricing exactly this occasion+category
  // combination (getCategoryDataConfidence==="strong" — a row with a real
  // numeric guest band, not just any thin/unverified row). Additive only —
  // never drops a category already picked — so the recommended SET itself,
  // not just its later ranking, grows as more research gets imported, with
  // zero code changes needed here.
  ALL_VENDORS.forEach(cat=>{
    if(recs.has(cat)) return;
    if(getCategoryDataConfidence(occasion.name, cat)!=="strong") return;
    if(categoryFitsBudget(cat, occasion.name, budget, guests, venueType, theme, ageGroups)) recs.add(cat);
  });

  // "Commonly chosen" expansion: a stricter middle tier (occasionCategoryEvidence.json,
  // "commonly-chosen") reserved for categories backed by 2+ independent real sources
  // specifically calling them popular/frequently booked for this exact occasion — not
  // just "available" (too weak, promotes almost everything) and not a bundled default
  // (too strict, almost nothing qualifies). Research pass 2026-11-27 found only 3
  // pairs that clear this bar so far; more can be added later with zero code changes.
  getEvidenceBackedCategories(occasion.name).commonlyChosen.forEach(cat=>{
    if(!ALL_VENDORS.includes(cat)||recs.has(cat)) return;
    // The one sourced caveat from that research: Navratri/Garba lighting recommendations
    // were found for organised society/community/college events, not small home setups.
    if(occasion.name==="Navratri / Garba Night" && cat==="Lighting Setup" && venueType==="Home / Apartment") return;
    if(categoryFitsBudget(cat, occasion.name, budget, guests, venueType, theme, ageGroups)) recs.add(cat);
  });

  // Conditional tier rules sourced from occasionCategoryEvidence.json's
  // `condition` rows (Tendr_Vendor_Necessity_Tiers.pdf + the 13 Dec 2026
  // Tendr_Vendor_Booking_Tiers_and_Conditions.pdf covering Decorator/Caterer/
  // DJ/Photographer/Videographer, and Tendr_Situational_Vendor_Booking_Tiers_
  // and_Conditions.pdf covering the other 9 categories) — the ones specific
  // enough to check against real guest-count/venue-type inputs, actually wired into
  // code rather than left as documentation. All categories are treated
  // equally here by design: a rule can demote a category out of the recs set
  // or promote one in regardless of whether it's normally core/commonly-
  // chosen/optional, since these are sourced, event-detail-specific findings
  // rather than a general claim about the whole occasion.
  const CONDITIONAL_TIER_RULES = [
    // Demotions: sourced guest-count/venue scenarios where a usually-included
    // category is commonly skipped.
    { occasion: "Office Party", category: "Caterer", action: "demote",
      matches: () => venueType==="Restaurant" && Number(guests)>=20 && Number(guests)<=60 },
    { occasion: "Office Party", category: "Decorator", action: "demote",
      matches: () => venueType==="Restaurant" && Number(guests)>=20 && Number(guests)<=60 },
    { occasion: "Office Party", category: "DJ", action: "demote",
      matches: () => venueType==="Restaurant" && Number(guests)>=20 && Number(guests)<=60 },
    { occasion: "Farewell Party", category: "Sound System", action: "demote",
      matches: () => Number(guests) >= 6 && Number(guests) <= 15 },
    { occasion: "Farewell Party", category: "Decorator", action: "demote",
      matches: () => venueType==="Restaurant" && Number(guests)>=6 && Number(guests)<=15 },
    { occasion: "Farewell Party", category: "Caterer", action: "demote",
      matches: () => venueType==="Restaurant" && Number(guests)>=20 && Number(guests)<=60 },
    { occasion: "Farewell Party", category: "Photographer", action: "demote",
      matches: () => venueType==="Restaurant" && Number(guests)>=6 && Number(guests)<=15 },
    { occasion: "Kitty Party", category: "Caterer", action: "demote",
      matches: () => venueType==="Home / Apartment" && Number(guests) >= 8 && Number(guests) <= 25 },
    { occasion: "Kitty Party", category: "Caterer", action: "demote",
      matches: () => venueType==="Restaurant" },
    { occasion: "Diwali Party", category: "Decorator", action: "demote",
      matches: () => venueType==="Home / Apartment" },
    { occasion: "Housewarming", category: "Decorator", action: "demote",
      matches: () => venueType==="Home / Apartment" && Number(guests) < 30 },
    { occasion: "Naming Ceremony", category: "Decorator", action: "demote",
      matches: () => venueType==="Home / Apartment" && Number(guests)>=15 && Number(guests)<=30 },
    { occasion: "Naming Ceremony", category: "Caterer", action: "demote",
      matches: () => venueType==="Home / Apartment" && Number(guests)>=15 && Number(guests)<=30 },
    { occasion: "Retirement Party", category: "Photographer", action: "demote",
      matches: () => venueType==="Home / Apartment" },
    // Promotions: sourced guest-count/venue scenarios where a usually-skipped
    // category becomes a common add.
    { occasion: "Anniversary Celebration", category: "Videographer", action: "promote",
      matches: () => venueType==="Garden / Lawn" && Number(guests)>=60 && Number(guests)<=150 },
    { occasion: "Diwali Party", category: "DJ", action: "promote",
      matches: () => venueType==="Garden / Lawn" && Number(guests)>=120 && Number(guests)<=400 },
    { occasion: "Farewell Party", category: "DJ", action: "promote",
      matches: () => venueType==="Garden / Lawn" },
    { occasion: "Get-Together / House Party", category: "Caterer", action: "promote",
      matches: () => venueType==="Home / Apartment" && Number(guests) > 50 },

    // The remaining 9 categories (Florist, Entertainer, Photo Booth, Live Band,
    // Emcee / Host, Lighting Setup, Sound System, Balloon Artist, Cake Artist) —
    // same sourced guest-count/venue/age-group conditions, from
    // Tendr_Situational_Vendor_Booking_Tiers_and_Conditions.pdf (13 Dec 2026).
    { occasion: "Anniversary Celebration", category: "Lighting Setup", action: "demote",
      matches: () => Number(guests)>=10 && Number(guests)<=25 && venueType==="Garden / Lawn" },
    { occasion: "Anniversary Celebration", category: "Sound System", action: "demote",
      matches: () => Number(guests)>=10 && Number(guests)<=25 && venueType==="Garden / Lawn" },
    { occasion: "Baby Shower", category: "Entertainer", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Bachelorette / Bachelor Party", category: "Sound System", action: "promote",
      matches: () => Number(guests)>=20 && Number(guests)<=50 && venueType==="Garden / Lawn" },
    { occasion: "Birthday Party", category: "Entertainer", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Birthday Party", category: "Entertainer", action: "promote",
      matches: () => ageGroups.includes("Toddlers") },
    { occasion: "Birthday Party", category: "Photo Booth", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Birthday Party", category: "Emcee / Host", action: "promote",
      matches: () => ageGroups.includes("Toddlers") },
    { occasion: "Birthday Party", category: "Emcee / Host", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Birthday Party", category: "Sound System", action: "demote",
      matches: () => Number(guests) < 30 && venueType==="Home / Apartment" },
    { occasion: "Birthday Party", category: "Balloon Artist", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Diwali Party", category: "Lighting Setup", action: "promote",
      matches: () => Number(guests)>=150 && Number(guests)<=300 && venueType==="Garden / Lawn" },
    { occasion: "Diwali Party", category: "Lighting Setup", action: "promote",
      matches: () => Number(guests)>=50 && Number(guests)<=120 && venueType==="Rooftop / Terrace" },
    { occasion: "Diwali Party", category: "Sound System", action: "promote",
      matches: () => Number(guests)>=150 && Number(guests)<=300 && venueType==="Garden / Lawn" },
    { occasion: "Farewell Party", category: "Photo Booth", action: "promote",
      matches: () => venueType==="Garden / Lawn" },
    { occasion: "Farewell Party", category: "Live Band", action: "promote",
      matches: () => Number(guests)>=100 && Number(guests)<=400 },
    { occasion: "Farewell Party", category: "Emcee / Host", action: "promote",
      matches: () => Number(guests)>=100 && Number(guests)<=400 },
    { occasion: "Farewell Party", category: "Sound System", action: "demote",
      matches: () => Number(guests)>=6 && Number(guests)<=15 && venueType==="Restaurant" },
    { occasion: "First Birthday", category: "Balloon Artist", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Get-Together / House Party", category: "Lighting Setup", action: "promote",
      matches: () => venueType==="Rooftop / Terrace" },
    { occasion: "Get-Together / House Party", category: "Lighting Setup", action: "promote",
      matches: () => venueType==="Garden / Lawn" },
    { occasion: "Get-Together / House Party", category: "Sound System", action: "promote",
      matches: () => Number(guests) > 50 && venueType==="Rooftop / Terrace" },
    { occasion: "Get-Together / House Party", category: "Sound System", action: "promote",
      matches: () => Number(guests) > 50 && venueType==="Garden / Lawn" },
    { occasion: "Holi Party", category: "Sound System", action: "demote",
      matches: () => Number(guests) < 30 && venueType==="Home / Apartment" },
    { occasion: "Housewarming", category: "Florist", action: "demote",
      matches: () => Number(guests) < 30 && venueType==="Home / Apartment" },
    { occasion: "Naming Ceremony", category: "Florist", action: "demote",
      matches: () => Number(guests)>=15 && Number(guests)<=30 && venueType==="Home / Apartment" },
    { occasion: "Naming Ceremony", category: "Entertainer", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Office Party", category: "Live Band", action: "promote",
      matches: () => Number(guests)>=200 && Number(guests)<=400 },
    { occasion: "Office Party", category: "Emcee / Host", action: "demote",
      matches: () => Number(guests)>=20 && Number(guests)<=60 && venueType==="Restaurant" },
    { occasion: "Office Party", category: "Lighting Setup", action: "demote",
      matches: () => Number(guests)>=20 && Number(guests)<=60 && venueType==="Restaurant" },
    { occasion: "Office Party", category: "Sound System", action: "demote",
      matches: () => Number(guests)>=20 && Number(guests)<=60 && venueType==="Restaurant" },
    { occasion: "Office Party", category: "Balloon Artist", action: "promote",
      matches: () => ageGroups.includes("Kids") },
    { occasion: "Retirement Party", category: "Emcee / Host", action: "demote",
      matches: () => Number(guests) < 25 && venueType==="Home / Apartment" },
    { occasion: "Retirement Party", category: "Sound System", action: "demote",
      matches: () => Number(guests) < 25 && venueType==="Home / Apartment" },
  ];
  CONDITIONAL_TIER_RULES.forEach(rule=>{
    if(occasion.name!==rule.occasion || !rule.matches()) return;
    if(rule.action==="demote") {
      recs.delete(rule.category);
    } else if(!recs.has(rule.category) && categoryFitsBudget(rule.category, occasion.name, budget, guests, venueType, theme, ageGroups)) {
      recs.add(rule.category);
    }
  });

  // Real-booking expansion: once enough actual customers for this occasion +
  // this guest band + this venue type ended up booking (not just shown) a
  // category, that real adoption rate promotes it here too — the "learns from
  // real customer data" layer, fed by GET /recommendations/category-insights.
  // Additive-only, same shape as the two loops above, and gated by the same
  // minimum-sample check the backend already applies (thin data returns
  // nothing, so this is a no-op until real volume exists). Never touches
  // getEssentialCategories() — core stays purely evidence-driven.
  if(categoryInsights){
    const band=guestBandOf(guests), bucket=venueBucketOf(venueType);
    ALL_VENDORS.forEach(cat=>{
      if(recs.has(cat)) return;
      const info=categoryInsights[`${cat}::${band}::${bucket}`];
      if(!info || info.conversionRate<CATEGORY_INSIGHT_PROMOTE_THRESHOLD) return;
      if(categoryFitsBudget(cat, occasion.name, budget, guests, venueType, theme, ageGroups)) recs.add(cat);
    });
  }

  return recs;
}

function getSmartVendors(occasion, theme, ageGroups, venueType, budget, guests, max=7, categoryInsights) {
  const recs = getRecommended(occasion, theme, ageGroups, venueType, budget, guests, categoryInsights);
  const base = getEssentialCategories(occasion);
  // Essential categories always come first; among the extra recommended ones, real
  // guest-matched pricing data decides which gets picked first when the real-cost
  // affordability check below only leaves room for a few — falls back to
  // getRecommended()'s own order when no real data distinguishes them.
  const recsOnly = [...recs].filter(v => !base.includes(v));
  const rankedRecs = rankRecommendedCategories(occasion.name, new Set(recsOnly), guests);
  const b = Number(budget)||0;
  if (b<=0) return [...new Set([...base, ...rankedRecs])].slice(0, max);

  // Real-cost-affordability selection: replaces the old fixed 3/4/5/7 budget-size
  // guess with a number this budget can actually afford at this guest count.
  // Essentials are always kept (never optional, unlike the old slice() which could
  // silently cut them if they outnumbered the ladder's limit); extra recommended
  // categories are added, in the same real-data-ranked order as above, for as long
  // as the running real/estimated cost (estimateCategoryCost — real pricing where
  // it exists, the synthetic Standard tier otherwise) still fits the budget. At
  // least one extra category is always added even on a very tight budget (parity
  // with the old ladder's floor of 3 total), then adding stops once the budget's
  // genuinely spent — improves automatically as more categories/occasions get real
  // pricing data imported, no code changes needed here.
  const opts = {guests, venueType, theme, ageGroups};
  let spent = base.reduce((s,v)=>s+(estimateCategoryCost(v, occasion.name, opts)||0),0);
  const picked = [...base];
  let addedExtra = false;
  for (const v of rankedRecs) {
    if (picked.length >= max) break;
    const cost = estimateCategoryCost(v, occasion.name, opts) || 0;
    if (spent + cost <= b || !addedExtra) {
      spent += cost;
      picked.push(v);
      addedExtra = true;
    } else {
      break;
    }
  }
  return picked.slice(0, max);
}

/* ── vendor tips (what to actually ask for) ── */
function getVendorTips(type, {theme, venueType, ageGroups, cateringType, budget, guests}) {
  const tags=(theme?.tags||[]).join(" ").toLowerCase();
  const venue=(venueType||"").toLowerCase();
  const ages=ageGroups||[];

  if(type==="Decorator") {
    const items=[];
    // venue-specific items
    if(venue.includes("garden")||venue.includes("lawn")||venue.includes("outdoor")) {
      items.push("String lights strung overhead","Floral arch at entrance","Lanterns along pathways","Ground flowers/petals");
    } else if(venue.includes("banquet")||venue.includes("hall")) {
      items.push("Backdrop wall behind the main table","Table centrepieces for each table","Ceiling draping or balloon ceiling","Stage/podium décor");
    } else if(venue.includes("home")||venue.includes("room")||venue.includes("apartment")) {
      items.push("Balloon cluster at the entrance","Living room focal point (arch or wall)","Door frame décor","Photo corner with props");
    } else if(venue.includes("rooftop")||venue.includes("terrace")) {
      items.push("Edison bulb string lights","Low seating with cushions","Potted plants as dividers","Fairy light curtain");
    } else if(venue.includes("farmhouse")) {
      items.push("Hanging fairy lights from trees","Rustic wooden props","Floral installation at entrance");
    } else if(venue.includes("restaurant")) {
      items.push("Table centrepieces","Backdrop behind the cake table","Balloon clusters on tables");
    } else {
      items.push("Backdrop wall","Balloon arch","Table centrepieces");
    }
    // theme items
    if(tags.includes("pastel")||tags.includes("floral")) {
      items.push("Pastel balloon cloud","Floral centrepieces (roses/peonies)","Tulle draping","Pampas grass accents");
    } else if(tags.includes("neon")||tags.includes("glow")) {
      items.push("Custom neon sign with name","UV-reactive props","RGB LED strip lighting","Black fabric backdrop");
    } else if(tags.includes("bollywood")||tags.includes("indian")) {
      items.push("Marigold garlands","Colourful dupatta draping","Diya clusters","Rangoli at entrance");
    } else if(tags.includes("gold")||tags.includes("elegant")) {
      items.push("Gold balloon arch","Crystal candle holders","Metallic table runners","Warm uplighting");
    } else if(tags.includes("jungle")||tags.includes("nature")||tags.includes("green")) {
      items.push("Tropical leaf backdrop","Moss table runner","Terracotta pots","Monstera leaf accents");
    } else if(tags.includes("minimal")||tags.includes("white")||tags.includes("modern")) {
      items.push("White balloon wall","Geometric frames","Monochrome floral","Floating candles");
    }
    if(ages.includes("Kids")||ages.includes("Toddlers")) {
      items.push("Character-themed balloons","Colourful streamers","Soft safe props (no sharp edges)");
    }
    return {
      heading:"Ask your decorator for",
      items:[...new Set(items)].slice(0,7),
      tip: venueType
        ? `Décor typically takes the largest share of your budget. Tell them it's a ${venueType} — setup time and equipment change significantly.`
        : "Décor typically takes the largest share of your budget. Share reference photos and venue size before finalising.",
    };
  }

  if(type==="Caterer") {
    const menu=[];
    const cs=cateringType||"";
    if(cs.includes("Buffet + waiter")) {
      menu.push("Waiter-served starter rounds","2–3 main course options","Live chaat or pasta counter","Dal + rice + bread","Dessert table");
    } else if(cs.includes("Buffet")) {
      menu.push("Self-serve starters section","2–3 mains (veg + non-veg)","Dal + rice + roti","Salad bar","Dessert counter");
    } else if(cs.includes("Plated")) {
      menu.push("Welcome amuse-bouche","Soup + salad course","Plated main with 2 sides","Dessert per person","Bread rolls");
    } else if(cs.includes("Live counter")) {
      menu.push("Live chaat / pani puri counter","Pasta or pizza station","Dosa / Frankies counter","Grilled section","Beverage station");
    } else if(cs.includes("Finger foods")) {
      menu.push("Mini sandwiches & sliders","Cocktail samosas & spring rolls","Bruschetta","Cheese & cracker platter","Dips with nachos");
    } else if(cs.includes("High tea")) {
      menu.push("Assorted teas & coffees","Finger sandwiches (4 varieties)","Scones with cream & jam","Mini pastries","Macarons");
    } else if(cs.includes("Dessert")) {
      menu.push("Assorted mithais","Brownies & mini cakes","Jar desserts","Ice cream station","Chocolate fountain");
    } else {
      menu.push("Discuss service style with caterer","2–3 main options","Starters + mains + dessert","Beverage station");
    }
    const cateringTouch = themedCateringTouch(tags);
    if(cateringTouch) menu.push(cateringTouch);
    if(ages.includes("Kids")||ages.includes("Toddlers")) {
      menu.push("Kids corner: mini pizza + pasta + fries","Juice station (no aerated drinks)");
    }
    if(ages.includes("Teens")) menu.push("Live pizza/pasta counter","Mocktail bar");
    if(ages.includes("Seniors")) menu.push("Soft/easy options + low-spice section");
    return {
      heading:"Menu to plan with caterer",
      items:[...new Set(menu)].slice(0,8),
      tip:"Catering is usually the biggest cost in any event. Share your service style, guest count, veg/non-veg split and venue upfront — they'll size everything correctly.",
    };
  }

  if(type==="DJ") {
    const sets=[];
    if(tags.includes("bollywood")||tags.includes("indian")) {
      sets.push("Bollywood hits (2015–present)","90s Bollywood classics","Bhangra floor set","Filmi slow dance numbers");
    } else if(tags.includes("neon")||tags.includes("glow")) {
      sets.push("EDM / progressive house mix","Trending Insta/Reels music","Hip-hop & trap set","Big room anthems");
    } else if(tags.includes("elegant")||tags.includes("gold")) {
      sets.push("Lounge jazz for dinner","Soft Bollywood for cocktail hour","Build-up to dance set","Slow dance finale");
    }
    if(ages.includes("Kids")) sets.push("Kids dance anthems (Baby Shark, etc.)","Cartoon theme songs");
    if(ages.includes("Teens")) sets.push("Trending Spotify Top 50","BTS / K-pop set if relevant");
    if(ages.includes("Seniors")) sets.push("Old Hindi film songs (Kishore Kumar, Lata Mangeshkar)","Mohammad Rafi classics");
    if(!sets.length) sets.push("Bollywood mix (old + new)","Top 40 pop","Dance floor anthems","Slow close");
    return {
      heading:"Tell your DJ to play",
      items:[...new Set(sets)].slice(0,6),
      tip:"Tip: Send a 10-song reference playlist when you enquire — helps the DJ match the vibe without guesswork.",
    };
  }

  if(type==="Florist") {
    const flowers=[];
    if(tags.includes("pastel")||tags.includes("floral")||tags.includes("pink")) {
      flowers.push("Pink roses + baby's breath","Lavender sprigs","Gerbera daisies (soft cream/pink)","Peonies (if in season)","Eucalyptus greenery");
    } else if(tags.includes("bollywood")||tags.includes("indian")) {
      flowers.push("Marigold strings & garlands","Mogra / jasmine bunches","Tuberose strands","Rose petals for pathway","Banana leaf accents");
    } else if(tags.includes("gold")||tags.includes("elegant")) {
      flowers.push("White orchids","Calla lilies","Gold-spray foliage","Dark greenery filler","Crystal-pin roses");
    } else if(tags.includes("jungle")||tags.includes("nature")||tags.includes("green")) {
      flowers.push("Bird of paradise","Anthuriums","Monstera leaves","Tropical palm fronds","Exotic ferns");
    } else if(tags.includes("minimal")||tags.includes("white")||tags.includes("modern")) {
      flowers.push("White roses","Gypsophila (baby's breath)","Dried pampas grass","Greenery-only arrangements");
    } else {
      flowers.push("Mixed seasonal blooms","Greenery filler","2–3 focal statement flowers");
    }
    return {
      heading:"Request from your florist",
      items:[...new Set(flowers)].slice(0,6),
      tip:"Tip: Book 2 weeks before — fresh flowers need advance ordering. Ask if they can deliver day-of for freshness.",
    };
  }

  if(type==="Photographer") {
    const shots=["Candid group moments","Detail shots (décor, cake, table settings)","Arrival / entrance shots","Cake-cutting / key moment close-ups"];
    if(ages.includes("Kids")||ages.includes("Toddlers")) shots.push("Kids playing candid shots","Parent + child portrait");
    if(ages.includes("Seniors")) shots.push("Multi-generational family portrait");
    if(tags.includes("bollywood")||tags.includes("indian")) shots.push("Celebration/dance candids","Traditional ritual close-ups");
    shots.push("Wide venue establishing shot","Group photo at end");
    return {
      heading:"Shot list to share",
      items:[...new Set(shots)].slice(0,7),
      tip:"Tip: Walk the photographer through the venue 30 mins before guests arrive. Agree on 1–2 'must-have' hero shots upfront.",
    };
  }

  if(type==="Lighting Setup") {
    const lights=[];
    if(tags.includes("gold")||tags.includes("elegant")) {
      lights.push("Warm white uplighting on walls","Spotlights on centrepieces","Pendant / chandelier hire","Candle-effect LED clusters");
    } else if(tags.includes("neon")||tags.includes("glow")) {
      lights.push("Coloured LED wash lights","Mirror ball / disco ball","Neon sign hire","RGB moving spotlights");
    } else if(venue.includes("garden")||venue.includes("outdoor")||venue.includes("rooftop")) {
      lights.push("String lights overhead","Pathway lantern hire","Uplighting on trees","Fairy light curtain backdrop");
    } else {
      lights.push("Warm ambient wash","Coloured mood lighting","Uplighting on backdrop wall","Spotlit cake table");
    }
    return {
      heading:"Lighting to request",
      items:[...new Set(lights)].slice(0,6),
      tip:"Tip: Ask for 'warm-white for dinner, switch to coloured for dancing' — most lighting vendors offer this as a scene change.",
    };
  }

  if(type==="Entertainer") {
    const acts=[];
    if(ages.includes("Toddlers")) acts.push("Puppet show","Soft play area","Bubble machine","Face painting (toddler-safe)");
    if(ages.includes("Kids")) acts.push("Magician","Clown (optional)","Balloon twisting artist","Treasure hunt MC","Craft activity station");
    if(ages.includes("Teens")) acts.push("Escape room challenge","Photo booth with props","Beat the DJ activity","Trivia host");
    if(!acts.length) acts.push("Interactive games host","Icebreaker activities","Memory wall setup");
    return {
      heading:"Entertainment to arrange",
      items:[...new Set(acts)].slice(0,6),
      tip:"Tip: Book entertainer separately from DJ — they play different roles. Confirm safety certifications for kids' entertainers.",
    };
  }

  if(type==="Cake Artist") {
    const flavours=[];
    if(tags.includes("pastel")||tags.includes("floral")) {
      flavours.push("Vanilla with floral fondant décor","Pastel ombre layers","Pressed flower cake","Watercolour frosting");
    } else if(tags.includes("bollywood")||tags.includes("indian")) {
      flavours.push("Rose & cardamom flavour","Gold leaf tiers","Traditional motif fondant","Saffron & pistachio filling");
    } else if(tags.includes("neon")||tags.includes("glow")) {
      flavours.push("Dark chocolate with neon drip","UV-reactive icing (special order)","Electric blue + purple tiers");
    } else {
      flavours.push("Classic vanilla / chocolate","Custom message on top","Character topper","Matching colour scheme frosting");
    }
    if(ages.includes("Kids")||ages.includes("Toddlers")) {
      flavours.push("No-alcohol flavours","Allergen-free option available?","Smash cake for toddler (separate)");
    }
    return {
      heading:"Discuss with your cake artist",
      items:[...new Set(flavours)].slice(0,6),
      tip:"Tip: Share theme colours + a reference photo. Confirm delivery time — cakes need to arrive 2 hrs before cutting.",
    };
  }

  if(type==="Emcee / Host") {
    const isCorp=tags.includes("corporate")||tags.includes("professional")||tags.includes("modern")||tags.includes("minimal");
    const items=isCorp
      ? ["Awards ceremony script with winner names and citations","Company milestone acknowledgements for the year","Trivia / quiz round between departments","Transition between dinner, entertainment and awards","Bilingual hosting (Hindi + English)","Coordinate with AV team for slide cues"]
      : ["Opening + welcome","Introduce the occasion and key guests","Host games and activities","Coordinate cake-cutting or key moment","Thank-you and closing","Bilingual hosting if needed"];
    return {
      heading:"Brief your emcee on",
      items:items.slice(0,6),
      tip:isCorp
        ?"Tip: Send the emcee a run-of-show document with timings, award winner names (marked confidential), and any sensitive topics to avoid — a good corporate host needs the full picture."
        :"Tip: Brief the host on guest demographics, any inside jokes and the flow order — a well-briefed emcee makes the event feel effortless.",
    };
  }

  if(type==="Photo Booth") {
    const isCorp=tags.includes("corporate")||tags.includes("professional")||tags.includes("minimal");
    return {
      heading:"What to set up",
      items:[
        isCorp?"Branded backdrop with company logo + name":"Themed backdrop matching décor",
        "Printed or digital instant photos","Props box (hats, signs, glasses)",
        "GIF/video booth option","Unlimited sessions for guests",
        isCorp?"Digital album shared with HR for internal comms":"QR share to phone",
      ],
      tip:isCorp
        ?"Tip: Ask for a custom overlay with the company name and event date on every photo — great for internal social media."
        :"Tip: Place the photo booth near the entrance or bar area — it gets used more. Confirm if props are included in the quote.",
    };
  }

  // generic
  return {
    heading:"What to discuss when you call",
    items:["Your event date & location","Guest count","Budget range","Any special requirements","References / inspiration photos"],
    tip:"Tip: Always share date, guest count, venue name and city when first reaching out — it speeds up quotes significantly.",
  };
}

/* ── vendor packages (3 tiers per vendor type) ── */
function getVendorPackagesRaw(type, {guests=20, venueType="", theme=null, ageGroups=[]}) {
  const g=guests;
  const venue=venueType.toLowerCase();
  const tags=(theme?.tags||[]).join(" ").toLowerCase();
  const ages=ageGroups;
  const outdoor=venue.includes("garden")||venue.includes("outdoor")||venue.includes("farmhouse")||venue.includes("rooftop")||venue.includes("terrace");
  const large=g>60;
  const hasKids=ages.includes("Kids")||ages.includes("Toddlers");
  // Guest-count scaling — applied only to categories whose real-world cost tracks
  // venue/material size (more backdrop area, more centrepieces, bigger cake, bigger
  // sound coverage): Decorator, Florist, Cake Artist. Deliberately NOT
  // applied to DJ/Photographer/Videographer/Entertainer/Emcee/Photo Booth — those
  // are priced by hours/crew in reality, not headcount, so scaling them would make
  // the estimate less honest, not more.
  const sizeFactor = g>150 ? 1.6 : g>50 ? 1.25 : 1;
  const scalePriceStr = (str) => (!str || sizeFactor===1) ? str :
    str.replace(/(\d+(?:\.\d+)?)K/g, (_m,n)=>`${Math.round(parseFloat(n)*sizeFactor)}K`);
  const scaleTiers = (tiers) => sizeFactor===1 ? tiers : tiers.map(t=>({...t,price:scalePriceStr(t.price)}));

  if(type==="Decorator") return scaleTiers([
    {label:"Essential",price:outdoor?"₹8K–15K":"₹5K–10K",
      items:["Balloon clusters at entry","Simple backdrop wall","Basic table centrepieces"],
      note:"Clean, minimal setup — ideal for intimate gatherings"},
    {label:"Standard",price:outdoor?"₹20K–38K":"₹14K–26K",popular:true,
      items:["Themed backdrop + arch","Table décor for all tables",outdoor?"String lights overhead":"Balloon ceiling",tags.includes("floral")?"Fresh floral elements":"Colour-matched props"],
      note:"Full venue coverage — most popular choice"},
    {label:"Premium",price:outdoor?"₹50K+":"₹35K+",
      items:["Full venue transformation",tags.includes("neon")?"Custom neon signs":"Custom floral installations",large?"Stage & focal-point décor":"Immersive themed corners","Day-of coordination included"],
      note:"Showstopper — every detail custom-matched"},
  ]);

  // Recalibrated 2 Jan 2027 from Tendr_Delhi_NCR_Catering_Research.pdf: prior ranges
  // (₹350-450 / ₹550-750 / ₹850-1,200) matched unstaffed drop-off pricing, well below
  // real staffed-buffet vendors (Negi Catering, Catering Company House). Premium's
  // "Custom menu cards" swapped for "Dedicated event captain" — the research flagged
  // printed cards as Low-confidence as a tier differentiator; event captain/bar
  // assistance at this price point is High-confidence (Negi Premium, Captain Joe).
  if(type==="Caterer") return [
    {label:"Essential",price:"₹550–750/head",
      items:["Staffed buffet service, basic tableware","1 veg + 1 non-veg main","Dal, rice & bread","Basic dessert",hasKids?"Kids-friendly options":"Water station"],
      note:"Simple & reliable for any occasion"},
    {label:"Standard",price:"₹950–1,300/head",popular:true,
      items:["Buffet + waiter service","2–3 main options","Live starters counter","Salad bar & dessert station",hasKids?"Kids corner (mini pizza, fries)":(themedCateringTouch(tags)||"Custom beverage station")],
      note:"Covers all tastes — most popular"},
    {label:"Premium",price:"₹1,650–2,400/head",
      items:["Full waiter service","4+ mains + live counters","Cocktail starter round","Curated dessert table","Dedicated event captain"],
      note:"Full-service dining experience"},
  ];

  if(type==="DJ") return [
    {label:"Essential",price:"₹8K–12K",
      items:["3-hour set","Basic speaker setup","Standard playlist"],
      note:"Solid music — no frills"},
    {label:"Standard",price:"₹15K–22K",popular:true,
      items:["4-hour set","DJ + LED light effects",tags.includes("bollywood")||tags.includes("indian")?"Bollywood & regional playlist":tags.includes("neon")||tags.includes("glow")?"EDM / dance-floor playlist":tags.includes("gold")||tags.includes("elegant")?"Lounge + dinner playlist":"Custom playlist coordination","Mic for announcements"],
      note:"Dance floor guaranteed"},
    {label:"Premium",price:"₹28K–45K",
      items:["5-hour set","Moving heads + smoke machine","Custom mashups & remixing","Dedicated setup engineer"],
      note:"Full club experience at your event"},
  ];

  if(type==="Photographer") return [
    {label:"Essential",price:"₹8K–14K",
      items:["3-hour coverage","150–200 edited photos","Delivery in 7 days"],
      note:"Key moments captured"},
    {label:"Standard",price:"₹18K–28K",popular:true,
      items: theme ? ["5-hour coverage","400+ edited photos","Candid + group shots",`Shots styled around your "${theme.name}" look`] : ["5-hour coverage","400+ edited photos","Candid + group shots","Delivery in 5 days"],
      note:"Full event covered — most popular"},
    {label:"Premium",price:"₹35K–55K",
      items:["Full-day coverage","600+ edited photos","2nd photographer","Printed photo album"],
      note:"Every moment beautifully archived"},
  ];

  if(type==="Videographer") return [
    {label:"Essential",price:"₹10K–18K",
      items:["3-hour coverage","3–5 min edited highlight reel","Basic colour grade"],
      note:"Key moments in a shareable reel"},
    {label:"Standard",price:"₹22K–35K",popular:true,
      items: theme ? ["5-hour coverage","Full event + highlight reel",`Reel edited to match your "${theme.name}" mood`,"Delivery in 7 days"] : ["5-hour coverage","Full event + highlight reel","Licensed background music","Delivery in 7 days"],
      note:"Cinematic full coverage"},
    {label:"Premium",price:"₹45K–70K",
      items:["Full-day coverage","Drone aerial shots","Cinematic edit + reel","2 videographers"],
      note:"Film-quality production"},
  ];

  if(type==="Florist") return scaleTiers([
    {label:"Essential",price:"₹4K–8K",
      items:["Entry arrangement","2–3 table centrepieces","Seasonal flowers"],
      note:"Fresh, simple floral touches"},
    {label:"Standard",price:"₹12K–22K",popular:true,
      items:["Full table florals","Entrance arch / display",tags.includes("bollywood")||tags.includes("indian")?"Marigold garlands":"Focal floral installation"],
      note:"Cohesive floral look throughout"},
    {label:"Premium",price:"₹30K+",
      items:["Custom floral installation","Ceiling / hanging arrangements","Imported blooms on request","Florist on-site for setup"],
      note:"Garden-in-a-room effect"},
  ]);

  if(type==="Entertainer") return [
    {label:"Essential",price:"₹5K–9K",
      items:[hasKids?"Magician (45 min)":"Games host (1 hr)","Basic props","1 activity"],
      note:"One solid act for the crowd"},
    {label:"Standard",price:"₹12K–18K",popular:true,
      items:[hasKids?"Magician + balloon twisting":tags.includes("bollywood")||tags.includes("indian")?"Bollywood dance performance":tags.includes("neon")||tags.includes("glow")?"Glow / LED performance act":"Interactive games MC","2 activities / acts","Tailored to your age groups"],
      note:"Keeps the crowd engaged throughout"},
    {label:"Premium",price:"₹22K–35K",
      items:[hasKids?"Multi-act kids package":"Full event host","Face painting + crafts + show","Customised for your theme"],
      note:"Full entertainment programme"},
  ];

  if(type==="Photo Booth") return [
    {label:"Essential",price:"₹6K–9K",
      items:["Digital photo booth","Basic props box","QR share to phone"],
      note:"Instant fun — guests love it"},
    {label:"Standard",price:"₹11K–17K",popular:true,
      items:["Prints + digital",theme?`Backdrop matching "${theme.name}"`:"Themed backdrop","Full props collection","Unlimited sessions"],
      note:"Most popular party setup"},
    {label:"Premium",price:"₹20K–32K",
      items:["GIF + Boomerang + video booth","Custom overlay with event name","Roaming camera option","Full digital album"],
      note:"Full interactive photo experience"},
  ];

  if(type==="Live Band") return [
    {label:"Essential",price:"₹15K–22K",
      items:["3-piece band","2-hour performance","Standard setlist"],
      note:"Live music energy on a budget"},
    {label:"Standard",price:"₹28K–45K",popular:true,
      items:["5-piece band","3-hour performance",tags.includes("bollywood")||tags.includes("indian")?"Bollywood & regional setlist":tags.includes("gold")||tags.includes("elegant")?"Jazz & lounge setlist":"Customised song requests","Sound system included"],
      note:"Full live band experience"},
    {label:"Premium",price:"₹55K+",
      items:["7+ piece band","4-hour set","Original arrangements","Lighting & sound engineer"],
      note:"Concert-quality performance"},
  ];

  if(type==="Emcee / Host") {
    const isCorp=tags.includes("corporate")||tags.includes("professional")||tags.includes("modern")||tags.includes("minimal");
    return [
      {label:"Essential",price:"₹8K–13K",
        items:["3-hour hosting","Standard script","Mic + basic AV support"],
        note:"Smooth event flow"},
      {label:"Standard",price:"₹18K–28K",popular:true,
        items:["Full event hosting",isCorp?"Corporate awards ceremony script":"Custom script & games","Guest engagement activities","Bilingual (Hindi + English)"],
        note:isCorp?"Keeps the corporate evening moving with polish":"Energetic host — vibe stays up"},
      {label:"Premium",price:"₹35K+",
        items:[isCorp?"Seasoned corporate host (MNC experience)":"Celebrity-style host","Full script coordination",isCorp?"Awards + trivia + live games":"Custom games & trivia","Pre-event rehearsal + run-of-show doc"],
        note:isCorp?"Professional MC who handles awards and crowd equally well":"Professional show-runner experience"},
    ];
  }

  if(type==="Lighting Setup") return [
    {label:"Essential",price:outdoor?"₹8K–14K":"₹5K–9K",
      items:["Warm ambient wash","Basic uplighting","Standard fixtures"],
      note:"Sets the mood without breaking budget"},
    {label:"Standard",price:outdoor?"₹15K–25K":"₹10K–18K",popular:true,
      items:[outdoor?"String lights + pathway lights":"Themed LED wash",tags.includes("neon")?"Coloured LED wash":"Warm uplighting","Spotlit key areas (cake, backdrop)"],
      note:"Full venue lighting transformation"},
    {label:"Premium",price:outdoor?"₹30K+":"₹22K+",
      items:["Moving head spotlights","Scene changes (dinner → dance)","Gobo / pattern projections","Lighting engineer on-site"],
      note:"Dynamic, show-quality lighting"},
  ];

  if(type==="Sound System") return [
    {label:"Essential",price:"₹5K–8K",
      items:[`${g>40?"Dual speaker":"Single PA"} system`,"Basic mic setup","Plug & play"],
      note:"Clear audio for speeches & music"},
    {label:"Standard",price:"₹10K–16K",popular:true,
      items:[`${large?"Multi-speaker line array":"4-speaker surround"}`,"2 wireless mics","Mixing board","On-call technician"],
      note:"Full venue sound coverage"},
    {label:"Premium",price:"₹20K+",
      items:["Pro PA system","4+ wireless mics","In-ear monitors","Dedicated sound engineer"],
      note:"Studio-quality sound"},
  ];

  if(type==="Balloon Artist") return [
    {label:"Essential",price:"₹4K–7K",
      items:["Entry balloon cluster","2–3 balloon bouquets","Matching colour palette"],
      note:"Cheerful, instant ambience"},
    {label:"Standard",price:"₹9K–16K",popular:true,
      items:["Balloon arch (entry or backdrop)","Table centrepiece balloons","Chrome or foil accents"],
      note:"Full balloon décor — most popular"},
    {label:"Premium",price:"₹20K+",
      items:["Organic balloon wall / cloud","Custom balloon sculptures","Double-stuffed foil centrepieces","Artist on-site 3+ hours"],
      note:"Statement organic balloon setup"},
  ];

  if(type==="Cake Artist") return scaleTiers([
    {label:"Essential",price:"₹2K–4K",
      items:[`${Math.max(1,Math.ceil(g/30))} kg themed cake`,"Fondant or buttercream","Custom message on top"],
      note:"Classic cake — done right"},
    {label:"Standard",price:"₹5K–10K",popular:true,
      items:["Multi-tier or sculpted cake","Matching theme colours","Figurines or custom topper","Extra cupcakes for guests"],
      note:"Showstopper cake — most popular"},
    {label:"Premium",price:"₹12K–25K",
      items:["Luxury custom cake","Hand-painted or sugar flowers","Multi-flavour tiers","Cake cutting service"],
      note:"Bespoke luxury cake piece"},
  ]);

  return [
    {label:"Essential",price:"Budget-friendly",items:["Basic service package","Standard setup"],note:"Gets the job done"},
    {label:"Standard",price:"Mid-range",popular:true,items:["Full service package","Customisation available","On-site support"],note:"Best value for most events"},
    {label:"Premium",price:"Full-service",items:["Premium setup","Dedicated coordinator","Priority booking"],note:"Top-tier experience"},
  ];
}

// Tendr's own learned price ranges — computed once (see scripts/ used to build
// src/data/packageCalibration.json) from ~240 real vendor prices researched across
// Delhi NCR, never shown to the customer with a vendor name or source attached. Each
// occasion+category combo with real data behind it gets its own calibrated range
// (e.g. Retirement Party's Decorator tiers are grounded in what retirement-party decor
// actually costs, not a generic one-size-fits-all guess); combos with no occasion-
// specific data fall back to the category's own real-data median (packageCalibration
// .json's "_default" entries) — still grounded in reality, just not occasion-tuned yet.
// This replaces showing a specific vendor's listing as if it were a live offer: the
// research becomes training signal for Tendr's own estimate, not a scraped quote.
function calibratedPrice(type, occasionName, tierLabel) {
  const calib = (occasionName && packageCalibration[occasionName]?.[type]) || packageCalibration._default[type];
  if (!calib) return null;
  if (tierLabel === "Essential") return collapseDegenerateRange(calib.essential);
  if (tierLabel === "Premium") return collapseDegenerateRange(calib.premium);
  return collapseDegenerateRange(blendStandardWithRealPricing(calib.standard, realCategoryPricingCache[type]));
}

// Nudges just the Standard tier's static research-based range toward the real, live
// average this category's vendors actually list/get paid (realCategoryPricingCache,
// populated from GET /event-plans/category-pricing) — same conservative ±25%-capped,
// sample-size-weighted blend already used for the overall event budget (see
// blendWithBenchmark in src/utils/priceEstimator.js). Essential/Premium stay purely
// research-based: the real data here is category-wide, not split by tier, so there's
// no honest way to nudge those two without guessing how real prices distribute
// across tiers. Returns the static string unchanged whenever there's no real data yet.
function blendStandardWithRealPricing(staticStr, real) {
  if (!real) return staticStr;
  const total = priceRangeOf(staticStr, 1);
  if (!total) return staticStr;
  const blended = blendWithBenchmark(total, real);
  return blended.adjusted ? formatPriceRangeK(blended.min, blended.max) : staticStr;
}

// Formats a raw {min,max} rupee range back into the "₹NK–MK" style every other
// calibrated price string already uses.
function formatPriceRangeK(min, max) {
  const toK = (n) => {
    const k = n / 1000;
    return `₹${k >= 10 ? Math.round(k) : Math.round(k * 10) / 10}K`;
  };
  return min === max ? toK(min) : `${toK(min)}–${toK(max)}`;
}

// A researched calibration pair can land with identical low/high bounds when
// only one or two real vendor prices were found for that occasion+category
// combo (see packageCalibration.json's "n" field) — shown as e.g. "₹2.5K–2.5K"
// otherwise, which reads as a display bug rather than what it actually is: a
// single real price point. Collapses only when both bounds truly match, so a
// genuine range (even a narrow one) is never altered.
function collapseDegenerateRange(priceStr) {
  if (!priceStr) return priceStr;
  const m = priceStr.match(/^(₹[\d.,]+K?)[–-](₹?[\d.,]+K?)$/);
  if (!m) return priceStr;
  const left = m[1];
  const right = m[2].startsWith("₹") ? m[2] : `₹${m[2]}`;
  return left === right ? left : priceStr;
}

// Tendr's own learned "what's included" bullets — see src/data/packageContentCalibration
// .json's header for how these were written (synthesized from real low/mid/high-price
// vendor includes text per category, never a direct quote of any one vendor). Category-
// level only, not per-occasion — unlike price, there isn't yet enough real data per
// occasion to rewrite this reliably at that granularity. Falls back to
// getVendorPackagesRaw's original hand-written items when a category has no calibrated
// content (shouldn't happen for the 14 ALL_VENDORS categories, but keeps non-vendor
// package types like Gift Hamper working unchanged).
function calibratedItems(type, tierLabel) {
  const calib = packageContentCalibration[type];
  if (!calib) return null;
  if (tierLabel === "Essential") return calib.essential;
  if (tierLabel === "Premium") return calib.premium;
  return calib.standard;
}

// These categories' getVendorPackagesRaw items include a venue-type/theme/age-group
// conditional bullet (e.g. Decorator: "String lights overhead" outdoor vs. "Balloon
// ceiling" indoor; DJ: a theme-matched playlist line) — real data has no venue/theme
// tagging to learn that dimension from yet, so swapping items wholesale for the learned
// category-level list would silently drop that situational accuracy. Instead, for just
// these categories, the raw (situation-aware) items are kept and the learned content is
// layered in alongside them, deduped — real-pattern content AND venue/theme accuracy,
// rather than picking one. Every other category has no such conditional, so the learned
// list replaces the raw one outright with no loss.
const CATEGORIES_WITH_SITUATIONAL_ITEMS = new Set([
  "Decorator", "Caterer", "DJ", "Florist", "Entertainer", "Live Band", "Lighting Setup", "Sound System",
]);

// Occasion-specific enrichment: real occasion-tailored vendor packages (research
// passes 2026-11-26/27 — see packageContentCalibration.json's per-category
// "_xEnrichment" blocks) add a couple of genuinely sourced extra bullets when this
// occasion, theme, age group or guest count matches one of those real examples — on
// top of, never instead of, a category's base items. Started with Decorator, now
// also covers Caterer, DJ and Photographer (the categories with enough real
// occasion-tagged package evidence to go beyond a flat category-level description).
// Shared by getVendorPackages (every generic category) and the two bespoke builders,
// getCateringOptions and getDecorOptions, which have their own tier shapes and so
// can't just call getVendorPackages directly.
const ENRICHMENT_KEY_BY_CATEGORY = {
  "Decorator": "_decoratorEnrichment",
  "Caterer": "_catererEnrichment",
  "DJ": "_djEnrichment",
  "Photographer": "_photographerEnrichment",
  "Sound System": "_soundSystemEnrichment",
  "Lighting Setup": "_lightingSetupEnrichment",
  "Live Band": "_liveBandEnrichment",
  "Cake Artist": "_cakeArtistEnrichment",
  "Balloon Artist": "_balloonArtistEnrichment",
  "Videographer": "_videographerEnrichment",
  "Entertainer": "_entertainerEnrichment",
  "Florist": "_floristEnrichment",
  "Photo Booth": "_photoBoothEnrichment",
  "Emcee / Host": "_emceeHostEnrichment",
};
function getEnrichmentExtras(type, opts={}) {
  const enrichment = packageContentCalibration[ENRICHMENT_KEY_BY_CATEGORY[type]];
  const extraItems = [];
  if (!enrichment) return extraItems;

  const byOccasion = opts.occasionName && enrichment.byOccasion[opts.occasionName];
  if (byOccasion) extraItems.push(...byOccasion);
  const tagsStr = (opts.theme?.tags || []).join(" ").toLowerCase();
  const isOutdoor = (opts.venueType || "").toLowerCase().match(/garden|outdoor|farmhouse|rooftop|terrace/);
  Object.entries(enrichment.byTag || {}).forEach(([tag, extra]) => {
    if ((tag === "outdoor" && isOutdoor) || tagsStr.includes(tag)) extraItems.push(...extra);
  });
  // Age-group-specific content: real vendor package differences by crowd age
  // (research pass 2026-11-27) — currently Caterer (kids/teens/seniors menu splits,
  // corroborated by 2-3 independent caterers each) and Entertainer (kids-format magic
  // show, corroborated by 3 independent performers). Additive on top of the existing
  // hasKids-only raw hardcoded split, never a replacement. No "adults" key — the
  // mechanism only fires on a tag's presence, and the non-kids case is already covered
  // by the raw items; teens/seniors Entertainer content was researched but came back
  // with no distinct confirmed format, so no entry was added there.
  const ag = opts.ageGroups || [];
  const ageFlags = { kids: ag.includes("Kids") || ag.includes("Toddlers"), teens: ag.includes("Teens"), seniors: ag.includes("Seniors") };
  Object.entries(enrichment.byAgeGroup || {}).forEach(([key, extra]) => {
    if (ageFlags[key]) extraItems.push(...extra);
  });
  // Guest-count-scaled content: real vendor package families where what's included
  // genuinely changes with headcount (research pass 2026-11-27), not just price.
  // Only applied when the customer's actual guest count falls INSIDE a real stated
  // band — never interpolated/extrapolated between bands, per the source's own
  // caution. Gated to a specific occasion when the source data was occasion-locked
  // (e.g. Decorator's Little Celebrations data is Birthday-Party-only); null means
  // the real package family wasn't occasion-specific. A band can also be gated to
  // indoor/outdoor (DJ's Book My Balloons line publishes different capacities per
  // venue for the same tier) — reuses the same outdoor-venue detection as byTag.
  const gb = enrichment.byGuestBand;
  if (gb && (gb.occasion == null || gb.occasion === opts.occasionName)) {
    const guestCount = Number(opts.guests) || 0;
    const band = gb.bands.find(b =>
      (b.minGuests == null || guestCount >= b.minGuests) &&
      (b.maxGuests == null || guestCount <= b.maxGuests) &&
      (b.venue == null || (b.venue === "outdoor") === !!isOutdoor)
    );
    if (band) extraItems.push(...band.items);
  }
  return extraItems;
}

/* ── vendor packages (3 tiers), with Tendr's own learned pricing + inclusion lists
   applied on top of getVendorPackagesRaw's labels/notes. This is the function every
   call site uses. ── */
function getVendorPackages(type, opts={}) {
  const tiers = getVendorPackagesRaw(type, opts);
  const g = opts.guests || 20;
  const sizeFactor = g > 150 ? 1.6 : g > 50 ? 1.25 : 1;
  const scalePriceStr = (str) => (!str || sizeFactor === 1) ? str :
    str.replace(/(\d+(?:\.\d+)?)K/g, (_m, n) => `${Math.round(parseFloat(n) * sizeFactor)}K`);
  const extraItems = getEnrichmentExtras(type, opts);

  return tiers.map((t) => {
    const learnedPrice = calibratedPrice(type, opts.occasionName, t.label);
    const learnedItems = calibratedItems(type, t.label);
    let items = t.items;
    if (learnedItems) {
      items = CATEGORIES_WITH_SITUATIONAL_ITEMS.has(type)
        ? [...new Set([...learnedItems, ...t.items])]
        : learnedItems;
    }
    // Only the Premium tier gets the extra real theme/occasion bullets — that's the
    // tier meant to show the fullest, most specific picture; Essential/Standard stay
    // concise.
    if (extraItems.length && t.label === "Premium") {
      items = [...new Set([...items, ...extraItems])];
    }
    return {
      ...t,
      price: learnedPrice ? scalePriceStr(learnedPrice) : t.price,
      items,
    };
  });
}

/* ── build WhatsApp Baat Karo message ── */
function buildBaatKaroMsg(occasion, {guests, date, city, venueType, theme, vendors, vendorPackages, budget, selectedActivities=[], customActivities=[]}) {
  const pkgNames=["Essential","Standard","Premium"];
  const vLines=vendors.filter(v=>ALL_VENDORS.includes(v)).map(v=>{
    const pi=vendorPackages[v];
    if(pi==="custom") return `• ${v} — Custom`;
    return `• ${v}${typeof pi==="number"?` — ${pkgNames[pi]}`:""}`;
  });
  const customLines=vendors.filter(v=>!ALL_VENDORS.includes(v)).map(v=>`• ${v}`);
  const allLines=[...vLines,...customLines].join("\n");
  const allActItems=[
    ...selectedActivities.map(id=>{const a=ALL_ACTIVITY_ITEMS.find(x=>x.id===id);return a?`• ${a.name}`:`• ${id}`;}),
    ...(customActivities||[]).map(a=>`• ${a} (custom)`),
  ];
  const actLines=allActItems.length?allActItems.join("\n"):null;
  const dateStr=date?new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"}):"";
  const parts=[
    `Hi Tendr! I've planned a ${occasion.name} and need help booking.`,
    "",
    `Guests: ${guests}`,
    dateStr?`Date: ${dateStr}`:null,
    (city||venueType)?`Location: ${[city,venueType].filter(Boolean).join(" - ")}`:null,
    theme?`Theme: ${theme.name}`:null,
    budget?`Budget: Rs ${Number(budget).toLocaleString("en-IN")}`:null,
    allLines?`\n*Services I need:*\n${allLines}`:null,
    actLines?`\n*Fun activities:*\n${actLines}`:null,
    "\nCan you help me book these?",
  ].filter(x=>x!==null).join("\n");
  return `https://wa.me/919211668427?text=${encodeURIComponent(parts)}`;
}

/* ── "Your event, start to end" — a short narrative walkthrough for the Final
   Plan's first page, built from what's actually been selected (never invented).
   Not a timestamped itinerary (that's a separate section later in the plan) —
   this is the emotional arc: arrival → setting → celebration → send-off. ── */
function buildEventJourney(occasion, {celebrantName="", guests=20, venueType="", city="", theme=null, decorFocusAreas=[], customDecor={}, selectedEntryExperiences=[], vendors=[], cateringType="", cakeType="", customCatering={}, selectedActivities=[], customActivities=[], gifts=[]}={}) {
  const who = celebrantName || null;
  const venueClause = venueType ? ` at your ${venueType.toLowerCase()}` : "";
  const hasPhotographer = vendors.includes("Photographer") || vendors.includes("Videographer");
  const beats = [];

  // 1. Arrival — names the actual entry experience, kept to one short sentence
  const entry = selectedEntryExperiences[0] ? getEntryExperienceById(selectedEntryExperiences[0]) : null;
  const photoClause = hasPhotographer ? " Your photographer catches it all." : "";
  beats.push({
    icon: "door", title: "Guests Arrive",
    text: entry
      ? `A warm welcome with ${entry.title.toLowerCase()}, setting the mood the moment guests step in.${photoClause}`
      : `Guests arrive${venueClause}, stepping right into ${who?`${who}'s`:"the"} celebration mood.${photoClause}`,
  });

  // 2. The setting — names the actual decor items chosen, in one short line
  const areaNames = decorFocusAreas.map(id=>DECOR_FOCUS_AREAS[id]?.name).filter(Boolean);
  const decorItems = Object.values(customDecor||{}).flat().filter(Boolean);
  let settingText;
  if (decorItems.length) {
    const itemsStr = decorItems.slice(0,2).join(" and ").toLowerCase();
    settingText = theme ? `A ${theme.name} look comes alive with ${itemsStr}.` : `${areaNames[0]||"The venue"} comes alive with ${itemsStr}.`;
  } else if (theme) settingText = `A ${theme.name} theme runs through the décor, setting the tone.`;
  else if (areaNames.length) settingText = `${areaNames[0]} is styled for the occasion, giving the space its character.`;
  else settingText = `The venue gets a beautiful ${occasion.name.toLowerCase()} makeover with décor and lighting.`;
  beats.push({ icon: "palette", title: "The Setting", text: settingText });

  // 3. Food + entertainment — combined into one short "what happens" beat
  const hasCaterer = vendors.includes("Caterer");
  const entertainers = vendors.filter(v => ["DJ","Live Band","Band","Entertainer","Emcee / Host","Anchor"].includes(v));
  const allActivities = [...selectedActivities, ...customActivities].filter(Boolean);
  const hasFun = entertainers.length>0 || allActivities.length>0;
  let celebrationText;
  if (hasCaterer && hasFun) celebrationText = `Guests enjoy${cateringType?` ${cateringType.toLowerCase()}`:" delicious food"}, music and fun activities.`;
  else if (hasCaterer) celebrationText = `Guests settle in for${cateringType?` ${cateringType.toLowerCase()}`:" a spread"} crafted for the day.${cakeType?` ${cakeType} rounds it off.`:""}`;
  else if (hasFun) celebrationText = `${entertainers[0]||"Entertainment"} and fun activities keep the energy up all evening.`;
  else celebrationText = `The celebration settles into its own easy, happy rhythm.`;
  beats.push({ icon: "music", title: "The Celebration", text: celebrationText });

  // 4. Send-off — names the actual gifts, in one short line
  const giftText = gifts.length
    ? `Guests leave with ${gifts.length>1?"thoughtful gifts":String(gifts[0]).toLowerCase()} and wonderful memories.`
    : `Guests head home with the day's memories — nothing more needed.`;
  beats.push({ icon: "gift", title: "The Send-Off", text: giftText });

  return beats;
}

// Mirrors buildEventJourney's shape (icon/title/text beats) but narrates the LEAD-UP instead
// of the day itself — what's still open, what Tendr does vs what the customer still decides,
// and how the final week actually goes. Built from the same timeline/gap data already used
// elsewhere (the "Make it even better" tips, buildTimeline's phases) so it stays consistent
// with the rest of the page instead of inventing a second source of truth.
function buildPreparationJourney(occasion, {timeline=null, vendors=[], date="", budget=null, city="", selectedEntryExperiences=[], entryExperiencesSkipped=false, selectedActivities=[], customActivities=[], gifts=[]}={}) {
  const beats = [];

  // 1. What's still open — same gap conditions as the Recommendations tips, kept to one short line
  const gaps = [];
  if (!date) gaps.push("a date");
  if (!budget || Number(budget)<=0) gaps.push("a budget");
  if (!city.trim()) gaps.push("your city");
  if (vendors.length < 2) gaps.push("core vendors");
  if (selectedEntryExperiences.length===0 && !entryExperiencesSkipped) gaps.push("an entry experience");
  if (selectedActivities.length===0 && customActivities.length===0) gaps.push("entertainment");
  if (gifts.length===0) gaps.push("return gifts");
  beats.push({
    num: 1, title: "Right Now",
    text: gaps.length
      ? `${gaps.length} thing${gaps.length>1?"s":""} still open — ${gaps.slice(0,2).join(", ")}${gaps.length>2?" & more":""}. No rush, but earlier is better.`
      : `Everything that matters is already set. From here it's just confirmations and the countdown.`,
  });

  // 2. What Tendr handles — reassurance, grounded in the vendors actually chosen
  beats.push({
    num: 2, title: "Tendr Coordinates",
    text: vendors.length>0
      ? `Your coordinator confirms availability with ${vendors.slice(0,2).join(", ")}${vendors.length>2?" & more":""}, in writing.`
      : `Your coordinator confirms vendor availability and gets every confirmation in writing.`,
  });

  // 3. What's still on the customer — the genuinely personal calls, by category
  const onYouParts = [];
  if (vendors.includes("Caterer")) onYouParts.push("final menu & headcount");
  if (vendors.includes("Decorator")) onYouParts.push("décor sign-off");
  if (gifts.length>0) onYouParts.push("gift quantities");
  if (!onYouParts.length) onYouParts.push("final headcount & preferences");
  beats.push({
    num: 3, title: "Your Approval",
    text: `You approve ${onYouParts.slice(0,2).join(" & ").toLowerCase()}${onYouParts.length>2?" & more":""} — the fun part.`,
  });

  // 4. The final stretch — the same buildTimeline() phases, compressed to one line
  if (timeline?.phases?.length) {
    const weekOut = timeline.phases.find(p => p.when === "1 week out");
    const dayBefore = timeline.phases.find(p => p.when === "Day before");
    const soonest = weekOut || dayBefore;
    beats.push({ num: 4, title: "Final Prep", text: soonest ? `By ${soonest.date}, vendors get final instructions and everything's prepped.` : "Vendors get final instructions and everything is prepped ahead of time." });
  } else {
    beats.push({ num: 4, title: "Final Prep", text: "Once a date is set, this fills in with your exact countdown." });
  }

  // 5. Bridge to the day itself
  beats.push({ num: 5, title: "Celebration Day", text: "Everything comes together. Enjoy your celebration!" });

  return beats;
}

// Used only by the "Tendr wishes you" reveal page (step 7). Writes ONE short, warm
// paragraph (~60-100 words) like a person describing the celebration face to face —
// simple everyday words, describes what the customer will actually SEE, and only
// credits services that are genuinely selected (never implies an unselected one is
// booked). No numbers, no completeness scoring, no budget commentary — that's what
// the rest of the plan is for; this page is just the picture of the day.
// Plain-English paragraph describing how the decor will look, built from
// whatever the customer has chosen so far (custom items > theme > focus
// areas > occasion default theme > generic fallback). Single source of
// truth shared by the reveal page (buildEventSummary), the Build step's
// Decorator builder, the final "Your Plan" screen (buildPlanGroups) and the
// downloaded PDF — so the same selections never produce different wording.
function buildDecorParagraph(occasion, {decorFocusAreas=[], customDecor={}, theme=null, celebrantName=""}={}) {
  const who=celebrantName?`${celebrantName}'s`:"your";
  const items=Object.values(customDecor||{}).flat().filter(Boolean);
  const areaNames=decorFocusAreas.map(id=>DECOR_FOCUS_AREAS[id]?.name).filter(Boolean);
  const defaultTheme=(occasion.decorThemes||[])[0]||null;
  if(items.length){
    return `Your decorator will bring together ${items.slice(0,5).join(", ").toLowerCase()}${items.length>5?", and more":""} for a cohesive, festive look built around what you picked.`;
  }
  if(theme){
    return `We're leaning toward a ${theme.name} look for ${who} ${occasion.name.toLowerCase()}.${theme.desc?` ${theme.desc}`:""}${theme.tags?.length?` Expect ${theme.tags.slice(0,3).join(", ").toLowerCase()} tones carried through the backdrop, table styling and little details around the space.`:""}`;
  }
  if(areaNames.length){
    return `We'll style ${areaNames.join(" and ").toLowerCase()} specifically for ${who} ${occasion.name.toLowerCase()} — a palette, props and lighting chosen to fit the occasion, so the space feels intentional the moment guests walk in.`;
  }
  if(defaultTheme){
    return `Our suggested starting point is a ${defaultTheme.name} look. ${defaultTheme.desc} You can change this to any other theme before you finalise your plan.`;
  }
  return `Expect a warm, festive setup — balloons, a themed backdrop, table styling and thoughtful little touches carried through the space, tailored once you pick a theme or specific decor items.`;
}

function buildEventSummary(occasion, {celebrantName="", guests=20, date="", city="", venueType="", theme=null, vendors=[], decorFocusAreas=[], customDecor={}, selectedActivities=[], customActivities=[], gifts=[]}={}) {
  const who=celebrantName?`${celebrantName}'s`:"your";
  const guestStr=guests===1?"1 guest":`${guests} guests`;
  const dateStr=date?new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"long"}):null;
  const locationStr=[city,venueType].filter(Boolean).join(", ");
  const opener=`You're planning ${who} ${occasion.name.toLowerCase()} for ${guestStr}${dateStr?` on ${dateStr}`:""}${locationStr?` in ${locationStr}`:""}.`;

  // Decor is the single most visual part of the plan, so it gets a real, specific
  // description — a standalone elaborated paragraph (`decorDetail`), not a stock
  // theme photo — instead of a generic line, even when the customer hasn't
  // explicitly picked a theme or decor items yet
  // (the quick-plan path never asks). Priority: customDecor items > chosen theme >
  // decor focus areas > occasion's own curated decorThemes[0] as a concrete default
  // — never the old flat "pretty decorations and a warm, festive setup" fallback.
  let decorSentence=null;
  let decorDetail=null; // a fuller, standalone paragraph about the décor specifically — shown in
                         // its own section on the reveal page instead of a stock photo
  if(vendors.includes("Decorator")){
    const items=Object.values(customDecor||{}).flat().filter(Boolean);
    const areaNames=decorFocusAreas.map(id=>DECOR_FOCUS_AREAS[id]?.name).filter(Boolean);
    const defaultTheme=(occasion.decorThemes||[])[0]||null;
    if(items.length){
      decorSentence=`a beautiful setup with ${items.slice(0,2).join(" and ").toLowerCase()}`;
    } else if(theme){
      decorSentence=`a ${theme.name} look${theme.desc?` — ${theme.desc.charAt(0).toLowerCase()}${theme.desc.slice(1).replace(/\.$/,"")}`:""}`;
    } else if(areaNames.length){
      decorSentence=`${areaNames[0].toLowerCase()} styled just for the day`;
    } else if(defaultTheme){
      decorSentence=`a ${defaultTheme.name} look — ${defaultTheme.desc.charAt(0).toLowerCase()}${defaultTheme.desc.slice(1).replace(/\.$/,"")}`;
    } else {
      decorSentence=`pretty decorations and a warm, festive setup`;
    }
    decorDetail=buildDecorParagraph(occasion,{decorFocusAreas,customDecor,theme,celebrantName});
  }

  // What they'll actually see — only from what's genuinely selected so far.
  const seeParts=[];
  if(decorSentence) seeParts.push(decorSentence);
  if(vendors.includes("Caterer")) seeParts.push(`tasty food for everyone to enjoy`);
  if(vendors.includes("Photographer")||vendors.includes("Videographer")) seeParts.push(`someone capturing all the special moments`);
  const entertain=vendors.filter(v=>["DJ","Live Band","Entertainer","Emcee / Host"].includes(v));
  if(entertain.length||selectedActivities.length||customActivities.length) seeParts.push(`music and fun to keep everyone smiling`);
  if(gifts.length>0) seeParts.push(`lovely little gifts for your guests to take home`);

  const seeSentence=seeParts.length
    ? `Imagine ${seeParts.slice(0,3).join(", ")}.`
    : `We'll help you fill in the little details that make a day feel special.`;

  const whyGood=vendors.length>0
    ? `These little touches will help make the celebration feel warm, happy and truly special.`
    : `Even the simple things, done with care, can make a celebration feel truly special.`;

  const summary=`${opener} ${seeSentence} ${whyGood} It will be a lovely day to spend with your loved ones and create beautiful memories!`;
  return { summary, decorDetail };
}

/* ── build plain-text plan for in-app chat ── */
function buildPlanText(occasion, {guests, date, city, venueType, theme, vendors, vendorPackages, budget, ageGroups=[], selectedActivities=[], customActivities=[], customCatering={}, customDecor={}, celebrantName="", gifts=[], giftQuantities={}, selectedEntryExperiences=[], ghProducts=[]}) {
  const vLines = vendors.filter(v => ALL_VENDORS.includes(v)).map(v => {
    const pi = vendorPackages[v];
    // Decorator shows a location -> items breakdown (Entrance, Stage &
    // Backdrop, etc.) whenever focus areas are set — whether the package is
    // "Custom" or a real package index (e.g. auto-filled by Quick Plan) —
    // instead of only when the customer went through the custom-setup flow.
    if (v === "Decorator") {
      const areaEntries = Object.entries(customDecor).filter(([,arr])=>arr?.length);
      if (areaEntries.length) {
        const items = areaEntries.map(([cat,arr])=>`    ${DECOR_FOCUS_AREAS[cat]?.name||cat}: ${arr.join(", ")}`).join("\n");
        const pkg = typeof pi === "number" ? getVendorPackagesWithReal(v, occasion.name, {guests, venueType, theme, ageGroups})[pi] : null;
        const header = pkg ? `• Decorator — ${pkg.label} (${pkg.price})` : "• Decorator — Custom setup";
        return `${header}\n${items}`;
      }
    }
    if (pi === undefined) return `• ${v} — no package selected`;
    if (pi === "custom") {
      if (v === "Caterer") {
        const cui = CUISINES.find(c=>c.id===customCatering.cuisine)?.label||"";
        const dishes = Object.entries(customCatering.dishes||{}).filter(([,arr])=>arr.length).map(([cat,arr])=>`    ${cat}: ${arr.join(", ")}`).join("\n");
        return `• Caterer — Custom menu${cui?` (${cui})`:""}${dishes?"\n"+dishes:""}`;
      }
      if (v === "Decorator") return "• Decorator — Custom setup";
      return `• ${v} — Custom`;
    }
    const pkg = getVendorPackagesWithReal(v, occasion.name, {guests, venueType, theme, ageGroups})[pi];
    if (!pkg) return `• ${v}`;
    const itemsList = pkg.items.map(it => `    - ${it}`).join("\n");
    return `• ${v} — ${pkg.label} (${pkg.price})\n${itemsList}\n    "${pkg.note}"`;
  });
  const customLines = vendors.filter(v => !ALL_VENDORS.includes(v)).map(v => `• ${v}`);
  const allLines = [...vLines, ...customLines].join("\n\n");
  const allActItemsText=[
    ...selectedActivities.map(id=>{const a=ALL_ACTIVITY_ITEMS.find(x=>x.id===id);return a?`• ${a.name} (${a.price})`:`• ${id}`;}),
    ...(customActivities||[]).map(a=>`• ${a}`),
  ];
  const actLines = allActItemsText.length
    ? "\nFun activities:\n"+allActItemsText.join("\n")
    : null;
  const giftLines = gifts.length
    ? "\nGifts:\n"+gifts.map(name=>{
        const g=findGiftDetails(name,ghProducts,occasion);
        const qty=giftQuantities[name]>1?` ×${giftQuantities[name]}`:"";
        return g?`• ${g.name}${qty} (${g.price})`:`• ${name}${qty}`;
      }).join("\n")
    : null;
  const entryExpLines = selectedEntryExperiences.length
    ? "\nEntry Experience:\n"+selectedEntryExperiences.map(id=>{
        const e=getEntryExperienceById(id);
        return e?`• ${e.title} (${e.priceDisplay})`:`• ${id}`;
      }).join("\n")
    : null;
  const dateStr = date ? new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"}) : "";
  return [
    `Hi Tendr Team! Here's my ${celebrantName?`${celebrantName}'s `:``}${occasion.name} plan — please help me book:`,
    "",
    `👥 Guests: ${guests}`,
    dateStr ? `📅 Date: ${dateStr}` : null,
    (city||venueType) ? `📍 ${[city,venueType].filter(Boolean).join(" · ")}` : null,
    theme ? `🎨 Theme: ${theme.name}` : null,
    budget ? `💰 Budget: ₹${Number(budget).toLocaleString("en-IN")}` : null,
    allLines ? `\nServices needed:\n\n${allLines}` : null,
    entryExpLines,
    actLines,
    giftLines,
    "\nCan you help me book these?",
  ].filter(x => x !== null).join("\n");
}

/* ── timeline ── */
function buildTimeline(dateStr, vendors) {
  if(!dateStr) return null;
  const event=new Date(dateStr+"T00:00:00");
  const today=new Date(); today.setHours(0,0,0,0);
  const days=Math.round((event-today)/86400000);
  if(days<0) return null;
  const fmt=d=>d.toLocaleDateString("en-IN",{day:"numeric",month:"short"});
  const offset=n=>{const d=new Date(event);d.setDate(d.getDate()+n);return d;};
  const phases=[];
  const needsCaterer=!vendors||vendors.includes("Caterer");
  const needsDecor=!vendors||vendors.includes("Decorator");
  const firstTask=needsDecor&&needsCaterer?"Book your decorator & caterer first":"Book decorator now";
  const rightNow=days>=30
    ? [firstTask,"Lock the venue","Draft your guest list"]
    : days>=7
    ? ["Call vendors today — urgently","Confirm caterer & menu","Finalise headcount"]
    : ["Arrange whatever you can now","Call vendors immediately"];
  const urgentLabel=days>=7?"Right now":"Urgent — right now";
  phases.push({when:urgentLabel,date:null,tasks:rightNow});
  if(days>=21) phases.push({when:"3 weeks out",date:fmt(offset(-21)),tasks:["Send invitations","Order the cake","Share final menu with caterer"]});
  if(days>=14) phases.push({when:"2 weeks out",date:fmt(offset(-14)),tasks:["Confirm final headcount","Finalise entertainment","Order any printed items"]});
  if(days>=7)  phases.push({when:"1 week out",date:fmt(offset(-7)),tasks:["All vendor confirmations in writing","Buy remaining décor supplies","Create the day-of schedule"]});
  if(days>=1)  phases.push({when:"Day before",date:fmt(offset(-1)),tasks:["Venue setup (if allowed)","Charge all cameras & phones","Confirm all delivery times"]});
  phases.push({when:"🎉 Party day",date:fmt(event),tasks:["Brief your helpers on roles","Welcome guests warmly","Take lots of candid photos"]});
  return {days,phases};
}

// Shared helper: the real-or-synthetic guest-scaled estimated cost of one vendor
// category's chosen (or, when none is chosen yet, its default Standard/popular)
// package tier. buildBudgetSplit (real budget-pie slices) and getSmartVendors
// (real budget-affordability selection) both need to turn "which categories"
// into "how much," using whatever pricing data — real or synthetic —
// getVendorPackagesWithReal already resolves for this occasion+category.
function estimateCategoryCost(category, occasionName, opts, tierIndex) {
  const pkgs = getVendorPackagesWithReal(category, occasionName, opts);
  if (!pkgs?.length) return null;
  const pkg = typeof tierIndex === "number" ? pkgs[tierIndex] : (pkgs.find(p=>p.popular) || pkgs[1] || pkgs[0]);
  if (!pkg) return null;
  return approxCost(pkg.price, opts?.guests || 20);
}

/* ── budget split — recalculates based on selected vendors. Each bucket's slice
   is the REAL guest-scaled estimated cost of its selected categories once at
   least one of them has an actual package tier chosen (estimateCategoryCost
   reads whatever real-or-synthetic pricing exists for this occasion+category
   right now, falling back to that category's popular/Standard tier when no
   tier index was ever recorded — never silently dropped); a bucket with no
   priced category yet falls back to the original 28/32/14/12/8/6% historical
   weight (converted to the same rupee scale so it blends cleanly with the real
   buckets next to it). This upgrades bucket-by-bucket as the customer picks
   tiers and as more research gets imported, and is byte-for-byte identical to
   the old fixed split before anything's selected/priced — no regression for a
   plan that hasn't gotten that far yet.
   When no category in a bucket is priced yet, the fallback is real data when
   it exists: opts.realBudgetShare (from GET /quick-plan/insights — averaged
   from paid plans for this occasion with an admin-confirmed category
   breakdown, see markEventPlanPayment.js) overrides that bucket's static
   priorW guess once enough real samples exist; otherwise priorW is unchanged.
   Entrance experiences, booked fun activities, and gifts are real, already-
   known costs too (see computeEntryExperienceSpend/computeGiftSpend) — folded
   into Entertainment and Miscellaneous respectively so the total this
   function returns actually reconciles with what the plan summary and PDF
   show for those sections, instead of silently excluding them. ── */
function buildBudgetSplit(total, vendors=[], vendorPackages={}, opts={}) {
  const n=Number(total);
  if(!n||n<=0) return null;
  const anySelected = vendors.length > 0;
  const mainVendors = vendors.filter(v=>ALL_VENDORS.includes(v));
  const {
    selectedEntryExperiences=[], selectedActivities=[], customActivities=[],
    gifts=[], giftQuantities={}, ghProducts=[], occasion=null, guests, realBudgetShare=null,
  } = opts;
  // priorW below (28/32/14/12/8%, +6% folded into Miscellaneous) is still an unsourced
  // historical guess, confirmed by Tendr_Budget_Split_Calibration_Research.pdf (desk
  // audit, 20 Dec 2026): 17 occasions checked, 0 scored High/Medium, 14 Partial, 3
  // Not-found — no public source gives a complete, reconciled six-bucket allocation for
  // any exact Tendr occasion. Explicit conclusion: "no production weights should be
  // changed" from this audit. Don't re-import its Partial-confidence per-occasion
  // percentages (e.g. Birthday 12/35/7/8%) — they're unreconciled single-scenario
  // observations, not a defensible replacement. The real fix is realBudgetShare below
  // (live, reconciled data from paid plans), which this audit itself recommends over
  // any further desk research.
  const BUCKETS=[
    {label:"Décor & Setup",  color:"#C47A2E", cats:["Decorator","Florist","Lighting Setup","Balloon Artist"],           priorW:28},
    {label:"Catering",       color:"#D4A848", cats:["Caterer"],                                                         priorW:32},
    {label:"Photography",    color:"#B8956A", cats:["Photographer","Videographer"],                                    priorW:14},
    {label:"Entertainment",  color:"rgba(107, 58, 31, 0.7)", cats:["DJ","Live Band","Entertainer","Photo Booth","Emcee / Host","Sound System"], priorW:12},
    {label:"Cake & Sweets",  color:"#8B6545", cats:["Cake Artist"],                                                     priorW:8},
  ];
  const weighted=BUCKETS.map(b=>{
    const sel=b.cats.filter(c=>mainVendors.includes(c));
    let extra=0;
    if(b.label==="Entertainment"){
      extra += computeEntryExperienceSpend(selectedEntryExperiences) || 0;
      extra += [...selectedActivities,...customActivities].filter(Boolean).reduce((sum,id)=>{
        const a=ALL_ACTIVITY_ITEMS.find(x=>x.id===id);
        return sum+(a?(a.priceValue||0):0);
      },0);
    }
    if(anySelected && !sel.length && !extra) return null;
    let realCost=extra, pricedCount=extra?1:0;
    sel.forEach(c=>{
      const pi=vendorPackages[c];
      const cost=estimateCategoryCost(c, opts.occasionName, opts, typeof pi==="number"?pi:undefined);
      if(cost!=null){ realCost+=cost; pricedCount++; }
    });
    const fallbackW=realBudgetShare?.[b.label]!=null?realBudgetShare[b.label]*100:b.priorW;
    const cost=pricedCount>0?realCost:n*fallbackW/100;
    return {label:b.label,color:b.color,cost};
  }).filter(Boolean);
  const giftSpend = gifts.reduce((sum,name)=>{
    const g=findGiftDetails(name, ghProducts, occasion);
    const unit=g?(approxCost(g.price,guests||20)||0):0;
    return sum+unit*(giftQuantities[name]||1);
  },0);
  weighted.push({label:"Miscellaneous",color:"#6B3A1F",cost: giftSpend>0 ? giftSpend : n*6/100});
  const costSum=weighted.reduce((s,c)=>s+c.cost,0);
  if(!costSum) return null;
  return weighted.map(c=>({...c,pct:Math.round(c.cost*100/costSum),amt:Math.round(n*c.cost/costSum)}));
}

/* ── gift personalization score ── */
function scoreGift(g, {theme, ageGroups=[], budget=null, guests=20, occasionId=null, realGiftBudgetShare=null}) {
  let sc=0, reason=null;
  const text=[g.name,g.desc||""].join(" ").toLowerCase();

  // Occasion-appropriateness — a gift can fit the budget/theme/age scoring below perfectly
  // and still be the wrong kind of gift for the occasion (a "Corporate Gifts"-category
  // hamper winning a baby shower just because nothing else scored higher). Checked against
  // the real backend catalog category, not just this scorer's own keyword text.
  // Narrowed per real Delhi NCR vendor evidence (Tendr_Gift_Hamper_Occasion_Fit_Delhi_NCR.pdf,
  // merged 2026-12-18): a blanket "corporate"-category penalty was rejected — vendors
  // routinely file legitimate maternity/paternity/baby-shower hampers under their own
  // "corporate gifting" catalogue page (e.g. Wrapping Happiness, Ferocrafte), so that alone
  // isn't evidence of a mismatch. Only suppress when the category text itself reads as an
  // adult office stationery/branding item, not a baby-relevant one.
  const catText=(g.product?.category||g.desc||"").toLowerCase();
  const KID_FOCUSED_OCCASIONS=["baby-shower","first-birthday","naming-ceremony","newborn-welcome"];
  const OFFICE_STATIONERY_PATTERN=/diary|planner|pen set|desk organi[sz]er|branding|stationery/i;
  if(occasionId && KID_FOCUSED_OCCASIONS.includes(occasionId) && OFFICE_STATIONERY_PATTERN.test(catText)) sc-=6;
  if(occasionId==="office-party" && /baby|newborn|kid|child/i.test(catText)) sc-=4;

  // Gift-category-occasion fit — additive only, per Tendr_Delhi_NCR_Gifting_Research.pdf
  // (merged 2 Jan 2027): High/Medium findings give a positive boost when this gift's
  // category matches what's actually given for this occasion; Partial/Not-found rows
  // were excluded from the merge per the research's own instruction ("no ranking boost"),
  // so absence of a match here is neutral, never a penalty. "Gift hampers" itself is
  // deliberately left out of every occasion's list below — nearly all of ghProducts are
  // hampers, so matching on the format would boost almost everything uniformly instead of
  // differentiating (the research's own "no hamper double-counting" guardrail: score the
  // components, not the format). Preserves the existing KID_FOCUSED_OCCASIONS/
  // OFFICE_STATIONERY_PATTERN and GIFT_BUDGET_SHARE_BY_OCCASION rules verbatim, per the
  // research's explicit "budget preservation" note that no existing calibration was found
  // to replace.
  const GIFT_CATEGORY_PATTERNS={
    chocolate:/chocolate/i, books:/\bbook/i, cakes:/\bcake/i,
    toys:/toy|creative kit|craft kit|play ?set/i, keepsakes:/personali[sz]ed|keepsake|engraved|custom/i,
    coffee:/coffee/i, candles:/candle|fragrance|scent|diffuser/i, wellness:/\bspa\b|bath|wellness|pamper/i,
    stationery:/stationery|diary|planner|pen set|notebook/i, plants:/plant|succulent|bonsai/i,
    snacks:/snack|namkeen|savo[u]?ry/i, dryFruits:/dry ?fruit|\bnuts?\b|almond|cashew/i,
    flowers:/flower|bouquet|\brose\b/i, drinkware:/\bmug\b|drinkware|tableware|cup set|glass set/i,
    homeDecor:/decor|d[ée]cor|showpiece|wall art/i, babyEssentials:/\bbaby\b|infant|onesie|swaddle|rattle/i,
    sweets:/sweet|mithai|ladoo|barfi/i, ritual:/festival|ritual|\bpuja\b|\bdiya\b|rangoli/i,
    skincare:/skincare|moisturi[sz]er|serum|face wash/i, jewellery:/jewell?ery|accessor(y|ies)|earring|bracelet/i,
    beverages:/mocktail|\bjuice\b|beverage|drink mix/i, tea:/\btea\b/i, freshFruit:/fresh fruit|fruit basket/i,
  };
  const GIFT_CATEGORY_FIT_BY_OCCASION={
    "birthday-party":{high:["chocolate","books","cakes","toys","keepsakes"],medium:["coffee","candles","wellness","stationery","plants","snacks","dryFruits","flowers","drinkware"]},
    "first-birthday":{high:["chocolate","snacks","cakes"],medium:["candles","books","plants","babyEssentials","toys"]},
    "anniversary":{high:["snacks","keepsakes"],medium:["coffee","chocolate","candles","wellness","plants","cakes","dryFruits","flowers","drinkware"]},
    "baby-shower":{high:["candles","wellness","homeDecor","babyEssentials"],medium:["chocolate","skincare","snacks","sweets","dryFruits"]},
    "newborn-welcome":{high:["snacks","cakes"],medium:["chocolate","babyEssentials","toys","keepsakes"]},
    "naming-ceremony":{high:[],medium:["chocolate","candles","homeDecor","sweets","babyEssentials","keepsakes"]},
    "housewarming":{high:["candles","homeDecor","plants"],medium:["snacks","sweets","keepsakes","flowers","drinkware","ritual"]},
    "get-together":{high:[],medium:["snacks","freshFruit"]},
    "office-party":{high:["keepsakes"],medium:["stationery"]},
    "farewell":{high:["coffee","chocolate","stationery"],medium:["candles","wellness","homeDecor","plants","dryFruits","keepsakes","drinkware","beverages"]},
    "retirement":{high:["chocolate","candles","stationery","keepsakes"],medium:["coffee","tea","homeDecor","cakes","dryFruits","drinkware","beverages"]},
    "graduation":{high:["stationery","cakes","drinkware"],medium:["chocolate","candles","books","snacks","keepsakes"]},
    "bachelorette":{high:[],medium:["chocolate","skincare","candles","wellness","keepsakes","jewellery"]},
    "kitty-party":{high:["homeDecor","drinkware","jewellery"],medium:["skincare","candles","dryFruits"]},
    "diwali-party":{high:["coffee","tea","chocolate","candles","homeDecor","snacks","sweets","dryFruits","ritual"],medium:["plants","drinkware"]},
    "holi-party":{high:["snacks","sweets","ritual","beverages"],medium:["chocolate","skincare","dryFruits"]},
    "navratri-garba":{high:["stationery","jewellery"],medium:["chocolate","dryFruits","ritual","freshFruit"]},
  };
  const fit=occasionId&&GIFT_CATEGORY_FIT_BY_OCCASION[occasionId];
  if(fit){
    const matchText=catText||text;
    const hitsAny=(keys)=>keys.some(k=>GIFT_CATEGORY_PATTERNS[k].test(matchText));
    if(hitsAny(fit.high)){sc+=4;if(!reason)reason="A popular pick for this occasion";}
    else if(hitsAny(fit.medium)){sc+=2;}
  }

  // Budget fit — real Delhi NCR vendor planning guides (same research pass) found this
  // varies by occasion: Birthday 10-35% (two guides disagree; midpoint of the narrower,
  // more specific 10-15% range used), First Birthday 10-15%, Baby Shower 5-10%, Anniversary
  // 5-10% (combined with keepsakes). A flat 12% guess fit none of these exactly. Every other
  // occasion prefers realGiftBudgetShare (GET /quick-plan/insights' giftBudgetShare — the
  // real average gift-spend share of paid plans for THIS occasion, once 3+ exist) over the
  // flat 12% guess, since that's real data for this exact occasion rather than a borrowed
  // research figure from a different one.
  if(budget&&Number(budget)>0) {
    const nums=(g.price||"").replace(/[₹+, ]/g,"").replace(/K/g,"000").match(/\d+/g)?.map(Number)||[];
    if(nums.length) {
      const low=nums[0], high=nums[nums.length-1]||low, mid=(low+high)/2;
      const GIFT_BUDGET_SHARE_BY_OCCASION={"birthday-party":0.125,"first-birthday":0.125,"baby-shower":0.075,"anniversary":0.075};
      const giftAlloc=Number(budget)*(GIFT_BUDGET_SHARE_BY_OCCASION[occasionId]??realGiftBudgetShare??0.12);
      if(mid<=giftAlloc){sc+=3;if(!reason)reason="Fits your gift budget";}
      else if(mid>giftAlloc*4){sc-=2;}
    }
  }

  // Theme keyword match
  if(theme) {
    const tWords=(theme.tags||[]).join(" ").toLowerCase().split(/\s+/).filter(w=>w.length>3);
    const hits=tWords.filter(tw=>text.includes(tw)).length;
    if(hits>0){sc+=hits*3;if(!reason)reason=`Curated for ${theme.name}`;}
  }

  // Age group relevance
  const hasKids=ageGroups.includes("Kids")||ageGroups.includes("Toddlers");
  const hasSeniors=ageGroups.includes("Seniors");
  const hasTeens=ageGroups.includes("Teens");
  if(hasKids&&/baby|child|kid|play|soft|toy|onesie|swaddle|learn|craft|magic|puzzle/i.test(text)){sc+=5;if(!reason)reason="Great for little ones";}
  if(hasSeniors&&/comfort|relax|memory|book|plant|health|garden|travel|journey|classic|watch|craft|hobby|keepsake|album|plaque/i.test(text)){sc+=4;if(!reason)reason="Ideal for seniors";}
  if(hasSeniors&&/baby|kid|toy|game/i.test(text)){sc-=3;}
  if(hasTeens&&/game|music|photo|gadget|fashion|experience|fun|tech|polaroid/i.test(text)){sc+=4;if(!reason)reason="Teens will love this";}
  if(hasKids&&/alcohol|wine|premium watch|luxury|jewellery/i.test(text)){sc-=3;}

  return {score:sc,reason};
}

/* ── price-range parser — parses "₹5K–10K" / "₹350–450/head" / "₹35K+" style
   strings into a real {min,max}, guest-scaling "/head" items automatically.
   approxCost (budget matching) just needs the midpoint; the Quick Plan budget
   summary (computeSelectedVendorsBudget) needs the full range. ── */

// Drop-in replacement for getVendorPackages(type,{...}) scoped to a specific occasion.
// `occasionName` is `occasion.name` from src/data/occasions.js — getVendorPackages uses it
// to look up Tendr's own learned price range for this occasion+category (see
// calibratedPrice / packageCalibration.json above). Real vendor data informs these ranges
// at calibration time; it's never shown to the customer as a specific vendor's listing.
function getVendorPackagesWithReal(type, occasionName, opts) {
  return getVendorPackages(type, { ...opts, occasionName });
}

/* ── resolves a gift name back to {name,desc,price} — checks the real gift-hamper
   catalog first, falls back to the old occasion.giftIdeas list so a plan saved
   before this catalog existed still renders instead of silently dropping the row ── */
function findGiftDetails(name, ghProducts, occasion) {
  const p=(ghProducts||[]).find(x=>x.name===name);
  if(p) return {name:p.name, desc:p.category||"", price:`₹${Number(p.pricePerUnit||0).toLocaleString("en-IN")}`};
  return (occasion?.giftIdeas||[]).find(g=>g.name===name)||null;
}

/* ── estimated gift spend — shared by the step-6 tracker and the step-7 budget summary,
     so the two never disagree on the same number ── */
function computeGiftSpend(gifts, giftQuantities, sortedGifts, guests) {
  return gifts.reduce((sum,name)=>{
    const g=sortedGifts.find(x=>x.name===name);
    const unit=g?(approxCost(g.price,guests)||0):0;
    return sum+unit*(giftQuantities[name]||1);
  },0);
}

/* ── estimated Entry Experience spend — same approxCost parser, over each selected
     idea's priceDisplay (e.g. "₹6K–11K") ── */
function computeEntryExperienceSpend(selectedEntryExperiences) {
  return selectedEntryExperiences.reduce((sum,id)=>{
    const e=getEntryExperienceById(id);
    return sum+(e?(approxCost(e.priceDisplay,1)||0):0);
  },0);
}

/* ── real budget estimate for THIS plan — sums priceRangeOf() over every vendor
   actually selected (vendors/vendorPackages), guest-scaled via getVendorPackages'
   own sizeFactor + Caterer's per-head pricing. A "custom" package (no fixed tier
   chosen) is estimated at that vendor's Standard tier, the best single guess for
   what a custom setup costs. Returns null when nothing's selected yet, so callers
   can fall back to the static occasion range. ── */
function computeSelectedVendorsBudget(vendors, vendorPackages, {guests, venueType, theme, ageGroups}, occasionName) {
  let min=0, max=0, count=0;
  vendors.filter(v=>ALL_VENDORS.includes(v)).forEach(v=>{
    const pi=vendorPackages[v];
    if(pi===undefined) return;
    const pkgs=getVendorPackagesWithReal(v,occasionName,{guests,venueType,theme,ageGroups});
    const pkg=typeof pi==="number" ? pkgs[pi] : (pkgs.find(p=>p.popular)||pkgs[1]);
    if(!pkg) return;
    const r=priceRangeOf(pkg.price,guests);
    if(!r) return;
    min+=r.min; max+=r.max; count++;
  });
  return count ? {min,max,count} : null;
}

/* ── decor item quantities — Tendr's own recommendation, never a vendor
   commitment. Covers the full known DECOR_FOCUS_AREAS item vocabulary
   (src/data/decorFocusAreas.js) in three honest buckets:
   - "fixed": a standard single-setup count that doesn't realistically change
     with guest count (shown as "Suggested").
   - "perTable"/"perGuest": derived from the real guest count using a stated
     banquet-standard ratio — ~8 guests per table is the convention used
     throughout (shown as "Estimated", since it's a derived number).
   - items left out of the table entirely are priced/sized by venue coverage
     (draping, lighting, streamers…), which this plan has no dimensions for —
     those get no number at all ("To be decided"), never a guessed one. ── */
const DECOR_QTY_RULES = {
  "Welcome board":1, "Balloon arch":1, "Floral arch":1,
  "Decorated pathway":1, "Main backdrop":1, "Name signage":1, "Cake table setup":1,
  "Milestone-number display":1, "Selfie wall":1, "Dedicated photo corner":1,
  "Custom name board":1, "Welcome sign":1, "Age / milestone numbers":1, "Neon signs":1,
  // These four genuinely need more copies at a bigger event (unlike the singular
  // fixtures above, which stay flat regardless of size) — {base} keeps today's exact
  // number at small/medium guest counts (no regression) and only scales up once the
  // event is large enough that one wouldn't realistically cover the space.
  "Entrance pillars":{base:2}, "Stage props":{base:4}, "Character cutouts":{base:2}, "Themed props":{base:4}, "Standees":{base:2},
  "Table centrepieces":"perTable", "Table runners":"perTable",
  "Floral table arrangements":"perTable", "Decorative table settings":"perTable",
  "Chair covers":"perGuest",
  "Balloon garlands":"perLargeVenue", "Balloon pillars":"perLargeVenue",
  "Decorative columns":"perLargeVenue", "Wall decorations":"perLargeVenue",
};
function estimateDecorQty(item, guests) {
  const rule = DECOR_QTY_RULES[item];
  if(rule===undefined) return {qty:null, tier:"To be decided"};
  if(typeof rule==="number") return {qty:rule, tier:"Suggested"};
  if(rule&&typeof rule==="object") return {qty:Math.max(rule.base,Math.ceil(guests/40)), tier:"Estimated"};
  if(rule==="perTable") return {qty:Math.max(1,Math.ceil(guests/8)), tier:"Estimated"};
  if(rule==="perGuest") return {qty:Math.max(1,guests), tier:"Estimated"};
  if(rule==="perLargeVenue") return {qty:Math.max(2,Math.ceil(guests/30)), tier:"Estimated"};
  return {qty:null, tier:"To be decided"};
}
// Items that do the same visual/functional job — when a focus area's own default list
// would include more than one of a group (e.g. "Entrance Decor" lists both "Balloon arch"
// and "Floral arch"), only the first-listed one survives. Only applies to a focus area's
// un-customized default list — once the customer has actually picked items themselves
// (customDecor), that choice is respected even if it includes both.
const REDUNDANT_DECOR_GROUPS = [["Balloon arch","Floral arch"]];
function dedupeDecorItems(groups) {
  const seen = new Set();
  return groups.map(g => {
    const items = g.items.filter(name => {
      if (seen.has(name)) return false; // same item already shown under an earlier location
      if (!g.wasCustomized) {
        const pair = REDUNDANT_DECOR_GROUPS.find(grp => grp.includes(name));
        if (pair && pair.some(other => other !== name && seen.has(other))) return false;
      }
      seen.add(name);
      return true;
    });
    return { location: g.location, items };
  });
}
/* ── Services/Entrance/Fun/Gifts breakdown — pure data, no JSX and no onEdit
   handlers (those are UI-only, added back by renderSelectedItemsSection()).
   Returns the exact same `groups` shape the interactive page has always
   rendered, so it can also be handed straight to the PDF generator with zero
   risk of the two ever showing different numbers. Decorator's locationGroups
   items are pre-resolved to {name,qty,tier} via estimateDecorQty so neither
   caller needs to re-derive quantities itself. ── */
function buildPlanGroups(occasion, {catVendors=[], vendorPackages={}, guests=20, venueType="", theme=null, ageGroups=[], decorFocusAreas=[], customDecor={}, selectedEntryExperiences=[], selectedActivities=[], customActivities=[], gifts=[], giftQuantities={}, ghProducts=[]}={}) {
  const joinNames=(arr)=>arr.length>1?`${arr.slice(0,-1).join(", ")} and ${arr[arr.length-1]}`:(arr[0]||"");

  const serviceRows=catVendors.map(v=>{
    const pkgIdx=vendorPackages[v];
    const pkgs=ALL_VENDORS.includes(v)?getVendorPackagesWithReal(v,occasion.name,{guests,venueType,theme,ageGroups}):null;
    const hasPkg=pkgIdx==="custom"||(typeof pkgIdx==="number"&&pkgs);
    const pkg=typeof pkgIdx==="number"?pkgs?.[pkgIdx]:null;
    const pkgLabel=pkgIdx==="custom"?"Custom":pkg?.label||null;
    const pkgPrice=pkgIdx==="custom"?null:pkg?.price||null;
    const locationGroups=(v==="Decorator"&&decorFocusAreas.length)
      ?dedupeDecorItems(decorFocusAreas.map(id=>({
          location:DECOR_FOCUS_AREAS[id]?.name,
          wasCustomized:!!customDecor[id]?.length,
          items:(customDecor[id]?.length?customDecor[id]:getDecorAreaItems(id, occasion?.id))||[]
        })).filter(g=>g.location&&g.items.length))
        .filter(g=>g.items.length)
        .map(g=>({...g, items:g.items.map(name=>({name, ...estimateDecorQty(name,guests)}))}))
      :null;
    const meta=v==="Caterer"?`Serves ${guests} guests`:null;
    const status=!hasPkg?"Quote required":"Selected";
    const description=v==="Decorator"?buildDecorParagraph(occasion,{decorFocusAreas,customDecor,theme}):null;
    return{key:`v-${v}`,icon:"🛠️",title:v,sub:pkgLabel,status,price:pkgPrice,meta,description,items:locationGroups?null:(pkg?.items||null),locationGroups,note:pkg?.note||null};
  });
  if(theme) serviceRows.push({key:"theme",icon:"🎨",title:theme.name,sub:"Decor style",status:"Selected",price:null});

  const entryRows=selectedEntryExperiences.map(id=>{
    const e=getEntryExperienceById(id);
    if(!e) return null;
    return{key:`ee-${id}`,icon:entryEmoji(e),title:e.title,sub:"Entry Experience",status:"Estimate available",price:e.priceDisplay,items:e.inclusions?.slice(0,4)||null,note:e.shortDesc||null};
  }).filter(Boolean);

  const activityRows=[
    ...selectedActivities.map(id=>{
      const a=ALL_ACTIVITY_ITEMS.find(x=>x.id===id);
      if(!a) return null;
      const typeEntry=ACTIVITY_TYPES.find(t=>ALL_ACTIVITIES[t.key]?.some(x=>x.id===id));
      return{key:`act-${id}`,icon:a.icon,title:a.name,sub:typeEntry?.singular||"Activity",status:"Estimate available",price:a.price,note:a.desc||null};
    }).filter(Boolean),
    ...customActivities.map((act,i)=>({key:`cact-${i}`,icon:"✦",title:act,sub:"Custom · Added by you",status:"Selected",price:null})),
  ];

  const giftRows=gifts.map(name=>{
    const g=findGiftDetails(name,ghProducts,occasion);
    if(!g) return null;
    const qty=giftQuantities[name]||1;
    return{key:`gift-${name}`,icon:giftEmoji(g.name,g.desc),title:qty>1?`${g.name} ×${qty}`:g.name,sub:"Gift",status:"Estimate available",price:g.price,note:g.desc||null};
  }).filter(Boolean);

  return [
    {label:"Services", rows:serviceRows, paragraph: serviceRows.length?`You've booked ${serviceRows.length} service${serviceRows.length!==1?"s":""} for ${occasion.name.toLowerCase()} — ${joinNames(serviceRows.map(r=>r.title))}.`:null},
    {label:"Entrance experience", rows:entryRows, paragraph: entryRows.length?`Guests will be welcomed with ${entryRows.length>1?"these entry experiences":"this entry experience"}: ${joinNames(entryRows.map(r=>r.title))}.`:null},
    {label:"Fun & activities", rows:activityRows, paragraph: activityRows.length?`You've added ${activityRows.length} activit${activityRows.length!==1?"ies":"y"} to keep guests engaged: ${joinNames(activityRows.map(r=>r.title))}.`:null},
    {label:"Gifts", rows:giftRows, paragraph: giftRows.length?`You've picked ${giftRows.length} gift${giftRows.length!==1?"s":""} for your guests: ${joinNames(giftRows.map(r=>r.title))}.`:null},
  ].filter(g=>g.rows.length>0);
}

/* ── plan PDF generation — shared by the Download-PDF button and the
   Send-to-Chat flow, which also attaches the same PDF as a [pdf:...] message.
   Builds a real, non-screenshot document from plan data (see
   buildPlanDataForPdf below) via src/utils/eventPlanPdfGenerator.js. ── */
async function downloadPlanCard(planData,name){
  try{
    const {generateEventPlanPDF}=await import("../../utils/eventPlanPdfGenerator");
    const pdf=await generateEventPlanPDF(planData);
    pdf.save(`${name.replace(/\s+/g,"-").toLowerCase()}-plan.pdf`);
  }catch{window.print();}
}

/* Builds the [pdf:filename|dataURI] chat-attachment token for the plan PDF,
   reusing the same base64-embed convention already used for [img:...] photos
   in chat (no backend/schema change needed). Returns "" if generation fails —
   caller still sends the text summary even if the PDF attach silently fails. */
async function buildPlanPdfChatToken(planData,name){
  try{
    const {generateEventPlanPDF}=await import("../../utils/eventPlanPdfGenerator");
    const pdf=await generateEventPlanPDF(planData);
    const fileName=`${name.replace(/\s+/g,"-").toLowerCase()}-plan.pdf`;
    const dataUri=pdf.output("datauristring");
    return `[pdf:${fileName}|${dataUri}]`;
  }catch{ return ""; }
}

const fmtNum=n=>`₹${Number(n).toLocaleString("en-IN")}`;

function timeAgo(iso) {
  if(!iso) return "";
  const ms=Date.now()-new Date(iso).getTime();
  const h=Math.floor(ms/3600000);
  const m=Math.floor(ms/60000);
  if(h>23) return `${Math.floor(h/24)}d ago`;
  if(h>0) return `${h}h ago`;
  if(m>0) return `${m}m ago`;
  return "just now";
}

/* ── inline CSS ── */
const css=`
  @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
  @keyframes chipPop{0%{transform:scale(1)}40%{transform:scale(1.12)}70%{transform:scale(0.96)}100%{transform:scale(1)}}
  @keyframes qpSpin{to{transform:rotate(360deg)}}
  @keyframes qpOverlayIn{from{opacity:0}to{opacity:1}}
  .qp-spinner{animation:qpSpin 0.9s linear infinite;}
  .qp-overlay{animation:qpOverlayIn 0.2s ease both;}
  @media(prefers-reduced-motion:reduce){.qp-spinner{animation:none;}.qp-overlay{animation:none;}}
  .os{animation:fadeUp 0.24s cubic-bezier(0.22,1,0.36,1);}
  .chip{display:inline-flex;align-items:center;gap:6px;padding:10px 18px;border-radius:10px;border:1.5px solid var(--plan-border,rgba(196,122,46,0.22));background:var(--plan-wash,rgba(196,122,46,0.03));color:${ink};font-size:14px;font-weight:500;cursor:pointer;transition:all 0.14s;font-family:${font};white-space:nowrap;position:relative;}
  .chip:hover{border-color:var(--plan-border-hover,rgba(196,122,46,0.45));background:var(--plan-wash-hover,rgba(196,122,46,0.06));}
  .chip.sel{border-color:var(--plan-accent,${BRAND_GOLD});background:var(--plan-wash-sel,rgba(196,122,46,0.10));color:var(--plan-accent,${BRAND_GOLD});font-weight:600;}
  .chip-pop{animation:chipPop 0.25s cubic-bezier(0.34,1.56,0.64,1);}
  input[type="date"]::-webkit-calendar-picker-indicator{opacity:0.45;cursor:pointer;filter:invert(60%) sepia(60%) saturate(400%) hue-rotate(5deg);}
  ::-webkit-scrollbar{display:none;}
  @media(min-width:600px){.g2{grid-template-columns:repeat(2,1fr)!important;}}
  @media(min-width:600px){.age-g{grid-template-columns:repeat(5,1fr)!important;}}
  @media(min-width:600px){.venue-g{grid-template-columns:repeat(4,1fr)!important;}}
  /* Below 768px the global mobile bottom nav is fixed over the page, so this footer
     needs extra bottom padding or its Next/Back buttons sit underneath it. The padding
     comes from a CSS var MobileBottomNav keeps updated with its own collapsed/expanded
     state, so this footer follows the nav down when it's collapsed instead of always
     reserving room for the full-height bar (which left a dead gap when collapsed). */
  @media(max-width:767px){.od-step-footer{padding-bottom:var(--mobile-nav-clearance, calc(66px + env(safe-area-inset-bottom,0px)))!important;transition:padding-bottom 0.22s ease;}}
  /* "Get My Full Plan Ready" / "Build Step by Step" — stacked (mobile, cramped
     width) by default, side by side once there's room for both labels on one line. */
  .od-quickplan-ctas{display:flex;flex-direction:column;gap:5px;width:auto;max-width:170px;margin-left:auto;}
  @media(min-width:768px){.od-quickplan-ctas{flex-direction:row;max-width:none;gap:10px;}}
  /* The step wizard's content column (and its footer's button row) was a flat
     680px at every screen size, so desktop rendered as a narrow phone-width
     strip in a sea of empty space. 680px stays the default — phones/tablets
     are unchanged — only >=1024px gets wider, and only moderately, since this
     column holds single-column prose/accordion content, not a grid. */
  .od-content-col{max-width:680px;}
  @media(min-width:1024px){.od-content-col{max-width:820px;}}
  @media(min-width:1440px){.od-content-col{max-width:920px;}}
  /* 100vh is set inline as a safe fallback for WebViews (e.g. WhatsApp's in-app browser) that
     don't size dvh correctly, which otherwise left a gap between the step footer and the
     fixed bottom nav. Real browsers that support dvh get the more accurate dynamic height. */
  @supports (height:100dvh){.od-page-wrap{height:100dvh!important;}}
`;

/* ── Quick Plan building overlay — shown while startQuickPlan() auto-fills Services/
   Entry Experience/Entertainment/Gifts from the same real per-occasion data the manual
   steps use, then jumps to the step 7 reveal. Purely presentational: the texts cycle on
   a timer and call onDone once the last one has had its moment on screen. ── */
function QuickPlanOverlay({accent,occasionName,onDone}){
  const texts=[
    `Picking the best services for your ${occasionName}…`,
    "Choosing a grand entrance…",
    "Adding entertainment & activities…",
    "Wrapping up the gifts…",
    "Finishing touches…",
  ];
  const [idx,setIdx]=useState(0);
  useEffect(()=>{
    if(idx>=texts.length-1){
      const t=setTimeout(onDone,850);
      return ()=>clearTimeout(t);
    }
    const t=setTimeout(()=>setIdx(i=>i+1),650);
    return ()=>clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[idx]);
  return(
    <div className="qp-overlay" style={{position:"fixed",inset:0,zIndex:300,background:"rgba(255,251,245,0.97)",backdropFilter:"blur(6px)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:24,padding:24}}>
      <div className="qp-spinner" style={{width:60,height:60,borderRadius:"50%",border:"3px solid rgba(28,9,0,0.08)",borderTopColor:accent}}/>
      <AnimatePresence mode="wait">
        <motion.div key={idx}
          initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-14}}
          transition={{duration:0.28,ease:"easeOut"}}
          style={{fontFamily:"'Cormorant Garamond', Georgia, serif",fontSize:"clamp(1.15rem,3.6vw,1.45rem)",color:"#1C0900",textAlign:"center",maxWidth:320,lineHeight:1.4}}>
          {texts[idx]}
        </motion.div>
      </AnimatePresence>
      <div style={{display:"flex",gap:6}}>
        {texts.map((_,i)=>(
          <div key={i} style={{width:i===idx?18:6,height:6,borderRadius:100,background:i<=idx?accent:"rgba(28,9,0,0.12)",transition:"all 0.3s"}}/>
        ))}
      </div>
    </div>
  );
}

/* ── Tab bar ── */
function TabBar({step,withTheme,occAccent,onTab}){
  const tabs=[
    {label:"DETAILS",targetStep:1},
    {label:"SERVICES",targetStep:withTheme?3:3},
    {label:"FUN",targetStep:5},
    {label:"GIFTS",targetStep:6},
    {label:"PLAN",targetStep:7},
  ];
  // step 4 (Entry Experiences) keeps the SERVICES tab highlighted — it's an optional
  // substep of Services, not a peer stage with its own tab.
  const activeIdx=step<=1?0:step===2?0:step===3?1:step===4?1:step===5?2:step===6?3:4;
  return(
    <div style={{display:"flex",borderBottom:"1.5px solid rgba(0,0,0,0.06)",background:"#fff",overflow:"hidden"}}>
      {tabs.map((t,i)=>{
        const isActive=activeIdx===i;
        const isReached=step>=t.targetStep;
        return(
          <button key={t.label}
            onClick={()=>{if(isReached)onTab(t.targetStep);}}
            style={{flex:1,padding:"12px 2px 10px",border:"none",background:"transparent",fontSize:9.5,fontWeight:isActive?800:600,color:isActive?occAccent:"rgba(28,9,0,0.32)",fontFamily:font,letterSpacing:"0.08em",cursor:isReached?"pointer":"default",textAlign:"center",borderBottom:`2.5px solid ${isActive?occAccent:"transparent"}`,transition:"all 0.2s",lineHeight:1}}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────── MAIN ─────────────────── */
export default function OccasionDetail(){
  const {slug}=useParams();
  const navigate=useNavigate();
  const dispatch=useDispatch();
  const token=useSelector(s=>s.auth?.token);
  const { openOccasionsChat } = useChatOverlay();
  const { openPriceEstimator } = usePriceEstimator();
  const [searchParams]=useSearchParams();
  const cardRef=useRef(null);

  // Landing here from the occasion picker (a tall page, often scrolled down when
  // tapped) could otherwise leave the window scrolled from wherever the previous
  // page was — clipping the sticky header behind the browser chrome until the
  // user manually scrolled up. <ScrollRestoration/> in RootLayout should already
  // cover this, but it hasn't proven reliable in the WhatsApp in-app WebView, so
  // force it here too on every fresh landing / occasion switch.
  useEffect(()=>{ window.scrollTo(0,0); },[slug]);

  // Home.jsx's "Plan with a Theme"/"Jump Straight In" buttons navigate here with
  // ?planMode=with|without — read it once as the initial mode so the upfront theme-pick
  // carousel (gated on withTheme, below) actually opens instead of silently defaulting to
  // "without". A saved draft's own planMode (restorePlan, below) still takes over once it loads.
  const [planMode,setPlanMode]=useState(()=>{
    const m=searchParams.get("planMode");
    return m==="with"?"with":"without";
  });
  const [step,setStep]=useState(1);
  const [quickPlanBuilding,setQuickPlanBuilding]=useState(false); // true while the "Get My Full Plan Ready" overlay is animating
  const [guests,setGuests]=useState(20);
  const [date,setDate]=useState("");
  // Approximate start time — required so the itinerary below can show real times instead
  // of a generic placeholder hour (format "H:MM AM/PM", parsed by buildItinerary).
  const [eventStartTime,setEventStartTime]=useState("");
  const [budget,setBudget]=useState("");
  const [celebrantName,setCelebrantName]=useState("");
  const [notes,setNotes]=useState("");
  const notesKeywords=React.useMemo(()=>{
    if(!notes.trim()) return [];
    const n=notes.toLowerCase();
    const hits=[];
    if(n.includes("dj")||n.includes(" music")||n.includes("dance")) hits.push("DJ");
    if(n.includes("cake")) hits.push("Cake Artist");
    if(n.includes("photo")||n.includes("camera")||n.includes("photograph")) hits.push("Photographer");
    if(n.includes("video")) hits.push("Videographer");
    if(n.includes("balloon")) hits.push("Balloon Artist");
    if(n.includes("band")||n.includes("live music")) hits.push("Live Band");
    if(n.includes("catering")||n.includes("food")||n.includes("caterer")) hits.push("Caterer");
    if(n.includes("decor")||n.includes("decoration")||n.includes("balloon")) hits.push("Decorator");
    if(n.includes("flower")||n.includes("floral")||n.includes("bouquet")) hits.push("Florist");
    if(n.includes("lighting")||n.includes("lights")) hits.push("Lighting Setup");
    if(n.includes("anchor")||n.includes("emcee")||n.includes("host")) hits.push("Emcee / Host");
    return [...new Set(hits)].filter(v=>ALL_VENDORS.includes(v));
  },[notes]);
  // Notes now get collected via a prompt shown right before either "Get My Full Plan
  // Ready" or "Build Step by Step" fires (see NOTES_CHIPS below), instead of a field on
  // the Details step — notesPromptAction remembers which of the two to actually run
  // once the prompt is dismissed, so the same `notes` state feeds both flows.
  const [notesPromptOpen,setNotesPromptOpen]=useState(false);
  const [notesPromptAction,setNotesPromptAction]=useState(null); // "quickplan" | "stepbystep"

  // Auth gate for "Share with Tendr Team" — shown in place (no navigation) so
  // the whole in-progress plan stays in React state; onSuccess re-runs the
  // exact same send once the user is logged in. Same pattern as EventPlanning.jsx.
  const [authModalOpen,setAuthModalOpen]=useState(false);

  // Guest List cross-sell (opened via the "Guest List" cross-sell chip, in its own
  // tab) writes its live guest count to this key on every change. Listening for the
  // "storage" event picks that up without needing the two pages to share a route, so
  // the headcount here can be nudged toward whatever the customer actually built on
  // the Guest List page.
  const [guestListCount,setGuestListCount]=useState(()=>Number(localStorage.getItem("tendr_guestlist_total_count"))||0);
  useEffect(()=>{
    const onStorage=(e)=>{ if(e.key==="tendr_guestlist_total_count") setGuestListCount(Number(e.newValue)||0); };
    window.addEventListener("storage",onStorage);
    return ()=>window.removeEventListener("storage",onStorage);
  },[]);
  const [city,setCity]=useState("");
  const [cityDropdownOpen,setCityDropdownOpen]=useState(false);
  const [venueType,setVenueType]=useState("");
  const [venueProvides,setVenueProvides]=useState([]);
  const [showVenueOthersModal,setShowVenueOthersModal]=useState(false);
  const [ageGroups,setAgeGroups]=useState([]);
  const [theme,setTheme]=useState(null);
  const [vibeFilter,setVibeFilter]=useState(null);
  // Tracks whether the upfront "pick your theme" carousel has been resolved (picked or
  // skipped) this session, so it only ever appears once — never re-asked mid-wizard.
  const [themeChoiceMade,setThemeChoiceMade]=useState(false);
  // The theme a customer has tapped in the carousel but not yet committed to — shows a
  // small per-theme intro (its own desc/tags/props) before they confirm it.
  const [previewTheme,setPreviewTheme]=useState(null);
  const [decorAnalyserOpen,setDecorAnalyserOpen]=useState(false);
  const [venueAnalysis,setVenueAnalysis]=useState(null); // result from DecorAnalyzer
  const [venuePhoto,setVenuePhoto]=useState(null); // data URL — from the Decor Analyser upload, or the standalone pre-Plan gate
  const [venuePhotoGateSeen,setVenuePhotoGateSeen]=useState(false); // true once the pre-Plan upload gate has been shown+dismissed/skipped
  const [planSectionsOpen,setPlanSectionsOpen]=useState({itinerary:true,timeline:true,checklist:true,equipment:true}); // Final Plan accordions — default open
  const togglePlanSection=(key)=>setPlanSectionsOpen(s=>({...s,[key]:!s[key]}));
  // Per-service item lists in "Selected services & experiences" (renderSelectedItemsSection
  // below) — collapsed by default so the overview isn't one long wall of items across every
  // booked service; the PDF export (buildPlanDataForPdf) is untouched and always shows everything.
  const [openItemRows,setOpenItemRows]=useState({});
  const toggleItemRow=(key)=>setOpenItemRows(s=>({...s,[key]:!s[key]}));
  // Full-screen "story" walkthrough of the plan — shown first whenever step 7 is reached,
  // no header/tabs/bottom-nav visible underneath (portaled above everything). Timeline/
  // Checklist/Equipment live in the normal page below instead of in the story, since
  // they're ongoing tools rather than "the plan" itself.
  const [planStoryOpen,setPlanStoryOpen]=useState(false);
  const [storyIdx,setStoryIdx]=useState(0);
  const [storyDirection,setStoryDirection]=useState(1);
  const goToStory=(n)=>{setStoryDirection(n>storyIdx?1:-1);setStoryIdx(n);};
  useEffect(()=>{ if(step===8){ setStoryIdx(0); setPlanStoryOpen(true); } },[step]);

  /* Map analysis → DECOR_FOCUS_AREAS suggestions */
  const matchDecorFromAnalysis = useCallback((analysis)=>{
    if(!analysis) return {};
    const KEYWORD_MAP = {
      "entrance":        ["entry","entrance","walkway","gate","pathway","arch","ribbon","welcome","signboard"],
      "stage-backdrop":  ["backdrop","wall","banner","stage","signage","cake table","milestone","neon","sequin","tulle"],
      "ceiling-draping": ["ceiling","drape","draping","canopy","hanging","streamer","overhead"],
      "hall-space":      ["hall","column","pillar","corner","venue styling","balloon pillar"],
      "table-seating":   ["table","chair","centrepiece","runner","charger","napkin","menu card","seating"],
      "photo-booth":     ["photo","booth","selfie","polaroid","props","memory","standee"],
      "personalised":    ["character","cutout","themed","custom","personalized","personalised","name board"],
      "lighting":        ["light","lamp","lantern","candle","glow","edison","string light","uplighting","spotlight","led","warm","fairy"],
    };
    const allText = [
      ...(analysis.topPicks||[]).map(p=>`${p.title} ${p.description}`),
      ...(analysis.decorZones||[]).map(z=>`${z.zone} ${z.suggestion} ${z.details}`),
      ...(analysis.tips||[]),
      analysis.style||"",
      analysis.styleNote||"",
    ].join(" ").toLowerCase();

    const result = {};
    Object.entries(KEYWORD_MAP).forEach(([areaId, keywords])=>{
      if(!keywords.some(kw=>allText.includes(kw))) return;
      const areaItems = getDecorAreaItems(areaId, occasion?.id);
      const matched = areaItems.filter(item=>keywords.some(kw=>item.toLowerCase().includes(kw.split(" ")[0])));
      result[areaId] = matched.length ? matched.slice(0,3) : areaItems.slice(0,2);
    });
    return result;
  },[occasion?.id]);

  const handleVenueAnalysisDone = useCallback((analysis,photoDataUrl)=>{
    setVenueAnalysis(analysis);
    setDecorAnalyserOpen(false);
    if(photoDataUrl) setVenuePhoto(photoDataUrl);
    // Auto-populate decor items + pre-check matched focus areas from the photo analysis
    const suggested = matchDecorFromAnalysis(analysis);
    const matchedIds = Object.keys(suggested);
    if(matchedIds.length>0){
      setCustomDecor(prev=>{
        const merged={...prev};
        Object.entries(suggested).forEach(([areaId,items])=>{
          merged[areaId]=[...new Set([...(merged[areaId]||[]),...items])];
        });
        return merged;
      });
      setDecorFocusAreas(prev=>[...new Set([...prev,...matchedIds])]);
    }
  },[matchDecorFromAnalysis]);
  const [vendors,setVendors]=useState([]);
  const [cateringType,setCateringType]=useState("");
  const [cakeType,setCakeType]=useState("");
  const [inviteType,setInviteType]=useState("");
  const [customVendor,setCustomVendor]=useState("");
  const [expandedTip,setExpandedTip]=useState(null);
  const [createdPlanId,setCreatedPlanId]=useState(null); // set once the one-shot POST /event-plans succeeds this session

  // "Get My Full Plan Ready" — its own separate tracking loop (not the vendor-category
  // recommender's RecommendationSession/RecommendationItem). planInsights is read back
  // from past runs (keep-rate + real price of plans that kept each pick) and used to
  // bias this run's picks; quickPlanSessionIdRef + quickPlanSnapshotRef remember what
  // THIS run auto-picked so the later kept-vs-changed comparison has something to diff
  // against (refs, not state — nothing here needs to trigger a re-render).
  const [planInsights,setPlanInsights]=useState({});
  // Real per-bucket budget share (e.g. {"Catering":0.29,...}), averaged from paid
  // plans for this occasion that have an admin-confirmed category breakdown — see
  // GET /quick-plan/insights on the backend. null until enough real samples exist;
  // buildBudgetSplit falls back to the static priorW guess until then.
  const [realBudgetShare,setRealBudgetShare]=useState(null);
  // Real gift-budget-share for this occasion (e.g. 0.11), averaged from paid plans'
  // own giftSpendEstimate/quotedPrice ratio — see GET /quick-plan/insights's
  // giftBudgetShare. null until 3+ real samples exist; scoreGift falls back to its
  // static GIFT_BUDGET_SHARE_BY_OCCASION guess (flat 12% for occasions with no
  // dedicated research) until then.
  const [realGiftBudgetShare,setRealGiftBudgetShare]=useState(null);
  const quickPlanSessionIdRef=useRef(null);
  const quickPlanSnapshotRef=useRef(null); // null | { activities:string[], entryExperiences:string[], gifts:string[] }

  // Real-customer tracking for vendor-category recommendations — the same
  // RecommendationSession/RecommendationItem system EventPlanning.jsx already uses.
  // This is the long-term fix for thin category-recommendation data: once this page's
  // real pick/ignore/booked behavior accumulates, it becomes the ground truth for
  // "which categories do real customers actually choose for this occasion" — far
  // stronger than inferring popularity from vendor marketing copy.
  const { startSession, trackClick, trackSelect, trackDeselect, trackIgnored } = useRecommendationTracking();

  // Real booking-outcome adoption rate per category, bucketed by this occasion's
  // guest count/venue type — GET /recommendations/category-insights. Additive-only
  // signal consumed in getRecommended() below to promote a category into the
  // "Most people add these" tier once enough real bookings back it for a matching
  // bucket; never touches getEssentialCategories()/the core tier.
  const [categoryInsights,setCategoryInsights]=useState({});

  // Bumped once the realCategoryPricingCache fetch below resolves, purely to trigger a
  // re-render so calibratedPrice()'s already-synchronous read of that module-level cache
  // (see its own comment above) picks up the freshly-fetched real pricing. The cache
  // itself isn't React state since it's read deep inside plain pure functions, not here.
  const [,bumpCategoryPricingTick]=useState(0);

  // Nudges a fixed-formula score using this occasion's own quick-plan history —
  // conservative on purpose (same shape as the Price Estimator's benchmark
  // blending): only kicks in once a pick has enough checked samples, capped so a
  // handful of outcomes can never swing a score wildly, and a frequently-changed
  // pick gets pulled down just as a frequently-kept one gets pulled up.
  const PLAN_INSIGHT_BOOST_CAP=0.3;
  const applyPlanInsightsBoost=(pickType,name,score)=>{
    const info=planInsights[`${pickType}::${name}`];
    if(!info) return score;
    // conversionRate — of everyone (paid or abandoned) who ended up with this
    // pick, what share actually paid — is the primary signal now: it's the one
    // that actually learns from people who started planning and never booked,
    // not just from who finished. pickRate (popularity among paid plans alone)
    // steps in when there isn't enough combined sample for that yet; keepRate
    // (quick-plan's own narrower "did this auto-pick survive unchanged") is
    // always just a smaller nudge on top.
    let signal = info.conversionRate!=null ? info.conversionRate : info.pickRate;
    if(info.keepRate!=null) signal = signal==null ? info.keepRate : (signal*0.7 + info.keepRate*0.3);
    if(signal==null) return score;
    const boost=Math.max(-PLAN_INSIGHT_BOOST_CAP,Math.min(PLAN_INSIGHT_BOOST_CAP,(signal-0.5)*2*PLAN_INSIGHT_BOOST_CAP));
    return score*(1+boost);
  };
  const [gifts,setGifts]=useState([]);
  const [giftQuantities,setGiftQuantities]=useState({}); // {giftName: qty} — only meaningful for names present in `gifts`
  // Real, bookable gift hamper catalog — same products + prices as the standalone
  // Gift Hampers page, fetched once so the Gifts step can sell the actual catalog
  // instead of occasion-themed inspiration cards.
  const [ghProducts,setGhProducts]=useState([]);
  useEffect(()=>{
    fetch(`${BASE_URL}/gift-hampers/products`).then(r=>r.json()).then(d=>setGhProducts(d.products||[])).catch(()=>{});
  },[]);
  const setGiftQty=(name,qty)=>{
    const product=ghProducts.find(p=>p.name===name);
    const q=Math.max(product?.minOrderQuantity||1,qty);
    setGiftQuantities(prev=>({...prev,[name]:q}));
  };
  const [checked,setChecked]=useState({});
  const [vendorPackages,setVendorPackages]=useState({});
  // Which service (vendor type string, e.g. "Decorator") is open in the quick
  // package-edit popup on the Plan page — null when closed.
  const [editingService,setEditingService]=useState(null);
  const [downloading,setDownloading]=useState(false);
  const [savedPlan,setSavedPlan]=useState(null);
  const dateInputRef=useRef(null);
  const contentRef=useRef(null);
  const themeTrackRef=useRef(null);
  const scrollThemeCarousel=(dir)=>{
    const el=themeTrackRef.current;
    if(!el) return;
    const card=el.querySelector(".theme-carousel-card");
    const w=(card?.getBoundingClientRect().width||300)+14;
    el.scrollBy({left:dir*w,behavior:"smooth"});
  };

  /* catering builder */
  const [showCateringBuilder,setShowCateringBuilder]=useState(false);
  const [cateringBuilderStep,setCateringBuilderStep]=useState("cuisine"); // "cuisine" | "dishes"
  const [customCatering,setCustomCatering]=useState({cuisine:"",dishes:{}}); // {cuisine, dishes:{Starters:[],…}}

  /* decor builder */
  const [showDecorBuilder,setShowDecorBuilder]=useState(false);
  const [customDecor,setCustomDecor]=useState({}); // {focusAreaId:[items]}
  const [editedPackageItems,setEditedPackageItems]=useState(null); // null | string[] — package item editing
  const [decorFocusAreas,setDecorFocusAreas]=useState([]); // string[] — selected DECOR_FOCUS_AREAS ids
  const [expandedStyleIdx,setExpandedStyleIdx]=useState(null); // oi of the decor-style card whose full item list is expanded

  /* package item editing — generic "all other vendors" card (Photographer, DJ, etc.),
     the ones with no bespoke builder like Decorator/Caterer have. Presence of a key
     (even an empty array) means "customer edited this", vs. absent meaning "still the
     package default" — same convention customDecor would need if it ever went empty. */
  const [customPackageItems,setCustomPackageItems]=useState({}); // {vendorType:[items]}
  const [editingPkgItemsFor,setEditingPkgItemsFor]=useState(null); // vendorType currently being edited, or null
  const [pkgItemsDraft,setPkgItemsDraft]=useState(null); // null | string[] — live draft while editingPkgItemsFor is set
  const [pkgItemOtherInput,setPkgItemOtherInput]=useState("");

  /* suggested quick-picks */
  const [suggestedFood,setSuggestedFood]=useState([]); // string[]

  /* fun activities */
  const [selectedActivities,setSelectedActivities]=useState([]); // array of activity ids
  const toggleActivity=id=>{
    const already=selectedActivities.includes(id);
    setSelectedActivities(a=>already?a.filter(x=>x!==id):[...a,id]);
  };

  /* entry experiences (optional step between Services and Fun) */
  const [selectedEntryExperiences,setSelectedEntryExperiences]=useState([]); // array of entry-experience ids
  const toggleEntryExperience=id=>setSelectedEntryExperiences(a=>a.includes(id)?a.filter(x=>x!==id):[...a,id]);
  const [entryExperiencesSkipped,setEntryExperiencesSkipped]=useState(false);

  /* custom activities (free-text) */
  const [customActivities,setCustomActivities]=useState([]);
  const [customActivityInput,setCustomActivityInput]=useState("");
  const [showCustomActivityInput,setShowCustomActivityInput]=useState(false);
  const addCustomActivity=()=>{
    const t=customActivityInput.trim();
    if(!t)return;
    setCustomActivities(a=>[...a,t]);
    setCustomActivityInput("");
  };

  /* custom occasion name + description */
  const [customEventName,setCustomEventName]=useState("");
  const [customEventDesc,setCustomEventDesc]=useState("");

  /* custom vendor input visibility */
  const [showCustomVendorInput,setShowCustomVendorInput]=useState(false);

  /* progressive form: lower fields revealed once date + guests are both set */
  const [advancedUnlocked,setAdvancedUnlocked]=useState(false);
  useEffect(()=>{ if(date&&guests>0) setAdvancedUnlocked(true); },[date,guests]);

  /* live performance prompt state */
  const [showOccPerfModal,setShowOccPerfModal]=useState(false);
  const [occPerfLoading,setOccPerfLoading]=useState(false);
  const [occAvailPerfs,setOccAvailPerfs]=useState(null);
  const [occPerfSkipped,setOccPerfSkipped]=useState(false);
  const [occSelectedPerf,setOccSelectedPerf]=useState(null);

  /* which vendor's package panel is open */
  const [expandedVendor,setExpandedVendor]=useState(null);

  /* Pre-check the 3 suggested decor focus areas the first time the Decorator
     panel is opened (customer can freely deselect/add afterwards). */
  useEffect(()=>{
    if(expandedVendor==="Decorator"&&decorFocusAreas.length===0){
      setDecorFocusAreas(getSuggestedDecorFocusAreas(occasion,{venueType,guests,matchedAreas:venueAnalysis?Object.keys(matchDecorFromAnalysis(venueAnalysis)):[]}));
    }
  },[expandedVendor]);

  /* activity category expansion */
  const [expandedActivityType,setExpandedActivityType]=useState(null);

  /* builder free-text inputs per category */
  const [decorOtherInputs,setDecorOtherInputs]=useState({});
  const [cateringOtherInputs,setCateringOtherInputs]=useState({});

  const PLAN_KEY=`tendr-plan-${slug}`;

  /* Derive occasion early — must be before any useEffect that references it,
     so the production bundle (where esbuild merges const blocks) doesn't hit TDZ */
  const isCustomOccasion = slug === 'custom';
  const rawOccasion = getOccasionById(slug);

  // Build smart vendor recs from free-text description
  const getCustomRecommended=(desc="")=>{
    const d=desc.toLowerCase();
    const r=[];
    if(d.includes("food")||d.includes("cater")||d.includes("dinner")||d.includes("lunch")||d.includes("snack")) r.push("Caterer");
    if(d.includes("decor")||d.includes("balloon")||d.includes("flower")||d.includes("theme")) r.push("Decorator");
    if(d.includes("photo")) r.push("Photographer");
    if(d.includes("video")||d.includes("film")||d.includes("reel")) r.push("Videographer");
    if(d.includes("dj")||d.includes("music")||d.includes("dance")) r.push("DJ");
    if(d.includes("anchor")||d.includes("host")||d.includes("emcee")||d.includes("mc")||d.includes("ceremony")||d.includes("farewell")||d.includes("convocation")) r.push("Emcee / Host");
    if(d.includes("sound")||d.includes("stage")||d.includes("conference")||d.includes("seminar")) r.push("Sound System");
    if(d.includes("cake")||d.includes("dessert")) r.push("Cake");
    if(d.includes("gift")||d.includes("hamper")) r.push("Gift Hamper");
    if(d.includes("magic")||d.includes("comedian")||d.includes("entertain")||d.includes("perform")) r.push("Magician / Entertainer");
    if(d.includes("photo booth")||d.includes("selfie")) r.push("Photo Booth");
    return r.length ? [...new Set(r)] : ["Decorator","Caterer","Photographer"];
  };

  const occasion = isCustomOccasion ? {
    id:"custom",
    name: customEventName||"My Event",
    localName:"",
    icon:"✨",
    tagline:"Your event, your way",
    vendorCategories: getCustomRecommended(customEventDesc),
    checklist:[
      "Set your event date","Confirm guest headcount","Book key vendors",
      "Confirm venue and logistics","Send out invites","Arrange transport if needed",
    ],
    giftIdeas:[],decorThemes:[],activities:[],
    budgetMin:5000,budgetMax:500000,typicalGuests:"10–500",
  } : rawOccasion;

  // Fetches this occasion's quick-plan history (real paid-vs-abandoned data) for
  // applyPlanInsightsBoost below — must stay after `occasion` is declared above.
  useEffect(()=>{
    if(!occasion?.name) return;
    let cancelled=false;
    fetch(`${BASE_URL}/quick-plan/insights?occasion=${encodeURIComponent(occasion.name)}`)
      .then(r=>r.ok?r.json():null)
      .then(d=>{
        if(cancelled || !d) return;
        if(d.insights) setPlanInsights(d.insights);
        setRealBudgetShare(d.budgetShare||null);
        setRealGiftBudgetShare(d.giftBudgetShare??null);
      })
      .catch(()=>{});
    return ()=>{ cancelled=true; };
  },[occasion?.name]);

  // Fetches this occasion's real vendor-category booking outcomes (see
  // categoryInsights above) — same shape as the quick-plan fetch just above.
  useEffect(()=>{
    if(!occasion?.name) return;
    let cancelled=false;
    fetch(`${BASE_URL}/recommendations/category-insights?occasion=${encodeURIComponent(occasion.name)}`)
      .then(r=>r.ok?r.json():null)
      .then(d=>{ if(!cancelled && d?.insights) setCategoryInsights(d.insights); })
      .catch(()=>{});
    return ()=>{ cancelled=true; };
  },[occasion?.name]);

  // Fetches real, live category pricing (vendor-listed + actually-paid amounts — see
  // backend's services/pricingIntelligence.js) for every vendor category, once per
  // city — populates realCategoryPricingCache above, which calibratedPrice() blends
  // into the Standard tier's static research-based range. Category-wide, not
  // occasion-specific, so (unlike categoryInsights/realBudgetShare above) this never
  // needs to re-run when the occasion changes, only when city does.
  useEffect(()=>{
    let cancelled=false;
    Promise.all(ALL_VENDORS.map(type=>{
      const params=new URLSearchParams({serviceType:toBackendServiceType(type)});
      if(city) params.set("city",city);
      return fetch(`${BASE_URL}/event-plans/category-pricing?${params.toString()}`)
        .then(r=>r.ok?r.json():null)
        .then(d=>({type,d}))
        .catch(()=>({type,d:null}));
    })).then(results=>{
      if(cancelled) return;
      results.forEach(({type,d})=>{
        const real=d?.available?(d.actual||d.listed):null;
        if(real) realCategoryPricingCache[type]={avgPrice:real.avg,sampleSize:real.count};
        else delete realCategoryPricingCache[type];
      });
      bumpCategoryPricingTick(t=>t+1);
    });
    return ()=>{ cancelled=true; };
  },[city]);

  // Real, guest-aware budget for THIS plan — sums the actually-selected vendors'
  // (guest-scaled) packages, then blends toward the real average of what paid
  // customers spent on a similar occasion (same backend/engine the standalone
  // Price Estimator uses — see src/utils/priceEstimator.js). null until at least
  // one vendor is selected, so the UI falls back to the static per-occasion range
  // before that (e.g. before Quick Plan has run).
  const [computedBudget,setComputedBudget]=useState(null);
  useEffect(()=>{
    const sum=computeSelectedVendorsBudget(vendors,vendorPackages,{guests,venueType,theme,ageGroups},occasion.name);
    if(!sum){ setComputedBudget(null); return; }
    let cancelled=false;
    fetchPriceBenchmark(occasion.name, city).then(benchmark=>{
      if(cancelled) return;
      const blended=benchmark?{...blendWithBenchmark(sum,benchmark),count:sum.count}:{...sum,adjusted:false};
      setComputedBudget(blended);
      if(!budget) setBudget(String(Math.round((blended.min+blended.max)/2)));
    });
    return ()=>{ cancelled=true; };
  },[vendors,vendorPackages,guests,venueType,city,customDecor,occasion.name]);

  /* Step renumbering migration (Entry Experiences inserted as new step 4 — everything
     from old step 4 onward shifted up by one). A draft saved before this change would
     otherwise reopen on the wrong stage. */
  function migrateStepNumber(saved){
    if(saved.planVersion>=2) return saved;
    if(saved.step>=4) return {...saved, step:saved.step+1};
    return saved;
  }

  /* load saved plan on mount — restores all form state including step, unless
     the draft has expired (7 days if it was saved while logged out, else
     event date+1 — see the save effect below) */
  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(PLAN_KEY)||"null");
      if(saved&&saved.__expiresAt&&Date.now()>saved.__expiresAt){
        localStorage.removeItem(PLAN_KEY);
      } else if(saved&&saved.step>0){
        const migrated=migrateStepNumber(saved);
        setSavedPlan(migrated);
        restorePlan(migrated);
      }
    }catch{}
  },[slug]);

  /* save on any change */
  useEffect(()=>{
    if(step>0){
      localStorage.setItem(PLAN_KEY,JSON.stringify({
        planVersion:2,
        planMode,step,guests,date,eventStartTime,budget,city,venueType,venueProvides,celebrantName,
        ageGroups,theme,themeChoiceMade,vendors,vendorPackages,cateringType,cakeType,inviteType,gifts,giftQuantities,checked,
        selectedActivities,customCatering,customDecor,decorFocusAreas,customActivities,customEventName,customEventDesc,
        selectedEntryExperiences,entryExperiencesSkipped,
        savedAt:new Date().toISOString(),
        __expiresAt: token ? eventExpiry() : Date.now()+SEVEN_DAYS,
      }));
      saveResumeUrl(`/occasions/${slug}`);
      scheduleSyncToServer(token);
    }
  },[planMode,step,guests,date,eventStartTime,budget,city,venueType,venueProvides,ageGroups,theme,themeChoiceMade,vendors,vendorPackages,cateringType,cakeType,inviteType,gifts,giftQuantities,checked,selectedEntryExperiences,entryExperiencesSkipped,token]);

  /* Sync to main eventPlanning session so the Navbar plan icon activates.
     Placed after `occasion` is declared to avoid TDZ in the production bundle. */
  useEffect(()=>{
    if(!occasion||step<1) return;
    dispatch(setBookingType('you-do-it'));
    dispatch(setMultipleFormData({
      eventType: occasion.name || '',
      ...(date   ? { date }           : {}),
      ...(guests ? { guests: String(guests) } : {}),
      ...(city   ? { location: city } : {}),
      ...(budget ? { budget: String(budget) } : {}),
    }));
  },[occasion?.name, date, guests, city, budget, step]);

  /* scroll content to top whenever step changes — smooth */
  useEffect(()=>{
    if(contentRef.current) contentRef.current.scrollTo({top:0,behavior:"smooth"});
  },[step]);

  /* Pre-fill from OccasionPlanner modal if a fresh draft was written */
  useEffect(()=>{
    try{
      const raw=sessionStorage.getItem(`tendr-planner-prefill-${slug}`);
      if(!raw) return;
      sessionStorage.removeItem(`tendr-planner-prefill-${slug}`);
      const d=JSON.parse(raw);
      // Only prefill if there's no existing in-progress plan
      const existingRaw=localStorage.getItem(PLAN_KEY);
      if(existingRaw){const ex=JSON.parse(existingRaw); if(ex.step>1) return;}
      // Match theme by name in occasion.decorThemes
      if(d.themeName && occasion?.decorThemes){
        const match=occasion.decorThemes.find(t=>t.name.toLowerCase()===d.themeName.toLowerCase());
        if(match) setTheme(match);
      }
      if(d.guests) setGuests(d.guests);
      if(d.date) setDate(d.date);
      if(d.city) setCity(d.city);
      if(d.planMode) setPlanMode(d.planMode);
    }catch{}
  },[slug]);

  function restorePlan(s){
    setPlanMode(s.planMode);setStep(s.step);setGuests(s.guests||20);
    // Restore the real prior choice rather than assuming "any restore means resolved" — a
    // draft auto-saved moments after mount (before the user ever saw the carousel) would
    // otherwise silently cancel it on the next render.
    setThemeChoiceMade(!!s.themeChoiceMade);
    setDate(s.date||"");setEventStartTime(s.eventStartTime||"");setBudget(s.budget||"");setCity(s.city||"");
    setCelebrantName(s.celebrantName||"");
    setVenueType(s.venueType||"");setVenueProvides(s.venueProvides||[]);setAgeGroups(s.ageGroups||[]);
    setTheme(s.theme||null);setVendors(s.vendors||[]);
    setVendorPackages(s.vendorPackages||{});
    setCateringType(s.cateringType||"");setCakeType(s.cakeType||"");
    setInviteType(s.inviteType||"");setGifts(s.gifts||[]);
    setGiftQuantities(s.giftQuantities||{});
    setChecked(s.checked||{});
    setSelectedActivities(s.selectedActivities||[]);
    setSelectedEntryExperiences(s.selectedEntryExperiences||[]);
    setEntryExperiencesSkipped(!!s.entryExperiencesSkipped);
    if(s.customCatering) setCustomCatering(s.customCatering);
    if(s.customDecor) setCustomDecor(migrateDecorAreaKeys(s.customDecor));
    setDecorFocusAreas((s.decorFocusAreas||[]).filter(id=>DECOR_FOCUS_AREAS[id]));
    if(s.customActivities) setCustomActivities(s.customActivities);
    if(s.customEventName) setCustomEventName(s.customEventName);
    if(s.customEventDesc) setCustomEventDesc(s.customEventDesc);
    setSavedPlan(null);
  }

  if(!occasion){navigate("/occasions");return null;}

  const hub=HUB_ROUTES[slug];
  const withTheme=planMode==="with";
  // Once a theme is picked, it becomes the page's accent + background for every step from
  // here on — Services, Fun, Gifts, Plan all read as "this event, in this theme" instead of
  // generic brand gold. Falls back to the brand defaults for the un-themed "Jump Straight In"
  // path, so that flow is pixel-identical to before.
  const themed = withTheme && !!theme;
  const gold = themed ? themeColor(theme.tags) : BRAND_GOLD;
  const goldLt = themed ? lightenHex(gold, 0.3) : BRAND_GOLD_LT;
  const goldRgb = themed ? hexToRgb(gold) : "196,122,46";
  const border = themed ? `rgba(${goldRgb},0.2)` : BRAND_BORDER;
  const occAccent = themed ? gold : (OCC_ACCENT[slug]||gold);
  const equipment=getEquipment(slug,guests);
  const recommended=getRecommended(occasion,theme,ageGroups,venueType,budget,guests,categoryInsights);

  // Fire the real-customer tracking session once the customer actually reaches the
  // Services step (step 3) — same "shown" moment EventPlanning.jsx uses. Guarded
  // inside the hook itself against re-firing for the same eventType on re-renders.
  useEffect(()=>{
    if(step!==3||!occasion?.name) return;
    startSession({
      eventType: occasion.name,
      guestCount: Number(guests)||0,
      budgetRange: budget ? String(budget) : "",
      city: city||"",
      venueType: venueType||"",
      ageGroups: ageGroups||[],
      userId: null,
      recommendedServices: [...recommended],
      essentialServices: getEssentialCategories(occasion),
    });
  },[step, occasion?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Theme gallery grid — superseded by the upfront carousel overlay (above) for normal
     navigation; next()/back() no longer route through step 2, so this only still renders
     for an old saved draft that happens to be sitting on step 2. Left in place rather than
     deleted so such a draft doesn't hit a blank step. */
  const renderThemeGallery=()=>{
    const VIBES=[
      {label:"Soft & Intimate",  tags:["pastel","floral","soft","pink","dreamy","nursery","gentle","light","baby","minimal","white"]},
      {label:"Grand & Celebratory",tags:["gold","royal","elegant","glam","red-carpet","luxe","premium","formal","opulent"]},
      {label:"Playful & Fun",    tags:["fun","neon","glow","dance","teen","colourful","bold","jungle","safari","teddy","bear","cute","cartoon","vibrant"]},
      {label:"Warm & Traditional",tags:["bollywood","indian","marigold","ghazal","sufi","classic","heritage","traditional","stars","twinkle"]},
    ];
    const filteredThemes=(occasion.decorThemes||[]).filter(t=>{
      if(!vibeFilter) return true;
      const vibe=VIBES.find(v=>v.label===vibeFilter);
      if(!vibe) return true;
      return (t.tags||[]).some(tag=>vibe.tags.some(vt=>tag.toLowerCase().includes(vt)||vt.includes(tag.toLowerCase())));
    });
    const displayThemes=filteredThemes.length>0?filteredThemes:(occasion.decorThemes||[]);
    return(
      <>
        <div style={{marginBottom:14}}>
          <div style={{fontSize:10,fontWeight:700,color:muted,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:7}}>Filter by vibe</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
            {VIBES.map(v=>{
              const sel=vibeFilter===v.label;
              return(
                <button key={v.label} onClick={()=>setVibeFilter(sel?null:v.label)}
                  style={{fontSize:11.5,fontWeight:sel?700:500,color:sel?gold:muted,background:sel?`rgba(${goldRgb},0.1)`:"rgba(28,9,0,0.04)",border:`1px solid ${sel?`rgba(${goldRgb},0.3)`:"rgba(28,9,0,0.1)"}`,borderRadius:100,padding:"5px 12px",cursor:"pointer",fontFamily:font,transition:"all 0.15s"}}>
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {displayThemes.map((t,i)=>{
            const sel=theme?.name===t.name;
            const tc=themeColor(t.tags);
            const te=themeEmoji(t.tags);
            const isLast=i===(occasion.decorThemes||[]).length-1;
            const isOdd=(occasion.decorThemes||[]).length%2===1;
            return(
              <button key={i} onClick={()=>setTheme(sel?null:t)}
                style={{padding:0,borderRadius:16,border:`2px solid ${sel?gold:"rgba(196,122,46,0.13)"}`,background:"#fff",cursor:"pointer",textAlign:"left",transition:"all 0.18s",overflow:"hidden",boxShadow:sel?"0 4px 20px rgba(196,122,46,0.22)":"0 1px 5px rgba(0,0,0,0.06)",gridColumn:(isOdd&&isLast)?"1 / -1":"auto"}}
              >
                <div style={{position:"relative",height:isOdd&&isLast?160:140,overflow:"hidden",background:`linear-gradient(160deg,${tc}66,${tc}28)`}}>
                  <div style={{position:"absolute",inset:0}}>
                    {[
                      {top:"10%",left:"8%",size:16,rot:-12,op:0.4},
                      {bottom:"38%",right:"10%",size:14,rot:10,op:0.32},
                    ].map((p,pi)=>themeProps(t.tags)[pi%themeProps(t.tags).length]&&(
                      <span key={pi} style={{position:"absolute",top:p.top,left:p.left,right:p.right,bottom:p.bottom,fontSize:p.size,opacity:p.op,transform:`rotate(${p.rot}deg)`}}>
                        {themeProps(t.tags)[pi%themeProps(t.tags).length]}
                      </span>
                    ))}
                  </div>
                  <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                    <span style={{fontSize:isOdd&&isLast?44:36,filter:"drop-shadow(0 2px 8px rgba(0,0,0,0.12))"}}>{te}</span>
                  </div>
                  <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.62) 0%,transparent 55%)"}}/>
                  <div style={{position:"absolute",bottom:10,left:10,right:32}}>
                    <span style={{fontSize:12,fontWeight:800,color:"#fff",lineHeight:1.25,textShadow:"0 1px 4px rgba(0,0,0,0.4)"}}>{t.name}</span>
                  </div>
                  {sel&&(
                    <div style={{position:"absolute",top:8,right:8,width:22,height:22,borderRadius:"50%",background:gold,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 2px 8px rgba(0,0,0,0.2)"}}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                    </div>
                  )}
                </div>
                <div style={{padding:"9px 11px 11px"}}>
                  <div style={{fontSize:11,color:muted,lineHeight:1.5,marginBottom:6}}>{t.desc}</div>
                  <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
                    {(t.tags||[]).slice(0,2).map(tag=>(
                      <span key={tag} style={{fontSize:9,fontWeight:600,color:"rgba(30,15,0,0.38)",background:"rgba(28,9,0,0.05)",borderRadius:100,padding:"2px 7px"}}>{tag}</span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        {!theme&&<p style={{fontSize:12,color:"rgba(30,15,0,0.28)",textAlign:"center",marginTop:16}}>Tap any style to select — or press "Skip" to continue without one</p>}
        {theme&&(
          <div style={{marginTop:16,padding:"12px 16px",borderRadius:12,background:`rgba(196,122,46,0.06)`,border:`1px solid rgba(196,122,46,0.18)`,display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:16}}>{themeEmoji(theme.tags)}</span>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:12,fontWeight:700,color:gold}}>"{theme.name}" selected</div>
              <div style={{fontSize:11,color:muted,marginTop:1}}>Décor, gifts and tips will all match this look</div>
            </div>
            <button onClick={()=>setTheme(null)} style={{fontSize:11,color:muted,background:"none",border:"none",cursor:"pointer",padding:"4px 8px",fontFamily:font}}>Clear</button>
          </div>
        )}
      </>
    );
  };
  const tasksDone=Object.values(checked).filter(Boolean).length;
  const tasksTotal=(occasion.checklist||[]).length;
  const catVendors=vendors.filter(v=>ALL_VENDORS.includes(v));
  const timeline=buildTimeline(date,vendors);
  const budgetSplit=buildBudgetSplit(budget, vendors, vendorPackages, {
    guests, venueType, theme, ageGroups, occasionName:occasion.name, occasion,
    selectedEntryExperiences, selectedActivities, customActivities, gifts, giftQuantities, ghProducts, realBudgetShare,
  });

  /* vendor link URL */
  const vendorUrl=(cat)=>{
    const params=new URLSearchParams({serviceType:cat});
    if(city.trim()) params.set("city",city.trim());
    if(venueType) params.set("venueType",venueType);
    return `/listings?${params.toString()}`;
  };

  /* ── Plan step, section C: "Selected services & experiences" — grouped into
     paragraph-led mini-sections (one sentence naming what's included, then the
     items below) instead of a flat invoice-style row list, per the redesign. */
  const renderSelectedItemsSection=()=>{
    const STATUS_STYLE={
      "Selected":{bg:"rgba(34,197,94,0.1)",color:"#16a34a"},
      "Sourced price":{bg:"rgba(22,163,74,0.16)",color:"#15803d"},
      "Estimate available":{bg:"rgba(196,122,46,0.1)",color:gold},
      "Quote required":{bg:"rgba(28,9,0,0.06)",color:muted},
    };
    // Quantity-confidence badges — deliberately never say "Confirmed": nothing is
    // vendor-booked at this planning stage (that only happens later, at Review &
    // Pay). Suggested/Estimated are Tendr's own recommendation; To be decided means
    // there's no reasonable basis for a number yet (see estimateDecorQty above).
    const QTY_TIER_STYLE={
      "Suggested":{bg:"rgba(196,122,46,0.1)",color:gold},
      "Estimated":{bg:"rgba(196,122,46,0.1)",color:gold},
      "To be decided":{bg:"rgba(28,9,0,0.06)",color:muted},
    };
    // Pure data (same shape the PDF generator consumes) — onEdit is UI-only,
    // added back here per row since buildPlanGroups can't know about the
    // component's step/editing-service setters.
    const groups=buildPlanGroups(occasion,{catVendors,vendorPackages,guests,venueType,theme,ageGroups,decorFocusAreas,customDecor,selectedEntryExperiences,selectedActivities,customActivities,gifts,giftQuantities,ghProducts}).map(g=>({
      ...g,
      rows:g.rows.map(r=>{
        let onEdit;
        if(r.key==="theme") onEdit=()=>setStep(3);
        else if(r.key.startsWith("v-")){ const v=r.key.slice(2); onEdit=()=>(ALL_VENDORS.includes(v)?setEditingService(v):setStep(3)); }
        else if(r.key.startsWith("ee-")) onEdit=()=>setStep(4);
        else if(r.key.startsWith("act-")||r.key.startsWith("cact-")) onEdit=()=>setStep(5);
        else if(r.key.startsWith("gift-")) onEdit=()=>setStep(6);
        return {...r, onEdit};
      }),
    }));

    if(!groups.length) return null;

    return(
      <div style={{marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
          <div style={{width:28,height:28,borderRadius:8,background:`rgba(196,122,46,0.1)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
          </div>
          <span style={{fontSize:16,fontWeight:800,color:ink,fontFamily:serif}}>Selected services & experiences</span>
          <div style={{flex:1,height:1,background:`rgba(196,122,46,0.12)`}}/>
        </div>
        {/* Required alongside every quantity on this plan — Tendr's own planning
            recommendation, never a vendor commitment (nothing is booked yet). */}
        <div style={{display:"flex",alignItems:"flex-start",gap:7,marginBottom:14,padding:"9px 11px",borderRadius:10,background:"rgba(196,122,46,0.05)",border:`1px solid rgba(196,122,46,0.15)`}}>
          <span style={{fontSize:12,flexShrink:0,marginTop:0.5}}>ℹ️</span>
          <span style={{fontSize:11.5,color:muted,lineHeight:1.5}}>
            All quantities are initial recommendations based on your event requirements. Final quantities, deliverables and pricing will be discussed and confirmed with vendors during the booking process.
          </span>
        </div>
        {groups.map(g=>(
          <div key={g.label} style={{marginBottom:16,padding:"16px 16px 14px",borderRadius:14,background:"#fff",border:`1px solid ${border}`}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:7}}>
              <div style={{fontSize:14,fontWeight:800,color:ink,fontFamily:serif}}>{g.label}</div>
              {g.label==="Services"&&(
                <button onClick={()=>setStep(3)} style={{fontSize:11.5,fontWeight:700,color:gold,background:"none",border:"none",cursor:"pointer",padding:0,fontFamily:font}}>Edit All Services →</button>
              )}
            </div>
            <div style={{fontSize:13,color:ink,lineHeight:1.6,marginBottom:12}}>{g.paragraph}</div>
            {g.rows.map((r,ri)=>{
              const s=STATUS_STYLE[r.status]||STATUS_STYLE["Selected"];
              return(
                <div key={r.key} style={{padding:"12px 0",borderTop:ri>0?`1px solid rgba(28,9,0,0.07)`:"none"}}>
                  <div style={{display:"flex",alignItems:"center",gap:11}}>
                    <span style={{fontSize:15,flexShrink:0,width:36,height:36,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(196,122,46,0.08)",borderRadius:9}}>{r.icon}</span>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:7,flexWrap:"wrap",marginBottom:(r.sub||r.meta)?2:0}}>
                        <span style={{fontSize:14.5,fontWeight:700,color:ink}}>{r.title}</span>
                        <span style={{fontSize:9.5,fontWeight:700,color:s.color,background:s.bg,borderRadius:100,padding:"2.5px 8px",flexShrink:0}}>{r.status}</span>
                      </div>
                      {r.sub&&<div style={{fontSize:12,color:muted}}>{r.sub}{r.price?` · ${r.price}`:""}</div>}
                      {r.meta&&<div style={{fontSize:12,color:muted}}>{r.meta}</div>}
                    </div>
                    <button onClick={r.onEdit} style={{fontSize:11,fontWeight:700,color:gold,background:"none",border:"none",cursor:"pointer",padding:0,flexShrink:0,fontFamily:font}}>Edit</button>
                  </div>
                  {r.description&&<div style={{margin:"8px 0 0 47px",fontSize:13,color:ink,lineHeight:1.6}}>{r.description}</div>}
                  {(()=>{
                    const hasItems=(r.locationGroups?.length>0)||(r.items?.length>0);
                    const rowOpen=!!openItemRows[r.key];
                    return(<>
                    {hasItems&&(
                      <button onClick={()=>toggleItemRow(r.key)} style={{display:"flex",alignItems:"center",gap:6,margin:"8px 0 0 47px",padding:0,background:"none",border:"none",cursor:"pointer",fontSize:11.5,fontWeight:700,color:gold,fontFamily:font}}>
                        {rowOpen?"Hide items":"Show items"}
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="3" strokeLinecap="round" style={{transform:rowOpen?"rotate(180deg)":"none",transition:"transform 0.2s"}}><polyline points="6 9 12 15 18 9"/></svg>
                      </button>
                    )}
                    {rowOpen&&r.locationGroups?.length>0?(
                    <div style={{margin:"10px 0 0 47px",display:"flex",flexDirection:"column",gap:12}}>
                      {r.locationGroups.map((grp,gi)=>(
                        <div key={gi}>
                          <div style={{fontSize:13,fontWeight:800,color:gold,marginBottom:6}}>📍 {grp.location}</div>
                          <div style={{display:"flex",flexDirection:"column",gap:1}}>
                            {grp.items.map((it,i)=>{
                              const ts=QTY_TIER_STYLE[it.tier];
                              return(
                                <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,padding:"6px 0",borderTop:i>0?"1px solid rgba(28,9,0,0.05)":"none"}}>
                                  <span style={{fontSize:13,color:ink,lineHeight:1.4}}>{it.name}</span>
                                  <span style={{display:"inline-flex",alignItems:"center",gap:6,flexShrink:0}}>
                                    {it.qty!=null&&<span style={{fontSize:12.5,fontWeight:700,color:ink}}>×{it.qty}</span>}
                                    <span style={{fontSize:9,fontWeight:700,color:ts.color,background:ts.bg,borderRadius:100,padding:"2px 7px",whiteSpace:"nowrap"}}>{it.tier}</span>
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    ):rowOpen&&r.items?.length>0?(
                    <ul style={{margin:"10px 0 0 47px",padding:0,listStyle:"none",display:"flex",flexDirection:"column",gap:4}}>
                      {r.items.map((it,i)=>(
                        <li key={i} style={{fontSize:13,color:muted,lineHeight:1.45,display:"flex",alignItems:"flex-start",gap:6}}>
                          <span style={{color:gold,flexShrink:0}}>•</span>{it}
                        </li>
                      ))}
                    </ul>
                    ):!hasItems&&r.note?(
                    <div style={{margin:"6px 0 0 47px",fontSize:13,color:muted,lineHeight:1.45}}>{r.note}</div>
                    ):null}
                    </>);
                  })()}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  // Assembles the real plan data the PDF generator draws from (see
  // src/utils/eventPlanPdfGenerator.js) — calls the same pure builder
  // functions the interactive story slides already use, so the PDF can never
  // show different numbers than the page the customer is looking at.
  const buildPlanDataForPdf=()=>{
    const groups=buildPlanGroups(occasion,{catVendors,vendorPackages,guests,venueType,theme,ageGroups,decorFocusAreas,customDecor,selectedEntryExperiences,selectedActivities,customActivities,gifts,giftQuantities,ghProducts});
    const journey=buildEventJourney(occasion,{celebrantName,guests,venueType,city,theme,decorFocusAreas,customDecor,selectedEntryExperiences,vendors,cateringType,cakeType,customCatering,selectedActivities,customActivities,gifts});
    const itinerary=buildItinerary(occasion,{guests,vendors,selectedActivities,venueType,ageGroups,startTime:eventStartTime});
    const prep=buildPreparationJourney(occasion,{timeline,vendors,date,budget,city,selectedEntryExperiences,entryExperiencesSkipped,selectedActivities,customActivities,gifts});
    const budgetText=computedBudget?`${fmtNum(computedBudget.min)} – ${fmtNum(computedBudget.max)}`:budget?fmtNum(Number(budget)):`${fmtNum(occasion.budgetMin)} – ${fmtNum(occasion.budgetMax)}`;
    return {
      occasionName:occasion.name, celebrantName, guests, budgetText,
      date:date?new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"",
      city, venueType, groups, journey, itinerary, itineraryLate:itineraryRunsLate(itinerary),
      prep, timeline, equipment, checklist:occasion.checklist||[], budgetSplit,
    };
  };

  // "Share with Tendr Team" (step 8) — extracted so it can run either right
  // away (already logged in) or automatically once AuthModal reports success,
  // with no navigation in between so nothing here is ever re-entered.
  const sendPlanToChat=async()=>{
    const planText = buildPlanText(occasion,{guests,date,city,venueType,theme,vendors,vendorPackages,budget,ageGroups,selectedActivities,customActivities,celebrantName,gifts,giftQuantities,selectedEntryExperiences,ghProducts});
    const pdfToken=await buildPlanPdfChatToken(buildPlanDataForPdf(),occasion.name);
    openOccasionsChat(pdfToken?`${planText}\n\n${pdfToken}`:planText);
    try{
      const sp={eventDetails:{eventType:occasion.name,date,location:city,guests,budget},vendorSlots:vendors.map(cat=>({category:cat,vendorName:"",estimatedCost:0,status:"Pending"})),selectedPackages:vendorPackages,chatSent:true,slug};
      localStorage.setItem("tendr_smart_plan",JSON.stringify(sp));
      window.dispatchEvent(new CustomEvent("tendr:plan-confirmed"));
    }catch{}
  };

  const smartVendors=getSmartVendors(occasion,theme,ageGroups,venueType,budget,guests,7,categoryInsights);
  const mainVendors=vendors.filter(v=>ALL_VENDORS.includes(v));
  const allVendorsChosen=mainVendors.length>0&&mainVendors.every(v=>vendorPackages[v]!==undefined&&vendorPackages[v]!==null);
  // per-vendor budget allocation (used for package tier highlighting)
  const perVendorBudget=budget&&mainVendors.length?Math.round(Number(budget)/mainVendors.length):null;

  /* Cross-sell strip — shown under a category's chosen package, pointing at up to 2
     other already-recommended categories (from getRecommended()) the customer hasn't
     added yet. Reuses the existing recommendation data, just a new presentation layer. */
  const renderCrossSell=(excludeV)=>{
    const picks=[...recommended].filter(c=>c!==excludeV&&!vendors.includes(c)&&ALL_VENDORS.includes(c)).slice(0,2);
    if(!picks.length) return null;
    return(
      <div style={{marginTop:10,paddingTop:10,borderTop:"1px dashed rgba(196,122,46,0.15)"}}>
        <div style={{fontSize:9.5,fontWeight:700,color:muted,marginBottom:7}}>Pairs well with your event:</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
          {picks.map(c=>(
            <button key={c} onClick={()=>toggleVendor(c)}
              style={{display:"inline-flex",alignItems:"center",gap:5,padding:"6px 11px",borderRadius:100,border:"1.5px solid rgba(196,122,46,0.25)",background:"#fff",color:gold,fontSize:11.5,fontWeight:700,cursor:"pointer",fontFamily:font}}>
              <span style={{fontSize:12}}>+</span>{c}
            </button>
          ))}
        </div>
      </div>
    );
  };

  // Creates the backend EventPlan (and syncs wizard selections to it) exactly once per
  // session — shared by the manual step 6→7 transition AND the quick-plan path below, so
  // a plan built either way actually gets a real, saved record instead of only living in
  // frontend state. Accepts overrides for the fields quick-plan just set, since reading
  // them straight off component state here would race React's async state updates and
  // save stale (pre-auto-fill) values.
  const ensureEventPlanCreated=(overrides={},onCreated)=>{
    if(!(token && occasion && date && guests && city)) return;
    const svcList=overrides.vendors??vendors;
    const giftList=overrides.gifts??gifts;
    const giftQty=overrides.giftQuantities??giftQuantities;
    const actList=overrides.selectedActivities??selectedActivities;
    const entryList=overrides.selectedEntryExperiences??selectedEntryExperiences;
    const decorAreaList=overrides.decorFocusAreas??decorFocusAreas;
    const decorItemsMap=overrides.customDecor??customDecor;
    // Caterer's own "Fix your menu yourself" builder is a real edit/keep signal too
    // (same shape as the generic package-item editor above) — folded into the same
    // customPackageItems map under the 'Caterer' key so it reaches the same learning
    // pipeline, without needing a separate backend field. Only when it's actually been
    // used — an untouched Caterer selection has no edit to learn from.
    const caterDishes=Object.values(customCatering.dishes||{}).flat();
    const pkgItemsMap=caterDishes.length
      ? {...(overrides.customPackageItems??customPackageItems),Caterer:caterDishes}
      : (overrides.customPackageItems??customPackageItems);
    // Snapshots this plan's gift spend at save time, resolved from the same gift-hamper
    // catalog (sortedGifts) the customer was actually shown — nothing on the backend
    // tracks a real per-item gift price, so this is the only point where that number is
    // known at all. Lets GET /quick-plan/insights learn a real gift-budget-share per
    // occasion (see scoreGift's realGiftBudgetShare) instead of relying solely on the
    // flat 12%-of-budget guess for occasions with no dedicated research.
    const giftSpendEstimate=computeGiftSpend(giftList,giftQty,sortedGifts,guests);
    const patchWizardSelections=(planId)=>{
      fetch(`${BASE_URL}/event-plans/${planId}/wizard-selections`,{
        method:'PATCH',
        headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
        credentials:'include',
        body:JSON.stringify({
          selectedTheme: theme?.name||'',
          giftSelections: giftList.map(name=>({name,qty:giftQty[name]||1})),
          giftSpendEstimate,
          selectedActivities: actList,
          customActivities,
          selectedEntryExperiences: entryList,
          decorFocusAreas: decorAreaList,
          customDecor: decorItemsMap,
          customPackageItems: pkgItemsMap,
        }),
      }).catch(()=>{});
    };
    try{
      if(createdPlanId){
        // Already created earlier this session (e.g. user went back to step 6 and forward again) — just sync selections.
        patchWizardSelections(createdPlanId);
        if(onCreated) onCreated(createdPlanId);
      } else if(!sessionStorage.getItem('tendr_early_plan_created')){
        sessionStorage.setItem('tendr_early_plan_created','1');
        fetch(`${BASE_URL}/event-plans`,{
          method:'POST',
          headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
          credentials:'include',
          body:JSON.stringify({
            bookingType:'you-do-it',
            eventName: occasion.name,
            eventType: occasion.name,
            guests: String(guests),
            location: city,
            date,
            budget: budget ? String(budget) : '',
            additionalInfo: '',
            selectedServices: svcList.map(toBackendServiceType),
            finalisedVendors: {},
          }),
        }).then(res=>{
          if(!res.ok){ console.warn('[event-plan] create failed', res.status); return null; }
          return res.json();
        }).then(data=>{
          if(data?.eventPlan?._id){
            setCreatedPlanId(data.eventPlan._id);
            patchWizardSelections(data.eventPlan._id);
            if(onCreated) onCreated(data.eventPlan._id);
          }
        }).catch(()=>{ try{sessionStorage.removeItem('tendr_early_plan_created');}catch{} });
      }
    }catch{}
  };

  /* navigation */
  const next=()=>{
    // Theme (when wanted) is resolved upfront by the carousel overlay below, before step 1
    // is even interactive — so step 1 always moves straight to Services, never back through
    // the legacy embedded theme step.
    if(step===1){setStep(3);return;}
    if(step===2){setStep(3);return;}
    if(step===3){trackIgnored(vendors);setStep(4);return;}
    if(step===4){
      if(selectedEntryExperiences.length===0) setEntryExperiencesSkipped(true);
      setStep(5);
      return;
    }
    if(step===6){
      ensureEventPlanCreated();
      // If "Get My Full Plan Ready" ran this session, this is the first point after
      // it where the customer has had a chance to change any of its picks — compare
      // live state back against the snapshot taken at pick time and report kept vs
      // changed, so GET /quick-plan/insights has something real to read for next time.
      const sessionId=quickPlanSessionIdRef.current;
      const snapshot=quickPlanSnapshotRef.current;
      if(sessionId && snapshot){
        const keptPicks=[
          ...snapshot.activities.map(name=>({pickType:'activity',name,kept:selectedActivities.includes(name)})),
          ...snapshot.entryExperiences.map(name=>({pickType:'entryExperience',name,kept:selectedEntryExperiences.includes(name)})),
          ...snapshot.gifts.map(name=>({pickType:'gift',name,kept:gifts.includes(name)})),
          ...(snapshot.decorFocusAreas||[]).map(name=>({pickType:'decorFocusArea',name,kept:decorFocusAreas.includes(name)})),
          ...Object.entries(snapshot.customDecor||{}).flatMap(([areaId,items])=>items.map(item=>({pickType:'decorItem',name:`${areaId}::${item}`,kept:(customDecor[areaId]||[]).includes(item)}))),
        ];
        fetch(`${BASE_URL}/quick-plan/session/${sessionId}/kept`,{
          method:'PATCH',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({picks:keptPicks}),
        }).catch(()=>{});
        quickPlanSnapshotRef.current=null; // only report once per run
      }
    }
    setStep(s=>Math.min(s+1,8));
  };
  const back=()=>{
    if(step===1){navigate(-1);return;}
    if(step===2){setStep(1);return;}
    if(step===3){setStep(1);return;}
    setStep(s=>s-1);
  };
  const canNext=()=>{
    if(step===1) return guests>0 && !!date && !!eventStartTime && !!venueType && city.trim().length>0;
    return true;
  };
  const step1Hint=()=>{
    if(!date) return "Set your event date →";
    if(!eventStartTime) return "Give us an approx. start time →";
    if(!venueType) return "Pick a venue type →";
    if(!city.trim()) return "Add your city →";
    return "Next: Services →";
  };

  // "Make it even better" tips — lives on the "Tendr wishes you" reveal page (step 7),
  // not the final blueprint, so used from there only.
  const getPlanTips=()=>{
    const guestStr=guests===1?"1 guest":`${guests} guests`;
    const tips=[];
    if(!budget||Number(budget)<=0) tips.push({t:"Confirm your budget",d:`Run the Price Estimator for ${occasion.name} with ${guestStr} to get real ₹ ranges before you start calling vendors — it stops the first few quotes from anchoring you too high.`,action:()=>openPriceEstimator({occasion:occasion.name,onFinalise:(avg)=>setBudget(String(avg))})});
    if(vendors.length<2) tips.push({t:"Add more services",d:`Only ${vendors.length} service${vendors.length===1?"":"s"} picked so far — most ${occasion.name} plans need at least catering and decor booked together so timings don't clash.`,action:()=>setStep(3)});
    if(date){
      const daysOut=Math.ceil((new Date(date+"T00:00:00")-new Date())/86400000);
      if(daysOut>=0&&daysOut<14) tips.push({t:"Book soon — date is close",d:`Your event is ${daysOut<=0?"today or has passed":`only ${daysOut} day${daysOut===1?"":"s"} away`} — decorators and photographers get booked out fastest, so confirm those first.`,action:()=>setStep(3)});
    }
    if(selectedEntryExperiences.length===0&&!entryExperiencesSkipped) tips.push({t:"Explore entrance ideas",d:"You haven't looked at Entry Experiences yet — a balloon tunnel or themed welcome is an easy way to make the arrival memorable.",action:()=>setStep(4)});
    if(selectedActivities.length===0&&customActivities.length===0) tips.push({t:"Add an activity",d:"No entertainment or games added yet — even one simple activity keeps guests engaged once the main event winds down.",action:()=>setStep(5)});
    if(gifts.length===0) tips.push({t:"Pick return gifts",d:"You haven't chosen any gifts or favours yet — these are easy to forget until the week of the event.",action:()=>setStep(6)});
    if(!city.trim()) tips.push({t:"Add your city",d:"Without a city we can't match you to local vendors or show realistic pricing — add it in the first step.",action:()=>setStep(1)});
    return tips.slice(0,2);
  };

  const toggleVendor=c=>{
    const isRec=recommended.has(c);
    setVendors(v=>{
      if(v.includes(c)){
        if(isRec) trackDeselect(c);
        return v.filter(x=>x!==c);
      }
      if(isRec){ trackClick(c); trackSelect(c); }
      return [...v,c];
    });
  };
  const toggleGift=n=>{
    const already=gifts.includes(n);
    const product=ghProducts.find(p=>p.name===n);
    // Some hampers have a minimum order quantity above 1 — start the local
    // quantity there too, so the stepper shown in the wizard matches what the
    // real cart (below) actually holds instead of silently diverging from it.
    const startQty=product?.minOrderQuantity||1;
    setGifts(g=>{
      if(already){
        setGiftQuantities(q=>{const nq={...q};delete nq[n];return nq;});
        return g.filter(x=>x!==n);
      }
      return [...g,n];
    });
    if(!already) setGiftQuantities(q=>({...q,[n]:startQty}));
  };
  const toggleAge=id=>setAgeGroups(a=>a.includes(id)?a.filter(x=>x!==id):[...a,id]);

  const addCustomVendor=()=>{
    if(!customVendor.trim())return;
    if(!vendors.includes(customVendor.trim())) toggleVendor(customVendor.trim());
    setCustomVendor("");
  };

  /* styles */
  const canProceed=canNext();
  const btnPrimary={minWidth:90,padding:"7px 13px",borderRadius:9,border:"none",background:canProceed?occAccent:"rgba(28,9,0,0.06)",color:canProceed?"#fff":"rgba(28,9,0,0.30)",fontSize:12.5,fontWeight:700,cursor:canProceed?"pointer":"not-allowed",fontFamily:font,transition:"all 0.2s",letterSpacing:"0.01em",boxShadow:canProceed?"0 6px 20px rgba(28,9,0,0.18)":"none"};
  const btnGhost={padding:"7px 11px",borderRadius:9,border:`1px solid rgba(28,9,0,0.15)`,background:"transparent",color:"rgba(28,9,0,0.50)",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:font,transition:"all 0.18s",whiteSpace:"nowrap"};
  const sLabel={fontSize:12,fontWeight:600,color:"rgba(28,9,0,0.45)",textTransform:"uppercase",letterSpacing:"0.10em",marginBottom:14,fontFamily:font};
  const fieldCard={background:"#fff",borderRadius:12,padding:"22px 22px",border:`1px solid rgba(196,122,46,0.18)`,marginBottom:14,transition:"border-color 0.2s"};

  /* fully personalized gift sort — real gift-hamper catalog, scored the same way
     the old occasion-themed inspiration cards were (theme + age groups + budget),
     then nudged by real pick/keep history — this is the single list both the
     manual Gifts step and "Get My Full Plan Ready" read, so both benefit. */
  const sortedGifts=ghProducts.map(p=>{
    const base={name:p.name, desc:p.category||"", price:`₹${Number(p.pricePerUnit||0).toLocaleString("en-IN")}`, image:p.images?.[0]||null, product:p};
    const scored={...base,...scoreGift(base,{theme,ageGroups,budget,guests,occasionId:occasion.id,realGiftBudgetShare})};
    return {...scored,score:applyPlanInsightsBoost('gift',scored.name,scored.score)};
  }).sort((a,b)=>b.score-a.score);

  // "Get My Full Plan Ready" — auto-fills Services/Entry Experience/Entertainment/Gifts
  // from the exact same scored suggestion logic the manual steps use (never invents
  // picks), then shows the building overlay before jumping to the step 7 reveal. The
  // customer can still Back into any step afterward and change what was auto-picked.
  const startQuickPlan=()=>{
    const svc=[...new Set([...getEssentialCategories(occasion),...notesKeywords])];
    if(svc.length) setVendors(svc);

    // Pick a real package for each quick-plan service too — the "Standard"/most-
    // popular tier where one exists — so the plan shows an actual selection
    // instead of "Quote required" on every single service.
    const svcPackages={};
    svc.forEach(v=>{
      if(!ALL_VENDORS.includes(v)) return;
      const pkgs=getVendorPackagesWithReal(v,occasion.name,{guests,venueType,theme,ageGroups});
      if(!pkgs?.length) return;
      // Real guest-banded pricing picks the tier when it actually matches this guest
      // count; otherwise falls back to the popular/Standard tier exactly as before.
      const dataPick=recommendPackageTier(pkgs,occasion.name,v,guests);
      if(dataPick.sourced){ svcPackages[v]=dataPick.tierIndex; return; }
      const popularIdx=pkgs.findIndex(p=>p.popular);
      svcPackages[v]=popularIdx>=0?popularIdx:Math.min(1,pkgs.length-1);
    });
    if(Object.keys(svcPackages).length) setVendorPackages(svcPackages);

    // When Decorator is one of the auto-picked services, also auto-pick where
    // the decor actually goes — using the same occasion+venue-aware suggestion
    // logic shown elsewhere as "✦ suggested", instead of a hardcoded pair — so
    // the plan summary shows a real "location → items" breakdown that actually
    // fits the venue (e.g. no "stage-backdrop" default at a small home venue).
    let quickDecorAreas=[];
    let quickDecorItemsByArea={};
    if(svc.includes("Decorator")){
      const suggestedAreas=getSuggestedDecorFocusAreas(occasion,{venueType,guests});
      // Same candidate pool and count as before (top 2 suggested areas) — real
      // pick history only re-orders within that pool, same cap as everywhere
      // else applyPlanInsightsBoost is read.
      quickDecorAreas=suggestedAreas
        .map((id,origIdx)=>({id,origIdx,score:applyPlanInsightsBoost('decorFocusArea',id,1)}))
        .sort((a,b)=>b.score-a.score||a.origIdx-b.origIdx)
        .map(o=>o.id)
        .slice(0,2)
        .filter(id=>DECOR_FOCUS_AREAS[id]);
      if(quickDecorAreas.length){
        quickDecorItemsByArea=Object.fromEntries(quickDecorAreas.map(id=>[id,getDecorAreaItems(id, occasion?.id,(areaId,item)=>applyPlanInsightsBoost('decorItem',`${areaId}::${item}`,1))]));
        setDecorFocusAreas(quickDecorAreas);
        setCustomDecor(quickDecorItemsByArea);
      }
    }

    // Each list below is re-ranked with this occasion's own quick-plan history
    // (applyPlanInsightsBoost) before picking the top ones — a nudge on top of
    // the fixed formula, not a replacement for it, and scoped to quick-plan's own
    // picks only (the manual steps elsewhere still use the plain scores).
    const entrySugg=getEntryExperienceSuggestions(occasion,{ageGroups,guests,venueType,budget:Number(budget)||0})
      .map(e=>({...e,score:applyPlanInsightsBoost('entryExperience',e.id,e.score)}))
      .sort((a,b)=>b.score-a.score);
    const entryList=entrySugg.length?[entrySugg[0].id]:[];
    if(entryList.length){ setSelectedEntryExperiences(entryList); setEntryExperiencesSkipped(false); }
    else setEntryExperiencesSkipped(true);

    const actSugg=Object.values(getActivitySuggestions(occasion,{ageGroups,theme})).flat()
      .map(a=>({...a,score:applyPlanInsightsBoost('activity',a.id,a.score)}))
      .sort((a,b)=>b.score-a.score);
    const topActivities=actSugg.slice(0,2).map(a=>a.id);
    if(topActivities.length){
      setSelectedActivities(topActivities);
    }

    // sortedGifts above is already boosted with real pick/keep history — no need
    // to re-apply it here.
    const boostedGifts=sortedGifts;
    const curatedGifts=boostedGifts.filter(g=>g.score>=4);
    const topGiftPicks=(curatedGifts.length?curatedGifts:boostedGifts).slice(0,2);
    const topGifts=topGiftPicks.map(g=>g.name);
    const topGiftQuantities=topGifts.reduce((o,n)=>({...o,[n]:1}),{});
    if(topGifts.length){
      setGifts(topGifts);
      setGiftQuantities(topGiftQuantities);
    }

    // Log this run for "Get My Full Plan Ready"'s own tracking loop (separate from
    // the vendor-category recommender) — vendor/package picks deliberately excluded,
    // this tracks the actual plan content (activities/entry experience/gifts) the
    // feature is meant to improve. Fired from ensureEventPlanCreated's onCreated so
    // the session is linked to a real planId even on this run's very first save,
    // instead of racing the async POST /event-plans above.
    quickPlanSnapshotRef.current={activities:topActivities,entryExperiences:entryList,gifts:topGifts,decorFocusAreas:quickDecorAreas,customDecor:quickDecorItemsByArea};
    const picks=[
      ...topActivities.map(name=>({pickType:'activity',name,score:actSugg.find(a=>a.id===name)?.score||0})),
      ...entryList.map(name=>({pickType:'entryExperience',name,score:entrySugg.find(e=>e.id===name)?.score||0})),
      ...topGifts.map(name=>({pickType:'gift',name,score:boostedGifts.find(g=>g.name===name)?.score||0})),
      ...quickDecorAreas.map(name=>({pickType:'decorFocusArea',name,score:1})),
      ...Object.entries(quickDecorItemsByArea).flatMap(([areaId,items])=>items.map(item=>({pickType:'decorItem',name:`${areaId}::${item}`,score:1}))),
    ];
    const logQuickPlanSession=(planId)=>{
      fetch(`${BASE_URL}/quick-plan/session`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({eventPlanId:planId||null,occasion:occasion.name,inputs:{theme:theme?.name||'',budget:Number(budget)||0,guests:Number(guests)||0,ageGroups,venueType},picks}),
      }).then(r=>r.ok?r.json():null).then(d=>{ if(d?.sessionId) quickPlanSessionIdRef.current=d.sessionId; }).catch(()=>{});
    };

    // Save a real backend EventPlan from these freshly-computed picks — not from
    // `vendors`/`gifts`/etc. component state, which won't reflect the setState calls
    // above until the next render (state updates here would otherwise race this and
    // the plan would save as empty/stale).
    ensureEventPlanCreated({
      vendors:svc,
      gifts:topGifts,
      giftQuantities:topGiftQuantities,
      selectedActivities:topActivities,
      selectedEntryExperiences:entryList,
      decorFocusAreas:quickDecorAreas,
      customDecor:quickDecorItemsByArea,
    },logQuickPlanSession);

    setQuickPlanBuilding(true);
  };

  const pageBg = step>0
    ? (themed
        ? `radial-gradient(ellipse 90% 50% at 10% 0%, ${gold}4a 0%, transparent 58%), radial-gradient(ellipse 80% 45% at 100% 100%, ${gold}3c 0%, transparent 62%), ${lightenHex(gold,0.88)}`
        : "#F5F3F0")
    : bg;
  const themeIcons = themed ? themeProps(theme.tags) : [];
  const planCssVars = themed ? {
    "--plan-accent": gold,
    "--plan-border": border,
    "--plan-border-hover": `rgba(${goldRgb},0.45)`,
    "--plan-wash": `rgba(${goldRgb},0.03)`,
    "--plan-wash-hover": `rgba(${goldRgb},0.06)`,
    "--plan-wash-sel": `rgba(${goldRgb},0.10)`,
  } : {};
  return(
    <div className="od-page-wrap" style={{height:"100vh",background:pageBg,fontFamily:font,display:"flex",flexDirection:"column",overflow:"hidden",position:"relative",...planCssVars}}>
      <style>{css}</style>
      <SEO title={`Plan your ${occasion.name} — Tendr`} description={`Guided ${occasion.name} planner`} path={`/occasions/${slug}`}/>

      {quickPlanBuilding&&(
        <QuickPlanOverlay accent={occAccent} occasionName={occasion.name} onDone={()=>{setQuickPlanBuilding(false);setStep(7);}}/>
      )}

      {/* Quick per-service package editor — opens as a popup from a service row's
          "Edit" link on the Plan page, instead of forcing a full trip back to the
          services step just to swap a package tier. */}
      {editingService&&(()=>{
        const v=editingService;
        const pkgs=getVendorPackagesWithReal(v,occasion.name,{guests,venueType,theme,ageGroups});
        const currentIdx=vendorPackages[v];
        const canCustomize=v==="Decorator"||v==="Caterer";
        return(
          <div onClick={()=>setEditingService(null)} style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(20,8,0,0.55)",backdropFilter:"blur(4px)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
            <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:520,maxHeight:"88dvh",overflowY:"auto",background:"#fff",borderRadius:"22px 22px 0 0",padding:"20px 18px 24px",boxShadow:"0 -10px 40px rgba(0,0,0,0.2)"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:20}}>🛠️</span>
                  <span style={{fontFamily:serif,fontSize:19,color:ink}}>{v}</span>
                </div>
                <button onClick={()=>setEditingService(null)} aria-label="Close" className="tap-target" style={{width:30,height:30,borderRadius:"50%",border:"none",background:"rgba(28,9,0,0.06)",color:ink,fontSize:16,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>
              </div>
              <p style={{fontSize:12,color:muted,margin:"2px 0 16px"}}>Pick a package — what's included updates below each one.</p>

              <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:canCustomize?16:4}}>
                {pkgs.map((pkg,pi)=>{
                  const selected=currentIdx===pi;
                  return(
                    <button key={pkg.label} onClick={()=>setVendorPackages(vp=>({...vp,[v]:pi}))}
                      style={{textAlign:"left",padding:"14px 14px",borderRadius:14,border:selected?`2px solid ${gold}`:`1.5px solid ${border}`,background:selected?`${gold}08`:"#fff",cursor:"pointer",fontFamily:font}}>
                      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
                        <span style={{display:"flex",alignItems:"center",gap:6}}>
                          <span style={{fontSize:13.5,fontWeight:800,color:ink}}>{pkg.label}</span>
                          {pkg.popular&&<span style={{fontSize:9,fontWeight:800,color:"#fff",background:gold,borderRadius:100,padding:"2px 7px"}}>Popular</span>}
                        </span>
                        <span style={{fontSize:13,fontWeight:800,color:gold}}>{pkg.price}</span>
                      </div>
                      {pkg.note&&<div style={{fontSize:11,color:muted,marginBottom:selected?8:0}}>{pkg.note}</div>}
                      <div style={{fontSize:10,color:"rgba(28,9,0,0.35)",marginBottom:selected?6:0}}>Estimated — confirm with vendor</div>
                      {selected&&(
                        <ul style={{margin:"8px 0 0",paddingLeft:18,display:"flex",flexDirection:"column",gap:3}}>
                          {pkg.items.map((it,ii)=>(
                            <li key={ii} style={{fontSize:11.5,color:ink,lineHeight:1.5}}>{it}</li>
                          ))}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>

              {canCustomize&&(
                <button onClick={()=>{setStep(3);setExpandedVendor(v);if(v==="Decorator")setShowDecorBuilder(true);if(v==="Caterer")setShowCateringBuilder(true);setEditingService(null);}}
                  style={{width:"100%",padding:"12px",borderRadius:12,border:`1.5px dashed ${gold}50`,background:"transparent",color:gold,fontFamily:font,fontWeight:700,fontSize:12.5,cursor:"pointer",marginBottom:4}}>
                  Customize item-by-item instead →
                </button>
              )}

              <button onClick={()=>{toggleVendor(v);setVendorPackages(vp=>{const n={...vp};delete n[v];return n;});setEditingService(null);}}
                style={{width:"100%",padding:"10px",borderRadius:12,border:"none",background:"transparent",color:"rgba(190,40,20,0.75)",fontFamily:font,fontWeight:600,fontSize:12,cursor:"pointer",marginTop:4}}>
                Remove this service
              </button>
            </div>
          </div>
        );
      })()}

      {/* Ambient theme props — a handful of soft, oversized motifs matching the chosen theme,
          anchored to the viewport so they stay put behind the scrolling content on every step. */}
      {themeIcons.length>0 && (
        <div style={{position:"absolute",inset:0,zIndex:1,pointerEvents:"none",overflow:"hidden"}}>
          {[
            {top:"4%",left:"2%",size:46,rot:-18,op:0.4},
            {top:"9%",right:"4%",size:38,rot:16,op:0.32},
            {top:"33%",left:"1.5%",size:30,rot:8,op:0.3},
            {top:"46%",right:"2%",size:50,rot:-10,op:0.34},
            {bottom:"32%",left:"3%",size:36,rot:14,op:0.32},
            {bottom:"19%",right:"5%",size:42,rot:-14,op:0.38},
            {bottom:"7%",left:"7%",size:28,rot:6,op:0.28},
            {bottom:"5%",right:"20%",size:32,rot:-6,op:0.26},
          ].map((p,i)=>themeIcons[i%themeIcons.length]&&(
            <span key={i} style={{position:"absolute",top:p.top,left:p.left,right:p.right,bottom:p.bottom,fontSize:p.size,opacity:p.op,transform:`rotate(${p.rot}deg)`,filter:"drop-shadow(0 2px 6px rgba(0,0,0,0.08))"}}>
              {themeIcons[i%themeIcons.length]}
            </span>
          ))}
        </div>
      )}

      {/* sticky header — hidden on the "Tendr wishes you" reveal (step 7) and the final Plan
          view (step 8), both of which are standalone pages with their own navigation */}
      {step!==7&&step!==8&&(
      <div style={{position:"sticky",top:0,zIndex:100,background:"#fff",borderBottom:"1px solid rgba(0,0,0,0.07)"}}>
        <HamburgerNav active="Occasions" hideTopBar/>
        <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 20px 6px"}}>
          <button onClick={back} className="tap-target" style={{width:36,height:36,borderRadius:10,border:"none",background:`${occAccent}10`,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={occAccent} strokeWidth="2.5" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          </button>
          <span style={{fontSize:22}}>{occasion.icon}</span>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:700,color:ink,letterSpacing:"-0.01em"}}>{occasion.name}{occasion.localName&&<span style={{fontSize:12,color:occAccent,fontWeight:600,marginLeft:6}}>/ {occasion.localName}</span>}</div>
          </div>
        </div>
        {step>0&&<TabBar step={step} withTheme={withTheme} occAccent={occAccent} onTab={setStep}/>}
      </div>
      )}

      {/* Upfront theme-pick carousel — shown once, right when "Plan with a Theme" lands here,
          before step 1 is interactive. Picking (or skipping) resolves it for the rest of the
          session, so the old embedded theme step never needs to ask again. */}
      {withTheme&&!theme&&!themeChoiceMade&&step===1&&(occasion.decorThemes||[]).length>0&&(
        <div
          style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(20,10,0,0.55)",backdropFilter:"blur(6px)",WebkitBackdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",padding:18}}
        >
          <style>{`
            @keyframes themeCarouselIn{from{opacity:0;transform:scale(0.94) translateY(10px)}to{opacity:1;transform:scale(1) translateY(0)}}
            .theme-carousel-track{scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;}
            .theme-carousel-track::-webkit-scrollbar{display:none;}
            .theme-carousel-card{scroll-snap-align:center;}
            .theme-carousel-card:hover{transform:translateY(-6px) scale(1.015);box-shadow:0 28px 60px -10px rgba(0,0,0,0.45),0 10px 22px rgba(0,0,0,0.2)!important;}
            .theme-carousel-card:active{transform:translateY(-2px) scale(0.985);}
            .theme-carousel-arrow{transition:transform 0.15s ease,background 0.15s ease;}
            .theme-carousel-arrow:hover{background:rgba(255,255,255,0.55)!important;transform:translateY(-50%) scale(1.08);}
            .theme-carousel-arrow:active{transform:translateY(-50%) scale(0.92);}
          `}</style>
          <div
            onClick={e=>e.stopPropagation()}
            style={{background:"rgba(255,252,245,0.6)",backdropFilter:"blur(32px) saturate(180%)",WebkitBackdropFilter:"blur(32px) saturate(180%)",border:"none",borderRadius:26,maxWidth:420,width:"100%",maxHeight:"88dvh",overflow:"hidden",boxShadow:"0 1px 0 rgba(255,255,255,0.6) inset, 0 18px 46px -12px rgba(0,0,0,0.4), 0 50px 130px rgba(0,0,0,0.6)",display:"flex",flexDirection:"column",animation:"themeCarouselIn 0.26s cubic-bezier(0.22,1,0.36,1)"}}
          >
          {previewTheme?(()=>{
            const t=previewTheme, tc=themeColor(t.tags), te=themeEmoji(t.tags), tp=themeProps(t.tags);
            const vibe=(t.tags||[])[0]||t.name;
            return(
              <div style={{display:"flex",flexDirection:"column",overflowY:"auto"}}>
                <div style={{position:"relative",height:200,flexShrink:0,overflow:"hidden",background:`linear-gradient(160deg,${tc}75,${tc}30)`}}>
                  <button onClick={()=>setPreviewTheme(null)}
                    style={{position:"absolute",top:14,left:14,zIndex:3,background:"rgba(255,255,255,0.4)",backdropFilter:"blur(8px)",border:"none",color:ink,fontSize:11,fontWeight:700,borderRadius:100,padding:"5px 12px",cursor:"pointer",fontFamily:font}}>
                    ← All themes
                  </button>
                  <div style={{position:"absolute",inset:0}}>
                    {[
                      {top:"12%",left:"10%",size:30,rot:-14,op:0.55},
                      {top:"16%",right:"12%",size:24,rot:12,op:0.42},
                      {bottom:"48%",left:"20%",size:20,rot:8,op:0.38},
                      {bottom:"42%",right:"16%",size:28,rot:-10,op:0.48},
                    ].map((p,pi)=>tp[pi%tp.length]&&(
                      <span key={pi} style={{position:"absolute",top:p.top,left:p.left,right:p.right,bottom:p.bottom,fontSize:p.size,opacity:p.op,transform:`rotate(${p.rot}deg)`}}>{tp[pi%tp.length]}</span>
                    ))}
                  </div>
                  <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                    <span style={{fontSize:64,filter:"drop-shadow(0 2px 10px rgba(0,0,0,0.16))"}}>{te}</span>
                  </div>
                </div>
                <div style={{padding:"18px 22px 22px"}}>
                  <div style={{fontFamily:serif,fontSize:"clamp(1.25rem,4vw,1.5rem)",fontWeight:500,color:ink,lineHeight:1.2,marginBottom:6}}>{t.name}</div>
                  <div style={{fontSize:13,color:muted,lineHeight:1.55,marginBottom:14}}>{t.desc}</div>
                  <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:18}}>
                    {(t.tags||[]).map(tag=>(
                      <span key={tag} style={{fontSize:10,fontWeight:600,color:tc,background:`${tc}18`,border:`1px solid ${tc}35`,borderRadius:100,padding:"3px 10px"}}>{tag}</span>
                    ))}
                  </div>
                  <div style={{display:"flex",flexDirection:"column",gap:11,marginBottom:20}}>
                    {[
                      {icon:"🎨",label:`Decor styled around ${vibe}`},
                      {icon:"🎁",label:`Gift picks that fit a ${t.name} vibe`},
                      {icon:"🧑‍🍳",label:`Vendors experienced with this look`},
                    ].map(row=>(
                      <div key={row.label} style={{display:"flex",alignItems:"center",gap:11}}>
                        <div style={{width:30,height:30,borderRadius:9,background:`${tc}16`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0}}>{row.icon}</div>
                        <div style={{fontSize:12.5,color:ink,fontWeight:600,lineHeight:1.35}}>{row.label}</div>
                      </div>
                    ))}
                  </div>
                  <button onClick={()=>{setTheme(t);setThemeChoiceMade(true);}}
                    style={{width:"100%",padding:"13px",borderRadius:14,border:"none",background:`linear-gradient(135deg,${tc},${lightenHex(tc,0.2)})`,color:"#fff",fontSize:14.5,fontWeight:700,cursor:"pointer",fontFamily:font,boxShadow:`0 6px 18px ${tc}55`}}>
                    Use "{t.name}" →
                  </button>
                </div>
              </div>
            );
          })():(<>
            <div style={{padding:"26px 22px 16px",textAlign:"center",flexShrink:0}}>
              <div style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",marginBottom:6}}>Choose your look</div>
              <div style={{fontFamily:serif,fontSize:"clamp(1.3rem,4vw,1.6rem)",fontWeight:500,color:ink,lineHeight:1.2,marginBottom:6}}>How should your {occasion.name.toLowerCase()} look?</div>
              <div style={{fontSize:12.5,color:muted,lineHeight:1.5}}>Swipe to browse — tap one to see what it changes.</div>
            </div>

            <div style={{position:"relative",flexShrink:0}}>
              <div className="theme-carousel-track" ref={themeTrackRef} style={{display:"flex",overflowX:"auto",gap:14,padding:"4px 22px 6px"}}>
                {occasion.decorThemes.map((t,i)=>{
                  const tc=themeColor(t.tags);
                  const te=themeEmoji(t.tags);
                  const tp=themeProps(t.tags);
                  return(
                    <button key={i} className="theme-carousel-card" onClick={()=>setPreviewTheme(t)}
                      style={{flex:"0 0 76%",padding:0,borderRadius:18,border:"none",background:"rgba(255,255,255,0.16)",backdropFilter:"blur(16px)",WebkitBackdropFilter:"blur(16px)",cursor:"pointer",textAlign:"left",overflow:"hidden",boxShadow:"0 20px 46px -12px rgba(0,0,0,0.4), 0 8px 18px rgba(0,0,0,0.18)",transition:"transform 0.2s cubic-bezier(0.22,1,0.36,1), box-shadow 0.2s"}}>
                      <div style={{position:"relative",height:190,overflow:"hidden",background:`linear-gradient(160deg,${tc}70,${tc}2e)`}}>
                        {/* Scattered theme props instead of a stock photo */}
                        <div style={{position:"absolute",inset:0}}>
                          {[
                            {top:"10%",left:"8%",size:26,rot:-14,op:0.55},
                            {top:"14%",right:"10%",size:20,rot:12,op:0.42},
                            {bottom:"44%",left:"16%",size:18,rot:8,op:0.38},
                            {bottom:"40%",right:"14%",size:24,rot:-10,op:0.48},
                            {top:"8%",left:"42%",size:16,rot:4,op:0.32},
                          ].map((p,pi)=>tp[pi%tp.length]&&(
                            <span key={pi} style={{position:"absolute",top:p.top,left:p.left,right:p.right,bottom:p.bottom,fontSize:p.size,opacity:p.op,transform:`rotate(${p.rot}deg)`}}>
                              {tp[pi%tp.length]}
                            </span>
                          ))}
                        </div>
                        <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                          <span style={{fontSize:54,filter:"drop-shadow(0 2px 8px rgba(0,0,0,0.14))"}}>{te}</span>
                        </div>
                        <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.65) 0%,transparent 55%)"}}/>
                        <div style={{position:"absolute",bottom:12,left:14,right:14}}>
                          <span style={{fontSize:15,fontWeight:800,color:"#fff",lineHeight:1.25,textShadow:"0 1px 4px rgba(0,0,0,0.4)"}}>{t.name}</span>
                        </div>
                      </div>
                      <div style={{padding:"12px 14px 16px"}}>
                        <div style={{fontSize:12,color:muted,lineHeight:1.5,marginBottom:8}}>{t.desc}</div>
                        <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                          {(t.tags||[]).slice(0,3).map(tag=>(
                            <span key={tag} style={{fontSize:9.5,fontWeight:600,color:"rgba(30,15,0,0.4)",background:"rgba(28,9,0,0.08)",borderRadius:100,padding:"2px 8px"}}>{tag}</span>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {occasion.decorThemes.length>1&&(<>
                <button
                  className="theme-carousel-arrow"
                  onClick={()=>scrollThemeCarousel(-1)}
                  aria-label="Previous theme"
                  className="tap-target" style={{position:"absolute",top:95,left:6,transform:"translateY(-50%)",width:38,height:38,borderRadius:"50%",border:"none",background:"rgba(255,255,255,0.4)",backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",boxShadow:"0 8px 20px rgba(0,0,0,0.28),0 2px 6px rgba(0,0,0,0.15)",zIndex:5}}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                <button
                  className="theme-carousel-arrow"
                  onClick={()=>scrollThemeCarousel(1)}
                  aria-label="Next theme"
                  className="tap-target" style={{position:"absolute",top:95,right:6,transform:"translateY(-50%)",width:38,height:38,borderRadius:"50%",border:"none",background:"rgba(255,255,255,0.4)",backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",boxShadow:"0 8px 20px rgba(0,0,0,0.28),0 2px 6px rgba(0,0,0,0.15)",zIndex:5}}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </>)}
            </div>

            <div style={{padding:"14px 22px 22px",textAlign:"center",flexShrink:0}}>
              <button onClick={()=>setThemeChoiceMade(true)}
                style={{background:"none",border:"none",cursor:"pointer",color:"rgba(30,15,0,0.4)",fontSize:12.5,fontWeight:600,fontFamily:font,textDecoration:"underline",textUnderlineOffset:3}}>
                Skip — no theme
              </button>
            </div>
          </>)}
          </div>
        </div>
      )}

      {/* content */}
      <div ref={contentRef} className="od-content-col" style={{flex:1,overflowY:"auto",padding:`28px 20px ${step>0&&step!==7?150:32}px`,margin:"0 auto",width:"100%",boxSizing:"border-box",scrollBehavior:"smooth",position:"relative",zIndex:2}}>

        {/* ══ STEP 0: CUSTOM OCCASION — name & describe ══ */}
        {step===0&&isCustomOccasion&&(
          <div className="os">
            <div style={{textAlign:"center",marginBottom:20}}>
              <div style={{fontSize:52,lineHeight:1,marginBottom:12}}>✨</div>
              <p style={{fontFamily:serif,fontSize:"clamp(1.4rem,4vw,1.8rem)",color:ink,margin:"0 0 8px",lineHeight:1.2}}>Plan your own event</p>
              <p style={{fontSize:13,color:muted,margin:0,lineHeight:1.55,maxWidth:320,marginLeft:"auto",marginRight:"auto"}}>Tell us what you're celebrating and we'll help you build it out.</p>
            </div>

            <div style={{marginBottom:18}}>
              <label style={{display:"block",fontSize:12,fontWeight:700,color:muted,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}>What's the occasion?</label>
              <input
                type="text"
                value={customEventName}
                onChange={e=>setCustomEventName(e.target.value)}
                onKeyDown={e=>{if(e.key==="Enter"&&customEventName.trim()){setPlanMode("without");setStep(1);}}}
                placeholder="e.g. Convocation, Team Outing, Store Launch, Farewell…"
                autoFocus
                style={{width:"100%",boxSizing:"border-box",padding:"13px 16px",borderRadius:12,border:`1.5px solid ${customEventName.trim()?"rgba(196,122,46,0.4)":"rgba(196,122,46,0.2)"}`,fontSize:15,fontFamily:font,outline:"none",color:ink,background:"#fff",transition:"border-color 0.2s"}}
              />
            </div>

            <div style={{marginBottom:24}}>
              <label style={{display:"block",fontSize:12,fontWeight:700,color:muted,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:6}}>Describe it briefly <span style={{fontWeight:400,textTransform:"none",letterSpacing:0}}>(optional — helps us suggest the right vendors)</span></label>
              <textarea
                value={customEventDesc}
                onChange={e=>setCustomEventDesc(e.target.value)}
                placeholder="e.g. College farewell for 200 students, outdoor venue, need stage setup and catering"
                rows={3}
                style={{width:"100%",boxSizing:"border-box",padding:"12px 16px",borderRadius:12,border:"1.5px solid rgba(196,122,46,0.2)",fontSize:13.5,fontFamily:font,outline:"none",color:ink,background:"#fff",resize:"vertical",lineHeight:1.5}}
              />
            </div>

            {/* Smart vendor preview from description */}
            {customEventDesc.trim().length>8&&(()=>{
              const recs=getCustomRecommended(customEventDesc);
              return recs.length>0?(
                <div style={{marginBottom:22,padding:"12px 14px",borderRadius:12,background:"rgba(196,122,46,0.05)",border:"1px solid rgba(196,122,46,0.14)"}}>
                  <div style={{fontSize:10,fontWeight:800,color:"rgba(196,122,46,0.6)",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:8}}>Vendors we'll suggest</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                    {recs.map(v=>(
                      <span key={v} style={{fontSize:11.5,fontWeight:600,color:gold,background:"rgba(196,122,46,0.08)",border:"1px solid rgba(196,122,46,0.2)",borderRadius:100,padding:"3px 10px"}}>{v}</span>
                    ))}
                  </div>
                  <p style={{fontSize:11,color:muted,margin:"8px 0 0",lineHeight:1.4}}>You can add or remove any of these in the next step.</p>
                </div>
              ):null;
            })()}

            <button
              onClick={()=>{if(!customEventName.trim())return;setPlanMode("without");setStep(1);}}
              disabled={!customEventName.trim()}
              style={{width:"100%",padding:"14px",borderRadius:14,background:customEventName.trim()?gold:"rgba(196,122,46,0.25)",color:"#fff",fontFamily:font,fontWeight:800,fontSize:15,border:"none",cursor:customEventName.trim()?"pointer":"not-allowed",transition:"background 0.2s"}}>
              Start planning →
            </button>
          </div>
        )}

        {/* ══ STEP 1: details ══ */}
        {step===1&&(
          <div className="os">

            {/* Hero header card */}
            <div style={{borderRadius:14,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:10,padding:"18px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,boxShadow:"0 1px 6px rgba(0,0,0,0.05)"}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:9.5,fontWeight:800,color:occAccent,textTransform:"uppercase",letterSpacing:"0.16em",marginBottom:6,fontFamily:font}}>Tell us about your celebration</div>
                <div style={{fontFamily:serif,fontSize:"clamp(1.25rem,4vw,1.65rem)",color:ink,lineHeight:1.2,fontWeight:600,marginBottom:5}}>
                  {isCustomOccasion?customEventName||"Your Event":occasion.name}
                </div>
                <div style={{fontSize:12.5,color:muted,lineHeight:1.5}}>{occasion.tagline||"Let's start with the essentials."}</div>
              </div>
              <div style={{flexShrink:0,width:72,height:72,borderRadius:"50%",background:`${occAccent}12`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:36,userSelect:"none"}}>
                {occasion.icon||"🎉"}
              </div>
            </div>

            {/* Progress bar — counts required fields filled */}
            {(()=>{
              const fields=[!!date,!!eventStartTime,guests>0,!!venueType,city.trim().length>0];
              const filled=fields.filter(Boolean).length;
              const total=fields.length;
              const pct=Math.round(filled*100/total);
              return(
                <div style={{marginBottom:10,padding:"10px 16px",borderRadius:10,background:"#fff",border:"1px solid rgba(28,9,0,0.07)"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6}}>
                    <span style={{fontSize:10.5,fontWeight:600,color:pct===100?occAccent:muted}}>{pct===100?"Ready to go! →":`${filled} of ${total} basics filled`}</span>
                    <span style={{fontSize:10,fontWeight:700,color:pct===100?occAccent:"rgba(28,9,0,0.25)"}}>{pct}%</span>
                  </div>
                  <div style={{height:4,borderRadius:2,background:"rgba(28,9,0,0.06)",overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${pct}%`,background:pct===100?occAccent:gold,borderRadius:2,transition:"width 0.4s cubic-bezier(0.34,1.56,0.64,1)"}}/>
                  </div>
                  {pct<100&&<div style={{fontSize:10,color:muted,marginTop:5}}>
                    {!date?"Set your event date":""}
                    {date&&!eventStartTime?" · Give us an approx. start time":""}
                    {date&&eventStartTime&&!venueType?" · Pick a venue type":""}
                    {date&&eventStartTime&&venueType&&!city.trim()?" · Add your city":""}
                  </div>}
                </div>
              );
            })()}

            {/* Conversational summary sentence */}
            {(()=>{
              const occName=isCustomOccasion?(customEventName||"your event"):occasion.name;
              const guestStr=guests>0?<span style={{fontWeight:700,color:ink}}>{guests} guests</span>:<span style={{color:"rgba(28,9,0,0.22)"}}>__ guests</span>;
              const dateStr=date?<span style={{fontWeight:700,color:ink}}>{new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</span>:<span style={{color:"rgba(28,9,0,0.22)"}}>a date</span>;
              const cityStr=city.trim()?<span style={{fontWeight:700,color:ink}}>{city}</span>:<span style={{color:"rgba(28,9,0,0.22)"}}>your city</span>;
              const venueStr=venueType?<span style={{fontWeight:700,color:ink}}>{venueType}</span>:null;
              return(
                <div style={{marginBottom:10,padding:"12px 16px",borderRadius:12,background:"rgba(196,122,46,0.03)",border:"1px solid rgba(196,122,46,0.1)",lineHeight:1.7,fontSize:14,color:muted}}>
                  <span>I'm planning a </span>
                  <span style={{fontWeight:700,color:occAccent}}>{occName}</span>
                  <span> for </span>{guestStr}
                  <span> on </span>{dateStr}
                  {venueStr&&<><span> at a </span>{venueStr}</>}
                  <span> in </span>{cityStr}
                  <span>.</span>
                  {celebrantName&&<span style={{display:"block",fontSize:12,marginTop:3,color:"rgba(28,9,0,0.35)"}}>For {celebrantName} ✦</span>}
                </div>
              );
            })()}

            {/* Who is this for card */}
            {!isCustomOccasion&&(()=>{
              const labels={
                "birthday-party":"Birthday person's name","first-birthday":"Baby's name",
                "anniversary":"Couple's names","baby-shower":"Mom-to-be's name",
                "newborn-welcome":"Baby's name",
                "bachelorette":"Bride-to-be's name","wedding":"Couple's names",
                "graduation":"Graduate's name","farewell":"Person's name",
                "retirement":"Person's name","naming-ceremony":"Baby's name",
                "housewarming":"Host's name","get-together":"Host's name",
              };
              const label=labels[slug]||"Honoree's name";
              const placeholder={
                "anniversary":"e.g. Rahul & Priya","wedding":"e.g. Arjun & Sneha",
                "get-together":"e.g. Dhruv","housewarming":"e.g. Sharma family",
              }[slug]||"e.g. Priya";
              return(
                <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
                  <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px"}}>
                    <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>🎀</div>
                    <div style={{flex:1,minWidth:0,paddingTop:2}}>
                      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                        <div style={{fontSize:13,fontWeight:700,color:ink}}>Who is this for?</div>
                        <span style={{fontSize:9.5,color:muted,fontWeight:500}}>optional</span>
                      </div>
                      <div style={{fontSize:11.5,color:muted,lineHeight:1.4,marginBottom:9}}>{label} — personalises your plan and messages.</div>
                      <input type="text" value={celebrantName} onChange={e=>setCelebrantName(e.target.value)}
                        placeholder={placeholder}
                        style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${celebrantName?occAccent:`rgba(28,9,0,0.12)`}`,background:celebrantName?`${occAccent}05`:"rgba(28,9,0,0.02)",fontSize:13,fontFamily:font,fontWeight:celebrantName?500:400,color:celebrantName?ink:muted,outline:"none",boxSizing:"border-box"}}/>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Guest count card */}
            <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,overflow:"hidden",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px 12px"}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>👥</div>
                <div style={{flex:1,minWidth:0,paddingTop:2}}>
                  <div style={{fontSize:13,fontWeight:700,color:ink,marginBottom:2}}>How many guests?</div>
                  <div style={{fontSize:11.5,color:muted,lineHeight:1.4}}>This helps us suggest the best options for you.</div>
                </div>
                <div style={{flexShrink:0,display:"flex",alignItems:"center",gap:0}}>
                  <button onClick={()=>setGuests(g=>Math.max(1,g-(g<=20?1:5)))}
                    style={{width:36,height:36,borderRadius:"8px 0 0 8px",border:`1px solid rgba(28,9,0,0.12)`,borderRight:"none",background:"rgba(28,9,0,0.03)",color:ink,fontSize:18,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>−</button>
                  <div style={{height:36,minWidth:52,display:"flex",alignItems:"center",justifyContent:"center",border:`1px solid rgba(28,9,0,0.12)`,background:"#fff",flexDirection:"column",gap:0}}>
                    <span style={{fontFamily:serif,fontSize:16,fontWeight:700,color:ink,lineHeight:1}}>{guests}</span>
                  </div>
                  <button onClick={()=>setGuests(g=>g+(g<20?1:5))}
                    style={{width:36,height:36,borderRadius:"0 8px 8px 0",border:`1px solid ${occAccent}`,background:occAccent,color:"#fff",fontSize:18,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>+</button>
                </div>
              </div>
              <div style={{padding:"0 18px 14px"}}>
                <div style={{fontSize:10.5,fontWeight:600,color:muted,marginBottom:7,letterSpacing:"0.02em"}}>Popular choices:</div>
                <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                  {[10,20,30,50,75,100,150].map(n=>(
                    <button key={n} onClick={()=>setGuests(n)}
                      style={{fontSize:12,fontWeight:600,padding:"4px 11px",borderRadius:20,border:`1px solid ${guests===n?occAccent:`rgba(28,9,0,0.12)`}`,background:guests===n?`${occAccent}12`:"transparent",color:guests===n?occAccent:`rgba(28,9,0,0.45)`,cursor:"pointer",fontFamily:font,transition:"all 0.12s"}}>{n}</button>
                  ))}
                </div>
              </div>
              {guestListCount>0&&guestListCount!==guests&&(
                <div style={{margin:"0 18px 14px",padding:"9px 12px",borderRadius:9,background:`${occAccent}08`,border:`1px solid ${occAccent}25`,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                  <span style={{fontSize:11,color:muted,flex:1,minWidth:0}}>Your <strong style={{color:ink}}>Guest List</strong> has <strong style={{color:occAccent}}>{guestListCount}</strong> {guestListCount===1?"guest":"guests"} added.</span>
                  <button onClick={()=>setGuests(guestListCount)} style={{fontSize:11,fontWeight:700,color:"#fff",background:occAccent,border:"none",borderRadius:7,padding:"5px 11px",cursor:"pointer",fontFamily:font,whiteSpace:"nowrap",flexShrink:0}}>Use {guestListCount} →</button>
                </div>
              )}
            </div>

            {/* Date card */}
            <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px"}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>📅</div>
                <div style={{flex:1,minWidth:0,paddingTop:2}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                    <div style={{fontSize:13,fontWeight:700,color:ink}}>When is your celebration?</div>
                    {!date&&<span style={{fontSize:9,color:muted,fontWeight:600,letterSpacing:"0.04em",background:"rgba(28,9,0,0.05)",padding:"1px 6px",borderRadius:4}}>required</span>}
                    {date&&<span style={{fontSize:9,color:occAccent,fontWeight:700}}>✓ {timeline?.days}d away</span>}
                  </div>
                  <div style={{fontSize:11.5,color:muted,lineHeight:1.4,marginBottom:10}}>Select the date of your event.</div>
                  <div style={{position:"relative",cursor:"pointer"}} onClick={()=>{try{dateInputRef.current?.showPicker?.()}catch{dateInputRef.current?.click()}}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,padding:"9px 12px",borderRadius:8,border:`1px solid ${date?occAccent:`rgba(28,9,0,0.12)`}`,background:date?`${occAccent}06`:"rgba(28,9,0,0.02)",transition:"all 0.2s"}}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={date?occAccent:"rgba(28,9,0,0.35)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                      <span style={{fontSize:13,fontWeight:date?600:400,color:date?ink:muted,flex:1}}>
                        {date?new Date(date+"T00:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"long",year:"numeric"}):"Pick a date"}
                      </span>
                      {date&&<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={occAccent} strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                    </div>
                    <input ref={dateInputRef} type="date" value={date}
                      onChange={e=>{
                        const v=e.target.value;
                        const todayStr=new Date().toISOString().split("T")[0];
                        // Defensive clamp — some embedded WebViews (e.g. in-app browsers) don't
                        // reliably enforce the native picker's `min` attribute in their UI.
                        if(v && v<todayStr){ setDate(todayStr); return; }
                        setDate(v);
                      }}
                      min={new Date().toISOString().split("T")[0]}
                      style={{position:"absolute",inset:0,opacity:0,cursor:"pointer",width:"100%",height:"100%"}}/>
                  </div>
                </div>
              </div>
            </div>

            {/* Approx start time card — required so the itinerary later can show real times
                instead of a generic placeholder hour */}
            <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px"}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>🕐</div>
                <div style={{flex:1,minWidth:0,paddingTop:2}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                    <div style={{fontSize:13,fontWeight:700,color:ink}}>What time will it start?</div>
                    {!eventStartTime&&<span style={{fontSize:9,color:muted,fontWeight:600,letterSpacing:"0.04em",background:"rgba(28,9,0,0.05)",padding:"1px 6px",borderRadius:4}}>required</span>}
                    {eventStartTime&&<span style={{fontSize:9,color:occAccent,fontWeight:700}}>✓ set</span>}
                  </div>
                  <div style={{fontSize:11.5,color:muted,lineHeight:1.4,marginBottom:10}}>Just give us an approx. time — we'll build your itinerary around it.</div>
                  <select value={eventStartTime} onChange={e=>setEventStartTime(e.target.value)}
                    style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${eventStartTime?occAccent:"rgba(28,9,0,0.12)"}`,background:eventStartTime?`${occAccent}06`:"rgba(28,9,0,0.02)",fontSize:13,fontWeight:eventStartTime?600:400,color:eventStartTime?ink:muted,fontFamily:font,cursor:"pointer",appearance:"none",WebkitAppearance:"none"}}>
                    <option value="">Pick an approx. time</option>
                    {EVENT_START_TIME_OPTIONS.map(t=><option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Progressive reveal nudge — visible only until date+guests are set */}
            {!advancedUnlocked&&(
              <div style={{display:"flex",alignItems:"center",gap:9,padding:"9px 13px",borderRadius:10,background:"rgba(196,122,46,0.05)",border:"1px dashed rgba(196,122,46,0.2)",marginBottom:10}}>
                <span style={{fontSize:14,lineHeight:1}}>💡</span>
                <span style={{fontSize:11.5,color:muted,lineHeight:1.4}}>Set a date and guest count above to unlock venue, budget & recommendation options.</span>
              </div>
            )}

            {/* Venue card */}
            <div style={{opacity:advancedUnlocked?1:0.55,transition:"opacity 0.3s",pointerEvents:advancedUnlocked?"auto":"none"}}>
            <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px 12px"}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>📍</div>
                <div style={{flex:1,minWidth:0,paddingTop:2}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                    <div style={{fontSize:13,fontWeight:700,color:ink}}>Where is your celebration?</div>
                    {!venueType&&<span style={{fontSize:9,color:muted,fontWeight:600,background:"rgba(28,9,0,0.05)",padding:"1px 6px",borderRadius:4}}>required</span>}
                    {venueType&&<span style={{fontSize:9,color:occAccent,fontWeight:700}}>✓ {venueType}</span>}
                  </div>
                  <div style={{fontSize:11.5,color:muted,lineHeight:1.4}}>Select the type of venue.</div>
                </div>
              </div>
              <div style={{padding:"0 18px 16px"}}>
                <div className="venue-g" style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:6}}>
                  {VENUE_TYPES.map(v=>{
                    const sel=venueType===v.id;
                    return(
                      <button key={v.id} onClick={()=>{setVenueType(t=>t===v.id?"":v.id);if(venueType===v.id)setVenueProvides([]);}}
                        style={{display:"flex",alignItems:"center",gap:8,padding:"9px 12px",borderRadius:8,border:`1px solid ${sel?occAccent:`rgba(28,9,0,0.09)`}`,background:sel?`${occAccent}10`:"transparent",cursor:"pointer",fontFamily:font,transition:"all 0.12s",textAlign:"left",minHeight:40}}>
                        <span style={{fontSize:16,flexShrink:0,lineHeight:1}}>{v.icon}</span>
                        <span style={{fontSize:12,fontWeight:sel?600:400,color:sel?occAccent:ink,lineHeight:1.3,flex:1}}>{v.id}</span>
                        {sel&&<svg style={{flexShrink:0}} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={occAccent} strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* What does your venue provide — shown only when a venue is selected */}
              {venueType&&(
                <div style={{padding:"12px 18px 16px",borderTop:"1px solid rgba(28,9,0,0.06)"}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:9}}>
                    <div style={{fontSize:11.5,fontWeight:600,color:muted}}>What does your venue already provide?</div>
                    <span style={{fontSize:9,color:"#DC2626",fontWeight:700,background:"rgba(220,38,38,0.07)",padding:"1px 6px",borderRadius:4}}>required</span>
                  </div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                    {/* None option */}
                    {(()=>{
                      const noneSelected=venueProvides.includes("__none__");
                      return(
                        <button onClick={()=>setVenueProvides(noneSelected?[]:["__none__"])}
                          style={{fontSize:12,fontWeight:noneSelected?700:500,color:noneSelected?"#fff":muted,background:noneSelected?occAccent:"rgba(28,9,0,0.04)",border:`1px solid ${noneSelected?occAccent:"rgba(28,9,0,0.1)"}`,borderRadius:100,padding:"5px 13px",cursor:"pointer",fontFamily:font,transition:"all 0.15s",display:"inline-flex",alignItems:"center",gap:5}}>
                          {noneSelected&&<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                          None
                        </button>
                      );
                    })()}
                    {["Catering","Decoration","DJ / Sound","Lighting"].map(item=>{
                      const sel=venueProvides.includes(item);
                      return(
                        <button key={item} onClick={()=>setVenueProvides(p=>{const base=p.filter(x=>x!=="__none__");return sel?base.filter(x=>x!==item):[...base,item];})}
                          style={{fontSize:12,fontWeight:sel?700:500,color:sel?"#fff":muted,background:sel?occAccent:"rgba(28,9,0,0.04)",border:`1px solid ${sel?occAccent:"rgba(28,9,0,0.1)"}`,borderRadius:100,padding:"5px 13px",cursor:"pointer",fontFamily:font,transition:"all 0.15s",display:"inline-flex",alignItems:"center",gap:5}}>
                          {sel&&<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                          {item}
                        </button>
                      );
                    })}
                    <button onClick={()=>setShowVenueOthersModal(true)}
                      style={{fontSize:12,fontWeight:500,color:occAccent,background:"transparent",border:`1px dashed ${occAccent}60`,borderRadius:100,padding:"5px 13px",cursor:"pointer",fontFamily:font,transition:"all 0.15s",display:"inline-flex",alignItems:"center",gap:5}}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      Others
                      {venueProvides.filter(p=>!["Catering","Decoration","DJ / Sound","Lighting","__none__"].includes(p)).length>0&&
                        <span style={{fontSize:10,fontWeight:800,color:"#fff",background:occAccent,borderRadius:100,padding:"0px 5px",minWidth:14,textAlign:"center"}}>
                          {venueProvides.filter(p=>!["Catering","Decoration","DJ / Sound","Lighting","__none__"].includes(p)).length}
                        </span>
                      }
                    </button>
                  </div>
                  {venueProvides.length===0&&<div style={{fontSize:10.5,color:"#DC2626",marginTop:8}}>Please select at least one option — or choose "None" if nothing is included.</div>}
                  {venueProvides.filter(p=>p!=="__none__").length>0&&<div style={{fontSize:10.5,color:muted,marginTop:8}}>These will be marked as covered in Services — you can still add them back if upgrading.</div>}
                </div>
              )}
            </div>

            {/* Others modal — full service list */}
            {showVenueOthersModal&&(
              <div onClick={()=>setShowVenueOthersModal(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"16px"}}>
                <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:"20px 20px 0 0",padding:"20px 20px 28px",width:"100%",maxWidth:480,maxHeight:"75vh",overflowY:"auto",boxSizing:"border-box"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
                    <div>
                      <div style={{fontSize:14,fontWeight:800,color:ink}}>What else does your venue provide?</div>
                      <div style={{fontSize:11,color:muted,marginTop:2}}>Select anything already included in your booking.</div>
                    </div>
                    <button onClick={()=>setShowVenueOthersModal(false)} style={{background:"none",border:"none",fontSize:20,cursor:"pointer",color:muted,padding:"0 0 0 12px",lineHeight:1}}>×</button>
                  </div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:7}}>
                    {ALL_VENDORS.filter(v=>!["Catering","Decoration","DJ / Sound","Lighting"].includes(v)).map(v=>{
                      const sel=venueProvides.includes(v);
                      return(
                        <button key={v} onClick={()=>setVenueProvides(p=>sel?p.filter(x=>x!==v):[...p,v])}
                          style={{fontSize:13,fontWeight:sel?700:500,color:sel?"#fff":ink,background:sel?occAccent:"rgba(28,9,0,0.04)",border:`1.5px solid ${sel?occAccent:"rgba(28,9,0,0.1)"}`,borderRadius:100,padding:"7px 15px",cursor:"pointer",fontFamily:font,transition:"all 0.15s",display:"inline-flex",alignItems:"center",gap:6}}>
                          {sel&&<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                          {v}
                        </button>
                      );
                    })}
                  </div>
                  <button onClick={()=>setShowVenueOthersModal(false)} style={{marginTop:20,width:"100%",padding:"13px",borderRadius:12,background:occAccent,color:"#fff",fontSize:14,fontWeight:700,border:"none",cursor:"pointer",fontFamily:font}}>
                    Done{venueProvides.length>0?` · ${venueProvides.length} selected`:""}
                  </button>
                </div>
              </div>
            )}

            {/* Notes prompt — triggered by "Get My Full Plan Ready" / "Build Step by Step"
                in the footer below, not by a field on this step. Shared `notes`/
                `notesKeywords` state feeds both the quick-plan vendor picks (startQuickPlan)
                and the manual Services-step "From your notes" suggestion hint. */}
            {notesPromptOpen&&(
              <div onClick={()=>setNotesPromptOpen(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:"16px"}}>
                <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:"20px 20px 0 0",padding:"22px 20px 24px",width:"100%",maxWidth:480,maxHeight:"80vh",overflowY:"auto",boxSizing:"border-box"}}>
                  <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:14}}>
                    <div>
                      <div style={{fontSize:15,fontWeight:800,color:ink}}>Anything we should know?</div>
                      <div style={{fontSize:11.5,color:muted,marginTop:3,lineHeight:1.4}}>Themes, dietary needs, surprises — optional, but it'll shape what we suggest next.</div>
                    </div>
                    <button onClick={()=>setNotesPromptOpen(false)} style={{background:"none",border:"none",fontSize:20,cursor:"pointer",color:muted,padding:"0 0 0 12px",lineHeight:1}}>×</button>
                  </div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:7,marginBottom:14}}>
                    {NOTES_CHIPS.map(c=>{
                      const sel=notes.includes(c);
                      return(
                        <button key={c} onClick={()=>setNotes(n=>{
                            const txt=n.trim();
                            if(txt.includes(c)) return txt.split(c).map(s=>s.trim()).filter(Boolean).join(", ");
                            return txt?`${txt}, ${c}`:c;
                          })}
                          style={{fontSize:12,fontWeight:sel?700:500,color:sel?"#fff":ink,background:sel?occAccent:"rgba(28,9,0,0.04)",border:`1.5px solid ${sel?occAccent:"rgba(28,9,0,0.1)"}`,borderRadius:100,padding:"7px 13px",cursor:"pointer",fontFamily:font,transition:"all 0.15s",display:"inline-flex",alignItems:"center",gap:6}}>
                          {sel&&<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                          {c}
                        </button>
                      );
                    })}
                  </div>
                  <textarea value={notes} onChange={e=>setNotes(e.target.value)}
                    placeholder="e.g. it's a surprise party, guests are mostly family, prefer vegetarian food…"
                    rows={3}
                    style={{width:"100%",padding:"10px 12px",borderRadius:10,border:`1px solid ${notes?occAccent:`rgba(28,9,0,0.12)`}`,background:notes?`${occAccent}05`:"rgba(28,9,0,0.02)",fontSize:13,fontFamily:font,color:ink,outline:"none",resize:"none",lineHeight:1.55,boxSizing:"border-box"}}/>
                  {notesKeywords.length>0&&(
                    <div style={{display:"flex",alignItems:"flex-start",gap:7,marginTop:10,padding:"8px 10px",borderRadius:8,background:"rgba(196,122,46,0.05)",border:"1px solid rgba(196,122,46,0.15)"}}>
                      <svg style={{flexShrink:0,marginTop:1}} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
                      <div style={{flex:1,minWidth:0}}>
                        <span style={{fontSize:10.5,color:muted}}>We noticed </span>
                        {notesKeywords.map((v,i)=><span key={v} style={{fontSize:10.5,fontWeight:700,color:gold}}>{i>0?", ":""}{v}</span>)}
                        <span style={{fontSize:10.5,color:muted}}> — we'll fold {notesKeywords.length===1?"this":"these"} into your plan.</span>
                      </div>
                    </div>
                  )}
                  <button onClick={()=>{
                      const action=notesPromptAction;
                      setNotesPromptOpen(false);
                      if(action==="quickplan") startQuickPlan();
                      else next();
                    }}
                    style={{marginTop:16,width:"auto",minWidth:140,padding:"7px 16px",borderRadius:9,background:occAccent,color:"#fff",fontSize:12.5,fontWeight:700,border:"none",cursor:"pointer",fontFamily:font}}>
                    Continue →
                  </button>
                </div>
              </div>
            )}

            {/* City card */}
            <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px"}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>🏙️</div>
                <div style={{flex:1,minWidth:0,paddingTop:2}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                    <div style={{fontSize:13,fontWeight:700,color:ink}}>In which city?</div>
                    {!city.trim()&&<span style={{fontSize:9,color:muted,fontWeight:600,background:"rgba(28,9,0,0.05)",padding:"1px 6px",borderRadius:4}}>required</span>}
                    {city.trim()&&<span style={{fontSize:9,color:occAccent,fontWeight:700}}>✓ {city}</span>}
                  </div>
                  <div style={{fontSize:11.5,color:muted,lineHeight:1.4,marginBottom:9}}>We'll show vendors near you.</div>
                  <div style={{position:"relative"}}>
                    <input type="text" value={city}
                      onChange={e=>{setCity(e.target.value);setCityDropdownOpen(true);}}
                      onFocus={()=>setCityDropdownOpen(true)}
                      onBlur={()=>setTimeout(()=>setCityDropdownOpen(false),150)}
                      placeholder="Search for your city…"
                      style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${city?occAccent:`rgba(28,9,0,0.12)`}`,background:city?`${occAccent}05`:"rgba(28,9,0,0.02)",fontSize:13,fontFamily:font,fontWeight:city?500:400,color:city?ink:muted,outline:"none",boxSizing:"border-box"}}/>
                    {cityDropdownOpen&&(()=>{
                      const q=city.trim().toLowerCase();
                      const matches=ALL_INDIAN_CITIES.filter(c=>c.toLowerCase().includes(q)).slice(0,30);
                      if(!matches.length) return null;
                      return(
                        <div style={{position:"absolute",top:"calc(100% + 4px)",left:0,right:0,zIndex:20,background:"#fff",borderRadius:10,border:"1px solid rgba(28,9,0,0.1)",boxShadow:"0 10px 30px rgba(0,0,0,0.12)",maxHeight:240,overflowY:"auto"}}>
                          {matches.map(c=>{
                            const serviced=SERVICED_CITIES.includes(c);
                            return(
                              <button key={c}
                                onMouseDown={e=>e.preventDefault()}
                                onClick={()=>{setCity(c);setCityDropdownOpen(false);}}
                                style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"9px 12px",border:"none",background:c===city?`${occAccent}10`:"#fff",cursor:"pointer",fontFamily:font,fontSize:12.5,color:ink,textAlign:"left"}}>
                                <span>{c}</span>
                                {serviced&&<span style={{fontSize:9,fontWeight:700,color:"#16a34a",background:"rgba(34,197,94,0.1)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>Vendors here</span>}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                  <div style={{marginTop:7,padding:"7px 10px",borderRadius:7,background:"rgba(196,122,46,0.04)",border:"1px solid rgba(196,122,46,0.1)",fontSize:10.5,color:muted,lineHeight:1.5}}>
                    📍 We currently have vendors in <span style={{fontWeight:700,color:ink}}>Delhi, Noida, Ghaziabad & Greater Noida</span>. From other cities? You can still plan — we'll coordinate for you.
                  </div>
                </div>
              </div>
            </div>

            {/* Budget card */}
            {(()=>{
              const lo=occasion.budgetMin||5000;
              const hi=occasion.budgetMax||200000;
              const mid=Math.round((lo+hi)/2);
              // Four chips: under lo, lo–mid, mid–hi, over hi
              const chips=[
                {label:`Under ₹${fmtNum(lo)}`,val:String(lo-1)},
                {label:`₹${fmtNum(lo)}–${fmtNum(mid)}`,val:String(mid)},
                {label:`₹${fmtNum(mid)}–${fmtNum(hi)}`,val:String(hi)},
                {label:`₹${fmtNum(hi)}+`,val:String(hi+1)},
              ];
              return(
                <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
                  <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px 12px"}}>
                    <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>₹</div>
                    <div style={{flex:1,minWidth:0,paddingTop:2}}>
                      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                        <div style={{fontSize:13,fontWeight:700,color:ink}}>Budget</div>
                        <span style={{fontSize:9.5,color:muted,fontWeight:500}}>optional</span>
                      </div>
                      <div style={{fontSize:11.5,color:muted,lineHeight:1.4,marginBottom:9}}>Typical for this occasion: ₹{fmtNum(lo)}–₹{fmtNum(hi)}</div>
                      <input type="number" value={budget} onChange={e=>setBudget(e.target.value)}
                        placeholder={String(mid)}
                        style={{width:"100%",padding:"9px 12px",borderRadius:8,border:`1px solid ${budget?occAccent:`rgba(28,9,0,0.12)`}`,background:budget?`${occAccent}05`:"rgba(28,9,0,0.02)",fontSize:13,fontFamily:font,fontWeight:budget?500:400,color:budget?ink:muted,outline:"none",boxSizing:"border-box"}}/>
                      <button onClick={()=>openPriceEstimator({occasion:occasion.name,onFinalise:(avg)=>setBudget(String(avg))})}
                        style={{background:"none",border:"none",padding:0,marginTop:6,fontSize:11,fontWeight:700,color:occAccent,cursor:"pointer",fontFamily:font,textDecoration:"underline"}}>
                        Not sure? Try the Price Estimator →
                      </button>
                    </div>
                  </div>
                  <div style={{padding:"0 18px 14px"}}>
                    <div style={{fontSize:10.5,fontWeight:600,color:muted,marginBottom:7,letterSpacing:"0.02em"}}>Quick pick:</div>
                    <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                      {chips.map(c=>{
                        const sel=budget===c.val;
                        return(
                          <button key={c.val} onClick={()=>setBudget(b=>b===c.val?"":c.val)}
                            style={{fontSize:11.5,fontWeight:600,padding:"5px 11px",borderRadius:20,border:`1px solid ${sel?occAccent:`rgba(28,9,0,0.12)`}`,background:sel?`${occAccent}12`:"transparent",color:sel?occAccent:`rgba(28,9,0,0.45)`,cursor:"pointer",fontFamily:font,transition:"all 0.12s"}}>{c.label}</button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Who's coming card */}
            <div style={{borderRadius:12,background:"#fff",border:`1px solid rgba(28,9,0,0.08)`,marginBottom:8,overflow:"hidden",boxShadow:"0 1px 4px rgba(0,0,0,0.04)"}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:14,padding:"16px 18px 12px"}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:`${occAccent}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1,fontSize:20}}>🎈</div>
                <div style={{flex:1,minWidth:0,paddingTop:2}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                    <div style={{fontSize:13,fontWeight:700,color:ink}}>Who's coming?</div>
                    <span style={{fontSize:9.5,color:muted,fontWeight:500}}>optional</span>
                  </div>
                  <div style={{fontSize:11.5,color:muted,lineHeight:1.4}}>Select all age groups that apply.</div>
                </div>
              </div>
              <div style={{padding:"0 18px 16px"}}>
                <div className="age-g" style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6}}>
                  {AGE_GROUPS.map(ag=>{
                    const sel=ageGroups.includes(ag.id);
                    return(
                      <button key={ag.id} onClick={()=>toggleAge(ag.id)}
                        style={{padding:"10px 6px",borderRadius:8,border:`1px solid ${sel?occAccent:`rgba(28,9,0,0.09)`}`,background:sel?`${occAccent}10`:"transparent",cursor:"pointer",textAlign:"center",transition:"all 0.12s",display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                        <span style={{fontSize:20}}>{ag.icon}</span>
                        <div style={{fontSize:11,fontWeight:sel?700:400,color:sel?occAccent:ink,lineHeight:1.2}}>{ag.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            </div>{/* end progressive wrapper */}

          </div>
        )}

        {/* ══ STEP 2: theme ══ */}
        {step===2&&withTheme&&(
          <div className="os">
            {/* heading */}
            <p style={{fontFamily:serif,fontSize:"clamp(1.4rem,3.5vw,1.9rem)",color:ink,lineHeight:1.25,marginBottom:6}}>How should it look?</p>
            <p style={{fontSize:13,color:muted,marginBottom:16,lineHeight:1.6}}>Choose a decoration style for your event. This is optional — but it helps us suggest the right décor, colours, gifts and vendor tips.</p>

            {/* what this does — plain explainer */}
            <div style={{display:"flex",gap:10,padding:"12px 14px",borderRadius:12,background:"rgba(196,122,46,0.05)",border:"1px solid rgba(196,122,46,0.12)",marginBottom:20,alignItems:"flex-start"}}>
              <span style={{fontSize:18,flexShrink:0,lineHeight:1.3}}>🎨</span>
              <div>
                <div style={{fontSize:12,fontWeight:700,color:ink,marginBottom:3}}>What does this mean?</div>
                <div style={{fontSize:11.5,color:muted,lineHeight:1.55}}>Think of it as the overall look of your decorations — the colours, style and feel. Once you pick one, everything we suggest (décor, gifts, vendor tips) will match that look.</div>
              </div>
            </div>

            {/* Venue photo analyser CTA */}
            <button onClick={()=>setDecorAnalyserOpen(true)}
              style={{display:"flex",alignItems:"center",gap:10,padding:"11px 14px",borderRadius:12,border:"1.5px solid rgba(196,122,46,0.25)",background:"rgba(196,122,46,0.04)",cursor:"pointer",width:"100%",marginBottom:20,fontFamily:font,textAlign:"left"}}>
              <span style={{fontSize:20,flexShrink:0}}>📷</span>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,fontWeight:700,color:ink}}>Analyse your venue</div>
                <div style={{fontSize:11.5,color:muted,marginTop:1}}>Upload a photo — AI will suggest decoration zones, colours & ideas</div>
              </div>
              <span style={{color:gold,fontSize:14,flexShrink:0}}>→</span>
            </button>

            {/* Decor analyser modal */}
            {decorAnalyserOpen&&(
              <div style={{position:"fixed",inset:0,zIndex:10000,background:"rgba(28,9,0,0.65)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}
                onClick={e=>{if(e.target===e.currentTarget)setDecorAnalyserOpen(false);}}>
                <div style={{width:"100%",maxWidth:640,background:"#FFFCF5",borderRadius:"20px 20px 0 0",padding:"20px 18px 32px",maxHeight:"93dvh",overflowY:"auto",fontFamily:font}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
                    <div>
                      <div style={{fontSize:10.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.12em"}}>AI Tool</div>
                      <div style={{fontSize:18,fontWeight:800,color:ink,marginTop:2}}>Venue Decor Analyser</div>
                    </div>
                    <button onClick={()=>setDecorAnalyserOpen(false)}
                      className="tap-target"
                      style={{width:32,height:32,borderRadius:"50%",border:"1.5px solid rgba(196,122,46,0.25)",background:"#fff",cursor:"pointer",fontSize:16,color:"rgba(107, 58, 31, 0.7)",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:font}}>×</button>
                  </div>
                  <DecorAnalyzer onClose={()=>setDecorAnalyserOpen(false)} initialEventType={occasion?.name||""} compact onAnalysisComplete={handleVenueAnalysisDone} />
                </div>
              </div>
            )}

            {/* ── Venue analysis result banner ── */}
            {venueAnalysis&&(
              <div style={{borderRadius:14,border:"1.5px solid rgba(196,122,46,0.25)",background:"linear-gradient(135deg,rgba(196,122,46,0.06),rgba(196,122,46,0.02))",padding:"14px",marginBottom:20}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
                  <div>
                    <div style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>Your venue · AI analysis</div>
                    <div style={{fontSize:14,fontWeight:800,color:ink,marginTop:2}}>{venueAnalysis.spaceType} — {venueAnalysis.style}</div>
                  </div>
                  <button onClick={()=>setVenueAnalysis(null)} style={{background:"none",border:"none",fontSize:16,color:muted,cursor:"pointer",padding:4}}>×</button>
                </div>
                {/* Colour palette */}
                {venueAnalysis.colorPalette?.length>0&&(
                  <div style={{display:"flex",gap:7,flexWrap:"wrap",marginBottom:10}}>
                    {venueAnalysis.colorPalette.map((c,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:5,background:"#fff",borderRadius:8,padding:"4px 9px",border:"1px solid rgba(196,122,46,0.12)"}}>
                        <div style={{width:14,height:14,borderRadius:3,background:c.hex,border:"1.5px solid rgba(0,0,0,0.1)",flexShrink:0}}/>
                        <span style={{fontSize:11,fontWeight:600,color:ink}}>{c.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                {/* Top picks from analysis */}
                {venueAnalysis.topPicks?.length>0&&(
                  <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
                    {venueAnalysis.topPicks.slice(0,3).map((p,i)=>(
                      <div key={i} style={{display:"flex",gap:8,alignItems:"flex-start",fontSize:12}}>
                        <span style={{color:gold,fontSize:10,marginTop:1,flexShrink:0}}>★</span>
                        <div><span style={{fontWeight:700,color:ink}}>{p.title}</span>{p.cost&&<span style={{color:muted,marginLeft:6}}>· {p.cost}</span>}</div>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <div style={{fontSize:11,color:gold,fontWeight:700}}>✓ Decor items auto-suggested when you pick Decorator in Services</div>
                  <button onClick={()=>setDecorAnalyserOpen(true)} style={{fontSize:11,fontWeight:600,color:muted,background:"none",border:"none",cursor:"pointer",fontFamily:font,textDecoration:"underline",padding:0}}>Re-analyse</button>
                </div>
              </div>
            )}

            {renderThemeGallery()}
          </div>
        )}

        {/* ══ STEP 3: services ══ */}
        {step===3&&(
          <div className="os">
            <p style={{fontFamily:serif,fontSize:"clamp(1.3rem,3vw,1.7rem)",color:ink,lineHeight:1.3,marginBottom:6}}>What do you need?</p>
            <p style={{fontSize:12.5,color:muted,marginBottom:18,lineHeight:1.55}}>Tap to select services — we'll show the best options for each.</p>

            {/* context pills */}
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:18}}>
              <span style={{fontSize:11,fontWeight:600,color:muted,background:"rgba(28,9,0,0.05)",borderRadius:100,padding:"4px 10px"}}>{guests} guests</span>
              {venueType&&<span style={{fontSize:11,fontWeight:600,color:muted,background:"rgba(28,9,0,0.05)",borderRadius:100,padding:"4px 10px"}}>{venueType}</span>}
              {city&&<span style={{fontSize:11,fontWeight:600,color:muted,background:"rgba(28,9,0,0.05)",borderRadius:100,padding:"4px 10px"}}>{city}</span>}
              {ageGroups.length>0&&<span style={{fontSize:11,fontWeight:600,color:muted,background:"rgba(28,9,0,0.05)",borderRadius:100,padding:"4px 10px"}}>{ageGroups.join(", ")}</span>}
              {theme&&<span style={{display:"inline-flex",alignItems:"center",gap:5,fontSize:11,fontWeight:700,color:gold,background:"rgba(196,122,46,0.07)",border:`1px solid rgba(196,122,46,0.18)`,borderRadius:100,padding:"4px 10px"}}>
                <div style={{width:8,height:8,borderRadius:"50%",background:themeColor(theme.tags),flexShrink:0}}/>{theme.name}
              </span>}
            </div>

            {/* ── Smart booking tips ── */}
            {(()=>{
              const tips=[];
              const occ=occasion.id||"";
              const venue=(venueType||"").toLowerCase();
              if(occ==="baby-shower"||occ==="newborn-welcome"){
                tips.push({icon:"🎂",text:"Cake Artist matching your décor theme makes the cutting moment iconic."});
                tips.push({icon:"✍️",text:"Mehendi stall — guests love carrying a beautiful design home."});
              } else if(occ==="birthday-party"||occ==="first-birthday"){
                tips.push({icon:"📸",text:"Photographer + Videographer together — reels have 3× more memories than photos alone."});
                tips.push({icon:"🎈",text:"Balloon Artist keeps kids entertained while adults settle in."});
                tips.push({icon:"🎂",text:"Cake Artist for a theme-matched cake — the most-photographed moment of any birthday."});
              } else if(occ==="anniversary"){
                tips.push({icon:"🎵",text:"Live Band or Sufi ensemble — background music elevates the entire mood."});
                tips.push({icon:"🎙️",text:"Emcee / Anchor for speeches and couple games — keeps the evening flowing."});
                tips.push({icon:"💐",text:"Florist for table centrepieces — makes a big visual difference in a banquet or garden."});
              } else if(occ==="office-party"){
                tips.push({icon:"🎤",text:"Corporate Emcee — awards nights without an anchor feel flat."});
                tips.push({icon:"📸",text:"Photo Booth — team candids are better engagement than posed group photos."});
              } else if(occ==="housewarming"||occ==="get-together"){
                tips.push({icon:"🍽️",text:"Caterer with live counters — chaat or mocktail bar gets guests mingling fast."});
                tips.push({icon:"📸",text:"A Photographer for 2 hours captures the key moments without feeling formal."});
                tips.push({icon:"🌿",text:"Florist for entrance and table arrangements — sets the vibe from the door."});
              } else {
                tips.push({icon:"📸",text:"A Photographer is worth it — memories fade, photos don't."});
                tips.push({icon:"🎂",text:"A themed cake elevates the occasion and photographs beautifully."});
                tips.push({icon:"🎙️",text:"An Emcee keeps the event flowing and guests engaged."});
              }
              if(venue.includes("banquet")||venue.includes("hall")){
                // Replace 3rd tip with banquet-specific advice
                tips[2]={icon:"🔊",text:"Sound System check before guests arrive — banquet halls need proper setup."};
              }
              if(!tips.length) return null;
              return(
                <div style={{marginBottom:20,borderRadius:12,background:"rgba(196,122,46,0.04)",border:"1px solid rgba(196,122,46,0.12)",padding:"12px 14px"}}>
                  <div style={{fontSize:9.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:10}}>Smart booking tips</div>
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {tips.map((t,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"flex-start",gap:10}}>
                        <span style={{fontSize:16,flexShrink:0,lineHeight:1.3}}>{t.icon}</span>
                        <span style={{fontSize:12,color:ink,lineHeight:1.5}}>{t.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* ── From your notes: detected vendor suggestions ── */}
            {notesKeywords.length>0&&(
              <div style={{marginBottom:16,padding:"10px 13px",borderRadius:10,background:"rgba(196,122,46,0.05)",border:"1px solid rgba(196,122,46,0.15)"}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                  <span style={{fontSize:9.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.12em"}}>From your notes</span>
                  <span style={{fontSize:9,color:muted,fontWeight:500}}>· Step 1</span>
                </div>
                <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                  {notesKeywords.map(v=>{
                    const sel=vendors.includes(v);
                    return(
                      <button key={v} onClick={()=>!sel&&toggleVendor(v)}
                        style={{fontSize:12,fontWeight:700,color:sel?gold:ink,background:sel?`rgba(${goldRgb},0.12)`:"rgba(28,9,0,0.04)",border:`1px solid ${sel?`rgba(${goldRgb},0.35)`:"rgba(28,9,0,0.1)"}`,borderRadius:100,padding:"4px 11px",cursor:sel?"default":"pointer",fontFamily:font,display:"inline-flex",alignItems:"center",gap:5}}>
                        {sel?<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>:<span>+</span>}
                        {v}
                      </button>
                    );
                  })}
                </div>
                <div style={{fontSize:10.5,color:muted,marginTop:7}}>Tap any to add it to your plan.</div>
              </div>
            )}

            {/* ── Service picker — 3 tiers ── */}
            {(()=>{
              const essential=getEssentialCategories(occasion);
              // Real guest-banded pricing surfaces data-backed categories first within
              // this tier. getRecommended() itself now also adds any category with strong
              // real pricing evidence for this occasion even when the hand-written rules
              // didn't, so the candidate set grows with real data too, not just its order.
              const recOnly=rankRecommendedCategories(occasion.name,recommended,guests).filter(v=>!essential.includes(v));
              const addOns=ALL_VENDORS.filter(v=>!essential.includes(v)&&!recOnly.includes(v));
              const tierLabel=(label,color,sub)=>(
                <div style={{marginBottom:8,marginTop:4}}>
                  <span style={{fontSize:10,fontWeight:800,color,textTransform:"uppercase",letterSpacing:"0.13em"}}>{label}</span>
                  {sub&&<span style={{fontSize:10,fontWeight:500,color:"rgba(28,9,0,0.35)",marginLeft:7}}>{sub}</span>}
                </div>
              );
              // Normalise venueProvides vendor names to match ALL_VENDORS keys
              // e.g. "DJ / Sound" → "DJ", "Decoration" → "Decorator"
              const VP_MAP={"DJ / Sound":"DJ","Decoration":"Decorator","Lighting":"Lighting Setup"};
              const venueCovers=venueProvides.filter(p=>p!=="__none__").map(p=>VP_MAP[p]||p);
              // Image-led card — same visual pattern as renderThemeGallery()/the gift-card
              // grid: height:120 image block, gold selected border+checkmark, content strip below.
              const serviceCard=(v,size="large")=>{
                const sel=vendors.includes(v);
                const byVenue=venueCovers.includes(v);
                if(byVenue) return null;
                const isRec=recommended.has(v);
                const dataBacked=getCategoryDataConfidence(occasion.name,v)==="strong";
                const info=SERVICE_CARD_INFO[v]||{};
                const isSmall=size==="small";
                const imgH=isSmall?46:112;
                return(
                  <div key={v} id={`chip-${v}`}
                    style={{padding:0,borderRadius:isSmall?11:14,overflow:"hidden",border:`1.5px solid ${sel?gold:"rgba(196,122,46,0.13)"}`,background:"#fff",transition:"all 0.18s",boxShadow:sel?"0 3px 14px rgba(196,122,46,0.2)":"0 1px 4px rgba(0,0,0,0.05)"}}>
                    <button onClick={()=>{toggleVendor(v);const el=document.getElementById(`chip-${v}`);if(el){el.classList.remove("chip-pop");void el.offsetWidth;el.classList.add("chip-pop");}}}
                      style={{display:"block",width:"100%",padding:0,border:"none",background:"none",cursor:"pointer",textAlign:"left",fontFamily:font}}>
                      <div style={{position:"relative",height:imgH,overflow:"hidden",background:"linear-gradient(160deg,rgba(196,122,46,0.4),rgba(196,122,46,0.15))"}}>
                        {!isSmall&&info.props&&(
                          <div style={{position:"absolute",inset:0}}>
                            <span style={{position:"absolute",top:"10%",left:"8%",fontSize:12,opacity:0.4,transform:"rotate(-10deg)"}}>{info.props[0]}</span>
                            <span style={{position:"absolute",top:"14%",right:"10%",fontSize:10,opacity:0.32,transform:"rotate(8deg)"}}>{info.props[1]}</span>
                          </div>
                        )}
                        <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                          <span style={{fontSize:isSmall?15:27}}>{info.emoji||"🎉"}</span>
                        </div>
                        <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.6) 0%,transparent 55%)"}}/>
                        <div style={{position:"absolute",bottom:isSmall?4:8,left:isSmall?5:11,right:isSmall?5:30}}>
                          <span style={{fontSize:isSmall?8.5:13.5,fontWeight:800,color:"#fff",lineHeight:1.2,textShadow:"0 1px 4px rgba(0,0,0,0.4)"}}>{v}</span>
                        </div>
                        {sel
                          ? <div style={{position:"absolute",top:4,right:4,width:isSmall?12:20,height:isSmall?12:20,borderRadius:"50%",background:gold,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 2px 8px rgba(0,0,0,0.2)"}}>
                              <svg width={isSmall?5:9} height={isSmall?5:9} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                            </div>
                          : isRec&&<div style={{position:"absolute",top:4,right:4,fontSize:isSmall?6:8.5,fontWeight:800,color:"#fff",background:gold,borderRadius:100,padding:isSmall?"1px 3px":"2px 5px",boxShadow:"0 2px 6px rgba(0,0,0,0.2)"}}>✦</div>
                        }
                        {dataBacked&&!isSmall&&<div title="Based on real sourced prices for your guest count" style={{position:"absolute",top:4,left:4,fontSize:8.5,fontWeight:800,color:"#fff",background:"rgba(28,9,0,0.55)",borderRadius:100,padding:"2px 5px",boxShadow:"0 2px 6px rgba(0,0,0,0.2)"}}>📊 Real prices</div>}
                      </div>
                      {!isSmall&&info.description&&(
                        <div style={{padding:"9px 12px 11px"}}>
                          <div style={{fontSize:12,color:muted,lineHeight:1.4}}>{info.description}</div>
                        </div>
                      )}
                    </button>
                  </div>
                );
              };
              const byVenueTier=ALL_VENDORS.filter(v=>venueCovers.includes(v));
              return(
                <div style={{marginBottom:16}}>
                  {essential.length>0&&(
                    <div style={{background:"rgba(146,64,14,0.04)",border:"1px solid rgba(146,64,14,0.1)",borderRadius:12,padding:"12px 14px",marginBottom:14}}>
                      {tierLabel(city.trim()?`Every ${occasion.name} in ${city} books these`:"Every event books these","#92400E")}
                      <div style={{display:"flex",flexDirection:"column",gap:10}}>{essential.filter(v=>ALL_VENDORS.includes(v)).map(v=>serviceCard(v,"large"))}</div>
                    </div>
                  )}
                  {recOnly.length>0&&<>{tierLabel(`Most people add these${city.trim()?` · ${city}`:""}`,gold,"Based on your venue, guests & theme")}<div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:7,marginBottom:14}}>{recOnly.filter(v=>ALL_VENDORS.includes(v)).map(v=>serviceCard(v,"small"))}</div></>}
                  {addOns.length>0&&<>{tierLabel("Nice to have","rgba(28,9,0,0.4)","Browse extras — add anything that fits")}<div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:7,marginBottom:14}}>
                    {addOns.filter(v=>!venueCovers.includes(v)).map(v=>serviceCard(v,"small"))}
                    <button onClick={()=>setShowCustomVendorInput(v=>!v)}
                      style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,minHeight:46,borderRadius:11,border:`1.5px dashed ${showCustomVendorInput?"rgba(196,122,46,0.5)":"rgba(196,122,46,0.28)"}`,background:showCustomVendorInput?"rgba(196,122,46,0.06)":"#fff",color:"rgba(196,122,46,0.7)",fontSize:8.5,fontWeight:600,cursor:"pointer",fontFamily:font,transition:"all 0.18s",letterSpacing:"-0.01em"}}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      Add other
                    </button>
                  </div></>}
                  {byVenueTier.length>0&&(
                    <>
                      {tierLabel("By your venue","rgba(28,9,0,0.28)","Already included in your venue booking")}
                      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:14}}>
                        {byVenueTier.map(v=>(
                          <div key={v}
                            style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"9px 13px",borderRadius:10,border:"1px solid rgba(28,9,0,0.08)",background:"rgba(28,9,0,0.03)",color:"rgba(28,9,0,0.4)",fontSize:12.5,fontWeight:600,fontFamily:font}}>
                            <span>{v}</span>
                            <span style={{fontSize:10,fontWeight:700,color:"rgba(28,9,0,0.3)",textTransform:"uppercase",letterSpacing:"0.06em"}}>Included</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {/* custom service input — revealed when + Other is tapped */}
            {showCustomVendorInput&&(
              <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:20,padding:"12px 14px",borderRadius:14,background:"rgba(196,122,46,0.04)",border:"1.5px solid rgba(196,122,46,0.16)"}}>
                <input type="text" value={customVendor} onChange={e=>setCustomVendor(e.target.value)}
                  onKeyDown={e=>{if(e.key==="Enter")addCustomVendor();}}
                  placeholder="e.g. Live Streaming, Gown Rental, Security…"
                  autoFocus
                  style={{flex:1,padding:"9px 14px",borderRadius:100,border:`1.5px solid rgba(196,122,46,0.25)`,background:"#fff",fontSize:13,fontFamily:font,outline:"none",color:ink}}/>
                <button onClick={addCustomVendor} disabled={!customVendor.trim()}
                  style={{flexShrink:0,padding:"9px 16px",borderRadius:100,background:customVendor.trim()?gold:"rgba(196,122,46,0.2)",color:"#fff",fontFamily:font,fontWeight:700,fontSize:13,border:"none",cursor:customVendor.trim()?"pointer":"default",transition:"background 0.2s"}}>
                  Add
                </button>
              </div>
            )}
            {/* show already-added custom vendors as removable chips */}
            {vendors.filter(v=>!ALL_VENDORS.includes(v)).length>0&&(
              <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:16}}>
                {vendors.filter(v=>!ALL_VENDORS.includes(v)).map(v=>(
                  <span key={v} style={{display:"inline-flex",alignItems:"center",gap:6,padding:"7px 12px",borderRadius:100,background:"rgba(196,122,46,0.1)",border:"1.5px solid rgba(196,122,46,0.25)",color:gold,fontSize:12.5,fontWeight:700,fontFamily:font}}>
                    {v}
                    <button onClick={()=>toggleVendor(v)} style={{background:"none",border:"none",cursor:"pointer",color:"rgba(196,122,46,0.6)",fontSize:13,padding:0,lineHeight:1,display:"flex",alignItems:"center"}}>✕</button>
                  </span>
                ))}
              </div>
            )}

            {/* ── Live performance prompt ── */}
            {vendors.length > 0 && !occPerfSkipped && (() => {
              const openOccPerfModal = async () => {
                setShowOccPerfModal(true);
                if (occAvailPerfs !== null) return;
                setOccPerfLoading(true);
                try {
                  const cached = (() => { try { const r = sessionStorage.getItem('tendr_perf_avail_v1'); return r ? JSON.parse(r) : null; } catch { return null; } })();
                  if (cached) {
                    setOccAvailPerfs(PERFORMER_TYPES.filter(p => cached.includes(p.type)));
                  } else {
                    const results = await Promise.all(
                      PERFORMER_TYPES.map(p =>
                        getVendors({ serviceTypes: [p.type], limit: 1 })
                          .then(r => ({ type: p.type, has: (r?.vendors || []).length > 0 }))
                          .catch(() => ({ type: p.type, has: false }))
                      )
                    );
                    const avail = results.filter(r => r.has).map(r => r.type);
                    try { sessionStorage.setItem('tendr_perf_avail_v1', JSON.stringify(avail)); } catch {}
                    setOccAvailPerfs(PERFORMER_TYPES.filter(p => avail.includes(p.type)));
                  }
                } finally {
                  setOccPerfLoading(false);
                }
              };
              if (occSelectedPerf) {
                return (
                  <div style={{ borderRadius: 14, border: `1.5px solid ${gold}`, background: "linear-gradient(135deg,rgba(196,122,46,0.07),rgba(204,171,74,0.05))", padding: "14px 16px", fontFamily: font, display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                    <span style={{ fontSize: 24, flexShrink: 0 }}>{occSelectedPerf.emoji}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: ink, marginBottom: 2 }}>{occSelectedPerf.label} added</div>
                      <div style={{ fontSize: 11.5, color: muted, lineHeight: 1.4 }}>
                        We'll recommend the best {occSelectedPerf.label.toLowerCase()} for your event.
                        <button onClick={() => { setOccSelectedPerf(null); dispatch(setSelectedPerformer(null)); }} style={{ marginLeft: 8, background: "none", border: "none", cursor: "pointer", color: gold, fontSize: 11.5, fontWeight: 700, padding: 0, fontFamily: font }}>Change →</button>
                      </div>
                    </div>
                    <button onClick={() => { setOccSelectedPerf(null); dispatch(setSelectedPerformer(null)); setOccPerfSkipped(true); }} style={{ background: "none", border: "none", cursor: "pointer", color: muted, fontSize: 16, padding: 4, lineHeight: 1 }}>✕</button>
                  </div>
                );
              }
              return (
                <div style={{ borderRadius: 14, border: `1.5px solid ${border}`, background: "#fff", padding: "14px 16px", fontFamily: font, display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <span style={{ fontSize: 24, flexShrink: 0 }}>🎤</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: ink, marginBottom: 3 }}>Want live performance?</div>
                    <div style={{ fontSize: 11.5, color: muted, marginBottom: 10, lineHeight: 1.4 }}>Add a singer, live band, anchor, choreographer and more.</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button onClick={openOccPerfModal} style={{ padding: "7px 14px", borderRadius: 10, background: `linear-gradient(135deg,${gold},#CCAB4A)`, color: "#fff", border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>Yes, show options</button>
                      <button onClick={() => setOccPerfSkipped(true)} style={{ padding: "7px 12px", borderRadius: 10, border: `1.5px solid ${border}`, background: "#fff", color: muted, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>Not now</button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Performer picker modal for OccasionDetail */}
            {showOccPerfModal && (
              <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.52)", backdropFilter: "blur(6px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
                onClick={() => setShowOccPerfModal(false)}>
                <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 24, padding: "28px 24px", maxWidth: 460, width: "100%", boxShadow: "0 24px 80px rgba(0,0,0,0.22)", fontFamily: font }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
                    <div>
                      <div style={{ fontSize: 17, fontWeight: 800, color: ink }}>Live Performance</div>
                      <div style={{ fontSize: 12.5, color: muted, marginTop: 3 }}>Select what kind you'd like for your event</div>
                    </div>
                    <button onClick={() => setShowOccPerfModal(false)} className="tap-target" style={{ background: "rgba(196,122,46,0.08)", border: "none", cursor: "pointer", borderRadius: "50%", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, color: muted, flexShrink: 0 }}>✕</button>
                  </div>
                  {occPerfLoading ? (
                    <div style={{ textAlign: "center", padding: "32px 0", color: muted }}>Checking availability…</div>
                  ) : !occAvailPerfs || occAvailPerfs.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "32px 0", color: muted }}>No performers available right now.</div>
                  ) : (
                    <>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 16 }}>
                        {occAvailPerfs.map(p => (
                          <button key={p.type}
                            onClick={() => { setOccSelectedPerf(p); dispatch(setSelectedPerformer(p)); setShowOccPerfModal(false); }}
                            style={{ position: "relative", aspectRatio: "1 / 1.05", borderRadius: 14, border: `1.5px solid ${border}`, overflow: "hidden", cursor: "pointer", padding: 0, transition: "all 0.18s", background: "#1C0A04" }}
                            onMouseEnter={e => { e.currentTarget.style.border = `1.5px solid ${gold}`; e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "0 8px 20px rgba(196,122,46,0.25)"; }}
                            onMouseLeave={e => { e.currentTarget.style.border = `1.5px solid ${border}`; e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "none"; }}>
                            <img src={p.photo} alt={p.label} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(28,10,4,0) 40%,rgba(28,10,4,0.82) 100%)" }} />
                            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "8px 4px 9px", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                              <span style={{ fontSize: 18 }}>{p.emoji}</span>
                              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#fff", textAlign: "center", lineHeight: 1.25 }}>{p.label}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                      <p style={{ fontSize: 11.5, color: "#B8956A", textAlign: "center", margin: 0, lineHeight: 1.4 }}>We'll share the best options for your event.</p>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ── Packages for selected vendors (collapse by default, expand on tap) ── */}
            {vendors.length>0&&(
              <div>
                <div style={{fontSize:11,fontWeight:700,color:muted,letterSpacing:"0.04em",marginBottom:12,textTransform:"uppercase",fontSize:10}}>
                  Tap a service to set your options
                </div>
                {vendors.map(v=>{
                  const isKnown=ALL_VENDORS.includes(v);
                  const pkgs=isKnown?getVendorPackagesWithReal(v,occasion.name,{guests,venueType,theme,ageGroups}):null;
                  const chosen=vendorPackages[v];
                  const tips=isKnown?getVendorTips(v,{theme,venueType,ageGroups,cateringType,budget,guests}):null;

                  /* ── Caterer card with 3 style options + menu builder ── */
                  if(v==="Caterer"){
                    const cOpts=getCateringOptions(occasion,{guests,venueType,ageGroups,budget,theme});
                    const isCustom=chosen==="custom";
                    const hasCustomDishes=Object.values(customCatering.dishes).some(arr=>arr.length>0);
                    const isOpen=expandedVendor==="Caterer";
                    const chosenLabel=chosen==="custom"?(hasCustomDishes?`Custom · ${Object.values(customCatering.dishes).flat().length} dishes`:"Custom menu"):typeof chosen==="number"?cOpts[chosen]?.style:null;
                    return(
                      <div key={v} style={{marginBottom:10,borderRadius:14,border:`1.5px solid ${chosen!==undefined?gold:isOpen?"rgba(196,122,46,0.4)":border}`,background:"#fff",overflow:"hidden",transition:"border-color 0.2s"}}>
                        {/* header — clickable to expand */}
                        <div onClick={()=>setExpandedVendor(ev=>ev==="Caterer"?null:"Caterer")}
                          style={{padding:"12px 14px",background:chosen!==undefined?`rgba(${goldRgb},0.04)`:"#fff",display:"flex",alignItems:"center",cursor:"pointer",gap:10}}>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{display:"flex",alignItems:"center",gap:7}}>
                              <span style={{fontSize:13,fontWeight:700,color:chosen!==undefined?gold:ink}}>Caterer</span>
                              {chosenLabel&&<span style={{fontSize:9,fontWeight:700,color:gold,background:"rgba(196,122,46,0.1)",borderRadius:6,padding:"1px 7px"}}>{chosenLabel}</span>}
                              {!chosenLabel&&<span style={{fontSize:9,color:muted}}>Tap to choose style</span>}
                            </div>
                          </div>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={muted} strokeWidth="2.5" strokeLinecap="round" style={{transform:isOpen?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
                          <button onClick={e=>{e.stopPropagation();toggleVendor("Caterer");setVendorPackages(vp=>{const n={...vp};delete n["Caterer"];return n;});setShowCateringBuilder(false);setExpandedVendor(null);}}
                            className="tap-target"
                            style={{width:26,height:26,borderRadius:"50%",background:"rgba(28,9,0,0.05)",border:"none",cursor:"pointer",fontSize:14,color:"rgba(30,15,0,0.35)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>×</button>
                        </div>

                        {/* Options panel — only when expanded */}
                        {isOpen&&(<>
                        <div style={{borderTop:`1px solid rgba(196,122,46,0.07)`,padding:"10px 14px 0"}}>
                          <div style={{fontSize:9,fontWeight:800,color:"rgba(196,122,46,0.45)",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:8}}>Choose your catering style</div>
                          <div style={{display:"flex",flexDirection:"column",gap:8}}>
                            {cOpts.map((opt,oi)=>{
                              const sel=chosen===oi;
                              const paragraph=buildCateringParagraph(opt,{occasionName:occasion.name,guests,venueType});
                              return(
                                <button key={oi} onClick={()=>{setVendorPackages(vp=>({...vp,Caterer:oi}));setShowCateringBuilder(false);}}
                                  style={{textAlign:"left",padding:"13px 14px",borderRadius:12,border:`1.5px solid ${sel?gold:opt.popular?"rgba(34,197,94,0.3)":"rgba(196,122,46,0.14)"}`,background:sel?`rgba(${goldRgb},0.07)`:"#FAFAF8",cursor:"pointer",fontFamily:font,transition:"all 0.18s",display:"flex",flexDirection:"column",gap:7}}>
                                  <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                                    <span style={{fontSize:19,flexShrink:0}}>{opt.icon}</span>
                                    <span style={{fontSize:14.5,fontWeight:700,color:sel?gold:ink,flex:1,minWidth:80}}>{opt.style}</span>
                                    {opt.tier&&<span style={{fontSize:10,fontWeight:700,color:opt.tier==="Premium"?"#7C3AED":opt.tier==="Mid-range"?gold:"#16a34a",background:opt.tier==="Premium"?"rgba(124,58,237,0.08)":opt.tier==="Mid-range"?"rgba(196,122,46,0.08)":"rgba(22,163,74,0.08)",borderRadius:100,padding:"2px 8px",flexShrink:0}}>{opt.tier}</span>}
                                    {opt.popular&&!sel&&<span style={{fontSize:9,fontWeight:800,color:gold,background:"rgba(196,122,46,0.12)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>Recommended</span>}
                                    {sel&&<span style={{fontSize:9,fontWeight:800,color:gold,background:"rgba(196,122,46,0.12)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>✓ Selected</span>}
                                  </div>
                                  <div style={{fontSize:13.5,color:sel?"#4A2810":muted,lineHeight:1.65}}>{paragraph}</div>
                                  {sel&&(
                                    <div style={{marginTop:2,paddingTop:10,borderTop:"1px solid rgba(196,122,46,0.14)",display:"flex",flexDirection:"column",gap:5}}>
                                      <div style={{fontSize:10.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:3}}>What's included</div>
                                      {opt.dishes.map((d,di)=>(
                                        <div key={di} style={{fontSize:13,color:ink,lineHeight:1.55,display:"flex",alignItems:"flex-start",gap:6}}>
                                          <span style={{flexShrink:0,color:gold}}>·</span><span>{d}</span>
                                        </div>
                                      ))}
                                      <button onClick={e=>{e.stopPropagation();setShowCateringBuilder(b=>!b);setCateringBuilderStep("cuisine");}}
                                        style={{marginTop:4,alignSelf:"flex-start",fontSize:11,fontWeight:700,color:gold,background:"rgba(196,122,46,0.08)",border:`1px solid rgba(196,122,46,0.2)`,borderRadius:8,padding:"5px 11px",cursor:"pointer",fontFamily:font,textAlign:"center"}}>
                                        ✏️ Edit dishes
                                      </button>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {typeof chosen==="number"&&renderCrossSell("Caterer")}
                        </div>

                        {/* Suggested food items */}
                        {(()=>{
                          const suggestions=SUGGESTED_FOOD[occasion.id]||SUGGESTED_FOOD.default;
                          return(
                            <div style={{padding:"8px 14px 4px",borderTop:`1px solid rgba(196,122,46,0.06)`}}>
                              <div style={{fontSize:9,fontWeight:800,color:"rgba(196,122,46,0.45)",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:8}}>Suggested dishes — tap to add</div>
                              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                                {suggestions.map(item=>{
                                  const isSel=suggestedFood.includes(item);
                                  return(
                                    <button key={item}
                                      onClick={()=>setSuggestedFood(prev=>isSel?prev.filter(x=>x!==item):[...prev,item])}
                                      style={{padding:"5px 12px",borderRadius:100,border:`1.5px solid ${isSel?gold:"rgba(196,122,46,0.18)"}`,background:isSel?"rgba(196,122,46,0.1)":"transparent",color:isSel?gold:ink,fontSize:12,fontWeight:isSel?700:400,cursor:"pointer",fontFamily:font,transition:"all 0.15s",minHeight:30}}>
                                      {item}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Fix your menu yourself option */}
                        <div style={{padding:"10px 14px 12px"}}>
                          <button onClick={()=>{setVendorPackages(vp=>({...vp,Caterer:"custom"}));setCateringBuilderStep("cuisine");setShowCateringBuilder(true);}}
                            style={{width:"100%",padding:"10px 14px",borderRadius:11,border:`1.5px dashed ${isCustom?gold:"rgba(196,122,46,0.3)"}`,background:isCustom?"rgba(196,122,46,0.05)":"transparent",color:isCustom?gold:muted,fontSize:12.5,fontWeight:700,cursor:"pointer",fontFamily:font,display:"flex",alignItems:"center",gap:8,transition:"all 0.18s"}}>
                            <span style={{fontSize:16}}>📋</span>
                            <span style={{flex:1,textAlign:"left"}}>Fix your menu yourself</span>
                            {isCustom&&hasCustomDishes&&<span style={{fontSize:10,fontWeight:600,color:"#16a34a",background:"rgba(34,197,94,0.1)",borderRadius:100,padding:"2px 8px"}}>{Object.values(customCatering.dishes).flat().length} dishes picked</span>}
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                          </button>
                        </div>

                        {/* Menu Builder panel */}
                        {showCateringBuilder&&(chosen==="custom"||typeof chosen==="number")&&(
                          <div style={{borderTop:`1px solid rgba(196,122,46,0.1)`,background:"#FFFDF8",padding:"14px 14px 16px"}}>
                            {cateringBuilderStep==="cuisine"&&(
                              <>
                                <div style={{fontSize:11,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:10}}>Pick your cuisine</div>
                                <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:7}}>
                                  {CUISINES.map(c=>{
                                    const sel=customCatering.cuisine===c.id;
                                    return(
                                      <button key={c.id} onClick={()=>{setCustomCatering(prev=>({...prev,cuisine:c.id,dishes:{}}));setCateringBuilderStep("dishes");}}
                                        style={{display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:10,border:`1.5px solid ${sel?gold:"rgba(196,122,46,0.15)"}`,background:sel?`rgba(${goldRgb},0.07)`:"#fff",cursor:"pointer",fontFamily:font,transition:"all 0.15s",minHeight:44}}>
                                        <span style={{fontSize:18}}>{c.icon}</span>
                                        <span style={{fontSize:12.5,fontWeight:sel?700:500,color:sel?gold:ink,textAlign:"left",lineHeight:1.3}}>{c.label}</span>
                                        {sel&&<svg style={{marginLeft:"auto",flexShrink:0}} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                                      </button>
                                    );
                                  })}
                                </div>
                              </>
                            )}
                            {cateringBuilderStep==="dishes"&&customCatering.cuisine&&(()=>{
                              const menuData=MENU_ITEMS[customCatering.cuisine]||{};
                              const totalPicked=Object.values(customCatering.dishes).flat().length;
                              return(
                                <>
                                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                                    <div style={{fontSize:11,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>
                                      {CUISINES.find(c=>c.id===customCatering.cuisine)?.label} menu
                                    </div>
                                    <div style={{display:"flex",gap:10,alignItems:"center"}}>
                                      {totalPicked>0&&<button onClick={()=>setCustomCatering(prev=>({...prev,dishes:{}}))} style={{fontSize:11,fontWeight:600,color:"rgba(196,122,46,0.6)",background:"none",border:"none",cursor:"pointer",fontFamily:font,padding:0,textDecoration:"underline"}}>Clear all</button>}
                                      <button onClick={()=>setCateringBuilderStep("cuisine")} style={{fontSize:11,fontWeight:600,color:muted,background:"transparent",border:"none",cursor:"pointer",fontFamily:font,padding:0,textDecoration:"underline"}}>Change cuisine</button>
                                    </div>
                                  </div>
                                  {MENU_CATEGORIES.filter(cat=>(menuData[cat]||[]).length>0).map(cat=>{
                                    const items=menuData[cat]||[];
                                    const picked=customCatering.dishes[cat]||[];
                                    const otherVal=cateringOtherInputs[cat]||"";
                                    return(
                                      <div key={cat} style={{marginBottom:12}}>
                                        <div style={{fontSize:11,fontWeight:700,color:ink,marginBottom:7,display:"flex",alignItems:"center",gap:6}}>
                                          {cat}
                                          {picked.length>0&&<span style={{fontSize:9,fontWeight:800,color:"#16a34a",background:"rgba(34,197,94,0.1)",borderRadius:100,padding:"1px 6px"}}>{picked.length} picked</span>}
                                          {picked.length>0&&<button onClick={()=>setCustomCatering(prev=>({...prev,dishes:{...prev.dishes,[cat]:[]}}))} style={{fontSize:9,fontWeight:600,color:muted,background:"none",border:"none",cursor:"pointer",fontFamily:font,padding:"0 4px",marginLeft:"auto",textDecoration:"underline"}}>Clear</button>}
                                        </div>
                                        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                                          {items.map(item=>{
                                            const isSel=picked.includes(item);
                                            return(
                                              <button key={item}
                                                onClick={()=>setCustomCatering(prev=>({...prev,dishes:{...prev.dishes,[cat]:isSel?picked.filter(x=>x!==item):[...picked,item]}}))}
                                                style={{padding:"6px 12px",borderRadius:100,border:`1.5px solid ${isSel?gold:"rgba(196,122,46,0.18)"}`,background:isSel?"rgba(196,122,46,0.1)":"#fff",color:isSel?gold:ink,fontSize:12,fontWeight:isSel?700:400,cursor:"pointer",fontFamily:font,transition:"all 0.15s",minHeight:32}}>
                                                {item}
                                              </button>
                                            );
                                          })}
                                          {/* Other input */}
                                          <div style={{display:"flex",gap:4,alignItems:"center"}}>
                                            <input type="text" value={otherVal}
                                              onChange={e=>setCateringOtherInputs(prev=>({...prev,[cat]:e.target.value}))}
                                              onKeyDown={e=>{if(e.key==="Enter"&&otherVal.trim()){setCustomCatering(prev=>({...prev,dishes:{...prev.dishes,[cat]:[...(prev.dishes[cat]||[]),otherVal.trim()]}}));setCateringOtherInputs(prev=>({...prev,[cat]:""}));}}}
                                              placeholder="Other…"
                                              style={{padding:"5px 10px",borderRadius:100,border:"1.5px dashed rgba(196,122,46,0.28)",background:"transparent",fontSize:12,fontFamily:font,outline:"none",color:ink,width:90,minHeight:32}}/>
                                            {otherVal.trim()&&<button onClick={()=>{setCustomCatering(prev=>({...prev,dishes:{...prev.dishes,[cat]:[...(prev.dishes[cat]||[]),otherVal.trim()]}}));setCateringOtherInputs(prev=>({...prev,[cat]:""}));}}
                                              style={{padding:"5px 10px",borderRadius:100,background:gold,color:"#fff",fontFamily:font,fontWeight:700,fontSize:12,border:"none",cursor:"pointer"}}>+</button>}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                  {totalPicked>0&&<div style={{marginTop:8,fontSize:11.5,fontWeight:600,color:"#16a34a"}}>{totalPicked} dish{totalPicked!==1?"es":""} selected — looks great!</div>}
                                </>
                              );
                            })()}
                          </div>
                        )}
                        </>)}
                      </div>
                    );
                  }

                  /* ── Decorator card with 3 style options + decor builder ── */
                  if(v==="Decorator"){
                    const dOpts=getDecorOptions(occasion,{guests,venueType,theme,ageGroups});
                    const isCustom=chosen==="custom";
                    const totalDecorItems=Object.values(customDecor).flat().length;
                    const isOpen=expandedVendor==="Decorator";
                    const dPkgs=dOpts;
                    const chosenLabel=chosen==="custom"?(totalDecorItems?`Custom · ${totalDecorItems} items`:"Custom"):typeof chosen==="number"?dOpts[chosen]?.style:null;
                    return(
                      <div key={v} style={{marginBottom:10,borderRadius:14,border:`1.5px solid ${chosen!==undefined?gold:isOpen?"rgba(196,122,46,0.4)":border}`,background:"#fff",overflow:"hidden",transition:"border-color 0.2s"}}>
                        {/* header — clickable */}
                        <div onClick={()=>setExpandedVendor(ev=>ev==="Decorator"?null:"Decorator")}
                          style={{padding:"12px 14px",background:chosen!==undefined?`rgba(${goldRgb},0.04)`:"#fff",display:"flex",alignItems:"center",cursor:"pointer",gap:10}}>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{display:"flex",alignItems:"center",gap:7}}>
                              <span style={{fontSize:13,fontWeight:700,color:chosen!==undefined?gold:ink}}>Decorator</span>
                              {chosenLabel&&<span style={{fontSize:9,fontWeight:700,color:gold,background:"rgba(196,122,46,0.1)",borderRadius:6,padding:"1px 7px"}}>{chosenLabel}</span>}
                              {!chosenLabel&&<span style={{fontSize:9,color:muted}}>Tap to choose style</span>}
                            </div>
                          </div>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={muted} strokeWidth="2.5" strokeLinecap="round" style={{transform:isOpen?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
                          <button onClick={e=>{e.stopPropagation();toggleVendor("Decorator");setVendorPackages(vp=>{const n={...vp};delete n["Decorator"];return n;});setShowDecorBuilder(false);setExpandedVendor(null);}}
                            className="tap-target"
                            style={{width:26,height:26,borderRadius:"50%",background:"rgba(28,9,0,0.05)",border:"none",cursor:"pointer",fontSize:14,color:"rgba(30,15,0,0.35)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>×</button>
                        </div>

                        {/* Options panel — only when expanded */}
                        {isOpen&&(<>
                        <div style={{borderTop:`1px solid rgba(196,122,46,0.07)`,padding:"10px 14px 0"}}>

                          {/* Ask venue type inline — only if it hasn't been set yet, since the
                              paragraph below reads better once we know where this is happening */}
                          {!venueType&&(
                            <div style={{marginBottom:10,padding:"9px 11px",borderRadius:10,background:"rgba(196,122,46,0.05)",border:"1px dashed rgba(196,122,46,0.25)"}}>
                              <div style={{fontSize:10.5,fontWeight:700,color:ink,marginBottom:6,lineHeight:1.4}}>
                                Quick question — where's this happening? <span style={{fontWeight:500,color:muted}}>(so we can describe the setup accurately)</span>
                              </div>
                              <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                                {VENUE_TYPES.map(v=>(
                                  <button key={v.id} onClick={()=>setVenueType(v.id)}
                                    style={{fontSize:11,fontWeight:600,padding:"5px 10px",borderRadius:100,border:"1.5px solid rgba(196,122,46,0.25)",background:"#fff",color:ink,cursor:"pointer",fontFamily:font,display:"flex",alignItems:"center",gap:4}}>
                                    {v.icon} {v.id}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Decor Analyser CTA — moved above the focus-area picker so an
                              analysed photo can influence which areas get suggested below. */}
                          <div style={{marginBottom:16}}>
                            <button onClick={()=>setDecorAnalyserOpen(true)}
                              style={{display:"flex",alignItems:"center",gap:9,padding:"11px 13px",borderRadius:11,border:`1.5px solid ${venueAnalysis?"rgba(34,197,94,0.35)":"rgba(196,122,46,0.25)"}`,background:venueAnalysis?"rgba(34,197,94,0.05)":"rgba(196,122,46,0.04)",cursor:"pointer",width:"100%",fontFamily:font,textAlign:"left"}}>
                              <span style={{fontSize:19,flexShrink:0}}>{venueAnalysis?"✅":"📷"}</span>
                              <div style={{flex:1,minWidth:0}}>
                                <div style={{fontSize:13,fontWeight:700,color:ink}}>{venueAnalysis?"Venue analysed — tap to re-analyse":"Analyse your venue with AI"}</div>
                                <div style={{fontSize:11.5,color:muted,marginTop:1}}>{venueAnalysis?`${venueAnalysis.spaceType} · ${venueAnalysis.style}`:"Upload a photo — get decor zones, colours & package recs"}</div>
                              </div>
                              <span style={{color:venueAnalysis?"#16a34a":gold,fontSize:13,flexShrink:0,fontWeight:700}}>{venueAnalysis?"✓":"→"}</span>
                            </button>
                          </div>

                          {/* Which places need decor? — 8 focus areas, suggested ones shown first */}
                          {(()=>{
                            const suggested=getSuggestedDecorFocusAreas(occasion,{venueType,guests,matchedAreas:venueAnalysis?Object.keys(matchDecorFromAnalysis(venueAnalysis)):[]});
                            // Base tier (suggested vs not) always wins the ordering, same as before —
                            // real pick/keep history (applyPlanInsightsBoost) only nudges within that,
                            // same ±30%-of-baseline cap used everywhere else this signal is read.
                            const orderedAreaIds=[...DECOR_FOCUS_AREA_IDS]
                              .map(id=>({id,score:applyPlanInsightsBoost('decorFocusArea',id,suggested.includes(id)?2:1)}))
                              .sort((a,b)=>b.score-a.score)
                              .map(o=>o.id);
                            const toggleArea=id=>setDecorFocusAreas(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
                            return(
                              <div style={{marginBottom:16}}>
                                <div style={{fontSize:10.5,fontWeight:800,color:"rgba(196,122,46,0.5)",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:3}}>Which places need decor?</div>
                                <div style={{fontSize:12.5,color:muted,marginBottom:10,lineHeight:1.5}}>Pick the areas you want styled — we'll shape your packages around them.</div>

                                {suggested.length>0&&(
                                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10,fontSize:11.5,fontWeight:700,color:gold}}>
                                    <span>✨</span>
                                    <span>{suggested.length} picks suggested for your {occasion.name} — marked ✦ below</span>
                                  </div>
                                )}

                                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:7}}>
                                  {orderedAreaIds.map(id=>{
                                    const area=DECOR_FOCUS_AREAS[id];
                                    const sel=decorFocusAreas.includes(id);
                                    const isSuggested=suggested.includes(id);
                                    return(
                                      <button key={id} onClick={()=>toggleArea(id)} title={area.tagline}
                                        style={{textAlign:"center",padding:"9px 5px",borderRadius:11,border:`1.5px solid ${sel?gold:"rgba(196,122,46,0.18)"}`,background:sel?`rgba(${goldRgb},0.08)`:"#FAFAF8",cursor:"pointer",fontFamily:font,transition:"all 0.18s",display:"flex",flexDirection:"column",alignItems:"center",gap:3,position:"relative"}}>
                                        <span style={{fontSize:18,lineHeight:1}}>{area.emoji}</span>
                                        <span style={{fontSize:10.5,fontWeight:700,color:sel?gold:ink,lineHeight:1.2}}>{area.name}</span>
                                        {sel&&<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                                        {isSuggested&&!sel&&<span style={{position:"absolute",top:4,right:4,fontSize:7,fontWeight:800,color:"#fff",background:gold,borderRadius:100,padding:"1px 4px"}}>✦</span>}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {decorFocusAreas.length>0&&(
                            <div style={{marginBottom:16,padding:"12px 13px",borderRadius:11,background:"rgba(196,122,46,0.05)",border:"1px solid rgba(196,122,46,0.15)"}}>
                              <div style={{fontSize:13,color:ink,lineHeight:1.6}}>{buildDecorParagraph(occasion,{decorFocusAreas,customDecor,theme,celebrantName})}</div>
                            </div>
                          )}

                          <div style={{fontSize:9,fontWeight:800,color:"rgba(196,122,46,0.45)",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:8}}>Choose your decor style</div>
                          <div style={{display:"flex",flexDirection:"column",gap:8}}>
                            {dOpts.map((opt,oi)=>{
                              const sel=chosen===oi;
                              const displayItems=buildDecorDisplayItems(opt,decorFocusAreas,occasion?.id,(areaId,item)=>applyPlanInsightsBoost('decorItem',`${areaId}::${item}`,1));
                              const itemsToShow=(sel&&editedPackageItems!==null)?editedPackageItems:displayItems;
                              const isExpanded=expandedStyleIdx===oi||(sel&&editedPackageItems!==null);
                              const visibleItems=isExpanded?itemsToShow:[];
                              return(
                                <button key={oi} onClick={()=>{setVendorPackages(vp=>({...vp,Decorator:oi}));setShowDecorBuilder(false);}}
                                  style={{textAlign:"left",padding:"13px 14px",borderRadius:12,border:`1.5px solid ${sel?gold:opt.popular?"rgba(34,197,94,0.3)":"rgba(196,122,46,0.14)"}`,background:sel?`rgba(${goldRgb},0.07)`:"#FAFAF8",cursor:"pointer",fontFamily:font,transition:"all 0.18s",display:"flex",flexDirection:"column",gap:7}}>
                                  <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                                    <span style={{fontSize:19,flexShrink:0}}>{opt.icon}</span>
                                    <span style={{fontSize:14.5,fontWeight:700,color:sel?gold:ink,flex:1,minWidth:80}}>{opt.style}</span>
                                    {opt.tier&&<span style={{fontSize:10,fontWeight:700,color:opt.tier==="Premium"?"#7C3AED":opt.tier==="Mid-range"?gold:"#16a34a",background:opt.tier==="Premium"?"rgba(124,58,237,0.08)":opt.tier==="Mid-range"?"rgba(196,122,46,0.08)":"rgba(22,163,74,0.08)",borderRadius:100,padding:"2px 8px",flexShrink:0}}>{opt.tier}</span>}
                                    {opt.popular&&!sel&&<span style={{fontSize:9,fontWeight:800,color:gold,background:"rgba(196,122,46,0.12)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>Recommended</span>}
                                    {sel&&<span style={{fontSize:9,fontWeight:800,color:gold,background:"rgba(196,122,46,0.12)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>✓ Selected</span>}
                                  </div>

                                  <div style={{display:"flex",flexDirection:"column",gap:5}}>
                                    {visibleItems.map((it,ii)=>(
                                      <div key={ii} style={{fontSize:13,color:sel?"#4A2810":muted,lineHeight:1.5,display:"flex",alignItems:"flex-start",gap:6}}>
                                        <span style={{flexShrink:0,color:sel?gold:"rgba(196,122,46,0.5)"}}>·</span><span>{it}</span>
                                      </div>
                                    ))}
                                  </div>
                                  {itemsToShow.length>0&&!(sel&&editedPackageItems!==null)&&(
                                    <button onClick={e=>{e.stopPropagation();setExpandedStyleIdx(isExpanded?null:oi);}}
                                      style={{alignSelf:"flex-start",fontSize:11.5,fontWeight:700,color:sel?gold:"rgba(107, 58, 31, 0.7)",background:"none",border:"none",padding:0,cursor:"pointer",fontFamily:font,textDecoration:"underline",textUnderlineOffset:2}}>
                                      {isExpanded?"Hide items":"See items"}
                                    </button>
                                  )}

                                  {sel&&(
                                    <div style={{marginTop:2,paddingTop:10,borderTop:"1px solid rgba(196,122,46,0.14)"}}>
                                      <button onClick={e=>{e.stopPropagation();if(showDecorBuilder&&editedPackageItems!==null){setShowDecorBuilder(false);setEditedPackageItems(null);}else{setEditedPackageItems([...displayItems]);setShowDecorBuilder(true);}}}
                                        style={{alignSelf:"flex-start",fontSize:11,fontWeight:700,color:gold,background:"rgba(196,122,46,0.08)",border:`1px solid rgba(196,122,46,0.2)`,borderRadius:8,padding:"5px 11px",cursor:"pointer",fontFamily:font,textAlign:"center"}}>
                                        {showDecorBuilder&&editedPackageItems!==null?"✓ Done":"✏️ Edit items"}
                                      </button>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {typeof chosen==="number"&&renderCrossSell("Decorator")}
                        </div>

                        {/* Fix the things required option — browses items within the focus areas just picked above */}
                        <div style={{padding:"10px 14px 12px"}}>
                          <button onClick={()=>{setVendorPackages(vp=>({...vp,Decorator:"custom"}));setShowDecorBuilder(true);}}
                            disabled={decorFocusAreas.length===0}
                            style={{width:"100%",padding:"10px 14px",borderRadius:11,border:`1.5px dashed ${isCustom?gold:"rgba(196,122,46,0.3)"}`,background:isCustom?"rgba(196,122,46,0.05)":"transparent",color:decorFocusAreas.length===0?"rgba(28,9,0,0.25)":isCustom?gold:muted,fontSize:12.5,fontWeight:700,cursor:decorFocusAreas.length===0?"default":"pointer",fontFamily:font,display:"flex",alignItems:"center",gap:8,transition:"all 0.18s"}}>
                            <span style={{fontSize:16}}>🎨</span>
                            <span style={{flex:1,textAlign:"left"}}>{decorFocusAreas.length===0?"Pick a place above to fix items":"Fix the items yourself"}</span>
                            {isCustom&&totalDecorItems>0&&<span style={{fontSize:10,fontWeight:600,color:"#16a34a",background:"rgba(34,197,94,0.1)",borderRadius:100,padding:"2px 8px"}}>{totalDecorItems} items picked</span>}
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                          </button>
                        </div>

                        {/* Decor Builder panel */}
                        {showDecorBuilder&&(chosen==="custom"||typeof chosen==="number")&&(
                          <div style={{borderTop:`1px solid rgba(196,122,46,0.1)`,background:"#FFFDF8",padding:"14px 14px 16px"}}>

                            {/* AI venue suggestions strip */}
                            {venueAnalysis&&Object.keys(matchDecorFromAnalysis(venueAnalysis)).length>0&&(
                              <div style={{marginBottom:16,padding:"12px 12px 10px",borderRadius:12,background:"rgba(196,122,46,0.06)",border:"1.5px solid rgba(196,122,46,0.2)"}}>
                                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                                  <div style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>📷 From your venue analysis</div>
                                  <span style={{fontSize:10.5,fontWeight:600,color:muted}}>{venueAnalysis.spaceType}</span>
                                </div>
                                <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                                  {Object.entries(matchDecorFromAnalysis(venueAnalysis)).flatMap(([cat,items])=>
                                    items.map(item=>{
                                      const already=(customDecor[cat]||[]).includes(item);
                                      return(
                                        <button key={`${cat}:${item}`}
                                          onClick={()=>!already&&setCustomDecor(prev=>({...prev,[cat]:[...(prev[cat]||[]),item]}))}
                                          style={{fontSize:11.5,fontWeight:600,padding:"5px 11px",borderRadius:100,border:`1.5px solid ${already?gold:"rgba(196,122,46,0.3)"}`,background:already?"rgba(196,122,46,0.12)":"#fff",color:already?gold:ink,cursor:already?"default":"pointer",fontFamily:font,display:"flex",alignItems:"center",gap:4}}>
                                          {already&&<span style={{fontSize:9}}>✓</span>}
                                          {item}
                                        </button>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Package edit mode — remove existing + add from categories */}
                            {editedPackageItems!==null&&typeof chosen==="number"&&(
                              <div style={{marginBottom:16}}>
                                <div style={{fontSize:11,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:8}}>Current items</div>
                                <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:4}}>
                                  {editedPackageItems.map((item,idx)=>(
                                    <div key={idx} style={{display:"flex",alignItems:"center",gap:4,padding:"5px 10px",borderRadius:100,background:"rgba(196,122,46,0.1)",border:`1.5px solid ${gold}`,fontSize:12,fontWeight:600,color:gold,fontFamily:font}}>
                                      <span>{item}</span>
                                      <button onClick={()=>setEditedPackageItems(prev=>prev.filter((_,i)=>i!==idx))}
                                        style={{display:"flex",alignItems:"center",justifyContent:"center",width:14,height:14,borderRadius:"50%",background:"rgba(196,122,46,0.2)",border:"none",color:gold,fontSize:9,fontWeight:900,cursor:"pointer",padding:0,lineHeight:1}}>✕</button>
                                    </div>
                                  ))}
                                  {editedPackageItems.length===0&&<div style={{fontSize:12,color:muted,padding:"4px 0"}}>No items — add from below</div>}
                                </div>
                                <div style={{borderTop:`1px solid rgba(196,122,46,0.1)`,marginTop:10,paddingTop:10,fontSize:11,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:8}}>Add items</div>
                              </div>
                            )}

                            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                              {editedPackageItems===null&&<div style={{fontSize:11,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>Pick what you need</div>}
                              {editedPackageItems===null&&totalDecorItems>0&&<button onClick={()=>setCustomDecor({})} style={{fontSize:11,fontWeight:600,color:"rgba(196,122,46,0.6)",background:"none",border:"none",cursor:"pointer",fontFamily:font,padding:0,textDecoration:"underline"}}>Clear all</button>}
                            </div>
                            {decorFocusAreas.map(cat=>{
                              const items=DECOR_FOCUS_AREAS[cat]?.items||[];
                              const picked=editedPackageItems!==null
                                ? editedPackageItems.filter(i=>items.includes(i))
                                : (customDecor[cat]||[]);
                              const otherVal=decorOtherInputs[cat]||"";
                              return(
                                <div key={cat} style={{marginBottom:14}}>
                                  <div style={{fontSize:11,fontWeight:700,color:ink,marginBottom:7,display:"flex",alignItems:"center",gap:6}}>
                                    {DECOR_FOCUS_AREAS[cat]?.emoji} {DECOR_FOCUS_AREAS[cat]?.name}
                                    {picked.length>0&&<span style={{fontSize:9,fontWeight:800,color:"#16a34a",background:"rgba(34,197,94,0.1)",borderRadius:100,padding:"1px 6px"}}>{picked.length} picked</span>}
                                    {picked.length>0&&editedPackageItems===null&&<button onClick={()=>setCustomDecor(prev=>({...prev,[cat]:[]}))} style={{fontSize:9,fontWeight:600,color:muted,background:"none",border:"none",cursor:"pointer",fontFamily:font,padding:"0 4px",marginLeft:"auto",textDecoration:"underline"}}>Clear</button>}
                                  </div>
                                  <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                                    {items.map(item=>{
                                      const isSel=picked.includes(item);
                                      return(
                                        <button key={item}
                                          onClick={()=>{
                                            if(editedPackageItems!==null){
                                              setEditedPackageItems(prev=>isSel?prev.filter(x=>x!==item):[...prev,item]);
                                            } else {
                                              setCustomDecor(prev=>({...prev,[cat]:isSel?picked.filter(x=>x!==item):[...picked,item]}));
                                            }
                                          }}
                                          style={{padding:"6px 12px",borderRadius:100,border:`1.5px solid ${isSel?gold:"rgba(196,122,46,0.18)"}`,background:isSel?"rgba(196,122,46,0.1)":"#fff",color:isSel?gold:ink,fontSize:12,fontWeight:isSel?700:500,cursor:"pointer",fontFamily:font,transition:"all 0.15s",minHeight:32}}>
                                          {item}
                                        </button>
                                      );
                                    })}
                                    {/* Other input */}
                                    <div style={{display:"flex",gap:4,alignItems:"center"}}>
                                      <input type="text" value={otherVal}
                                        onChange={e=>setDecorOtherInputs(prev=>({...prev,[cat]:e.target.value}))}
                                        onKeyDown={e=>{if(e.key==="Enter"&&otherVal.trim()){
                                          if(editedPackageItems!==null){setEditedPackageItems(prev=>[...prev,otherVal.trim()]);}
                                          else{setCustomDecor(prev=>({...prev,[cat]:[...(prev[cat]||[]),otherVal.trim()]}));}
                                          setDecorOtherInputs(prev=>({...prev,[cat]:""}));
                                        }}}
                                        placeholder="Other…"
                                        style={{padding:"5px 10px",borderRadius:100,border:"1.5px dashed rgba(196,122,46,0.28)",background:"transparent",fontSize:12,fontFamily:font,outline:"none",color:ink,width:90,minHeight:32}}/>
                                      {otherVal.trim()&&<button onClick={()=>{
                                          if(editedPackageItems!==null){setEditedPackageItems(prev=>[...prev,otherVal.trim()]);}
                                          else{setCustomDecor(prev=>({...prev,[cat]:[...(prev[cat]||[]),otherVal.trim()]}));}
                                          setDecorOtherInputs(prev=>({...prev,[cat]:""}));
                                        }}
                                        style={{padding:"5px 10px",borderRadius:100,background:gold,color:"#fff",fontFamily:font,fontWeight:700,fontSize:12,border:"none",cursor:"pointer"}}>+</button>}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                            {editedPackageItems!==null&&<div style={{marginTop:8,fontSize:12,fontWeight:700,color:gold}}>{editedPackageItems.length} item{editedPackageItems.length!==1?"s":""} in your package</div>}
                            {editedPackageItems===null&&totalDecorItems>0&&<div style={{marginTop:4,fontSize:11.5,fontWeight:600,color:"#16a34a"}}>{totalDecorItems} item{totalDecorItems!==1?"s":""} selected</div>}
                          </div>
                        )}
                        </>)}
                      </div>
                    );
                  }

                  /* ── all other vendors — click-to-expand ── */
                  const isOpen=expandedVendor===v;
                  const chosenPkgLabel=typeof chosen==="number"&&pkgs?pkgs[chosen]?.label:null;
                  return(
                    <div key={v} id={`vendor-card-${v}`} style={{marginBottom:10,borderRadius:14,border:`1.5px solid ${chosen!==undefined?gold:isOpen?"rgba(196,122,46,0.4)":border}`,background:"#fff",overflow:"hidden",transition:"border-color 0.2s"}}>
                      {/* header row — clickable */}
                      <div onClick={()=>{
                        const opening=expandedVendor!==v;
                        setExpandedVendor(ev=>ev===v?null:v);
                        // When another category's panel is open above this one, collapsing it
                        // shifts the whole list up the instant this one opens — re-anchor on
                        // this card so it doesn't look like the new panel "jumped" upward.
                        if(opening) setTimeout(()=>document.getElementById(`vendor-card-${v}`)?.scrollIntoView({behavior:"smooth",block:"start"}),80);
                      }}
                        style={{padding:"12px 14px",background:chosen!==undefined?`rgba(${goldRgb},0.04)`:"#fff",display:"flex",alignItems:"center",cursor:"pointer",gap:10}}>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{display:"flex",alignItems:"center",gap:7}}>
                            <span style={{fontSize:13,fontWeight:700,color:chosen!==undefined?gold:ink}}>{v}</span>
                            {chosenPkgLabel&&<span style={{fontSize:9,fontWeight:700,color:gold,background:"rgba(196,122,46,0.1)",borderRadius:6,padding:"1px 7px"}}>{chosenPkgLabel}</span>}
                            {chosen===undefined&&<span style={{fontSize:9,color:muted}}>Tap to choose package</span>}
                          </div>
                        </div>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={muted} strokeWidth="2.5" strokeLinecap="round" style={{transform:isOpen?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
                        <button onClick={e=>{e.stopPropagation();toggleVendor(v);setVendorPackages(vp=>{const n={...vp};delete n[v];return n;});setExpandedVendor(null);}}
                          className="tap-target"
                          style={{width:26,height:26,borderRadius:"50%",background:"rgba(28,9,0,0.05)",border:"none",cursor:"pointer",fontSize:14,color:"rgba(30,15,0,0.35)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>×</button>
                      </div>
                      {/* packages — only when expanded */}
                      {isOpen&&pkgs&&(
                        <div style={{borderTop:`1px solid rgba(196,122,46,0.07)`,padding:"10px 14px 12px"}}>
                          <div style={{display:"flex",flexDirection:"column",gap:8}}>
                            {pkgs.slice(0,3).map((pkg,pi)=>{
                              const sel=chosen===pi;
                              // No price is shown while building the plan — only a quiet fit
                              // signal against the budget the customer already set in step 1,
                              // so a recommended tier never surprises them with a number that
                              // might later read differently once real pricing/benchmark data
                              // blends in at the final reveal. Full real prices are shown there.
                              const cost=approxCost(pkg.price,guests);
                              const budgetFit=perVendorBudget&&cost?(cost<=perVendorBudget*1.25?"fits":cost<=perVendorBudget*2?"stretch":"over"):null;
                              const fitLabel={fits:"Fits your budget",stretch:"Might stretch it",over:"Over budget"}[budgetFit];
                              const fitStyle={fits:{color:"#16a34a",bg:"rgba(34,197,94,0.1)"},stretch:{color:"#B45309",bg:"rgba(180,83,9,0.1)"},over:{color:"#dc2626",bg:"rgba(220,38,38,0.1)"}}[budgetFit];
                              const paragraph=buildGenericPackageParagraph(v,pkg,{occasionName:occasion.name,guests,venueType});
                              // Presence of the key (even []), not its length, marks "customer edited this" —
                              // same convention as customDecor would need if it ever went fully empty.
                              const hasCustomItems=Object.prototype.hasOwnProperty.call(customPackageItems,v);
                              const defaultItems=[...pkg.items]
                                .map((item,origIdx)=>({item,origIdx,boost:applyPlanInsightsBoost('packageItem',`${v}::${item}`,1)}))
                                .sort((a,b)=>b.boost-a.boost||a.origIdx-b.origIdx)
                                .map(o=>o.item);
                              const itemsToShow=hasCustomItems?customPackageItems[v]:defaultItems;
                              const isEditingThis=editingPkgItemsFor===v;
                              return(
                                <button key={pkg.label} onClick={()=>setVendorPackages(vp=>({...vp,[v]:pi}))}
                                  style={{textAlign:"left",padding:"13px 14px",borderRadius:12,border:`1.5px solid ${sel?gold:budgetFit==="fits"?"rgba(34,197,94,0.35)":"rgba(196,122,46,0.14)"}`,background:sel?`rgba(${goldRgb},0.07)`:"#FAFAF8",cursor:"pointer",fontFamily:font,transition:"all 0.18s",display:"flex",flexDirection:"column",gap:7}}>
                                  <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                                    <span style={{fontSize:14.5,fontWeight:700,color:sel?gold:ink,flex:1,minWidth:80}}>{pkg.label}</span>
                                    {fitLabel&&<span style={{fontSize:9,fontWeight:800,color:fitStyle.color,background:fitStyle.bg,borderRadius:100,padding:"2px 7px",flexShrink:0}}>{fitLabel}</span>}
                                    {pkg.popular&&!sel&&<span style={{fontSize:9,fontWeight:800,color:gold,background:"rgba(196,122,46,0.12)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>Recommended</span>}
                                    {sel&&<span style={{fontSize:9,fontWeight:800,color:gold,background:"rgba(196,122,46,0.12)",borderRadius:100,padding:"2px 7px",flexShrink:0}}>✓ Selected</span>}
                                  </div>
                                  <div style={{fontSize:13.5,color:sel?"#4A2810":muted,lineHeight:1.65}}>{paragraph}</div>
                                  {sel&&!isEditingThis&&(
                                    <div style={{marginTop:2,paddingTop:10,borderTop:"1px solid rgba(196,122,46,0.14)",display:"flex",flexDirection:"column",gap:5}}>
                                      <div style={{fontSize:10.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:3}}>What's included</div>
                                      {itemsToShow.map((it,ii)=>(
                                        <div key={ii} style={{fontSize:13,color:ink,lineHeight:1.55,display:"flex",alignItems:"flex-start",gap:6}}>
                                          <span style={{flexShrink:0,color:gold}}>·</span><span>{it}</span>
                                        </div>
                                      ))}
                                      <button onClick={e=>{e.stopPropagation();setEditingPkgItemsFor(v);setPkgItemsDraft([...itemsToShow]);setPkgItemOtherInput("");}}
                                        style={{marginTop:4,alignSelf:"flex-start",fontSize:11,fontWeight:700,color:gold,background:"rgba(196,122,46,0.08)",border:`1px solid rgba(196,122,46,0.2)`,borderRadius:8,padding:"5px 11px",cursor:"pointer",fontFamily:font,textAlign:"center"}}>
                                        ✏️ Edit items
                                      </button>
                                    </div>
                                  )}
                                  {sel&&isEditingThis&&(
                                    <div style={{marginTop:2,paddingTop:10,borderTop:"1px solid rgba(196,122,46,0.14)"}}>
                                      <div style={{fontSize:10.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>Editing items below ↓</div>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {/* Package item editing — remove existing, add your own, commit with Done.
                              Lives outside the tier-selection buttons above (same reason Decorator's
                              own builder panel does) so clicks here never also re-select the tier. */}
                          {editingPkgItemsFor===v&&pkgItemsDraft!==null&&(
                            <div style={{marginTop:10,padding:"12px 13px",borderRadius:12,border:`1.5px solid ${gold}`,background:"rgba(196,122,46,0.04)",display:"flex",flexDirection:"column",gap:8}}>
                              <div style={{fontSize:11,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>What's included</div>
                              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                                {pkgItemsDraft.map((item,idx)=>(
                                  <div key={idx} style={{display:"flex",alignItems:"center",gap:4,padding:"5px 10px",borderRadius:100,background:"rgba(196,122,46,0.1)",border:`1.5px solid ${gold}`,fontSize:12,fontWeight:600,color:gold,fontFamily:font}}>
                                    <span>{item}</span>
                                    <button onClick={()=>setPkgItemsDraft(prev=>prev.filter((_,i)=>i!==idx))}
                                      style={{display:"flex",alignItems:"center",justifyContent:"center",width:14,height:14,borderRadius:"50%",background:"rgba(196,122,46,0.2)",border:"none",color:gold,fontSize:9,fontWeight:900,cursor:"pointer",padding:0,lineHeight:1}}>✕</button>
                                  </div>
                                ))}
                                {pkgItemsDraft.length===0&&<div style={{fontSize:12,color:muted,padding:"4px 0"}}>No items — add one below</div>}
                              </div>
                              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                                <input type="text" value={pkgItemOtherInput}
                                  onChange={e=>setPkgItemOtherInput(e.target.value)}
                                  onKeyDown={e=>{if(e.key==="Enter"&&pkgItemOtherInput.trim()){setPkgItemsDraft(prev=>[...prev,pkgItemOtherInput.trim()]);setPkgItemOtherInput("");}}}
                                  placeholder="Add an item…"
                                  style={{flex:1,padding:"7px 11px",borderRadius:100,border:"1.5px dashed rgba(196,122,46,0.3)",background:"#fff",fontSize:12,fontFamily:font,outline:"none",color:ink,minHeight:32}}/>
                                {pkgItemOtherInput.trim()&&<button onClick={()=>{setPkgItemsDraft(prev=>[...prev,pkgItemOtherInput.trim()]);setPkgItemOtherInput("");}}
                                  style={{padding:"7px 14px",borderRadius:100,background:gold,color:"#fff",fontFamily:font,fontWeight:700,fontSize:12,border:"none",cursor:"pointer"}}>+</button>}
                              </div>
                              <button onClick={()=>{setCustomPackageItems(prev=>({...prev,[v]:pkgItemsDraft}));setEditingPkgItemsFor(null);setPkgItemsDraft(null);}}
                                style={{alignSelf:"flex-start",fontSize:11,fontWeight:700,color:"#16a34a",background:"rgba(34,197,94,0.1)",border:"1px solid rgba(34,197,94,0.3)",borderRadius:8,padding:"5px 13px",cursor:"pointer",fontFamily:font}}>
                                ✓ Done
                              </button>
                            </div>
                          )}
                          {typeof chosen==="number"&&renderCrossSell(v)}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* selection count pill */}
                {mainVendors.length>0&&(
                  <div style={{marginTop:8,padding:"10px 16px",borderRadius:12,background:"rgba(196,122,46,0.06)",border:`1px solid rgba(196,122,46,0.15)`,display:"flex",alignItems:"center",gap:8}}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                    <span style={{fontSize:12,fontWeight:700,color:gold}}>{mainVendors.length} service{mainVendors.length>1?"s":""} selected</span>
                    <span style={{fontSize:11,color:muted,marginLeft:"auto"}}>Tap next to continue →</span>
                  </div>
                )}
              </div>
            )}

            {/* theme hint when no vendors yet */}
            {theme&&vendors.length===0&&(
              <div style={{background:"rgba(196,122,46,0.05)",border:`1px solid ${border}`,borderRadius:14,padding:"14px 16px"}}>
                <div style={{...sLabel,marginBottom:6}}>About {theme.name}</div>
                <p style={{fontSize:12.5,color:muted,margin:0,lineHeight:1.6}}>{theme.desc}</p>
              </div>
            )}
          </div>
        )}

        {/* ══ STEP 4: entry experiences (optional) ══ */}
        {step===4&&(
          <div className="os">
            <EntryExperiences
              occasion={occasion}
              ageGroups={ageGroups}
              guests={guests}
              venueType={venueType}
              budget={budget}
              vendors={vendors}
              onToggleVendor={toggleVendor}
              selectedIds={selectedEntryExperiences}
              onToggleSelect={toggleEntryExperience}
              occAccent={occAccent}
              scoreBoost={(id,score)=>applyPlanInsightsBoost('entryExperience',id,score)}
            />
          </div>
        )}

        {/* ══ STEP 5: entertainment & activities ══ */}
        {step===5&&(
          <div className="os">
            <p style={{fontFamily:serif,fontSize:"clamp(1.3rem,3vw,1.7rem)",color:ink,lineHeight:1.3,marginBottom:6}}>Add entertainment</p>
            <p style={{fontSize:12.5,color:muted,marginBottom:16,lineHeight:1.55}}>All options below are bookable through Tendr — tap a category to browse.</p>

            {/* Smart entertainment tips */}
            {(()=>{
              const occ=occasion.id||"";
              const tips=occ==="baby-shower"||occ==="newborn-welcome"?[
                {icon:"🎵",text:"Gentle live music or a playlist curated for mom-to-be creates a warm atmosphere."},
                {icon:"🎮",text:"Baby-themed quiz or 'Guess the due date' games keep guests engaged."},
                {icon:"🎨",text:"Onesie painting or craft stall — guests take a personalised memento home."},
              ]:occ==="birthday-party"||occ==="first-birthday"?[
                {icon:"🎪",text:"A magician or balloon artist keeps younger guests entertained during setup."},
                {icon:"🎯",text:"Fun stalls (ring toss, carnival games) work for all ages — adults love them too."},
                {icon:"🎤",text:"An anchor / emcee to run games and cake-cutting keeps the energy high."},
              ]:occ==="anniversary"?[
                {icon:"🎸",text:"Live acoustic band or a singer — sets a romantic tone guests will remember."},
                {icon:"🎬",text:"Slideshow or video montage of couple's journey — guaranteed emotional highlight."},
                {icon:"🎲",text:"Couple trivia game hosted by an emcee — gets guests laughing and involved."},
              ]:occ==="office-party"?[
                {icon:"🎤",text:"Corporate emcee to run awards, games, and transitions — essential for 50+ people."},
                {icon:"🎯",text:"Team-building games or a treasure hunt — boosts bonding without being cringe."},
                {icon:"🎭",text:"A stand-up comedian or improv act — works great for year-end parties."},
              ]:[
                {icon:"🎮",text:"Fun stalls (games, food counters) are easy crowd-pleasers that work for all ages."},
                {icon:"🎵",text:"Live music or a DJ elevates the mood — even a 2-hour set makes a big difference."},
                {icon:"🎯",text:"An interactive game or quiz hosted by an anchor keeps guests engaged."},
              ];
              return(
                <div style={{marginBottom:18,borderRadius:12,background:"rgba(196,122,46,0.04)",border:"1px solid rgba(196,122,46,0.12)",padding:"12px 14px"}}>
                  <div style={{fontSize:9.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:10}}>Entertainment tips</div>
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {tips.map((t,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"flex-start",gap:10}}>
                        <span style={{fontSize:16,flexShrink:0,lineHeight:1.3}}>{t.icon}</span>
                        <span style={{fontSize:12,color:ink,lineHeight:1.5}}>{t.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            {(()=>{
              const actSuggestions=getActivitySuggestions(occasion,{ageGroups,theme});
              // Nudge the manual browse order with real pick/keep history too —
              // previously only "Get My Full Plan Ready"'s auto-pick saw this signal.
              Object.keys(actSuggestions).forEach(key=>{
                actSuggestions[key]=actSuggestions[key]
                  .map(a=>({...a,score:applyPlanInsightsBoost('activity',a.id,a.score)}))
                  .sort((a,b)=>b.score-a.score);
              });
              const totalSelected=selectedActivities.length+customActivities.length;
              return(
                <div>
                  {totalSelected>0&&(
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:16,padding:"10px 14px",borderRadius:10,background:"rgba(196,122,46,0.06)",border:`1px solid rgba(196,122,46,0.15)`}}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                      <span style={{fontSize:12,fontWeight:700,color:gold}}>{totalSelected} item{totalSelected!==1?"s":""} added</span>
                    </div>
                  )}

                  {/* Category cards — 2 per row */}
                  {(()=>{
                    const CAT_META={
                      games:{tagline:"Real, bookable entertainment add-ons",color:"#2E8B7A"},
                    };
                    const cards=ACTIVITY_TYPES.map(({key,label,icon:typeIcon})=>{
                      const items=actSuggestions[key]||[];
                      if(!items.length) return null;
                      return {key,label,typeIcon,items};
                    }).filter(Boolean);
                    return(
                      <div style={{display:"grid",gridTemplateColumns:"1fr",gap:10,marginBottom:16}}>
                        {cards.map(({key,label,typeIcon,items})=>{
                          const selCount=items.filter(a=>selectedActivities.includes(a.id)).length;
                          const isOpen=expandedActivityType===key;
                          const meta=CAT_META[key]||{tagline:"",color:gold};
                          const topItem=items[0];
                          return(
                            <button key={key} onClick={()=>setExpandedActivityType(isOpen?null:key)}
                              style={{
                                padding:0,borderRadius:14,textAlign:"left",cursor:"pointer",
                                border:`1.5px solid ${isOpen?meta.color:selCount>0?`${meta.color}60`:"rgba(28,9,0,0.08)"}`,
                                background:isOpen?`${meta.color}08`:selCount>0?`${meta.color}04`:"#fff",
                                fontFamily:font,transition:"all 0.18s",position:"relative",overflow:"hidden",
                              }}>
                              <div style={{padding:"3px 12px 3px",background:`${meta.color}12`,borderBottom:`1px solid ${meta.color}20`,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                                <span style={{fontSize:18,lineHeight:1.6}}>{typeIcon}</span>
                                {selCount>0&&<div style={{minWidth:18,height:18,borderRadius:9,background:meta.color,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 5px"}}>
                                  <span style={{fontSize:9.5,fontWeight:800,color:"#fff"}}>{selCount} added</span>
                                </div>}
                              </div>
                              <div style={{padding:"10px 12px 12px"}}>
                                <div style={{fontSize:12.5,fontWeight:800,color:isOpen?meta.color:ink,lineHeight:1.2,marginBottom:3}}>{label}</div>
                                <div style={{fontSize:10.5,color:muted,lineHeight:1.35,marginBottom:6}}>{CAT_META[key]?.tagline}</div>
                                {topItem&&<div style={{fontSize:10,color:meta.color,fontWeight:700,background:`${meta.color}10`,borderRadius:6,padding:"2px 7px",display:"inline-block"}}>{topItem.icon} {topItem.name}</div>}
                              </div>
                              <div style={{position:"absolute",bottom:10,right:10}}>
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={isOpen?meta.color:"rgba(28,9,0,0.3)"} strokeWidth="2.5" strokeLinecap="round">
                                  {isOpen?<polyline points="18 15 12 9 6 15"/>:<polyline points="6 9 12 15 18 9"/>}
                                </svg>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Expanded items for selected category */}
                  {expandedActivityType&&(()=>{
                    const {key,label,singular}=ACTIVITY_TYPES.find(t=>t.key===expandedActivityType)||{};
                    const items=actSuggestions[key]||[];
                    return(
                      <div style={{marginBottom:20,borderRadius:16,border:`1.5px solid ${gold}`,background:"#fff",overflow:"hidden"}}>
                        <div style={{padding:"12px 16px 10px",borderBottom:"1px solid rgba(196,122,46,0.1)",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                          <span style={{fontSize:13,fontWeight:800,color:gold}}>{label}</span>
                          <button onClick={()=>setExpandedActivityType(null)} style={{background:"none",border:"none",cursor:"pointer",color:muted,fontSize:18,lineHeight:1,padding:"0 0 0 8px"}}>×</button>
                        </div>
                        <div style={{padding:"12px 14px",display:"flex",flexDirection:"column",gap:8}}>
                          {items.map((a,ai)=>{
                            const sel=selectedActivities.includes(a.id);
                            const tierBreak=ai===0?<div style={{marginBottom:4}}><span style={{fontSize:10,fontWeight:800,color:"#92400E",textTransform:"uppercase",letterSpacing:"0.13em"}}>Top picks</span><span style={{fontSize:10,fontWeight:500,color:"rgba(28,9,0,0.35)",marginLeft:7}}>Crowd favourites for this event</span></div>:ai===2?<div style={{margin:"4px 0"}}><span style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.13em"}}>Also great</span><span style={{fontSize:10,fontWeight:500,color:"rgba(28,9,0,0.35)",marginLeft:7}}>Popular additions</span></div>:ai===4?<div style={{margin:"4px 0"}}><span style={{fontSize:10,fontWeight:800,color:"rgba(28,9,0,0.4)",textTransform:"uppercase",letterSpacing:"0.13em"}}>More options</span><span style={{fontSize:10,fontWeight:500,color:"rgba(28,9,0,0.35)",marginLeft:7}}>Browse everything available</span></div>:null;
                            return(
                              <React.Fragment key={a.id}>
                              {tierBreak}
                              <button onClick={()=>toggleActivity(a.id)}
                                style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",borderRadius:12,border:`1.5px solid ${sel?gold:"rgba(196,122,46,0.14)"}`,background:sel?`rgba(${goldRgb},0.06)`:"#FAFAF8",cursor:"pointer",fontFamily:font,transition:"all 0.16s",textAlign:"left"}}>
                                <div style={{width:38,height:38,borderRadius:10,background:sel?`rgba(${goldRgb},0.12)`:"rgba(196,122,46,0.06)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:19,flexShrink:0}}>
                                  {a.icon}
                                </div>
                                <div style={{flex:1,minWidth:0}}>
                                  <div style={{fontSize:13,fontWeight:700,color:sel?gold:ink,lineHeight:1.25,marginBottom:2}}>{a.name}</div>
                                  <div style={{fontSize:11,color:muted,lineHeight:1.4,marginBottom:2}}>{a.desc}</div>
                                </div>
                                <div style={{width:20,height:20,borderRadius:"50%",border:`2px solid ${sel?gold:"rgba(196,122,46,0.2)"}`,background:sel?gold:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.16s"}}>
                                  {sel&&<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                                </div>
                              </button>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Live artist marketplace — shown when vendor-side performers are available */}
                  <PerformerSuggestions
                    title="Also hire a live artist from Tendr"
                    wrapStyle={{ marginBottom: 16, padding: "14px", background: "rgba(196,122,46,0.03)", borderRadius: 14, border: "1px solid rgba(196,122,46,0.12)" }}
                  />

                  {/* Custom activity */}
                  <div style={{paddingTop:16,borderTop:"1px solid rgba(196,122,46,0.08)"}}>
                    <div style={{fontSize:11,fontWeight:700,color:muted,letterSpacing:"0.06em",marginBottom:10,textTransform:"uppercase"}}>Something else in mind?</div>

                    {customActivities.length>0&&(
                      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
                        {customActivities.map((act,i)=>(
                          <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",borderRadius:10,border:`1px solid ${gold}`,background:"rgba(196,122,46,0.05)"}}>
                            <span style={{flex:1,fontSize:13,fontWeight:600,color:ink}}>{act}</span>
                            <button onClick={()=>setCustomActivities(a=>a.filter((_,j)=>j!==i))} style={{background:"none",border:"none",cursor:"pointer",color:"rgba(196,122,46,0.5)",fontSize:15,padding:0,lineHeight:1}}>×</button>
                          </div>
                        ))}
                      </div>
                    )}

                    {showCustomActivityInput?(
                      <div style={{display:"flex",gap:8,alignItems:"center"}}>
                        <input type="text" value={customActivityInput} onChange={e=>setCustomActivityInput(e.target.value)}
                          onKeyDown={e=>{if(e.key==="Enter")addCustomActivity();if(e.key==="Escape")setShowCustomActivityInput(false);}}
                          placeholder="e.g. Live streaming, Air hockey, Magic show…"
                          autoFocus
                          style={{flex:1,padding:"10px 14px",borderRadius:10,border:"1.5px solid rgba(196,122,46,0.3)",background:"#fff",fontSize:13,fontFamily:font,outline:"none",color:ink}}/>
                        <button onClick={addCustomActivity} disabled={!customActivityInput.trim()}
                          style={{flexShrink:0,padding:"10px 18px",borderRadius:10,background:customActivityInput.trim()?gold:"rgba(196,122,46,0.2)",color:"#fff",fontFamily:font,fontWeight:700,fontSize:13,border:"none",cursor:customActivityInput.trim()?"pointer":"default",transition:"background 0.2s"}}>
                          Add
                        </button>
                      </div>
                    ):(
                      <button onClick={()=>setShowCustomActivityInput(true)}
                        style={{display:"inline-flex",alignItems:"center",gap:7,padding:"9px 16px",borderRadius:10,border:"1.5px dashed rgba(196,122,46,0.3)",background:"transparent",color:muted,fontFamily:font,fontWeight:600,fontSize:13,cursor:"pointer",transition:"all 0.18s"}}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Add custom entertainment
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Tools CTA — visible at bottom of FUN tab */}
            {hub&&(
              <div onClick={()=>navigate(hub)} style={{display:"flex",alignItems:"center",gap:14,padding:"14px 18px",borderRadius:14,background:"linear-gradient(135deg,rgba(26,10,46,0.96),rgba(45,16,96,0.92))",cursor:"pointer",marginTop:22,border:"1px solid rgba(124,58,237,0.25)"}}>
                <div style={{width:36,height:36,borderRadius:10,background:"rgba(124,58,237,0.25)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:18}}>🛠️</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:800,color:"#fff",lineHeight:1.2}}>Party-day tools</div>
                  <div style={{fontSize:11,color:"rgba(167,139,250,0.75)",marginTop:2}}>Games, playlists, bill split & more — all in one hub</div>
                </div>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(167,139,250,0.7)" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
              </div>
            )}
          </div>
        )}

        {/* ══ STEP 6: gifts ══ */}
        {step===6&&(
          <div className="os">
            <p style={{fontFamily:serif,fontSize:"clamp(1.4rem,3.5vw,1.9rem)",color:ink,lineHeight:1.3,marginBottom:6}}>Any gifts?</p>
            <p style={{fontSize:13,color:muted,marginBottom:16,lineHeight:1.6}}>
              {[theme&&`Curated for ${theme.name}`,ageGroups.length>0&&`tailored for ${ageGroups.join(" & ")}`].filter(Boolean).join(" · ")||"Pick gifts to add to your plan."}
              {(theme||ageGroups.length>0)&&" — ranked for your event."}
            </p>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}>
              {theme&&<span style={{display:"inline-flex",alignItems:"center",gap:5,fontSize:11,fontWeight:700,color:gold,background:"rgba(196,122,46,0.07)",border:`1px solid rgba(196,122,46,0.18)`,borderRadius:100,padding:"3px 10px"}}>
                <div style={{width:7,height:7,borderRadius:"50%",background:themeColor(theme.tags)}}/>{theme.name}
              </span>}
              {ageGroups.map(ag=><span key={ag} style={{fontSize:11,fontWeight:600,color:muted,background:"rgba(28,9,0,0.05)",borderRadius:100,padding:"3px 10px"}}>{ag}</span>)}
            </div>
            {/* Gift budget tracker — no ₹ figures shown while building the plan (see
                the step-3 package picker's budgetFit signal for why), just a quiet
                fits/over-budget signal against the 12% gift allocation of the budget
                set in step 1. Full real amounts are shown at the final reveal. */}
            {(()=>{
              const giftBudgetAlloc=budget&&Number(budget)>0?Number(budget)*0.12:null;
              const estimatedGiftSpend=computeGiftSpend(gifts,giftQuantities,sortedGifts,guests);
              if(!gifts.length||!giftBudgetAlloc) return null;
              const pct=Math.min(100,Math.round((estimatedGiftSpend/giftBudgetAlloc)*100));
              const over=estimatedGiftSpend>giftBudgetAlloc;
              return(
                <div style={{marginBottom:16,borderRadius:12,border:`1px solid ${over?"rgba(239,68,68,0.3)":border}`,background:over?"rgba(239,68,68,0.04)":"#fff",padding:"12px 14px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
                    <span style={{fontSize:11.5,fontWeight:700,color:over?"#dc2626":"#16a34a"}}>{over?"Over your gift budget":"Within your gift budget"}</span>
                  </div>
                  <div style={{height:6,borderRadius:100,background:"rgba(28,9,0,0.06)",overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${pct}%`,borderRadius:100,background:over?"#dc2626":gold,transition:"width 0.25s"}}/>
                  </div>
                  <div style={{fontSize:10,color:muted,marginTop:6}}>Full estimate shown at the end of your plan.</div>
                </div>
              );
            })()}
            {/* Gift tips */}
            {(()=>{
              const occ=occasion.id||"";
              const giftTips={
                "baby-shower":[{icon:"🧸",text:"Diaper Hamper — always the most appreciated practical gift."},{icon:"💆",text:"Mother Pampering Box — for the mom-to-be, not just the baby."},{icon:"📦",text:"Personalised Memory Box — something they'll cherish for years."}],
                "birthday-party":[{icon:"🎂",text:"Personalised gifts (name-engraved, photo-printed) always land well."},{icon:"💝",text:"Experience gifts (movie tickets, spa, trip) for adults over 30."},{icon:"🎁",text:"Hampers with their favourite snacks/drinks — easy and crowd-pleasing."}],
                "anniversary":[{icon:"💑",text:"Couple experiences (candlelight dinner, staycation) beat physical gifts."},{icon:"📸",text:"Photo book of the past years — deeply personal and always emotional."},{icon:"🍾",text:"Wine or champagne set with personalised label."}],
                "office-party":[{icon:"🏆",text:"Personalised awards or mementos for the occasion."},{icon:"🎁",text:"Branded gift hampers — safe, professional, appreciated by all."},{icon:"☕",text:"Desk essentials or premium stationery — practical and well-received."}],
              };
              const tips=giftTips[occ]||[{icon:"🎁",text:"Personalised gifts make a bigger impression than generic ones."},{icon:"📦",text:"Hampers and curated sets feel premium even at modest budgets."},{icon:"💝",text:"Consider experience gifts — they create memories, not clutter."}];
              return(
                <div style={{marginBottom:16,borderRadius:12,background:"rgba(196,122,46,0.04)",border:"1px solid rgba(196,122,46,0.12)",padding:"12px 14px"}}>
                  <div style={{fontSize:9.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:10}}>Gift tips</div>
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {tips.map((t,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"flex-start",gap:10}}>
                        <span style={{fontSize:16,flexShrink:0,lineHeight:1.3}}>{t.icon}</span>
                        <span style={{fontSize:12,color:ink,lineHeight:1.5}}>{t.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            {/* Gift tiers */}
            {ghProducts.length===0&&(
              <div style={{padding:"18px 14px",textAlign:"center",fontSize:12,color:muted}}>Loading gift hampers…</div>
            )}
            {(()=>{
              const curated=sortedGifts.filter(g=>g.score>=4);
              const good=sortedGifts.filter(g=>g.score>0&&g.score<4);
              const more=sortedGifts.filter(g=>g.score<=0);
              const tierLabel=(label,color,sub)=><div style={{marginBottom:8,marginTop:4}}><span style={{fontSize:10,fontWeight:800,color,textTransform:"uppercase",letterSpacing:"0.13em"}}>{label}</span>{sub&&<span style={{fontSize:10,fontWeight:500,color:"rgba(28,9,0,0.35)",marginLeft:7}}>{sub}</span>}</div>;
              // Image-led card — same visual pattern as renderThemeGallery()/EntryExperiences.jsx's
              // EntryCard: height:140 image block, gold selected border+checkmark, tag-style chips.
              const giftCard=(g,i)=>{
                const sel=gifts.includes(g.name);
                const qty=giftQuantities[g.name]||1;
                return(
                  <div key={i}
                    style={{padding:0,borderRadius:16,overflow:"hidden",border:`2px solid ${sel?gold:"rgba(196,122,46,0.13)"}`,background:"#fff",transition:"all 0.18s",boxShadow:sel?"0 4px 20px rgba(196,122,46,0.22)":"0 1px 5px rgba(0,0,0,0.06)"}}>
                    <button onClick={()=>toggleGift(g.name)} style={{display:"block",width:"100%",padding:0,border:"none",background:"none",cursor:"pointer",textAlign:"left",fontFamily:font}}>
                      <div style={{position:"relative",height:140,overflow:"hidden",background:g.image?"#f2ece0":"linear-gradient(160deg,rgba(196,122,46,0.4),rgba(196,122,46,0.15))"}}>
                        {g.image?(
                          <img src={g.image} alt={g.name} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
                        ):(
                          <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                            <span style={{fontSize:36}}>{giftEmoji(g.name,g.desc)}</span>
                          </div>
                        )}
                        <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.6) 0%,transparent 55%)"}}/>
                        <div style={{position:"absolute",bottom:9,left:10,right:32}}>
                          <span style={{fontSize:12,fontWeight:800,color:"#fff",lineHeight:1.25,textShadow:"0 1px 4px rgba(0,0,0,0.4)"}}>{g.name}</span>
                        </div>
                        {sel&&(
                          <div style={{position:"absolute",top:8,right:8,width:22,height:22,borderRadius:"50%",background:gold,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 2px 8px rgba(0,0,0,0.2)"}}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                          </div>
                        )}
                      </div>
                      <div style={{padding:"9px 11px 4px"}}>
                        {g.reason&&!sel&&<div style={{marginBottom:5}}><span style={{fontSize:9,fontWeight:700,color:g.reason.includes("Budget")||g.reason.includes("budget")?"#16a34a":gold,background:g.reason.includes("Budget")||g.reason.includes("budget")?"rgba(34,197,94,0.09)":"rgba(196,122,46,0.08)",borderRadius:100,padding:"2px 8px"}}>{g.reason}</span></div>}
                        <div style={{fontSize:11,color:muted,lineHeight:1.5}}>{(g.desc||"").slice(0,70)}{(g.desc||"").length>70?"…":""}</div>
                      </div>
                    </button>
                    {sel&&(
                      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 11px 11px"}}>
                        <span style={{fontSize:10,fontWeight:700,color:muted,textTransform:"uppercase",letterSpacing:"0.08em"}}>Quantity</span>
                        <div style={{display:"flex",alignItems:"center",gap:8}}>
                          {(()=>{
                            const minQty=g.product?.minOrderQuantity||1;
                            const atMin=qty<=minQty;
                            return(
                              <button onClick={()=>setGiftQty(g.name,qty-1)} disabled={atMin}
                                className="tap-target"
                                style={{width:24,height:24,borderRadius:"50%",border:`1.5px solid ${border}`,background:"#fff",color:atMin?"rgba(28,9,0,0.2)":gold,fontSize:14,fontWeight:700,cursor:atMin?"default":"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:font}}>−</button>
                            );
                          })()}
                          <span style={{fontSize:13,fontWeight:700,color:ink,minWidth:16,textAlign:"center"}}>{qty}</span>
                          <button onClick={()=>setGiftQty(g.name,qty+1)}
                            className="tap-target"
                            style={{width:24,height:24,borderRadius:"50%",border:"none",background:gold,color:"#fff",fontSize:14,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:font}}>+</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              };
              // Fallback: if no tier has gifts, show all flat
              if(!curated.length&&!good.length&&!more.length){
                return <div className="g2" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>{sortedGifts.map(giftCard)}</div>;
              }
              return(
                <div>
                  {curated.length>0&&<>{tierLabel("Perfect picks","#92400E","Matched to your event & theme")}<div className="g2" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>{curated.map(giftCard)}</div></>}
                  {good.length>0&&<>{tierLabel("Also great",gold,"Good choices for most guests")}<div className="g2" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>{good.map(giftCard)}</div></>}
                  {more.length>0&&<>{tierLabel("More options","rgba(28,9,0,0.4)","Browse everything else")}<div className="g2" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>{more.map(giftCard)}</div></>}
                </div>
              );
            })()}

            {/* Checkout for real gift-hamper cart items lives on the dedicated page
                (delivery address, payment) — this just gets the customer there with
                what they picked already in the real cart. */}
            {gifts.length>0&&(
              <button onClick={()=>navigate("/gift-hampers-cakes")}
                style={{display:"flex",alignItems:"center",gap:12,width:"100%",padding:"14px 16px",marginTop:18,borderRadius:14,border:`1.5px solid ${gold}30`,background:"linear-gradient(135deg,rgba(196,122,46,0.06),rgba(204,171,74,0.04))",cursor:"pointer",fontFamily:font,textAlign:"left"}}>
                <span style={{fontSize:20}}>🎁</span>
                <span style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:12.5,fontWeight:800,color:ink}}>{gifts.length} gift{gifts.length!==1?"s":""} added to your cart</div>
                  <div style={{fontSize:11,color:muted,marginTop:2}}>Review delivery details & checkout on Gift Hampers</div>
                </span>
                <span style={{fontSize:13,color:gold,fontWeight:700}}>→</span>
              </button>
            )}
          </div>
        )}

        {/* ══ STEP 7: "Tendr wishes you" — decorative reveal between Gifts and the full plan ══ */}
        {step===7&&(
          <div className="os" style={{position:"relative",minHeight:"calc(100dvh - 180px)",display:"flex",flexDirection:"column",justifyContent:"center",padding:"10px 2px 20px",overflow:"hidden"}}>
            {/* decorative glow + sparkles — this page has no sticky header, so it needs its own back control */}
            <div aria-hidden style={{position:"absolute",top:"-14%",left:"50%",transform:"translateX(-50%)",width:380,height:380,borderRadius:"50%",background:`radial-gradient(circle,${gold}1f 0%,transparent 70%)`,pointerEvents:"none"}}/>
            {["8%","85%","15%","78%"].map((left,i)=>(
              <span key={i} aria-hidden style={{position:"absolute",top:`${8+i*20}%`,left,fontSize:14+((i%2)*6),opacity:0.3,transform:`rotate(${i%2?-12:14}deg)`,pointerEvents:"none"}}>✦</span>
            ))}

            <button onClick={back} style={{position:"relative",display:"flex",alignItems:"center",gap:5,marginBottom:18,padding:"5px 10px 5px 6px",borderRadius:100,border:"none",background:`${gold}10`,color:gold,fontFamily:font,fontWeight:700,fontSize:11.5,cursor:"pointer",alignSelf:"flex-start"}}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back
            </button>

            <div style={{position:"relative",textAlign:"center",marginBottom:22}}>
              <div style={{fontSize:30,marginBottom:10}}>✨</div>
              <div style={{fontSize:10.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.2em",marginBottom:10}}>Tendr wishes you</div>
              <div style={{fontFamily:serif,fontSize:"clamp(1.7rem,5.5vw,2.4rem)",fontWeight:600,color:ink,lineHeight:1.2}}>
                Your {occasion.name} Is Going to Be Beautiful!
              </div>
              <div style={{fontSize:14,color:muted,marginTop:10}}>Here's how your special day could look.</div>
            </div>

            {(()=>{
              const {summary,decorDetail}=buildEventSummary(occasion,{celebrantName,guests,date,city,venueType,theme,vendors,decorFocusAreas,customDecor,selectedActivities,customActivities,gifts});
              return(
                <div style={{position:"relative",background:"linear-gradient(145deg,#FFF8EE,#FFFDF7)",border:`1.5px solid ${gold}30`,borderRadius:22,overflow:"hidden",marginBottom:20,boxShadow:"0 10px 32px rgba(0,0,0,0.06)"}}>
                  <p style={{fontSize:15,color:ink,lineHeight:1.8,margin:0,padding:"24px 22px",paddingBottom:decorDetail?14:24}}>{summary}</p>
                  {decorDetail&&(
                    <div style={{margin:"0 22px 22px",padding:"16px 18px",borderRadius:16,background:"#fff",border:`1px solid ${gold}22`}}>
                      <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:8}}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4z"/></svg>
                        <span style={{fontSize:10.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em"}}>Your décor</span>
                      </div>
                      <p style={{fontSize:13.5,color:ink,lineHeight:1.75,margin:0}}>{decorDetail}</p>
                    </div>
                  )}
                </div>
              );
            })()}

            {(()=>{
              const topTips=getPlanTips();
              if(!topTips.length) return null;
              return(
                <div style={{position:"relative",padding:"16px 18px",borderRadius:18,background:"#fff",border:`1px solid ${gold}25`,marginBottom:20}}>
                  <div style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:10}}>Make it even better</div>
                  <div style={{display:"flex",flexDirection:"column",gap:10}}>
                    {topTips.map((tip,i)=>(
                      <button key={i} onClick={tip.action}
                        style={{display:"flex",alignItems:"flex-start",gap:10,textAlign:"left",background:"none",border:"none",padding:0,cursor:"pointer",fontFamily:font}}>
                        <span style={{flexShrink:0,width:20,height:20,borderRadius:"50%",background:`${gold}1f`,color:gold,fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",marginTop:1}}>{i+1}</span>
                        <span>
                          <div style={{fontSize:12.5,fontWeight:700,color:ink,marginBottom:2}}>{tip.t}</div>
                          <div style={{fontSize:11.5,color:muted,lineHeight:1.5}}>{tip.d}</div>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div style={{position:"relative",display:"flex",gap:10}}>
              <button onClick={back} style={{flex:1,padding:"14px",borderRadius:14,border:`1.5px solid ${gold}30`,background:"#fff",color:gold,fontFamily:font,fontWeight:700,fontSize:13.5,cursor:"pointer"}}>
                ← Back
              </button>
              <button onClick={next} style={{flex:2,padding:"14px",borderRadius:14,border:"none",background:`linear-gradient(135deg,${gold},${goldLt})`,color:"#fff",fontFamily:font,fontWeight:800,fontSize:13.5,cursor:"pointer",boxShadow:`0 6px 20px rgba(196,122,46,0.35)`}}>
                See My Full Plan →
              </button>
            </div>
          </div>
        )}

        {/* ══ STEP 8: blueprint ══ */}
        {step===8&&(
          <div className="os">
            {/* Standalone plan view has no sticky header — this is its only way back */}
            <button onClick={back} style={{display:"flex",alignItems:"center",gap:5,marginBottom:10,padding:"5px 10px 5px 6px",borderRadius:100,border:"none",background:`${occAccent}10`,color:occAccent,fontFamily:font,fontWeight:700,fontSize:11.5,cursor:"pointer"}}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={occAccent} strokeWidth="2.5" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back
            </button>
            <p style={{fontFamily:serif,fontSize:"clamp(1.4rem,3.5vw,1.9rem)",color:ink,lineHeight:1.3,marginBottom:4}}>Your plan is ready ✦</p>

            {/* Upload-venue-photo gate — shown once before the plan, unless a photo was
                already captured via the Decor Analyser earlier in the flow. Dismissible
                (upload or skip); never asked twice in the same session. */}
            {!venuePhoto&&!venueAnalysis&&!venuePhotoGateSeen&&(
              <div style={{marginBottom:16,borderRadius:16,border:"1.5px solid rgba(196,122,46,0.22)",background:"rgba(196,122,46,0.04)",padding:"14px 16px"}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                  <span style={{fontSize:16}}>📷</span>
                  <span style={{fontSize:13,fontWeight:700,color:ink}}>Add a photo of your venue</span>
                  <span style={{fontSize:10,fontWeight:600,color:muted}}>(optional)</span>
                </div>
                <div style={{fontSize:11.5,color:muted,lineHeight:1.5,marginBottom:10}}>Helps your Tendr coordinator understand the space — and sharpens our decor suggestions.</div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <input id="venue-photo-gate-input" type="file" accept="image/*" style={{display:"none"}}
                    onChange={async e=>{
                      const file=e.target.files?.[0];
                      if(file){ const dataUrl=await resizeVenuePhoto(file); setVenuePhoto(dataUrl); }
                      setVenuePhotoGateSeen(true);
                      e.target.value="";
                    }}/>
                  <button onClick={()=>document.getElementById("venue-photo-gate-input").click()}
                    style={{padding:"9px 16px",borderRadius:100,background:gold,color:"#fff",fontFamily:font,fontWeight:700,fontSize:12.5,border:"none",cursor:"pointer"}}>
                    Upload photo
                  </button>
                  <button onClick={()=>setVenuePhotoGateSeen(true)}
                    style={{padding:"9px 14px",borderRadius:100,background:"none",border:"none",color:muted,fontFamily:font,fontWeight:600,fontSize:12.5,cursor:"pointer",textDecoration:"underline"}}>
                    Skip for now
                  </button>
                </div>
              </div>
            )}
            {venuePhoto&&(
              <div style={{marginBottom:16,display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:14,border:"1px solid rgba(196,122,46,0.15)",background:"#fff"}}>
                <img src={venuePhoto} alt="Venue" style={{width:48,height:48,borderRadius:10,objectFit:"cover",flexShrink:0}}/>
                <div style={{flex:1,fontSize:11.5,color:ink,fontWeight:600}}>Venue photo added</div>
                <button onClick={()=>{setVenuePhoto(null);setVenuePhotoGateSeen(false);}}
                  style={{fontSize:11,fontWeight:600,color:muted,background:"none",border:"none",cursor:"pointer",textDecoration:"underline",fontFamily:font}}>Change</button>
              </div>
            )}

            {/* Final Plan content. The "story" (Journey, Overview, Budget, Selected items,
                Itinerary) is five short full-screen slides shown first in an overlay with
                no header/tabs/bottom-nav — see planStoryOpen below. Timeline/Checklist/
                Equipment are ongoing tools, not "the plan" itself, so they render normally
                on the page underneath instead of being part of the story. The downloaded/
                chat-attached PDF is built separately from real plan data (see
                buildPlanDataForPdf + src/utils/eventPlanPdfGenerator.js), not from this DOM. */}
            {(()=>{
            // Simple line-icon set for the journey cards (replaces emoji) — one stroke
            // icon per beat key, rendered white on the gold circle badge.
            const JOURNEY_ICON_PATHS={
              door:<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 16l4-4-4-4"/><path d="M15 12H3"/><path d="M11 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"/></svg>,
              palette:<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a10 10 0 1 0 0 20c1.4 0 2-0.9 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .9-1.9 2-1.9h2.1C19.3 15.7 21 14 21 11.5 21 6.3 17 2 12 2z"/><circle cx="7.5" cy="10.5" r="1" fill="#fff" stroke="none"/><circle cx="12" cy="7" r="1" fill="#fff" stroke="none"/><circle cx="16" cy="10" r="1" fill="#fff" stroke="none"/></svg>,
              music:<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>,
              gift:<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C9 3 12 8 12 8z"/><path d="M16.5 8a2.5 2.5 0 0 0 0-5C15 3 12 8 12 8z"/></svg>,
            };
            // ── Journey cards — screen 2 of the story. Compact, equal-height stage cards
            // in one row on desktop (no horizontal scroll); a plain vertical stack on
            // phones (<480px), 2 per row from 480px up. A thin connector line threads
            // behind the numbered badges on desktop to read as a sequence, not four
            // unrelated boxes. Short, uniform copy keeps every card the same size
            // instead of the first looking crowded and the rest empty.
            const renderJourneyCards=(beats)=>(
              <div className="od-journey-row" style={{position:"relative"}}>
                <style>{`
                  .od-journey-row{display:flex;flex-direction:column;gap:14px;padding:6px 2px 10px;}
                  .od-journey-card{width:100%;}
                  .od-journey-connector{display:none;}
                  @media (min-width:480px){
                    .od-journey-row{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;}
                  }
                  @media (min-width:760px){
                    .od-journey-row{display:grid;grid-template-columns:repeat(${beats.length},1fr);gap:18px;}
                    .od-journey-card{min-height:260px;}
                    .od-journey-connector{display:block;position:absolute;left:9%;right:9%;top:57px;height:2px;background:linear-gradient(90deg,${gold}55,${gold}22);z-index:0;}
                  }
                `}</style>
                <div className="od-journey-connector"/>
                {beats.map((beat,i)=>(
                  <div key={i} className="od-journey-card" style={{position:"relative",zIndex:1,borderRadius:18,background:"#fff",border:`1px solid ${border}`,boxShadow:"0 4px 18px rgba(28,9,0,0.05)",padding:"28px 20px 24px",display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center"}}>
                    <div style={{width:58,height:58,borderRadius:"50%",background:`linear-gradient(135deg,${gold},${lightenHex(gold,0.3)})`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:`0 6px 14px ${gold}40`,marginBottom:13,flexShrink:0}}>{JOURNEY_ICON_PATHS[beat.icon]}</div>
                    <div style={{fontSize:10.5,fontWeight:800,color:gold,letterSpacing:"0.14em",marginBottom:5}}>0{i+1}</div>
                    <div style={{fontSize:14.5,fontWeight:700,color:ink,marginBottom:8,fontFamily:font}}>{beat.title}</div>
                    <div style={{fontSize:12.5,color:muted,lineHeight:1.6}}>{beat.text}</div>
                  </div>
                ))}
              </div>
            );
            const journeySlide=(
            <React.Fragment key="plan-journey">
            {/* "Your event, start to end" — narrative walkthrough, built from real selections */}
            {(()=>{
              const journey=buildEventJourney(occasion,{celebrantName,guests,venueType,city,theme,decorFocusAreas,customDecor,selectedEntryExperiences,vendors,cateringType,cakeType,customCatering,selectedActivities,customActivities,gifts});
              return(
                // Centers the whole heading+cards group within the available slide
                // height instead of letting it sit pinned to the top with empty
                // space below. 190px approximates the fixed top progress chrome +
                // bottom glass bar + their padding (same values the story shell
                // itself uses) — an approximation, not an exact measurement, which
                // is enough to read as "balanced" without needing a ResizeObserver,
                // and still scrolls normally if a long journey ever overflows it.
                <div style={{minHeight:"calc(100dvh - 190px)",display:"flex",flexDirection:"column",justifyContent:"center"}}>
                <div>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,justifyContent:"center"}}>
                    <span style={{fontSize:19}}>✦</span>
                    <span style={{fontFamily:serif,fontSize:24,color:ink,fontWeight:500}}>Here's how your celebration unfolds</span>
                  </div>
                  <div style={{fontSize:13,color:muted,marginBottom:22,lineHeight:1.5,textAlign:"center"}}>Four moments that make your day special.</div>
                  {renderJourneyCards(journey)}
                </div>
                </div>
              );
            })()}
            </React.Fragment>
            );

            const prepSlide=(
            <React.Fragment key="plan-prep">
            {/* "How your preparation will go" — the lead-up walkthrough companion to the
                day-of journey above: what's open, what we do, what's on the customer, and
                how the final week actually unfolds. Deliberately a different shape from the
                journey slide above (a connected timeline, not illustrated cards) since this
                one is about responsibility and sequence, not the celebration experience. */}
            {(()=>{
              const prep=buildPreparationJourney(occasion,{timeline,vendors,date,budget,city,selectedEntryExperiences,entryExperiencesSkipped,selectedActivities,customActivities,gifts});
              // Same real-data logic buildPreparationJourney already uses for its own "what's
              // on you" beat (not invented copy) — reused here to split the two panels below.
              const onYouParts=[];
              if(vendors.includes("Caterer")) onYouParts.push("Final menu & headcount");
              if(vendors.includes("Decorator")) onYouParts.push("Décor colour & style sign-off");
              if(gifts.length>0) onYouParts.push("Gift quantities");
              onYouParts.push("Final approvals");
              const tendrParts=["Vendor coordination & availability","Written confirmations from every vendor","A backup if anyone falls through","Event-day setup oversight"];
              return(
                <div style={{marginBottom:16}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:3}}>
                    <span style={{fontSize:18}}>✦</span>
                    <span style={{fontFamily:serif,fontSize:21,color:ink,fontWeight:400}}>How your preparation will go</span>
                  </div>
                  <div style={{fontSize:12.5,color:muted,marginBottom:20,lineHeight:1.5}}>What happens next, what Tendr handles, and what you decide</div>

                  <style>{`
                    .od-prep-timeline{display:flex;flex-direction:column;}
                    .od-prep-step{display:flex;gap:14px;}
                    .od-prep-dotcol{display:flex;flex-direction:column;align-items:center;flex-shrink:0;}
                    .od-prep-connector{width:2px;flex:1;min-height:14px;background:rgba(196,122,46,0.22);}
                    .od-prep-body{flex:1;padding-bottom:18px;}
                    @media (min-width:860px){
                      .od-prep-timeline{flex-direction:row;align-items:flex-start;}
                      .od-prep-step{flex-direction:column;align-items:center;text-align:center;flex:1;gap:10px;}
                      .od-prep-connector{width:100%;height:2px;min-height:0;}
                      .od-prep-body{padding-bottom:0;padding:0 10px;}
                    }
                  `}</style>
                  {/* Light panel behind the timeline — visually separates the "how it goes"
                      sequence from the responsibility cards below it. */}
                  <div style={{borderRadius:18,background:"linear-gradient(180deg,#FFF8EE,#FFFDF7)",border:`1px solid rgba(196,122,46,0.14)`,padding:"20px 18px 6px"}}>
                    <div className="od-prep-timeline">
                      {prep.map((beat,i)=>(
                        <div key={i} className="od-prep-step">
                          <div className="od-prep-dotcol">
                            <div style={{width:30,height:30,borderRadius:"50%",background:`linear-gradient(135deg,${gold},${lightenHex(gold,0.3)})`,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,flexShrink:0,boxShadow:`0 4px 10px ${gold}40`}}>{beat.num}</div>
                            {i<prep.length-1&&<div className="od-prep-connector"/>}
                          </div>
                          <div className="od-prep-body">
                            <div style={{fontSize:9.5,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:4}}>{beat.title}</div>
                            <div style={{fontSize:12,color:ink,lineHeight:1.5}}>{beat.text}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Who does what — strong color contrast makes the split immediately clear:
                      Tendr's side is a solid gold-filled card, the customer's side stays light
                      with a dark outline, instead of two near-identical pale cards. */}
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginTop:14}}>
                    <div style={{borderRadius:16,background:`linear-gradient(135deg,${gold},${lightenHex(gold,0.12)})`,padding:"16px 16px 14px",boxShadow:`0 6px 16px ${gold}35`}}>
                      <div style={{fontSize:10,fontWeight:800,color:"#fff",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                        Tendr handles
                      </div>
                      {tendrParts.map((p,i)=>(
                        <div key={i} style={{display:"flex",gap:8,alignItems:"flex-start",fontSize:12,color:"#fff",lineHeight:1.5,marginBottom:i<tendrParts.length-1?7:0}}>
                          <span style={{flexShrink:0}}>✓</span>{p}
                        </div>
                      ))}
                    </div>
                    <div style={{borderRadius:16,border:`1.5px solid ${ink}`,background:"#fff",padding:"16px 16px 14px"}}>
                      <div style={{fontSize:10,fontWeight:800,color:ink,textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
                        You decide
                      </div>
                      {onYouParts.map((p,i)=>(
                        <div key={i} style={{display:"flex",gap:8,alignItems:"flex-start",fontSize:12,color:ink,lineHeight:1.5,marginBottom:i<onYouParts.length-1?7:0}}>
                          <span style={{color:gold,fontWeight:800,flexShrink:0}}>{i+1}.</span>{p}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
            </React.Fragment>
            );

            const overviewSlide=(
            <React.Fragment key="plan-overview">
            {/* Kept at its own, narrower width — the hero banner below is a fixed 132px
                tall strip and reads as stretched/thin if it's allowed to span the full
                1050px story width now used by the journey/prep slides. */}
            <div style={{maxWidth:680,margin:"0 auto"}}>
            {/* plan overview card — hero illustration adapts per occasion (family of SVG
                props tinted with this occasion's own color), not a photo and not one
                bespoke design per occasion; see heroFamily()/renderHeroScene() above. */}
            <div ref={cardRef} style={{background:"linear-gradient(145deg,#FFF8EE,#FFFDF7)",border:`1.5px solid rgba(196,122,46,0.2)`,borderRadius:20,overflow:"hidden",marginBottom:12}}>
              {(()=>{
                // Softened champagne-gold treatment — pulls whatever the occasion's own
                // accent color is (including fully-saturated ones like birthday's yellow)
                // toward a warm muted gold rather than bleaching it toward white, so the
                // white hero-illustration/text on top still has plenty of contrast.
                const champagne = "#C9A567";
                const mixHex=(h1,h2,t)=>{
                  const a=hexToRgb(h1).split(",").map(Number), b=hexToRgb(h2).split(",").map(Number);
                  return `#${a.map((c,i)=>Math.round(c+(b[i]-c)*t).toString(16).padStart(2,"0")).join("")}`;
                };
                const heroC1 = mixHex(occasion.color || gold, champagne, 0.5);
                const heroC2 = lightenHex(heroC1, 0.3);
                const family = heroFamily(slug);
                return (
                  <div style={{position:"relative",height:132,overflow:"hidden",background:`linear-gradient(135deg,${heroC1},${lightenHex(heroC1,0.12)} 55%,${heroC2})`}}>
                    <svg viewBox="0 0 400 130" preserveAspectRatio="xMidYMid slice" style={{position:"absolute",inset:0,width:"100%",height:"100%"}}>
                      {renderHeroScene(family, "#ffffff", "rgba(255,255,255,0.65)")}
                    </svg>
                    <div aria-hidden style={{position:"absolute",inset:0,background:"linear-gradient(100deg, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.1) 42%, transparent 62%)"}}/>
                    <div style={{position:"absolute",left:18,bottom:14,right:110}}>
                      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:3}}>
                        <span style={{fontSize:22,filter:"drop-shadow(0 1px 3px rgba(0,0,0,0.3))"}}>{occasion.icon}</span>
                        <span style={{fontFamily:serif,fontSize:23,fontWeight:600,color:"#fff",lineHeight:1.1,textShadow:"0 1px 6px rgba(0,0,0,0.35)"}}>{celebrantName?`${celebrantName}'s ${occasion.name}`:occasion.name}</span>
                      </div>
                      <div style={{fontSize:12,color:"rgba(255,255,255,0.88)",lineHeight:1.4,textShadow:"0 1px 4px rgba(0,0,0,0.3)"}}>{occasion.tagline||"Celebration Plan · Tendr"}</div>
                    </div>
                  </div>
                );
              })()}
              <div style={{padding:"16px 18px"}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(130px, 1fr))",gap:8,marginBottom:12}}>
                  {[
                    celebrantName?{icon:"🎀",label:"For",val:celebrantName}:null,
                    {icon:"👥",label:"Guests",val:`${guests} people`},
                    {icon:"💰",label:"Budget",val:computedBudget?`${fmtNum(computedBudget.min)} – ${fmtNum(computedBudget.max)}`:budget?fmtNum(Number(budget)):`${fmtNum(occasion.budgetMin)} – ${fmtNum(occasion.budgetMax)}`},
                    {icon:"📅",label:"Date",val:date?new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"TBD"},
                    {icon:"📍",label:"Location",val:city?(venueType?`${city} · ${venueType}`:city):(venueType||"TBD")},
                  ].filter(Boolean).map(({icon,label,val})=>(
                    <div key={label} style={{background:"#fff",borderRadius:10,padding:"10px 12px",border:`1px solid rgba(196,122,46,0.1)`}}>
                      <div style={{fontSize:9,fontWeight:700,color:"rgba(196,122,46,0.45)",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:2,whiteSpace:"nowrap"}}>{icon} {label}</div>
                      <div style={{fontSize:12.5,fontWeight:700,color:val==="TBD"?"rgba(30,15,0,0.25)":ink,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{val}</div>
                    </div>
                  ))}
                </div>
                {computedBudget&&<div style={{marginBottom:8,fontSize:10.5,color:muted}}>
                  💡 Based on your {computedBudget.count} selected vendor{computedBudget.count===1?"":"s"} for {guests} guests
                  {computedBudget.adjusted&&` · adjusted using real pricing from ${computedBudget.sampleSize} similar Tendr event${computedBudget.sampleSize===1?"":"s"}`}
                </div>}
                {theme&&<div style={{marginBottom:8,fontSize:11.5,fontWeight:700,color:gold}}>🎨 {theme.name} theme</div>}
                {cateringType&&<div style={{marginBottom:8,fontSize:11.5,color:muted}}>🍽️ {cateringType}{cakeType&&` · ${cakeType}`}{inviteType&&` · ${inviteType}`}</div>}
                <div style={{borderTop:`1px solid rgba(196,122,46,0.1)`,paddingTop:10,marginTop:2,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:9.5,color:muted,fontFamily:font}}>Generated with Tendr</span>
                  <span style={{fontSize:10,letterSpacing:2}}>★★★★★</span>
                </div>
              </div>
            </div>
            {/* What you've planned — shown together with the overview on the same, first slide */}
            {renderSelectedItemsSection()}
            </div>
            </React.Fragment>
            );

            const budgetSlide=(
            <React.Fragment key="plan-budget">
            {/* budget split — centrepiece */}
            {budgetSplit&&(
              <div style={{marginBottom:20,padding:"18px 18px 16px",borderRadius:16,background:"linear-gradient(145deg,#FFF8EE,#FFFDF7)",border:`1.5px solid rgba(196,122,46,0.18)`}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
                  <div style={{width:26,height:26,borderRadius:8,background:`rgba(196,122,46,0.1)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                  </div>
                  <span style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",fontFamily:font}}>{vendors.length>0?"How your budget is split":"How budgets are typically split"}</span>
                  <div style={{flex:1,height:1,background:`rgba(196,122,46,0.12)`}}/>
                </div>
                {budget&&Number(budget)>0&&(
                  <div style={{textAlign:"center",marginBottom:16,padding:"10px 0 4px"}}>
                    <div style={{fontSize:10,fontWeight:700,color:"rgba(196,122,46,0.5)",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:2}}>Total budget</div>
                    <div style={{fontFamily:serif,fontSize:28,fontWeight:400,color:gold,lineHeight:1}}>₹{Number(budget).toLocaleString("en-IN")}</div>
                  </div>
                )}
                {budgetSplit.map(c=>(
                  <div key={c.label} style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                      <span style={{fontSize:12,fontWeight:600,color:ink}}>{c.label}</span>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        {budget&&Number(budget)>0&&<span style={{fontSize:11,color:muted}}>~₹{Number(c.amt).toLocaleString("en-IN")}</span>}
                        <span style={{fontSize:12,fontWeight:700,color:gold}}>{c.pct}%</span>
                      </div>
                    </div>
                    <div style={{height:7,borderRadius:3.5,background:"rgba(196,122,46,0.1)",overflow:"hidden"}}>
                      <div style={{height:"100%",width:`${c.pct}%`,background:c.color,borderRadius:3.5,transition:"width 0.8s ease"}}/>
                    </div>
                  </div>
                ))}
                {/* Entry Experience + gift estimates — separate from the vendor-package split
                    above since they're absolute ₹ estimates, not a percentage of one total. */}
                {selectedEntryExperiences.length>0&&(
                  <div style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderTop:"1px solid rgba(196,122,46,0.1)",marginTop:4}}>
                    <span style={{fontSize:12,fontWeight:600,color:ink}}>Entry Experiences (estimate)</span>
                    <span style={{fontSize:12,fontWeight:700,color:gold}}>~₹{Math.round(computeEntryExperienceSpend(selectedEntryExperiences)).toLocaleString("en-IN")}</span>
                  </div>
                )}
                {gifts.length>0&&(
                  <div style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderTop:"1px solid rgba(196,122,46,0.1)"}}>
                    <span style={{fontSize:12,fontWeight:600,color:ink}}>Gifts (estimate)</span>
                    <span style={{fontSize:12,fontWeight:700,color:gold}}>~₹{Math.round(computeGiftSpend(gifts,giftQuantities,sortedGifts,guests)).toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div style={{fontSize:11,color:muted,marginTop:12,lineHeight:1.6,padding:"10px 12px",background:"rgba(196,122,46,0.04)",borderRadius:8,border:`1px solid rgba(196,122,46,0.12)`}}>
                  Exact pricing will be shared by your Tendr coordinator once you connect — Entry Experience and gift totals above are estimates based on typical price ranges.
                </div>
              </div>
            )}
            </React.Fragment>
            );

            // Hoisted so both the slide content below and the emptiness check that decides
            // whether "Itinerary" even appears in the story can share one computation.
            const storyItinerary=buildItinerary(occasion,{guests,vendors,selectedActivities,venueType,ageGroups,startTime:eventStartTime});
            const itinerarySlide=(
            <React.Fragment key="plan-itinerary">
            {/* event itinerary — hero of the plan */}
            {(()=>{
              const itinerary=storyItinerary;
              if(!itinerary.length) return null;
              const open=planSectionsOpen.itinerary;
              return(
                <div style={{marginBottom:20}}>
                  <div onClick={()=>togglePlanSection("itinerary")} style={{display:"flex",alignItems:"center",gap:8,marginBottom:12,cursor:"pointer"}}>
                    <div style={{width:26,height:26,borderRadius:8,background:`rgba(196,122,46,0.1)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    </div>
                    <span style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",fontFamily:font}}>Your event itinerary</span>
                    <div style={{flex:1,height:1,background:`rgba(196,122,46,0.12)`}}/>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round" style={{transform:open?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
                  </div>
                  {open&&<>
                  <div style={{background:"#fff",borderRadius:14,border:`1px solid ${border}`,overflow:"hidden"}}>
                    {itinerary.map((slot,i)=>{
                      const isHighlight=slot.type==="highlight";
                      const isFun=slot.type==="fun";
                      const isLast=i===itinerary.length-1;
                      return(
                        <div key={i} style={{display:"flex",gap:0,position:"relative"}}>
                          <div style={{width:72,flexShrink:0,padding:"12px 10px 12px 14px",display:"flex",flexDirection:"column",alignItems:"flex-end",justifyContent:"flex-start",paddingTop:14}}>
                            <span style={{fontSize:10.5,fontWeight:700,color:isHighlight?gold:muted,lineHeight:1.2,textAlign:"right",letterSpacing:"-0.01em"}}>{slot.time}</span>
                          </div>
                          <div style={{width:24,flexShrink:0,display:"flex",flexDirection:"column",alignItems:"center",position:"relative"}}>
                            <div style={{width:10,height:10,borderRadius:"50%",background:isHighlight?gold:isFun?"#7C3AED":"rgba(196,122,46,0.3)",border:`2px solid ${isHighlight?gold:isFun?"#7C3AED":"rgba(196,122,46,0.15)"}`,marginTop:16,flexShrink:0,zIndex:1}}/>
                            {!isLast&&<div style={{width:2,flex:1,background:"rgba(196,122,46,0.08)",marginTop:2}}/>}
                          </div>
                          <div style={{flex:1,padding:"12px 14px 12px 8px",borderBottom:isLast?"none":`1px solid rgba(196,122,46,0.06)`}}>
                            <div style={{fontSize:12.5,fontWeight:isHighlight?800:700,color:isHighlight?gold:ink,lineHeight:1.3,marginBottom:slot.desc?3:0}}>{slot.title}</div>
                            {slot.desc&&<div style={{fontSize:11.5,color:muted,lineHeight:1.45}}>{slot.desc}</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{marginTop:10,padding:"9px 12px",borderRadius:8,background:"rgba(196,122,46,0.04)",border:"1px solid rgba(196,122,46,0.09)"}}>
                    <div style={{fontSize:10,fontWeight:700,color:gold,marginBottom:3}}>How is this itinerary built?</div>
                    <div style={{fontSize:11,color:muted,lineHeight:1.55}}>Based on: your <strong style={{color:ink}}>services selected</strong> (Decorator, Caterer, DJ, etc.), any <strong style={{color:ink}}>entertainment & activities</strong> you've added, your <strong style={{color:ink}}>venue type</strong>, and standard timings for a {occasion.name.toLowerCase()}. Timings are estimates — adjust to fit your actual event flow.</div>
                  </div>
                  {itineraryRunsLate(itinerary)&&(
                    <div style={{marginTop:8,padding:"9px 12px",borderRadius:8,background:"rgba(220,38,38,0.05)",border:"1px solid rgba(220,38,38,0.15)",fontSize:11,color:"#991B1B",lineHeight:1.5}}>
                      ⏰ This schedule runs past midnight — consider an earlier start time in step 1 if that's not intentional.
                    </div>
                  )}
                  </>}
                </div>
              );
            })()}
            </React.Fragment>
            );

            // One recommended live-performer category per occasion — surfaced on the last
            // story slide before the full plan, with a direct link into the Artists
            // marketplace (a different, performer-specific booking surface from the
            // vendor packages already selected above, see src/pages/artists/*). Values
            // must match PERFORMER_TYPES in components/PerformerSuggestions.jsx exactly
            // (that list — Singer/Band/Anchor/Choreographer/Musician/Emcee — is what the
            // /artists/:serviceType route actually matches against; there's no "DJ" there,
            // a route for an unmatched value silently falls back to its first category).
            const OCCASION_PERFORMER_CATEGORY={
              "birthday-party":"Musician","first-birthday":"Musician","anniversary":"Singer",
              "baby-shower":"Musician","newborn-welcome":"Musician",
              "naming-ceremony":"Musician","housewarming":"Musician","get-together":"Musician",
              "kitty-party":"Singer","office-party":"Anchor","graduation":"Anchor",
              "bachelorette":"Choreographer","farewell":"Anchor","retirement":"Anchor",
              "diwali-party":"Singer","holi-party":"Musician","navratri-garba":"Band",
            };
            const recommendedPerformerCategory=OCCASION_PERFORMER_CATEGORY[occasion.id]||"Musician";
            // Opens in a new tab — this is a separate, cross-sell booking (performers aren't
            // part of this event plan), so it shouldn't navigate the customer away from the
            // plan they were just looking at.
            const goToLivePerformers=()=>{
              window.open(`/artists/${encodeURIComponent(recommendedPerformerCategory)}`, "_blank", "noopener,noreferrer");
            };
            const performersSlide=(
            <React.Fragment key="plan-performers">
            <div style={{textAlign:"center",padding:"8px 0 4px",minHeight:"calc(100dvh - 260px)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
              <div style={{width:52,height:52,borderRadius:16,background:"rgba(196,122,46,0.1)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 18px",fontSize:24}}>🎤</div>
              <p style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",fontFamily:font,margin:"0 0 8px"}}>One more thing</p>
              <h3 style={{fontFamily:serif,fontSize:22,fontWeight:400,color:ink,margin:"0 0 10px",lineHeight:1.25}}>We also have live performers</h3>
              <p style={{fontSize:13,color:muted,lineHeight:1.6,maxWidth:420,margin:"0 auto 24px"}}>
                DJs, singers, bands, anchors and more — all verified, all bookable straight through Tendr.
                For a {occasion.name||"celebration"} like yours, we'd recommend starting with a{" "}
                <strong style={{color:ink}}>{recommendedPerformerCategory}</strong>.
              </p>
              <button onClick={goToLivePerformers}
                style={{padding:"13px 26px",borderRadius:100,border:"none",background:`linear-gradient(135deg,${gold},${goldLt})`,color:"#fff",fontSize:13.5,fontWeight:700,cursor:"pointer",fontFamily:font,boxShadow:"0 4px 16px rgba(196,122,46,0.3)"}}>
                View Live Performers →
              </button>
            </div>
            </React.Fragment>
            );

            // Paired with their labels and filtered together so a slide with nothing to
            // show (no budget split yet, no itinerary yet) never appears as a blank page.
            // Overview is first — it's the facts of the event plus what's been booked,
            // read together before the narrative/prep/itinerary slides that follow.
            // Live Performers is last — a cross-sell shown right before the full plan,
            // not before (it shouldn't interrupt reading the actual plan contents).
            const storyItems=[
              {label:"Overview",content:overviewSlide,show:true},
              {label:"Your Event",content:journeySlide,show:true},
              {label:"Preparation",content:prepSlide,show:true},
              {label:"Budget",content:budgetSlide,show:!!budgetSplit},
              {label:"Itinerary",content:itinerarySlide,show:storyItinerary.length>0},
              {label:"Live Performers",content:performersSlide,show:true},
            ].filter(s=>s.show);
            const storySlides=storyItems.map(s=>s.content);

            const timelineSection=(
            <React.Fragment key="plan-timeline">
            {/* timeline — booking countdown */}
            {timeline&&(()=>{
              const open=planSectionsOpen.timeline;
              return(
              <div style={{marginBottom:24}}>
                <div onClick={()=>togglePlanSection("timeline")} style={{display:"flex",alignItems:"center",gap:8,marginBottom:16,cursor:"pointer"}}>
                  <div style={{width:26,height:26,borderRadius:8,background:`rgba(196,122,46,0.1)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  </div>
                  <span style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",fontFamily:font}}>Your timeline · {timeline.days} days to go</span>
                  <div style={{flex:1,height:1,background:`rgba(196,122,46,0.12)`}}/>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round" style={{transform:open?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
                </div>
                {open&&
                <div style={{position:"relative",paddingLeft:24}}>
                  <div style={{position:"absolute",left:7,top:8,bottom:8,width:1.5,background:`linear-gradient(180deg,${gold},rgba(196,122,46,0.1))`}}/>
                  {timeline.phases.map((p,i)=>(
                    <div key={i} style={{position:"relative",marginBottom:i<timeline.phases.length-1?20:0}}>
                      <div style={{position:"absolute",left:-21,top:2,width:10,height:10,borderRadius:"50%",background:i===timeline.phases.length-1?gold:"#fff",border:`2px solid ${gold}`}}/>
                      <div style={{fontSize:10.5,fontWeight:700,color:gold,marginBottom:4}}>{p.when}{p.date&&<span style={{color:muted,fontWeight:400,marginLeft:6}}>{p.date}</span>}</div>
                      {p.tasks.map((t,j)=><div key={j} style={{fontSize:12,color:muted,lineHeight:1.5,marginBottom:1}}>· {t}</div>)}
                    </div>
                  ))}
                </div>}
              </div>
              );
            })()}
            </React.Fragment>
            );

            const checklistSection=(
            <React.Fragment key="plan-checklist">
            {/* checklist */}
            <div style={{marginBottom:20}}>
              <div onClick={()=>togglePlanSection("checklist")} style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,cursor:"pointer"}}>
                <div style={{width:26,height:26,borderRadius:8,background:`rgba(196,122,46,0.1)`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                </div>
                <span style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",fontFamily:font}}>Checklist</span>
                <div style={{flex:1,height:1,background:`rgba(196,122,46,0.12)`}}/>
                {tasksDone>0&&<span style={{fontSize:11,fontWeight:700,color:gold,flexShrink:0}}>{tasksDone}/{tasksTotal}</span>}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round" style={{transform:planSectionsOpen.checklist?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
              </div>
              {planSectionsOpen.checklist&&<>
              {tasksDone>0&&(
                <div style={{height:4,background:"rgba(196,122,46,0.1)",borderRadius:2,overflow:"hidden",marginBottom:10}}>
                  <div style={{height:"100%",width:`${(tasksDone/tasksTotal)*100}%`,background:`linear-gradient(90deg,${gold},${goldLt})`,borderRadius:2,transition:"width 0.3s"}}/>
                </div>
              )}
              {(occasion.checklist||[]).map((item,i)=>(
                <div key={i} onClick={()=>setChecked(c=>({...c,[i]:!c[i]}))}
                  style={{display:"flex",alignItems:"flex-start",gap:10,padding:"11px 13px",background:checked[i]?"rgba(196,122,46,0.04)":"#fff",borderRadius:10,border:`1.5px solid ${checked[i]?"rgba(196,122,46,0.18)":border}`,marginBottom:5,cursor:"pointer",transition:"all 0.15s",minHeight:44,boxSizing:"border-box"}}>
                  <div style={{width:20,height:20,borderRadius:6,border:`2px solid ${checked[i]?gold:"rgba(196,122,46,0.2)"}`,background:checked[i]?gold:"transparent",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",marginTop:1,transition:"all 0.15s"}}>
                    {checked[i]&&<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                  </div>
                  <span style={{fontSize:12.5,color:checked[i]?"rgba(30,15,0,0.3)":ink,textDecoration:checked[i]?"line-through":"none",lineHeight:1.55,transition:"all 0.15s"}}>{item}</span>
                </div>
              ))}
              </>}
            </div>
            </React.Fragment>
            );

            const equipmentSection=(
            <React.Fragment key="plan-equipment">
            {/* equipment */}
            <div style={{marginBottom:8}}>
              <div onClick={()=>togglePlanSection("equipment")} style={{display:"flex",alignItems:"center",gap:8,marginBottom:12,cursor:"pointer"}}>
                <span style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.14em",fontFamily:font,flex:1}}>What to arrange · {guests} guests</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round" style={{transform:planSectionsOpen.equipment?"rotate(180deg)":"none",transition:"transform 0.2s",flexShrink:0}}><polyline points="6 9 12 15 18 9"/></svg>
              </div>
              {planSectionsOpen.equipment&&equipment.map(({cat,items})=>(
                <div key={cat} style={{marginBottom:12}}>
                  <div style={{fontSize:9.5,fontWeight:700,color:"rgba(196,122,46,0.5)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>{cat}</div>
                  {items.map(({name,qty})=>(
                    <div key={name} style={{display:"flex",justifyContent:"space-between",padding:"8px 12px",background:"#fff",borderRadius:8,marginBottom:4,border:`1px solid rgba(196,122,46,0.08)`}}>
                      <span style={{fontSize:12.5,color:ink}}>{name}</span>
                      <span style={{fontSize:11.5,fontWeight:700,color:gold,flexShrink:0,marginLeft:8}}>{qty}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            </React.Fragment>
            );

            const storyLabels=storyItems.map(s=>s.label);

            return (<>
            {/* ── Full-screen plan story — no header/tabs/bottom-nav, shown first on arrival ── */}
            {planStoryOpen&&createPortal(
              <div style={{position:"fixed",inset:0,zIndex:999999,background:"#FDFAF5",display:"flex",flexDirection:"column",alignItems:"center"}}>
                <div style={{flexShrink:0,width:"100%",maxWidth:1050,padding:"calc(14px + env(safe-area-inset-top,0px)) 24px 10px",display:"flex",flexDirection:"column",gap:10,boxSizing:"border-box"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                    <span style={{fontSize:11,fontWeight:700,color:muted}}>{storyLabels[storyIdx]}</span>
                    <button onClick={()=>setPlanStoryOpen(false)} className="tap-target" style={{width:30,height:30,borderRadius:"50%",border:"1.5px solid rgba(196,122,46,0.2)",background:"#fff",color:muted,fontSize:15,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}} aria-label="Skip to full plan">×</button>
                  </div>
                  <div style={{display:"flex",gap:5}}>
                    {storySlides.map((_,i)=>(
                      <div key={i} style={{flex:1,height:4,borderRadius:2,background:i<=storyIdx?gold:"rgba(196,122,46,0.15)",transition:"background 0.2s"}}/>
                    ))}
                  </div>
                </div>
                <div style={{flex:1,minHeight:0,overflowY:"auto",width:"100%",maxWidth:1050,padding:"4px 24px 90px",boxSizing:"border-box"}}>
                  <AnimatePresence mode="wait" initial={false} custom={storyDirection}>
                    <motion.div key={storyIdx}
                      initial={{opacity:0,x:storyDirection>0?44:-44}}
                      animate={{opacity:1,x:0}}
                      exit={{opacity:0,x:storyDirection>0?-44:44}}
                      transition={{duration:0.3,ease:[0.25,0.46,0.45,0.94]}}>
                      {storySlides[storyIdx]}
                    </motion.div>
                  </AnimatePresence>
                </div>
                {/* Floats over the scrollable slide content as a frosted glass bar — same
                    translucent-blur treatment as an iOS tab bar — instead of a flat strip. */}
                <div style={{position:"absolute",left:0,right:0,bottom:0,display:"flex",justifyContent:"center",background:"rgba(253,250,245,0.72)",backdropFilter:"blur(20px) saturate(180%)",WebkitBackdropFilter:"blur(20px) saturate(180%)",borderTop:"0.5px solid rgba(28,9,0,0.08)",boxSizing:"border-box"}}>
                  <div style={{width:"100%",maxWidth:1050,padding:"12px 24px calc(14px + env(safe-area-inset-bottom,0px))",display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,boxSizing:"border-box"}}>
                    <button onClick={()=>storyIdx>0&&goToStory(storyIdx-1)} disabled={storyIdx===0}
                      style={{padding:"11px 18px",borderRadius:100,border:`1.5px solid ${storyIdx===0?"rgba(28,9,0,0.08)":"rgba(196,122,46,0.3)"}`,background:"#fff",color:storyIdx===0?"rgba(28,9,0,0.2)":gold,fontSize:13,fontWeight:700,cursor:storyIdx===0?"default":"pointer",fontFamily:font}}>
                      ← Back
                    </button>
                    <span style={{fontSize:11,color:muted,fontWeight:600}}>{storyIdx+1} / {storySlides.length}</span>
                    {storyIdx<storySlides.length-1 ? (
                      <button onClick={()=>goToStory(storyIdx+1)}
                        style={{padding:"11px 20px",borderRadius:100,border:"none",background:`linear-gradient(135deg,${gold},${goldLt})`,color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:font}}>
                        Next →
                      </button>
                    ) : (
                      <button onClick={()=>setPlanStoryOpen(false)}
                        style={{padding:"11px 20px",borderRadius:100,border:"none",background:`linear-gradient(135deg,${gold},${goldLt})`,color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:font}}>
                        See full plan →
                      </button>
                    )}
                  </div>
                </div>
              </div>,
              document.body
            )}

            {/* Replay — the story above only auto-opens on arrival, this reopens it later */}
            <button onClick={()=>{setStoryIdx(0);setPlanStoryOpen(true);}}
              style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"12px 16px",marginBottom:16,borderRadius:14,border:`1.5px solid rgba(196,122,46,0.2)`,background:"linear-gradient(145deg,#FFF8EE,#FFFDF7)",cursor:"pointer",fontFamily:font,textAlign:"left"}}>
              <span style={{fontSize:18}}>✦</span>
              <span style={{flex:1}}>
                <div style={{fontSize:12.5,fontWeight:700,color:ink}}>Replay your plan</div>
                <div style={{fontSize:11,color:muted}}>Walk through it again, one page at a time</div>
              </span>
              <span style={{fontSize:13,color:gold,fontWeight:700}}>→</span>
            </button>

            {/* Timeline / Checklist / Equipment — ongoing tools, always visible here (not part of the story) */}
            {timelineSection}
            {checklistSection}
            {equipmentSection}

            </>); })()}

            {/* F. Recommendations — cross-sell only. The summary/conclusion paragraphs and
                the "Make it even better" tips that used to live here both moved to the
                "Tendr wishes you" reveal page (step 7) instead. */}
            {(()=>{
              // ── Things you can add from Tendr — only what isn't already in this plan ──
              const crossSell=[];
              if(gifts.length===0) crossSell.push({label:"Gift Hampers",icon:"🎁",href:"/gifting"});
              if(!inviteType) crossSell.push({label:"Invitations & Stationery",icon:"💌",href:"/stationery"});
              if(selectedActivities.length===0&&customActivities.length===0) crossSell.push({label:"Fun Activities",icon:"🎮",href:"/fun-activities"});
              if(!budget||Number(budget)<=0) crossSell.push({label:"Price Estimator",icon:"💰",onClick:()=>openPriceEstimator({occasion:occasion.name,onFinalise:(avg)=>setBudget(String(avg))})});
              crossSell.push({label:"Event Timeline",icon:"🗓️",href:"/timeline-picker"});
              crossSell.push({label:"Guest List",icon:"👥",href:"/invitation"});

              return(
                <div style={{marginBottom:16,display:"flex",flexDirection:"column",gap:12}}>
                  {/* Cross-sell — things you can add from the platform */}
                  <div style={{padding:"14px 16px",borderRadius:12,background:"#fff",border:`1px solid rgba(196,122,46,0.14)`}}>
                    <div style={{fontSize:10,fontWeight:800,color:gold,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:9}}>You can also add, from Tendr</div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                      {crossSell.map((c,i)=>(
                        <button key={i} onClick={()=>c.onClick?c.onClick():window.open(c.href,"_blank")}
                          style={{display:"flex",alignItems:"center",gap:6,padding:"7px 12px",borderRadius:100,border:"1.5px solid rgba(196,122,46,0.2)",background:"rgba(196,122,46,0.03)",color:ink,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:font}}>
                          <span>{c.icon}</span>{c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* G. Share actions */}
            <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
              <button onClick={async()=>{setDownloading(true);await downloadPlanCard(buildPlanDataForPdf(),occasion.name);setDownloading(false);}} disabled={downloading}
                style={{flex:1,minWidth:120,padding:"12px 14px",borderRadius:12,border:`1px solid rgba(196,122,46,0.25)`,background:"#fff",color:gold,fontSize:12.5,fontWeight:700,cursor:downloading?"wait":"pointer",fontFamily:font,transition:"all 0.2s",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
                {downloading?<><div style={{width:13,height:13,borderRadius:"50%",border:`2px solid rgba(196,122,46,0.2)`,borderTopColor:gold,animation:"spin 0.7s linear infinite"}}/><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>Generating…</>:<><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Download PDF</>}
              </button>
              <button
                onClick={()=>{
                  const msg=buildPlanText(occasion,{guests,date,city,venueType,theme,vendors,vendorPackages,budget,ageGroups,selectedActivities,customActivities,customCatering,customDecor,celebrantName,gifts,giftQuantities,selectedEntryExperiences,ghProducts});
                  const who=celebrantName?`${celebrantName}'s `:"";
                  const shareText=`🎉 ${who}${occasion.name} Plan\n\n${msg}\n\n— Made with Tendr`;
                  window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`,"_blank","noopener");
                }}
                style={{padding:"12px 14px",borderRadius:12,border:"none",background:"#25D366",color:"#fff",fontSize:12.5,fontWeight:700,cursor:"pointer",fontFamily:font,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.553 4.115 1.522 5.845L.057 23.704a.5.5 0 0 0 .614.639l5.975-1.565A11.945 11.945 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.886 0-3.645-.518-5.148-1.418l-.37-.221-3.814.999.998-3.74-.241-.381A9.956 9.956 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
                WhatsApp
              </button>
            </div>

            {/* hub banner */}
            {hub&&(
              <div onClick={()=>navigate(hub)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 18px",background:"linear-gradient(135deg,#1a0a2e,#2d1060)",borderRadius:14,cursor:"pointer",marginBottom:20}}>
                <div>
                  <div style={{fontSize:13,fontWeight:800,color:"#fff"}}>Party day is here? 🎉</div>
                  <div style={{fontSize:11,color:"rgba(167,139,250,0.8)",marginTop:2}}>Games, playlists, bill split & more</div>
                </div>
                <div style={{background:"rgba(124,58,237,0.35)",border:"1px solid rgba(124,58,237,0.5)",borderRadius:9,padding:"7px 13px",flexShrink:0}}>
                  <span style={{fontSize:12,fontWeight:700,color:"#C4B5FD"}}>Open Hub →</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* bottom CTA — floats over the scrollable content as a frosted glass bar (like an
          iOS tab bar: translucent + blurred, content visible scrolling underneath) rather
          than a flat opaque strip. Always visible except step 7 (the "Tendr wishes you"
          reveal page), which has its own embedded Back/See Plan buttons. contentRef below
          carries matching extra bottom padding so its last content never sits under this. */}
      {/* Hidden while the notes modal is open — it used to render on top of/behind this
          same footer (the modal's z-index only wins inside the scrollable content area's
          own stacking context, which the footer sits outside of as a sibling), so the
          modal's own "Continue →" was getting fought over with these same two buttons
          instead of being the one clear action on that step. */}
      {step>0&&step!==7&&!notesPromptOpen&&(
        <div className="od-step-footer" style={{position:"fixed",left:0,right:0,bottom:0,background:"rgba(253,250,245,0.72)",backdropFilter:"blur(20px) saturate(180%)",WebkitBackdropFilter:"blur(20px) saturate(180%)",borderTop:"1px solid rgba(28,9,0,0.12)",boxShadow:"0 -10px 28px rgba(28,9,0,0.10)",padding:"8px 20px calc(8px + env(safe-area-inset-bottom,0px))",zIndex:50}}>
          <div className="od-content-col" style={{margin:"0 auto",display:"flex",gap:8,justifyContent:"space-between",alignItems:"center"}}>
            {step>0&&<button onClick={back} style={{...btnGhost,background:"#fff",boxShadow:"0 2px 8px rgba(28,9,0,0.06)"}}>← Back</button>}
            {step===1&&canNext()?(
              <div className="od-quickplan-ctas">
                <button onClick={()=>{setNotesPromptAction("quickplan");setNotesPromptOpen(true);}} disabled={quickPlanBuilding}
                  style={{padding:"7px 10px",borderRadius:9,border:"none",background:`linear-gradient(135deg,${occAccent},${lightenHex(occAccent,0.25)})`,color:"#fff",fontSize:12,fontWeight:800,cursor:quickPlanBuilding?"not-allowed":"pointer",fontFamily:font,boxShadow:`0 4px 14px ${occAccent}55`,display:"flex",alignItems:"center",justifyContent:"center",gap:5,letterSpacing:"0.01em"}}>
                  ✨ Get My Full Plan Ready
                </button>
                <button onClick={()=>{setNotesPromptAction("stepbystep");setNotesPromptOpen(true);}} disabled={quickPlanBuilding} style={{...btnGhost,width:"100%",background:"#fff",boxShadow:"0 2px 8px rgba(28,9,0,0.06)"}}>Build Step by Step →</button>
              </div>
            ):step<7&&(
              <button onClick={next} disabled={!canNext()} style={btnPrimary}>
                {step===1&&step1Hint()}
                {step===2&&(theme?`Use "${theme.name}" →`:"Skip — no theme →")}
                {step===3&&(vendors.length>0?"Next: Grand Entrance →":"Skip →")}
                {step===4&&(selectedEntryExperiences.length>0?"Next: Entertainment →":"Skip — explore entertainment →")}
                {step===5&&(selectedActivities.length>0?"Next: Gifts →":"Skip — pick gifts →")}
                {step===6&&(gifts.length>0?"Continue →":"Skip — continue →")}
              </button>
            )}
            {step===8&&(
              <button onClick={()=>{ if(token) sendPlanToChat(); else setAuthModalOpen(true); }} style={btnPrimary}>
                Share with Tendr Team →
              </button>
            )}
          </div>
        </div>
      )}
      <AuthModal
        open={authModalOpen}
        onClose={()=>setAuthModalOpen(false)}
        onSuccess={()=>{ setAuthModalOpen(false); sendPlanToChat(); }}
      />
    </div>
  );
}
