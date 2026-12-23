import { useState, useEffect, useRef, Fragment } from "react";
import { Helmet } from "react-helmet-async";
import { selectCartItems, selectCartTotal } from "../../redux/giftHamperCartSlice";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import HamburgerNav from "../../components/HamburgerNav";
import tendrLogoImg from "../../assets/logos/tendr-logo-secondary.png";
import tendrLogo from "../../assets/logos/tendr.png";
import BasicSpeedDial from "../../components/BasicSpeedDial";
import Footer from "../../components/Footer";
import { Button, Badge, EmptyState } from "../../components/ui";
import { resetEventPlanning, setMultipleFormData, setBookingType, setCategoryBudgets } from "../../redux/eventPlanningSlice";
import { setFinalisedVendor } from "../../redux/listingFiltersSlice";
import { DISCOUNT_PERCENT } from "../../utils/referral";
import { useMyReferralCode } from "../../hooks/useMyReferralCode";
import { useChatOverlay } from "../../context/ChatContext";
import { useBookVendors } from "../../context/BookVendorsContext";
import { generateInvoicePDF, generateEventDetailsPDF, generateTimelinePDF, generateInvitationPDF } from "../../utils/pdfGenerator";
import PageTour from "../../components/PageTour";
import DashboardAssistant, { CUSTOMER_TOUR_STEPS } from "../../components/DashboardAssistant";
import { X, Target, Users, Repeat, Search, Sparkles, MapPin, Palette, Camera, Check, MessageCircle, Gift, ClipboardList, Pencil, Calendar, PartyPopper, Pin, Trash2, IndianRupee, Tag, ListChecks, Receipt, Mail, Handshake, Star, Hourglass, UtensilsCrossed, Flower2, Music2 } from "lucide-react";

const BASE_URL = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";

const TABS = ["All", "In Progress", "Finalised", "Completed", "Not Completed", "Chats", "Gift Hampers", "Party Hub", "Guest List"];

// Same 4-way split as the admin dashboard's Bookings tab — computed live from status +
// whether the event date has passed, not a stored/manual state:
//   not paid + date not passed  -> In Progress
//   paid      + date not passed -> Finalised
//   paid      + date passed     -> Completed
//   not paid  + date passed     -> Not Completed
const statusMap = {
  "In Progress":  ["submitted", "draft"],
  Finalised:      ["in_progress"],
  Completed:      ["completed"],
  "Not Completed": ["cancelled"],
};

const statusBadge = (status) => {
  const map = {
    submitted:   { bg: "#fffbeb", color: "#b45309", border: "#fde68a", label: "Planning in Progress" },
    draft:       { bg: "#fffbeb", color: "#b45309", border: "#fde68a", label: "Planning in Progress" },
    in_progress: { bg: "#eff6ff", color: "#0369a1", border: "#bfdbfe", label: "Confirmed — Upcoming" },
    completed:   { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0", label: "Completed" },
    cancelled:   { bg: "#fff5f5", color: "#c0392b", border: "#fca5a5", label: "Cancelled" },
  };
  const s = map[status] || map.submitted;
  return (
    <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 100,
      background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      {s.label}
    </span>
  );
};

export default function CustomerDashboard() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const dispatch  = useDispatch();
  const { openBookVendors } = useBookVendors();
  const { user, token } = useSelector((s) => s.auth);
  const { openVendorChat, openExistingChat } = useChatOverlay();
  const finalisedVendors = useSelector((s) => s.listingFilters.finalisedVendors || {});
  const ghCartItems = useSelector(selectCartItems);
  const ghCartTotal = useSelector(selectCartTotal);
  const finalisedCount = Object.keys(finalisedVendors).length;
  // Event planning form data from Redux — used to show "planning in progress" card
  const formData = useSelector((s) => s.eventPlanning.formData || {});
  const selectedServices = useSelector((s) => s.eventPlanning.selectedVendors || []);
  const bookingType = useSelector((s) => s.eventPlanning.bookingType);

  // Remove an event plan from dashboard
  const [removingPlan, setRemovingPlan] = useState(null);
  const handleRemovePlan = async (planId) => {
    if (!window.confirm("Remove this event from your dashboard?")) return;
    setRemovingPlan(planId);
    try {
      await fetch(`${BASE_URL}/event-plans/${planId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
    } catch {}
    setPlans(prev => prev.filter(p => p._id !== planId));
    setRemovingPlan(null);
  };

  // Delete a chat request/conversation permanently
  const [deletingChat, setDeletingChat] = useState(null); // conversationId being deleted
  const handleDeleteChat = async (convoId) => {
    if (!window.confirm("Delete this chat request? This cannot be undone.")) return;
    setDeletingChat(convoId);
    try {
      const res = await fetch(`${BASE_URL}/conversations/${convoId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      if (res.ok) {
        // Remove from local state immediately
        setConversations(prev => prev.filter(c => c._id !== convoId));
      }
    } catch {}
    setDeletingChat(null);
  };

  const submitCancel = async (planId) => {
    const s = cancelState[planId];
    setCancelState(prev => ({ ...prev, [planId]: { ...prev[planId], submitting: true } }));
    try {
      const res = await fetch(`${BASE_URL}/event-plans/${planId}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        credentials: "include",
        body: JSON.stringify({ reason: s?.reason?.trim() || "Cancelled by customer" }),
      });
      if (res.ok) {
        setPlans(prev => prev.map(p => p._id === planId ? { ...p, status: "cancelled" } : p));
        setCancelState(prev => ({ ...prev, [planId]: { open: false, done: true, submitting: false } }));
      }
    } catch {
      setCancelState(prev => ({ ...prev, [planId]: { ...prev[planId], submitting: false } }));
    }
  };

  const handleRebook = (plan) => {
    dispatch(resetEventPlanning());
    dispatch(setMultipleFormData({
      eventType: plan.eventType || "",
      guests:    plan.guests    || "",
      location:  plan.location  || "",
      token,
    }));
    if (plan.categoryBudgets && Object.keys(plan.categoryBudgets).length > 0) {
      dispatch(setCategoryBudgets(plan.categoryBudgets));
    }
    dispatch(setBookingType(plan.bookingType || "you-do-it"));
    openBookVendors();
  };

  const [tourKey, setTourKey] = useState(0); // increment to force-restart the tour
  const [changeReqState, setChangeReqState] = useState({}); // { [planId]: { open, message, submitting, done } }
  const [cancelState, setCancelState] = useState({}); // { [planId]: { open, reason, submitting, done } }
  const [expandedPinned, setExpandedPinned] = useState({}); // { [planId]: bool }
  const [planChecklists, setPlanChecklists] = useState(() => { try { return JSON.parse(localStorage.getItem("tendr_event_checklists") || "{}"); } catch { return {}; } });

  const toggleChecklistItem = (planId, item) => {
    setPlanChecklists(prev => {
      const updated = { ...prev, [planId]: { ...(prev[planId] || {}), [item]: !(prev[planId]?.[item]) } };
      try { localStorage.setItem("tendr_event_checklists", JSON.stringify(updated)); } catch {}
      return updated;
    });
  };

  const EVENT_CHECKLISTS = {
    "Birthday":       ["Send invites to guests", "Order the cake", "Arrange return gifts", "Plan your outfit", "Confirm guest count", "Charge phone for photos", "Prepare cash for vendors"],
    "1st Birthday":   ["Send invites", "Order the cake", "Plan decor theme", "Arrange return gifts for kids", "Confirm guest count", "Charge phone for photos"],
    "Anniversary":    ["Plan a surprise element", "Order flowers or gifts", "Send invites", "Plan your outfit", "Book a special table/venue", "Charge phone for photos"],
    "Wedding":        ["Send invites", "Finalise menu with caterer", "Confirm venue layout", "Prepare vendor payments", "Arrange guest accommodation", "Plan bridal outfit & accessories", "Charge phone for photos"],
    "Engagement":     ["Send invites", "Plan outfit & jewellery", "Confirm ring arrangement", "Charge phone for photos"],
    "Baby Shower":    ["Send invites", "Plan games & activities", "Arrange return gifts", "Confirm guest count", "Charge phone for photos"],
    "Housewarming":   ["Send invites", "Plan pooja arrangements", "Confirm guest count", "Arrange return gifts", "Charge phone for photos"],
    "Festival":       ["Send invites", "Arrange festive decor", "Plan traditional outfit", "Confirm guest count", "Charge phone for photos"],
    "Get-together":   ["Send invites", "Plan food & drinks", "Confirm guest count", "Charge phone for photos"],
    "Graduation":     ["Send invites", "Order a cake", "Arrange flowers or gifts", "Plan outfit", "Charge phone for photos"],
    "Office Party":   ["Send team invites", "Plan activities/games", "Confirm headcount", "Arrange awards/tokens"],
    "Corporate Event":["Send invites to attendees", "Confirm AV & setup", "Finalise agenda", "Confirm catering headcount", "Prepare name badges"],
  };
  const SERVICE_CHECKLIST_EXTRAS = {
    "Caterer":      ["Finalise menu with caterer", "Confirm headcount with caterer 2 days before"],
    "Photographer": ["Share shot list with photographer", "Confirm photographer arrival time"],
    "Decorator":    ["Confirm setup time with decorator", "Share theme references with decorator"],
    "DJ Setup":     ["Share music playlist with DJ", "Confirm DJ setup time"],
  };
  const getChecklist = (plan) => {
    const base = EVENT_CHECKLISTS[plan.eventType] || ["Confirm guest count", "Send invites", "Prepare vendor payments", "Plan your outfit", "Charge phone for photos"];
    const extras = (plan.selectedServices || []).flatMap(s => SERVICE_CHECKLIST_EXTRAS[s] || []);
    return [...new Set([...base, ...extras])];
  };
  // Declared here (ahead of the referral-wallet effects below, which read it in their
  // dependency arrays) rather than further down with the other fetch-state hooks — those
  // deps arrays are evaluated synchronously during render, so referencing `plans` before
  // its own declaration ran was a real "Cannot access before initialization" crash.
  const [plans, setPlans] = useState([]);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(() => !sessionStorage.getItem("tendr_install_dismissed"));
  const [referralCopied, setReferralCopied] = useState(false);
  const [referralModalOpen, setReferralModalOpen] = useState(false);
  const [referralWallet, setReferralWallet] = useState(null); // { balance, tier, tierAnswered, earnings } — tier comes from the Event Intelligence Challenge
  const myReferralCode = useMyReferralCode(); // { code, formatted, validUntil, usageCount, loading } — rotates every 30 days, see the hook

  // Referral wallet withdrawal
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawUpi, setWithdrawUpi] = useState("");
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState("");
  const [payouts, setPayouts] = useState(null); // null = not loaded yet

  const loadPayouts = () => {
    if (!token) return;
    fetch(`${BASE_URL}/referrals/withdrawals`, { headers: { Authorization: `Bearer ${token}` }, credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setPayouts(d.payouts || []); })
      .catch(() => {});
  };

  // Referral wallet — the card shows for every signed-up customer now, so fetch as soon
  // as we know who they are rather than waiting on a paid booking.
  useEffect(() => {
    if (!token || !user?._id || referralWallet) return;
    fetch(`${BASE_URL}/referrals/wallet`, { headers: { Authorization: `Bearer ${token}` }, credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setReferralWallet(d); })
      .catch(() => {});
  }, [token, user?._id, referralWallet]);

  // My Parties — House Party Hub events this user has hosted while logged in
  const [myParties, setMyParties] = useState(null); // null = not loaded yet, [] = loaded, none
  useEffect(() => {
    if (!token || !user?._id || myParties !== null) return;
    fetch(`${BASE_URL}/parties`, { headers: { Authorization: `Bearer ${token}` }, credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setMyParties(d.parties || []); })
      .catch(() => {});
  }, [token, user?._id, myParties]);

  // Guest List tab — resolves each party's linked invite (full RSVPs, incl. phone —
  // this call is authed and gated server-side by hostId === req.consumer._id, see
  // GET /parties/:id in routes/party.js) once the party list above has loaded.
  const [myInvites, setMyInvites] = useState(null); // null = not loaded yet, [] = loaded, none
  useEffect(() => {
    if (!token || !myParties || myInvites !== null) return;
    const withInvites = myParties.filter(p => p.inviteId);
    if (withInvites.length === 0) { setMyInvites([]); return; }
    Promise.all(withInvites.map(p =>
      fetch(`${BASE_URL}/parties/${p._id}`, { headers: { Authorization: `Bearer ${token}` }, credentials: "include" })
        .then(r => r.ok ? r.json() : null)
        .catch(() => null)
    )).then(results => {
      setMyInvites(results.filter(r => r?.invite).map(r => r.invite));
    });
  }, [token, myParties, myInvites]);

  // Coming back from a login redirect (e.g. "Refer & Earn" when logged out) —
  // scroll to the referral section once its data-dependent card has mounted.
  useEffect(() => {
    if (location.hash !== "#refer-earn") return;
    const t = setTimeout(() => {
      document.getElementById("refer-earn")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 400);
    return () => clearTimeout(t);
  }, [location.hash, plans]);

  const openChangeReq = (planId) =>
    setChangeReqState(prev => ({ ...prev, [planId]: { open: true, message: "", submitting: false, done: false } }));

  const submitChangeReq = async (planId) => {
    const s = changeReqState[planId];
    if (!s?.message?.trim()) return;
    setChangeReqState(prev => ({ ...prev, [planId]: { ...prev[planId], submitting: true } }));
    try {
      const res = await fetch(`${BASE_URL}/event-plans/${planId}/change-request`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        credentials: "include",
        body: JSON.stringify({ message: s.message.trim() }),
      });
      if (res.ok) {
        setChangeReqState(prev => ({ ...prev, [planId]: { open: true, message: s.message, submitting: false, done: true } }));
        setPlans(prev => prev.map(p => p._id === planId ? { ...p, changeRequest: { hasRequest: true, message: s.message, status: "pending" } } : p));
      }
    } catch {
      setChangeReqState(prev => ({ ...prev, [planId]: { ...prev[planId], submitting: false } }));
    }
  };

  // ── Past Event Photos ────────────────────────────────────────────────────
  const [eventPhotoAlbums, setEventPhotoAlbums]   = useState([]);
  const [photoAlbumOpen, setPhotoAlbumOpen]       = useState(null); // album _id

  useEffect(() => {
    if (!token) return;
    fetch(`${BASE_URL}/event-photos/mine`, { headers:{ Authorization:`Bearer ${token}` }, credentials:'include' })
      .then(r => r.ok ? r.json() : { albums:[] })
      .then(d => setEventPhotoAlbums(Array.isArray(d.albums) ? d.albums : []))
      .catch(() => {});
  }, [token]);

  // ── Planned Events (My Upcoming Events) ──────────────────────────────────
  const [plannedEvents, setPlannedEvents]         = useState([]);
  const [showAddEvent, setShowAddEvent]           = useState(false);
  const [addingEvent, setAddingEvent]             = useState(false);
  const [newEvent, setNewEvent]                   = useState({ occasion:'', personName:'', date:'', guestCount:'', roughBudget:'' });
  const [showPastVendors, setShowPastVendors]     = useState(null); // stores the ev object when open
  const [bookNowOpen, setBookNowOpen]             = useState(null); // ev._id of open dropdown
  const [vendorQuickView, setVendorQuickView]     = useState(null); // full vendor object
  const [vendorQvLoading, setVendorQvLoading]     = useState(false);
  const [editingEvent, setEditingEvent]           = useState(null); // ev._id being edited
  const [editFields, setEditFields]               = useState({});

  useEffect(() => {
    if (!token) return;
    fetch(`${BASE_URL}/planned-events`, { headers:{ Authorization:`Bearer ${token}` }, credentials:'include' })
      .then(r => r.ok ? r.json() : { events:[] })
      .then(d => setPlannedEvents(Array.isArray(d.events) ? d.events : []))
      .catch(() => {});
  }, [token]);

  const handleAddPlannedEvent = async () => {
    if (!newEvent.occasion || !newEvent.date) return;
    setAddingEvent(true);
    try {
      const res  = await fetch(`${BASE_URL}/planned-events`, {
        method: 'POST',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
        credentials: 'include',
        body: JSON.stringify(newEvent),
      });
      const data = await res.json();
      if (data.event) {
        setPlannedEvents(prev => [...prev, data.event].sort((a,b) => a.date.localeCompare(b.date)));
        setNewEvent({ occasion:'', personName:'', date:'', guestCount:'', roughBudget:'' });
        setShowAddEvent(false);
      }
    } catch {}
    setAddingEvent(false);
  };

  const handleDeletePlannedEvent = async (id) => {
    setPlannedEvents(prev => prev.filter(e => e._id !== id));
    await fetch(`${BASE_URL}/planned-events/${id}`, {
      method:'DELETE', headers:{ Authorization:`Bearer ${token}` }, credentials:'include'
    }).catch(() => {});
  };

  const handleEditPlannedEvent = async (id) => {
    try {
      const res = await fetch(`${BASE_URL}/planned-events/${id}`, {
        method:'PATCH',
        headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
        credentials:'include',
        body: JSON.stringify(editFields),
      });
      const data = await res.json();
      if (data.event) {
        setPlannedEvents(prev => prev.map(e => e._id === id ? data.event : e).sort((a,b) => a.date.localeCompare(b.date)));
      } else {
        setPlannedEvents(prev => prev.map(e => e._id === id ? {...e, ...editFields} : e).sort((a,b) => a.date.localeCompare(b.date)));
      }
    } catch {
      setPlannedEvents(prev => prev.map(e => e._id === id ? {...e, ...editFields} : e));
    }
    setEditingEvent(null);
    setEditFields({});
  };

  const daysUntil = (dateStr) => {
    const eventDate = new Date(dateStr.slice(0,10) + "T00:00:00");
    const today = new Date(); today.setHours(0,0,0,0);
    return Math.round((eventDate - today) / 86_400_000);
  };

  const openVendorQV = async (vendorId) => {
    setShowPastVendors(false);
    setVendorQvLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/vendors/${vendorId}`, { credentials: 'include' });
      const data = await res.json();
      setVendorQuickView(data.vendor || data);
    } catch {}
    setVendorQvLoading(false);
  };

  const OCCASION_OPTIONS = [
    'Birthday','Anniversary','Baby Shower','House Party','Housewarming','Get Together','Kitty Party','Naming Ceremony','Farewell','College Fest',
    'Office Party','Annual Day / Annual Party','Team Outing','Product Launch','Awards Night','Client Party / Client Dinner',
    'New Year Party','Team Building Event','Town Hall','Office Farewell',
    'Diwali','Holi','Raksha Bandhan','Other',
  ];

  const OCC_HUB_MAP = {
    'Birthday':'/birthday-hub','Anniversary':'/anniversary-hub','Baby Shower':'/baby-shower-hub',
    'House Party':'/get-together-hub','Housewarming':'/housewarming-hub','Get Together':'/get-together-hub',
    'Kitty Party':'/kitty-party-hub','Naming Ceremony':'/naming-ceremony-hub','Graduation':'/graduation-hub',
    'Office Party':'/office-party-hub','Wedding':'/wedding-hub',
  };

  // ── End Planned Events state ──────────────────────────────────────────────

  const upcomingEventsRef = useRef(null);
  useEffect(() => {
    if (location.state?.scrollTo === 'upcoming-events' && upcomingEventsRef.current) {
      setTimeout(() => upcomingEventsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
    }
  }, [location.state]);

  const [activeTab, setActiveTab] = useState(() => {
    const tab = new URLSearchParams(location.search).get("tab");
    return TABS.includes(tab) ? tab : "All";
  });
  const [chatsLastViewed, setChatsLastViewed] = useState(() =>
    parseInt(localStorage.getItem("tendr:chatsLastViewed") || "0")
  );
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);
  const [ghOrders, setGhOrders] = useState([]);
  const [ghOrdersLoading, setGhOrdersLoading] = useState(false);
  const [cancellingGhOrder, setCancellingGhOrder] = useState(null);

  // Redirect if not logged in
  useEffect(() => {
    if (!token) navigate("/login");
  }, [token, navigate]);

  // Fetch event plans — re-fetches on every mount so returning from payment
  // shows updated status (submitted → in_progress) immediately
  const fetchPlans = () => {
    if (!token) return;
    setLoading(true);
    fetch(`${BASE_URL}/event-plans`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => setPlans(Array.isArray(d.plans) ? d.plans : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPlans(); }, [token]);

  // Fetch placed gift hamper orders
  useEffect(() => {
    if (!token) return;
    setGhOrdersLoading(true);
    fetch(`${BASE_URL}/gift-hampers/my-orders`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    })
      .then(r => r.ok ? r.json() : { orders: [] })
      .then(d => setGhOrders(Array.isArray(d.orders) ? d.orders : []))
      .catch(() => {})
      .finally(() => setGhOrdersLoading(false));
  }, [token]);

  const cancelGhOrder = async (orderId) => {
    if (!window.confirm("Cancel this gift hamper order? We will process your refund manually.")) return;
    setCancellingGhOrder(orderId);
    try {
      const res = await fetch(`${BASE_URL}/gift-hampers/orders/${orderId}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      if (res.ok) setGhOrders(prev => prev.map(o => o._id === orderId ? { ...o, status: "cancelled" } : o));
      else alert("Couldn't cancel order. Please contact us.");
    } catch { alert("Something went wrong. Please try again."); }
    setCancellingGhOrder(null);
  };

  // When a paid plan is detected, clear form data so the customer gets a fresh start
  useEffect(() => {
    const hasPaid = plans.some(p => p.status === "in_progress" || p.status === "completed");
    if (hasPaid) {
      dispatch(resetEventPlanning());
      try { localStorage.removeItem("tendr_ep_session"); } catch {}
    }
  }, [plans]); // eslint-disable-line

  // Also re-fetch every 15 seconds to catch status changes from admin
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(fetchPlans, 15000);
    return () => clearInterval(interval);
  }, [token]);

  // Fetch conversations — always fetch individually for authoritative pinnedMessages
  // so pin AND unpin changes from admin appear within the next poll cycle
  const fetchConversations = async () => {
    if (!token) return;
    try {
      const r = await fetch(`${BASE_URL}/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      const d = await r.json();
      const convList = d.conversations || [];

      // Always fetch each conversation individually to get the current pinnedMessages
      // (do NOT skip if list already has them — list may be stale after an unpin)
      const enriched = await Promise.all(convList.map(async (c) => {
        try {
          const r2 = await fetch(`${BASE_URL}/conversations/${c._id}`, {
            headers: { Authorization: `Bearer ${token}` },
            credentials: "include",
          });
          if (!r2.ok) return c;
          const full = await r2.json();
          return {
            ...c,
            pinnedMessages: full.pinnedMessages ?? full.conversation?.pinnedMessages ?? [],
          };
        } catch { return c; }
      }));

      setConversations(enriched);
    } catch {}
  };

  // Fetch ongoing conversations on load
  useEffect(() => {
    if (!token) return;
    setLoadingChats(true);
    fetchConversations().finally(() => setLoadingChats(false));
  }, [token]);

  // Re-fetch every 20s so pin/unpin changes from admin appear automatically
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(fetchConversations, 20000);
    return () => clearInterval(interval);
  }, [token]);

  const todayStr = new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
  // In Progress: unpaid (submitted/draft) plans whose event date hasn't passed yet
  const isInProgress = (p) => statusMap["In Progress"].includes(p.status) && (!p.date || p.date >= todayStr);

  // A paid (in_progress-status) plan whose event date has already passed moves to Completed
  const isDatePassed = (p) => !!(p.date && p.date < todayStr);

  // submitted/draft plans whose date has passed — never got finalised before the event happened
  const isPastUnbooked = (p) => isDatePassed(p) && ["submitted", "draft"].includes(p.status);

  const filtered = activeTab === "All"
    ? plans
    : activeTab === "In Progress"
      ? plans.filter(isInProgress)
      : activeTab === "Finalised"
        ? plans.filter(p => p.status === "in_progress" && !isDatePassed(p))
        : activeTab === "Completed"
          ? plans.filter(p => p.status === "completed" || (p.status === "in_progress" && isDatePassed(p)))
          : activeTab === "Not Completed"
            ? plans.filter(p => p.status === "cancelled" || isPastUnbooked(p))
            : plans.filter((p) => statusMap[activeTab]?.includes(p.status));

  // Group in_progress tabs by the booking they belong to (same chat thread /
  // conversationId) so "Your Documents" renders once per booking instead of
  // once per tab — mirrors the admin side's one-booking-many-tabs model.
  const bookingKeyOf = (p) => p.conversationId ? String(p.conversationId) : String(p._id);
  const inProgressByBooking = {};
  plans.forEach(p => {
    if (p.status !== "in_progress") return;
    const key = bookingKeyOf(p);
    (inProgressByBooking[key] = inProgressByBooking[key] || []).push(p);
  });
  Object.values(inProgressByBooking).forEach(group => group.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));

  // A pending (not-yet-approved) chat request shouldn't vanish from the customer's own
  // view just because admin is slow to approve it — it previously used a flat 24hr timer
  // off the customer's OWN last message, so a slow admin response made the customer's
  // own request look like it had disappeared. Same two-tier rule as the admin dashboard's
  // own isExpired() now: if a real event date is attached, keep it until the end of that
  // day + 1 buffer day; otherwise a generous 5-day window (not 24hrs) since the last
  // message, since nothing here depends on how fast the customer themselves replies.
  const PENDING_CHAT_FALLBACK_MS = 5 * 24 * 60 * 60 * 1000;
  const isPendingChatStillVisible = (convo) => {
    const eventDate = convo.eventDetails?.date;
    if (eventDate) {
      const expiry = new Date(eventDate + "T23:59:59");
      expiry.setDate(expiry.getDate() + 1);
      return Date.now() <= expiry.getTime();
    }
    const ref = convo.lastCustomerMessageAt || convo.createdAt;
    if (!ref) return true;
    return (Date.now() - new Date(ref).getTime()) < PENDING_CHAT_FALLBACK_MS;
  };

  // Vendor chats shown in In Progress:
  // - Unapproved/pending: visible per isPendingChatStillVisible() above
  // - Approved + no price agreed yet: always show (still in discussion)
  const pendingVendorChats = conversations.filter(c => {
    if (c.chatType !== "vendor") return false;
    const vid = typeof c.vendorId === 'object' ? c.vendorId?._id : c.vendorId;
    if (!vid) return false; // null-vendorId service chats only belong in Chats tab
    if (!c.chatApproved) return isPendingChatStillVisible(c);
    return !(c.vendorPrice?.amount > 0);             // approved + no price = still negotiating
  });

  // Once payment is done (in_progress), vendor chat cards belong to that paid booking
  // and must no longer show in the Ongoing tab.
  const hasPaidPlan = plans.some(p => p.status === "in_progress" || p.status === "completed");
  const ongoingVendorChats = hasPaidPlan ? [] : pendingVendorChats;

  // Show "planning in progress" card when form has data, regardless of whether
  // vendor chats exist — formData now persists 7 days via localStorage
  const hasFormData = !!(formData.eventType || formData.date || formData.location);
  const hasActiveConversations = ongoingVendorChats.length > 0;
  const hasSubmittedPlan = plans.some(p => ["submitted","draft","in_progress"].includes(p.status));
  const showPlanningCard = (hasFormData || hasActiveConversations) && !hasSubmittedPlan;

  // Support/concierge chats only appear after customer explicitly opens them
  const openedSupportChats = (() => {
    try { return new Set(JSON.parse(localStorage.getItem("openedSupportChats") || "[]")); }
    catch { return new Set(); }
  })();

  const visibleChats = conversations.filter(c => {
    // Vendor chats: always show if approved (vendor accepted); unapproved ones follow
    // isPendingChatStillVisible() (event-date-aware, or a 5-day fallback)
    if (c.chatType === "vendor") return c.chatApproved ? true : isPendingChatStillVisible(c);
    // Smart Plan event chats: always show once approved (admin started the chat)
    if (c.chatType === "event" && c.chatApproved) return true;
    // Support/concierge: only approved + explicitly opened
    if (!c.chatApproved) return false;
    return openedSupportChats.has(c._id);
  });

  const unreadChats = visibleChats.filter(c => {
    const ts = new Date(c.updatedAt || c.createdAt).getTime();
    return ts > chatsLastViewed;
  }).length;

  const counts = {
    All:        plans.length,
    Finalised:  plans.filter(p => p.status === "in_progress" && !isDatePassed(p)).length,
    "In Progress": plans.filter(isInProgress).length + ongoingVendorChats.length + (showPlanningCard ? 1 : 0),
    Completed:  plans.filter(p => p.status === "completed" || (p.status === "in_progress" && isDatePassed(p))).length,
    "Not Completed": plans.filter(p => p.status === "cancelled" || isPastUnbooked(p)).length,
    Chats:     visibleChats.length,
    "Gift Hampers": ghOrders.length,
    "Party Hub": myParties?.length || 0,
    "Guest List": myInvites?.length || 0,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: font }}>
      <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>
      <style>{`
        @keyframes dash-in {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .dash-in-0 { animation: dash-in 0.5s 0.05s cubic-bezier(.22,1,.36,1) both; }
        .dash-in-1 { animation: dash-in 0.5s 0.13s cubic-bezier(.22,1,.36,1) both; }
        .dash-in-2 { animation: dash-in 0.5s 0.21s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .dash-in-0,.dash-in-1,.dash-in-2 { animation: none !important; opacity: 1 !important; }
        }
        @media (max-width: 768px) {
          .dashboard-install-banner { padding: 8px 12px !important; }
          .dashboard-install-banner span:first-child { font-size: 20px !important; }
          .dashboard-install-banner .install-title { font-size: 12px !important; }
          .dashboard-install-banner .install-sub { font-size: 10px !important; }
          .dashboard-profile-card { padding: 14px 16px !important; gap: 12px !important; margin-bottom: 16px !important; }
          .dashboard-profile-card > div:first-child { width: 40px !important; height: 40px !important; font-size: 16px !important; }
          .dashboard-profile-card h2 { font-size: 15px !important; }
          .dashboard-profile-card span { font-size: 11px !important; }
          .dashboard-stats-row { gap: 6px !important; }
          .dashboard-stats-row > div { padding: 6px 10px !important; }
          .dashboard-stats-row > div > div:first-child { font-size: 16px !important; }
          .dashboard-stats-row > div > div:last-child { font-size: 9px !important; }
        }
      `}</style>
      <BasicSpeedDial />

      {/* Main Navbar */}
      <HamburgerNav />

      <div data-tour="dash-header" style={{ maxWidth: 1100, margin: "0 auto", padding: "clamp(16px,4vw,40px) clamp(14px,3vw,32px) 80px" }}>

        {/* Install App Banner — shown once per session, dismissible */}
        {showInstallBanner && (
          <div className="dashboard-install-banner" style={{ display: "flex", alignItems: "center", gap: 10, background: "linear-gradient(135deg,#2C1A0E,#4A2810)", borderRadius: 12, padding: "10px 14px", marginBottom: 16, flexWrap: "wrap" }}>
            <span style={{ flexShrink: 0, color: "#CCAB4A", display: "flex", alignItems: "center" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg></span>
            <div style={{ flex: 1, minWidth: 140 }}>
              <div className="install-title" style={{ fontSize: 13, fontWeight: 800, color: "#CCAB4A", marginBottom: 1 }}>
                {plans.length > 0 ? `You have ${plans.length} active booking${plans.length > 1 ? "s" : ""}` : "Manage bookings on the go"}
              </div>
              <div className="install-sub" style={{ fontSize: 11, color: "rgba(255,255,255,0.6)" }}>Install Tendr for instant updates, chat and tracking.</div>
            </div>
            <button onClick={() => navigate("/install")}
              style={{ padding: "7px 14px", borderRadius: 9, border: "none", background: "#CCAB4A", color: "#2C1A0E", fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", flexShrink: 0 }}>
              Install App →
            </button>
            <button onClick={() => { setShowInstallBanner(false); sessionStorage.setItem("tendr_install_dismissed", "1"); }}
              style={{ flexShrink: 0, background: "none", border: "none", color: "rgba(255,255,255,0.5)", fontSize: 18, cursor: "pointer", padding: 0, lineHeight: 1, display: "flex", alignItems: "center" }}><X size={16} /></button>
          </div>
        )}

        {/* Profile card */}
        <div className="dashboard-profile-card dash-in-0" style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.15)", boxShadow: "0 2px 12px rgba(139,69,19,0.07)", padding: "16px 20px", marginBottom: 20, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ width: 48, height: 48, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 800, color: "#fff", flexShrink: 0 }}>
            {user?.name?.[0]?.toUpperCase() || "U"}
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E", margin: "0 0 3px", letterSpacing: "-0.01em" }}>{user?.name || "Customer"}</h2>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              {user?.phoneNumber && (
                <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", display: "inline-flex", alignItems: "center", gap: 4 }}><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.29 6.29l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>{user.phoneNumber}</span>
              )}
              {user?.email && (
                <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", display: "inline-flex", alignItems: "center", gap: 4 }}><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>{user.email}</span>
              )}
            </div>
            {!user?.professional?.type && (
              <button onClick={() => navigate("/become-coordinator")}
                style={{ marginTop: 8, padding: 0, border: "none", background: "none", cursor: "pointer", fontFamily: font, fontSize: 12, fontWeight: 700, color: "#C47A2E", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <Target size={14} /> Become an Event Coordinator →
              </button>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-end" }}>
            <button data-tour="dash-new-event" onClick={() => openBookVendors()}
              style={{ fontSize: 13, fontWeight: 700, color: "#fff", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", border: "none", borderRadius: 10, padding: "9px 20px", cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", boxShadow: "0 3px 10px rgba(196,122,46,0.3)" }}>
              + Plan New Event
            </button>
            <div className="dashboard-stats-row" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {[
              { label: "Total Events", val: counts.All },
              { label: "Finalised", val: counts.Finalised },
              { label: "Completed", val: counts.Completed },
            ].map(({ label, val }) => (
              <div key={label} style={{ textAlign: "center", background: "rgba(196,122,46,0.07)", borderRadius: 12, padding: "10px 18px", border: "1px solid rgba(196,122,46,0.15)" }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#C47A2E" }}>{val}</div>
                <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", fontWeight: 600 }}>{label}</div>
              </div>
            ))}
            </div>{/* end stats flex */}
          </div>{/* end right column */}
        </div>

        {/* ── My Upcoming Events ─────────────────────────────────────────────── */}
        {bookNowOpen && <div style={{ position:"fixed", inset:0, zIndex:40 }} onClick={() => setBookNowOpen(null)} />}
        <div ref={upcomingEventsRef} style={{ background:"#FFFCF5", borderRadius:16, border:"1.5px solid rgba(196,122,46,0.15)", boxShadow:"0 2px 12px rgba(139,69,19,0.07)", padding:"18px 20px", marginBottom:20 }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14, flexWrap:"wrap", gap:8 }}>
            <div>
              <div style={{ fontSize:13, fontWeight:800, color:"#2C1A0E", letterSpacing:"-0.01em" }}>My Upcoming Events</div>
              <div style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)", marginTop:2 }}>Save events to get vendor suggestions &amp; reminders at 30, 14 and 7 days before</div>
            </div>
            <button onClick={() => setShowAddEvent(v => !v)}
              style={{ fontSize:12, fontWeight:700, color:"#fff", background:"linear-gradient(135deg,#C47A2E,#CCAB4A)", border:"none", borderRadius:8, padding:"8px 16px", cursor:"pointer", fontFamily:font }}>
              {showAddEvent ? "Cancel" : "+ Add Event"}
            </button>
          </div>

          {/* Add event form */}
          {showAddEvent && (
            <div style={{ background:"rgba(196,122,46,0.05)", borderRadius:10, border:"1px solid rgba(196,122,46,0.15)", padding:"14px 16px", marginBottom:14 }}>
              <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
                <div style={{ flex:"1 1 180px" }}>
                  <div style={{ fontSize:11, fontWeight:600, color:"rgba(107, 58, 31, 0.7)", marginBottom:4 }}>Occasion *</div>
                  <select value={newEvent.occasion} onChange={e => setNewEvent(p => ({...p, occasion:e.target.value}))}
                    style={{ width:"100%", padding:"8px 10px", borderRadius:8, border:"1px solid rgba(196,122,46,0.3)", background:"#fff", fontFamily:font, fontSize:13, color:"#2C1A0E" }}>
                    <option value="">Select occasion</option>
                    {OCCASION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div style={{ flex:"1 1 160px" }}>
                  <div style={{ fontSize:11, fontWeight:600, color:"rgba(107, 58, 31, 0.7)", marginBottom:4 }}>Date *</div>
                  <input type="date" value={newEvent.date} onChange={e => setNewEvent(p => ({...p, date:e.target.value}))}
                    min={new Date().toISOString().slice(0,10)}
                    style={{ width:"100%", padding:"8px 10px", borderRadius:8, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:13, color:"#2C1A0E" }} />
                </div>
                <div style={{ flex:"1 1 160px" }}>
                  <div style={{ fontSize:11, fontWeight:600, color:"rgba(107, 58, 31, 0.7)", marginBottom:4 }}>Who's it for? <span style={{ fontWeight:400 }}>(optional)</span></div>
                  <input type="text" value={newEvent.personName} onChange={e => setNewEvent(p => ({...p, personName:e.target.value}))}
                    placeholder="e.g. Maa, Rahul…"
                    style={{ width:"100%", padding:"8px 10px", borderRadius:8, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:13, color:"#2C1A0E", boxSizing:"border-box" }} />
                </div>
                <div style={{ flex:"1 1 120px" }}>
                  <div style={{ fontSize:11, fontWeight:600, color:"rgba(107, 58, 31, 0.7)", marginBottom:4 }}>Guests <span style={{ fontWeight:400 }}>(optional)</span></div>
                  <input type="number" value={newEvent.guestCount} onChange={e => setNewEvent(p => ({...p, guestCount:e.target.value}))}
                    placeholder="e.g. 50"
                    style={{ width:"100%", padding:"8px 10px", borderRadius:8, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:13, color:"#2C1A0E", boxSizing:"border-box" }} />
                </div>
              </div>
              <button onClick={handleAddPlannedEvent} disabled={addingEvent || !newEvent.occasion || !newEvent.date}
                style={{ marginTop:12, padding:"9px 22px", borderRadius:9, border:"none", background:"#C47A2E", color:"#fff", fontFamily:font, fontSize:13, fontWeight:700, cursor:"pointer", opacity:(!newEvent.occasion||!newEvent.date)?0.5:1 }}>
                {addingEvent ? "Saving..." : "Save Event"}
              </button>
            </div>
          )}

          {/* Event countdown cards */}
          {plannedEvents.length === 0 ? (
            <div style={{ textAlign:"center", padding:"20px 0", color:"rgba(107, 58, 31, 0.7)", fontSize:12 }}>
              No upcoming events saved yet. Add one to get reminders and vendor suggestions.
            </div>
          ) : (
            <div style={{ display:"flex", flexWrap:"wrap", gap:12 }}>
              {plannedEvents.map(ev => {
                const days   = daysUntil(ev.date);
                const past   = days < 0;
                const urgent = days <= 7 && days >= 0;
                const pastVendorList = plans
                  .filter(p => p.status === "completed" && p.finalisedVendors && Object.keys(p.finalisedVendors).length > 0)
                  .flatMap(p => Object.entries(p.finalisedVendors).map(([cat, v]) => ({ ...v, category:cat, fromEvent:p.eventType })));
                const hasPastVendors = pastVendorList.length > 0;
                const isEditing = editingEvent === ev._id;
                const hubRoute = OCC_HUB_MAP[ev.occasion];
                return (
                  <div key={ev._id} style={{
                    background: past ? "#f5f0ea" : urgent ? "linear-gradient(135deg,#FFF5E8,#FFF0D8)" : "#FFFDF8",
                    border: `1.5px solid ${past?"#DDD3C4":urgent?"#C47A2E":"rgba(196,122,46,0.2)"}`,
                    borderRadius:14, padding:"14px 14px 12px", width:"100%", maxWidth:340,
                    boxShadow: urgent?"0 2px 8px rgba(196,122,46,0.15)":"none", position:"relative",
                    display:"flex", flexDirection:"column", gap:4,
                  }}>
                    {/* Top-right actions */}
                    <div style={{ position:"absolute", top:8, right:10, display:"flex", gap:12, alignItems:"center" }}>
                      <button onClick={() => { setEditingEvent(ev._id); setEditFields({ occasion:ev.occasion, date:ev.date, personName:ev.personName||"", guestCount:ev.guestCount||"" }); }}
                        style={{ background:"none", border:"none", color:"#C47A2E", fontSize:11, fontWeight:700, cursor:"pointer", padding:"2px 6px", borderRadius:6, lineHeight:1 }}>Edit</button>
                      <button className="tap-target" onClick={() => handleDeletePlannedEvent(ev._id)}
                        style={{ background:"none", border:"none", color:"#CCC", fontSize:16, cursor:"pointer", padding:0, width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", lineHeight:1 }}><X size={16} /></button>
                    </div>

                    {!isEditing ? (<>
                      <div style={{ fontSize:11, fontWeight:700, color:urgent?"#C47A2E":"rgba(107, 58, 31, 0.7)", textTransform:"uppercase", letterSpacing:"0.07em" }}>
                        {past ? "Past" : days === 0 ? "Today!" : `${days} day${days>1?"s":""} away`}
                      </div>
                      <div style={{ fontSize:16, fontWeight:800, color:"#2C1A0E" }}>{ev.occasion}{ev.personName ? ` · ${ev.personName}` : ""}</div>
                      <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
                        <span style={{ fontSize:12, color:"#B8A090" }}>{new Date(ev.date.slice(0,10)+"T00:00:00").toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>
                        {ev.guestCount && <span style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)", background:"rgba(196,122,46,0.08)", padding:"2px 8px", borderRadius:20, display:"inline-flex", alignItems:"center", gap:4 }}><Users size={11} /> {ev.guestCount} guests</span>}
                      </div>
                    </>) : (
                      <div style={{ display:"flex", flexDirection:"column", gap:8, paddingTop:4 }}>
                        <select value={editFields.occasion} onChange={e => setEditFields(f=>({...f,occasion:e.target.value}))}
                          style={{ padding:"7px 9px", borderRadius:7, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:12, color:"#2C1A0E", background:"#fff" }}>
                          {OCCASION_OPTIONS.map(o=><option key={o} value={o}>{o}</option>)}
                        </select>
                        <input type="date" value={editFields.date} onChange={e=>setEditFields(f=>({...f,date:e.target.value}))}
                          style={{ padding:"7px 9px", borderRadius:7, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:12, color:"#2C1A0E" }} />
                        <input type="text" value={editFields.personName} onChange={e=>setEditFields(f=>({...f,personName:e.target.value}))}
                          placeholder="Who's it for? (optional)"
                          style={{ padding:"7px 9px", borderRadius:7, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:12, color:"#2C1A0E", boxSizing:"border-box", width:"100%" }} />
                        <input type="number" value={editFields.guestCount} onChange={e=>setEditFields(f=>({...f,guestCount:e.target.value}))}
                          placeholder="Guests (optional)"
                          style={{ padding:"7px 9px", borderRadius:7, border:"1px solid rgba(196,122,46,0.3)", fontFamily:font, fontSize:12, color:"#2C1A0E", boxSizing:"border-box", width:"100%" }} />
                        <div style={{ display:"flex", gap:8 }}>
                          <button onClick={() => handleEditPlannedEvent(ev._id)}
                            style={{ flex:1, padding:"8px 0", borderRadius:8, border:"none", background:"#C47A2E", color:"#fff", fontFamily:font, fontSize:12, fontWeight:700, cursor:"pointer" }}>Save</button>
                          <button onClick={() => { setEditingEvent(null); setEditFields({}); }}
                            style={{ flex:1, padding:"8px 0", borderRadius:8, border:"1px solid rgba(196,122,46,0.2)", background:"transparent", color:"rgba(107, 58, 31, 0.7)", fontFamily:font, fontSize:12, fontWeight:600, cursor:"pointer" }}>Cancel</button>
                        </div>
                      </div>
                    )}

                    {/* Action buttons — only for future events, not editing */}
                    {!past && !isEditing && (
                      <div style={{ position:"relative", marginTop:10 }}>
                        <button
                          onClick={() => setBookNowOpen(open => open === ev._id ? null : ev._id)}
                          style={{ width:"100%", padding:"9px 14px", borderRadius:9, border:"none", background:"linear-gradient(135deg,#C47A2E,#CCAB4A)", color:"#fff", fontFamily:font, fontSize:13, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                          <span>Book Now</span>
                          <span style={{ fontSize:10, opacity:0.8 }}>{bookNowOpen===ev._id?"▲":"▼"}</span>
                        </button>
                        {bookNowOpen === ev._id && (
                          <div style={{ position:"absolute", top:"calc(100% + 6px)", left:0, right:0, background:"#fff", borderRadius:12, boxShadow:"0 8px 28px rgba(44,26,14,0.18)", border:"1.5px solid rgba(196,122,46,0.18)", zIndex:50, overflow:"hidden" }}
                            onClick={e => e.stopPropagation()}>
                            <button
                              onClick={() => { setBookNowOpen(null); if (hasPastVendors) setShowPastVendors(ev); }}
                              disabled={!hasPastVendors}
                              style={{ width:"100%", padding:"11px 14px", border:"none", background:"none", textAlign:"left", fontFamily:font, fontSize:13, fontWeight:600, color:hasPastVendors?"#2C1A0E":"#C4A882", cursor:hasPastVendors?"pointer":"default", display:"flex", alignItems:"center", gap:10, borderBottom:"1px solid rgba(196,122,46,0.1)" }}>
                              <span style={{ fontSize:16, display:"flex" }}><Repeat size={16} /></span>
                              <div>
                                <div>Book Past Vendors</div>
                                {!hasPastVendors && <div style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)", fontWeight:400 }}>No past vendors yet</div>}
                              </div>
                            </button>
                            <button
                              onClick={() => { setBookNowOpen(null); navigate(hubRoute || "/occasions"); }}
                              style={{ width:"100%", padding:"11px 14px", border:"none", background:"none", textAlign:"left", fontFamily:font, fontSize:13, fontWeight:600, color:"#2C1A0E", cursor:"pointer", display:"flex", alignItems:"center", gap:10, borderBottom:"1px solid rgba(196,122,46,0.1)" }}>
                              <span style={{ fontSize:16, display:"flex" }}><Search size={16} /></span>
                              <div>
                                <div>{hubRoute ? `Open ${ev.occasion} Hub` : "Browse Vendors"}</div>
                                <div style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)", fontWeight:400 }}>{hubRoute ? "Games, tools & planning" : "Browse all vendors"}</div>
                              </div>
                            </button>
                            <button
                              onClick={() => { setBookNowOpen(null); navigate("/?occasion=" + encodeURIComponent(ev.occasion)); }}
                              style={{ width:"100%", padding:"11px 14px", border:"none", background:"none", textAlign:"left", fontFamily:font, fontSize:13, fontWeight:600, color:"#2C1A0E", cursor:"pointer", display:"flex", alignItems:"center", gap:10 }}>
                              <span style={{ fontSize:16, display:"flex" }}><Sparkles size={16} /></span>
                              <div>
                                <div>Plan from Scratch</div>
                                <div style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)", fontWeight:400 }}>Start fresh with AI planning</div>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Past Vendors Modal — filtered by occasion, grouped by plan */}
        {showPastVendors && (() => {
          const occasion = showPastVendors.occasion;
          const completedPlans = plans.filter(p => p.status === "completed" && p.finalisedVendors && Object.keys(p.finalisedVendors).length > 0);
          const matchingPlans = completedPlans.filter(p => p.eventType === occasion);
          const plansToShow = matchingPlans.length > 0 ? matchingPlans : completedPlans;
          return (
            <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:"16px" }}
              onClick={() => setShowPastVendors(null)}>
              <div onClick={e => e.stopPropagation()}
                style={{ background:"#FFFCF5", borderRadius:20, padding:"24px 20px", width:"100%", maxWidth:500, maxHeight:"85vh", overflowY:"auto", boxShadow:"0 20px 60px rgba(44,26,14,0.25)" }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18 }}>
                  <div>
                    <div style={{ fontSize:17, fontWeight:700, color:"#2C1A0E" }}>Past {occasion} Vendors</div>
                    <div style={{ fontSize:12, color:"rgba(107, 58, 31, 0.7)", marginTop:2 }}>From your previous {occasion.toLowerCase()} events</div>
                  </div>
                  <button onClick={() => setShowPastVendors(null)} style={{ background:"none", border:"none", fontSize:22, color:"rgba(107, 58, 31, 0.7)", cursor:"pointer", flexShrink:0, display:"flex", alignItems:"center" }}><X size={20} /></button>
                </div>
                <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                  {plansToShow.map((p, pi) => {
                    const vendors = Object.entries(p.finalisedVendors);
                    return (
                      <div key={p._id || pi} style={{ background:"#FFF8EE", border:"1px solid rgba(196,122,46,0.18)", borderRadius:14, padding:"14px 16px" }}>
                        {/* Event context chips — only show fields that exist */}
                        {(p.guests || p.location || p.theme) && (
                          <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:12 }}>
                            {p.guests   && <span style={{ fontSize:11, fontWeight:500, color:"#6B3A1F", background:"rgba(196,122,46,0.1)", padding:"3px 8px", borderRadius:20, display:"inline-flex", alignItems:"center", gap:4 }}><Users size={11} /> {p.guests} guests</span>}
                            {p.location && <span style={{ fontSize:11, fontWeight:500, color:"#6B3A1F", background:"rgba(196,122,46,0.1)", padding:"3px 8px", borderRadius:20, display:"inline-flex", alignItems:"center", gap:4 }}><MapPin size={11} /> {p.location}</span>}
                            {p.theme    && <span style={{ fontSize:11, fontWeight:500, color:"#6B3A1F", background:"rgba(196,122,46,0.1)", padding:"3px 8px", borderRadius:20, display:"inline-flex", alignItems:"center", gap:4 }}><Palette size={11} /> {p.theme}</span>}
                          </div>
                        )}
                        {/* Vendor rows */}
                        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                          {vendors.map(([cat, v], vi) => (
                            <div key={vi} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10 }}>
                              <div style={{ flex:1, minWidth:0 }}>
                                <div style={{ fontSize:13, fontWeight:600, color:"#2C1A0E", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{v.name || "Vendor"}</div>
                                <div style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)" }}>{cat}</div>
                              </div>
                              <button onClick={() => { setShowPastVendors(null); openVendorQV(v._id); }}
                                style={{ fontSize:11, fontWeight:600, padding:"6px 12px", borderRadius:8, border:"none", background:"linear-gradient(135deg,#C47A2E,#CCAB4A)", color:"#fff", cursor:"pointer", fontFamily:font, whiteSpace:"nowrap", flexShrink:0 }}>
                                View →
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Vendor Quick-View Panel — slides in from right */}
        {(vendorQuickView || vendorQvLoading) && (
          <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", zIndex:1100, display:"flex", alignItems:"stretch", justifyContent:"flex-end" }}
            onClick={() => { setVendorQuickView(null); }}>
            <div onClick={e => e.stopPropagation()}
              style={{ background:"#FFFCF5", width:"100%", maxWidth:420, height:"100%", overflowY:"auto", boxShadow:"-8px 0 40px rgba(44,26,14,0.2)", display:"flex", flexDirection:"column" }}>

              {vendorQvLoading ? (
                <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", color:"rgba(107, 58, 31, 0.7)", fontSize:14 }}>Loading…</div>
              ) : vendorQuickView && (() => {
                const v = vendorQuickView;
                const photo = v.portfolioPhotos?.[0] || v.coverPhoto || null;
                const price = v.price || v.startingPrice;
                return (
                  <>
                    {/* Header photo */}
                    <div style={{ position:"relative", height:220, background:"#F0E8DC", flexShrink:0 }}>
                      {photo
                        ? <img src={photo} alt={v.name} style={{ width:"100%", height:"100%", objectFit:"cover" }} />
                        : <div style={{ width:"100%", height:"100%", display:"flex", alignItems:"center", justifyContent:"center" }}><Camera size={48} color="#C4A882" /></div>
                      }
                      <div style={{ position:"absolute", inset:0, background:"linear-gradient(to top, rgba(12,4,0,0.7) 0%, transparent 60%)", pointerEvents:"none" }} />
                      <button className="tap-target" onClick={() => setVendorQuickView(null)}
                        style={{ position:"absolute", top:12, right:12, background:"rgba(0,0,0,0.45)", border:"none", borderRadius:"50%", width:34, height:34, color:"#fff", fontSize:18, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}><X size={16} /></button>
                      {v.isVerified && (
                        <span style={{ position:"absolute", top:12, left:12, background:"rgba(196,122,46,0.9)", color:"#fff", borderRadius:100, padding:"3px 10px", fontSize:11, fontWeight:700, display:"inline-flex", alignItems:"center", gap:4 }}><Check size={11} /> Verified</span>
                      )}
                    </div>

                    {/* Vendor info */}
                    <div style={{ padding:"18px 20px", flex:1, display:"flex", flexDirection:"column", gap:10 }}>
                      <div>
                        <div style={{ fontSize:20, fontWeight:800, color:"#2C1A0E", lineHeight:1.2 }}>{v.name}</div>
                        <div style={{ fontSize:13, color:"rgba(107, 58, 31, 0.7)", marginTop:4 }}>{v.serviceType}</div>
                      </div>

                      <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                        {price && (
                          <span style={{ fontSize:12, fontWeight:700, color:"#C47A2E", background:"rgba(196,122,46,0.08)", borderRadius:100, padding:"4px 12px", border:"1px solid rgba(196,122,46,0.2)" }}>
                            Starting from ₹{Number(price).toLocaleString("en-IN")}
                          </span>
                        )}
                        {(v.city || v.address?.city || v.locations?.[0]) && (
                          <span style={{ fontSize:12, color:"rgba(107, 58, 31, 0.7)", background:"rgba(196,122,46,0.05)", borderRadius:100, padding:"4px 12px", border:"1px solid rgba(196,122,46,0.12)", display:"inline-flex", alignItems:"center", gap:4 }}>
                            <MapPin size={12} /> {v.city || v.address?.city || v.locations?.[0]}
                          </span>
                        )}
                        {v.avgReviewScore > 0 && (
                          <span style={{ fontSize:12, color:"rgba(107, 58, 31, 0.7)", background:"rgba(196,122,46,0.05)", borderRadius:100, padding:"4px 12px", border:"1px solid rgba(196,122,46,0.12)", display:"inline-flex", alignItems:"center", gap:4 }}>
                            <Star size={12} /> {v.avgReviewScore.toFixed(1)}
                          </span>
                        )}
                      </div>

                      {v.description && (
                        <p style={{ fontSize:13, color:"#6B3A1F", lineHeight:1.6, margin:0 }}>{v.description.slice(0,200)}{v.description.length > 200 ? "…" : ""}</p>
                      )}

                      {/* Portfolio thumbnails */}
                      {v.portfolioPhotos?.length > 1 && (
                        <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:4 }}>
                          {v.portfolioPhotos.slice(0,5).map((p,i) => (
                            <img key={i} src={p} alt="" style={{ width:72, height:54, objectFit:"cover", borderRadius:8, flexShrink:0 }} />
                          ))}
                        </div>
                      )}

                      {/* CTA buttons */}
                      <div style={{ marginTop:"auto", display:"flex", flexDirection:"column", gap:8, paddingTop:12 }}>
                        <button
                          onClick={() => { setVendorQuickView(null); openVendorChat(v); }}
                          className="btn-primary"
                          style={{ width:"100%", padding:"13px", fontSize:15, fontFamily:font, boxShadow:"0 4px 14px rgba(196,122,46,0.3)", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
                          <MessageCircle size={16} /> Chat with Vendor
                        </button>
                        <button
                          onClick={() => {
                            dispatch(setFinalisedVendor(v));
                            setVendorQuickView(null);
                            navigate("/booking/review");
                          }}
                          style={{ width:"100%", padding:"13px", borderRadius:12, border:"1.5px solid rgba(196,122,46,0.35)", background:"#fff", color:"#C47A2E", fontSize:15, fontWeight:700, fontFamily:font, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
                          <Check size={16} /> Finalise Vendor
                        </button>
                        <button
                          onClick={() => { setVendorQuickView(null); navigate(`/vendor/${v._id}`); }}
                          style={{ width:"100%", padding:"11px", borderRadius:12, border:"1px solid rgba(196,122,46,0.2)", background:"transparent", color:"rgba(107, 58, 31, 0.7)", fontSize:13, fontWeight:600, fontFamily:font, cursor:"pointer" }}>
                          View Full Profile →
                        </button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* Referral Card — code is available to every signed-up customer, no booking required */}
        {user?._id && (() => {
          const formatted = myReferralCode.loading ? "…" : myReferralCode.formatted;
          const tier = referralWallet?.tier || "none";
          const tierLabel = { none: "Unrated", starter: "Starter", achiever: "Achiever", pro: "Pro", champion: "Champion" }[tier];
          const tierColor = { none: "rgba(107, 58, 31, 0.7)", starter: "#C47A2E", achiever: "#0EA5E9", pro: "#7C3AED", champion: "#D4AF37" }[tier];
          const LADDER = [200, 400, 600, 800, 1000];
          const rungIdx = Math.max(0, ["none", "starter", "achiever", "pro", "champion"].indexOf(tier));
          const nextSuggestion = referralWallet?.progress?.suggestions?.[0];
          return (
            <div id="refer-earn" style={{ background: "linear-gradient(135deg,#2C1A0E 0%,#4A2810 100%)", borderRadius: 20, padding: "24px 28px", marginBottom: 28, boxShadow: "0 6px 24px rgba(44,26,14,0.18)" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ flexShrink: 0, display: "flex" }}><Gift size={36} color="#CCAB4A" /></div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <p style={{ fontSize: 11, fontWeight: 700, color: "#CCAB4A", textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 }}>Refer &amp; Earn</p>
                      <span style={{ fontSize: 9.5, fontWeight: 800, color: tierColor, background: `${tierColor}22`, border: `1px solid ${tierColor}55`, borderRadius: 100, padding: "2px 8px", textTransform: "uppercase", letterSpacing: "0.04em" }}>{tierLabel} tier</span>
                    </div>
                    <p style={{ fontSize: 19, fontWeight: 900, color: "#fff", margin: "0 0 4px" }}>
                      Earn up to ₹{LADDER[LADDER.length - 1]} per successful booking
                    </p>
                    <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", margin: 0, lineHeight: 1.5 }}>
                      Friends get {DISCOUNT_PERCENT}% off with your code.{" "}
                      {referralWallet?.balance > 0 ? <>You've earned <strong style={{ color: "#CCAB4A" }}>₹{referralWallet.balance.toLocaleString("en-IN")}</strong> so far. </> : null}
                      Every successful referral this month can earn up to{" "}
                      <strong style={{ color: "#CCAB4A" }}>₹{referralWallet?.nextReferralReward ?? 200}</strong>, depending on your friend's booking amount — your tier resets each new month, so complete the challenge again to keep it.
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
                  <button onClick={() => setReferralModalOpen(true)}
                    style={{ flexShrink: 0, padding: "11px 20px", borderRadius: 12, border: "1.5px solid rgba(204,171,74,0.4)", background: "rgba(204,171,74,0.12)", color: "#CCAB4A", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
                    View &amp; Share Code →
                  </button>
                  {referralWallet?.balance >= 200 && (
                    <button onClick={() => { setWithdrawModalOpen(true); setWithdrawAmount(String(referralWallet.balance)); loadPayouts(); }}
                      style={{ flexShrink: 0, padding: "8px 16px", borderRadius: 10, border: "none", background: "none", color: "#CCAB4A", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font, textDecoration: "underline", textUnderlineOffset: 3 }}>
                      Withdraw ₹{referralWallet.balance.toLocaleString("en-IN")}
                    </button>
                  )}
                </div>
              </div>

              {/* Progress ladder — which rung they've unlocked, driven by completion not a score */}
              <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 3, marginBottom: 10 }}>
                  {LADDER.map((amt, i) => (
                    <Fragment key={amt}>
                      {i > 0 && <div style={{ flex: 1, height: 2.5, borderRadius: 2, background: i <= rungIdx ? "#CCAB4A" : "rgba(255,255,255,0.14)" }} />}
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, flexShrink: 0 }}>
                        <div style={{
                          width: i === rungIdx ? 24 : 18, height: i === rungIdx ? 24 : 18, borderRadius: "50%",
                          background: i <= rungIdx ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "rgba(255,255,255,0.08)",
                          border: `1.5px solid ${i <= rungIdx ? "#CCAB4A" : "rgba(255,255,255,0.2)"}`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                          {i < rungIdx && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>}
                        </div>
                        <span style={{ fontSize: 9, fontWeight: 700, color: i <= rungIdx ? "#CCAB4A" : "rgba(255,255,255,0.35)" }}>₹{amt}</span>
                      </div>
                    </Fragment>
                  ))}
                </div>
                {nextSuggestion ? (
                  <button onClick={() => navigate("/referral/challenge")}
                    className="btn-primary"
                    style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "11px 16px", fontFamily: font }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700, textAlign: "left" }}>{nextSuggestion.label}</span>
                    <span style={{ fontSize: 12, fontWeight: 800, flexShrink: 0 }}>→ ₹{nextSuggestion.unlocksAmount}</span>
                  </button>
                ) : (
                  <div style={{ fontSize: 12, color: "#CCAB4A", fontWeight: 700, textAlign: "center" }}>🎉 You've unlocked the max — ₹{LADDER[LADDER.length - 1]} per referral</div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Referral code modal — centred, dismissible ONLY via the × button (no backdrop/Escape close) */}
        {referralModalOpen && user?._id && (() => {
          const formatted = myReferralCode.loading ? "…" : myReferralCode.formatted;
          const GOLD = "#D9A05F";
          const WARM_WHITE = "#FFF7F0";
          const MUTED = "rgba(255,247,240,0.55)";
          const handleCopy = () => {
            navigator.clipboard.writeText(formatted).then(() => {
              setReferralCopied(true);
              setTimeout(() => setReferralCopied(false), 2000);
            });
          };
          const CopyIcon = () => (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          );
          const ShareIcon = () => (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          );
          const CrownIcon = () => (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M3 18h18l1-9-5 3-5-6-5 6-5-3 1 9zm0 2h18v2H3v-2z"/></svg>
          );
          // Highlights specific figures/phrases in gold within the reward copy, keeping the rest warm-white.
          const rewardText = `Friends get 5% off their first booking.\n\nThe Event Intelligence Challenge sets your cap for the month — anywhere from ₹200 to ₹1,000 — and every referral that month can earn up to that amount, based on your friend's booking size. Use it as many times as you like, but retake the challenge each new month to keep your tier.`;
          const highlights = ["5% off", "₹200", "₹1,000"];
          const rewardParts = rewardText.split(new RegExp(`(${highlights.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g"));

          return (
            <div style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(10,4,2,0.72)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
              <div style={{
                position: "relative", width: "100%", maxWidth: 380, maxHeight: "92dvh", overflowY: "auto",
                background: "linear-gradient(165deg,#3B1F26 0%,#2A1A18 55%,#20130F 100%)",
                border: "1.5px solid rgba(217,160,95,0.32)",
                borderRadius: 28, padding: "30px 26px 26px", boxShadow: "0 30px 80px rgba(0,0,0,0.55)", textAlign: "center",
              }}>
                <button className="tap-target" onClick={() => setReferralModalOpen(false)} aria-label="Close referral code dialog"
                  style={{ position: "absolute", top: 14, right: 14, width: 30, height: 30, borderRadius: "50%", border: "1px solid rgba(217,160,95,0.25)", background: "rgba(255,255,255,0.06)", color: WARM_WHITE, fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <X size={15} />
                </button>

                {/* Header */}
                <div style={{ width: 54, height: 54, borderRadius: "50%", background: "rgba(217,160,95,0.12)", border: "1px solid rgba(217,160,95,0.3)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}><Gift size={26} color={GOLD} /></div>
                <p style={{ fontSize: 11, fontWeight: 700, color: GOLD, textTransform: "uppercase", letterSpacing: "0.16em", margin: "0 0 16px" }}>Your Referral Code</p>

                {/* Referral code */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: "rgba(0,0,0,0.26)", border: "1px solid rgba(217,160,95,0.28)", borderRadius: 14, padding: "14px 18px", marginBottom: 18 }}>
                  <span style={{ flex: 1, fontSize: 24, fontWeight: 900, color: WARM_WHITE, letterSpacing: "0.1em", fontFamily: "'Courier New', monospace", textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{formatted}</span>
                  <button className="tap-target" onClick={handleCopy} aria-label="Copy referral code"
                    style={{ flexShrink: 0, width: 32, height: 32, borderRadius: 9, border: "1px solid rgba(217,160,95,0.35)", background: "rgba(217,160,95,0.1)", color: GOLD, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <CopyIcon />
                  </button>
                </div>
                {myReferralCode.validUntil && (
                  <p style={{ fontSize: 11, color: MUTED, margin: "-12px 0 16px" }}>
                    Valid until {new Date(myReferralCode.validUntil).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} — then it rotates to a new code
                  </p>
                )}

                {/* Action buttons */}
                <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
                  <button onClick={handleCopy}
                    style={{ flex: 1, padding: "12px", borderRadius: 12, border: `1.5px solid ${referralCopied ? GOLD : "rgba(217,160,95,0.4)"}`, background: referralCopied ? "rgba(217,160,95,0.16)" : "transparent", color: GOLD, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, transition: "background 0.15s, border-color 0.15s" }}>
                    {referralCopied ? <><Check size={15} /> Copied!</> : <><CopyIcon /> Copy Code</>}
                  </button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(`Plan your event on Tendr and get ${DISCOUNT_PERCENT}% off with my code: ${formatted}\n\n${window.location.origin}`)}`}
                    target="_blank" rel="noopener noreferrer"
                    style={{ flex: 1, padding: "12px", borderRadius: 12, border: "none", background: "#25D366", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
                    <ShareIcon /> Share
                  </a>
                </div>

                {/* Reward info card */}
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12, textAlign: "left", background: "rgba(89,45,56,0.45)", border: "1px solid rgba(217,160,95,0.16)", borderRadius: 14, padding: "14px 16px", marginBottom: 16 }}>
                  <div style={{ flexShrink: 0, width: 26, height: 26, borderRadius: "50%", border: `1.5px solid ${GOLD}`, display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}><Gift size={13} color={GOLD} /></div>
                  <div style={{ fontSize: 12, color: WARM_WHITE, lineHeight: 1.7 }}>
                    {rewardParts.map((part, i) => highlights.includes(part)
                      ? <strong key={i} style={{ color: GOLD, fontWeight: 800 }}>{part}</strong>
                      : <Fragment key={i}>{part.split("\n\n").map((seg, j, arr) => <Fragment key={j}>{seg}{j < arr.length - 1 && <><br/><br/></>}</Fragment>)}</Fragment>
                    )}
                  </div>
                </div>

                {/* Tier pill */}
                <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "rgba(217,160,95,0.12)", border: "1px solid rgba(217,160,95,0.3)", borderRadius: 100, padding: "7px 16px", marginBottom: 18 }}>
                  <span style={{ color: GOLD, display: "flex", alignItems: "center" }}><CrownIcon /></span>
                  <span style={{ fontSize: 11.5, color: MUTED }}>
                    Your tier: <strong style={{ color: GOLD, textTransform: "capitalize", fontWeight: 800 }}>{referralWallet?.tier || "none"}</strong>
                  </span>
                  <span style={{ width: 3, height: 3, borderRadius: "50%", background: MUTED, flexShrink: 0 }} />
                  <span style={{ fontSize: 11.5, color: MUTED }}>up to ₹{referralWallet?.progress?.currentBonus ?? 200} per referral</span>
                </div>

                {/* Primary CTA */}
                {referralWallet?.progress?.suggestions?.length > 0 && (
                  <button onClick={() => { setReferralModalOpen(false); navigate("/referral/challenge"); }}
                    style={{ width: "100%", padding: "14px 16px", borderRadius: 13, border: "none", background: "linear-gradient(135deg,#F0C77A,#D9A05F)", color: "#2A161C", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: font, transition: "transform 0.12s, box-shadow 0.12s", boxShadow: "0 6px 20px rgba(217,160,95,0.3)" }}
                    onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 8px 26px rgba(217,160,95,0.42)"; }}
                    onMouseLeave={e => { e.currentTarget.style.boxShadow = "0 6px 20px rgba(217,160,95,0.3)"; e.currentTarget.style.transform = "scale(1)"; }}
                    onMouseDown={e => { e.currentTarget.style.transform = "scale(0.98)"; }}
                    onMouseUp={e => { e.currentTarget.style.transform = "scale(1)"; }}>
                    Continue the Challenge →
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Withdraw earnings modal */}
        {withdrawModalOpen && (
          <div onClick={() => setWithdrawModalOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(20,10,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
            <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 380, maxHeight: "85dvh", overflowY: "auto", background: "#FFFCF5", borderRadius: 22, padding: "26px 24px", boxShadow: "0 24px 70px rgba(0,0,0,0.4)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                <p style={{ fontSize: 17, fontWeight: 900, color: "#2C1A0E", margin: 0 }}>Withdraw Earnings</p>
                <button className="tap-target" onClick={() => setWithdrawModalOpen(false)} aria-label="Close"
                  style={{ width: 28, height: 28, borderRadius: "50%", border: "none", background: "rgba(196,122,46,0.1)", color: "#6B3A1F", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
              </div>
              <p style={{ fontSize: 12.5, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 18px", lineHeight: 1.5 }}>
                Available balance: <strong style={{ color: "#2C1A0E" }}>₹{(referralWallet?.balance || 0).toLocaleString("en-IN")}</strong>. Minimum withdrawal ₹200, paid by UPI.
              </p>

              {payouts && payouts.some(p => ["pending", "approved", "processing"].includes(p.status)) ? (
                <div style={{ textAlign: "center", padding: "20px 0" }}>
                  <div style={{ fontSize: 32, marginBottom: 10 }}>⏳</div>
                  <p style={{ fontSize: 13.5, fontWeight: 700, color: "#2C1A0E", margin: "0 0 4px" }}>Request already in progress</p>
                  <p style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>We'll update the status here once it's processed.</p>
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: 12 }}>
                    <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>Amount (₹)</label>
                    <input type="number" min="200" max={referralWallet?.balance || 0} value={withdrawAmount}
                      onChange={e => setWithdrawAmount(e.target.value)}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: font, fontSize: 14, color: "#2C1A0E", outline: "none", background: "#fff", boxSizing: "border-box" }} />
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#6B3A1F", marginBottom: 4 }}>UPI ID</label>
                    <input type="text" placeholder="yourname@okaxis" value={withdrawUpi}
                      onChange={e => setWithdrawUpi(e.target.value)}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: font, fontSize: 14, color: "#2C1A0E", outline: "none", background: "#fff", boxSizing: "border-box" }} />
                  </div>
                  {withdrawError && <div style={{ fontSize: 12, color: "#DC2626", marginBottom: 12 }}>{withdrawError}</div>}
                  <button disabled={withdrawSubmitting} onClick={async () => {
                    setWithdrawError("");
                    const amt = Number(withdrawAmount);
                    if (!amt || amt < 200) { setWithdrawError("Minimum withdrawal is ₹200"); return; }
                    if (amt > (referralWallet?.balance || 0)) { setWithdrawError("Amount exceeds your available balance"); return; }
                    if (!withdrawUpi.trim()) { setWithdrawError("Enter your UPI ID"); return; }
                    setWithdrawSubmitting(true);
                    try {
                      const res = await fetch(`${BASE_URL}/referrals/withdraw`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                        credentials: "include",
                        body: JSON.stringify({ amount: amt, upiId: withdrawUpi.trim() }),
                      });
                      const data = await res.json();
                      if (!res.ok) { setWithdrawError(data.error || "Couldn't submit — try again."); return; }
                      setReferralWallet(prev => ({ ...(prev || {}), balance: (prev?.balance || 0) - amt }));
                      loadPayouts();
                      setWithdrawUpi("");
                    } catch {
                      setWithdrawError("Couldn't submit — check your connection and try again.");
                    } finally {
                      setWithdrawSubmitting(false);
                    }
                  }}
                    style={{ width: "100%", padding: "13px", borderRadius: 12, border: "none", background: withdrawSubmitting ? "#e5e7eb" : "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: withdrawSubmitting ? "#9ca3af" : "#fff", fontSize: 14.5, fontWeight: 800, cursor: withdrawSubmitting ? "not-allowed" : "pointer", fontFamily: font }}>
                    {withdrawSubmitting ? "Submitting…" : "Request Withdrawal"}
                  </button>
                </>
              )}

              {payouts && payouts.length > 0 && (
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid rgba(196,122,46,0.12)" }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 10px" }}>History</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                    {payouts.map(p => {
                      const statusColor = { pending: "#C47A2E", approved: "#0EA5E9", processing: "#0EA5E9", paid: "#16A34A", rejected: "#DC2626", failed: "#DC2626" }[p.status] || "rgba(107, 58, 31, 0.7)";
                      return (
                        <div key={p._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", borderRadius: 9, background: "#fff", border: "1px solid rgba(196,122,46,0.12)" }}>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#2C1A0E" }}>₹{p.amount.toLocaleString("en-IN")}</span>
                          <span style={{ fontSize: 10.5, fontWeight: 800, color: statusColor, textTransform: "uppercase", letterSpacing: "0.04em" }}>{p.status}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Party Hub tab — every House Party Hub event this user has hosted while logged in */}
        {activeTab === "Party Hub" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {myParties === null ? (
              <div style={{ textAlign: "center", padding: "40px", color: "rgba(107, 58, 31, 0.7)" }}>Loading…</div>
            ) : myParties.length === 0 ? (
              <EmptyState
                icon={<PartyPopper size={40} color="#C47A2E" />}
                title="No parties hosted yet"
                description="Host a house party — invites, RSVPs, photos, games and the night's memories all land here automatically."
                action={{ label: "Open Party Hub →", onClick: () => navigate("/house-party") }}
              />
            ) : (
              myParties.map(p => {
                const statusColor = { upcoming: "#C47A2E", live: "#16A34A", completed: "rgba(107, 58, 31, 0.7)" }[p.status] || "rgba(107, 58, 31, 0.7)";
                return (
                  <div key={p._id} style={{ background: "#fff", borderRadius: 16, border: "1px solid rgba(196,122,46,0.15)", padding: "16px 18px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                    <div style={{ flexShrink: 0, display: "flex" }}><PartyPopper size={28} color="#C47A2E" /></div>
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                        <span style={{ fontSize: 14.5, fontWeight: 700, color: "#2C1A0E" }}>{p.eventName || "My House Party"}</span>
                        <span style={{ fontSize: 9.5, fontWeight: 800, color: statusColor, background: `${statusColor}18`, border: `1px solid ${statusColor}44`, borderRadius: 100, padding: "2px 8px", textTransform: "uppercase", letterSpacing: "0.04em" }}>{p.status}</span>
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>
                        {[p.eventDate, p.venue].filter(Boolean).join(" · ") || "No date or venue added yet"}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {p.inviteId && (
                        <button onClick={() => navigate(`/house-party/invite/${p.inviteId}`)} style={{ padding: "7px 13px", borderRadius: 9, border: "1px solid rgba(196,122,46,0.25)", background: "transparent", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>RSVPs →</button>
                      )}
                      {p.photoWallId && (
                        <button onClick={() => navigate(`/house-party/photo-wall/${p.photoWallId}`)} style={{ padding: "7px 13px", borderRadius: 9, border: "1px solid rgba(196,122,46,0.25)", background: "transparent", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>Photos →</button>
                      )}
                      {p.potluckRoomId && (
                        <button onClick={() => navigate(`/house-party/potluck/${p.potluckRoomId}`)} style={{ padding: "7px 13px", borderRadius: 9, border: "1px solid rgba(196,122,46,0.25)", background: "transparent", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>Potluck →</button>
                      )}
                      <button onClick={() => navigate(`/house-party/recap/${p._id}`)} style={{ padding: "7px 13px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font, display: "flex", alignItems: "center", gap: 5 }}><Gift size={13} /> Memories</button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Guest List tab — full RSVP + gift detail for every invite this host has
            created (via Tools → "Guest List & Invites" or Party Hub), host-only view.
            Pulled from GET /parties/:id, which already resolves the linked
            PartyInvite's full rsvps (incl. phone) gated by hostId === req.consumer._id —
            see routes/party.js. The public RSVP link itself never exposes phone. */}
        {activeTab === "Guest List" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {myInvites === null ? (
              <div style={{ textAlign: "center", padding: "40px", color: "rgba(107, 58, 31, 0.7)" }}>Loading…</div>
            ) : myInvites.length === 0 ? (
              <EmptyState
                icon={<ClipboardList size={40} color="#C47A2E" />}
                title="No invitations created yet"
                description="Build an invitation flyer, share the link, and every RSVP — who's coming, how many people, and what they're bringing — lands here automatically."
                action={{ label: "Create an Invitation →", onClick: () => window.open("/invitation", "_blank") }}
              />
            ) : (
              myInvites.map(invite => {
                const yes = invite.rsvps.filter(r => r.status === "yes");
                const totalHeadcount = yes.reduce((sum, r) => sum + (r.guestCount || 1), 0);
                return (
                  <div key={invite._id} style={{ background: "#fff", borderRadius: 16, border: "1px solid rgba(196,122,46,0.15)", overflow: "hidden" }}>
                    <div style={{ padding: "16px 18px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", borderBottom: "1px solid rgba(196,122,46,0.1)" }}>
                      <div style={{ flexShrink: 0, display: "flex" }}><ClipboardList size={28} color="#C47A2E" /></div>
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: "#2C1A0E", marginBottom: 2 }}>{invite.partyName}</div>
                        <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>
                          {yes.length} attending · {totalHeadcount} {totalHeadcount === 1 ? "person" : "people"} total
                        </div>
                      </div>
                      <button onClick={() => navigate(`/house-party/invite/${invite.inviteId}`)} style={{ padding: "7px 13px", borderRadius: 9, border: "1px solid rgba(196,122,46,0.25)", background: "transparent", color: "#C47A2E", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap" }}>
                        Share link →
                      </button>
                    </div>
                    {invite.rsvps.length === 0 ? (
                      <div style={{ padding: "18px", textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontSize: 13 }}>No RSVPs yet — share the link to get started.</div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: font, fontSize: 13 }}>
                          <thead>
                            <tr style={{ background: "rgba(196,122,46,0.04)" }}>
                              {["Name", "Phone", "Status", "Guests", "Bringing"].map(h => (
                                <th key={h} style={{ textAlign: "left", padding: "9px 14px", fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {invite.rsvps.map((r, i) => {
                              const statusColor = { yes: "#059669", maybe: "#D97706", no: "#DC2626" }[r.status] || "rgba(107, 58, 31, 0.7)";
                              return (
                                <tr key={r._id || i} style={{ borderTop: "1px solid rgba(196,122,46,0.07)" }}>
                                  <td style={{ padding: "9px 14px", fontWeight: 700, color: "#2C1A0E" }}>{r.name}</td>
                                  <td style={{ padding: "9px 14px", color: "rgba(107, 58, 31, 0.7)" }}>{r.phone || "—"}</td>
                                  <td style={{ padding: "9px 14px" }}>
                                    <span style={{ fontSize: 11, fontWeight: 700, color: statusColor, background: `${statusColor}18`, border: `1px solid ${statusColor}44`, borderRadius: 100, padding: "2px 9px", textTransform: "capitalize" }}>{r.status}</span>
                                  </td>
                                  <td style={{ padding: "9px 14px", color: "rgba(107, 58, 31, 0.7)" }}>{r.status === "yes" ? (r.guestCount || 1) : "—"}</td>
                                  <td style={{ padding: "9px 14px", color: "rgba(107, 58, 31, 0.7)" }}>{r.gift || "—"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 12h silence reminder banner */}
        {(() => {
          const hasPending = plans.some(p => p.status === "submitted" || p.status === "draft");
          const lastMsg = Number(localStorage.getItem("tendr:lastMsgAt") || 0);
          const silentFor = Date.now() - lastMsg;
          const show12hBanner = hasPending && (lastMsg === 0 || silentFor > 12 * 60 * 60 * 1000);
          if (!show12hBanner) return null;
          const pendingNames = plans.filter(p => p.status === "submitted" || p.status === "draft").map(p => p.eventName).join(", ");
          return (
            <div style={{ marginBottom: 18, borderRadius: 14, background: "linear-gradient(135deg,#2C1A0E,#3D2210)", border: "1.5px solid rgba(196,122,46,0.3)", padding: "14px 18px", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ fontSize: 26, flexShrink: 0 }}>⏰</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#fff", marginBottom: 2 }}>Still planning your event?</div>
                <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.6)", lineHeight: 1.45 }}>
                  <strong style={{ color: "rgba(255,255,255,0.85)" }}>{pendingNames}</strong> — here's what's left to confirm.
                  Chat with our team to finalise your vendors and pricing.
                </div>
              </div>
              <button
                onClick={() => { document.dispatchEvent(new CustomEvent("tendr:open-active-chats")); }}
                style={{ flexShrink: 0, padding: "8px 16px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: font, cursor: "pointer", whiteSpace: "nowrap" }}
              >
                Open Chats →
              </button>
            </div>
          );
        })()}

        {/* Events section */}
        <div className="dash-in-2" style={{ marginBottom: 20 }}>
          <h3 className="dashboard-events-title" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "clamp(1.5rem,3vw,2rem)", fontWeight: 300, color: "#2C1A0E", margin: "0 0 14px" }}>
            Your <em style={{ color: "#C47A2E", fontStyle: "italic" }}>Events</em>
          </h3>

          {/* Tabs */}
          <div data-tour="dash-tabs" className="cust-tab-row" style={{ display: "flex", gap: 6, marginBottom: 20, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 2 }}>
            {TABS.map((tab) => (
              <button key={tab}
                data-tour={`tab-${tab}`}
                onClick={() => {
                  setActiveTab(tab);
                  if (tab === "Chats") {
                    const now = Date.now();
                    setChatsLastViewed(now);
                    localStorage.setItem("tendr:chatsLastViewed", now.toString());
                  }
                }}
                style={{ padding: "7px 16px", borderRadius: 100, fontSize: 13, fontWeight: 600, fontFamily: font, cursor: "pointer", border: "1.5px solid", transition: "all 0.18s", flexShrink: 0, position: "relative",
                  borderColor: activeTab === tab ? "#C47A2E" : "rgba(139,69,19,0.18)",
                  background: activeTab === tab ? "#C47A2E" : "#fff",
                  color: activeTab === tab ? "#fff" : "#6B3A1F",
                  boxShadow: activeTab === tab ? "0 3px 10px rgba(196,122,46,0.25)" : "none",
                }}
              >
                {tab}
                {counts[tab] > 0 && (
                  <span style={{ marginLeft: 5, fontSize: 10.5, fontWeight: 700,
                    background: activeTab === tab ? "rgba(255,255,255,0.25)" : "rgba(196,122,46,0.1)",
                    color: activeTab === tab ? "#fff" : "#C47A2E",
                    borderRadius: 100, padding: "1px 6px" }}>
                    {counts[tab]}
                  </span>
                )}
                {tab === "Chats" && unreadChats > 0 && activeTab !== "Chats" && (
                  <span style={{ position: "absolute", top: -4, right: -4, width: 17, height: 17, borderRadius: "50%", background: "#DC2626", color: "#fff", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #F8F4EF" }}>
                    {unreadChats > 9 ? "9+" : unreadChats}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Ongoing tab — event plan cards + pending vendor chat cards in one unified block */}
          {(activeTab === "In Progress" || activeTab === "Not Completed") ? (
            (loading || loadingChats) ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
                {[0,1,2].map(i => (
                  <div key={i} style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(139,69,19,0.1)", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ height: 20, width: "40%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                    <div style={{ height: 14, width: "65%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                    <div style={{ height: 14, width: "50%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 && (activeTab !== "In Progress" || (ongoingVendorChats.length === 0 && !showPlanningCard)) ? (
              <div style={{ textAlign: "center", padding: "56px 24px", background: "#FFFCF5", borderRadius: 16, border: "1.5px dashed rgba(196,122,46,0.25)" }}>
                <div style={{ marginBottom: 14, display: "flex", justifyContent: "center" }}><ClipboardList size={40} color="#C47A2E" /></div>
                <h4 style={{ fontSize: 18, fontWeight: 700, color: "#2C1A0E", margin: "0 0 8px" }}>
                  {activeTab === "In Progress" ? "No bookings in progress" : "Nothing here"}
                </h4>
                <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: 0 }}>
                  {activeTab === "In Progress" ? "Your submitted events will appear here." : "Bookings that never got finalised before their event date will appear here."}
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

                {/* ── Smart Plan — Waiting for Approval card (In Progress only — not relevant
                     once the event date has passed without ever being finalised) ── */}
                {activeTab === "In Progress" && (() => {
                  try {
                    const sp = JSON.parse(localStorage.getItem("tendr_smart_plan") || "null");
                    if (!sp) return null;
                    const slots = sp.vendorSlots || [];
                    const CAT_EMOJI = { Caterer: <UtensilsCrossed size={16} />, Decorator: <Flower2 size={16} />, Photographer: <Camera size={16} />, "DJ Setup": <Music2 size={16} /> };
                    const statusColor = s => s === 'Confirmed' ? '#16a34a' : s === 'Chatting' ? '#d97706' : s === 'Declined' ? '#dc2626' : 'rgba(107, 58, 31, 0.7)';
                    return (
                      <div style={{ background: "linear-gradient(135deg,#FFFCF5,#fff9f0)", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.3)", boxShadow: "0 2px 12px rgba(196,122,46,0.1)", padding: "18px 22px", marginBottom: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center" }}><Sparkles size={18} color="#fff" /></div>
                            <div>
                              <div style={{ fontSize: 15, fontWeight: 800, color: "#2C1A0E" }}>Smart Plan — {sp.eventDetails?.eventType || "Event"}</div>
                              <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>Tendr is coordinating your vendors</div>
                            </div>
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 12px", borderRadius: 100, background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a", display: "inline-flex", alignItems: "center", gap: 4 }}><Hourglass size={11} /> Waiting for Approval</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 14 }}>
                          {slots.map((s, i) => (
                            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 12px", background: "#fff", borderRadius: 10, border: "1px solid rgba(196,122,46,0.12)" }}>
                              <span style={{ fontSize: 16, display: "flex" }}>{CAT_EMOJI[s.category] || <Tag size={16} />}</span>
                              <span style={{ fontSize: 13, fontWeight: 600, color: "#2C1A0E", flex: 1 }}>{s.vendorName || s.category}</span>
                              <span style={{ fontSize: 11, fontWeight: 700, color: statusColor(s.status) }}>{s.status || 'Pending'}</span>
                            </div>
                          ))}
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                          <button onClick={() => navigate("/plan-event/form?bookingType=let-us-do-it")}
                            style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                            View Plan →
                          </button>
                          <button onClick={() => { if (window.confirm("Clear your Smart Plan?")) { localStorage.removeItem("tendr_smart_plan"); window.location.reload(); } }}
                            style={{ padding: "9px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "rgba(107, 58, 31, 0.7)", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                            Clear
                          </button>
                        </div>
                      </div>
                    );
                  } catch { return null; }
                })()}

                {/* ── Planning in Progress card — shown as soon as form is filled ── */}
                {activeTab === "In Progress" && showPlanningCard && (
                  <div style={{ background: "linear-gradient(135deg,#FFFCF5,#fff9f0)", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.25)", boxShadow: "0 2px 12px rgba(196,122,46,0.08)", padding: "18px 22px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center" }}><Pencil size={16} color="#fff" /></div>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: "#2C1A0E" }}>
                            {formData.eventType ? `${formData.eventType} Event` : "Event Planning in Progress"}
                          </div>
                          <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>
                            {bookingType === "let-us-do-it" ? "Let Us Do It — Concierge" : "You Do It — Self Service"}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 12px", borderRadius: 100, background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a" }}>
                        Planning in Progress
                      </span>
                    </div>

                    {/* Form details as pills */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 12 }}>
                      {[
                        formData.eventType && { icon: <PartyPopper size={12} />, text: formData.eventType },
                        formData.date      && { icon: <Calendar size={12} />, text: formData.date },
                        formData.guests    && { icon: <Users size={12} />, text: `${formData.guests} guests` },
                        formData.location  && { icon: <MapPin size={12} />, text: formData.location },
                      ].filter(Boolean).map(({ icon, text }) => (
                        <span key={text} style={{ fontSize: 12, fontWeight: 600, background: "#fff", border: "1.5px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "3px 11px", color: "#6B3A1F", display: "inline-flex", alignItems: "center", gap: 4 }}>
                          {icon} {text}
                        </span>
                      ))}
                    </div>

                    {/* Selected services */}
                    {selectedServices.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", alignSelf: "center" }}>Services:</span>
                        {selectedServices.map(s => (
                          <span key={s} style={{ fontSize: 12, fontWeight: 600, background: "rgba(196,122,46,0.08)", border: "1px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "2px 10px", color: "#C47A2E" }}>{s}</span>
                        ))}
                      </div>
                    )}

                    {/* Pinned messages from all active vendor conversations */}
                    {(() => {
                      const allPinned = conversations
                        .filter(c => c.chatType === "vendor")
                        .flatMap(c => (c.pinnedMessages || [])
                          .map(m => ({
                            text: typeof m === "string" ? m : m.content || m.text,
                            vendor: c.vendorName || "Vendor",
                            service: c.serviceType || "",
                          }))
                        )
                        .filter(m => m.text);
                      if (!allPinned.length) return null;
                      return (
                        <div style={{ marginBottom: 14 }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 7, display: "flex", alignItems: "center", gap: 4 }}>
                            <Pin size={11} /> Pinned from Chats
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                            {allPinned.map((m, i) => (
                              <div key={i} style={{ background: "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 12.5, color: "#6B3A1F", border: "1px solid rgba(196,122,46,0.15)", display: "flex", gap: 8, alignItems: "flex-start" }}>
                                <span style={{ color: "#C47A2E", flexShrink: 0 }}>•</span>
                                <span style={{ flex: 1 }}>{m.text}</span>
                                <span style={{ fontSize: 11, color: "#bbb", flexShrink: 0 }}>({m.vendor})</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button onClick={() => navigate("/listings")}
                        style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 2px 8px rgba(196,122,46,0.3)" }}>
                        Browse Vendors →
                      </button>
                      <button onClick={() => openBookVendors()}
                        style={{ padding: "8px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}>
                        Edit Details
                      </button>
                    </div>
                  </div>
                )}

                {/* EventPlan cards (submitted/draft) */}
                {filtered.map((plan) => (
                  <div key={plan._id} style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 2px 12px rgba(139,69,19,0.06)", padding: "20px 24px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E" }}>{plan.eventType || "Event"}</span>
                          {statusBadge(isPastUnbooked(plan) ? "cancelled" : plan.status)}
                        </div>
                        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: "#6B3A1F" }}>
                          {plan.date     && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Calendar size={13} /> {plan.date}</span>}
                          {plan.location && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><MapPin size={13} /> {plan.location}</span>}
                          {plan.guests   && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Users size={13} /> {plan.guests} guests</span>}
                          {plan.categoryBudgets && Object.entries(plan.categoryBudgets).map(([cat, amt]) => (
                            <span key={cat} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><IndianRupee size={13} /> {cat}: ₹{Number(amt).toLocaleString("en-IN")}</span>
                          ))}
                        </div>
                        {plan.bookingSummary && (
                          <div style={{ marginTop: 10, background: "rgba(196,122,46,0.05)", borderRadius: 10, padding: "10px 14px", fontSize: 12.5, color: "#6B3A1F", lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word", border: "1px solid rgba(196,122,46,0.12)" }}>
                            <span style={{ fontWeight: 700, color: "#C47A2E", display: "inline-flex", alignItems: "center", gap: 4 }}><ClipboardList size={13} /> Booking Summary: </span>{plan.bookingSummary}
                          </div>
                        )}
                        {/* Pinned messages from vendor chats */}
                        {(() => {
                          const planConvos = conversations.filter(c =>
                            c.customerId?._id?.toString() === plan.customerId?.toString() ||
                            c.customerId?.toString() === plan.customerId?.toString()
                          );
                          const allPinned = planConvos.flatMap(c => (c.pinnedMessages || []).map(m => ({
                            text: typeof m === "string" ? m : m.content || m.text,
                            vendor: c.vendorName || c.vendorId?.name || "Vendor",
                          }))).filter(m => m.text);
                          if (!allPinned.length) return null;
                          return (
                            <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 5 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.06em", display: "inline-flex", alignItems: "center", gap: 4 }}><Pin size={11} /> Pinned from chats</span>
                              {allPinned.map((m, mi) => (
                                <div key={mi} style={{ background: "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 12.5, color: "#6B3A1F", border: "1px solid rgba(196,122,46,0.15)", display: "flex", gap: 6 }}>
                                  <span style={{ color: "#C47A2E", flexShrink: 0 }}>•</span>
                                  <span style={{ flex: 1, lineHeight: 1.5 }}>{m.text} <span style={{ color: "#bbb", fontSize: 11 }}>({m.vendor})</span></span>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Review & Pay actions */}
                    <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {plan.status !== "completed" && (
                        finalisedCount > 0 ? (
                          <button
                            onClick={() => navigate("/booking/review")}
                            style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 3px 10px rgba(196,122,46,0.3)" }}
                          >
                            Review & Pay →
                          </button>
                        ) : (
                          <button
                            onClick={() => navigate("/listings")}
                            style={{ padding: "8px 18px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#6B3A1F", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}
                          >
                            Select Vendors →
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}

                {/* Pending vendor chat cards (awaiting admin approval) */}
                {activeTab === "In Progress" && ongoingVendorChats.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: filtered.length > 0 ? 8 : 0 }}>
                    {ongoingVendorChats.map(convo => (
                <div key={convo._id} style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 2px 12px rgba(139,69,19,0.06)", padding: "18px 22px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 38, height: 38, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 15, flexShrink: 0 }}>
                        {(() => { const vid = typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId; const nm = vid ? (convo.vendorName || convo.vendorId?.name || "V") : (convo.serviceType || convo.vendorName || "V"); return nm[0]?.toUpperCase(); })()}
                      </div>
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E" }}>
                          {(() => { const vid = typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId; return vid ? (convo.vendorName || convo.vendorId?.name || "Vendor Chat") : (convo.serviceType || convo.vendorName || "Tendr Team"); })()}
                        </div>
                        <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>
                          {convo.serviceType || convo.vendorServiceType || "Vendor"} · Chat started {new Date(convo.createdAt).toLocaleDateString("en-IN")}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 12px", borderRadius: 100, background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a" }}>
                      ⏳ In Process — Awaiting Team Approval
                    </span>
                  </div>
                  {/* Event form details — from conversation OR fall back to Redux form data */}
                  {(() => {
                    const details = (convo.eventDetails && Object.values(convo.eventDetails).some(Boolean))
                      ? convo.eventDetails
                      : formData;
                    const lines = [
                      details.eventType && { k: "Event",    v: details.eventType },
                      details.date      && { k: "Date",     v: details.date },
                      details.guests    && { k: "Guests",   v: details.guests },
                      details.location  && { k: "City",     v: details.location },
                    ].filter(Boolean);
                    if (!lines.length) return null;
                    return (
                      <div style={{ background: "rgba(196,122,46,0.04)", borderRadius: 10, padding: "10px 14px", border: "1px solid rgba(196,122,46,0.12)", display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 6 }}>
                        {lines.map(({ k, v }) => (
                          <span key={k} style={{ fontSize: 12, background: "#fff", border: "1px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "2px 10px", color: "#6B3A1F" }}>
                            <b style={{ color: "#C47A2E" }}>{k}:</b> {v}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                  {/* Pinned messages from this conversation */}
                  {(convo.pinnedMessages || []).length > 0 && (
                    <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.06em", display: "inline-flex", alignItems: "center", gap: 4 }}><Pin size={11} /> Pinned</span>
                      {(convo.pinnedMessages || []).map((m, mi) => {
                        const text = typeof m === "string" ? m : m.content || m.text;
                        if (!text) return null;
                        return (
                          <div key={mi} style={{ background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, color: "#6B3A1F", border: "1px solid rgba(196,122,46,0.15)" }}>
                            • {text}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center" }}>
                    <button
                      onClick={() => openExistingChat(convo._id, { _id: typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId, name: convo.vendorName, serviceType: convo.serviceType, approved: convo.chatApproved })}
                      style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                      Open Chat →
                    </button>
                    <button
                      onClick={() => handleDeleteChat(convo._id)}
                      disabled={deletingChat === convo._id}
                      style={{ padding: "8px 14px", borderRadius: 10, border: "1.5px solid #fca5a5", background: "#fff5f5", color: "#c0392b", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font, opacity: deletingChat === convo._id ? 0.6 : 1, display: "inline-flex", alignItems: "center", gap: 5 }}>
                      {deletingChat === convo._id ? "Deleting…" : <><Trash2 size={13} /> Delete Request</>}
                    </button>
                  </div>
                </div>
              ))}
                  </div>
                )}
              </div>
            )
          ) : null}

          {/* Chats tab */}
          {activeTab === "Chats" && (
            loadingChats ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {[0,1].map(i => (
                  <div key={i} style={{ background: "#FFFCF5", borderRadius: 14, border: "1.5px solid rgba(139,69,19,0.1)", padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                      <div style={{ height: 16, width: "35%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                      <div style={{ height: 12, width: "20%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                    </div>
                    <div style={{ height: 34, width: 110, borderRadius: 10, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                  </div>
                ))}
              </div>
            ) : visibleChats.length === 0 ? (
              <div style={{ textAlign: "center", padding: "56px 24px", background: "#FFFCF5", borderRadius: 16, border: "1.5px dashed rgba(196,122,46,0.25)" }}>
                <div style={{ marginBottom: 14, display: "flex", justifyContent: "center" }}><MessageCircle size={40} color="#C47A2E" /></div>
                <h4 style={{ fontSize: 18, fontWeight: 700, color: "#2C1A0E", margin: "0 0 8px" }}>No team chats yet</h4>
                <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 16px" }}>When our team starts coordinating your event, conversations will appear here.</p>
                <button onClick={() => openBookVendors()} style={{ padding: "10px 24px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: font, cursor: "pointer" }}>Plan an Event →</button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {visibleChats.map((convo) => (
                  <div key={convo._id} style={{ background: "#FFFCF5", borderRadius: 14, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 2px 10px rgba(139,69,19,0.05)", padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 14, flexShrink: 0 }}>
                        {convo.chatType === 'vendor' ? ((convo.vendorName || convo.vendorId?.name || "V")[0].toUpperCase()) : convo.chatType === 'support' ? <Handshake size={16} /> : <Sparkles size={16} />}
                      </div>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                          <span style={{ fontSize: 15, fontWeight: 700, color: "#2C1A0E" }}>
                            {convo.chatType === 'vendor'
                              ? (() => { const vid = typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId; return vid ? (convo.vendorName || convo.vendorId?.name || "Vendor Chat") : (convo.serviceType || convo.vendorName || "Tendr Team"); })()
                              : convo.chatType === 'support' ? "Tendr Support" : "Tendr Concierge"}
                          </span>
                          <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 100,
                            background: convo.chatType === 'vendor' ? "#f0fdf4" : convo.chatType === 'support' ? "#eff6ff" : "#f5f3ff",
                            color: convo.chatType === 'vendor' ? "#15803d" : convo.chatType === 'support' ? "#0369a1" : "#7c3aed",
                            border: "1px solid currentColor" }}>
                            {convo.chatType === 'vendor' ? (convo.vendorServiceType || convo.vendorId?.serviceType || "Vendor") : convo.chatType === 'support' ? "Support" : "Event Planning"}
                          </span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                          <div style={{ fontSize: 12, color: "#bbb" }}>Started {new Date(convo.createdAt).toLocaleDateString("en-IN")}</div>
                          {convo.chatType === 'vendor' && !convo.chatApproved && (
                            <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 8px", borderRadius: 100, background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a" }}>Pending approval</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <button
                        onClick={() => {
                          if (convo.chatType === 'vendor') {
                            openExistingChat(convo._id, {
                              _id: typeof convo.vendorId === 'object' ? convo.vendorId?._id : convo.vendorId,
                              name: convo.vendorName || convo.vendorId?.name || "Vendor",
                              serviceType: convo.serviceType || convo.vendorId?.serviceType,
                              approved: convo.chatApproved,
                            });
                          } else {
                            navigate("/chat", { state: { vendor: { _id: "concierge", name: convo.chatType === 'support' ? "Tendr Support" : "Tendr Concierge", approved: true }, from: convo.chatType === 'support' ? "support" : "concierge" } });
                          }
                        }}
                        style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: font, cursor: "pointer", whiteSpace: "nowrap" }}
                      >
                        Open Chat →
                      </button>
                      {/* Only vendor chats can be deleted by the customer */}
                      {convo.chatType === 'vendor' && (
                        <button
                          onClick={() => handleDeleteChat(convo._id)}
                          disabled={deletingChat === convo._id}
                          title="Delete this chat permanently"
                          style={{ width: 34, height: 34, borderRadius: "50%", border: "1.5px solid #fca5a5", background: "#fff5f5", color: "#c0392b", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: deletingChat === convo._id ? 0.6 : 1 }}
                        >
                          {deletingChat === convo._id ? "…" : <Trash2 size={14} />}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* Gift Hampers tab — placed orders */}
          {activeTab === "Gift Hampers" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", letterSpacing: 0.5 }}>YOUR ORDERS</span>
                <button onClick={() => navigate("/gift-hampers-cakes")}
                  style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font }}>
                  + New Order
                </button>
              </div>

              {ghOrdersLoading ? (
                <div style={{ textAlign: "center", padding: "40px", color: "rgba(107, 58, 31, 0.7)" }}>Loading orders…</div>
              ) : ghOrders.length === 0 ? (
                <EmptyState
                  icon={<Gift size={40} color="#C47A2E" />}
                  title="No orders yet"
                  description="Browse our gift hampers and place your first order."
                  action={{ label: "Browse Gift Hampers →", onClick: () => navigate("/gift-hampers-cakes") }}
                />
              ) : (
                ghOrders.map(order => {
                  const canCancel = !["delivered", "cancelled"].includes(order.status);
                  return (
                    <div key={order._id} style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.18)", padding: "18px 20px", boxShadow: "0 2px 8px rgba(196,122,46,0.06)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E" }}>Order — {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
                          <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Deliver to: {order.city}</div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <Badge status={order.status} />
                          <span style={{ fontSize: 15, fontWeight: 900, color: "#C47A2E" }}>₹{order.totalAmount.toLocaleString("en-IN")}</span>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
                        {order.items.map((item, i) => (
                          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#6B3A1F" }}>
                            <span>{item.productName} ×{item.quantity}</span>
                            <span style={{ fontWeight: 600 }}>₹{item.subtotal.toLocaleString("en-IN")}</span>
                          </div>
                        ))}
                      </div>

                      {canCancel && (
                        <Button
                          variant="danger"
                          size="sm"
                          fullWidth
                          disabled={cancellingGhOrder === order._id}
                          loading={cancellingGhOrder === order._id}
                          onClick={() => cancelGhOrder(order._id)}
                        >
                          {cancellingGhOrder === order._id ? "Cancelling…" : "Cancel Order"}
                        </Button>
                      )}
                      {order.status === "cancelled" && (
                        <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", textAlign: "center", padding: "6px 0" }}>
                          Cancelled — refund will be processed manually within 3–5 days
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Event cards — all tabs except Ongoing, Chats, Gift Hampers */}
          {activeTab !== "In Progress" && activeTab !== "Not Completed" && activeTab !== "Chats" && activeTab !== "Gift Hampers" && activeTab !== "Party Hub" && (loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {[0,1,2].map(i => (
                <div key={i} style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(139,69,19,0.1)", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ height: 20, width: "40%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                  <div style={{ height: 14, width: "60%", borderRadius: 8, background: "linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: "center", padding: "56px 24px", background: "#FFFCF5", borderRadius: 16, border: "1.5px dashed rgba(196,122,46,0.25)" }}>
              <div style={{ marginBottom: 14, display: "flex", justifyContent: "center" }}><Calendar size={40} color="#C47A2E" /></div>
              <h4 style={{ fontSize: 18, fontWeight: 700, color: "#2C1A0E", margin: "0 0 8px" }}>
                {activeTab === "All" ? "No events yet" : `No ${activeTab.toLowerCase()} events`}
              </h4>
              <p style={{ fontSize: 14, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 20px" }}>
                {activeTab === "All" ? "Start planning your first event with Tendr." : ""}
              </p>
              {activeTab === "All" && (
                <>
                <button onClick={() => openBookVendors()}
                  style={{ background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", border: "none", borderRadius: 10, padding: "11px 24px", fontSize: 14, fontWeight: 700, fontFamily: font, cursor: "pointer", boxShadow: "0 4px 14px rgba(196,122,46,0.3)" }}>
                  Plan an Event →
                </button>
                <div style={{ marginTop: 28, background: "linear-gradient(135deg,#2C1A0E,#3D2210)", borderRadius: 16, padding: "18px 20px", display: "flex", alignItems: "center", gap: 16, textAlign: "left", maxWidth: 400, margin: "28px auto 0" }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(196,122,46,0.2)", border: "1.5px solid rgba(196,122,46,0.35)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Gift size={24} color="#CCAB4A" /></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.13em", textTransform: "uppercase", color: "#CCAB4A" }}>Coming Soon</span>
                    </div>
                    <p style={{ fontSize: 13.5, fontWeight: 700, color: "#fff", margin: "0 0 2px" }}>Planning something small?</p>
                    <p style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", margin: 0, lineHeight: 1.4 }}>Tendr Celebration Kits — under ₹2K, delivered to your door.</p>
                  </div>
                </div>
                </>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {filtered.map((plan) => (
                <div key={plan._id}
                  style={{ background: "#FFFCF5", borderRadius: 16, border: "1.5px solid rgba(139,69,19,0.1)", boxShadow: "0 2px 12px rgba(139,69,19,0.06)", padding: "20px 24px", transition: "box-shadow 0.2s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 6px 24px rgba(139,69,19,0.1)")}
                  onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "0 2px 12px rgba(139,69,19,0.06)")}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E" }}>{plan.eventName}</span>
                        {statusBadge(isPastUnbooked(plan) ? "cancelled" : plan.status)}
                        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 100, background: plan.bookingType === "you-do-it" ? "#eff6ff" : "#f5f3ff", color: plan.bookingType === "you-do-it" ? "#0369a1" : "#7c3aed", border: "1px solid currentColor", fontWeight: 600 }}>
                          {plan.bookingType === "you-do-it" ? "You Do It" : "Let Us Do It"}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 13, color: "#6B3A1F" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><ClipboardList size={13} /> {plan.eventType}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Calendar size={13} /> {plan.date}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><MapPin size={13} /> {plan.location}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Users size={13} /> {plan.guests} guests</span>
                        {plan.categoryBudgets && Object.entries(plan.categoryBudgets).map(([cat, amt]) => (
                          <span key={cat} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><IndianRupee size={13} /> {cat}: ₹{Number(amt).toLocaleString("en-IN")}</span>
                        ))}
                      </div>
                      {plan.selectedServices?.length > 0 && (
                        <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {plan.selectedServices.map((s) => (
                            <span key={s} style={{ fontSize: 11, padding: "2px 9px", borderRadius: 100, background: "rgba(196,122,46,0.08)", color: "#C47A2E", border: "1px solid rgba(196,122,46,0.2)", fontWeight: 600 }}>{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
                      <div style={{ fontSize: 11, color: "#bbb", whiteSpace: "nowrap" }}>
                        {new Date(plan.createdAt).toLocaleDateString("en-IN")}
                      </div>
                      <button
                        onClick={() => handleRemovePlan(plan._id)}
                        disabled={removingPlan === plan._id}
                        title="Remove from dashboard"
                        style={{ width: 28, height: 28, borderRadius: "50%", border: "1.5px solid #fca5a5", background: "#fff5f5", color: "#c0392b", fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: removingPlan === plan._id ? 0.6 : 1 }}
                      >
                        {removingPlan === plan._id ? "…" : <Trash2 size={13} />}
                      </button>
                    </div>
                  </div>

                  {/* Pre-event checklist — upcoming events */}
                  {plan.status === "in_progress" && (() => {
                    const items = getChecklist(plan);
                    const checked = planChecklists[plan._id] || {};
                    const doneCount = items.filter(i => checked[i]).length;
                    return (
                      <div style={{ marginTop: 14, borderTop: "1px solid rgba(196,122,46,0.1)", paddingTop: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.07em", display: "inline-flex", alignItems: "center", gap: 4 }}><ListChecks size={12} /> Pre-event Checklist</span>
                          <span style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", fontWeight: 600 }}>{doneCount}/{items.length} done</span>
                        </div>
                        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6, msOverflowStyle: "none", scrollbarWidth: "none" }}>
                          {items.map(item => {
                            const done = !!checked[item];
                            return (
                              <button
                                key={item}
                                onClick={() => toggleChecklistItem(plan._id, item)}
                                style={{ display: "flex", alignItems: "center", gap: 7, flexShrink: 0, padding: "7px 13px", borderRadius: 100, border: `1.5px solid ${done ? "#C47A2E" : "rgba(196,122,46,0.22)"}`, background: done ? "rgba(196,122,46,0.1)" : "#fff", cursor: "pointer", fontFamily: font, transition: "all 0.15s" }}
                              >
                                <span style={{ width: 16, height: 16, borderRadius: "50%", border: `2px solid ${done ? "#C47A2E" : "rgba(196,122,46,0.35)"}`, background: done ? "#C47A2E" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all 0.15s" }}>
                                  {done && <Check size={10} color="#fff" strokeWidth={3} />}
                                </span>
                                <span style={{ fontSize: 12, fontWeight: done ? 700 : 500, color: done ? "#C47A2E" : "#6B3A1F", textDecoration: done ? "line-through" : "none", whiteSpace: "nowrap" }}>{item}</span>
                              </button>
                            );
                          })}
                        </div>
                        <style>{`.checklist-scroll::-webkit-scrollbar{display:none}`}</style>
                      </div>
                    );
                  })()}

                  {/* Pinned messages — completed events */}
                  {plan.status === "completed" && (() => {
                    const planConvos = conversations.filter(c =>
                      c.customerId?._id?.toString() === plan.customerId?.toString() ||
                      c.customerId?.toString() === plan.customerId?.toString()
                    );
                    const allPinned = planConvos
                      .flatMap(c => (c.pinnedMessages || []).map(m => ({
                        text: typeof m === "string" ? m : m.content || m.text,
                        vendor: c.vendorName || c.vendorId?.name || "Vendor",
                      })))
                      .filter(m => m.text);
                    if (!allPinned.length) return null;
                    const open = !!expandedPinned[plan._id];
                    return (
                      <div style={{ marginTop: 14, borderTop: "1px solid rgba(196,122,46,0.1)", paddingTop: 12 }}>
                        <button
                          onClick={() => setExpandedPinned(prev => ({ ...prev, [plan._id]: !prev[plan._id] }))}
                          style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: font }}
                        >
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#C47A2E", display: "inline-flex", alignItems: "center", gap: 4 }}><Pin size={13} /> Pinned Messages ({allPinned.length})</span>
                          <span style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>{open ? "▲ hide" : "▼ show"}</span>
                        </button>
                        {open && (
                          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                            {allPinned.map((m, i) => (
                              <div key={i} style={{ background: "rgba(196,122,46,0.04)", borderRadius: 9, padding: "8px 12px", fontSize: 12.5, color: "#6B3A1F", border: "1px solid rgba(196,122,46,0.15)", display: "flex", gap: 8, alignItems: "flex-start" }}>
                                <span style={{ color: "#C47A2E", flexShrink: 0, marginTop: 1, display: "flex" }}><Pin size={13} /></span>
                                <span style={{ flex: 1, lineHeight: 1.5 }}>{m.text}</span>
                                <span style={{ fontSize: 11, color: "#bbb", flexShrink: 0, marginTop: 2 }}>({m.vendor})</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Resume Planning — for submitted/draft plans not yet booked */}
                  {["submitted", "draft"].includes(plan.status) && !isPastUnbooked(plan) && (
                    <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button
                        onClick={() => openBookVendors()}
                        style={{ padding: "9px 20px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, boxShadow: "0 3px 10px rgba(196,122,46,0.25)" }}
                      >
                        Continue Planning →
                      </button>
                    </div>
                  )}

                  {/* 4 download buttons — shown for Upcoming (in_progress) plans.
                      One block per booking, not per tab: only the first-created
                      in_progress tab of this booking (conversationId) renders it,
                      aggregating every tab sharing that booking. */}
                  {plan.status === "in_progress" && (() => {
                    const bookingKey = bookingKeyOf(plan);
                    const bookingTabs = inProgressByBooking[bookingKey] || [plan];
                    if (bookingTabs[0]._id !== plan._id) return null;

                    const firstNonEmpty = (field) => {
                      for (const t of bookingTabs) { if (t[field]) return t[field]; }
                      return "";
                    };
                    const eventSummary = {
                      eventType: firstNonEmpty("eventType"),
                      date: firstNonEmpty("date"),
                      location: firstNonEmpty("location"),
                      guests: firstNonEmpty("guests"),
                    };

                    // finalisedVendors is a populated Map per tab: { "Caterer": vendorDoc, ... } —
                    // merge across every tab in this booking into one combined vendor lineup
                    const finEntries = bookingTabs
                      .flatMap(t => Object.entries(t.finalisedVendors || {}))
                      .filter(([, v]) => v);

                    // Build confirmedVendors for Event Details PDF (needs name + serviceType)
                    const confirmedVendors = finEntries
                      .map(([serviceType, v]) => ({
                        name: typeof v === 'object' ? (v.name || serviceType) : serviceType,
                        serviceType,
                        _id: typeof v === 'object' ? v._id : null,
                      }));

                    // Per-service amounts using each vendor's listed price
                    const serviceAmounts = finEntries.length > 0
                      ? finEntries.map(([serviceType, v]) => ({
                          category: serviceType,
                          amount: typeof v === 'object' ? (v.price || v.startingPrice || 0) : 0,
                        }))
                      : null;

                    // Combined amount paid across every tab in this booking
                    const totalAmount = bookingTabs.reduce((sum, t) => sum + (Number(t.totalAmount || t.amount) || 0), 0);
                    const anyNotBaatKaro = bookingTabs.some(t => !t.isBaatKaro);
                    return (
                      <div style={{ marginTop: 14, borderTop: "1px solid rgba(196,122,46,0.1)", paddingTop: 14 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Your Documents</div>
                        <div className="plan-card-actions" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                          {(() => {
                            const pdfUserName = user?.accountType === 'company' && user?.companyName ? `${user.name} — ${user.companyName}` : user?.name;

                            // Build pinned messages dict keyed by vendorId/vendorName for the PDF —
                            // scoped to this booking's own conversation thread
                            const planConvos = conversations.filter(c => String(c._id) === bookingKey);
                            const pinnedMsgDict = {};
                            planConvos.forEach(c => {
                              const msgs = (c.pinnedMessages || []).map(m => typeof m === "string" ? m : m.content || m.text).filter(Boolean);
                              if (msgs.length) {
                                if (c.vendorId?._id) pinnedMsgDict[c.vendorId._id.toString()] = msgs;
                                if (c.vendorName)    pinnedMsgDict[c.vendorName] = msgs;
                              }
                            });

                            // Collect pinned photos from chat conversations
                            const pinnedPhotosList = planConvos.flatMap(c =>
                              (c.pinnedMessages || [])
                                .filter(m => typeof m === "object" && (m.type === "image" || m.imageUrl || m.mediaUrl))
                                .map(m => ({ url: m.imageUrl || m.mediaUrl || m.url, vendor: c.vendorName || "" }))
                            ).filter(p => p.url);

                            // Vendor portfolio photo URLs keyed by vendorId
                            const vendorPhotoUrls = Object.fromEntries(
                              finEntries
                                .filter(([, v]) => typeof v === "object" && v._id)
                                .map(([, v]) => [
                                  String(v._id),
                                  (v.portfolioPhotos?.[0]) || v.image || null,
                                ])
                                .filter(([, url]) => url)
                            );

                            // Vendor pricing dict keyed by vendor name
                            const vendorPricingDict = Object.fromEntries(
                              finEntries
                                .filter(([, v]) => typeof v === "object")
                                .map(([, v]) => [v.name || "", v.price || v.startingPrice || 0])
                                .filter(([, p]) => p)
                            );

                            return (<>
                            <button disabled={pdfGenerating} onClick={() => { setPdfGenerating(true); try { generateInvoicePDF({ eventSummary, confirmedVendors, amount: totalAmount, orderId: plan.orderId, paymentId: plan.paymentId, userName: pdfUserName, serviceAmounts }); } finally { setPdfGenerating(false); } }}
                              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "11px 6px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#FFFCF5", color: "#C47A2E", fontSize: 11, fontWeight: 700, cursor: pdfGenerating ? "not-allowed" : "pointer", fontFamily: font }}>
                              <Receipt size={18} />Invoice
                            </button>
                            <button disabled={pdfGenerating} onClick={async () => { setPdfGenerating(true); try { const stored = JSON.parse(localStorage.getItem("tendr_dayof") || "{}"); await generateTimelinePDF({ slots: stored.slots || [], eventSummary, userName: pdfUserName }); } finally { setPdfGenerating(false); } }}
                              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "11px 6px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#FFFCF5", color: "#C47A2E", fontSize: 11, fontWeight: 700, cursor: pdfGenerating ? "not-allowed" : "pointer", fontFamily: font }}>
                              <Calendar size={18} />Timeline
                            </button>
                            {anyNotBaatKaro && (
                            <button disabled={pdfGenerating} onClick={async () => { setPdfGenerating(true); try { await generateInvitationPDF({ eventSummary, confirmedVendors, userName: pdfUserName, eventTime: plan.eventTime || "", personName: plan.personName || "", venueAddress: plan.venueAddress || "" }); } finally { setPdfGenerating(false); } }}
                              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "11px 6px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", background: "#FFFCF5", color: "#C47A2E", fontSize: 11, fontWeight: 700, cursor: pdfGenerating ? "not-allowed" : "pointer", fontFamily: font }}>
                              <Mail size={18} />Invitation
                            </button>
                            )}
                            <button disabled={pdfGenerating} onClick={async () => { setPdfGenerating(true); try { await generateEventDetailsPDF({ eventSummary, confirmedVendors, pinnedMessages: pinnedMsgDict, pinnedPhotos: pinnedPhotosList, vendorPhotos: vendorPhotoUrls, vendorPricing: vendorPricingDict, userName: pdfUserName, orderId: plan.orderId }); } finally { setPdfGenerating(false); } }}
                              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "11px 6px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#2C1A0E,#6B3A1F)", color: "#CCAB4A", fontSize: 11, fontWeight: 700, cursor: pdfGenerating ? "not-allowed" : "pointer", fontFamily: font }}>
                              <ClipboardList size={18} />{pdfGenerating ? "..." : "Event Details"}
                            </button>
                            </>);
                          })()}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Auto-created invite + RSVP flyer, set by admin's "Mark Payment Done" —
                      see PATCH /admin/event-plans/:id/mark-payment. Also appears, for free,
                      in the Party Hub / Guest List tabs above (both driven by GET /parties). */}
                  {plan.status === "in_progress" && plan.partyInviteId && (
                    <div style={{ marginTop: 14, borderTop: "1px solid rgba(196,122,46,0.1)", paddingTop: 14, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <div style={{ flexShrink: 0, display: "flex" }}><PartyPopper size={24} color="#C47A2E" /></div>
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>Your Invitation & RSVP is ready</div>
                        <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)" }}>Share the link — guests RSVP instantly.</div>
                      </div>
                      <button onClick={() => navigate(`/house-party/invite/${plan.partyInviteId}`)}
                        style={{ padding: "8px 14px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: font, flexShrink: 0 }}>
                        View & Share →
                      </button>
                    </div>
                  )}

                  {/* Change request — only for Upcoming (in_progress) plans */}
                  {plan.status === "in_progress" && (() => {
                    const cr = plan.changeRequest;
                    const s  = changeReqState[plan._id];
                    // Already has a pending request
                    if (cr?.hasRequest && cr?.status === "pending") {
                      return (
                        <div style={{ marginTop: 14, background: "#fffbeb", border: "1.5px solid #fde68a", borderRadius: 12, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                          <Hourglass size={14} color="#b45309" />
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#b45309" }}>Change request sent</div>
                            {cr.message && <div style={{ fontSize: 12, color: "#6B3A1F", marginTop: 2, fontStyle: "italic" }}>"{cr.message}"</div>}
                            <div style={{ fontSize: 11, color: "#bbb", marginTop: 2 }}>Waiting for Tendr team to respond</div>
                          </div>
                        </div>
                      );
                    }
                    // Submitted successfully just now
                    if (s?.done) {
                      return (
                        <div style={{ marginTop: 14, background: "#f0fdf4", border: "1.5px solid #bbf7d0", borderRadius: 12, padding: "12px 16px", fontSize: 13, fontWeight: 600, color: "#15803d", display: "flex", alignItems: "center", gap: 6 }}>
                          <Check size={14} /> Change request submitted. The Tendr team will get back to you shortly.
                        </div>
                      );
                    }
                    // Open input form
                    if (s?.open) {
                      return (
                        <div style={{ marginTop: 14, background: "rgba(196,122,46,0.04)", border: "1.5px solid rgba(196,122,46,0.2)", borderRadius: 12, padding: "14px 16px" }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E", marginBottom: 8 }}>What would you like to change?</div>
                          <textarea
                            value={s.message}
                            onChange={e => setChangeReqState(prev => ({ ...prev, [plan._id]: { ...prev[plan._id], message: e.target.value } }))}
                            rows={3}
                            placeholder="e.g. Change the catering to 100 guests, update the date to 20 June..."
                            style={{ width: "100%", padding: "10px 12px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.25)", fontSize: 13, fontFamily: font, color: "#2C1A0E", outline: "none", resize: "vertical", boxSizing: "border-box", lineHeight: 1.5 }}
                          />
                          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                            <button
                              onClick={() => submitChangeReq(plan._id)}
                              disabled={s.submitting || !s.message?.trim()}
                              style={{ padding: "8px 20px", borderRadius: 9, border: "none", background: s.message?.trim() ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "#e5e7eb", color: s.message?.trim() ? "#fff" : "#aaa", fontSize: 13, fontWeight: 700, cursor: s.message?.trim() ? "pointer" : "not-allowed", fontFamily: font }}
                            >
                              {s.submitting ? "Sending…" : "Submit Request"}
                            </button>
                            <button
                              onClick={() => setChangeReqState(prev => ({ ...prev, [plan._id]: { ...prev[plan._id], open: false } }))}
                              style={{ padding: "8px 14px", borderRadius: 9, border: "1.5px solid rgba(196,122,46,0.2)", background: "#fff", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      );
                    }
                    // Default: show button
                    return (
                      <div style={{ marginTop: 14, background: "rgba(196,122,46,0.05)", border: "1.5px solid rgba(196,122,46,0.18)", borderRadius: 12, padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>Need to change something?</div>
                          <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Date, guest count, vendors, or any other detail</div>
                        </div>
                        <button
                          onClick={() => openChangeReq(plan._id)}
                          style={{ padding: "8px 18px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: font, whiteSpace: "nowrap", flexShrink: 0, boxShadow: "0 2px 8px rgba(196,122,46,0.3)" }}
                        >
                          Request Change
                        </button>
                      </div>
                    );
                  })()}

                  {/* Cancel Booking — Upcoming plans only */}
                  {plan.status === "in_progress" && (() => {
                    const cs = cancelState[plan._id];
                    if (cs?.done) return null; // already cancelled, row disappears
                    if (cs?.open) {
                      return (
                        <div style={{ marginTop: 10, background: "#fff5f5", border: "1.5px solid #fca5a5", borderRadius: 12, padding: "14px 16px" }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#c0392b", marginBottom: 8 }}>Cancel this booking?</div>
                          <p style={{ fontSize: 12, color: "#6B3A1F", margin: "0 0 10px", lineHeight: 1.5 }}>
                            This action cannot be undone. Please refer to our Cancellation Policy for refund details.
                          </p>
                          <textarea
                            value={cs.reason || ""}
                            onChange={e => setCancelState(prev => ({ ...prev, [plan._id]: { ...prev[plan._id], reason: e.target.value } }))}
                            rows={2}
                            placeholder="Reason for cancellation (optional)"
                            style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: "1.5px solid #fca5a5", fontSize: 12, fontFamily: font, outline: "none", resize: "none", boxSizing: "border-box", color: "#2C1A0E", background: "#fff" }}
                          />
                          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                            <button
                              onClick={() => submitCancel(plan._id)}
                              disabled={cs.submitting}
                              style={{ flex: 1, padding: "9px", borderRadius: 8, border: "none", background: "#c0392b", color: "#fff", fontSize: 13, fontWeight: 700, cursor: cs.submitting ? "not-allowed" : "pointer", fontFamily: font, opacity: cs.submitting ? 0.7 : 1 }}
                            >
                              {cs.submitting ? "Cancelling…" : "Confirm Cancellation"}
                            </button>
                            <button
                              onClick={() => setCancelState(prev => ({ ...prev, [plan._id]: { open: false } }))}
                              style={{ padding: "9px 16px", borderRadius: 8, border: "1.5px solid rgba(0,0,0,0.1)", background: "#fff", color: "#555", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: font }}
                            >
                              Keep Booking
                            </button>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <button
                        onClick={() => setCancelState(prev => ({ ...prev, [plan._id]: { open: true, reason: "", submitting: false } }))}
                        style={{ marginTop: 8, width: "100%", padding: "9px", borderRadius: 10, border: "1.5px dashed #fca5a5", background: "transparent", color: "#c0392b", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: font, transition: "background 0.15s" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(192,57,43,0.04)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                      >
                        Cancel Booking
                      </button>
                    );
                  })()}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ── Past Event Photos ── */}
      {eventPhotoAlbums.length > 0 && (
        <div style={{ maxWidth:900, margin:"0 auto", padding:"0 16px 32px", fontFamily:font }}>
          <div style={{ fontSize:16, fontWeight:800, color:"#2C1A0E", marginBottom:14, display:"flex", alignItems:"center", gap:6 }}><Camera size={16} /> Your Past Event Photos</div>
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            {eventPhotoAlbums.map(album => {
              const isOpen = photoAlbumOpen === album._id;
              const expires = new Date(album.expiresAt);
              const daysLeft = Math.ceil((expires - Date.now()) / (1000 * 60 * 60 * 24));
              return (
                <div key={album._id} style={{ background:"#fff", borderRadius:14, border:"1.5px solid rgba(196,122,46,0.18)", overflow:"hidden" }}>
                  {/* Album header */}
                  <div
                    onClick={() => setPhotoAlbumOpen(isOpen ? null : album._id)}
                    style={{ padding:"12px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", cursor:"pointer" }}
                  >
                    <div>
                      <div style={{ fontSize:14, fontWeight:800, color:"#2C1A0E" }}>
                        {album.eventType || "Event"}{album.eventDate ? ` · ${album.eventDate}` : ""}
                      </div>
                      <div style={{ fontSize:11, color:"rgba(107, 58, 31, 0.7)", marginTop:2 }}>
                        {album.photos.length} photo{album.photos.length !== 1 ? "s" : ""} · available for {daysLeft} more day{daysLeft !== 1 ? "s" : ""}
                      </div>
                    </div>
                    <span style={{ fontSize:13, color:"#C47A2E", fontWeight:700 }}>{isOpen ? "▲ Hide" : "▼ View"}</span>
                  </div>
                  {/* Photo grid */}
                  {isOpen && (
                    <div style={{ padding:"0 14px 14px", display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))", gap:8 }}>
                      {album.photos.map((p, i) => (
                        <a key={i} href={p.url} target="_blank" rel="noopener noreferrer" style={{ display:"block" }}>
                          <img src={p.url} alt={`Event photo ${i+1}`} style={{ width:"100%", aspectRatio:"4/3", objectFit:"cover", borderRadius:8, display:"block" }} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Guided tour */}
      <PageTour
        key={tourKey}
        pageKey="customer-dashboard"
        steps={CUSTOMER_TOUR_STEPS}
        condition={true}
      />

      {/* Dashboard assistant bot */}
      <DashboardAssistant
        onTabChange={(tab) => setActiveTab(tab)}
        onStartTour={() => { localStorage.removeItem("tendr_tour_customer-dashboard"); setTourKey(k => k + 1); }}
      />

      <Footer />
    </div>
  );
}
