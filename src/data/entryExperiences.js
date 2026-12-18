// Entry Experiences catalogue — "Make a Grand Entrance" ideas, browsed as an optional
// step between Services and Fun & Entertainment in the occasion planner.
// Cross-occasion concepts (unlike occasions.js's per-occasion arrays), so they live
// here as a flat, occasion-tagged catalogue — same shape convention as ALL_ACTIVITIES
// in OccasionDetail.jsx.

import entryExperienceOccasionCalibration from "./entryExperienceOccasionCalibration.json";

const ENTRY_EXPERIENCES_BASE = [
  {
    id: "ride-on-car",
    title: "Mini Ride-On Car Entrance",
    shortDesc: "The birthday star rolls in behind the wheel of a mini electric car, horn honking, guests cheering them in.",
    howItFeels: "Picture the birthday star behind the wheel, horn honking, as every head turns and the room erupts into cheers and camera flashes. It's pure delight on their face — and the kind of entrance guests talk about for weeks.",
    images: ["https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&q=80"],
    suitableOccasions: ["birthday-party", "first-birthday"],
    ageGroups: ["Toddlers", "Kids"],
    tags: ["fun", "kids", "grand", "photo-moment"],
    budgetLevel: "mid",
    guestRange: [15, 150],
    venueRequirements: [
      "Needs a 15–20 ft clear entry path",
      "Flat ground — not suited to narrow apartment corridors",
      "Works indoor (banquet hall) or outdoor (lawn/farmhouse)",
    ],
    inclusions: ["Decorated mini ride-on car", "Operator/handler", "Entry pathway decor (balloons or petals)", "15-min guided entrance sequence"],
    exclusions: ["Does not include photographer/videographer coverage", "Car does not include a sound system — pair with DJ/speaker for entrance music", "Costume for the child not included"],
    setupDuration: "30–45 min before guest arrival; the entrance itself takes 2–3 min",
    safetyNotes: ["Adult handler walks alongside at all times", "Not recommended on uneven or wet surfaces", "Max rider weight ~25kg — confirm with vendor for older kids"],
    requiredVendorCategories: ["Decorator"],
    pricingComponents: [
      { label: "Car rental + handler", range: "₹4,000–7,000" },
      { label: "Entry pathway decor", range: "₹2,000–4,000" },
    ],
    priceDisplay: "₹6K–11K",
    relatedConcepts: ["balloon-tunnel", "mascot-welcome"],
    availabilityStatus: "available",
  },
  {
    id: "balloon-tunnel",
    title: "Balloon Tunnel Welcome",
    shortDesc: "Guests of honour walk through a glowing arch of balloons as everyone cheers — simple, visual, and unmistakably festive.",
    howItFeels: "Guests step through a glowing corridor of colour, balloons brushing past as the room fills with gasps and applause. It's simple, instantly festive, and every single guest gets their own little moment under the arch.",
    images: ["https://images.unsplash.com/photo-1527490087278-9c75be0b8052?w=800&q=80"],
    suitableOccasions: ["birthday-party", "first-birthday", "baby-shower", "get-together"],
    ageGroups: [],
    tags: ["budget-friendly", "colourful", "photo-moment"],
    budgetLevel: "budget",
    guestRange: [10, 200],
    venueRequirements: ["Needs a doorway or entry point at least 6 ft wide", "Indoor or outdoor", "Tunnel is freestanding — no ceiling anchor needed"],
    inclusions: ["Balloon arch/tunnel in your theme colours", "Setup and takedown", "Touch-up during the event if needed"],
    exclusions: ["Helium top-up for multi-day events not included", "Does not include a red carpet or additional flooring"],
    setupDuration: "45–60 min setup, done before guests arrive",
    safetyNotes: ["Keep clear of open flames or hot lighting fixtures", "Secure base weights if used outdoors in wind"],
    requiredVendorCategories: ["Decorator"],
    pricingComponents: [{ label: "Balloon tunnel (8–10 ft)", range: "₹2,500–5,000" }],
    priceDisplay: "₹2,500–5,000",
    relatedConcepts: ["red-carpet-spotlight", "floral-walkway"],
    availabilityStatus: "available",
  },
  {
    id: "red-carpet-spotlight",
    title: "Red Carpet & Spotlight Entrance",
    shortDesc: "A rolled-out red carpet and a single spotlight turn an ordinary doorway into a celebrity moment the whole room remembers.",
    howItFeels: "The moment the spotlight hits, the room quiets and every eye follows them down the carpet — a few unhurried steps that feel like a celebrity arrival. It's elegant, a little dramatic, and makes even a simple hall feel like an event.",
    images: ["https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&q=80"],
    suitableOccasions: ["anniversary", "office-party", "birthday-party", "retirement"],
    ageGroups: [],
    tags: ["grand", "elegant", "photo-moment"],
    budgetLevel: "mid",
    guestRange: [20, 300],
    venueRequirements: ["Needs a 15–25 ft straight walkway", "Works best indoor or under a covered outdoor area", "Requires a power point nearby for the spotlight"],
    inclusions: ["Red carpet runner", "Spotlight with operator", "Rope/stanchion lane markers"],
    exclusions: ["Does not include a photographer to capture the walk", "Carpet colour limited to red unless a custom colour is requested"],
    setupDuration: "30 min setup",
    safetyNotes: ["Tape down carpet edges to prevent trips", "Keep spotlight cabling routed away from the walking path"],
    requiredVendorCategories: ["Decorator", "Lighting Setup"],
    pricingComponents: [
      { label: "Red carpet (20 ft)", range: "₹1,500–3,000" },
      { label: "Spotlight + operator", range: "₹3,000–6,000" },
    ],
    priceDisplay: "₹4,500–9,000",
    relatedConcepts: ["name-message-reveal", "balloon-tunnel"],
    availabilityStatus: "available",
  },
  {
    id: "floral-walkway",
    title: "Floral Walkway",
    shortDesc: "Petals, garlands and floral arches line the path in — elegant, fragrant, and a favourite for traditional and outdoor setups.",
    howItFeels: "Petals underfoot and garlands overhead turn an ordinary path into something guests slow down to notice — a soft, fragrant welcome that photographs beautifully and sets a calm, elegant tone before the evening even properly begins.",
    images: ["https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=800&q=80"],
    suitableOccasions: ["housewarming", "naming-ceremony", "anniversary"],
    ageGroups: [],
    tags: ["traditional", "elegant", "floral"],
    budgetLevel: "mid",
    guestRange: [15, 250],
    venueRequirements: ["Best suited to outdoor lawns or open-air entrances", "Needs a defined walkway at least 10 ft long"],
    inclusions: ["Fresh flower petals or garland lining", "2–4 floral arch points along the path", "Setup and freshness touch-up before the event"],
    exclusions: ["Flowers are seasonal — exact varieties depend on availability", "Does not include indoor air-conditioning considerations for flower longevity"],
    setupDuration: "60–90 min, same-day setup since flowers are fresh-cut",
    safetyNotes: ["Petals can make flooring slippery when crushed — ask for a quick sweep station nearby"],
    requiredVendorCategories: ["Decorator", "Florist"],
    pricingComponents: [{ label: "Floral walkway + 2 arches", range: "₹5,000–10,000" }],
    priceDisplay: "₹5K–10K",
    relatedConcepts: ["traditional-welcome", "red-carpet-spotlight"],
    availabilityStatus: "available",
  },
  {
    id: "name-message-reveal",
    title: "Name & Message Reveal",
    shortDesc: "A backdrop or banner unveils the celebrant's name or a surprise message right as they step in — a 30-second moment that photographs perfectly.",
    howItFeels: "A hush falls as the backdrop drops away to reveal their name in lights — a 30-second moment of pure surprise that guests instinctively reach for their phones to capture. Quick to set up, impossible to forget.",
    images: ["https://images.unsplash.com/photo-1527529482837-4698179dc6ce?w=800&q=80"],
    suitableOccasions: ["birthday-party", "first-birthday", "retirement", "graduation", "farewell"],
    ageGroups: [],
    tags: ["budget-friendly", "photo-moment", "personalised"],
    budgetLevel: "budget",
    guestRange: [10, 150],
    venueRequirements: ["Needs a flat wall or stand for the banner/backdrop", "Indoor or outdoor"],
    inclusions: ["Custom-printed name/message banner or backdrop", "Mounting/stand setup"],
    exclusions: ["Reveal mechanism (curtain pull, confetti pop) is a paid add-on, not automatically included"],
    setupDuration: "20–30 min setup",
    safetyNotes: ["Secure banner stands against tipping if placed near a walkway"],
    requiredVendorCategories: ["Decorator"],
    pricingComponents: [{ label: "Custom banner/backdrop + stand", range: "₹1,500–3,500" }],
    priceDisplay: "₹1,500–3,500",
    relatedConcepts: ["memory-tunnel", "family-photo-reveal"],
    availabilityStatus: "available",
  },
  {
    id: "memory-tunnel",
    title: "Memory Tunnel",
    shortDesc: "Walk the celebrant through a corridor lined with photos from their journey — childhood shots, career milestones, old friends — before the big reveal at the end.",
    howItFeels: "They walk slowly through a softly lit corridor of their own photographs — childhood, friendships, milestones — each one pulling a smile or a laugh from the crowd following behind, building to a reveal that often brings a tear or two by the end.",
    images: ["https://images.unsplash.com/photo-1527179695533-be44522ac7a1?w=800&q=80"],
    suitableOccasions: ["retirement", "farewell", "anniversary", "graduation"],
    ageGroups: [],
    tags: ["emotional", "personalised", "photo-moment"],
    budgetLevel: "mid",
    guestRange: [15, 120],
    venueRequirements: ["Needs a corridor or defined walking path at least 12 ft long", "Works best indoor for controlled lighting"],
    inclusions: ["Printed photo panels or hanging frames along the walk", "Fairy-light or uplighting accents", "Setup and takedown"],
    exclusions: ["Photo sourcing/printing from your own collection is your responsibility unless a print package is added"],
    setupDuration: "60 min setup",
    safetyNotes: ["Keep walkway lighting bright enough to avoid trips despite the moodier ambience"],
    requiredVendorCategories: ["Decorator", "Photographer"],
    pricingComponents: [
      { label: "Tunnel structure + lighting", range: "₹4,000–8,000" },
      { label: "Photo printing (per 20 prints)", range: "₹1,000–2,000" },
    ],
    priceDisplay: "₹5K–10K",
    relatedConcepts: ["family-photo-reveal", "name-message-reveal"],
    availabilityStatus: "available",
  },
  {
    id: "family-photo-reveal",
    title: "Family Photo-Reveal Entrance",
    shortDesc: "The celebrant enters through a wall or curtain of their own family photos — warm, personal, and a guaranteed emotional moment.",
    howItFeels: "They step through a wall built entirely of their own family photographs — faces they know lit from within, a genuinely emotional first few seconds before the applause even starts. Quiet, personal, and unlike anything a rented backdrop can offer.",
    images: ["https://images.unsplash.com/photo-1511895426328-dc8714191300?w=800&q=80"],
    suitableOccasions: ["anniversary", "naming-ceremony", "retirement", "housewarming"],
    ageGroups: [],
    tags: ["emotional", "personalised"],
    budgetLevel: "mid",
    guestRange: [10, 100],
    venueRequirements: ["Needs a wall or frame structure at the entry point", "Indoor recommended for print longevity"],
    inclusions: ["Photo wall or curtain-of-photos setup", "Mounting hardware", "Takedown after the event"],
    exclusions: ["Photo selection, sourcing and printing are not included unless a print package is added"],
    setupDuration: "45–60 min setup",
    safetyNotes: [],
    requiredVendorCategories: ["Decorator", "Photographer"],
    pricingComponents: [{ label: "Photo wall structure + mounting", range: "₹3,500–7,000" }],
    priceDisplay: "₹3,500–7,000",
    relatedConcepts: ["memory-tunnel", "name-message-reveal"],
    availabilityStatus: "available",
  },
  {
    id: "mascot-welcome",
    title: "Mascot Welcome",
    shortDesc: "A costumed mascot — a favourite cartoon character, animal, or theme figure — greets guests at the door and poses for photos as they arrive.",
    howItFeels: "A beloved character is waiting right at the door, arms open for photos — the kind of surprise that makes kids squeal and adults reach for their cameras before they've even taken their shoes off.",
    images: ["https://images.unsplash.com/photo-1533777324565-a040eb52facd?w=800&q=80"],
    suitableOccasions: ["birthday-party", "first-birthday"],
    ageGroups: ["Toddlers", "Kids"],
    tags: ["fun", "kids", "photo-moment"],
    budgetLevel: "mid",
    guestRange: [10, 150],
    venueRequirements: ["Needs space near the entrance for the mascot to stand and pose", "A quiet changing area for the performer before/after"],
    inclusions: ["Costumed mascot performer for the welcome window (typically 1 hour)", "Photo-ready posing at the entrance"],
    exclusions: ["Specific licensed characters may not be available — vendor will confirm look-alike options", "Does not include full-event roaming unless upgraded"],
    setupDuration: "15 min arrival + costuming",
    safetyNotes: ["Costumes can be warm — performer will need short breaks for events over 2 hours", "Keep young children's comfort in mind; some toddlers find mascots startling"],
    requiredVendorCategories: ["Entertainer"],
    pricingComponents: [{ label: "Mascot performer (1 hr)", range: "₹3,500–6,500" }],
    priceDisplay: "₹3,500–6,500",
    relatedConcepts: ["ride-on-car", "balloon-tunnel"],
    availabilityStatus: "available",
  },
  {
    id: "traditional-welcome",
    title: "Traditional Festive Welcome",
    shortDesc: "Dhol beats, flower showers, aarti and tilak at the door — a classic, high-energy Indian welcome that sets the tone instantly.",
    howItFeels: "Dhol beats hit the moment they step out of the car, flower petals rain down, and the aarti thali comes out before they've crossed the threshold — loud, joyful, and unmistakably festive from the very first second.",
    images: ["https://images.unsplash.com/photo-1583939003579-730e3918a45a?w=800&q=80"],
    suitableOccasions: ["naming-ceremony", "housewarming", "diwali-party", "navratri-garba"],
    ageGroups: [],
    tags: ["traditional", "grand", "festive"],
    budgetLevel: "mid",
    guestRange: [20, 300],
    venueRequirements: ["Needs an open entry area for the dhol performer and flower shower", "Works best outdoor or in a large indoor entrance hall"],
    inclusions: ["Dhol player(s) for the welcome window", "Flower petal shower at the door", "Aarti thali and tilak setup"],
    exclusions: ["Does not include the priest/pandit for any religious ceremony beyond the welcome tilak"],
    setupDuration: "Performer arrives 15 min early; welcome sequence itself runs 10–15 min per guest wave",
    safetyNotes: ["Dhol is loud at close range — keep very young children at a comfortable distance"],
    requiredVendorCategories: ["Decorator", "Entertainer"],
    pricingComponents: [
      { label: "Dhol player(s)", range: "₹4,000–8,000" },
      { label: "Flower shower + aarti setup", range: "₹1,500–3,000" },
    ],
    priceDisplay: "₹5,500–11,000",
    relatedConcepts: ["floral-walkway", "red-carpet-spotlight"],
    availabilityStatus: "available",
  },
  {
    id: "corporate-team-entrance",
    title: "Corporate Team Entrance",
    shortDesc: "A branded step-and-repeat backdrop, name badges and a welcome desk greet each team member by name — polished and on-brand from the first minute.",
    howItFeels: "Each team member is greeted by name at a branded welcome desk, with a polished step-and-repeat backdrop waiting for that first photo-worthy moment — professional, organised, and it sets a sharp tone the instant people walk in.",
    images: ["https://images.unsplash.com/photo-1540317580384-e5d43616b9aa?w=800&q=80"],
    suitableOccasions: ["office-party"],
    ageGroups: [],
    tags: ["corporate", "branded", "photo-moment"],
    budgetLevel: "budget",
    guestRange: [20, 300],
    venueRequirements: ["Needs a welcome-desk area near the entrance", "A flat wall or stand space for the branded backdrop"],
    inclusions: ["Branded step-and-repeat backdrop", "Welcome desk with printed name badges", "Backdrop setup and takedown"],
    exclusions: ["Branding/logo design is not included — artwork must be supplied", "Badge printing beyond the confirmed headcount is charged extra"],
    setupDuration: "45 min setup before doors open",
    safetyNotes: [],
    requiredVendorCategories: ["Decorator"],
    pricingComponents: [
      { label: "Branded backdrop + stand", range: "₹3,000–6,000" },
      { label: "Welcome desk + name badges", range: "₹1,500–3,000" },
    ],
    priceDisplay: "₹4,500–9,000",
    relatedConcepts: ["red-carpet-spotlight", "name-message-reveal"],
    availabilityStatus: "available",
  },
];

// Real Delhi NCR vendor/event evidence (Tendr_Grand_Entrance_Occasion_Fit_Delhi_NCR.pdf,
// merged 2026-12-18) — additive on top of each entry's hand-picked suitableOccasions
// above, never a replacement: an occasion already hand-picked stays even if this
// research pass didn't re-confirm it, and every High/Medium-confirmed pair not already
// hand-picked gets added, with zero code changes needed if a future pass extends
// entryExperienceOccasionCalibration.json.
export const ENTRY_EXPERIENCES = ENTRY_EXPERIENCES_BASE.map((e) => {
  const researched = Object.keys(entryExperienceOccasionCalibration[e.id] || {});
  return researched.length
    ? { ...e, suitableOccasions: [...new Set([...e.suitableOccasions, ...researched])] }
    : e;
});

export function getEntryExperienceById(id) {
  return ENTRY_EXPERIENCES.find((e) => e.id === id) || null;
}

// A representative emoji per entry experience — used in place of the stock photos that
// used to illustrate each card/detail-drawer. Keyed by id first (precise, since there are
// only 10 of these), falling back to a tag-based guess for anything added later.
const ENTRY_ID_EMOJI = {
  "ride-on-car": "🚗",
  "balloon-tunnel": "🎈",
  "red-carpet-spotlight": "🌟",
  "floral-walkway": "🌸",
  "name-message-reveal": "🪧",
  "memory-tunnel": "🖼️",
  "family-photo-reveal": "👨‍👩‍👧",
  "mascot-welcome": "🧸",
  "traditional-welcome": "🪔",
  "corporate-team-entrance": "🏢",
};
export function entryEmoji(idOrEntry) {
  const id = typeof idOrEntry === "string" ? idOrEntry : idOrEntry?.id;
  if (id && ENTRY_ID_EMOJI[id]) return ENTRY_ID_EMOJI[id];
  const tags = (typeof idOrEntry === "object" && idOrEntry?.tags) || [];
  const t = tags.join(" ").toLowerCase();
  if (t.includes("traditional") || t.includes("festive")) return "🪔";
  if (t.includes("emotional") || t.includes("personalised")) return "💝";
  if (t.includes("grand") || t.includes("elegant")) return "🌟";
  if (t.includes("fun") || t.includes("kids")) return "🎉";
  if (t.includes("corporate") || t.includes("branded")) return "🏢";
  return "🚪";
}
