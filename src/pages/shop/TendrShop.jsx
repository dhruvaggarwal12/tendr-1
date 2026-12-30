import React, { useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Menu, X, Package, Cookie, CupSoda, Gem, Sparkles, Gift, ShoppingCart } from "lucide-react";
import Footer from "../../components/Footer";
import SEO from "../../components/SEO";
import tendrLogo from "../../assets/logos/tendr-logo-secondary.png";

/* ─── design tokens — same Tendr identity as Puja Kits / Fun Activities ──── */
const GOLD   = "#C47A2E";
const GOLDLT = "#CCAB4A";
const INK    = "#1C0E04";
const CREAM  = "#FFFCF5";
const F      = "'Outfit', sans-serif";
const SER    = "'Cormorant Garamond', Georgia, serif";

/* ─── catalog ──────────────────────────────────────────────────────────── */
const CATEGORIES = [
  { id: "packs",     label: "Party Packs",  emoji: "🎉" },
  { id: "snacks",    label: "Snacks",       emoji: "🍿" },
  { id: "beverages", label: "Beverages",    emoji: "🥤" },
  { id: "jewellery", label: "Jewellery",    emoji: "💍" },
  { id: "decor",     label: "Decor",        emoji: "🎈" },
  { id: "favors",    label: "Party Favors", emoji: "🎁" },
];

const SHOP_ICONS = { packs: Package, snacks: Cookie, beverages: CupSoda, jewellery: Gem, decor: Sparkles, favors: Gift };

const PRODUCTS = [
  // Curated party packs — the bundled option most guests reach for first
  { id: "pk-birthday",  category: "packs", name: "Birthday Starter Pack",   emoji: "🎂", desc: "Chips, cookies, 2 soft drinks & a pack of balloons — ready in one box.", price: 899,  unit: "pack", tag: "Bestseller" },
  { id: "pk-sangeet",   category: "packs", name: "Sangeet Snack Pack",      emoji: "💃", desc: "Namkeen, dry fruit mix & mocktail mixers for 10 guests.",                price: 1499, unit: "pack", tag: "Popular" },
  { id: "pk-kids",      category: "packs", name: "Kids Party Pack",         emoji: "🧸", desc: "Juice boxes, candy, loot bags & 10 bangles for return gifts.",           price: 1199, unit: "pack", tag: null },
  { id: "pk-ladies",    category: "packs", name: "Ladies' Get-together Pack", emoji: "👗", desc: "Finger snacks, mocktail kit & a jewellery favor for every guest.",      price: 1999, unit: "pack", tag: "New" },

  // Snacks
  { id: "sn-namkeen",   category: "snacks", name: "Assorted Namkeen Box",   emoji: "🥨", desc: "5 varieties, 1kg total — classic party staple.",       price: 349, unit: "box",  tag: null },
  { id: "sn-chips",     category: "snacks", name: "Party Chips Combo",      emoji: "🍟", desc: "6 large packs, mixed flavours.",                       price: 299, unit: "combo", tag: null },
  { id: "sn-sweets",    category: "snacks", name: "Mithai Platter",         emoji: "🍬", desc: "Assorted Indian sweets, serves 10.",                    price: 549, unit: "platter", tag: "Popular" },
  { id: "sn-dryfruit",  category: "snacks", name: "Dry Fruit Mix",          emoji: "🌰", desc: "Premium almonds, cashews & raisins, 500g.",             price: 449, unit: "pack", tag: null },

  // Beverages
  { id: "bv-mocktail",  category: "beverages", name: "Mocktail Mixer Kit",  emoji: "🍹", desc: "Syrups + garnish for 20 mocktails.",                    price: 699, unit: "kit",   tag: "New" },
  { id: "bv-softdrinks",category: "beverages", name: "Soft Drinks Crate",   emoji: "🥤", desc: "24 cans, assorted flavours.",                           price: 599, unit: "crate", tag: null },
  { id: "bv-juice",     category: "beverages", name: "Fresh Juice Pack",    emoji: "🧃", desc: "12 tetra packs, 3 flavours.",                           price: 399, unit: "pack",  tag: null },
  { id: "bv-tea",       category: "beverages", name: "Chai & Coffee Station", emoji: "☕", desc: "Setup for 25 cups — milk, tea, coffee included.",     price: 799, unit: "setup", tag: null },

  // Jewellery (favors & dress-up for sangeet/mehendi/kids parties)
  { id: "jw-bangles",   category: "jewellery", name: "Bangles Set (Pack of 10)", emoji: "💫", desc: "Colourful glass bangles — great return gifts.",    price: 349, unit: "set",   tag: "Bestseller" },
  { id: "jw-earrings",  category: "jewellery", name: "Oxidised Earrings Pack",  emoji: "💎", desc: "Pack of 6 pairs, mehendi-function favourite.",       price: 499, unit: "pack",  tag: null },
  { id: "jw-tikka",     category: "jewellery", name: "Maang Tikka & Bindi Set", emoji: "✨", desc: "Pack of 5, festive gold-tone finish.",                price: 599, unit: "set",   tag: null },
  { id: "jw-anklets",   category: "jewellery", name: "Payal / Anklet Pack",    emoji: "👣", desc: "Pack of 8, assorted designs.",                        price: 449, unit: "pack",  tag: "New" },

  // Decor
  { id: "dc-balloons",  category: "decor", name: "Balloon Arch Kit",         emoji: "🎈", desc: "100 balloons + arch strip, 2 colours.",                 price: 649, unit: "kit",  tag: "Popular" },
  { id: "dc-backdrop",  category: "decor", name: "Photo Backdrop Set",       emoji: "🖼️", desc: "6x6 ft backdrop with fairy lights.",                    price: 1299, unit: "set",  tag: null },
  { id: "dc-candles",   category: "decor", name: "Tealight Candles (Pack of 20)", emoji: "🕯️", desc: "Unscented, long-burning.",                        price: 249, unit: "pack", tag: null },

  // Party favors
  { id: "fv-lootbags",  category: "favors", name: "Loot Bags (Pack of 10)",  emoji: "🎁", desc: "Pre-filled with candy & a small toy.",                  price: 799, unit: "pack", tag: null },
  { id: "fv-caps",      category: "favors", name: "Party Caps & Horns Set",  emoji: "🥳", desc: "Set of 10 — caps, horns & poppers.",                    price: 399, unit: "set",  tag: null },
];

const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

/* ─── small utilities ─────────────────────────────────────────────────── */
const card = { background: "#fff", border: "1px solid rgba(196,122,46,0.12)", borderRadius: 16 };

/* ─── product card ────────────────────────────────────────────────────── */
function ProductCard({ product, qty, onAdd, onInc, onDec }) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      style={{ ...card, padding: "16px 16px", display: "flex", flexDirection: "column", gap: 10, position: "relative" }}
    >
      {product.tag && (
        <span style={{ position: "absolute", top: -9, left: 14, background: `linear-gradient(135deg,${GOLD},${GOLDLT})`, color: "#fff", fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", padding: "3px 10px", borderRadius: 100, fontFamily: F }}>
          {product.tag}
        </span>
      )}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
        <span style={{ fontSize: 30 }}>{product.emoji}</span>
        <span style={{ fontSize: 16, fontWeight: 800, color: GOLD, fontFamily: F, whiteSpace: "nowrap" }}>{fmt(product.price)}</span>
      </div>
      <div>
        <div style={{ fontSize: 14.5, fontWeight: 700, color: INK, fontFamily: F, marginBottom: 3 }}>{product.name}</div>
        <div style={{ fontSize: 12.5, color: "rgba(28,14,4,0.55)", lineHeight: 1.45, fontFamily: F }}>{product.desc}</div>
        <div style={{ fontSize: 11, color: "rgba(28,14,4,0.35)", fontFamily: F, marginTop: 4 }}>per {product.unit}</div>
      </div>

      {qty > 0 ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(196,122,46,0.08)", borderRadius: 10, padding: "6px 8px", marginTop: 4 }}>
          <button onClick={onDec} aria-label="Decrease quantity" style={{ width: 30, height: 30, borderRadius: 8, border: "none", background: "#fff", color: GOLD, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: F }}>−</button>
          <span style={{ fontSize: 14, fontWeight: 700, color: INK, fontFamily: F }}>{qty}</span>
          <button onClick={onInc} aria-label="Increase quantity" style={{ width: 30, height: 30, borderRadius: 8, border: "none", background: GOLD, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: F }}>+</button>
        </div>
      ) : (
        <button
          onClick={onAdd}
          style={{ marginTop: 4, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${GOLD}`, background: "transparent", color: GOLD, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: F, transition: "background 0.15s, color 0.15s" }}
          onMouseEnter={e => { e.currentTarget.style.background = GOLD; e.currentTarget.style.color = "#fff"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = GOLD; }}
        >
          + Add to Cart
        </button>
      )}
    </motion.div>
  );
}

/* ─── cart drawer ──────────────────────────────────────────────────────── */
function CartDrawer({ items, products, onClose, onInc, onDec, onCheckout }) {
  const lines = items.map(({ id, qty }) => ({ product: products.find(p => p.id === id), qty })).filter(l => l.product);
  const total = lines.reduce((t, l) => t + l.product.price * l.qty, 0);

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 10000 }} />
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 28, stiffness: 300 }}
        style={{ position: "fixed", left: 0, right: 0, bottom: 0, maxHeight: "82vh", overflowY: "auto", background: CREAM, borderRadius: "20px 20px 0 0", zIndex: 10001, fontFamily: F, boxShadow: "0 -8px 40px rgba(0,0,0,0.2)" }}
      >
        <div style={{ padding: "16px 20px calc(20px + env(safe-area-inset-bottom, 16px))" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h3 style={{ fontFamily: SER, fontSize: 22, fontWeight: 600, color: INK, margin: 0 }}>Your Cart</h3>
            <button onClick={onClose} aria-label="Close cart" style={{ width: 32, height: 32, borderRadius: "50%", border: "none", background: "rgba(28,14,4,0.06)", fontSize: 16, cursor: "pointer" }}>×</button>
          </div>

          {lines.length === 0 ? (
            <p style={{ color: "rgba(28,14,4,0.5)", fontSize: 13.5, padding: "24px 0", textAlign: "center" }}>Your cart is empty.</p>
          ) : (
            <>
              <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
                {lines.map(({ product, qty }) => (
                  <div key={product.id} style={{ display: "flex", alignItems: "center", gap: 10, ...card, padding: "10px 12px" }}>
                    <span style={{ fontSize: 22 }}>{product.emoji}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: INK }}>{product.name}</div>
                      <div style={{ fontSize: 12, color: GOLD, fontWeight: 700 }}>{fmt(product.price)} × {qty}</div>
                    </div>
                    <button onClick={() => onDec(product.id)} style={{ width: 26, height: 26, borderRadius: 7, border: "none", background: "rgba(196,122,46,0.1)", color: GOLD, fontWeight: 800, cursor: "pointer" }}>−</button>
                    <span style={{ fontSize: 13, fontWeight: 700, minWidth: 16, textAlign: "center" }}>{qty}</span>
                    <button onClick={() => onInc(product.id)} style={{ width: 26, height: 26, borderRadius: 7, border: "none", background: GOLD, color: "#fff", fontWeight: 800, cursor: "pointer" }}>+</button>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 2px", borderTop: "1px solid rgba(196,122,46,0.14)", marginBottom: 14 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: INK }}>Total</span>
                <span style={{ fontSize: 18, fontWeight: 800, color: GOLD }}>{fmt(total)}</span>
              </div>

              <button
                onClick={onCheckout}
                style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${GOLD},${GOLDLT})`, color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: F, boxShadow: `0 6px 20px ${GOLD}44` }}
              >
                Checkout →
              </button>
            </>
          )}
        </div>
      </motion.div>
    </>
  );
}

/* ─── checkout form ────────────────────────────────────────────────────── */
function CheckoutForm({ total, onBack, onPlace, placing }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  const ready = name.trim() && phone.trim().length >= 10 && address.trim();

  const inp = { width: "100%", padding: "12px 14px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.18)", background: "#fff", color: INK, fontFamily: F, fontSize: 14, outline: "none", boxSizing: "border-box" };
  const lbl = { display: "block", fontSize: 11.5, fontWeight: 700, color: GOLD, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7, fontFamily: F };

  return (
    <>
      <div onClick={onBack} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 10000 }} />
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 28, stiffness: 300 }}
        style={{ position: "fixed", left: 0, right: 0, bottom: 0, maxHeight: "88vh", overflowY: "auto", background: CREAM, borderRadius: "20px 20px 0 0", zIndex: 10001, fontFamily: F, boxShadow: "0 -8px 40px rgba(0,0,0,0.2)" }}
      >
        <div style={{ padding: "16px 20px calc(20px + env(safe-area-inset-bottom, 16px))" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <h3 style={{ fontFamily: SER, fontSize: 22, fontWeight: 600, color: INK, margin: 0 }}>Delivery Details</h3>
            <button onClick={onBack} aria-label="Close" style={{ width: 32, height: 32, borderRadius: "50%", border: "none", background: "rgba(28,14,4,0.06)", fontSize: 16, cursor: "pointer" }}>×</button>
          </div>

          <div style={{ display: "grid", gap: 14, marginBottom: 20 }}>
            <div>
              <label style={lbl}>Your Name</label>
              <input style={inp} value={name} onChange={e => setName(e.target.value)} placeholder="Full name" />
            </div>
            <div>
              <label style={lbl}>Phone Number</label>
              <input style={inp} value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile number" type="tel" />
            </div>
            <div>
              <label style={lbl}>Delivery Address</label>
              <textarea style={{ ...inp, resize: "vertical" }} rows={3} value={address} onChange={e => setAddress(e.target.value)} placeholder="House no., street, city" />
            </div>
            <div>
              <label style={lbl}>Needed By <span style={{ fontWeight: 400, textTransform: "none", color: "rgba(28,14,4,0.4)" }}>(optional)</span></label>
              <input style={inp} type="date" value={date} onChange={e => setDate(e.target.value)} min={new Date().toISOString().split("T")[0]} />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", padding: "0 2px 14px" }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: INK }}>Order Total</span>
            <span style={{ fontSize: 17, fontWeight: 800, color: GOLD }}>{fmt(total)}</span>
          </div>

          <button
            onClick={() => onPlace({ name, phone, address, date })}
            disabled={!ready || placing}
            style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: ready ? `linear-gradient(135deg,${GOLD},${GOLDLT})` : "rgba(28,14,4,0.12)", color: ready ? "#fff" : "rgba(28,14,4,0.35)", fontSize: 15, fontWeight: 800, cursor: ready ? "pointer" : "not-allowed", fontFamily: F, boxShadow: ready ? `0 6px 20px ${GOLD}44` : "none" }}
          >
            {placing ? "Placing Order…" : "Place Order →"}
          </button>
        </div>
      </motion.div>
    </>
  );
}

/* ─── own standalone nav — Tendr Shop gets the same treatment as Brand
   Connect: its own sticky header (logo + back-to-Tendr, centered wordmark,
   category nav row, cart button) instead of the generic HamburgerNav sub-
   page chrome, so it reads as its own destination rather than a buried
   catalog screen. ──────────────────────────────────────────────────────── */
function ShopNav({ activeCategory, onCategoryClick, onHome, itemCount, onCartClick }) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const back = () => navigate("/");
  const goCategory = (id) => { setMobileOpen(false); onCategoryClick(id); };

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 500 }}>
      {/* Row 1: back + wordmark on the left, cart on the right */}
      <div style={{ background: "rgba(20,10,3,0.97)", backdropFilter: "blur(14px)", borderBottom: "1px solid rgba(204,171,74,0.22)" }}>
        <div className="shop-nav-row1" style={{ maxWidth: 1280, margin: "0 auto", padding: "13px 24px", display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 16 }}>
          {/* Desktop left: logo + back-to-Tendr — hidden below 860px */}
          <div className="shop-desktop-links" style={{ display: "flex", alignItems: "center", gap: 10, justifySelf: "start" }}>
            <img src={tendrLogo} alt="Tendr" style={{ height: 22, objectFit: "contain", flexShrink: 0, filter: "brightness(0) invert(1)" }} />
            <button onClick={back}
              style={{ display: "flex", alignItems: "center", gap: 5, background: "transparent", border: "none", color: GOLDLT, fontSize: 13, fontWeight: 700, padding: "8px 2px", cursor: "pointer", fontFamily: F, whiteSpace: "nowrap" }}>
              <ArrowLeft size={14} /> Back to Tendr
            </button>
          </div>

          {/* Desktop center: "Tendr Shop" wordmark — hidden below 860px */}
          <div className="shop-desktop-links" style={{ display: "flex", alignItems: "center", cursor: "pointer", justifySelf: "center" }} onClick={onHome}>
            <span style={{ fontFamily: SER, fontSize: 22, color: CREAM, fontWeight: 600 }}>Tendr Shop</span>
          </div>

          {/* Mobile back button — shown only below 860px */}
          <button className="shop-mobile-back" onClick={back}
            style={{ display: "none", alignItems: "center", gap: 5, background: "transparent", border: "none", color: GOLDLT, fontSize: 13, fontWeight: 700, padding: "8px 2px", cursor: "pointer", fontFamily: F, whiteSpace: "nowrap", flexShrink: 0 }}>
            <ArrowLeft size={14} /> Back
          </button>

          {/* Desktop right: cart button */}
          <div className="shop-desktop-links" style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0, justifySelf: "end" }}>
            <button onClick={onCartClick} aria-label="View cart"
              style={{ position: "relative", display: "flex", alignItems: "center", gap: 7, background: `linear-gradient(135deg,${GOLD},${GOLDLT})`, color: "#fff", fontSize: 13, fontWeight: 700, padding: "9px 16px", borderRadius: 100, border: "none", cursor: "pointer", fontFamily: F }}>
              <ShoppingCart size={15} /> Cart
              {itemCount > 0 && (
                <span style={{ position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: "50%", background: INK, border: "1.5px solid #FFFCF5", color: "#FFFCF5", fontSize: 9.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{itemCount}</span>
              )}
            </button>
          </div>

          {/* Mobile right group: cart + hamburger — shown only below 860px */}
          <div className="shop-mobile-right" style={{ display: "none", alignItems: "center", gap: 10, marginLeft: "auto", flexShrink: 0 }}>
            <button onClick={onCartClick} aria-label="View cart"
              style={{ position: "relative", background: "rgba(255,255,255,0.1)", border: "none", borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: CREAM, flexShrink: 0 }}>
              <ShoppingCart size={16} />
              {itemCount > 0 && (
                <span style={{ position: "absolute", top: -4, right: -4, width: 16, height: 16, borderRadius: "50%", background: GOLD, color: "#fff", fontSize: 8.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{itemCount}</span>
              )}
            </button>
            <button onClick={() => setMobileOpen((o) => !o)} aria-label="Toggle menu"
              style={{ background: "rgba(255,255,255,0.1)", border: "none", borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: CREAM, flexShrink: 0 }}>
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: category nav, desktop only */}
      <div className="shop-desktop-links" style={{ background: "rgba(20,10,3,0.88)", backdropFilter: "blur(16px)", borderBottom: "1px solid rgba(204,171,74,0.16)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "7px 24px", display: "flex", alignItems: "center", justifyContent: "center", gap: 4, flexWrap: "wrap" }}>
          {CATEGORIES.map((cat) => {
            const Icon = SHOP_ICONS[cat.id];
            const active = activeCategory === cat.id;
            return (
              <button key={cat.id} className="shop-nav-link" onClick={() => goCategory(cat.id)}
                style={{ display: "flex", alignItems: "center", gap: 7, background: active ? "rgba(196,122,46,0.22)" : "transparent", border: "none", borderRadius: 10, color: active ? GOLDLT : "rgba(255,248,236,0.72)", fontWeight: active ? 700 : 500, fontSize: 13.5, padding: "8px 13px", cursor: "pointer", fontFamily: F, whiteSpace: "nowrap", transition: "background 0.15s, color 0.15s" }}>
                <Icon size={14} /> {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {mobileOpen && (
        <div className="shop-mobile-panel" style={{ borderTop: "1px solid rgba(204,171,74,0.22)", background: "#1C0E04", padding: "10px 16px 16px", display: "flex", flexDirection: "column", gap: 2 }}>
          {CATEGORIES.map((cat) => {
            const Icon = SHOP_ICONS[cat.id];
            const active = activeCategory === cat.id;
            return (
              <button key={cat.id} onClick={() => goCategory(cat.id)}
                style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "transparent", borderLeft: active ? `3px solid ${GOLD}` : "3px solid transparent", borderTop: "none", borderRight: "none", borderBottom: "none", color: active ? GOLDLT : "rgba(255,248,236,0.78)", fontSize: 15, fontWeight: active ? 700 : 500, padding: "12px 9px", cursor: "pointer", fontFamily: F }}>
                <Icon size={17} /> {cat.label}
              </button>
            );
          })}
        </div>
      )}

      <style>{`
        .shop-nav-link:hover { background: rgba(196,122,46,0.16) !important; }
        @media (max-width: 860px) {
          .shop-desktop-links { display: none !important; }
          .shop-mobile-back { display: flex !important; }
          .shop-mobile-right { display: flex !important; }
          .shop-nav-row1 { display: flex !important; justify-content: space-between !important; }
        }
      `}</style>
    </div>
  );
}

/* ─── main export ──────────────────────────────────────────────────────── */
export default function TendrShop() {
  const [activeCategory, setActiveCategory] = useState("packs");
  const [cart, setCart] = useState({}); // { [productId]: qty }
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const gridRef = useRef(null);

  const filtered = useMemo(() => PRODUCTS.filter(p => p.category === activeCategory), [activeCategory]);

  const cartItems = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ id, qty })).filter(i => i.qty > 0), [cart]);
  const itemCount = cartItems.reduce((n, i) => n + i.qty, 0);
  const total = cartItems.reduce((t, i) => {
    const p = PRODUCTS.find(x => x.id === i.id);
    return t + (p ? p.price * i.qty : 0);
  }, 0);

  const inc = (id) => setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  const dec = (id) => setCart(prev => {
    const next = Math.max(0, (prev[id] || 0) - 1);
    const copy = { ...prev, [id]: next };
    if (next === 0) delete copy[id];
    return copy;
  });

  const scrollToShop = () => gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const placeOrder = async (details) => {
    setPlacing(true);
    try {
      const BASE_URL = import.meta.env.VITE_BASE_URL;
      await fetch(`${BASE_URL}/stationery/cart-orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "party-shop",
          customerName: details.name,
          customerPhone: details.phone,
          address: details.address,
          eventDate: details.date || "",
          items: cartItems.map(({ id, qty }) => {
            const p = PRODUCTS.find(x => x.id === id);
            return { name: p?.name || id, quantity: qty, price: p?.price || 0, unit: p?.unit || "", category: p?.category || "" };
          }),
          totalEstimate: total,
        }),
      });
    } catch { /* non-blocking */ }
    setPlacing(false);
    setCheckoutOpen(false);
    setOrderPlaced(true);
  };

  if (orderPlaced) {
    return (
      <div style={{ minHeight: "100vh", background: CREAM, fontFamily: F }}>
        <SEO title="Tendr Shop — Order Confirmed" description="Your Tendr Shop order has been placed." path="/tendr-shop" />
        <ShopNav activeCategory={activeCategory} onCategoryClick={(id) => setActiveCategory(id)} onHome={() => {}} itemCount={0} onCartClick={() => {}} />
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "110px 24px 80px", textAlign: "center" }}>
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
            <div style={{ fontSize: 60, marginBottom: 16 }}>🎉</div>
            <h2 style={{ fontFamily: SER, fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 600, color: INK, margin: "0 0 10px" }}>Order Confirmed!</h2>
            <p style={{ fontSize: 14, color: "rgba(28,14,4,0.55)", margin: "0 0 28px", lineHeight: 1.6 }}>We've received your Tendr Shop order and will reach out on WhatsApp to confirm delivery.</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <a href="https://wa.me/919211668427?text=I just placed a Tendr Shop order! Order confirmation needed." target="_blank" rel="noreferrer" style={{ padding: "12px 22px", borderRadius: 100, background: "#25D366", color: "#fff", fontSize: 13, fontWeight: 700, textDecoration: "none", fontFamily: F }}>Track on WhatsApp</a>
              <button onClick={() => { setOrderPlaced(false); setCart({}); }} style={{ padding: "12px 22px", borderRadius: 100, border: "1.5px solid rgba(196,122,46,0.3)", background: "transparent", color: GOLD, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: F }}>Shop More</button>
            </div>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#FAF7F2", fontFamily: F }}>
      <SEO
        title="Tendr Shop — Party Packs, Snacks, Beverages & Jewellery"
        description="Order party packs, snacks, beverages and jewellery for your next celebration — fixed pricing, fast delivery across NCR."
        path="/tendr-shop"
      />
      <ShopNav
        activeCategory={activeCategory}
        onCategoryClick={(id) => { setActiveCategory(id); scrollToShop(); }}
        onHome={() => document.getElementById("shop-hero")?.scrollIntoView({ behavior: "smooth", block: "start" })}
        itemCount={itemCount}
        onCartClick={() => setCartOpen(true)}
      />

      {/* Hero */}
      <div id="shop-hero" style={{ position: "relative", overflow: "hidden", background: INK, padding: "64px 24px 56px", textAlign: "center" }}>
        <div aria-hidden style={{ position: "absolute", top: -100, left: "50%", transform: "translateX(-50%)", width: 560, height: 360, borderRadius: "50%", background: `radial-gradient(ellipse, ${GOLD}22 0%, transparent 65%)`, pointerEvents: "none" }} />
        <div style={{ position: "relative", maxWidth: 560, margin: "0 auto" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: `${GOLD}18`, border: `1px solid ${GOLD}40`, borderRadius: 100, padding: "5px 16px", marginBottom: 18 }}>
            <span style={{ fontSize: 12 }}>🎉</span>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: GOLDLT, textTransform: "uppercase", letterSpacing: "0.14em", fontFamily: F }}>Tendr Shop</span>
          </div>
          <h1 style={{ fontFamily: SER, fontSize: "clamp(1.9rem,5vw,3rem)", fontWeight: 400, color: CREAM, lineHeight: 1.12, margin: "0 0 14px" }}>
            Party packs, sorted.<br />
            <em style={{ fontStyle: "italic", fontWeight: 700, background: `linear-gradient(135deg,${GOLD},${GOLDLT})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Delivered to your door.</em>
          </h1>
          <p style={{ fontSize: 14.5, color: "rgba(255,248,236,0.6)", margin: "0 auto 28px", maxWidth: 440, lineHeight: 1.6, fontFamily: F }}>
            Snacks, beverages, jewellery, decor and party favors — bundled into ready-made packs or picked item by item.
          </p>
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={scrollToShop}
            style={{ padding: "13px 30px", borderRadius: 100, border: "none", background: `linear-gradient(135deg,${GOLD},${GOLDLT})`, color: "#fff", fontSize: 14.5, fontWeight: 700, cursor: "pointer", fontFamily: F, boxShadow: `0 6px 22px ${GOLD}55` }}
          >
            Start Shopping →
          </motion.button>
        </div>
      </div>

      {/* Category chips */}
      <div ref={gridRef} style={{ maxWidth: 1000, margin: "0 auto", padding: "28px 20px 0" }}>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6 }}>
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              style={{
                flexShrink: 0, display: "flex", alignItems: "center", gap: 7,
                padding: "9px 16px", borderRadius: 100, fontFamily: F, fontSize: 13, fontWeight: 700, cursor: "pointer",
                border: `1.5px solid ${activeCategory === cat.id ? GOLD : "rgba(196,122,46,0.18)"}`,
                background: activeCategory === cat.id ? GOLD : "#fff",
                color: activeCategory === cat.id ? "#fff" : INK,
                transition: "all 0.15s",
              }}
            >
              <span>{cat.emoji}</span> {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product grid */}
      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "20px 20px 100px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
          {filtered.map(p => (
            <ProductCard
              key={p.id}
              product={p}
              qty={cart[p.id] || 0}
              onAdd={() => inc(p.id)}
              onInc={() => inc(p.id)}
              onDec={() => dec(p.id)}
            />
          ))}
        </div>
      </div>

      {/* Sticky cart bar */}
      <AnimatePresence>
        {itemCount > 0 && !cartOpen && !checkoutOpen && (
          <motion.button
            initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
            onClick={() => setCartOpen(true)}
            style={{
              position: "fixed", left: 16, right: 16, bottom: "calc(16px + env(safe-area-inset-bottom, 0px))", zIndex: 9000,
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "14px 20px", borderRadius: 100, border: "none",
              background: `linear-gradient(135deg,${GOLD},${GOLDLT})`, color: "#fff",
              fontFamily: F, fontSize: 14, fontWeight: 700, cursor: "pointer",
              boxShadow: `0 8px 28px ${GOLD}55`, maxWidth: 480, margin: "0 auto",
            }}
          >
            <span>🛒 {itemCount} item{itemCount > 1 ? "s" : ""}</span>
            <span>{fmt(total)} · View Cart →</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {cartOpen && (
          <CartDrawer
            items={cartItems}
            products={PRODUCTS}
            onClose={() => setCartOpen(false)}
            onInc={inc}
            onDec={dec}
            onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {checkoutOpen && (
          <CheckoutForm
            total={total}
            placing={placing}
            onBack={() => { setCheckoutOpen(false); setCartOpen(true); }}
            onPlace={placeOrder}
          />
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}
