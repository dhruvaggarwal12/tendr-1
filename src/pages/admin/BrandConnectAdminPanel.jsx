import React, { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft, PartyPopper, Store, Wallet, FileText, Sparkles, Check, X, Plus,
} from "lucide-react";
import {
  listCelebrations, getCelebrationMatches, allocateProductToCelebration,
  listBrands, updateBrandStatus, updateProductStatus,
  listCollaborations, updateCollaborationStatus,
  listInvoices, createInvoice, updateInvoice,
  getReportsSummary,
} from "../../apis/brandConnectAdminApi";

const ACCENT = "#1F6F5C";
const ACCENT_LIGHT = "#3D9484";
const font = "'Outfit', sans-serif";
const serif = "'DM Serif Display', Georgia, serif";

const TABS = [
  { key: "celebrations", label: "Celebrations", icon: PartyPopper },
  { key: "brands", label: "Brands", icon: Store },
  { key: "reports", label: "Money & Reports", icon: Wallet },
  { key: "invoices", label: "Invoices", icon: FileText },
];

function Badge({ children, color = "#555", bg = "rgba(0,0,0,0.06)" }) {
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color, background: bg, padding: "3px 9px", borderRadius: 100, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function Card({ children }) {
  return (
    <div style={{ background: "#fff", border: "1.5px solid rgba(22,40,31,0.1)", borderRadius: 14, padding: 16 }}>
      {children}
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 16px", color: "rgba(22,40,31,0.45)", fontSize: 14 }}>
      {children}
    </div>
  );
}

function StatTile({ label, value }) {
  return (
    <div style={{ background: "#fff", border: `2px solid ${ACCENT}`, borderRadius: 16, padding: "16px 18px", minHeight: 96, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <span style={{ fontSize: 12.5, fontWeight: 600, color: "rgba(22,40,31,0.55)" }}>{label}</span>
      <span style={{ fontSize: 26, fontWeight: 800, color: ACCENT }}>{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Celebrations tab — tagged upcoming/ongoing/completed/no-brand-allotted cards,
// with manual "find matches → allocate" and collaboration status control.
// ---------------------------------------------------------------------------

function getCelebrationTag(c) {
  if (!c.allocatedProduct) return "unallocated";
  const today = new Date().toISOString().slice(0, 10);
  if (c.date < today) return "completed";
  if (c.date === today) return "ongoing";
  return "upcoming";
}

const TAG_META = {
  unallocated: { label: "No Brand Allotted", color: "#9A3B12", bg: "rgba(154,59,18,0.1)" },
  upcoming: { label: "Upcoming", color: "#1D4ED8", bg: "rgba(29,78,216,0.1)" },
  ongoing: { label: "Ongoing", color: "#15803D", bg: "rgba(21,128,61,0.1)" },
  completed: { label: "Completed", color: "#555", bg: "rgba(0,0,0,0.07)" },
};

const COLLAB_STATUSES = ["allocated", "confirmed", "delivered", "completed", "cancelled"];

function CelebrationsTab({ token }) {
  const [celebrations, setCelebrations] = useState([]);
  const [collabByCelebration, setCollabByCelebration] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [matchesFor, setMatchesFor] = useState(null);
  const [matches, setMatches] = useState([]);
  const [matchLoading, setMatchLoading] = useState(false);
  const [allocatingId, setAllocatingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [celebRes, collabRes] = await Promise.all([
        listCelebrations(token, { limit: 100 }),
        listCollaborations(token, { limit: 200 }),
      ]);
      setCelebrations(celebRes.celebrations || []);
      const map = {};
      for (const c of collabRes.collaborations || []) map[c.celebrationId?._id || c.celebrationId] = c;
      setCollabByCelebration(map);
    } catch {
      /* best-effort — empty state covers this */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const findMatches = async (id) => {
    setMatchesFor(id);
    setMatchLoading(true);
    try {
      const res = await getCelebrationMatches(token, id);
      setMatches(res.matches || []);
    } catch {
      setMatches([]);
    } finally {
      setMatchLoading(false);
    }
  };

  const allocate = async (celebrationId, productId) => {
    setAllocatingId(productId);
    try {
      await allocateProductToCelebration(token, celebrationId, productId);
      setMatchesFor(null);
      await load();
    } catch (err) {
      alert(err.message || "Failed to allocate product");
    } finally {
      setAllocatingId(null);
    }
  };

  const changeCollabStatus = async (collabId, celebrationId, status) => {
    try {
      await updateCollaborationStatus(token, collabId, status);
      await load();
    } catch (err) {
      alert(err.message || "Failed to update status");
    }
  };

  const filtered = filter === "all" ? celebrations : celebrations.filter((c) => getCelebrationTag(c) === filter);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {["all", "upcoming", "ongoing", "completed", "unallocated"].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ fontSize: 12.5, fontWeight: 700, padding: "7px 14px", borderRadius: 100, cursor: "pointer", fontFamily: font,
              border: `1.5px solid ${filter === f ? "transparent" : "rgba(22,40,31,0.18)"}`,
              background: filter === f ? ACCENT : "#fff", color: filter === f ? "#fff" : "#333" }}>
            {f === "all" ? "All" : f === "unallocated" ? "No Brand Allotted" : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading ? <EmptyState>Loading celebrations…</EmptyState> : filtered.length === 0 ? (
        <EmptyState>No celebration listings {filter !== "all" ? "match this filter" : "yet"}.</EmptyState>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 14 }}>
          {filtered.map((c) => {
            const tag = TAG_META[getCelebrationTag(c)];
            const collab = collabByCelebration[c._id];
            return (
              <Card key={c._id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <p style={{ fontFamily: serif, fontSize: 17, margin: "0 0 2px", color: "#16281F" }}>{c.title || c.occasionName || c.occasion}</p>
                    <p style={{ fontSize: 12, color: "rgba(22,40,31,0.55)", margin: 0 }}>{c.date} · {c.city} · {c.guestCount} guests</p>
                  </div>
                  <Badge color={tag.color} bg={tag.bg}>{tag.label}</Badge>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
                  <Badge>Ref {c.reference}</Badge>
                  <Badge>{c.status}</Badge>
                </div>

                <p style={{ fontSize: 12, color: "rgba(22,40,31,0.6)", margin: "0 0 10px" }}>
                  Host: {c.hostName} · {c.hostPhone}{c.hostEmail ? ` · ${c.hostEmail}` : ""}
                </p>

                {c.allocatedProduct ? (
                  <div style={{ background: "rgba(31,111,92,0.06)", borderRadius: 10, padding: "8px 10px" }}>
                    <p style={{ fontSize: 12.5, fontWeight: 700, color: ACCENT, margin: "0 0 6px" }}>Allocated: {c.allocatedProduct.productName} by {c.allocatedProduct.brandId?.brandName}</p>
                    {collab && (
                      <select value={collab.status} onChange={(e) => changeCollabStatus(collab._id, c._id, e.target.value)}
                        style={{ fontSize: 12, padding: "5px 8px", borderRadius: 7, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }}>
                        {COLLAB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    )}
                  </div>
                ) : (
                  <button onClick={() => findMatches(c._id)}
                    style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, padding: "7px 13px", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "none", background: ACCENT, color: "#fff" }}>
                    <Sparkles size={13} /> Find Matches
                  </button>
                )}

                {matchesFor === c._id && (
                  <div style={{ marginTop: 10, borderTop: "1px solid rgba(22,40,31,0.08)", paddingTop: 10 }}>
                    {matchLoading ? (
                      <p style={{ fontSize: 12, color: "rgba(22,40,31,0.5)" }}>Scanning verified brands…</p>
                    ) : matches.length === 0 ? (
                      <p style={{ fontSize: 12, color: "rgba(22,40,31,0.5)" }}>No verified product currently matches this celebration's city/category/occasion/guest count.</p>
                    ) : (
                      matches.map(({ brand, product, score }) => (
                        <div key={product._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid rgba(22,40,31,0.05)" }}>
                          <div>
                            <p style={{ fontSize: 12.5, fontWeight: 700, margin: 0 }}>{product.productName} <span style={{ fontWeight: 500, color: "rgba(22,40,31,0.5)" }}>— {brand.brandName}</span></p>
                            <p style={{ fontSize: 11, color: "rgba(22,40,31,0.5)", margin: 0 }}>{brand.businessCity} · score {score}</p>
                          </div>
                          <button onClick={() => allocate(c._id, product._id)} disabled={allocatingId === product._id}
                            style={{ fontSize: 11.5, fontWeight: 700, padding: "5px 11px", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "none", background: ACCENT_LIGHT, color: "#fff" }}>
                            {allocatingId === product._id ? "Allocating…" : "Allocate"}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Brands tab — review/verify/reject cards with per-brand stats.
// ---------------------------------------------------------------------------

const BRAND_STATUS_META = {
  pending: { color: "#9A3B12", bg: "rgba(154,59,18,0.1)" },
  verified: { color: "#15803D", bg: "rgba(21,128,61,0.1)" },
  rejected: { color: "#B91C1C", bg: "rgba(185,28,28,0.1)" },
};

function ProductCard({ product, savingId, onSetStatus }) {
  const meta = BRAND_STATUS_META[product.status] || BRAND_STATUS_META.pending;
  return (
    <div style={{ background: "rgba(31,111,92,0.04)", border: "1px solid rgba(22,40,31,0.08)", borderRadius: 10, padding: "10px 12px", marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <p style={{ fontSize: 13, fontWeight: 700, margin: 0, color: "#16281F" }}>{product.productName}</p>
        <Badge color={meta.color} bg={meta.bg}>{product.status}</Badge>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, margin: "6px 0" }}>
        {(product.productCategories || []).map((cat) => <Badge key={cat}>{cat}</Badge>)}
        {(product.guestRanges || []).map((g) => <Badge key={g} color={ACCENT} bg="rgba(31,111,92,0.08)">{g}</Badge>)}
        {product.worksForGetTogether && <Badge color={ACCENT} bg="rgba(31,111,92,0.08)">Get-togethers OK</Badge>}
      </div>
      {product.status === "pending" && (
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <button onClick={() => onSetStatus(product._id, "verified")} disabled={savingId === product._id}
            style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 11.5, fontWeight: 700, padding: "6px 0", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "none", background: "#15803D", color: "#fff" }}>
            <Check size={12} /> Verify
          </button>
          <button onClick={() => onSetStatus(product._id, "rejected")} disabled={savingId === product._id}
            style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 11.5, fontWeight: 700, padding: "6px 0", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "1.5px solid #B91C1C", background: "#fff", color: "#B91C1C" }}>
            <X size={12} /> Reject
          </button>
        </div>
      )}
    </div>
  );
}

function BrandsTab({ token }) {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [notes, setNotes] = useState({});
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listBrands(token, { limit: 100 });
      setBrands(res.brands || []);
    } catch {
      /* best-effort */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    setSavingId(id);
    try {
      await updateBrandStatus(token, id, status, notes[id]);
      await load();
    } catch (err) {
      alert(err.message || "Failed to update brand status");
    } finally {
      setSavingId(null);
    }
  };

  const setProductStatus = async (productId, status) => {
    setSavingId(productId);
    try {
      await updateProductStatus(token, productId, status);
      await load();
    } catch (err) {
      alert(err.message || "Failed to update product status");
    } finally {
      setSavingId(null);
    }
  };

  const filtered = filter === "all" ? brands : brands.filter((b) => b.status === filter);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {["all", "pending", "verified", "rejected"].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ fontSize: 12.5, fontWeight: 700, padding: "7px 14px", borderRadius: 100, cursor: "pointer", fontFamily: font,
              border: `1.5px solid ${filter === f ? "transparent" : "rgba(22,40,31,0.18)"}`,
              background: filter === f ? ACCENT : "#fff", color: filter === f ? "#fff" : "#333" }}>
            {f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading ? <EmptyState>Loading brand registrations…</EmptyState> : filtered.length === 0 ? (
        <EmptyState>No brand registrations {filter !== "all" ? "match this filter" : "yet"}.</EmptyState>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 14 }}>
          {filtered.map((b) => {
            const meta = BRAND_STATUS_META[b.status] || BRAND_STATUS_META.pending;
            return (
              <Card key={b._id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <p style={{ fontFamily: serif, fontSize: 17, margin: "0 0 2px", color: "#16281F" }}>{b.brandName}</p>
                    <p style={{ fontSize: 12, color: "rgba(22,40,31,0.55)", margin: 0 }}>{b.businessCity} · {(b.products || []).length} product{(b.products || []).length === 1 ? "" : "s"}</p>
                  </div>
                  <Badge color={meta.color} bg={meta.bg}>{b.status}</Badge>
                </div>

                <p style={{ fontSize: 12, color: "rgba(22,40,31,0.6)", margin: "10px 0" }}>
                  {b.contactPerson ? `${b.contactPerson} · ` : ""}{b.businessEmail} · {b.phone}
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
                  <div style={{ background: "rgba(31,111,92,0.06)", borderRadius: 8, padding: "6px 8px" }}>
                    <p style={{ fontSize: 10.5, color: "rgba(22,40,31,0.5)", margin: 0 }}>Total events</p>
                    <p style={{ fontSize: 15, fontWeight: 800, color: ACCENT, margin: 0 }}>{b.stats?.totalCollaborations ?? 0}</p>
                  </div>
                  <div style={{ background: "rgba(31,111,92,0.06)", borderRadius: 8, padding: "6px 8px" }}>
                    <p style={{ fontSize: 10.5, color: "rgba(22,40,31,0.5)", margin: 0 }}>Completed</p>
                    <p style={{ fontSize: 15, fontWeight: 800, color: ACCENT, margin: 0 }}>{b.stats?.completedCollaborations ?? 0}</p>
                  </div>
                  <div style={{ background: "rgba(31,111,92,0.06)", borderRadius: 8, padding: "6px 8px" }}>
                    <p style={{ fontSize: 10.5, color: "rgba(22,40,31,0.5)", margin: 0 }}>Invoiced</p>
                    <p style={{ fontSize: 15, fontWeight: 800, color: ACCENT, margin: 0 }}>₹{b.stats?.totalInvoiced ?? 0}</p>
                  </div>
                  <div style={{ background: "rgba(31,111,92,0.06)", borderRadius: 8, padding: "6px 8px" }}>
                    <p style={{ fontSize: 10.5, color: "rgba(22,40,31,0.5)", margin: 0 }}>Paid</p>
                    <p style={{ fontSize: 15, fontWeight: 800, color: ACCENT, margin: 0 }}>₹{b.stats?.totalPaid ?? 0}</p>
                  </div>
                </div>

                {(b.products || []).length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(22,40,31,0.5)", textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 8px" }}>Products</p>
                    {b.products.map((product) => (
                      <ProductCard key={product._id} product={product} savingId={savingId} onSetStatus={setProductStatus} />
                    ))}
                  </div>
                )}

                {b.status === "pending" && (
                  <>
                    <input placeholder="Note (optional)" value={notes[b._id] || ""} onChange={(e) => setNotes((n) => ({ ...n, [b._id]: e.target.value }))}
                      style={{ width: "100%", fontSize: 12, padding: "7px 9px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.15)", marginBottom: 8, boxSizing: "border-box", fontFamily: font }} />
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => setStatus(b._id, "verified")} disabled={savingId === b._id}
                        style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 12.5, fontWeight: 700, padding: "7px 0", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "none", background: "#15803D", color: "#fff" }}>
                        <Check size={13} /> Verify
                      </button>
                      <button onClick={() => setStatus(b._id, "rejected")} disabled={savingId === b._id}
                        style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 12.5, fontWeight: 700, padding: "7px 0", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "1.5px solid #B91C1C", background: "#fff", color: "#B91C1C" }}>
                        <X size={13} /> Reject
                      </button>
                    </div>
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Money & Reports tab
// ---------------------------------------------------------------------------

function ReportsTab({ token }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { setSummary(await getReportsSummary(token)); } catch { setSummary(null); }
      finally { setLoading(false); }
    })();
  }, [token]);

  if (loading) return <EmptyState>Loading report…</EmptyState>;
  if (!summary) return <EmptyState>Couldn't load the report. Try reopening this tab.</EmptyState>;

  const categoryEntries = Object.entries(summary.productsByCategory || {}).sort((a, b) => b[1] - a[1]);
  const maxCategory = categoryEntries.length ? categoryEntries[0][1] : 1;

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, marginBottom: 24 }}>
        <StatTile label="Total Events" value={summary.totalEvents} />
        <StatTile label="Upcoming Events" value={summary.upcomingEvents} />
        <StatTile label="Total Brands" value={summary.totalBrands} />
        <StatTile label="Total Products" value={summary.totalProducts} />
        <StatTile label="Total Collaborations" value={summary.totalCollaborations} />
        <StatTile label="Completed Collaborations" value={summary.completedCollaborations} />
        <StatTile label="Total Earnings" value={`₹${summary.totalEarnings.toLocaleString("en-IN")}`} />
        <StatTile label="Total Invoiced" value={`₹${summary.totalInvoiced.toLocaleString("en-IN")}`} />
      </div>

      <Card>
        <p style={{ fontFamily: serif, fontSize: 16, margin: "0 0 12px", color: "#16281F" }}>Verified products by category</p>
        {categoryEntries.length === 0 ? (
          <EmptyState>No verified products yet.</EmptyState>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {categoryEntries.map(([cat, count]) => (
              <div key={cat} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 12, width: 170, flexShrink: 0, color: "#16281F" }}>{cat}</span>
                <div style={{ flex: 1, background: "rgba(22,40,31,0.06)", borderRadius: 6, height: 10, overflow: "hidden" }}>
                  <div style={{ width: `${(count / maxCategory) * 100}%`, background: ACCENT, height: "100%" }} />
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, width: 24, textAlign: "right", color: ACCENT }}>{count}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Invoices tab
// ---------------------------------------------------------------------------

const INVOICE_STATUSES = ["draft", "sent", "paid", "overdue", "cancelled"];

function InvoicesTab({ token }) {
  const [invoices, setInvoices] = useState([]);
  const [brands, setBrands] = useState([]);
  const [celebrations, setCelebrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ brandId: "", celebrationId: "", description: "", amount: "", dueDate: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listInvoices(token, { limit: 100 });
      setInvoices(res.invoices || []);
    } catch {
      /* best-effort */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const openForm = async () => {
    setShowForm(true);
    try {
      const [brandsRes, celebRes] = await Promise.all([
        listBrands(token, { status: "verified", limit: 200 }),
        listCelebrations(token, { limit: 200 }),
      ]);
      setBrands(brandsRes.brands || []);
      setCelebrations(celebRes.celebrations || []);
    } catch {
      /* dropdowns just stay empty */
    }
  };

  const submit = async () => {
    if (!form.brandId || !form.amount) return;
    setSaving(true);
    try {
      await createInvoice(token, { ...form, celebrationId: form.celebrationId || undefined, amount: Number(form.amount) });
      setShowForm(false);
      setForm({ brandId: "", celebrationId: "", description: "", amount: "", dueDate: "", notes: "" });
      await load();
    } catch (err) {
      alert(err.message || "Failed to create invoice");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (id, status) => {
    try {
      await updateInvoice(token, id, { status });
      await load();
    } catch (err) {
      alert(err.message || "Failed to update invoice");
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button onClick={openForm}
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, padding: "8px 15px", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "none", background: ACCENT, color: "#fff" }}>
          <Plus size={14} /> New Invoice
        </button>
      </div>

      {showForm && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <p style={{ fontFamily: serif, fontSize: 16, margin: 0, color: "#16281F" }}>New invoice</p>
            <button onClick={() => setShowForm(false)} style={{ background: "none", border: "none", cursor: "pointer" }}><X size={16} /></button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <select value={form.brandId} onChange={(e) => setForm((f) => ({ ...f, brandId: e.target.value }))}
              style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }}>
              <option value="">Select brand *</option>
              {brands.map((b) => <option key={b._id} value={b._id}>{b.brandName}</option>)}
            </select>
            <select value={form.celebrationId} onChange={(e) => setForm((f) => ({ ...f, celebrationId: e.target.value }))}
              style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }}>
              <option value="">Related celebration (optional)</option>
              {celebrations.map((c) => <option key={c._id} value={c._id}>{c.title || c.occasionName} — {c.date}</option>)}
            </select>
            <input placeholder="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }} />
            <input type="number" min="0" placeholder="Amount (₹) *" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }} />
            <input type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }} />
            <input placeholder="Notes" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }} />
          </div>
          <button onClick={submit} disabled={!form.brandId || !form.amount || saving}
            style={{ marginTop: 12, fontSize: 12.5, fontWeight: 700, padding: "9px 18px", borderRadius: 100, cursor: "pointer", fontFamily: font, border: "none", background: ACCENT, color: "#fff", opacity: (!form.brandId || !form.amount) ? 0.5 : 1 }}>
            {saving ? "Creating…" : "Create Invoice"}
          </button>
        </Card>
      )}

      <div style={{ marginTop: showForm ? 16 : 0 }}>
        {loading ? <EmptyState>Loading invoices…</EmptyState> : invoices.length === 0 ? (
          <EmptyState>No invoices yet. Create one once a collaboration needs billing.</EmptyState>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {invoices.map((inv) => (
              <Card key={inv._id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <p style={{ fontSize: 13.5, fontWeight: 700, margin: "0 0 2px", color: "#16281F" }}>{inv.invoiceNumber} · {inv.brandId?.brandName || "—"}</p>
                    <p style={{ fontSize: 12, color: "rgba(22,40,31,0.55)", margin: 0 }}>
                      {inv.celebrationId ? `${inv.celebrationId.title || inv.celebrationId.occasionName} · ` : ""}
                      ₹{inv.amount.toLocaleString("en-IN")}{inv.dueDate ? ` · due ${new Date(inv.dueDate).toISOString().slice(0, 10)}` : ""}
                    </p>
                    {inv.description && <p style={{ fontSize: 11.5, color: "rgba(22,40,31,0.45)", margin: "2px 0 0" }}>{inv.description}</p>}
                  </div>
                  <select value={inv.status} onChange={(e) => changeStatus(inv._id, e.target.value)}
                    style={{ fontSize: 12, padding: "6px 9px", borderRadius: 8, border: "1px solid rgba(22,40,31,0.18)", fontFamily: font }}>
                    {INVOICE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel shell
// ---------------------------------------------------------------------------

export default function BrandConnectAdminPanel({ token, onBack }) {
  const [tab, setTab] = useState("celebrations");

  return (
    <div className="flex flex-col h-screen" style={{ fontFamily: font }}>
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b-2" style={{ borderColor: ACCENT }}>
        <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold" style={{ color: ACCENT, background: "none", border: "none", cursor: "pointer" }}>
          <ArrowLeft size={18} /> Back to Admin Dashboard
        </button>
        <span style={{ fontFamily: serif, fontSize: 18, color: "#16281F" }}>Tendr Brand Connect — Admin</span>
      </div>

      <div className="flex gap-1 px-4 pt-3 bg-white border-b border-gray-200 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              style={{
                display: "flex", alignItems: "center", gap: 6, padding: "9px 16px", borderRadius: "10px 10px 0 0",
                fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", cursor: "pointer", border: "none", fontFamily: font,
                background: tab === t.key ? ACCENT : "transparent", color: tab === t.key ? "#fff" : "#555",
              }}>
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6" style={{ background: "#F6F8F7" }}>
        {tab === "celebrations" && <CelebrationsTab token={token} />}
        {tab === "brands" && <BrandsTab token={token} />}
        {tab === "reports" && <ReportsTab token={token} />}
        {tab === "invoices" && <InvoicesTab token={token} />}
      </div>
    </div>
  );
}
