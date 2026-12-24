import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import { X, Check, ArrowLeft, ArrowRight, Store } from "lucide-react";
import { BC } from "../../data/brandConnectTheme";
import { OCCASIONS } from "../../data/occasions";
import { CITIES, PRODUCT_CATEGORIES, AGE_GROUPS, COLLAB_OPTIONS } from "../../data/brandConnectFormOptions";
import { submitBrandRegistration } from "../../apis/brandConnectApi";

const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";
const WEB3FORMS_KEY = "b6e1a881-5d38-4228-bfc4-379df27385c0";
const DRAFT_KEY = "tendr_bc_brand_draft_v1";

const DELIVERY_OPTIONS = ["We deliver", "Host must collect", "Either works"];

const STEP_META = [
  { n: 1, label: "Brand Info" },
  { n: 2, label: "Product Info" },
  { n: 3, label: "Collaboration" },
  { n: 4, label: "Sampling Details" },
  { n: 5, label: "Party Pack Details" },
  { n: 6, label: "Verification" },
  { n: 7, label: "Review" },
];

const emptyForm = {
  brandName: "", businessDescription: "", productCategories: [], website: "", instagram: "",
  businessEmail: "", contactPerson: "", phone: "", businessCity: "",
  productName: "", productDescription: "", photosLink: "", ingredients: "", variants: "",
  certifications: "", shelfLife: "", storageRequirements: "", allergenInfo: "", ageSuitability: [],
  collaborationType: "",
  sampleQuantity: "", minCelebrationSize: "", maxCelebrationSize: "", preferredOccasions: [],
  preferredAudience: [], serviceableLocations: [], prepLeadTime: "", deliveryCapability: "",
  samplingFrequency: "", specialInstructions: "",
  packageName: "", packageContents: "", price: "", moq: "", quantityPricing: "",
  customisationOptions: "", productionLeadTime: "", deliveryCharges: "",
  businessVerification: "", safetyDeclaration: false, termsAck: false, commsConsent: true,
};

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
  const [form, setForm] = useState(() => {
    const draft = loadDraft();
    if (draft) return draft;
    return { ...emptyForm, contactPerson: authUser?.name || "", businessEmail: authUser?.email || "", phone: authUser?.phoneNumber || "" };
  });
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [reference, setReference] = useState("");

  useEffect(() => { if (status !== "done") saveDraft(form); }, [form, status]);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleArray = (key, value) => setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const wantsSampling = form.collaborationType === "sampling" || form.collaborationType === "both";
  const wantsPacks = form.collaborationType === "packs" || form.collaborationType === "both";
  const STEP_SEQUENCE = [1, 2, 3, ...(wantsSampling ? [4] : []), ...(wantsPacks ? [5] : []), 6, 7];

  useEffect(() => {
    if (!STEP_SEQUENCE.includes(step) && form.collaborationType) {
      setStep(STEP_SEQUENCE.find((s) => s > step) || STEP_SEQUENCE[STEP_SEQUENCE.length - 1]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsSampling, wantsPacks]);

  const canProceed = () => {
    switch (step) {
      case 1: return !!(form.brandName && form.businessEmail && form.phone && form.businessCity && form.productCategories.length > 0);
      case 2: return !!form.productName;
      case 3: return !!form.collaborationType;
      case 4: return form.serviceableLocations.length > 0;
      case 5: return !!form.price;
      case 6: return !!(form.safetyDeclaration && form.termsAck);
      default: return true;
    }
  };

  const goNext = () => { const p = STEP_SEQUENCE.indexOf(step); if (p < STEP_SEQUENCE.length - 1) setStep(STEP_SEQUENCE[p + 1]); };
  const goBack = () => { const p = STEP_SEQUENCE.indexOf(step); if (p > 0) setStep(STEP_SEQUENCE[p - 1]); };
  const pos = Math.max(0, STEP_SEQUENCE.indexOf(step));

  const handleSubmit = async () => {
    if (!form.safetyDeclaration || !form.termsAck) return;
    setStatus("sending");
    try {
      const result = await submitBrandRegistration(form, authToken);
      const ref = result.reference || genReference();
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
          subject: `Tendr Brand Connect — Brand registration: ${form.brandName} (${ref})`,
          message: [
            `Reference: ${ref}`,
            `— Brand —`,
            `Brand name: ${form.brandName}`, `Description: ${form.businessDescription}`,
            `Product categories: ${form.productCategories.join(", ")}`,
            `Website: ${form.website}`, `Instagram: ${form.instagram}`,
            `Business email: ${form.businessEmail}`, `Contact person: ${form.contactPerson}`, `Phone: ${form.phone}`,
            `Business city: ${form.businessCity}`,
            `— Product —`,
            `Name: ${form.productName}`, `Description: ${form.productDescription}`, `Photos/link: ${form.photosLink}`,
            `Ingredients/materials: ${form.ingredients}`, `Variants: ${form.variants}`, `Certifications: ${form.certifications}`,
            `Shelf life: ${form.shelfLife}`, `Storage: ${form.storageRequirements}`, `Allergen info: ${form.allergenInfo}`,
            `Age suitability: ${form.ageSuitability.join(", ")}`,
            `— Collaboration —`,
            `Type: ${form.collaborationType}`,
            wantsSampling ? `— Sampling details —` : "",
            wantsSampling ? `Sample quantity: ${form.sampleQuantity}` : "",
            wantsSampling ? `Celebration size: ${form.minCelebrationSize}–${form.maxCelebrationSize} guests` : "",
            wantsSampling ? `Preferred occasions: ${form.preferredOccasions.map((id) => OCCASIONS.find((o) => o.id === id)?.name || id).join(", ")}` : "",
            wantsSampling ? `Preferred audience: ${form.preferredAudience.join(", ")}` : "",
            wantsSampling ? `Serviceable locations: ${form.serviceableLocations.join(", ")}` : "",
            wantsSampling ? `Prep lead time: ${form.prepLeadTime}` : "",
            wantsSampling ? `Delivery capability: ${form.deliveryCapability}` : "",
            wantsSampling ? `Sampling frequency: ${form.samplingFrequency}` : "",
            wantsSampling ? `Special instructions: ${form.specialInstructions}` : "",
            wantsPacks ? `— Party pack details —` : "",
            wantsPacks ? `Package name: ${form.packageName}` : "",
            wantsPacks ? `Contents: ${form.packageContents}` : "",
            wantsPacks ? `Price: ${form.price}` : "",
            wantsPacks ? `MOQ: ${form.moq}` : "",
            wantsPacks ? `Quantity pricing: ${form.quantityPricing}` : "",
            wantsPacks ? `Customisation: ${form.customisationOptions}` : "",
            wantsPacks ? `Production lead time: ${form.productionLeadTime}` : "",
            wantsPacks ? `Delivery charges: ${form.deliveryCharges}` : "",
            `— Verification —`,
            `Business verification: ${form.businessVerification}`,
            `Safety declaration: ${form.safetyDeclaration ? "Confirmed" : "Not confirmed"}`,
            `Comms consent: ${form.commsConsent ? "Yes" : "No"}`,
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
              <p style={{ fontSize: 13, color: "rgba(22,40,31,0.6)", lineHeight: 1.6, margin: "0 0 16px" }}>Our team will review and verify your brand, then reach out within 1–2 business days. Once verified, we'll notify you whenever a celebration matches your preferences.</p>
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
                  <Field label="Brand name" required><input type="text" value={form.brandName} onChange={(e) => update({ brandName: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Business description"><textarea rows={3} value={form.businessDescription} onChange={(e) => update({ businessDescription: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                  <Field label="Product categories" required hint="Choose every category your products fall under — this is what we match against celebration preferences.">
                    <ChipGroup options={PRODUCT_CATEGORIES} value={form.productCategories} onToggle={(v) => toggleArray("productCategories", v)} multi />
                  </Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Website" half><input type="text" placeholder="https://" value={form.website} onChange={(e) => update({ website: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Instagram profile" half><input type="text" placeholder="@yourbrand" value={form.instagram} onChange={(e) => update({ instagram: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Business email" required><input type="email" value={form.businessEmail} onChange={(e) => update({ businessEmail: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Contact person" half><input type="text" value={form.contactPerson} onChange={(e) => update({ contactPerson: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Phone number" required half><input type="tel" value={form.phone} onChange={(e) => update({ phone: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Business location (city)" required><ChipGroup options={CITIES} value={form.businessCity} onToggle={(v) => update({ businessCity: v })} /></Field>
                </>
              )}

              {step === 2 && (
                <>
                  <Field label="Product name" required><input type="text" value={form.productName} onChange={(e) => update({ productName: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Product description"><textarea rows={3} value={form.productDescription} onChange={(e) => update({ productDescription: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                  <Field label="Product photos" hint="Share a link — Instagram, Drive, your website, etc."><input type="text" placeholder="https://" value={form.photosLink} onChange={(e) => update({ photosLink: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Ingredients / materials" half><input type="text" value={form.ingredients} onChange={(e) => update({ ingredients: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Variants" half><input type="text" placeholder="Sizes, flavours, colours…" value={form.variants} onChange={(e) => update({ variants: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Relevant certifications" hint="FSSAI, organic, cruelty-free, etc. — leave blank if not applicable."><input type="text" value={form.certifications} onChange={(e) => update({ certifications: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Shelf life" half><input type="text" value={form.shelfLife} onChange={(e) => update({ shelfLife: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Storage requirements" half><input type="text" value={form.storageRequirements} onChange={(e) => update({ storageRequirements: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Allergen information"><input type="text" value={form.allergenInfo} onChange={(e) => update({ allergenInfo: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Age suitability"><ChipGroup options={AGE_GROUPS} value={form.ageSuitability} onToggle={(v) => toggleArray("ageSuitability", v)} multi getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                </>
              )}

              {step === 3 && (
                <Field label="Collaboration preferences" required><ChipGroup options={COLLAB_OPTIONS} value={form.collaborationType} onToggle={(v) => update({ collaborationType: v })} getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
              )}

              {step === 4 && (
                <>
                  <p style={{ fontSize: 12.5, color: "rgba(22,40,31,0.55)", margin: "0 0 14px" }}>This is what we'll match against a celebration's details — the more specific, the better the matches.</p>
                  <Field label="Available sample quantities"><input type="text" placeholder="e.g. 20 units per month" value={form.sampleQuantity} onChange={(e) => update({ sampleQuantity: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Minimum celebration size" half><input type="number" min="0" value={form.minCelebrationSize} onChange={(e) => update({ minCelebrationSize: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Maximum celebration size" half><input type="number" min="0" value={form.maxCelebrationSize} onChange={(e) => update({ maxCelebrationSize: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Preferred occasions" hint="Leave blank if you're open to any occasion.">
                    <ChipGroup options={OCCASIONS} value={form.preferredOccasions} onToggle={(v) => toggleArray("preferredOccasions", v)} multi getKey={(o) => o.id} getLabel={(o) => o.name} />
                  </Field>
                  <Field label="Preferred audience groups"><ChipGroup options={AGE_GROUPS} value={form.preferredAudience} onToggle={(v) => toggleArray("preferredAudience", v)} multi getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                  <Field label="Serviceable locations" required hint="We only notify you about celebrations in these cities."><ChipGroup options={CITIES} value={form.serviceableLocations} onToggle={(v) => toggleArray("serviceableLocations", v)} multi /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Preparation lead time" half><input type="text" placeholder="e.g. 5 days" value={form.prepLeadTime} onChange={(e) => update({ prepLeadTime: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Sampling frequency" half><input type="text" placeholder="e.g. 4 events/month" value={form.samplingFrequency} onChange={(e) => update({ samplingFrequency: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Delivery capability"><ChipGroup options={DELIVERY_OPTIONS} value={form.deliveryCapability} onToggle={(v) => update({ deliveryCapability: v })} /></Field>
                  <Field label="Special distribution instructions"><textarea rows={2} value={form.specialInstructions} onChange={(e) => update({ specialInstructions: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                </>
              )}

              {step === 5 && (
                <>
                  <Field label="Package name"><input type="text" value={form.packageName} onChange={(e) => update({ packageName: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Package contents"><textarea rows={3} value={form.packageContents} onChange={(e) => update({ packageContents: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Price (₹)" required half><input type="number" min="0" value={form.price} onChange={(e) => update({ price: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Minimum order quantity" half><input type="number" min="1" value={form.moq} onChange={(e) => update({ moq: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Quantity-based pricing" hint="e.g. ₹499 for 10+, ₹449 for 25+"><input type="text" value={form.quantityPricing} onChange={(e) => update({ quantityPricing: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Customisation options"><input type="text" placeholder="Names, logos, colours…" value={form.customisationOptions} onChange={(e) => update({ customisationOptions: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Production lead time" half><input type="text" value={form.productionLeadTime} onChange={(e) => update({ productionLeadTime: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Delivery charges / conditions" half><input type="text" value={form.deliveryCharges} onChange={(e) => update({ deliveryCharges: e.target.value })} style={inputStyle} /></Field>
                  </div>
                </>
              )}

              {step === 6 && (
                <>
                  <Field label="Business verification" hint="GST / business registration / any proof of a real business — optional, but speeds up verification.">
                    <input type="text" value={form.businessVerification} onChange={(e) => update({ businessVerification: e.target.value })} style={inputStyle} />
                  </Field>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer", margin: "16px 0" }}>
                    <input type="checkbox" checked={form.safetyDeclaration} onChange={(e) => update({ safetyDeclaration: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    I confirm these products are safe for their intended use and comply with applicable regulations *
                  </label>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer", marginBottom: 16 }}>
                    <input type="checkbox" checked={form.termsAck} onChange={(e) => update({ termsAck: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    I agree to Tendr Brand Connect's platform terms *
                  </label>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer" }}>
                    <input type="checkbox" checked={form.commsConsent} onChange={(e) => update({ commsConsent: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    Notify me when a celebration matches my preferences
                  </label>
                </>
              )}

              {step === 7 && (
                <>
                  <SummaryCard title="Brand">
                    <SummaryRow label="Name" value={form.brandName} />
                    <SummaryRow label="Categories" value={form.productCategories} />
                    <SummaryRow label="City" value={form.businessCity} />
                  </SummaryCard>
                  <SummaryCard title="Product">
                    <SummaryRow label="Name" value={form.productName} />
                    <SummaryRow label="Age suitability" value={form.ageSuitability} />
                  </SummaryCard>
                  <SummaryCard title="Collaboration">
                    <SummaryRow label="Type" value={COLLAB_OPTIONS.find((c) => c.id === form.collaborationType)?.label} />
                    {wantsSampling && <SummaryRow label="Serviceable locations" value={form.serviceableLocations} />}
                    {wantsSampling && <SummaryRow label="Preferred occasions" value={form.preferredOccasions.map((id) => OCCASIONS.find((o) => o.id === id)?.name || id)} />}
                    {wantsPacks && <SummaryRow label="Price" value={form.price && `₹${form.price}`} />}
                  </SummaryCard>
                  <SummaryCard title="Contact (private — never shown publicly)">
                    <SummaryRow label="Contact person" value={form.contactPerson} />
                    <SummaryRow label="Phone" value={form.phone} />
                    <SummaryRow label="Email" value={form.businessEmail} />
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
            {step === 7 ? (
              <button onClick={handleSubmit} disabled={!form.safetyDeclaration || !form.termsAck || status === "sending"} type="button"
                style={{ background: BC.gradient, color: "#fff", fontSize: 14, fontWeight: 700, padding: "11px 24px", borderRadius: 9, border: "none", cursor: (form.safetyDeclaration && form.termsAck) ? "pointer" : "not-allowed", fontFamily: font, opacity: (form.safetyDeclaration && form.termsAck) ? 1 : 0.5 }}>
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
