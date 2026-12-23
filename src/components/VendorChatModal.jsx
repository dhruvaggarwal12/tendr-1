import React, { useState, useEffect, useRef, useCallback } from "react";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { useSelector, useDispatch } from "react-redux";
import DecorAnalyzer from "./DecorAnalyzer";
import router from "../router";
import { io } from "socket.io-client";
import { getBotFlow, BOT_FLOWS, ADDRESS_STEP, OTHER_OPTION, CHAT_PACKAGES, buildSummaryMessage } from "../utils/chatbot";
import { addVendorToCompare, setFinalisedVendor, clearFinalisedVendor } from "../redux/listingFiltersSlice";
import { saveVendorTiming } from "../redux/eventPlanningSlice";
import { getVendorAvailability, holdVendorSlot } from "../apis/vendorApi";
import { useChatOverlay } from "../context/ChatContext";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";

// ── Caterer menu: dishes per cuisine per course ───────────────────────────────
const CATERER_DISHES = {
  "North Indian": {
    Starters: ["Paneer Tikka","Hara Bhara Kebab","Veg Seekh Kebab","Dahi Ke Sholay","Aloo Tikki","Veg Shammi Kebab","Dal Makhani Tikki"],
    Mains:    ["Dal Makhani","Paneer Butter Masala","Shahi Paneer","Palak Paneer","Kadhai Paneer","Matar Paneer","Mixed Veg","Aloo Jeera","Navratan Korma"],
    Breads:   ["Butter Naan","Tandoori Roti","Laccha Paratha","Kulcha","Puri","Missi Roti"],
    Rice:     ["Steamed Rice","Jeera Rice","Veg Biryani","Veg Pulao","Matar Pulao"],
    Desserts: ["Gulab Jamun","Gajar Ka Halwa","Kheer","Jalebi","Rasgulla","Rasmalai","Halwa"],
    Beverages:["Sweet Lassi","Salted Lassi","Buttermilk","Sharbat"],
  },
  "South Indian": {
    Starters: ["Medu Vada","Rava Idli","Mini Dosa","Veg Cutlet","Paniyaram","Uttapam"],
    Mains:    ["Sambar","Rasam","Avial","Kootu","Pulissery","Kerala Veg Curry","Chettinad Masala"],
    Breads:   ["Appam","Kerala Parotta","Idiyappam","Poori"],
    Rice:     ["Steamed Rice","Tamarind Rice","Lemon Rice","Curd Rice","Bisi Bele Bath"],
    Desserts: ["Payasam","Kesari","Pongal","Banana Halwa"],
    Beverages:["Filter Coffee","Tender Coconut Water","Buttermilk"],
  },
  "Punjabi": {
    Starters: ["Paneer Pakoda","Amritsari Aloo","Makki Roti Bites","Veg Tikka","Chole Tikki"],
    Mains:    ["Sarson Da Saag","Chole Masala","Rajma Masala","Paneer Bhurji","Kadhi Pakoda","Dal Tadka"],
    Breads:   ["Makki Di Roti","Butter Naan","Tandoori Paratha","Kulcha"],
    Rice:     ["Jeera Rice","Veg Pulao","Veg Biryani"],
    Desserts: ["Phirni","Pinni","Gajrela","Moong Dal Halwa"],
    Beverages:["Mango Lassi","Sweet Lassi","Chaas"],
  },
  "Snacks": {
    Starters: ["Pani Puri","Bhel Puri","Sev Puri","Dahi Puri","Samosa","Kachori","Vada Pav","Pav Bhaji","Dahi Vada"],
    Mains:    [],
    Breads:   [],
    Rice:     [],
    Desserts: ["Rabri Falooda","Kulfi","Chaat Papdi"],
    Beverages:["Masala Chai","Cold Coffee","Nimbu Pani"],
  },
  "Chinese Starters": {
    Starters: ["Veg Manchurian","Chilli Paneer","Veg Spring Roll","Crispy Corn","Chilli Mushroom","Veg Dimsums","Honey Chilli Potatoes","Chilli Baby Corn"],
    Mains:    ["Hakka Noodles","Veg Fried Rice","Manchow Soup","Sweet Corn Soup","Hot & Sour Soup"],
    Breads:   [],
    Rice:     ["Veg Fried Rice","Schezwan Fried Rice","Burnt Garlic Fried Rice"],
    Desserts: ["Toffee Banana","Date Pancake"],
    Beverages:["Virgin Mojito","Lemonade"],
  },
  "Desserts": {
    Starters: [],
    Mains:    [],
    Breads:   [],
    Rice:     [],
    Desserts: ["Gulab Jamun","Rasgulla","Rasmalai","Kheer","Gajar Halwa","Jalebi","Rabri","Kulfi","Phirni","Halwa","Fruit Custard","Ice Cream","Brownie","Pastry"],
    Beverages:["Sharbat","Mocktail","Fruit Punch"],
  },
  "Italian": {
    Starters: ["Bruschetta","Garlic Bread","Caprese Salad","Stuffed Mushrooms","Tomato Soup"],
    Mains:    ["Pasta Arrabbiata","Pasta Alfredo","Penne Pesto","Veg Pizza","Veg Lasagna","Risotto"],
    Breads:   ["Focaccia","Garlic Baguette","Ciabatta"],
    Rice:     ["Risotto","Veg Pilaf"],
    Desserts: ["Tiramisu","Panna Cotta","Gelato","Chocolate Mousse"],
    Beverages:["Lemonade","Iced Tea","Sparkling Water"],
  },
  "Sweets": {
    Starters: [],
    Mains:    [],
    Breads:   [],
    Rice:     [],
    Desserts: ["Gulab Jamun","Rasgulla","Rasmalai","Kheer","Gajar Ka Halwa","Jalebi","Rabri","Kulfi","Phirni","Moong Dal Halwa","Pinni","Peda","Motichoor Ladoo","Kaju Barfi","Besan Barfi","Coconut Barfi","Sooji Halwa","Fruit Custard","Rabri Falooda","Shahi Tukda","Malpua","Imarti","Gajrela"],
    Beverages:["Sharbat","Rose Milk","Thandai","Rabri Lassi","Badam Milk"],
  },
  "Mughlai": {
    Starters: ["Galouti Kebab","Kakori Kebab","Shammi Kebab","Paneer Galouti","Malai Tikka","Shikampuri Kebab"],
    Mains:    ["Shahi Korma","Mughlai Paneer","Navratan Korma","Mutton Rogan Josh","Chicken Korma","Nihari"],
    Breads:   ["Rumali Roti","Sheermal","Warqi Paratha","Taftan"],
    Rice:     ["Lucknowi Dum Biryani","Chicken Biryani","Mutton Biryani","Paneer Biryani"],
    Desserts: ["Shahi Tukda","Phirni","Kulfi","Sewai","Zarda"],
    Beverages:["Sherbet","Thandai","Lassi"],
  },
  "Rajasthani": {
    Starters: ["Mirchi Vada","Pyaz Ki Kachori","Dal Baati","Mathri","Moong Dal Pakoda"],
    Mains:    ["Dal Baati Churma","Gatte Ki Sabzi","Ker Sangri","Panchmel Dal","Dahi Ke Aloo","Papad Ki Sabzi"],
    Breads:   ["Baati","Missi Roti","Khoba Roti"],
    Rice:     ["Jeera Rice","Veg Pulao"],
    Desserts: ["Ghewar","Malpua","Moong Dal Halwa","Besan Ladoo","Kalakand"],
    Beverages:["Chaas","Lassi","Jaljeera"],
  },
  "Indo-Chinese": {
    Starters: ["Chilli Paneer Dry","Veg Manchurian Dry","Crispy Corn","Gobi Manchurian","Spring Rolls","Veg Momos","Chilli Mushroom","Honey Chilli Potatoes"],
    Mains:    ["Veg in Hot Garlic Sauce","Kung Pao Paneer","Stir Fry Veggies","Tofu in Black Bean Sauce"],
    Breads:   [],
    Rice:     ["Veg Fried Rice","Schezwan Fried Rice","Burnt Garlic Rice","Hakka Noodles","Schezwan Noodles"],
    Desserts: ["Toffee Banana","Date Pancake"],
    Beverages:["Virgin Mojito","Lemonade","Iced Tea"],
  },
  "Tandoor & BBQ": {
    Starters: ["Paneer Tikka","Hara Bhara Kebab","Stuffed Capsicum","Mushroom Tikka","Malai Broccoli","Tandoori Gobhi","Soya Chaap","Chicken Tikka","Chicken Malai Tikka","Chicken Seekh Kebab","Mutton Seekh Kebab","Fish Tikka"],
    Mains:    ["BBQ Paneer","Grilled Vegetables","BBQ Mushroom","Grilled Corn"],
    Breads:   ["Tandoori Roti","Masala Roti"],
    Rice:     [],
    Desserts: [],
    Beverages:["Mint Lemonade","Jaljeera"],
  },
  "Jain Special": {
    Starters: ["Jain Paneer Tikka","Jain Corn Tikki","Jain Dhokla","Jain Khandvi","Jain Sev Puri"],
    Mains:    ["Jain Dal Makhani","Jain Shahi Paneer","Jain Chole","Jain Mix Veg","Jain Kadhai Paneer","Jain Lauki Subzi","Jain Kadhi"],
    Breads:   ["Plain Naan","Roti","Phulka","Puri"],
    Rice:     ["Jain Jeera Rice","Jain Pulao","Jain Khichdi"],
    Desserts: ["Jain Gulab Jamun","Jain Kheer","Jain Halwa","Jain Ladoo","Jain Shrikhand"],
    Beverages:["Chaas","Nimbu Pani","Rose Sharbat"],
  },
  "Other": {
    Starters: ["Veg Appetizer Platter","Seasonal Starters"],
    Mains:    ["Chef Special","Seasonal Main Course"],
    Breads:   ["Assorted Breads"],
    Rice:     ["Steamed Rice","Special Rice"],
    Desserts: ["Chef Special Dessert"],
    Beverages:["Seasonal Beverages"],
  },
};

const PACKAGE_LIMITS = {
  Basic:    { Starters: 2, Mains: 1, Breads: 1, Rice: 1, Desserts: 1, Beverages: 0 },
  Standard: { Starters: 3, Mains: 2, Breads: 2, Rice: 1, Desserts: 2, Beverages: 1 },
  Premium:  { Starters: 99, Mains: 99, Breads: 99, Rice: 99, Desserts: 99, Beverages: 99 },
  Free:     { Starters: 99, Mains: 99, Breads: 99, Rice: 99, Desserts: 99, Beverages: 99 },
};

const COURSE_ICONS = { Starters: "🥗", Mains: "🍛", Breads: "🫓", Rice: "🍚", Desserts: "🍮", Beverages: "🥤" };

const TENDR_TEAM_QA = [
  { q: "Can you help me find a vendor within my budget?", a: "Of course! 🎯 Share your budget and what service you need (caterer, decorator, DJ, photographer) and we'll shortlist the best options within 2 hours. We also have vetted vendors not publicly listed who may be a great fit." },
  { q: "How quickly can a vendor be confirmed?", a: "Most vendors confirm within 2–4 hours of your enquiry. For urgent bookings (event within 3 days), just mention it and we'll fast-track it for you. ⚡" },
  { q: "Is the vendor available on my date?", a: "Share your event date and location — we'll check availability across our full network and suggest the best options right away, including alternatives if your preferred vendor is booked." },
  { q: "I didn't like any listed vendors — what now?", a: "No problem! We have an extended network of vetted vendors beyond what's publicly listed. Tell us exactly what you're looking for — style, budget, location — and we'll personally source the right match. 🤝" },
  { q: "Can vendors travel outside Delhi NCR?", a: "Some do! Photographers and DJs often travel pan-India (travel charges apply). Caterers and decorators are usually NCR-based. Tell us your exact location and we'll confirm availability." },
  { q: "Can I get a bundled quote for multiple vendors?", a: "Absolutely! Booking multiple vendors through Tendr often gets you a combined discount. Let us know which categories you need and we'll put together a bundled package quote. 💰" },
  { q: "What's the cancellation policy?", a: "Policies vary by vendor — we'll always share the exact terms before you pay. Generally: >7 days notice = full or partial refund. We'll be transparent upfront so there are no surprises. 🔒" },
  { q: "How does payment work?", a: "You only pay after chatting with the vendor, reviewing the full price breakdown, and confirming everything. We never charge before you're satisfied with the quote. Your payment is fully secure. ✅" },
];

// ── Customer interactive menu card ────────────────────────────────────────────
function MenuSelectCard({ payload, onSend }) {
  const { vendorName, pkg, dishes } = payload;
  const limits = PACKAGE_LIMITS[pkg] || PACKAGE_LIMITS.Free;
  const [selected, setSelected] = useState({});
  const [sent, setSent] = useState(false);

  const toggle = (course, dish) => {
    setSelected(prev => {
      const cur = prev[course] || [];
      if (cur.includes(dish)) return { ...prev, [course]: cur.filter(d => d !== dish) };
      if (cur.length >= (limits[course] ?? 99)) return prev; // at limit
      return { ...prev, [course]: [...cur, dish] };
    });
  };

  const handleSend = () => {
    const lines = [`My Menu Selection — ${pkg} Package\n`];
    Object.entries(selected).forEach(([course, dishes]) => {
      if (dishes.length) lines.push(`${COURSE_ICONS[course] || "•"} ${course}:\n${dishes.map(d => `  • ${d}`).join("\n")}`);
    });
    if (lines.length === 1) return;
    onSend(lines.join("\n"));
    setSent(true);
  };

  if (sent) return <span style={{ color: "#15803d", fontWeight: 600 }}>✓ Menu selection sent!</span>;

  const coursesWithDishes = Object.entries(dishes).filter(([, d]) => d.length > 0);

  return (
    <div style={{ border: "1.5px solid rgba(196,122,46,0.25)", borderRadius: 12, overflow: "hidden", maxWidth: 340, fontFamily: font }}>
      <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "10px 14px" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>📋 Menu from {vendorName}</div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>
          Package: <span style={{ color: "#CCAB4A", fontWeight: 700 }}>{pkg}</span>
          {pkg !== "Free" && " · select per course below"}
        </div>
      </div>
      <div style={{ padding: "10px 12px", background: "#FFFCF7", maxHeight: 360, overflowY: "auto" }}>
        {coursesWithDishes.map(([course, courseDishes]) => {
          const limit = limits[course] ?? 99;
          const selCount = (selected[course] || []).length;
          return (
            <div key={course} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E" }}>{COURSE_ICONS[course]} {course}</span>
                {pkg !== "Free" && <span style={{ fontSize: 10, color: selCount >= limit ? "#ef4444" : "rgba(107, 58, 31, 0.7)" }}>
                  {selCount}/{limit === 99 ? "∞" : limit} selected
                </span>}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {courseDishes.map(dish => {
                  const isSel = (selected[course] || []).includes(dish);
                  const atLimit = selCount >= limit && !isSel;
                  return (
                    <button key={dish} onClick={() => !atLimit && toggle(course, dish)}
                      className="vcm-dish-pill"
                      style={{ padding: "5px 12px", borderRadius: 20, fontSize: 11, fontWeight: isSel ? 700 : 500, cursor: atLimit ? "not-allowed" : "pointer", fontFamily: font, border: `1.5px solid ${isSel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: isSel ? "rgba(196,122,46,0.12)" : "#fff", color: isSel ? "#C47A2E" : atLimit ? "#ccc" : "#2C1A0E", transition: "all 0.12s" }}>
                      {isSel && "✓ "}{dish}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ padding: "8px 12px", borderTop: "1px solid rgba(196,122,46,0.1)", background: "#FFFCF7" }}>
        <button onClick={handleSend}
          style={{ width: "100%", padding: "9px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 3px 10px rgba(196,122,46,0.3)" }}>
          Send My Selection →
        </button>
      </div>
    </div>
  );
}

const ALL_MENU_CUISINES = ["North Indian","South Indian","Snacks","Chinese Starters","Punjabi","Sweets","Italian"];

// ── Full menu card (cuisine tabs + dish picker + plates step) ─────────────────
function FullMenuCard({ payload, onSend }) {
  const { pkg, cuisines = ALL_MENU_CUISINES } = payload;
  const limits = PACKAGE_LIMITS[pkg] || PACKAGE_LIMITS.Free;

  const [activeCuisine, setActiveCuisine] = React.useState(cuisines[0] || "North Indian");
  const [selected, setSelected] = React.useState({}); // { dishName: { course, cuisine } }
  const [step, setStep] = React.useState("select");    // "select" | "plates"
  const [plates, setPlates] = React.useState(1);       // single count for all dishes
  const [sent, setSent] = React.useState(false);

  const countByCourse = React.useMemo(() => {
    const c = {};
    Object.values(selected).forEach(({ course }) => { c[course] = (c[course] || 0) + 1; });
    return c;
  }, [selected]);

  const totalSelected = Object.keys(selected).length;

  const toggleDish = (dish, course) => {
    setSelected(prev => {
      if (prev[dish]) { const next = { ...prev }; delete next[dish]; return next; }
      const limit = limits[course] ?? 99;
      if ((countByCourse[course] || 0) >= limit) return prev;
      return { ...prev, [dish]: { course, cuisine: activeCuisine } };
    });
  };

  const handleConfirmSelection = () => {
    if (totalSelected === 0) return;
    setStep("plates");
  };

  const handleSend = () => {
    const byCuisine = {};
    Object.entries(selected).forEach(([dish, { course, cuisine }]) => {
      if (!byCuisine[cuisine]) byCuisine[cuisine] = {};
      if (!byCuisine[cuisine][course]) byCuisine[cuisine][course] = [];
      byCuisine[cuisine][course].push(dish);
    });
    const lines = [`🍽️ My Menu Selection${pkg !== "Free" ? ` — ${pkg} Package` : ""} · ${plates} plates each\n`];
    Object.entries(byCuisine).forEach(([cuisine, courses]) => {
      lines.push(`\n${cuisine}:`);
      Object.entries(courses).forEach(([course, dishes]) => {
        const label = cuisine === "Sweets" && course === "Desserts" ? "Sweets" : course;
        lines.push(`  ${COURSE_ICONS[course] || "•"} ${label}:`);
        dishes.forEach(d => lines.push(`    • ${d}`));
      });
    });
    onSend(lines.join("\n"));
    setSent(true);
  };

  if (sent) return (
    <div style={{ padding: "10px 14px", color: "#15803d", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
      ✅ Menu selection sent!
    </div>
  );

  // ── Plates step ──
  if (step === "plates") {
    const selEntries = Object.entries(selected);
    return (
      <div style={{ border: "1.5px solid rgba(196,122,46,0.25)", borderRadius: 12, overflow: "hidden", maxWidth: 340, fontFamily: font }}>
        <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "10px 14px" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>🍽️ Number of Plates</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", marginTop: 2 }}>Same count for all {totalSelected} selected dishes</div>
        </div>
        <div style={{ padding: "18px 16px", background: "#FFFCF7" }}>
          {/* Single plate counter */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20, marginBottom: 16 }}>
            <button onClick={() => setPlates(p => Math.max(1, p - 1))}
              style={{ width: 40, height: 40, borderRadius: "50%", border: "2px solid rgba(196,122,46,0.4)", background: "#fff", color: "#C47A2E", fontSize: 22, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>−</button>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 42, fontWeight: 900, color: "#2C1A0E", lineHeight: 1 }}>{plates}</div>
              <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 3 }}>plates each</div>
            </div>
            <button onClick={() => setPlates(p => p + 1)}
              style={{ width: 40, height: 40, borderRadius: "50%", border: "2px solid rgba(196,122,46,0.4)", background: "#fff", color: "#C47A2E", fontSize: 22, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>+</button>
          </div>
          {/* Selected dishes summary */}
          <div style={{ background: "rgba(196,122,46,0.06)", borderRadius: 8, padding: "8px 10px", maxHeight: 160, overflowY: "auto" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>{totalSelected} dishes selected</div>
            {selEntries.map(([dish, { cuisine }]) => (
              <div key={dish} style={{ fontSize: 11, color: "#2C1A0E", padding: "2px 0", display: "flex", gap: 6, alignItems: "center" }}>
                <span style={{ color: "#C47A2E", fontWeight: 700 }}>•</span>
                <span style={{ fontWeight: 600 }}>{dish}</span>
                <span style={{ color: "rgba(107, 58, 31, 0.7)", fontSize: 10 }}>({cuisine})</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ padding: "8px 12px", borderTop: "1px solid rgba(196,122,46,0.1)", background: "#FFFCF7", display: "flex", gap: 8 }}>
          <button onClick={() => setStep("select")}
            style={{ flex: 1, padding: "9px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>← Back</button>
          <button onClick={handleSend}
            style={{ flex: 2, padding: "9px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.3)" }}>Send My Order →</button>
        </div>
      </div>
    );
  }

  // ── Dish selection step ──
  const currentDishes = CATERER_DISHES[activeCuisine] || {};
  const coursesWithDishes = Object.entries(currentDishes).filter(([, d]) => d.length > 0);

  return (
    <div style={{ border: "1.5px solid rgba(196,122,46,0.25)", borderRadius: 12, overflow: "hidden", maxWidth: 360, fontFamily: font }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "10px 14px" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>🍽️ Choose Your Menu</div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>
          {pkg !== "Free"
            ? `${pkg} Package · ${limits.Starters > 50 ? "Unlimited" : limits.Starters} starters · ${limits.Mains > 50 ? "Unlimited" : limits.Mains} mains · ${limits.Desserts > 50 ? "Unlimited" : limits.Desserts} desserts`
            : "Free selection — pick as you like"}
        </div>
      </div>

      {/* Cuisine tabs */}
      <div style={{ display: "flex", overflowX: "auto", background: "#FFFCF7", borderBottom: "1px solid rgba(196,122,46,0.12)", scrollbarWidth: "none" }}>
        {cuisines.map(c => {
          const isActive = c === activeCuisine;
          const cnt = Object.values(selected).filter(v => v.cuisine === c).length;
          return (
            <button key={c} onClick={() => setActiveCuisine(c)}
              className="vcm-cuisine-tab"
              style={{ flexShrink: 0, padding: "8px 12px", border: "none", borderBottom: isActive ? "2.5px solid #C47A2E" : "2.5px solid transparent", background: "transparent", color: isActive ? "#C47A2E" : "rgba(107, 58, 31, 0.7)", fontSize: 11, fontWeight: isActive ? 800 : 500, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 4 }}>
              {c}
              {cnt > 0 && <span style={{ background: "#C47A2E", color: "#fff", borderRadius: 10, fontSize: 9, fontWeight: 700, padding: "1px 5px", lineHeight: 1.4 }}>{cnt}</span>}
            </button>
          );
        })}
      </div>

      {/* Dishes */}
      <div style={{ padding: "10px 12px", background: "#FFFCF7", maxHeight: 310, overflowY: "auto" }}>
        {coursesWithDishes.length === 0 && (
          <div style={{ textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontSize: 12, padding: "20px 0" }}>No items listed for this cuisine</div>
        )}
        {coursesWithDishes.map(([course, dishList]) => {
          const limit = limits[course] ?? 99;
          const selCount = countByCourse[course] || 0;
          const courseLabel = activeCuisine === "Sweets" && course === "Desserts" ? "Sweets" : course;
          return (
            <div key={course} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E" }}>{COURSE_ICONS[course] || "•"} {courseLabel}</span>
                {pkg !== "Free" && (
                  <span style={{ fontSize: 10, fontWeight: 700, color: selCount >= limit && limit < 99 ? "#ef4444" : "rgba(107, 58, 31, 0.7)" }}>
                    {selCount}/{limit > 50 ? "∞" : limit} selected
                  </span>
                )}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {dishList.map(dish => {
                  const isSel = !!selected[dish];
                  const atLimit = !isSel && (countByCourse[course] || 0) >= limit;
                  return (
                    <button key={dish} onClick={() => !atLimit && toggleDish(dish, course)}
                      style={{ padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: isSel ? 700 : 500, cursor: atLimit ? "not-allowed" : "pointer", fontFamily: font, border: `1.5px solid ${isSel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: isSel ? "rgba(196,122,46,0.12)" : "#fff", color: isSel ? "#C47A2E" : atLimit ? "#ccc" : "#2C1A0E", transition: "all 0.12s" }}>
                      {isSel && "✓ "}{dish}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div style={{ padding: "8px 12px", borderTop: "1px solid rgba(196,122,46,0.1)", background: "#FFFCF7", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", fontWeight: 500 }}>
          {totalSelected > 0 ? `${totalSelected} dish${totalSelected !== 1 ? "es" : ""} selected` : "Tap dishes to select"}
        </span>
        <button onClick={handleConfirmSelection} disabled={totalSelected === 0}
          style={{ padding: "8px 16px", borderRadius: 10, border: "none", background: totalSelected > 0 ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#e5e7eb", color: totalSelected > 0 ? "#fff" : "#9ca3af", fontSize: 12, fontWeight: 700, cursor: totalSelected > 0 ? "pointer" : "not-allowed", fontFamily: font, boxShadow: totalSelected > 0 ? "0 2px 8px rgba(196,122,46,0.3)" : "none" }}>
          Confirm Selection →
        </button>
      </div>
    </div>
  );
}

function BotTextInput({ onSubmit, placeholder = "Type your answer…", defaultValue = "" }) {
  const [val, setVal] = useState(defaultValue);
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <input
        autoFocus
        value={val}
        onChange={e => setVal(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && val.trim()) { onSubmit(val.trim()); setVal(""); } }}
        placeholder={placeholder}
        style={{ flex: 1, padding: "9px 14px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.3)", fontSize: 13, fontFamily: font, outline: "none", background: "#fff" }}
      />
      <button onClick={() => { if (val.trim()) { onSubmit(val.trim()); setVal(""); } }}
        style={{ padding: "9px 18px", borderRadius: 100, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
        Next →
      </button>
    </div>
  );
}

// ── Wizard answer persistence ─────────────────────────────────────────────────
function saveWizardAnswers(serviceType, answers, eventDate) {
  if (!serviceType || serviceType === 'concierge' || serviceType === 'support') return;
  const { selectedPackage, ...rest } = answers;
  try {
    localStorage.setItem(`tendr_wizard_${serviceType}`, JSON.stringify({ answers: rest, eventDate: eventDate || null }));
  } catch {}
}

function loadWizardAnswers(serviceType, eventDate) {
  if (!serviceType || serviceType === 'concierge' || serviceType === 'support') return null;
  try {
    const raw = localStorage.getItem(`tendr_wizard_${serviceType}`);
    if (!raw) return null;
    const { answers, eventDate: savedDate } = JSON.parse(raw);
    const expiry = eventDate || savedDate;
    if (expiry && Date.now() > new Date(expiry).getTime() + 86400000) {
      localStorage.removeItem(`tendr_wizard_${serviceType}`);
      return null;
    }
    return answers || null;
  } catch { return null; }
}

export default function VendorChatModal() {
  const { chatState, minimizeChat, closeChat, setConversationId: setCtxConvoId } = useChatOverlay();
  const dispatch = useDispatch();
  const currentUser = useSelector(s => s.auth.user);
  const authToken = useSelector(s => s.auth.token);
  const { canInstall, triggerInstall } = useInstallPrompt();
  const reduxFormData = useSelector(s => s.eventPlanning.formData || {});

  const vendor = chatState?.vendor;
  const isExistingChat = !!chatState?.isExisting;
  const fromActiveChats = !!chatState?.vendor?.fromActiveChats;
  const isConcierge = !!chatState?.isConcierge;
  const isSkipBot = !!chatState?.skipBotFlow;
  const isSmartPlan = !!chatState?.isSmartPlan;
  const isOccasions = !!chatState?.isOccasions;
  const isFunActivities = !!chatState?.isFunActivities;
  const isAllBookings = !!chatState?.isAllBookings;

  // ── Bot state ────────────────────────────────────────────────────────────────
  const selectedVendorTypes = useSelector(s => s.eventPlanning.selectedVendors || []);

  // Concierge bot: combine questions from all selected service categories
  const conciergeFlow = React.useMemo(() => {
    if (!isConcierge || isExistingChat || isSkipBot) return [];
    const combined = selectedVendorTypes.flatMap(type => {
      const flow = BOT_FLOWS[type] || [];
      // Skip timeline if date already filled, skip address (add one at end)
      return flow.filter(s => s.key !== 'venueAddress' && (s.key !== 'timeline' || !reduxFormData.date));
    });
    // Add single address step at the end if not already there
    return combined.length > 0 ? [...combined, ADDRESS_STEP] : [ADDRESS_STEP];
  }, [selectedVendorTypes, isConcierge, isExistingChat, isSkipBot, reduxFormData.date]);

  const botFlow = (isExistingChat || isSkipBot) ? []
    : isConcierge ? conciergeFlow
    : vendor ? getBotFlow(vendor.serviceType, undefined, reduxFormData)
    : [];
  const [botStep, setBotStep] = useState(0);
  const [botAnswers, setBotAnswers] = useState({});
  const [botDone, setBotDone] = useState(isExistingChat || botFlow.length === 0);
  const botAnswersRef = useRef({});
  const botDoneRef = useRef(isExistingChat || botFlow.length === 0);
  const summarySentRef = useRef(false);
  const [wizardPrefilled, setWizardPrefilled] = useState(false);
  // Package step — shown after last bot question, before chat opens (vendor chats only)
  const PACKAGE_SERVICES = ['Caterer', 'Photographer', 'Decorator', 'DJ Setup'];
  const shouldShowPkgStep = !isConcierge && PACKAGE_SERVICES.includes(vendor?.serviceType) && !isExistingChat;
  const [showPkgStep, setShowPkgStep] = useState(false);
  const [pkgExpanded, setPkgExpanded] = useState({});
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [confirmedPkg, setConfirmedPkg] = useState(null);
  const chatPackages = CHAT_PACKAGES[vendor?.serviceType] || [];
  // Caterer wizard: cuisine + dish picker steps
  const [showCuisineStep, setShowCuisineStep] = useState(false);
  const [showDishStep, setShowDishStep] = useState(false);
  const [wizardCuisine, setWizardCuisine] = useState(null);

  // Photo reference step (Decorator only)
  const [showPhotoStep, setShowPhotoStep] = useState(false);
  const [selectedRefPhotos, setSelectedRefPhotos] = useState([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [gallerySelected, setGallerySelected] = useState([]);
  const [galleryMode, setGalleryMode] = useState("wizard"); // "wizard" | "livechat"
  const [showRefPhotoBar, setShowRefPhotoBar] = useState(false);
  const refPhotosRef = useRef([]);
  const pendingMsgsRef = useRef([]); // messages queued before conversationId is ready (Tendr Team chat)

  // ── My Order intake bot — fires when chat has no pre-built initialMessage ────
  const MY_ORDER_BOT_QS = [
    { key: "date",   q: "What's your event date? 📅",                       hint: "e.g. 15 December 2025" },
    { key: "guests", q: "How many guests? 👥",                               hint: "e.g. 50" },
    { key: "notes",  q: "Any special requirements or notes? (or type 'skip') 📝", hint: "e.g. outdoor, vegetarian only…" },
  ];
  const shouldRunMyOrderBot = isAllBookings && !chatState?.initialMessage;
  const [myOrderBotStep, setMyOrderBotStep] = useState(0);
  const [myOrderBotAnswers, setMyOrderBotAnswers] = useState({});
  const myOrderBotActive = shouldRunMyOrderBot && myOrderBotStep < MY_ORDER_BOT_QS.length;

  // ── Vendor enquiry wizard — runs after My Order conversation is created ────
  const isVendorEnquiry = isAllBookings && chatState?.bookingCategory === 'vendor-enquiry';
  const veServiceType = chatState?.funEventDetails?.serviceType;
  const veFlow = React.useMemo(
    () => (isVendorEnquiry && veServiceType) ? getBotFlow(veServiceType, undefined, reduxFormData) : [],
    [isVendorEnquiry, veServiceType, reduxFormData.date, reduxFormData.budget] // eslint-disable-line
  );
  const [veStep, setVeStep] = useState(-1); // -1 = not started yet
  const [veAnswers, setVeAnswers] = useState({});
  const veAnswersRef = useRef({});
  const veSummarySentRef = useRef(false);
  const vendorEnquiryBotActive = isVendorEnquiry && veStep >= 0 && veStep < veFlow.length;

  // ── Services & Prices header — loads EventPlans for My Order ────────────────
  const [orderPlans, setOrderPlans] = useState([]);
  const [plansHeaderOpen, setPlansHeaderOpen] = useState(false);
  // ── Chat state ───────────────────────────────────────────────────────────────
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [customerPlans, setCustomerPlans] = useState([]);
  const [text, setText] = useState("");
  const [decorCamOpen, setDecorCamOpen] = useState(false);
  const [botOtherMode, setBotOtherMode] = useState(false); // "Other..." selected — show text input
  const [multiSelected, setMultiSelected] = useState([]); // toggled choices for the current multi-select bot step
  const [conversationId, setConversationId] = useState(null);
  useEffect(() => {
    if (!isAllBookings || !authToken) return;
    fetch(`${BASE_URL}/event-plans`, { headers: { Authorization: `Bearer ${authToken}` }, credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.plans) setOrderPlans(d.plans); })
      .catch(() => {});
  }, [isAllBookings, authToken, conversationId]); // eslint-disable-line
  const [approved, setApproved] = useState(false);
  const [justApproved, setJustApproved] = useState(false); // shows install banner on first approval
  const socketRef = useRef(null);
  const conversationIdRef = useRef(null); // tracks current convo ID for reconnect
  const messagesEndRef = useRef(null);
  const messagesTopRef = useRef(null);
  const autoReplySentRef = useRef(false); // fires once per live-chat session

  // ── Chat action state ────────────────────────────────────────────────────────
  const [chatCompleted, setChatCompleted] = useState(false);
  const [adminReplied, setAdminReplied] = useState(false);
  const [showReviewPopup, setShowReviewPopup] = useState(false);
  const [showFinalisePopup, setShowFinalisePopup] = useState(false);
  const [finalising, setFinalising] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // All null-vendorId non-SmartPlan chats are Baat Karo flows; My Order also treated as Baat Karo for UI
  const isBaatKaro = (!vendor?._id && !isSmartPlan) || isAllBookings;
  // Direct chats (no approval) — Mark Done + Finalise locked until admin replies once
  const isDirectChat = isBaatKaro || (isConcierge && !isSmartPlan);
  const finalisedVendors = useSelector(s => s.listingFilters.finalisedVendors || {});
  const isThisVendorFinalised = (() => {
    if (isBaatKaro) {
      const key = vendor?.serviceType || "Baat Karo";
      const entry = finalisedVendors[key];
      return !!(Array.isArray(entry) ? entry.length > 0 : entry);
    }
    if (!vendor?._id) return false;
    const entry = finalisedVendors[vendor?.serviceType];
    if (!entry) return false;
    const arr = Array.isArray(entry) ? entry : [entry];
    return arr.some(v => v._id === vendor._id);
  })();
  const bookingSubmitted = isAllBookings
    ? false  // My Order chat stays active until admin marks payment done
    : isBaatKaro
    ? !!localStorage.getItem(`tendr:baat-karo-finalised:${conversationId}`)
    : !!localStorage.getItem(`tendr:booking-submitted:${vendor?._id}`);

  // ── Minimise animation state ─────────────────────────────────────────────────
  const [minimizing, setMinimizing] = useState(false);

  // ── Rejection alternatives quick-view ────────────────────────────────────────
  const [rejQvVendor, setRejQvVendor] = useState(null);
  const [rejEventDetails, setRejEventDetails] = useState({});
  const [rejChatLoading, setRejChatLoading] = useState(false);

  // ── Mobile detection ─────────────────────────────────────────────────────────
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.innerWidth <= 640);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth <= 640);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  // Track previous vendor so we only reset when vendor ACTUALLY changes
  const prevResetKeyRef = useRef(null);

  // ── Reset when vendor/mode changes ──────────────────────────────────────────
  useEffect(() => {
    if (!chatState) return;
    const resetKey = `${chatState.vendor?._id}-${chatState.conversationId}-${chatState.isExisting}`;
    // Don't reset if same vendor + same mode (prevents progress loss on re-renders)
    if (resetKey === prevResetKeyRef.current) return;
    prevResetKeyRef.current = resetKey;

    const existing = !!chatState.isExisting;
    setBotStep(0);
    botAnswersRef.current = {};
    const flow = existing ? [] : getBotFlow(chatState.vendor?.serviceType, undefined, reduxFormData);
    const done = existing || flow.length === 0;
    // Load saved wizard answers for this category (valid until event date)
    const svcType = chatState.vendor?.serviceType;
    const eventDate = reduxFormData?.date || (() => { try { return JSON.parse(localStorage.getItem('tendr_ep_session') || '{}')?.formData?.date; } catch { return null; } })();
    const savedAnswers = !existing && !done && svcType ? loadWizardAnswers(svcType, eventDate) : null;
    if (savedAnswers && Object.keys(savedAnswers).length > 0) {
      setBotAnswers(savedAnswers);
      botAnswersRef.current = savedAnswers;
      setWizardPrefilled(true);
    } else {
      setBotAnswers({});
      setWizardPrefilled(false);
    }
    setBotDone(done);
    botDoneRef.current = done;
    summarySentRef.current = false;
    autoReplySentRef.current = false;
    setMessages([]);
    setCustomerPlans([]);
    setText("");
    setConversationId(chatState.conversationId || null);
    setApproved(existing ? (!chatState.vendor?._id || !!chatState.vendor?.approved) : (chatState?.skipBotFlow ? true : false));
    const vid = chatState.vendor?._id;
    const chatDoneValid = (() => {
      if (!vid) return false;
      if (!localStorage.getItem(`tendr:chat-done:${vid}`)) return false;
      try {
        const s = JSON.parse(localStorage.getItem("tendr_ep_session") || "{}");
        const eventDate = s?.formData?.date;
        if (eventDate && Date.now() > new Date(eventDate).getTime() + 86400000) {
          localStorage.removeItem(`tendr:chat-done:${vid}`);
          return false;
        }
      } catch {}
      return true;
    })();
    setChatCompleted(chatDoneValid);
    setShowReviewPopup(false);
    setMinimizing(false);
    // Reset package step for every new vendor chat
    setShowPkgStep(false);
    setSelectedPkg(null);
    setConfirmedPkg(null);
    setPkgExpanded({});

    // Auto-add to Compare Vendors in planning flow only (not browse/search/top-rated)
    if (chatState?.vendor?._id && chatState.vendor._id !== "concierge" && !chatState.isConcierge && chatState.vendor.addToCompare !== false) {
      dispatch(addVendorToCompare(chatState.vendor));
    }
  }, [chatState?.vendor?._id, chatState?.conversationId, chatState?.isExisting]);

  // ── Auto-scroll ──────────────────────────────────────────────────────────────
  useEffect(() => {
    // Pending state: show event details + Q&A at top, IN PROGRESS scrolls into view below
    if (botDone && !approved && messages.length <= 1) {
      messagesTopRef.current?.scrollIntoView({ behavior: "smooth" });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, botStep, botDone, confirmedPkg, approved, selectedRefPhotos]);

  // Keep ref in sync so socket reconnect handlers can always read the latest conversationId
  useEffect(() => { conversationIdRef.current = conversationId; }, [conversationId]);

  // ── Escape key ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!chatState || chatState.minimized) return;
    const handler = (e) => { if (e.key === "Escape") handleMinimize(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [chatState?.minimized]);

  // ── Minimize with animation ──────────────────────────────────────────────────
  const handleMinimize = () => {
    setMinimizing(true);
    setTimeout(() => {
      setMinimizing(false);
      minimizeChat();
    }, 350);
  };

  // ── Socket ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!chatState || !currentUser?._id) return;

    const socket = io(BASE_URL, {
      auth: { token: authToken },
      transports: ["websocket", "polling"],
      withCredentials: true,
    });
    socketRef.current = socket;

    // New concierge chat: open immediately on connect (no bot)
    if (isConcierge && !chatState.conversationId) {
      if (isSkipBot) {
        // Initial message sent via REST after conversation is ready (not socket) to ensure persistence
        // Occasions / Fun Activities / Talk to Tendr Team — find-or-create the conversation
        (async () => {
          try {
            const serviceType = "My Order";
            const body = { serviceType };
            const bc = chatState.bookingCategory;
            if (bc) body.bookingCategory = bc;
            if (chatState.funEventDetails && Object.keys(chatState.funEventDetails).length) body.eventDetails = chatState.funEventDetails;
            const res = await fetch(`${BASE_URL}/conversations/baat-karo`, {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
              credentials: "include",
              body: JSON.stringify(body),
            });
            if (res.ok) {
              const data = await res.json();
              const cid = data.conversationId;
              setConversationId(cid);
              setCtxConvoId(cid);
              setApproved(true);
              window.dispatchEvent(new CustomEvent("tendr:chat-started"));

              // Persist My Order conversation ID so vendor chats can forward their summaries to it
              if (isAllBookings) {
                try { localStorage.setItem('tendr:my-order-conversation', cid); } catch {}
              }

              // Fetch all customer bookings for the summary panel
              if (isAllBookings && authToken) {
                fetch(`${BASE_URL}/event-plans`, {
                  headers: { Authorization: `Bearer ${authToken}` },
                  credentials: "include",
                }).then(r => r.ok ? r.json() : null).then(d => {
                  if (d?.plans) setCustomerPlans(d.plans);
                }).catch(() => {});
              }

              // Load existing message history
              setMessagesLoading(true);
              let historyHasMessages = false;
              try {
                const histRes = await fetch(`${BASE_URL}/messages/${cid}/messages`, {
                  headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
                  credentials: "include",
                });
                if (histRes.ok) {
                  const hist = await histRes.json();
                  if (Array.isArray(hist) && hist.length > 0) {
                    const mapped = hist.map(m => ({
                      text: m.content, sender: m.sender === "user" ? "user" : "vendor",
                      ts: new Date(m.createdAt).getTime(),
                    }));
                    setMessages(mapped);
                    historyHasMessages = true;
                    if (mapped.some(m => m.sender === "vendor")) setAdminReplied(true);
                  }
                }
              } catch {} finally { setMessagesLoading(false); }

              // Join socket room for live messages
              const joinRoom = () => socket.emit("join_conversation", { conversationId: cid });
              if (socket.connected) joinRoom();
              else socket.on("connect", joinRoom);

              // Send initial summary message via REST — skip if history already has messages
              // (re-opening an existing conversation would duplicate the initial plan message)
              const rawInitialMsg = chatState.initialMessage;
              const vendorCtx = chatState.funEventDetails;
              // For vendor enquiries, build a richer structured summary
              const initialMsg = (isAllBookings && chatState.bookingCategory === 'vendor-enquiry' && vendorCtx?.vendorName)
                ? `📋 New Vendor Enquiry\n👤 Vendor: ${vendorCtx.vendorName}\n🎯 Service: ${vendorCtx.serviceType || ''}\n\nI'd like to get a quote for my event.`
                : rawInitialMsg;
              if (!historyHasMessages && (isAllBookings || isOccasions || isFunActivities) && initialMsg && authToken) {
                try {
                  const msgRes = await fetch(`${BASE_URL}/messages/${cid}/message`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                    credentials: "include",
                    body: JSON.stringify({ sender: "user", content: initialMsg }),
                  });
                  if (msgRes.ok) {
                    setMessages(prev => [...prev, { text: initialMsg, sender: "user", ts: Date.now() }]);
                  }
                } catch {}
              }

              // Vendor enquiry wizard — start after initial summary is shown
              if (isVendorEnquiry && veFlow.length > 0) {
                setTimeout(() => {
                  setMessages(prev => [...prev, { text: veFlow[0].question, sender: "vendor", ts: Date.now() }]);
                  setVeStep(0);
                }, 900);
              }

              // My Order intake bot — inject first question if no initialMessage was provided
              if (shouldRunMyOrderBot) {
                setTimeout(() => {
                  setMessages(prev => [...prev, { text: MY_ORDER_BOT_QS[0].q, sender: "vendor", ts: Date.now() }]);
                }, 600);
              }

              // Flush any user-typed messages queued before conversation was ready
              if (pendingMsgsRef.current.length > 0) {
                const toFlush = [...pendingMsgsRef.current];
                pendingMsgsRef.current = [];
                toFlush.forEach((content, i) => {
                  setTimeout(() => {
                    socket.emit("send_message", { conversationId: cid, sender: "user", content });
                  }, 300 + i * 100);
                });
              }
            }
          } catch {}
        })();
      } else {
        socket.on("connect", () => {
          socket.emit("open_conversation", { chatType: "concierge" });
        });
      }
    }

    // Existing chat: join room and load history
    if (isExistingChat && chatState.conversationId) {
      const cid = chatState.conversationId;
      setConversationId(cid);
      if (vendor?.approved) setApproved(true);

      // Fetch history immediately via REST — don't wait for socket connect
      // (socket join failure or slow connect would otherwise leave chat blank)
      const fetchHistory = async () => {
        setMessagesLoading(true);
        try {
          const res = await fetch(`${BASE_URL}/messages/${cid}/messages`, {
            headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
            credentials: "include",
          });
          if (res.ok) {
            const hist = await res.json();
            if (Array.isArray(hist) && hist.length > 0) {
              const mapped = hist.map(m => ({
                text: m.content, sender: m.sender === "user" ? "user" : "vendor",
                ts: new Date(m.createdAt).getTime(),
              }));
              setMessages(mapped);
              if (mapped.some(m => m.sender === "vendor")) setAdminReplied(true);
            }
          }
        } catch {} finally { setMessagesLoading(false); }
      };
      fetchHistory();

      // Also join socket room for live messages
      const joinRoom = () => socket.emit("join_conversation", { conversationId: cid });
      if (socket.connected) joinRoom();
      else socket.on("connect", joinRoom);
    }

    socket.on("conversation_opened", async ({ _id, chatApproved: isApproved }) => {
      setConversationId(_id);
      setCtxConvoId(_id);
      if (isApproved) setApproved(true);
      // Trigger FloatingChatButton to re-fetch active chats list
      window.dispatchEvent(new CustomEvent("tendr:chat-started"));
      if (vendor?.addToCompare !== false) dispatch(addVendorToCompare(vendor));

      // Flush messages queued before conversationId was ready (Tendr Team chat)
      if (pendingMsgsRef.current.length > 0) {
        const toFlush = [...pendingMsgsRef.current];
        pendingMsgsRef.current = [];
        toFlush.forEach((content, i) => {
          setTimeout(() => {
            socket.emit("send_message", { conversationId: _id, sender: "user", content });
          }, 300 + i * 100);
        });
      }

      if (botDoneRef.current && Object.keys(botAnswersRef.current).length > 0 && !summarySentRef.current) {
        summarySentRef.current = true;
        const fullMsg = buildSummaryMessage(reduxFormData, botAnswersRef.current, vendor?.name, vendor?.serviceType);
        dispatch(saveVendorTiming({
          serviceType:  vendor?.serviceType,
          eventTiming:  botAnswersRef.current.eventTiming || "",
          duration:     botAnswersRef.current.duration    || "",
        }));
        setTimeout(() => {
          socket.emit("send_message", { conversationId: _id, sender: "user", content: fullMsg });
        }, 400);

        if (refPhotosRef.current.length > 0) {
          refPhotosRef.current.forEach((photo, idx) => {
            setTimeout(() => {
              const content = `[img:${photo.src}]`;
              socket.emit("send_message", { conversationId: _id, sender: "user", content });
              setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() + idx }]);
            }, 900 + idx * 300);
          });
        }
      }

      try {
        const res = await fetch(`${BASE_URL}/messages/${_id}/messages`, {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
          credentials: "include",
        });
        if (res.ok) {
          const hist = await res.json();
          if (Array.isArray(hist) && hist.length > 0) {
            const mapped2 = hist.map(m => ({
              text: m.content, sender: m.sender === "user" ? "user" : "vendor",
              ts: new Date(m.createdAt).getTime(),
            }));
            setMessages(mapped2);
            if (mapped2.some(m => m.sender === "vendor")) setAdminReplied(true);
          }
        }
      } catch {}
    });

    socket.on("chat_approved", () => {
      setApproved(true);
      setJustApproved(true);
      // Re-fetch the active chats list so FloatingChatButton reflects chatApproved:true
      window.dispatchEvent(new CustomEvent("tendr:chat-started"));
    });

    // Re-join conversation room on reconnect (e.g. after backend restart)
    socket.on("connect", () => {
      const cid = conversationIdRef.current;
      if (cid) socket.emit("join_conversation", { conversationId: cid });
    });

    socket.on("conversation_error", ({ message: errMsg } = {}) => {
      console.error("[VendorChatModal] conversation_error:", errMsg);
      setMessages(prev => [...prev, {
        text: "⚠️ Something went wrong sending your request. Please try again or contact support.",
        sender: "vendor",
        ts: Date.now(),
      }]);
    });
    socket.on("new_message", (msg) => {
      if (msg.sender === "user") return;
      setMessages(prev => [...prev, { text: msg.content, sender: "vendor", ts: Date.now() }]);
      setAdminReplied(true);
    });

    socket.on("payment_confirmed", () => {
      dispatch(clearFinalisedVendor());
      Object.keys(localStorage).filter(k => k.startsWith("tendr:booking-submitted:") || k.startsWith("tendr:baat-karo-finalised:")).forEach(k => localStorage.removeItem(k));
      window.dispatchEvent(new CustomEvent("tendr:payment-confirmed"));
      closeChat();
    });

    return () => socket.disconnect();
  }, [chatState?.vendor?._id, chatState?.conversationId, currentUser?._id]);

  const openConversation = useCallback((answers) => {
    if (!socketRef.current) return;
    // Persist wizard answers so next vendor of same category is pre-filled
    const eventDate = reduxFormData?.date || (() => { try { return JSON.parse(localStorage.getItem('tendr_ep_session') || '{}')?.formData?.date; } catch { return null; } })();
    saveWizardAnswers(vendor?.serviceType, answers, eventDate);
    const doEmit = () => {
      if (isConcierge) {
        socketRef.current?.emit("open_conversation", { chatType: "concierge" });
      } else if (vendor?._id && vendor._id !== "concierge") {
        const directVendorId = (() => { try { return sessionStorage.getItem('tendr_direct_vendor_id'); } catch { return null; } })();
        const sourceType = directVendorId === String(vendor._id) ? 'vendor-direct' : 'marketplace';
        if (sourceType === 'vendor-direct') {
          try { sessionStorage.removeItem('tendr_direct_vendor_id'); } catch {}
        }
        socketRef.current?.emit("open_conversation", {
          chatType: "VENDOR",
          vendorId: vendor._id,
          eventDetails: { ...reduxFormData, ...answers },
          sourceType,
        });
      }
    };
    // Always emit after connection is confirmed — prevents silent drop when socket is still connecting
    if (socketRef.current.connected) {
      doEmit();
    } else {
      socketRef.current.once("connect", doEmit);
    }
  }, [vendor?._id, isConcierge, reduxFormData]);

  const handleBotAnswer = (answer) => {
    if (answer === OTHER_OPTION) {
      // Don't advance — show a text input so user can describe their specific need
      setBotOtherMode(true);
      return;
    }
    setBotOtherMode(false);
    setMultiSelected([]);
    const step = botFlow[botStep];
    const newAnswers = { ...botAnswers, [step.key]: answer };
    setBotAnswers(newAnswers);
    botAnswersRef.current = newAnswers;
    if (botStep + 1 < botFlow.length) {
      setBotStep(p => p + 1);
    } else if (shouldShowPkgStep) {
      // Advance step so the last answer (address) renders as a completed QA bubble
      setBotStep(p => p + 1);
      setShowPkgStep(true);
    } else {
      setBotDone(true);
      botDoneRef.current = true;
      openConversation(newAnswers);
    }
  };

  const handlePkgConfirm = (tier) => {
    const pkgLabel = tier ? `${tier} Package` : null;
    const answersWithPkg = { ...botAnswersRef.current, selectedPackage: tier ? `${tier} Package — ${chatPackages.find(p => p.tier === tier)?.desc || ""}` : null };
    setBotAnswers(answersWithPkg);
    botAnswersRef.current = answersWithPkg;
    setSelectedPkg(tier);
    setConfirmedPkg(pkgLabel);
    setShowPkgStep(false);
    if (vendor?.serviceType === 'Decorator') {
      setShowPhotoStep(true);
    } else if (vendor?.serviceType === 'Caterer') {
      setShowCuisineStep(true);
    } else {
      setBotDone(true);
      botDoneRef.current = true;
      openConversation(answersWithPkg);
    }
  };

  const handleCuisineSelect = (cuisine) => {
    setWizardCuisine(cuisine);
    setShowCuisineStep(false);
    setShowDishStep(true);
  };

  const handleWizardDishSend = (dishSummaryText) => {
    const finalAnswers = { ...botAnswersRef.current, cuisinePreference: wizardCuisine, dishSelection: dishSummaryText };
    setBotAnswers(finalAnswers);
    botAnswersRef.current = finalAnswers;
    setShowDishStep(false);
    setBotDone(true);
    botDoneRef.current = true;
    openConversation(finalAnswers);
  };

  const handlePhotoConfirm = (photos) => {
    refPhotosRef.current = photos;
    setSelectedRefPhotos(photos);
    setShowPhotoStep(false);
    setGalleryOpen(false);
    setBotDone(true);
    botDoneRef.current = true;
    openConversation(botAnswersRef.current);
  };

  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    Promise.all(
      files.map(file => new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = ev => resolve({ src: ev.target.result });
        reader.readAsDataURL(file);
      }))
    ).then(photos => setSelectedRefPhotos(prev => [...prev, ...photos]));
    e.target.value = "";
  };

  const openGallery = async () => {
    setGalleryOpen(true);
    if (galleryPhotos.length > 0) return;
    setGalleryLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/gallery`);
      const data = await res.json();
      setGalleryPhotos((data.grouped?.["Decoration"] || []).filter(p => p.imageUrl));
    } catch {}
    setGalleryLoading(false);
  };

  const toggleGallerySelect = (url) => {
    setGallerySelected(prev => prev.includes(url) ? prev.filter(u => u !== url) : [...prev, url]);
  };

  const handleFinalise = async () => {
    if (!chatCompleted || !vendor || isThisVendorFinalised || finalising) return;
    setFinalising(true);
    try {

    // Skip calendar slot booking for Smart Plan concierge chats and Baat Karo
    if (!isConcierge && !isBaatKaro) {
      // Hold a slot on the vendor's availability calendar for the event date
      const eventDate = reduxFormData?.date;
      if (eventDate && vendor._id && authToken) {
        const monthKey = eventDate.slice(0, 7); // "YYYY-MM"
        const availability = await getVendorAvailability(vendor._id, monthKey, authToken);
        const daySlots = availability[eventDate] || {};

        // Pick first available slot (slot1 → slot2)
        const slotToHold = daySlots.slot1 !== false ? "slot1"
          : daySlots.slot2 !== false ? "slot2"
          : null;

        if (!slotToHold) {
          setMessages(prev => [...prev, {
            text: `⚠️ No available slots left for ${vendor.name} on ${eventDate}. Please choose a different date or vendor.`,
            sender: "system", ts: Date.now(),
          }]);
          return;
        }

        await holdVendorSlot(vendor._id, eventDate, slotToHold, authToken);

        // Persist held slot info so BookingConfirmation can confirm it on payment
        localStorage.setItem(`tendr:held:${vendor._id}`, JSON.stringify({
          date: eventDate, slot: slotToHold, heldAt: Date.now(),
        }));
      }
    }

    dispatch(setFinalisedVendor(vendor));
    if (isBaatKaro && conversationId) {
      localStorage.setItem(`tendr:baat-karo-finalised:${conversationId}`, "1");
      if (isAllBookings) localStorage.setItem('tendr:my-order-finalised', conversationId);
    }
    try { const t = localStorage.getItem("tendr_token") || localStorage.getItem("jwt"); if (t) import("../utils/progressSync").then(m => m.scheduleSyncToServer(t)); } catch {}
    if (socketRef.current && conversationId) {
      socketRef.current.emit("send_message", {
        conversationId,
        sender: "customer-care",
        content: isAllBookings
          ? `[FINALISED] ✅ Customer has confirmed their My Order. Ready for payment.`
          : isBaatKaro
          ? `[FINALISED] ✅ Customer has confirmed the plan with Tendr Team. Ready for payment.`
          : isConcierge
          ? `[FINALISED] ✅ Customer has finalised the Smart Plan. Ready for payment.`
          : `[FINALISED] ✅ Customer has completed the chat and finalised ${vendor.name || "this vendor"}. Ready for payment.`,
      });
    }
    setMessages(prev => [...prev, {
      text: isAllBookings
        ? `✅ Order confirmed! Continue browsing to add more services, or tap Pay when ready.`
        : isBaatKaro
        ? `✅ Confirmed with Tendr Team! Tap the gold Pay button at the bottom right to proceed.`
        : isConcierge
        ? `✅ Smart Plan finalised! Tap the pay button at the bottom right to proceed.`
        : `✅ ${vendor.name} added to your booking. Slot held for 2 hours. Tap the gold pay button at the bottom right to confirm.`,
      sender: "system", ts: Date.now(),
    }]);
    setShowFinalisePopup(true);
    } finally {
      setFinalising(false);
    }
  };

  const sendText = (override) => {
    const content = typeof override === "string" ? override : text.trim();
    if (!content) return;

    // Vendor enquiry wizard — intercept answers while wizard is active
    if (vendorEnquiryBotActive && conversationId) {
      const step = veFlow[veStep];
      const newAnswers = { ...veAnswersRef.current, [step.key]: content };
      veAnswersRef.current = newAnswers;
      setVeAnswers(newAnswers);
      setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() }]);
      if (!override) setText("");
      const nextStep = veStep + 1;
      setVeStep(nextStep);
      if (nextStep < veFlow.length) {
        setTimeout(() => {
          setMessages(prev => [...prev, { text: veFlow[nextStep].question, sender: "vendor", ts: Date.now() }]);
        }, 400);
      } else {
        // All wizard answers collected — send full summary to the My Order conversation
        if (!veSummarySentRef.current) {
          veSummarySentRef.current = true;
          const summary = buildSummaryMessage(
            reduxFormData, newAnswers,
            chatState?.funEventDetails?.vendorName,
            chatState?.funEventDetails?.serviceType
          );
          setTimeout(async () => {
            try {
              const cid = conversationIdRef.current;
              if (!cid || !authToken) return;
              await fetch(`${BASE_URL}/messages/${cid}/message`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                credentials: "include",
                body: JSON.stringify({ sender: "user", content: summary }),
              });
              setMessages(prev => [...prev, { text: summary, sender: "user", ts: Date.now() }]);
              setMessages(prev => [...prev, { text: "Got it! Our team will get back to you with a quote shortly. 🙌", sender: "vendor", ts: Date.now() + 1 }]);
            } catch {}
          }, 400);
        }
      }
      return;
    }

    // My Order intake bot — intercept typed answers before sending to server
    if (myOrderBotActive && conversationId) {
      const q = MY_ORDER_BOT_QS[myOrderBotStep];
      const answer = content.toLowerCase() === 'skip' ? '' : content;
      const newAnswers = { ...myOrderBotAnswers, [q.key]: answer };
      setMyOrderBotAnswers(newAnswers);
      setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() }]);
      if (!override) setText("");
      const nextStep = myOrderBotStep + 1;
      setMyOrderBotStep(nextStep);
      if (nextStep < MY_ORDER_BOT_QS.length) {
        setTimeout(() => {
          setMessages(prev => [...prev, { text: MY_ORDER_BOT_QS[nextStep].q, sender: "vendor", ts: Date.now() }]);
        }, 400);
      } else {
        // All answers collected — build and send summary
        const BOOKING_LABELS = { 'occasions': 'Occasions', 'fun-activities': 'Fun Activities', 'stationery': 'Wedding Stationery', 'gift-hampers': 'Gift Hampers', 'you-do-it': 'You Do It', 'let-us-do-it': 'Let Us Do It' };
        const cat = BOOKING_LABELS[chatState?.bookingCategory] || 'My Order';
        const summaryLines = [`📋 My Order — ${cat} Details`];
        if (newAnswers.date) summaryLines.push(`📅 Date: ${newAnswers.date}`);
        if (newAnswers.guests) summaryLines.push(`👥 Guests: ${newAnswers.guests}`);
        if (newAnswers.notes) summaryLines.push(`📝 Notes: ${newAnswers.notes}`);
        const summary = summaryLines.join('\n');
        setTimeout(async () => {
          try {
            const cid = conversationIdRef.current;
            if (!cid || !authToken) return;
            await fetch(`${BASE_URL}/messages/${cid}/message`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
              credentials: "include",
              body: JSON.stringify({ sender: "user", content: summary }),
            });
            setMessages(prev => [...prev, { text: summary, sender: "user", ts: Date.now() }]);
            setMessages(prev => [...prev, { text: "Thanks! Our team will review your order and get back to you shortly. 🙌", sender: "vendor", ts: Date.now() + 1 }]);
          } catch {}
        }, 400);
      }
      return;
    }

    if (!isSkipBot && (!approved || !conversationId)) return;
    setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() }]);
    localStorage.setItem("tendr:lastMsgAt", Date.now().toString());
    if (!override) setText("");
    if (conversationId) {
      socketRef.current?.emit("send_message", { conversationId, sender: "user", content });
    } else if (isSkipBot) {
      pendingMsgsRef.current.push(content);
    }

    // Auto-acknowledgment — fires once per live-chat session so the user knows
    // their message was received even before a human replies
    if (!autoReplySentRef.current) {
      autoReplySentRef.current = true;
      const autoMsg = isConcierge
        ? "Got it! Your request is with our concierge team. We'll put together the best options and get back to you shortly. 🎉"
        : isFunActivities
        ? "Thanks! Our fun activities team has received your request. We'll be in touch with availability and pricing shortly. 🎪"
        : vendor?._id
        ? `Your message has been sent to ${vendor.name || "the vendor"}. You'll be notified as soon as they respond! ⚡`
        : "Thanks for reaching out! 🙏 Our team has received your message and will get back to you within a few hours. In the meantime, feel free to browse vendors!";
      setTimeout(() => {
        setMessages(prev => [...prev, { text: autoMsg, sender: "vendor", ts: Date.now() }]);
      }, 1200);
    }
  };

  const handleTendrQ = (q) => {
    sendText(q);
    const ans = TENDR_TEAM_QA.find(qa => qa.q === q)?.a;
    if (!ans) return;
    setTimeout(() => {
      setMessages(prev => [...prev, { text: ans, sender: "vendor", ts: Date.now() }]);
    }, 1100);
  };

  // Uploads to Cloudinary first, then sends the real URL — same [img:<url>]
  // marker the chat already renders, just carrying a short link instead of
  // the full photo inlined as base64 (which silently failed to send at all
  // above Socket.IO's 1MB default packet size).
  const uploadChatAttachment = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${BASE_URL}/chat-attachments/consumer`, {
      method: 'POST', headers: { Authorization: `Bearer ${authToken}` }, credentials: 'include', body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return data;
  };

  const sendImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !conversationId || !approved) return;
    uploadChatAttachment(file)
      .then((data) => {
        const content = `[img:${data.url}]`;
        setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() }]);
        socketRef.current?.emit("send_message", { conversationId, sender: "user", content });
      })
      .catch(() => setMessages(prev => [...prev, { text: "⚠️ Couldn't send that photo — try again.", sender: "user", ts: Date.now() }]));
  };

  const sendImagesLive = (srcs) => {
    if (!conversationId || !approved) return;
    srcs.forEach(src => {
      const content = `[img:${src}]`;
      setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() }]);
      socketRef.current?.emit("send_message", { conversationId, sender: "user", content });
    });
  };

  const handleLiveChatPhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length || !conversationId || !approved) return;
    files.forEach(file => {
      uploadChatAttachment(file)
        .then((data) => sendImagesLive([data.url]))
        .catch(() => setMessages(prev => [...prev, { text: "⚠️ Couldn't send that photo — try again.", sender: "user", ts: Date.now() }]));
    });
  };

  // Non-image files (pdf/doc/xls/...) — same upload, but sent as a [file:...]
  // card instead of an <img>, same spirit as the vendor side's chat.
  const sendFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !conversationId || !approved) return;
    uploadChatAttachment(file)
      .then((data) => {
        const content = `[file:${JSON.stringify({ url: data.url, name: data.name, size: data.size })}]`;
        setMessages(prev => [...prev, { text: content, sender: "user", ts: Date.now() }]);
        socketRef.current?.emit("send_message", { conversationId, sender: "user", content });
      })
      .catch(() => setMessages(prev => [...prev, { text: "⚠️ Couldn't send that file — try again.", sender: "user", ts: Date.now() }]));
  };

  const renderMsg = (text) => {
    if (!text) return null;
    if (text.startsWith("__PRICE_FINALIZED__:")) {
      try {
        const { label, price } = JSON.parse(text.slice("__PRICE_FINALIZED__:".length));
        return (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 10, background: "rgba(21,128,61,0.12)", border: "1.5px solid rgba(21,128,61,0.3)" }}>
            <span style={{ fontSize: 15 }}>✅</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#15803d" }}>{label} price finalized — ₹{Number(price).toLocaleString("en-IN")}</span>
          </div>
        );
      } catch { /* fall through to plain text */ }
    }
    if (text.startsWith("[img:")) {
      const src = text.replace("[img:", "").replace(/\]$/, "");
      return (
        <div style={{ position: "relative", display: "inline-block" }}>
          <img src={src} alt="sent" onLoad={() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })} style={{ maxWidth: "100%", maxHeight: 240, borderRadius: 8, display: "block", objectFit: "contain" }} />
          <a
            href={src}
            download={`tendr-image-${Date.now()}.jpg`}
            onClick={e => e.stopPropagation()}
            title="Download image"
            style={{ position: "absolute", bottom: 6, right: 6, width: 26, height: 26, borderRadius: "50%", background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "#fff", fontSize: 13 }}
          >
            ⬇
          </a>
        </div>
      );
    }
    const pdfMatch = text.match(/\[pdf:([^|]+)\|(data:[^\]]+)\]/);
    if (pdfMatch) {
      const [fullMatch, fileName, dataUri] = pdfMatch;
      const restText = text.replace(fullMatch, "").trim();
      return (
        <div>
          {restText && <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", marginBottom: 6 }}>{restText}</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(0,0,0,0.04)", maxWidth: 220 }}>
            <span style={{ fontSize: 18 }}>📄</span>
            <span style={{ fontSize: 11.5, fontWeight: 600, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fileName}</span>
            <a
              href={dataUri}
              download={fileName}
              onClick={e => e.stopPropagation()}
              title="Download PDF"
              style={{ width: 24, height: 24, borderRadius: "50%", background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: "#fff", fontSize: 12, flexShrink: 0 }}
            >
              ⬇
            </a>
          </div>
        </div>
      );
    }
    if (text.startsWith("[file:") && text.endsWith("]")) {
      let att = null;
      try { att = JSON.parse(text.slice(6, -1)); } catch { /* fall through to plain text */ }
      if (att) {
        const kb = Math.round((att.size || 0) / 1024);
        const sizeLabel = kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
        return (
          <a href={att.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: "rgba(0,0,0,0.04)", maxWidth: 220, textDecoration: "none", color: "inherit" }}>
            <span style={{ fontSize: 18 }}>📎</span>
            <span style={{ fontSize: 11.5, fontWeight: 600, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{att.name}</span>
            <span style={{ fontSize: 10.5, opacity: 0.65, flexShrink: 0 }}>{sizeLabel}</span>
          </a>
        );
      }
    }
    if (text.startsWith("[FINALISED]")) {
      return <span style={{ color: "#15803d", fontWeight: 600 }}>{text.replace("[FINALISED] ", "")}</span>;
    }
    // MCQ packages — render as selectable option buttons
    if (text.startsWith("[MCQ_PACKAGES:")) {
      const clean = text.replace(/\[MCQ_PACKAGES:[^\]]+\]\n?/, "");
      const tierNames = ["Basic", "Standard", "Premium"];
      const optionLines = ["1️⃣","2️⃣","3️⃣"].map((em, i) => {
        const start = clean.indexOf(em);
        const next = ["1️⃣","2️⃣","3️⃣"][i + 1];
        const end = next ? clean.indexOf(next) : clean.indexOf("\nReply with");
        return start >= 0 ? clean.slice(start, end > 0 ? end : undefined).trim() : null;
      }).filter(Boolean);
      return (
        <div>
          <p style={{ margin: "0 0 8px", whiteSpace: "pre-line", fontWeight: 600, fontSize: 13 }}>
            {clean.split('\n').slice(0, 2).join('\n')}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {optionLines.map((opt, i) => (
              <button key={i}
                onClick={() => {
                  const reply = `I'd like the ${tierNames[i]} package:\n\n${opt}`;
                  setMessages(prev => [...prev, { text: reply, sender: "user", ts: Date.now() }]);
                  socketRef.current?.emit("send_message", { conversationId, sender: "user", content: reply });
                }}
                style={{ textAlign: "left", padding: "9px 12px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.35)", background: "#fff", color: "#2C1A0E", fontSize: 12, cursor: "pointer", fontFamily: "'Outfit', sans-serif", whiteSpace: "pre-line", lineHeight: 1.4 }}
                onMouseEnter={e => (e.currentTarget.style.background = "rgba(196,122,46,0.06)")}
                onMouseLeave={e => (e.currentTarget.style.background = "#fff")}
              >{opt}</button>
            ))}
            <button
              onClick={() => {
                const reply = "No specific package — please suggest what suits my event.";
                setMessages(prev => [...prev, { text: reply, sender: "user", ts: Date.now() }]);
                socketRef.current?.emit("send_message", { conversationId, sender: "user", content: reply });
              }}
              style={{ textAlign: "center", padding: "7px 12px", borderRadius: 10, border: "1px dashed rgba(139,69,19,0.25)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 11, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}
            >Skip → discuss directly</button>
          </div>
        </div>
      );
    }
    // Full cuisine-tab menu (new format)
    if (text.startsWith("[FULL_MENU:")) {
      try {
        const json = text.slice("[FULL_MENU:".length, -1);
        const payload = JSON.parse(json);
        return (
          <FullMenuCard
            payload={payload}
            onSend={(selection) => {
              setMessages(prev => [...prev, { text: selection, sender: "user", ts: Date.now() }]);
              socketRef.current?.emit("send_message", { conversationId, sender: "user", content: selection });
            }}
          />
        );
      } catch { /* fall through */ }
    }
    // Legacy caterer menu (backwards compat)
    if (text.startsWith("[CATERER_MENU:")) {
      try {
        const json = text.replace(/^\[CATERER_MENU:/, "").replace(/\]$/, "");
        const payload = JSON.parse(json);
        return (
          <MenuSelectCard
            payload={payload}
            onSend={(selection) => {
              setMessages(prev => [...prev, { text: selection, sender: "user", ts: Date.now() }]);
              socketRef.current?.emit("send_message", { conversationId, sender: "user", content: selection });
            }}
          />
        );
      } catch { /* fall through */ }
    }
    // Rejection alternatives card
    if (text.startsWith('[REJECTION_ALTERNATIVES:')) {
      try {
        const json = text.slice('[REJECTION_ALTERNATIVES:'.length, -1);
        const payload = JSON.parse(json);
        return (
          <div style={{ fontFamily: font }}>
            <div style={{ background: 'rgba(251,191,36,0.08)', border: '1.5px solid rgba(196,122,46,0.35)', borderRadius: 12, padding: '12px 14px', marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#92400e' }}>
                This vendor is occupied on your date. Here are other {payload.serviceType} vendors that match your event:
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {payload.vendors.map((v) => {
                const photo = (v.portfolioPhotos && v.portfolioPhotos[0]) || v.image || null;
                const location = (v.locations && v.locations[0]) || v.city || '';
                return (
                  <div
                    key={v._id}
                    onClick={() => { setRejEventDetails(payload.eventDetails); setRejQvVendor(v); }}
                    style={{ maxWidth: 280, minWidth: 220, borderRadius: 14, border: '1.5px solid rgba(196,122,46,0.2)', background: '#fff', cursor: 'pointer', padding: '0 0 12px', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
                  >
                    {photo ? (
                      <img src={photo} alt={v.name} style={{ width: '100%', height: 110, objectFit: 'cover', display: 'block', borderRadius: '10px 10px 0 0' }} />
                    ) : (
                      <div style={{ width: '100%', height: 110, background: 'rgba(196,122,46,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, borderRadius: '10px 10px 0 0' }}>🎪</div>
                    )}
                    <div style={{ padding: '10px 12px 0' }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#2C1A0E', marginBottom: 2 }}>{v.name}</div>
                      <div style={{ fontSize: 11, color: '#C47A2E', fontWeight: 600, marginBottom: 2 }}>{v.serviceType}</div>
                      {location && <div style={{ fontSize: 11, color: 'rgba(107, 58, 31, 0.7)', marginBottom: 2 }}>📍 {location}</div>}
                      {v.startingPrice > 0 && <div style={{ fontSize: 11, color: '#6B3A1F', marginBottom: 2 }}>From ₹{v.startingPrice.toLocaleString('en-IN')}</div>}
                      <div style={{ fontSize: 11, color: '#15803d', fontWeight: 600 }}>⚡ Responds in 3 hrs</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      } catch { /* fall through to plain text */ }
    }
    return <span style={{ whiteSpace: "pre-wrap" }}>{text}</span>;
  };

  if (!chatState || chatState.minimized) return null;

  // Event details from form
  const fd = reduxFormData || {};
  const formLines = [
    fd.eventType && { label: "Event", value: fd.eventType },
    fd.date && { label: "Date", value: fd.date },
    fd.guests && { label: "Guests", value: fd.guests },
    fd.budget && { label: "Budget", value: fd.budget },
    fd.location && { label: "City", value: fd.location },
  ].filter(Boolean);

  return (
    <>
      <style>{`
        @keyframes vcm-in {
          from { opacity: 0; transform: translate(-50%, -46%) scale(0.94); }
          to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes vcm-out {
          from { opacity: 1; transform: translate(-50%, -50%) scale(1); }
          to   { opacity: 0; transform: translate(-50%, 120%) scale(0.5); }
        }
        .vcm-enter { animation: vcm-in 0.22s cubic-bezier(0.4,0,0.2,1) forwards; }
        .vcm-exit  { animation: vcm-out 0.32s cubic-bezier(0.4,0,0.2,1) forwards; }
      `}</style>

      {/* Backdrop */}
      <div
        onClick={handleMinimize}
        style={{
          position: "fixed", inset: 0, zIndex: 100000,
          background: "rgba(0,0,0,0.38)",
          backdropFilter: "blur(2px)",
          opacity: minimizing ? 0 : 1,
          transition: "opacity 0.3s",
        }}
      />

      {/* Modal window */}
      <div
        className={minimizing ? "vcm-exit" : "vcm-enter vcm-root"}
        onClick={e => e.stopPropagation()}
        style={{
          position: "fixed",
          top: isMobile ? 6 : "50%",
          bottom: isMobile ? "calc(60px + env(safe-area-inset-bottom, 0px))" : "auto",
          left: "50%",
          transform: isMobile ? "translateX(-50%)" : "translate(-50%, -50%)",
          zIndex: 100001,
          width:  isMobile ? "96vw" : "min(94vw, 660px)",
          height: isMobile ? "calc(100dvh - 6px - 60px - env(safe-area-inset-bottom, 0px))" : "min(86vh, 700px)",
          maxHeight: isMobile ? "calc(100dvh - 6px - 60px - env(safe-area-inset-bottom, 0px))" : "min(86vh, 700px)",
          background: "#FFFCF5",
          borderRadius: 20,
          boxShadow: "0 32px 80px rgba(44,26,14,0.22), 0 4px 20px rgba(0,0,0,0.1)",
          border: "1.5px solid rgba(196,122,46,0.18)",
          display: "flex",
          flexDirection: "column",
          fontFamily: font,
          overflow: "hidden",
        }}
      >
        {/* ── Header ── */}
        <div style={{ background: isConcierge ? "linear-gradient(135deg,#0369a1 0%,#0284c7 100%)" : "linear-gradient(135deg,#2C1A0E 0%,#4A2810 100%)", padding: "14px 18px", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          {/* Back to Active Chats button */}
          {fromActiveChats && (
            <button
              onClick={() => {
                closeChat();
                document.dispatchEvent(new CustomEvent("tendr:open-active-chats"));
              }}
              title="Back to all chats"
              style={{ width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", fontSize: 16, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
            >‹</button>
          )}
          <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: 17, flexShrink: 0 }}>
            {isAllBookings ? "📦" : (vendor?.name || "V")[0].toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {isAllBookings
                ? (chatState?.funEventDetails?.vendorName
                    ? `Enquiry — ${chatState.funEventDetails.vendorName}`
                    : "My Order")
                : (vendor?.name || "Vendor")}
            </div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)" }}>
              {isAllBookings
                ? (chatState?.funEventDetails?.serviceType || "Tendr Team") + " · My Order"
                : (vendor?.serviceType || "Service") + " · " + (approved ? "Chat active" : "Awaiting approval")}
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={handleMinimize}
              title="Minimise (Esc)"
              style={{ width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", fontSize: 18, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1, paddingBottom: 3 }}
            >—</button>
            <button
              onClick={handleMinimize}
              title="Minimise chat"
              style={{ width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            >✕</button>
          </div>
        </div>

        {/* ── Event details bar (always visible if form data exists) ── */}
        {formLines.length > 0 && (
          <div style={{ background: "rgba(196,122,46,0.06)", borderBottom: "1px solid rgba(196,122,46,0.12)", padding: "10px 18px", flexShrink: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Your Event Details</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {formLines.map(({ label, value }) => (
                <span key={label} style={{ fontSize: 12, fontWeight: 500, background: "#fff", borderRadius: 100, padding: "3px 11px", color: "#6B3A1F", border: "1px solid rgba(196,122,46,0.2)" }}>
                  <b style={{ color: "#C47A2E" }}>{label}:</b> {value}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Services & Prices header — collapsible strip ── */}
        {isAllBookings && orderPlans.length > 0 && (() => {
          const BK = { occasions: 'Occasions', 'fun-activities': 'Fun Activities', stationery: 'Stationery', 'gift-hampers': 'Gift Hampers', 'you-do-it': 'You Do It', 'let-us-do-it': 'Let Us Do It', 'vendor-enquiry': 'Vendor' };
          const confirmed = orderPlans.filter(p => p.quotedPrice > 0);
          const total = confirmed.reduce((s, p) => s + p.quotedPrice, 0);
          return (
            <div style={{ flexShrink: 0, borderBottom: "1px solid rgba(196,122,46,0.15)", background: "#FDF9F2" }}>
              {/* Collapsed row — always visible */}
              <button
                onClick={() => setPlansHeaderOpen(v => !v)}
                style={{ width: "100%", padding: "9px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "transparent", border: "none", cursor: "pointer", fontFamily: font, gap: 8 }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  <span style={{ fontSize: 13 }}>📦</span>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "#C47A2E", whiteSpace: "nowrap" }}>Services</span>
                  <span style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", whiteSpace: "nowrap" }}>{confirmed.length}/{orderPlans.length} priced</span>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", overflow: "hidden", maxHeight: 20 }}>
                    {orderPlans.map(p => {
                      const name = p.bookingType === 'vendor-enquiry' ? (p.vendorName || 'Vendor') : (BK[p.bookingType] || p.bookingType);
                      return (
                        <span key={p._id} style={{ fontSize: 10, fontWeight: 600, color: p.quotedPrice > 0 ? "#15803d" : "rgba(107, 58, 31, 0.7)", background: p.quotedPrice > 0 ? "rgba(21,128,61,0.1)" : "rgba(155,116,80,0.08)", borderRadius: 100, padding: "2px 7px", whiteSpace: "nowrap" }}>
                          {name}{p.quotedPrice > 0 ? ` ✓` : ""}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                  {total > 0 && <span style={{ fontSize: 12, fontWeight: 800, color: "#C47A2E" }}>₹{total.toLocaleString('en-IN')}</span>}
                  <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>{plansHeaderOpen ? "▲" : "▼"}</span>
                </div>
              </button>
              {/* Expanded dropdown */}
              {plansHeaderOpen && (
                <div style={{ padding: "0 16px 12px", display: "flex", flexDirection: "column", gap: 7 }}>
                  {orderPlans.map(p => {
                    const name = p.bookingType === 'vendor-enquiry' ? (p.vendorName || 'Vendor') : (BK[p.bookingType] || p.bookingType);
                    return (
                      <div key={p._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", borderRadius: 9, background: "#fff", border: "1px solid rgba(196,122,46,0.12)" }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{name}</div>
                          {p.bookingType === 'vendor-enquiry' && p.bookingType !== name && (
                            <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>{p.eventType || 'Vendor Enquiry'}</div>
                          )}
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 800, color: p.quotedPrice > 0 ? "#15803d" : "rgba(107, 58, 31, 0.7)", fontStyle: p.quotedPrice > 0 ? "normal" : "italic" }}>
                          {p.quotedPrice > 0 ? `₹${p.quotedPrice.toLocaleString('en-IN')}` : "Pending"}
                        </span>
                      </div>
                    );
                  })}
                  {total > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800, color: "#C47A2E", paddingTop: 4, borderTop: "1px solid rgba(196,122,46,0.12)", marginTop: 2 }}>
                      <span>Total confirmed</span>
                      <span>₹{total.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ── Messages / Bot area ── */}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
          <div ref={messagesTopRef} />

          {/* Bot questions (new chats only) */}
          {!botDone && (
            <>
              {botStep === 0 && (
                <div style={{ alignSelf: "flex-start", maxWidth: "82%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#1a1a1a", lineHeight: 1.55 }}>
                  {wizardPrefilled
                    ? <>✓ We've pre-filled your answers from last time — just confirm or change each one to connect with <strong>{vendor?.name}</strong>.</>
                    : <>👋 A few quick questions before connecting you with <strong>{vendor?.name}</strong>.</>
                  }
                </div>
              )}
              {botFlow.slice(0, botStep).map((step, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ alignSelf: "flex-start", maxWidth: "80%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "9px 13px", boxShadow: "0 1px 5px rgba(0,0,0,0.05)", fontSize: 13, color: "#1a1a1a" }}>{step.question}</div>
                  <div style={{ alignSelf: "flex-end", maxWidth: "80%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: "16px 16px 4px 16px", padding: "9px 13px", fontSize: 13, color: "#fff", fontWeight: 600 }}>{botAnswers[step.key]}</div>
                </div>
              ))}
              {botStep < botFlow.length && (() => {
                const cur = botFlow[botStep];
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ alignSelf: "flex-start", maxWidth: "82%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#1a1a1a", lineHeight: 1.5 }}>{cur.question}</div>
                    {cur.type === "text" || botOtherMode
                      ? <BotTextInput
                          onSubmit={(val) => { setBotOtherMode(false); handleBotAnswer(val); }}
                          placeholder={botOtherMode ? "Describe what you need…" : "Type your answer…"}
                          defaultValue={wizardPrefilled && !botOtherMode ? (botAnswers[cur.key] || "") : ""}
                        />
                      : cur.multi
                      ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                            {cur.options.map(opt => {
                              const checked = multiSelected.includes(opt);
                              return (
                                <button key={opt}
                                  onClick={() => setMultiSelected(prev => prev.includes(opt) ? prev.filter(o => o !== opt) : [...prev, opt])}
                                  style={{ padding: "8px 16px", borderRadius: 100, border: `1.5px solid ${checked ? "#C47A2E" : "rgba(196,122,46,0.4)"}`, background: checked ? "rgba(196,122,46,0.14)" : "#fff", color: checked ? "#7A4010" : "#C47A2E", fontSize: 13, fontWeight: checked ? 700 : 600, cursor: "pointer", fontFamily: font, transition: "all 0.15s" }}
                                >{checked ? `✓ ${opt}` : opt}</button>
                              );
                            })}
                          </div>
                          <button onClick={() => multiSelected.length > 0 && handleBotAnswer(multiSelected.join(", "))}
                            disabled={multiSelected.length === 0}
                            style={{ alignSelf: "flex-start", padding: "8px 20px", borderRadius: 100, border: "none", background: multiSelected.length > 0 ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "rgba(196,122,46,0.25)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: multiSelected.length > 0 ? "pointer" : "not-allowed", fontFamily: font }}
                          >Continue{multiSelected.length > 0 ? ` (${multiSelected.length})` : ""}</button>
                        </div>
                      )
                      : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                          {cur.options.map(opt => {
                            const isSaved = wizardPrefilled && opt === botAnswers[cur.key];
                            return (
                              <button key={opt} onClick={() => handleBotAnswer(opt)}
                                style={{ padding: "8px 16px", borderRadius: 100, border: `1.5px solid ${isSaved ? "#C47A2E" : opt === OTHER_OPTION ? "rgba(139,69,19,0.25)" : "rgba(196,122,46,0.4)"}`, background: isSaved ? "rgba(196,122,46,0.14)" : opt === OTHER_OPTION ? "#f9f9f9" : "#fff", color: isSaved ? "#7A4010" : opt === OTHER_OPTION ? "rgba(107, 58, 31, 0.7)" : "#C47A2E", fontSize: 13, fontWeight: isSaved ? 700 : 600, cursor: "pointer", fontFamily: font, transition: "all 0.15s" }}
                                onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.08)"; }}
                                onMouseLeave={e => { e.currentTarget.style.background = isSaved ? "rgba(196,122,46,0.14)" : opt === OTHER_OPTION ? "#f9f9f9" : "#fff"; }}
                              >{isSaved ? `✓ ${opt}` : opt}</button>
                            );
                          })}
                        </div>
                      )}
                  </div>
                );
              })()}
            </>
          )}

          {/* Package selection step */}
          {showPkgStep && !botDone && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 0" }}>
              <div style={{ alignSelf: "flex-start", maxWidth: "84%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#1a1a1a", lineHeight: 1.5 }}>
                📦 Would you like to choose a package? This helps us give you a faster quote.
              </div>
              {chatPackages.map(p => {
                const key = p.tier;
                const open = !!pkgExpanded[key];
                const sel = selectedPkg === key;
                return (
                  <div key={key} style={{ borderRadius: 12, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.05)" : "#FFFCF5", overflow: "hidden", cursor: "pointer" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px" }}
                      onClick={() => setSelectedPkg(sel ? null : key)}>
                      <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: sel ? "#C47A2E" : "transparent", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {sel && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff" }} />}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{key}</div>
                        {p.guests && <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", marginTop: 1 }}>{p.guests} guests</div>}
                      </div>
                      <button onClick={e => { e.stopPropagation(); setPkgExpanded(x => ({ ...x, [key]: !open })); }}
                        style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, padding: "2px 4px", transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>⌄</button>
                    </div>
                    {open && (
                      <div style={{ padding: "0 14px 12px", borderTop: "1px solid rgba(196,122,46,0.1)" }}>
                        {p.items ? (
                          <ul style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 3 }}>
                            {p.items.map(item => (
                              <li key={item} style={{ fontSize: 12, color: "#6B3A1F", lineHeight: 1.5, display: "flex", alignItems: "center", gap: 6 }}>
                                <span style={{ color: "#C47A2E", fontSize: 10 }}>•</span>{item}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p style={{ fontSize: 12, color: "#6B3A1F", lineHeight: 1.6, margin: "8px 0 0" }}>{p.desc}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                {selectedPkg && (
                  <button onClick={() => handlePkgConfirm(selectedPkg)}
                    style={{ flex: 2, padding: "11px 0", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                    Continue with {selectedPkg} →
                  </button>
                )}
                <button onClick={() => handlePkgConfirm(null)}
                  style={{ flex: 1, padding: "11px 0", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                  Skip
                </button>
              </div>
            </div>
          )}

          {/* Package selection confirmed bubble — only shown during active bot flow */}
          {confirmedPkg && !showPkgStep && !approved && !botDone && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ alignSelf: "flex-start", maxWidth: "80%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "9px 13px", boxShadow: "0 1px 5px rgba(0,0,0,0.05)", fontSize: 13, color: "#1a1a1a" }}>📦 Which package suits your needs?</div>
              <div style={{ alignSelf: "flex-end", maxWidth: "80%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: "16px 16px 4px 16px", padding: "9px 13px", fontSize: 13, color: "#fff", fontWeight: 600 }}>{confirmedPkg}</div>
            </div>
          )}

          {/* Cuisine step — Caterer only, after package */}
          {showCuisineStep && !botDone && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 0" }}>
              <div style={{ alignSelf: "flex-start", maxWidth: "84%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#1a1a1a", lineHeight: 1.5 }}>
                🍛 What cuisine are you looking for?
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {Object.keys(CATERER_DISHES).filter(c => c !== "Other").map(cuisine => (
                  <button key={cuisine} onClick={() => handleCuisineSelect(cuisine)}
                    style={{ padding: "8px 15px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.4)", background: "#fff", color: "#C47A2E", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: font, transition: "all 0.12s" }}
                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.08)"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = "#fff"; }}
                  >{cuisine}</button>
                ))}
                <button onClick={() => handleCuisineSelect("Other")}
                  style={{ padding: "8px 15px", borderRadius: 100, border: "1.5px dashed rgba(196,122,46,0.35)", background: "#f9f9f9", color: "rgba(107, 58, 31, 0.7)", fontSize: 12.5, fontWeight: 500, cursor: "pointer", fontFamily: font }}>
                  Other…
                </button>
              </div>
              <button onClick={() => { setShowCuisineStep(false); setBotDone(true); botDoneRef.current = true; openConversation(botAnswersRef.current); }}
                style={{ alignSelf: "flex-start", padding: "6px 14px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.2)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 12, cursor: "pointer", fontFamily: font }}>
                Skip dish selection →
              </button>
            </div>
          )}

          {/* Dish picker step — Caterer only, after cuisine selected */}
          {showDishStep && !botDone && wizardCuisine && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 0" }}>
              <div style={{ alignSelf: "flex-start", maxWidth: "84%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#1a1a1a", lineHeight: 1.5 }}>
                🍽️ Pick your dishes from the <b>{wizardCuisine}</b> menu — limited to your package:
              </div>
              <FullMenuCard
                payload={{ pkg: confirmedPkg?.replace(" Package", "").split(" — ")[0] || "Free", cuisines: [wizardCuisine] }}
                onSend={handleWizardDishSend}
              />
              <button onClick={() => { setShowDishStep(false); setBotDone(true); botDoneRef.current = true; openConversation(botAnswersRef.current); }}
                style={{ alignSelf: "flex-start", padding: "6px 14px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.2)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 12, cursor: "pointer", fontFamily: font }}>
                Skip dish selection →
              </button>
            </div>
          )}

          {/* Reference photo step (Decorator only) */}
          {showPhotoStep && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 0" }}>
              <div style={{ alignSelf: "flex-start", maxWidth: "84%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", fontSize: 13, color: "#1a1a1a", lineHeight: 1.5 }}>
                🖼️ Would you like to add reference photos? It helps the decorator understand your style.
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <label style={{ flex: 1, padding: "10px 0", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                  📷 Upload
                  <input type="file" multiple accept="image/*" style={{ display: "none" }} onChange={handlePhotoUpload} />
                </label>
                <button onClick={() => { setGalleryMode("wizard"); openGallery(); }}
                  style={{ flex: 2, padding: "10px 0", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  🖼️ Choose from Gallery
                </button>
              </div>
              {selectedRefPhotos.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", marginBottom: 6 }}>{selectedRefPhotos.length} photo{selectedRefPhotos.length !== 1 ? "s" : ""} selected</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
                    {selectedRefPhotos.map((p, i) => (
                      <img key={i} src={p.src} alt="" style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover", borderRadius: 8, display: "block" }} />
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                {selectedRefPhotos.length > 0 && (
                  <button onClick={() => handlePhotoConfirm(selectedRefPhotos)}
                    style={{ flex: 2, padding: "10px 0", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                    Send {selectedRefPhotos.length} photo{selectedRefPhotos.length !== 1 ? "s" : ""} →
                  </button>
                )}
                <button onClick={() => handlePhotoConfirm([])}
                  style={{ flex: 1, padding: "10px 0", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                  Skip
                </button>
              </div>
            </div>
          )}

          {/* Q&A recap as chat bubbles — new chats only, shown below bot flow */}
          {botDone && !approved && !isExistingChat && botFlow.filter(s => botAnswers[s.key]).length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {botFlow.filter(s => botAnswers[s.key]).map((step, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ alignSelf: "flex-start", maxWidth: "80%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "9px 13px", boxShadow: "0 1px 5px rgba(0,0,0,0.05)", fontSize: 13, color: "#1a1a1a" }}>{step.question}</div>
                  <div style={{ alignSelf: "flex-end", maxWidth: "80%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: "16px 16px 4px 16px", padding: "9px 13px", fontSize: 13, color: "#fff", fontWeight: 600 }}>{botAnswers[step.key]}</div>
                </div>
              ))}
              {confirmedPkg && (() => {
                const tier = confirmedPkg.replace(" Package", "");
                const pkg = chatPackages.find(p => p.tier === tier);
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ alignSelf: "flex-start", maxWidth: "80%", background: "#fff", borderRadius: "16px 16px 16px 4px", padding: "9px 13px", boxShadow: "0 1px 5px rgba(0,0,0,0.05)", fontSize: 13, color: "#1a1a1a" }}>📦 Which package suits your needs?</div>
                    <div style={{ alignSelf: "flex-end", maxWidth: "84%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: "16px 16px 4px 16px", padding: "9px 13px", fontSize: 13, color: "#fff", fontWeight: 600, whiteSpace: "pre-wrap" }}>
                      {confirmedPkg}{pkg?.items?.length ? "\n" + pkg.items.join(" · ") : ""}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Tendr Team smart Q&A suggestions (no-wizard mode) */}
          {isSkipBot && isConcierge && messages.length === 0 && (
            <div style={{ alignSelf: "stretch" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Things you can ask us</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {TENDR_TEAM_QA.map(({ q }) => (
                  <button key={q} onClick={() => handleTendrQ(q)}
                    style={{ padding: "10px 14px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.22)", background: "#fff", color: "#3D1F0A", fontSize: 12.5, fontWeight: 500, cursor: "pointer", fontFamily: font, transition: "all 0.12s", lineHeight: 1.4, textAlign: "left", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}
                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.06)"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.45)"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.22)"; }}
                  >
                    <span>{q}</span>
                    <span style={{ color: "#C47A2E", fontSize: 14, flexShrink: 0 }}>→</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Smart Plan pending state — shown while admin hasn't accepted yet */}
          {isSmartPlan && !approved && (
            <div style={{ alignSelf: "stretch", margin: "12px 4px 4px", display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ textAlign: "center", padding: "20px 16px 8px" }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>✨</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", lineHeight: 1.45, marginBottom: 6 }}>
                  Your Smart Plan is under review
                </div>
                <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.6 }}>Our team is checking vendor availability for your event. We'll get back to you soon!</div>
              </div>
              <div style={{ background: "rgba(196,122,46,0.06)", border: "1.5px solid rgba(196,122,46,0.18)", borderRadius: 14, padding: "14px 18px", textAlign: "left" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>What happens next</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    { icon: "⏱️", text: "We'll review your plan within a few hours" },
                    { icon: "✅", text: "Once accepted, this chat opens for you to ask questions" },
                    { icon: "💳", text: "After vendors are confirmed, you can pay through the pay button" },
                  ].map(({ icon, text }) => (
                    <div key={text} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                      <span style={{ flexShrink: 0 }}>{icon}</span>
                      <span style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.5 }}>{text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Waiting state — shown while chat is pending, even if summary message is present */}
          {!isSkipBot && botDone && !approved && !isSmartPlan && messages.length <= 1 && (
            <div style={{ alignSelf: "stretch", margin: "12px 4px 4px", display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ textAlign: "center", padding: "20px 16px 8px" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>✦ In Progress</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", lineHeight: 1.45, marginBottom: 6 }}>
                  Our team is personally reaching out<br />to <span style={{ color: "#C47A2E" }}>{vendor?.name}</span> for you.
                </div>
                <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.6 }}>Sit back — we handle the coordination so you don't have to.</div>
              </div>
              <div style={{ background: "rgba(196,122,46,0.06)", border: "1.5px solid rgba(196,122,46,0.18)", borderRadius: 14, padding: "14px 18px", textAlign: "left" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>📲 What happens next</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    { icon: "⏱️", text: "You'll hear back within 2 hours" },
                    { icon: "💬", text: "We'll notify you on WhatsApp once vendor confirms" },
                    { icon: "✅", text: "Once approved, open it from Active Chats at the bottom right" },
                  ].map(({ icon, text }) => (
                    <div key={text} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                      <span style={{ flexShrink: 0 }}>{icon}</span>
                      <span style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.5 }}>{text}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg,rgba(196,122,46,0.1),rgba(204,171,74,0.08))", border: "1.5px solid rgba(196,122,46,0.28)", borderRadius: 12, padding: "12px 14px" }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>📲</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#C47A2E", marginBottom: 2 }}>Install the Tendr App</div>
                  <div style={{ fontSize: 11, color: "#6B3A1F", lineHeight: 1.4 }}>Get notified the moment {vendor?.name} responds.</div>
                </div>
                <button onClick={() => canInstall ? triggerInstall() : window.open("/install", "_self")} style={{ flexShrink: 0, padding: "6px 12px", borderRadius: 8, background: "#C47A2E", color: "#fff", fontSize: 11, fontWeight: 700, border: "none", cursor: "pointer", whiteSpace: "nowrap" }}>
                  Install →
                </button>
              </div>
            </div>
          )}

          {/* Approval celebration — confetti + connected moment (not for Tendr Team) */}
          {!isSkipBot && justApproved && (
            <div style={{ alignSelf: "stretch", margin: "8px 4px", display: "flex", flexDirection: "column", gap: 10 }}>
              {/* Confetti burst */}
              <div style={{ position: "relative", height: 0, overflow: "visible", pointerEvents: "none" }}>
                {[...Array(18)].map((_, i) => {
                  const colors = ["#C47A2E","#CCAB4A","#ec4899","#22c55e","#3b82f6","#f59e0b","#a855f7"];
                  const color = colors[i % colors.length];
                  const left = `${8 + (i * 5.2) % 84}%`;
                  const delay = `${(i * 0.09).toFixed(2)}s`;
                  const size = 6 + (i % 4) * 2;
                  return (
                    <div key={i} style={{
                      position: "absolute", top: -10, left,
                      width: size, height: size,
                      borderRadius: i % 3 === 0 ? "50%" : 2,
                      background: color,
                      animation: `confetti-fall 1.4s ${delay} ease-in forwards`,
                      opacity: 0,
                    }} />
                  );
                })}
              </div>
              {/* Connected moment */}
              <div style={{ textAlign: "center", padding: "18px 16px 10px", background: "linear-gradient(135deg,rgba(196,122,46,0.07),rgba(204,171,74,0.05))", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.2)" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>🎉</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: "#2C1A0E", marginBottom: 4 }}>You're connected!</div>
                <div style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.6 }}>
                  {vendor?.name} has been notified.<br />Start the conversation below.
                </div>
                <button onClick={() => setJustApproved(false)}
                  style={{ marginTop: 12, padding: "7px 20px", borderRadius: 20, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  Start Chatting →
                </button>
              </div>
              {/* Install Tendr */}
              {canInstall && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg,rgba(196,122,46,0.1),rgba(204,171,74,0.08))", border: "1.5px solid rgba(196,122,46,0.28)", borderRadius: 12, padding: "12px 14px" }}>
                  <span style={{ fontSize: 22, flexShrink: 0 }}>📲</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#C47A2E", marginBottom: 2 }}>Never miss a reply</div>
                    <div style={{ fontSize: 11, color: "#6B3A1F", lineHeight: 1.4 }}>Install Tendr to get instant notifications from {vendor?.name}.</div>
                  </div>
                  <button onClick={triggerInstall} style={{ flexShrink: 0, padding: "6px 12px", borderRadius: 8, background: "#C47A2E", color: "#fff", fontSize: 11, fontWeight: 700, border: "none", cursor: "pointer", whiteSpace: "nowrap" }}>
                    Install →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Finalised banner — shows when returning to an already-finalised chat */}
          {isThisVendorFinalised && (
            <div style={{ alignSelf: "stretch", background: "linear-gradient(135deg,rgba(21,128,61,0.1),rgba(34,197,94,0.07))", border: "1.5px solid rgba(21,128,61,0.25)", borderRadius: 12, padding: "10px 14px", display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#15803d,#22c55e)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>✓</div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#15803d" }}>{isBaatKaro ? "Plan Confirmed ✓" : "Vendor Finalised"}</div>
                <div style={{ fontSize: 11, color: "#6B7450" }}>{isBaatKaro ? "Your plan with Tendr Team is confirmed." : `You've selected ${vendor?.name} for your event.`}</div>
              </div>
            </div>
          )}

          {/* Chat messages */}
          {messages.length > 0 && messages.map((msg, i) => (
            <div key={i} style={{ alignSelf: msg.sender === "user" ? "flex-end" : msg.sender === "system" ? "center" : "flex-start", maxWidth: "80%" }}>
              {msg.sender === "system" ? (
                <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", textAlign: "center", padding: "2px 8px" }}>{renderMsg(msg.text)}</div>
              ) : (
                <div style={{
                  background: msg.sender === "user" ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#fff",
                  color: msg.sender === "user" ? "#fff" : "#1a1a1a",
                  padding: "9px 13px",
                  borderRadius: msg.sender === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  fontSize: 13, lineHeight: 1.5,
                  boxShadow: msg.sender === "user" ? "0 2px 8px rgba(196,122,46,0.25)" : "0 1px 4px rgba(0,0,0,0.07)",
                }}>
                  {renderMsg(msg.text)}
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* ── Input + action bar ── */}
        <div style={{ borderTop: "1px solid rgba(196,122,46,0.1)", padding: "10px 14px 10px", flexShrink: 0, background: "#fff", position: "relative" }}>
          {/* Reference photos — Decorator live chat only */}
          {(approved || isExistingChat) && vendor?.serviceType === "Decorator" && !messagesLoading && (
            <div style={{ borderTop: "1px solid rgba(196,122,46,0.08)", background: "#FDFCF8" }}>
              <button onClick={() => setShowRefPhotoBar(p => !p)}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "5px 12px", background: "none", border: "none", cursor: "pointer", fontFamily: font }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", letterSpacing: "0.08em", textTransform: "uppercase" }}>Share Photos</span>
                <span style={{ fontSize: 12, color: "#C47A2E", transition: "transform 0.2s", display: "inline-block", transform: showRefPhotoBar ? "rotate(180deg)" : "rotate(0deg)" }}>▾</span>
              </button>
              {showRefPhotoBar && (
                <div style={{ padding: "4px 12px 10px", display: "flex", gap: 8 }}>
                  <label style={{ flex: 1, padding: "8px 0", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                    📷 Device
                    <input type="file" multiple accept="image/*" style={{ display: "none" }} onChange={handleLiveChatPhotoUpload} />
                  </label>
                  <button onClick={() => { setGalleryMode("livechat"); openGallery(); }}
                    style={{ flex: 2, padding: "8px 0", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                    🖼️ From Gallery
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Suggested questions — hidden by default, toggled by arrow (not shown in Tendr Team mode) */}
          {!isSkipBot && (approved || isExistingChat) && !messagesLoading && (() => {
            const QA = {
              Photographer: ["What is your style — candid or traditional?","How many hours are included?","Do you have backup equipment?","How long for edited photos?","Can we see a full gallery?"],
              Decorator:    ["Can you visit the venue first?","Do you handle setup and cleanup?","Can you work with our colour theme?","What is your cancellation policy?","Do you provide fresh or artificial flowers?"],
              Caterer:      ["Is your quote per plate or flat fee?","Can we do a tasting?","Do you handle serving staff?","What is included — crockery, chafing dishes?","What is your minimum guest count?"],
              "DJ Setup":   ["Do you do a playlist session before the event?","Can you take guest requests?","What if equipment fails?","Do you provide sound and lighting both?","How early do you arrive to set up?"],
              SmartPlan:    ["Which vendors have you shortlisted for me?","Can I change my event date?","What is the total estimated budget?","How long until everything is confirmed?","Can I add more vendor categories?"],
              Concierge:    ["Which vendors have you shortlisted for me?","Can I change my event date?","What is the total estimated budget?","How long until everything is confirmed?","Can I add more vendor categories?"],
              "Baat Karo":       ["Aap kis date ke liye plan kar rahe hain?","Budget kitna rakha hai?","Konsi services chahiye — caterer, decorator, DJ?","Kitne guests honge?","Kab tak reply mil jayega?"],
"Gift Hampers":     ["Kaunse occasion ke liye hamper chahiye?","Budget kitna hai per piece?","Kitne pieces chahiye?","Koi specific items ya theme?","Delivery kahan chahiye?"],
              "Occasions":        ["Kaunsa occasion hai?","Kitne guests honge?","Date aur location?","Budget range?","Koi specific theme ya requirements?"],
            };
            const questions = QA[vendor?.serviceType] || (isBaatKaro ? QA["Baat Karo"] : isConcierge ? QA.Concierge : ["What packages do you offer?","What is your availability?","Can you share pricing?","What is included?","Can we schedule a call?"]);
            return (
              <div style={{ borderTop: "1px solid rgba(196,122,46,0.08)", background: "#FDFCF8" }}>
                <button onClick={() => setShowSuggestions(p => !p)}
                  style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "5px 12px", background: "none", border: "none", cursor: "pointer", fontFamily: font }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", letterSpacing: "0.08em", textTransform: "uppercase" }}>Quick questions</span>
                  <span style={{ fontSize: 12, color: "#C47A2E", transition: "transform 0.2s", display: "inline-block", transform: showSuggestions ? "rotate(180deg)" : "rotate(0deg)" }}>▾</span>
                </button>
                {showSuggestions && (
                  <div style={{ padding: "4px 12px 8px", display: "flex", gap: 5, flexWrap: "wrap" }}>
                    {questions.map(q => (
                      <button key={q} onClick={() => { sendText(q); setShowSuggestions(false); }}
                        style={{ whiteSpace: "nowrap", padding: "4px 10px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.22)", background: "#fff", color: "#6B3A1F", fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: font, transition: "all 0.12s" }}
                        onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.07)"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.45)"; }}
                        onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.22)"; }}
                      >{q}</button>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}


          {(approved || isExistingChat) ? (
            <>
              {/* Vendor enquiry wizard MCQ chips */}
              {vendorEnquiryBotActive && veFlow[veStep]?.options && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 10 }}>
                  {veFlow[veStep].options.map(opt => (
                    <button key={opt} onClick={() => sendText(opt)}
                      style={{ fontSize: 12, fontWeight: 600, padding: "6px 13px", borderRadius: 100, background: "#fff", border: "1.5px solid rgba(196,122,46,0.28)", color: "#2C1A0E", cursor: "pointer", fontFamily: font, transition: "all 0.15s" }}
                      onMouseEnter={e => { e.currentTarget.style.background = "rgba(196,122,46,0.07)"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.5)"; }}
                      onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.borderColor = "rgba(196,122,46,0.28)"; }}
                    >{opt}</button>
                  ))}
                </div>
              )}
              {/* Booking submitted — chat locked until admin marks payment done */}
              {bookingSubmitted && (
                <div style={{ background: "linear-gradient(135deg,#eff6ff,#dbeafe)", border: "1.5px solid #93c5fd", borderRadius: 10, padding: "10px 14px", marginBottom: 8, textAlign: "center" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#0369a1", marginBottom: 2 }}>Booking Submitted</div>
                  <div style={{ fontSize: 11, color: "#1e40af" }}>Chat is locked — awaiting payment confirmation from Tendr</div>
                </div>
              )}
              {/* Decor camera modal — occasions/concierge chat only */}
              {decorCamOpen && (
                <div style={{ position: "fixed", inset: 0, zIndex: 10010, background: "rgba(28,9,0,0.65)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
                  onClick={e => { if (e.target === e.currentTarget) setDecorCamOpen(false); }}>
                  <div style={{ width: "100%", maxWidth: 640, background: "#FFFCF5", borderRadius: "20px 20px 0 0", padding: "20px 18px 32px", maxHeight: "93dvh", overflowY: "auto", fontFamily: font }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                      <div>
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.12em" }}>AI Tool</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: "#1C0900", marginTop: 2 }}>Analyse your venue</div>
                        <div style={{ fontSize: 12, color: "rgba(28,9,0,0.5)", marginTop: 2 }}>Results will be sent to chat for decor package suggestions</div>
                      </div>
                      <button onClick={() => setDecorCamOpen(false)}
                        style={{ width: 32, height: 32, borderRadius: "50%", border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", cursor: "pointer", fontSize: 16, color: "rgba(107, 58, 31, 0.7)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font }}>×</button>
                    </div>
                    <DecorAnalyzer
                      compact
                      onClose={() => setDecorCamOpen(false)}
                      onAnalysisComplete={(a) => {
                        setDecorCamOpen(false);
                        const lines = [
                          `📷 *Venue Analysis for Decor Planning*`,
                          ``,
                          `Space: ${a.spaceType}${a.style ? ` · ${a.style}` : ""}`,
                          a.spaceSummary ? a.spaceSummary : "",
                          ``,
                          `*What I see in my space:*`,
                          ...(a.existingElements||[]).map(e => `• ${e}`),
                          ``,
                          `*Top decoration ideas for this space:*`,
                          ...(a.topPicks||[]).map(p => `• ${p.title}${p.cost ? ` (${p.cost})` : ""}`),
                          ``,
                          `*Zones to focus on:*`,
                          ...(a.decorZones||[]).slice(0,4).map(z => `• ${z.zone}: ${z.suggestion}`),
                          ``,
                          `Based on this, can you suggest specific decor packages that would work well for this space?`,
                        ].filter(l => l !== undefined).join("\n");
                        sendText(lines);
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Message row */}
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                {/* Venue photo analyser button */}
                <button
                  onClick={() => setDecorCamOpen(true)}
                  title="Analyse your venue for decor suggestions"
                  style={{ width: 34, height: 34, borderRadius: "50%", background: "#f5f0ea", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, cursor: "pointer", flexShrink: 0, border: "none" }}
                >
                  📷
                </button>
                <label title="Attach image" style={{ width: 34, height: 34, borderRadius: "50%", background: "#f5f0ea", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, cursor: (approved && !bookingSubmitted) ? "pointer" : "not-allowed", flexShrink: 0, opacity: (approved && !bookingSubmitted) ? 1 : 0.4 }}>
                  📌
                  <input type="file" accept="image/*" style={{ display: "none" }} onChange={(approved && !bookingSubmitted) ? sendImage : undefined} disabled={!approved || bookingSubmitted} />
                </label>
                <label title="Attach a file" style={{ width: 34, height: 34, borderRadius: "50%", background: "#f5f0ea", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, cursor: (approved && !bookingSubmitted) ? "pointer" : "not-allowed", flexShrink: 0, opacity: (approved && !bookingSubmitted) ? 1 : 0.4 }}>
                  📎
                  <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx" style={{ display: "none" }} onChange={(approved && !bookingSubmitted) ? sendFile : undefined} disabled={!approved || bookingSubmitted} />
                </label>
                <input
                  value={text}
                  onChange={e => (approved && !bookingSubmitted) && setText(e.target.value)}
                  onKeyDown={e => (approved && !bookingSubmitted) && e.key === "Enter" && !e.shiftKey && sendText()}
                  placeholder={bookingSubmitted ? "Awaiting payment confirmation…" : vendorEnquiryBotActive ? (veFlow[veStep]?.hint || "Type your answer…") : myOrderBotActive ? (MY_ORDER_BOT_QS[myOrderBotStep]?.hint || "Type your answer…") : approved ? "Write your message…" : "Waiting for approval…"}
                  disabled={!approved || bookingSubmitted}
                  style={{ flex: 1, padding: "9px 14px", borderRadius: 100, border: `1.5px solid ${(approved && !bookingSubmitted) ? "rgba(196,122,46,0.22)" : "rgba(0,0,0,0.08)"}`, fontSize: 13, fontFamily: font, outline: "none", background: (approved && !bookingSubmitted) ? "#fff" : "#f5f5f5", color: (approved && !bookingSubmitted) ? "inherit" : "#bbb", cursor: (approved && !bookingSubmitted) ? "text" : "not-allowed" }}
                />
                <button onClick={sendText} disabled={!text.trim() || !approved || bookingSubmitted}
                  style={{ width: 36, height: 36, borderRadius: "50%", border: "none", background: (text.trim() && approved && !bookingSubmitted) ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#e5e7eb", color: "#fff", cursor: (text.trim() && approved && !bookingSubmitted) ? "pointer" : "not-allowed", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  ➤
                </button>
              </div>
              {/* Book Other Vendors — shows after vendor is finalised, not for Baat Karo */}
              {isThisVendorFinalised && !isBaatKaro && (() => {
                return (
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                      <button
                        onClick={() => { closeChat(); router.navigate("/listings"); }}
                        style={{ flex: 1, padding: "11px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 13, fontWeight: 700, fontFamily: "'Outfit', sans-serif", cursor: "pointer" }}
                      >
                        Book Other Vendors
                      </button>
                    </div>
                  </div>
                );
              })()}
              {/* Action buttons row — only after chat is approved and before plan is finalised */}
              {approved && !isThisVendorFinalised && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
                  {!chatCompleted ? (
                    <p style={{ fontSize: 11, color: "#6B3A1F", margin: 0, fontWeight: 600, borderLeft: "3px solid #C47A2E", paddingLeft: 8, lineHeight: 1.4 }}>
                      Click <b>Mark as Done</b> when {isBaatKaro ? "price & plan is confirmed" : isConcierge ? "plan is ready" : "price is finalised"}
                    </p>
                  ) : <span />}
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button
                    onClick={() => {
                      if (isDirectChat && !adminReplied) return;
                      setChatCompleted(true);
                      if (vendor?._id) {
                        localStorage.setItem(`tendr:chat-done:${vendor._id}`, "1");
                        try { const t = localStorage.getItem("tendr_token") || localStorage.getItem("jwt"); if (t) import("../utils/progressSync").then(m => m.scheduleSyncToServer(t)); } catch {}
                      }
                    }}
                    disabled={chatCompleted || (isDirectChat && !adminReplied)}
                    title={isDirectChat && !adminReplied && !chatCompleted ? "Available once our team replies" : ""}
                    style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: chatCompleted ? "#f0fdf4" : (isDirectChat && !adminReplied) ? "rgba(196,122,46,0.08)" : "linear-gradient(135deg,#0369a1,#3b82f6)", color: chatCompleted ? "#15803d" : (isDirectChat && !adminReplied) ? "rgba(107, 58, 31, 0.7)" : "#fff", fontSize: 12, fontWeight: 700, cursor: chatCompleted || (isDirectChat && !adminReplied) ? "default" : "pointer", fontFamily: font, whiteSpace: "nowrap" }}
                  >
                    {chatCompleted ? "✓ Done" : (isDirectChat && !adminReplied) ? "Waiting for reply…" : "Mark as Done"}
                  </button>
                  <button
                    onClick={handleFinalise}
                    disabled={!chatCompleted || isThisVendorFinalised || finalising}
                    title={!chatCompleted ? "Mark as Done first" : ""}
                    style={{ padding: "6px 14px", borderRadius: 100, border: "none", background: isThisVendorFinalised ? "linear-gradient(135deg,#15803d,#22c55e)" : !chatCompleted ? "#e5e7eb" : "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: (!chatCompleted && !isThisVendorFinalised) ? "#9ca3af" : "#fff", fontSize: 12, fontWeight: 700, cursor: (!chatCompleted && !isThisVendorFinalised) ? "not-allowed" : "pointer", fontFamily: font, whiteSpace: "nowrap", boxShadow: (chatCompleted && !isThisVendorFinalised) ? "0 2px 8px rgba(196,122,46,0.35)" : "none" }}
                  >
                    {isThisVendorFinalised ? "✓ Finalised" : finalising ? "Finalising…" : isBaatKaro ? "Confirm Plan ✓" : isConcierge ? "Finalise Plan" : "Finalise Vendor"}
                  </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: "center", fontSize: 12, color: "rgba(107, 58, 31, 0.7)", padding: "4px 0" }}>
              {isSmartPlan ? "Your Smart Plan is under review — you'll be notified once accepted." : botDone ? "Waiting for team approval…" : showPkgStep ? "Choose a package or skip to continue" : "Answer the questions above to continue"}
            </div>
          )}
        </div>

        {/* ── Finalise popup — shown after vendor is finalised ── */}
        {showFinalisePopup && (
          <div style={{ position: "absolute", inset: 0, zIndex: 22, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
            <div style={{ background: "#FFFCF5", borderRadius: 20, padding: "28px 24px", width: "85%", maxWidth: 340, boxShadow: "0 20px 60px rgba(44,26,14,0.25)", fontFamily: font, textAlign: "center" }}>
              {/* Success icon */}
              <div style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px", boxShadow: "0 8px 24px rgba(196,122,46,0.35)" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <h3 style={{ fontSize: 17, fontWeight: 900, color: "#2C1A0E", margin: "0 0 6px" }}>
                {isAllBookings ? "My Order Confirmed!" : isBaatKaro ? "Plan Confirmed!" : isConcierge ? "Smart Plan Finalised!" : "Vendor Finalised!"}
              </h3>
              <p style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 16px", lineHeight: 1.6 }}>
                {isAllBookings
                  ? "Continue browsing to add more services, or tap Pay to proceed."
                  : isBaatKaro
                  ? "Your plan with Tendr Team is locked in. Tap Pay to proceed."
                  : isConcierge
                  ? "You can pay through the pay button at the bottom right. Please close this window."
                  : `${vendor?.name} has been added to your booking.`}
              </p>
              {/* Pay icon info box */}
              <div style={{ background: "rgba(196,122,46,0.08)", border: "1.5px solid rgba(196,122,46,0.25)", borderRadius: 12, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12, marginBottom: 16, textAlign: "left" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                </div>
                <p style={{ fontSize: 12, color: "#2C1A0E", margin: 0, lineHeight: 1.5 }}>
                  Tap the <strong>Pay button</strong> to the left of the chat button to go to Review & Pay.
                </p>
              </div>
              {isAllBookings ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <button
                    onClick={() => { setShowFinalisePopup(false); closeChat(); router.navigate("/booking/review"); }}
                    style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: font, boxShadow: "0 4px 14px rgba(196,122,46,0.35)" }}
                  >
                    Review & Pay →
                  </button>
                  <button
                    onClick={() => setShowFinalisePopup(false)}
                    style={{ width: "100%", padding: "11px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowFinalisePopup(false)}
                  style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: font, boxShadow: "0 4px 14px rgba(196,122,46,0.35)" }}
                >
                  Got it ✓
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Review & Pay popup — full modal overlay (not clipped by input bar) ── */}
        {showReviewPopup && (
          <div style={{ position: "absolute", inset: 0, zIndex: 20, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 24 }}>
            <div style={{ background: "#FFFCF5", borderRadius: 20, padding: "28px 24px", width: "85%", maxWidth: 340, boxShadow: "0 20px 60px rgba(44,26,14,0.25)", fontFamily: font, textAlign: "center" }}>
              <div style={{ fontSize: 36, marginBottom: 10 }}>🎉</div>
              <h3 style={{ fontSize: 17, fontWeight: 900, color: "#2C1A0E", margin: "0 0 8px" }}>Ready to proceed?</h3>
              <p style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 20px", lineHeight: 1.6 }}>
                Complete your booking now, or browse more vendors first.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <button onClick={() => { closeChat(); router.navigate("/booking/review"); }}
                  style={{ width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#15803d,#22c55e)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  Continue to Booking →
                </button>
                <button onClick={() => { closeChat(); router.navigate("/listings"); }}
                  style={{ width: "100%", padding: "12px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  Browse More Vendors
                </button>
                <button onClick={() => setShowReviewPopup(false)}
                  style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", background: "none", border: "none", cursor: "pointer", fontFamily: font }}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Messages loading spinner ── */}
        {messagesLoading && (
          <div style={{ position: "absolute", inset: 0, zIndex: 15, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,252,245,0.85)" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
              <style>{`@keyframes vcm-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
              <div style={{ width: 36, height: 36, borderRadius: "50%", border: "3px solid rgba(196,122,46,0.2)", borderTopColor: "#C47A2E", animation: "vcm-spin 0.7s linear infinite" }} />
              <span style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", fontFamily: font }}>Loading messages…</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Rejection Alternatives Quick-View Panel ── */}
      {rejQvVendor && (
        <>
          {/* Backdrop */}
          <div
            onClick={() => setRejQvVendor(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 100010, background: 'rgba(0,0,0,0.45)' }}
          />
          {/* Panel */}
          <div style={isMobile ? {
            position: 'fixed', inset: 0, zIndex: 100011,
            background: '#FFFCF5', display: 'flex', flexDirection: 'column',
            fontFamily: font,
          } : {
            position: 'fixed', top: 0, right: 0, zIndex: 100011,
            width: 400, height: '100dvh',
            background: '#FFFCF5', display: 'flex', flexDirection: 'column',
            boxShadow: '-8px 0 40px rgba(44,26,14,0.18)',
            fontFamily: font,
          }}>
            {/* Close */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '14px 16px 0', flexShrink: 0 }}>
              <button
                onClick={() => setRejQvVendor(null)}
                style={{ background: 'none', border: 'none', fontSize: 20, color: 'rgba(107, 58, 31, 0.7)', cursor: 'pointer', padding: '4px 8px', minWidth: 40, minHeight: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >✕</button>
            </div>
            {/* Cover photo */}
            {(() => {
              const coverPhoto = (rejQvVendor.portfolioPhotos && rejQvVendor.portfolioPhotos[0]) || rejQvVendor.image || null;
              return coverPhoto ? (
                <img src={coverPhoto} alt={rejQvVendor.name} style={{ width: '100%', height: 220, objectFit: 'cover', flexShrink: 0, display: 'block' }} />
              ) : (
                <div style={{ width: '100%', height: 220, background: 'rgba(196,122,46,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 52, flexShrink: 0 }}>🎪</div>
              );
            })()}
            {/* Scrollable content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px' }}>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#2C1A0E', marginBottom: 4 }}>{rejQvVendor.name}</div>
              <div style={{ fontSize: 13, color: '#C47A2E', fontWeight: 700, marginBottom: 8 }}>{rejQvVendor.serviceType}</div>
              {((rejQvVendor.locations && rejQvVendor.locations[0]) || rejQvVendor.city) && (
                <div style={{ fontSize: 13, color: 'rgba(107, 58, 31, 0.7)', marginBottom: 6 }}>📍 {(rejQvVendor.locations && rejQvVendor.locations[0]) || rejQvVendor.city}</div>
              )}
              {rejQvVendor.yearsOfExperience > 0 && (
                <div style={{ fontSize: 13, color: '#6B3A1F', marginBottom: 6 }}>🏆 {rejQvVendor.yearsOfExperience} yrs experience</div>
              )}
              {rejQvVendor.teamSize > 0 && (
                <div style={{ fontSize: 13, color: '#6B3A1F', marginBottom: 6 }}>👥 Team of {rejQvVendor.teamSize}</div>
              )}
              {rejQvVendor.startingPrice > 0 && (
                <div style={{ fontSize: 13, color: '#6B3A1F', fontWeight: 700, marginBottom: 6 }}>From ₹{rejQvVendor.startingPrice.toLocaleString('en-IN')}</div>
              )}
              {/* Portfolio thumbnails */}
              {rejQvVendor.portfolioPhotos && rejQvVendor.portfolioPhotos.length > 1 && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#C47A2E', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>Portfolio</div>
                  <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none' }}>
                    {rejQvVendor.portfolioPhotos.slice(1).map((url, i) => (
                      <img key={i} src={url} alt="" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Sticky action buttons */}
            <div style={{ padding: '14px 20px', borderTop: '1px solid rgba(196,122,46,0.12)', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0, background: '#FFFCF5' }}>
              <button
                onClick={() => window.open('/vendor/' + rejQvVendor._id, '_blank')}
                style={{ padding: '12px', borderRadius: 12, border: '1.5px solid rgba(196,122,46,0.3)', background: '#fff', color: '#C47A2E', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: font }}
              >
                View Full Profile →
              </button>
              <button
                disabled={rejChatLoading}
                onClick={async () => {
                  const token = localStorage.getItem('tendr_token');
                  if (!token) { setRejQvVendor(null); return; }
                  setRejChatLoading(true);
                  try {
                    const res = await fetch(`${BASE_URL}/requests`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      credentials: 'include',
                      body: JSON.stringify({
                        vendorId: rejQvVendor._id,
                        serviceType: rejQvVendor.serviceType,
                        eventDetails: rejEventDetails,
                      }),
                    });
                    if (!res.ok) throw new Error('Request failed');
                    const data = await res.json();
                    const newConvoId = data.conversationId;
                    setRejQvVendor(null);
                    if (newConvoId && socketRef.current) {
                      socketRef.current.emit('join_conversation', { conversationId: newConvoId });
                      setConversationId(newConvoId);
                    }
                  } catch (err) {
                    console.error('[rejChat] error:', err);
                    setRejChatLoading(false);
                  }
                }}
                style={{ padding: '12px', borderRadius: 12, border: 'none', background: rejChatLoading ? '#e5e7eb' : 'linear-gradient(135deg,#C47A2E,#CCAB4A)', color: rejChatLoading ? '#9ca3af' : '#fff', fontSize: 14, fontWeight: 700, cursor: rejChatLoading ? 'not-allowed' : 'pointer', fontFamily: font, boxShadow: rejChatLoading ? 'none' : '0 3px 12px rgba(196,122,46,0.3)' }}
              >
                {rejChatLoading ? 'Sending…' : '💬 Chat & Finalise'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Gallery Picker Modal */}
      {galleryOpen && (
        <>
          {!isMobile && (
            <div onClick={() => setGalleryOpen(false)}
              style={{ position: "fixed", inset: 0, zIndex: 100010, background: "rgba(0,0,0,0.45)" }} />
          )}
          <div style={isMobile ? {
            position: "fixed", left: 0, right: 0,
            bottom: "calc(60px + env(safe-area-inset-bottom, 0px))",
            zIndex: 100011, background: "#FFFCF5",
            borderRadius: "20px 20px 0 0", maxHeight: "70vh",
            display: "flex", flexDirection: "column",
            boxShadow: "0 -8px 40px rgba(0,0,0,0.18)",
          } : {
            position: "fixed", top: "50%", left: "50%",
            transform: "translate(-50%,-50%)",
            zIndex: 100011, background: "#FFFCF5",
            borderRadius: 20, width: "min(94vw, 640px)",
            maxHeight: "80vh", display: "flex", flexDirection: "column",
            boxShadow: "0 32px 80px rgba(44,26,14,0.22)",
          }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 18px", borderBottom: "1px solid rgba(196,122,46,0.12)", flexShrink: 0 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#2C1A0E", fontFamily: font }}>Decoration Gallery</div>
                <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 2, fontFamily: font }}>
                  Tap to select{gallerySelected.length > 0 ? ` · ${gallerySelected.length} selected` : ""}
                </div>
              </div>
              <button onClick={() => setGalleryOpen(false)}
                style={{ background: "none", border: "none", fontSize: 18, color: "rgba(107, 58, 31, 0.7)", cursor: "pointer", padding: "4px 8px" }}>✕</button>
            </div>
            {/* Photo grid */}
            <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
              {galleryLoading ? (
                <div style={{ textAlign: "center", padding: 40, color: "rgba(107, 58, 31, 0.7)", fontFamily: font }}>Loading…</div>
              ) : galleryPhotos.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: "rgba(107, 58, 31, 0.7)", fontFamily: font }}>No photos available</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                  {galleryPhotos.map(p => {
                    const sel = gallerySelected.includes(p.imageUrl);
                    return (
                      <div key={p.imageUrl} onClick={() => toggleGallerySelect(p.imageUrl)}
                        style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", cursor: "pointer", border: `2.5px solid ${sel ? "#C47A2E" : "transparent"}` }}>
                        <img src={p.imageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                        {sel && (
                          <div style={{ position: "absolute", inset: 0, background: "rgba(196,122,46,0.28)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#C47A2E", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 15, fontWeight: 900 }}>✓</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            {/* Footer */}
            <div style={{ padding: "14px 16px", borderTop: "1px solid rgba(196,122,46,0.12)", flexShrink: 0, display: "flex", gap: 8 }}>
              {gallerySelected.length > 0 && (
                <button onClick={() => {
                  if (galleryMode === "livechat") {
                    sendImagesLive(gallerySelected);
                    setGalleryOpen(false);
                    setGallerySelected([]);
                  } else {
                    setSelectedRefPhotos(gallerySelected.map(url => ({ src: url })));
                    setGalleryOpen(false);
                  }
                }}
                  style={{ flex: 2, padding: "12px 0", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  {galleryMode === "livechat" ? "Send" : "Add"} {gallerySelected.length} photo{gallerySelected.length !== 1 ? "s" : ""} →
                </button>
              )}
              <button onClick={() => setGalleryOpen(false)}
                style={{ flex: 1, padding: "12px 0", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                Close
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
