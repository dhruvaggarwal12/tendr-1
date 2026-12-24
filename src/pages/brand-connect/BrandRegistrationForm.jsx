import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import { X, Check, ArrowLeft, ArrowRight, Store, Plus, Trash2 } from "lucide-react";
import { BC } from "../../data/brandConnectTheme";
import { OCCASIONS } from "../../data/occasions";
import { CITIES, PRODUCT_CATEGORIES, AGE_GROUPS, GUEST_RANGES } from "../../data/brandConnectFormOptions";
import { submitBrandRegistration, submitBrandProduct } from "../../apis/brandConnectApi";

const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";
const WEB3FORMS_KEY = "b6e1a881-5d38-4228-bfc4-379df27385c0";
const DRAFT_KEY = "tendr_bc_brand_draft_v2";

const DELIVERY_OPTIONS = ["We deliver", "Host must collect", "Either works"];

const STEP_META = [
  { n: 1, label: "Brand Info" },
  { n: 2, label: "Products" },
  { n: 3, label: "Verification" },
  { n: 4, label: "Review" },
];

const emptyBrand = {
  brandName: "", businessDescription: "", website: "", instagram: "",
  businessEmail: "", contactPerson: "", phone: "", businessCity: "",
  serviceableLocations: [], deliveryCapability: "",
  businessVerification: "", safetyDeclaration: false, termsAck: false, commsConsent: true,
};

const emptyProduct = () => ({
  productName: "", productDescription: "", photosLink: "", ingredients: "", variants: "",
  certifications: "", shelfLife: "", storageRequirements: "", allergenInfo: "",
  productCategories: [], ageSuitability: [],
  sampleQuantity: "", guestRanges: [], preferredOccasions: [], worksForGetTogether: false,
  preferredAudience: [], prepLeadTime: "", samplingFrequency: "", specialInstructions: "",
});

function loadDraft() {
  try { const raw = localStorage.getItem(DRAFT_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function saveDraft(data) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(data)); } catch { /* best-effort autosave only */ }
}
function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clean up */ }
}
function genReference() {
  return "TBC-BR-" + Date.now().toString(36).toUpperCase().slice(-6) + "-" + Math.random().toString(36).slice(2, 4).toUpperCase();
}

const inputStyle = { width: "100%", padding: "10px 12px", borderRadius: 9, border: "1.5px solid rgba(22,40,31,0.14)", fontSize: 13.5, fontFamily: font, outline: "none", boxSizing: "border-box", background: "#fff" };
const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "rgba(22,40,31,0.6)", marginBottom: 5 };

function Field({ label, required, children, half, hint }) {
  return (
    <div style={{ marginBottom: 14, ...(half ? { flex: 1, minWidth: 140 } : {}) }}>
      <label style={labelStyle}>{label}{required && " *"}</label>
      {children}
      {hint && <p style={{ fontSize: 11, color: "rgba(22,40,31,0.42)", margin: "5px 0 0" }}>{hint}</p>}
    </div>
  );
}

function ChipGroup({ options, value, onToggle, multi, getLabel = (o) => o, getKey = (o) => o }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
      {options.map((opt) => {
        const key = getKey(opt);
        const active = multi ? value.includes(key) : value === key;
        return (
          <button key={key} type="button" onClick={() => onToggle(key)}
            style={{ fontSize: 12.5, fontWeight: 600, padding: "8px 13px", borderRadius: 100, cursor: "pointer", fontFamily: font, border: `1.5px solid ${active ? "transparent" : "rgba(22,40,31,0.16)"}`, background: active ? BC.gradient : "#fff", color: active ? "#fff" : BC.ink, transition: "all 0.15s" }}>
            {getLabel(opt)}
          </button>
        );
      })}
    </div>
  );
}

function SummaryRow({ label, value }) {
  if (!value || (Array.isArray(value) && value.length === 0)) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "7px 0", borderBottom: "1px solid rgba(22,40,31,0.06)" }}>
      <span style={{ fontSize: 12, color: "rgba(22,40,31,0.5)", flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 12.5, fontWeight: 600, color: BC.ink, textAlign: "right" }}>{Array.isArray(value) ? value.join(", ") : String(value)}</span>
    </div>
  );
}

function SummaryCard({ title, children }) {
  return (
    <div style={{ background: BC.cream, border: "1px solid rgba(22,40,31,0.08)", borderRadius: 12, padding: "14px 16px", marginBottom: 12 }}>
      <p style={{ fontSize: 11.5, fontWeight: 700, color: BC.accent, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 6px" }}>{title}</p>
      {children}
    </div>
  );
}

export default function BrandRegistrationForm({ onClose }) {
  const authUser = useSelector((s) => s.auth?.user);
  const authToken = useSelector((s) => s.auth?.token);
  const [step, setStep] = useState(1);
  const [brand, setBrand] = useState(() => {
    const draft = loadDraft();
    if (draft) return draft.brand;
    return { ...emptyBrand, contactPerson: authUser?.name || "", businessEmail: authUser?.email || "", phone: authUser?.phoneNumber || "" };
  });
  const [products, setProducts] = useState(() => {
    const draft = loadDraft();
    if (draft && Array.isArray(draft.products) && draft.products.length) return draft.products;
    return [emptyProduct()];
  });
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [reference, setReference] = useState("");

  useEffect(() => { if (status !== "done") saveDraft({ brand, products }); }, [brand, products, status]);

  const updateBrand = (patch) => setBrand((f) => ({ ...f, ...patch }));
  const toggleBrandArray = (key, value) => setBrand((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const updateProduct = (idx, patch) => setProducts((ps) => ps.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  const toggleProductArray = (idx, key, value) => setProducts((ps) => ps.map((p, i) => {
    if (i !== idx) return p;
    return { ...p, [key]: p[key].includes(value) ? p[key].filter((v) => v !== value) : [...p[key], value] };
  }));
  const addProduct = () => setProducts((ps) => [...ps, emptyProduct()]);
  const removeProduct = (idx) => setProducts((ps) => ps.filter((_, i) => i !== idx));

  const STEP_SEQUENCE = [1, 2, 3, 4];

  const canProceed = () => {
    switch (step) {
      case 1: return !!(brand.brandName && brand.businessEmail && brand.phone && brand.businessCity && brand.serviceableLocations.length > 0);
      case 2: return products.length > 0 && products.every((p) => !!p.productName && p.productCategories.length > 0);
      case 3: return !!(brand.safetyDeclaration && brand.termsAck);
      default: return true;
    }
  };

  const goNext = () => { const p = STEP_SEQUENCE.indexOf(step); if (p < STEP_SEQUENCE.length - 1) setStep(STEP_SEQUENCE[p + 1]); };
  const goBack = () => { const p = STEP_SEQUENCE.indexOf(step); if (p > 0) setStep(STEP_SEQUENCE[p - 1]); };
  const pos = Math.max(0, STEP_SEQUENCE.indexOf(step));

  const handleSubmit = async () => {
    if (!brand.safetyDeclaration || !brand.termsAck) return;
    setStatus("sending");
    try {
      const brandResult = await submitBrandRegistration(brand, authToken);
      const ref = brandResult.reference || genReference();
      const brandId = brandResult.brandId;

      for (const product of products) {
        await submitBrandProduct({ ...product, brandId }, authToken);
      }

      setReference(ref);
      setStatus("done");
      clearDraft();

      // Best-effort email alert alongside the submission saved above — failure
      // here never affects the submission itself, which is already persisted.
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: WEB3FORMS_KEY,
          subject: `Tendr Brand Connect — Brand registration: ${brand.brandName} (${ref})`,
          message: [
            `Reference: ${ref}`,
            `— Brand —`,
            `Brand name: ${brand.brandName}`, `Description: ${brand.businessDescription}`,
            `Website: ${brand.website}`, `Instagram: ${brand.instagram}`,
            `Business email: ${brand.businessEmail}`, `Contact person: ${brand.contactPerson}`, `Phone: ${brand.phone}`,
            `Business city: ${brand.businessCity}`,
            `Serviceable locations: ${brand.serviceableLocations.join(", ")}`,
            `Delivery capability: ${brand.deliveryCapability}`,
            ...products.flatMap((product, i) => [
              `— Product ${i + 1} —`,
              `Name: ${product.productName}`, `Description: ${product.productDescription}`, `Photos/link: ${product.photosLink}`,
              `Categories: ${product.productCategories.join(", ")}`,
              `Ingredients/materials: ${product.ingredients}`, `Variants: ${product.variants}`, `Certifications: ${product.certifications}`,
              `Shelf life: ${product.shelfLife}`, `Storage: ${product.storageRequirements}`, `Allergen info: ${product.allergenInfo}`,
              `Age suitability: ${product.ageSuitability.join(", ")}`,
              `Sample quantity: ${product.sampleQuantity}`,
              `Guest ranges: ${product.guestRanges.join(", ")}`,
              `Preferred occasions: ${product.preferredOccasions.map((id) => OCCASIONS.find((o) => o.id === id)?.name || id).join(", ")}`,
              `Works for normal get-togethers: ${product.worksForGetTogether ? "Yes" : "No"}`,
              `Preferred audience: ${product.preferredAudience.join(", ")}`,
              `Prep lead time: ${product.prepLeadTime}`,
              `Sampling frequency: ${product.samplingFrequency}`,
              `Special instructions: ${product.specialInstructions}`,
            ]),
            `— Verification —`,
            `Business verification: ${brand.businessVerification}`,
            `Safety declaration: ${brand.safetyDeclaration ? "Confirmed" : "Not confirmed"}`,
            `Comms consent: ${brand.commsConsent ? "Yes" : "No"}`,
          ].filter(Boolean).join("\n"),
        }),
      }).catch(() => {});
    } catch {
      setStatus("error");
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(10,21,18,0.62)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={status === "done" ? onClose : undefined}
    >
      <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}
        style={{ background: "#fff", borderRadius: 20, width: "100%", maxWidth: 560, maxHeight: "94vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: "18px 22px 14px", borderBottom: "1px solid rgba(22,40,31,0.08)", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: status === "done" ? 0 : 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Store size={16} style={{ color: BC.accent }} />
              <span style={{ fontFamily: serif, fontSize: 18, fontWeight: 400, color: BC.ink }}>List Your Brand</span>
            </div>
            <button onClick={onClose} aria-label="Close" style={{ background: "rgba(22,40,31,0.06)", border: "none", borderRadius: "50%", width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <X size={15} style={{ color: BC.ink }} />
            </button>
          </div>
          {status !== "done" && (
            <>
              <div style={{ display: "flex", gap: 4 }}>
                {STEP_SEQUENCE.map((s, i) => (
                  <div key={s} style={{ flex: 1, height: 4, borderRadius: 2, background: i <= pos ? BC.gradient : "rgba(22,40,31,0.1)" }} />
                ))}
              </div>
              <p style={{ fontSize: 11, color: "rgba(22,40,31,0.5)", margin: "7px 0 0" }}>Step {pos + 1} of {STEP_SEQUENCE.length} · {STEP_META.find((m) => m.n === step)?.label}</p>
            </>
          )}
        </div>

        {/* Body */}
        <div style={{ padding: "20px 22px", overflowY: "auto", flex: 1 }}>
          {status === "done" ? (
            <div style={{ textAlign: "center", padding: "18px 0" }}>
              <div style={{ width: 52, height: 52, borderRadius: "50%", background: BC.accentPale, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                <Check size={24} style={{ color: BC.accent }} />
              </div>
              <p style={{ fontSize: 17, fontWeight: 700, color: BC.ink, margin: "0 0 6px" }}>Brand submitted!</p>
              <p style={{ fontSize: 13, color: "rgba(22,40,31,0.6)", lineHeight: 1.6, margin: "0 0 16px" }}>Our team will review and verify your brand and {products.length > 1 ? "products" : "product"}, then reach out within 1–2 business days. Once verified, we'll notify you whenever a celebration matches your preferences.</p>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: BC.cream, border: `1px dashed ${BC.accentBorder}`, borderRadius: 10, padding: "9px 16px" }}>
                <span style={{ fontSize: 11, color: "rgba(22,40,31,0.5)" }}>Reference</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: BC.accent, fontVariantNumeric: "tabular-nums" }}>{reference}</span>
              </div>
              <p style={{ fontSize: 11.5, color: "rgba(22,40,31,0.45)", marginTop: 14 }}>Quote this reference if you follow up with Tendr's team. Status: Submitted — pending verification.</p>
            </div>
          ) : (
            <>
              {step === 1 && (
                <>
                  <p style={{ fontSize: 12.5, color: "rgba(22,40,31,0.55)", margin: "0 0 14px" }}>Tendr Brand Connect is complimentary sampling only — brands send product directly to hosts, no paid party packs.</p>
                  <Field label="Brand name" required><input type="text" value={brand.brandName} onChange={(e) => updateBrand({ brandName: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Business description"><textarea rows={3} value={brand.businessDescription} onChange={(e) => updateBrand({ businessDescription: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Website" half><input type="text" placeholder="https://" value={brand.website} onChange={(e) => updateBrand({ website: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Instagram profile" half><input type="text" placeholder="@yourbrand" value={brand.instagram} onChange={(e) => updateBrand({ instagram: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Business email" required><input type="email" value={brand.businessEmail} onChange={(e) => updateBrand({ businessEmail: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Contact person" half><input type="text" value={brand.contactPerson} onChange={(e) => updateBrand({ contactPerson: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Phone number" required half><input type="tel" value={brand.phone} onChange={(e) => updateBrand({ phone: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Business location (city)" required><ChipGroup options={CITIES} value={brand.businessCity} onToggle={(v) => updateBrand({ businessCity: v })} /></Field>
                  <Field label="Serviceable locations" required hint="We only notify you about celebrations in these cities."><ChipGroup options={CITIES} value={brand.serviceableLocations} onToggle={(v) => toggleBrandArray("serviceableLocations", v)} multi /></Field>
                  <Field label="Delivery capability"><ChipGroup options={DELIVERY_OPTIONS} value={brand.deliveryCapability} onToggle={(v) => updateBrand({ deliveryCapability: v })} /></Field>
                </>
              )}

              {step === 2 && (
                <>
                  <p style={{ fontSize: 12.5, color: "rgba(22,40,31,0.55)", margin: "0 0 14px" }}>Add every product you'd like to sample — each gets reviewed and matched on its own.</p>
                  {products.map((product, idx) => (
                    <div key={idx} style={{ border: `1.5px solid ${BC.accentBorder}`, borderRadius: 14, padding: "14px 16px", marginBottom: 14, background: BC.cream }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: BC.accent, textTransform: "uppercase", letterSpacing: "0.06em" }}>Product {idx + 1}</span>
                        {products.length > 1 && (
                          <button type="button" onClick={() => removeProduct(idx)} style={{ display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", color: "#B91C1C", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                            <Trash2 size={13} /> Remove
                          </button>
                        )}
                      </div>

                      <Field label="Product name" required><input type="text" value={product.productName} onChange={(e) => updateProduct(idx, { productName: e.target.value })} style={inputStyle} /></Field>
                      <Field label="Product description"><textarea rows={2} value={product.productDescription} onChange={(e) => updateProduct(idx, { productDescription: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                      <Field label="Product photos" hint="Share a link — Instagram, Drive, your website, etc."><input type="text" placeholder="https://" value={product.photosLink} onChange={(e) => updateProduct(idx, { photosLink: e.target.value })} style={inputStyle} /></Field>
                      <Field label="Product categories" required hint="Choose every category this product falls under."><ChipGroup options={PRODUCT_CATEGORIES} value={product.productCategories} onToggle={(v) => toggleProductArray(idx, "productCategories", v)} multi /></Field>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <Field label="Ingredients / materials" half><input type="text" value={product.ingredients} onChange={(e) => updateProduct(idx, { ingredients: e.target.value })} style={inputStyle} /></Field>
                        <Field label="Variants" half><input type="text" placeholder="Sizes, flavours, colours…" value={product.variants} onChange={(e) => updateProduct(idx, { variants: e.target.value })} style={inputStyle} /></Field>
                      </div>
                      <Field label="Relevant certifications" hint="FSSAI, organic, cruelty-free, etc. — leave blank if not applicable."><input type="text" value={product.certifications} onChange={(e) => updateProduct(idx, { certifications: e.target.value })} style={inputStyle} /></Field>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <Field label="Shelf life" half><input type="text" value={product.shelfLife} onChange={(e) => updateProduct(idx, { shelfLife: e.target.value })} style={inputStyle} /></Field>
                        <Field label="Storage requirements" half><input type="text" value={product.storageRequirements} onChange={(e) => updateProduct(idx, { storageRequirements: e.target.value })} style={inputStyle} /></Field>
                      </div>
                      <Field label="Allergen information"><input type="text" value={product.allergenInfo} onChange={(e) => updateProduct(idx, { allergenInfo: e.target.value })} style={inputStyle} /></Field>
                      <Field label="Age suitability"><ChipGroup options={AGE_GROUPS} value={product.ageSuitability} onToggle={(v) => toggleProductArray(idx, "ageSuitability", v)} multi getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                      <Field label="Available sample quantities"><input type="text" placeholder="e.g. 20 units per month" value={product.sampleQuantity} onChange={(e) => updateProduct(idx, { sampleQuantity: e.target.value })} style={inputStyle} /></Field>
                      <Field label="Guest range this suits" hint="Leave blank if any celebration size works."><ChipGroup options={GUEST_RANGES} value={product.guestRanges} onToggle={(v) => toggleProductArray(idx, "guestRanges", v)} multi getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                      <Field label="Preferred occasions" hint="Leave blank if you're open to any occasion.">
                        <ChipGroup options={OCCASIONS} value={product.preferredOccasions} onToggle={(v) => toggleProductArray(idx, "preferredOccasions", v)} multi getKey={(o) => o.id} getLabel={(o) => o.name} />
                      </Field>
                      <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 12.5, color: BC.ink, cursor: "pointer", margin: "4px 0 14px" }}>
                        <input type="checkbox" checked={product.worksForGetTogether} onChange={(e) => updateProduct(idx, { worksForGetTogether: e.target.checked })} style={{ width: 15, height: 15, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                        This also works for a normal/regular get-together, not tied to a specific occasion
                      </label>
                      <Field label="Preferred audience groups"><ChipGroup options={AGE_GROUPS} value={product.preferredAudience} onToggle={(v) => toggleProductArray(idx, "preferredAudience", v)} multi getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <Field label="Preparation lead time" half><input type="text" placeholder="e.g. 5 days" value={product.prepLeadTime} onChange={(e) => updateProduct(idx, { prepLeadTime: e.target.value })} style={inputStyle} /></Field>
                        <Field label="Sampling frequency" half><input type="text" placeholder="e.g. 4 events/month" value={product.samplingFrequency} onChange={(e) => updateProduct(idx, { samplingFrequency: e.target.value })} style={inputStyle} /></Field>
                      </div>
                      <Field label="Special distribution instructions"><textarea rows={2} value={product.specialInstructions} onChange={(e) => updateProduct(idx, { specialInstructions: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                    </div>
                  ))}
                  <button type="button" onClick={addProduct}
                    style={{ display: "flex", alignItems: "center", gap: 6, background: "#fff", border: `1.5px dashed ${BC.accentBorder}`, color: BC.accent, fontSize: 12.5, fontWeight: 700, padding: "10px 16px", borderRadius: 10, cursor: "pointer", fontFamily: font, width: "100%", justifyContent: "center" }}>
                    <Plus size={14} /> Add another product
                  </button>
                </>
              )}

              {step === 3 && (
                <>
                  <Field label="Business verification" hint="GST / business registration / any proof of a real business — optional, but speeds up verification.">
                    <input type="text" value={brand.businessVerification} onChange={(e) => updateBrand({ businessVerification: e.target.value })} style={inputStyle} />
                  </Field>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer", margin: "16px 0" }}>
                    <input type="checkbox" checked={brand.safetyDeclaration} onChange={(e) => updateBrand({ safetyDeclaration: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    I confirm these products are safe for their intended use and comply with applicable regulations *
                  </label>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer", marginBottom: 16 }}>
                    <input type="checkbox" checked={brand.termsAck} onChange={(e) => updateBrand({ termsAck: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    I agree to Tendr Brand Connect's platform terms *
                  </label>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer" }}>
                    <input type="checkbox" checked={brand.commsConsent} onChange={(e) => updateBrand({ commsConsent: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    Notify me when a celebration matches my preferences
                  </label>
                </>
              )}

              {step === 4 && (
                <>
                  <SummaryCard title="Brand">
                    <SummaryRow label="Name" value={brand.brandName} />
                    <SummaryRow label="City" value={brand.businessCity} />
                    <SummaryRow label="Serviceable locations" value={brand.serviceableLocations} />
                  </SummaryCard>
                  {products.map((product, idx) => (
                    <SummaryCard key={idx} title={`Product ${idx + 1}`}>
                      <SummaryRow label="Name" value={product.productName} />
                      <SummaryRow label="Categories" value={product.productCategories} />
                      <SummaryRow label="Guest range" value={product.guestRanges} />
                      <SummaryRow label="Preferred occasions" value={product.preferredOccasions.map((id) => OCCASIONS.find((o) => o.id === id)?.name || id)} />
                      <SummaryRow label="Works for get-togethers" value={product.worksForGetTogether ? "Yes" : ""} />
                    </SummaryCard>
                  ))}
                  <SummaryCard title="Contact (private — never shown publicly)">
                    <SummaryRow label="Contact person" value={brand.contactPerson} />
                    <SummaryRow label="Phone" value={brand.phone} />
                    <SummaryRow label="Email" value={brand.businessEmail} />
                  </SummaryCard>
                  {status === "error" && <p style={{ fontSize: 12, color: "#dc2626", marginTop: 10 }}>Something went wrong — email us at contact@tendr.co.in</p>}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {status !== "done" && (
          <div style={{ display: "flex", gap: 10, padding: "14px 22px", borderTop: "1px solid rgba(22,40,31,0.08)", flexShrink: 0 }}>
            {pos > 0 && (
              <button onClick={goBack} type="button"
                style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "1.5px solid rgba(22,40,31,0.14)", color: BC.ink, fontSize: 13.5, fontWeight: 600, padding: "11px 18px", borderRadius: 9, cursor: "pointer", fontFamily: font }}>
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <div style={{ flex: 1 }} />
            {step === 4 ? (
              <button onClick={handleSubmit} disabled={!brand.safetyDeclaration || !brand.termsAck || status === "sending"} type="button"
                style={{ background: BC.gradient, color: "#fff", fontSize: 14, fontWeight: 700, padding: "11px 24px", borderRadius: 9, border: "none", cursor: (brand.safetyDeclaration && brand.termsAck) ? "pointer" : "not-allowed", fontFamily: font, opacity: (brand.safetyDeclaration && brand.termsAck) ? 1 : 0.5 }}>
                {status === "sending" ? "Submitting…" : "Submit Brand"}
              </button>
            ) : (
              <button onClick={goNext} disabled={!canProceed()} type="button"
                style={{ display: "flex", alignItems: "center", gap: 6, background: BC.gradient, color: "#fff", fontSize: 13.5, fontWeight: 700, padding: "11px 20px", borderRadius: 9, border: "none", cursor: canProceed() ? "pointer" : "not-allowed", fontFamily: font, opacity: canProceed() ? 1 : 0.5 }}>
                Next <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
