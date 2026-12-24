// Shared vocabularies between the Celebration Listing form (hosts) and the
// Brand Registration form (brands) — kept identical on both sides so a
// future matching engine can compare host answers to brand preferences
// directly (e.g. host.city === brand.serviceableLocations) instead of
// reconciling two different sets of strings.
export const CITIES = ["Delhi", "Noida", "Gurgaon", "Ghaziabad", "Greater Noida"];

export const PRODUCT_CATEGORIES = [
  "Snacks", "Chocolates & Confectionery", "Tea & Coffee", "Non-Alcoholic Beverages",
  "Skincare & Personal Care", "Home Fragrances", "Stationery", "Accessories", "Games",
  "Children's Products", "Handmade Products", "Sustainable Products", "Gifting Products",
];

export const AGE_GROUPS = [
  { id: "Toddlers", label: "Toddlers", sub: "0–5 yrs" },
  { id: "Kids", label: "Kids", sub: "6–12 yrs" },
  { id: "Teens", label: "Teens", sub: "13–19 yrs" },
  { id: "Adults", label: "Adults", sub: "20–60 yrs" },
  { id: "Seniors", label: "Seniors", sub: "60+ yrs" },
];

// Brand Connect is complimentary sampling only — no paid party packs.
export const GUEST_RANGES = [
  { id: "1-10", label: "1–10 guests" },
  { id: "11-25", label: "11–25 guests" },
  { id: "26-50", label: "26–50 guests" },
  { id: "51-100", label: "51–100 guests" },
  { id: "100+", label: "100+ guests" },
];
