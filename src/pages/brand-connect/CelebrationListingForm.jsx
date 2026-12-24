import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, ArrowLeft, ArrowRight, PartyPopper } from "lucide-react";
import { BC } from "../../data/brandConnectTheme";
import { OCCASIONS } from "../../data/occasions";
import { CITIES, PRODUCT_CATEGORIES, AGE_GROUPS, COLLAB_OPTIONS } from "../../data/brandConnectFormOptions";
import { submitCelebrationListing } from "../../apis/brandConnectApi";

const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";
const WEB3FORMS_KEY = "b6e1a881-5d38-4228-bfc4-379df27385c0";
const DRAFT_KEY = "tendr_bc_celebration_draft_v1";

const VENUE_TYPES = ["Home / Apartment", "Garden / Lawn", "Restaurant", "Rooftop / Terrace", "Community Centre", "Outdoor / Open Air"];
const DIETARY = ["Vegetarian", "Non-Vegetarian", "Vegan", "Jain", "No restrictions"];
const DURATIONS = ["Up to 2 hours", "2–4 hours", "4+ hours"];
const VENUE_STATUS = ["Already booked", "Still looking", "Not applicable"];
const GATHERING_TYPES = ["Family", "Friends", "Corporate / Office", "Mixed"];
const INDOOR_OUTDOOR = ["Indoor", "Outdoor", "Mixed"];

const STEP_META = [
  { n: 1, label: "Celebration" },
  { n: 2, label: "Location" },
  { n: 3, label: "Audience" },
  { n: 4, label: "Collaboration" },
  { n: 5, label: "Products" },
  { n: 6, label: "Responsibilities" },
  { n: 7, label: "Host Details" },
  { n: 8, label: "Review" },
];

const emptyForm = {
  occasion: "", title: "", date: "", startTime: "", duration: "", guestCount: "", description: "",
  city: "", locality: "", pin: "", venueType: "", venueBooked: "", indoorOutdoor: "",
  ageGroups: [], adults: "", children: "", gatheringType: "", dietary: [], restrictions: "",
  collaborationType: "", estimatedBudget: "", requiredQuantity: "", customisation: "", deliveryDate: "",
  productCategories: [], openToRecommendations: false, excludedProducts: "",
  responsibilitiesAck: false,
  hostName: "", hostPhone: "", hostEmail: "",
  termsAck: false,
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
  return "TBC-" + Date.now().toString(36).toUpperCase().slice(-6) + "-" + Math.random().toString(36).slice(2, 4).toUpperCase();
}

const inputStyle = { width: "100%", padding: "10px 12px", borderRadius: 9, border: "1.5px solid rgba(22,40,31,0.14)", fontSize: 13.5, fontFamily: font, outline: "none", boxSizing: "border-box", background: "#fff" };
const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "rgba(22,40,31,0.6)", marginBottom: 5 };

function Field({ label, required, children, half }) {
  return (
    <div style={{ marginBottom: 14, ...(half ? { flex: 1, minWidth: 140 } : {}) }}>
      <label style={labelStyle}>{label}{required && " *"}</label>
      {children}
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

export default function CelebrationListingForm({ onClose }) {
  const authUser = useSelector((s) => s.auth?.user);
  const authToken = useSelector((s) => s.auth?.token);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => {
    const draft = loadDraft();
    if (draft) return draft;
    return { ...emptyForm, hostName: authUser?.name || "", hostPhone: authUser?.phoneNumber || "", hostEmail: authUser?.email || "" };
  });
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [reference, setReference] = useState("");

  useEffect(() => { if (status !== "done") saveDraft(form); }, [form, status]);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleArray = (key, value) => setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const needsResponsibilities = form.collaborationType !== "packs";
  const needsPackDetails = form.collaborationType === "packs" || form.collaborationType === "both";
  const STEP_SEQUENCE = [1, 2, 3, 4, 5, ...(needsResponsibilities ? [6] : []), 7, 8];

  useEffect(() => { if (step === 6 && !needsResponsibilities) setStep(7); }, [needsResponsibilities, step]);

  const canProceed = () => {
    switch (step) {
      case 1: return !!(form.occasion && form.date && form.guestCount);
      case 2: return !!(form.city && form.venueType);
      case 4: return !!form.collaborationType;
      case 6: return !!form.responsibilitiesAck;
      case 7: return !!(form.hostName && form.hostPhone);
      default: return true;
    }
  };

  const goNext = () => { const p = STEP_SEQUENCE.indexOf(step); if (p < STEP_SEQUENCE.length - 1) setStep(STEP_SEQUENCE[p + 1]); };
  const goBack = () => { const p = STEP_SEQUENCE.indexOf(step); if (p > 0) setStep(STEP_SEQUENCE[p - 1]); };
  const pos = Math.max(0, STEP_SEQUENCE.indexOf(step));

  const occasionName = OCCASIONS.find((o) => o.id === form.occasion)?.name || form.occasion;

  const handleSubmit = async () => {
    if (!form.termsAck) return;
    setStatus("sending");
    try {
      const result = await submitCelebrationListing({ ...form, occasionName }, authToken);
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
          subject: `Tendr Brand Connect — Celebration listing: ${occasionName} (${ref})`,
          message: [
            `Reference: ${ref}`,
            `— Celebration —`,
            `Occasion: ${occasionName}`,
            `Title: ${form.title}`,
            `Date: ${form.date}`, `Start time: ${form.startTime}`, `Duration: ${form.duration}`,
            `Guest count: ${form.guestCount}`, `Description: ${form.description}`,
            `— Location —`,
            `City: ${form.city}`, `Locality: ${form.locality}`, `PIN: ${form.pin}`,
            `Venue type: ${form.venueType}`, `Venue status: ${form.venueBooked}`, `Indoor/Outdoor: ${form.indoorOutdoor}`,
            `— Audience —`,
            `Age groups: ${form.ageGroups.join(", ")}`, `Adults: ${form.adults}`, `Children: ${form.children}`,
            `Gathering type: ${form.gatheringType}`, `Dietary: ${form.dietary.join(", ")}`, `Restrictions: ${form.restrictions}`,
            `— Collaboration —`,
            `Type: ${form.collaborationType}`,
            needsPackDetails ? `Estimated budget: ${form.estimatedBudget}` : "",
            needsPackDetails ? `Required quantity: ${form.requiredQuantity}` : "",
            needsPackDetails ? `Customisation: ${form.customisation}` : "",
            needsPackDetails ? `Required delivery date: ${form.deliveryDate}` : "",
            `— Products —`,
            `Categories: ${form.productCategories.join(", ")}`, `Open to recommendations: ${form.openToRecommendations ? "Yes" : "No"}`,
            `Excluded: ${form.excludedProducts}`,
            `— Host —`,
            `Name: ${form.hostName}`, `Phone: ${form.hostPhone}`, `Email: ${form.hostEmail}`,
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
              <PartyPopper size={16} style={{ color: BC.accent }} />
              <span style={{ fontFamily: serif, fontSize: 18, fontWeight: 400, color: BC.ink }}>List Your Celebration</span>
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
              <p style={{ fontSize: 17, fontWeight: 700, color: BC.ink, margin: "0 0 6px" }}>Celebration submitted!</p>
              <p style={{ fontSize: 13, color: "rgba(22,40,31,0.6)", lineHeight: 1.6, margin: "0 0 16px" }}>Our team will review it and follow up within 1–2 business days with suitable brand options.</p>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: BC.cream, border: `1px dashed ${BC.accentBorder}`, borderRadius: 10, padding: "9px 16px" }}>
                <span style={{ fontSize: 11, color: "rgba(22,40,31,0.5)" }}>Reference</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: BC.accent, fontVariantNumeric: "tabular-nums" }}>{reference}</span>
              </div>
              <p style={{ fontSize: 11.5, color: "rgba(22,40,31,0.45)", marginTop: 14 }}>Quote this reference if you follow up with Tendr's team. Status: Submitted — pending review.</p>
            </div>
          ) : (
            <>
              {step === 1 && (
                <>
                  <Field label="Occasion" required>
                    <select value={form.occasion} onChange={(e) => update({ occasion: e.target.value })} style={inputStyle}>
                      <option value="">Select an occasion</option>
                      {OCCASIONS.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Celebration title"><input type="text" placeholder="e.g. Aarav's First Birthday" value={form.title} onChange={(e) => update({ title: e.target.value })} style={inputStyle} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Date" required half><input type="date" value={form.date} onChange={(e) => update({ date: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Start time" half><input type="time" value={form.startTime} onChange={(e) => update({ startTime: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Expected duration" half>
                      <select value={form.duration} onChange={(e) => update({ duration: e.target.value })} style={inputStyle}>
                        <option value="">Select</option>
                        {DURATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </Field>
                    <Field label="Expected guest count" required half><input type="number" min="1" value={form.guestCount} onChange={(e) => update({ guestCount: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Celebration description"><textarea rows={3} value={form.description} onChange={(e) => update({ description: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                </>
              )}

              {step === 2 && (
                <>
                  <Field label="City" required><ChipGroup options={CITIES} value={form.city} onToggle={(v) => update({ city: v })} /></Field>
                  <Field label="Locality"><input type="text" placeholder="e.g. Sector 62, South Delhi…" value={form.locality} onChange={(e) => update({ locality: e.target.value })} style={inputStyle} /></Field>
                  <Field label="PIN code"><input type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={form.pin} onChange={(e) => update({ pin: e.target.value.replace(/\D/g, "") })} style={inputStyle} /></Field>
                  <Field label="Venue type" required><ChipGroup options={VENUE_TYPES} value={form.venueType} onToggle={(v) => update({ venueType: v })} /></Field>
                  <Field label="Venue booking status"><ChipGroup options={VENUE_STATUS} value={form.venueBooked} onToggle={(v) => update({ venueBooked: v })} /></Field>
                  <Field label="Indoor or outdoor"><ChipGroup options={INDOOR_OUTDOOR} value={form.indoorOutdoor} onToggle={(v) => update({ indoorOutdoor: v })} /></Field>
                  <p style={{ fontSize: 11.5, color: "rgba(22,40,31,0.45)", lineHeight: 1.6 }}>We'll ask for the exact address separately, only once a collaboration is confirmed.</p>
                </>
              )}

              {step === 3 && (
                <>
                  <Field label="Expected age groups"><ChipGroup options={AGE_GROUPS} value={form.ageGroups} onToggle={(v) => toggleArray("ageGroups", v)} multi getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Field label="Number of adults" half><input type="number" min="0" value={form.adults} onChange={(e) => update({ adults: e.target.value })} style={inputStyle} /></Field>
                    <Field label="Number of children" half><input type="number" min="0" value={form.children} onChange={(e) => update({ children: e.target.value })} style={inputStyle} /></Field>
                  </div>
                  <Field label="Gathering type"><ChipGroup options={GATHERING_TYPES} value={form.gatheringType} onToggle={(v) => update({ gatheringType: v })} /></Field>
                  <Field label="Dietary preferences"><ChipGroup options={DIETARY} value={form.dietary} onToggle={(v) => toggleArray("dietary", v)} multi /></Field>
                  <Field label="Product restrictions or allergy concerns"><input type="text" value={form.restrictions} onChange={(e) => update({ restrictions: e.target.value })} style={inputStyle} /></Field>
                </>
              )}

              {step === 4 && (
                <>
                  <Field label="Collaboration preference" required><ChipGroup options={COLLAB_OPTIONS} value={form.collaborationType} onToggle={(v) => update({ collaborationType: v })} getKey={(o) => o.id} getLabel={(o) => o.label} /></Field>
                  {needsPackDetails && (
                    <>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <Field label="Estimated budget (₹)" half><input type="number" min="0" value={form.estimatedBudget} onChange={(e) => update({ estimatedBudget: e.target.value })} style={inputStyle} /></Field>
                        <Field label="Required quantity" half><input type="number" min="1" value={form.requiredQuantity} onChange={(e) => update({ requiredQuantity: e.target.value })} style={inputStyle} /></Field>
                      </div>
                      <Field label="Customisation requirements"><textarea rows={2} value={form.customisation} onChange={(e) => update({ customisation: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} /></Field>
                      <Field label="Required delivery date"><input type="date" value={form.deliveryDate} onChange={(e) => update({ deliveryDate: e.target.value })} style={inputStyle} /></Field>
                    </>
                  )}
                </>
              )}

              {step === 5 && (
                <>
                  <Field label="Product preferences"><ChipGroup options={PRODUCT_CATEGORIES} value={form.productCategories} onToggle={(v) => toggleArray("productCategories", v)} multi /></Field>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: BC.ink, margin: "12px 0", cursor: "pointer" }}>
                    <input type="checkbox" checked={form.openToRecommendations} onChange={(e) => update({ openToRecommendations: e.target.checked })} style={{ width: 16, height: 16, accentColor: BC.accent }} />
                    I'm open to brand recommendations beyond this list
                  </label>
                  <Field label="Anything to exclude? (allergies, products you'd rather not receive)"><input type="text" value={form.excludedProducts} onChange={(e) => update({ excludedProducts: e.target.value })} style={inputStyle} /></Field>
                </>
              )}

              {step === 6 && (
                <>
                  <p style={{ fontSize: 13.5, color: "rgba(22,40,31,0.7)", lineHeight: 1.75, margin: "0 0 14px" }}>Since you've opened the door to complimentary sampling, here's what we may ask of you as host:</p>
                  <ul style={{ margin: "0 0 18px", paddingLeft: 18, fontSize: 13, color: "rgba(22,40,31,0.7)", lineHeight: 1.9 }}>
                    <li>Distribute products to guests as agreed with the brand</li>
                    <li>Make a voluntary, QR-based feedback option available to guests</li>
                    <li>Share agreed photographs, with guests' consent, if requested</li>
                    <li>Confirm that products were actually distributed</li>
                    <li>Let Tendr know of any significant changes to your celebration</li>
                  </ul>
                  <p style={{ fontSize: 12, color: "rgba(22,40,31,0.5)", margin: "0 0 14px" }}>Positive reviews and guest participation are never mandatory.</p>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 13, color: BC.ink, cursor: "pointer" }}>
                    <input type="checkbox" checked={form.responsibilitiesAck} onChange={(e) => update({ responsibilitiesAck: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    I understand and agree to these responsibilities *
                  </label>
                </>
              )}

              {step === 7 && (
                <>
                  <p style={{ fontSize: 12.5, color: "rgba(22,40,31,0.55)", margin: "0 0 14px" }}>{authUser ? "Pulled from your Tendr account — edit anything that's changed." : "So our team can reach you about this celebration."}</p>
                  <Field label="Your name" required><input type="text" value={form.hostName} onChange={(e) => update({ hostName: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Phone number" required><input type="tel" value={form.hostPhone} onChange={(e) => update({ hostPhone: e.target.value })} style={inputStyle} /></Field>
                  <Field label="Email"><input type="email" value={form.hostEmail} onChange={(e) => update({ hostEmail: e.target.value })} style={inputStyle} /></Field>
                </>
              )}

              {step === 8 && (
                <>
                  <SummaryCard title="Celebration">
                    <SummaryRow label="Occasion" value={occasionName} />
                    <SummaryRow label="Title" value={form.title} />
                    <SummaryRow label="Date" value={form.date} />
                    <SummaryRow label="Guests" value={form.guestCount} />
                  </SummaryCard>
                  <SummaryCard title="Location">
                    <SummaryRow label="City" value={[form.locality, form.city].filter(Boolean).join(", ")} />
                    <SummaryRow label="Venue" value={form.venueType} />
                  </SummaryCard>
                  <SummaryCard title="Audience">
                    <SummaryRow label="Age groups" value={form.ageGroups} />
                    <SummaryRow label="Dietary" value={form.dietary} />
                  </SummaryCard>
                  <SummaryCard title="Collaboration">
                    <SummaryRow label="Type" value={COLLAB_OPTIONS.find((c) => c.id === form.collaborationType)?.label} />
                    <SummaryRow label="Product categories" value={form.productCategories} />
                  </SummaryCard>
                  <SummaryCard title="Host (private — never shown publicly)">
                    <SummaryRow label="Name" value={form.hostName} />
                    <SummaryRow label="Phone" value={form.hostPhone} />
                    <SummaryRow label="Email" value={form.hostEmail} />
                  </SummaryCard>
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 12.5, color: BC.ink, cursor: "pointer", marginTop: 4 }}>
                    <input type="checkbox" checked={form.termsAck} onChange={(e) => update({ termsAck: e.target.checked })} style={{ width: 16, height: 16, marginTop: 2, accentColor: BC.accent, flexShrink: 0 }} />
                    I agree to Tendr Brand Connect's collaboration & communication policies *
                  </label>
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
            {step === 8 ? (
              <button onClick={handleSubmit} disabled={!form.termsAck || status === "sending"} type="button"
                style={{ background: BC.gradient, color: "#fff", fontSize: 14, fontWeight: 700, padding: "11px 24px", borderRadius: 9, border: "none", cursor: form.termsAck ? "pointer" : "not-allowed", fontFamily: font, opacity: form.termsAck ? 1 : 0.5 }}>
                {status === "sending" ? "Submitting…" : "Submit Celebration"}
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
