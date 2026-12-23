import React, { useEffect, useState, useRef } from "react";
import { Helmet } from "react-helmet-async";
import { getRecommendations, SERVICE_LABELS, fetchConversionRates, reorderByConversion } from "../../utils/recommendationEngine";
import { useRecommendationTracking } from "../../hooks/useRecommendationTracking";
import { EventIdeasPanel } from "../../utils/eventIdeas";
import { useNavigate, useLocation } from "react-router-dom";
import { io } from "socket.io-client";
import { useChatOverlay, useOpenBaatKaroChat } from "../../context/ChatContext";
import { usePriceEstimator } from "../../context/PriceEstimatorContext";
import { mapServiceTypeToSimpleCategory } from "../../utils/priceEstimator";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import { DECOR_FOCUS_AREAS, DECOR_FOCUS_AREA_IDS } from "../../data/decorFocusAreas";

import {
  ChevronRight,
  ChevronLeft,
  Users,
  IndianRupee,
  MapPin,
  Calendar,
  Clock,
  Music,
  Camera,
  Utensils,
  X,
  Plus,
  Briefcase,
  Sparkles,
  Star,
  Check,
  PartyPopper,
  Lightbulb,
  MessageCircle,
  ClipboardList,
  Tag,
  Wrench,
  Smartphone,
  Search,
  Frown,
  Mic,
  ShoppingBag,
  Palette,
  Hourglass,
} from "lucide-react";

import EastIcon from "@mui/icons-material/East";

import { useSelector, useDispatch } from "react-redux";

import {
  setFormData,
  goToNextStep,
  goToPreviousStep,
  showVendorScreenAction,
  backToFormAction,
  addSelectedVendor,
  removeSelectedVendor,
  setBookingType,
  setCategoryBudgets,
  toggleExtraRequirement,
  setCurrentStep,
  setSelectedPerformer,
} from "../../redux/eventPlanningSlice.js";
import { PERFORMER_TYPES } from "../../components/PerformerSuggestions";

import { setFilters } from "../../redux/listingFiltersSlice";
import { selectFunCartItems } from "../../redux/funActivitiesCartSlice.js";
import { selectCartItems as selectGhCartItems } from "../../redux/giftHamperCartSlice.js";

import EventFormSummary from "../../components/EventFormSummary.jsx";
import { getVendors, getSmartPlan, confirmSmartPlan } from "../../apis/vendorApi.js";
import { CHAT_PACKAGES } from "../../utils/chatbot.js";
import AuthModal from "../../components/AuthModal.jsx";
import VendorAvailabilityPrompt from "../../components/VendorAvailabilityPrompt";

const BASE_URL = import.meta.env.VITE_BASE_URL;

import BasicSpeedDial from "../../components/BasicSpeedDial.jsx";
import SelectedVendorsFloat from "../../components/SelectedVendorsFloat";
import JourneyProgress from "../../components/JourneyProgress";
import HamburgerNav from "../../components/HamburgerNav";

const EventPlanning = () => {
  // openChatWithSocket replaced by openConciergeChat — opens the same VendorChatModal window
  const openChatWithSocket = () => { openBaatKaroChat(); };






  const handleGoToTimeline = () => {
    navigate('/prebuilt-timeline');
  };
  const navigate = useNavigate();
  const { openPriceEstimator } = usePriceEstimator();
  const location = useLocation();
  const { openConciergeChat, openVendorChat, openAllBookingsChat } = useChatOverlay();
  const openBaatKaroChat = useOpenBaatKaroChat();
  const { canInstall, triggerInstall } = useInstallPrompt();
  const TRANSITION_MS = 350;
  const [activeModal, setActiveModal] = useState(null);
  const [animating, setAnimating] = useState(false);
  const [smartPlan, setSmartPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState(false);
  const [planErrorMsg, setPlanErrorMsg] = useState("");
  const [vendorOffset, setVendorOffset] = useState({});
  const [expandedCat, setExpandedCat] = useState(null);
  const [spQuickView, setSpQuickView] = useState(null); // vendor shown in smart plan QuickView panel
  const [spProfileView, setSpProfileView] = useState(null); // vendor shown in centered View Profile modal
  const [vendorFullCache, setVendorFullCache] = useState({}); // _id → full vendor data
  // "Should Tendr suggest another vendor if one of these isn't available?" —
  // asked once, right before the final "Confirm Plan" submission. Declared
  // up here (not inside the showVendorScreen&&smartPlan branch below, where
  // submitPlan itself lives) since hooks can't be called conditionally.
  const [availabilityPromptOpen, setAvailabilityPromptOpen] = useState(false);
  const [allowSubstitute, setAllowSubstitute] = useState(null);

  // Fetch full vendor profile (bio, locations, price, etc.) before opening panels
  const openQuickView = async (vendor) => {
    if (!vendor?._id) return;
    if (vendorFullCache[vendor._id]) { setSpQuickView(vendorFullCache[vendor._id]); return; }
    try {
      const res = await fetch(`${import.meta.env.VITE_BASE_URL}/vendors/${vendor._id}`);
      if (res.ok) {
        const data = await res.json();
        const full = { ...vendor, ...(data.vendor || data) };
        setVendorFullCache(p => ({ ...p, [vendor._id]: full }));
        setSpQuickView(full);
      } else { setSpQuickView(vendor); }
    } catch { setSpQuickView(vendor); }
  };
  const openProfile = async (vendor) => {
    if (!vendor?._id) return;
    if (vendorFullCache[vendor._id]) { setSpProfileView(vendorFullCache[vendor._id]); return; }
    try {
      const res = await fetch(`${import.meta.env.VITE_BASE_URL}/vendors/${vendor._id}`);
      if (res.ok) {
        const data = await res.json();
        const full = { ...vendor, ...(data.vendor || data) };
        setVendorFullCache(p => ({ ...p, [vendor._id]: full }));
        setSpProfileView(full);
      } else { setSpProfileView(vendor); }
    } catch { setSpProfileView(vendor); }
  };
  const [showSplitAdjust, setShowSplitAdjust] = useState(false);
  const [customSplit, setCustomSplit] = useState(null);
  const [draftSplit, setDraftSplit] = useState(null);
  const [smartPlanMode, setSmartPlanMode] = useState('perCategory'); // 'perCategory' | 'total'
  const [splitPct, setSplitPct] = useState({ Caterer: 40, Decorator: 25, Photographer: 20, "DJ Setup": 15 });
  const [totalPlanBudget, setTotalPlanBudget] = useState(50000);
  const [selectedTier, setSelectedTier] = useState('balanced');
  const [aiRecs, setAiRecs] = useState(null);

  // Declared early (before the early-return Smart Plan view block) so closures
  // created earlier in this render — like applyTier — never hit it in the TDZ.
  const fetchSmartPlan = async () => {
    if (selectedVendors.length === 0) return;
    setPlanLoading(true);
    setPlanError(false);
    setPlanErrorMsg("");
    try {
      const result = await getSmartPlan({
        eventType: formData?.eventType,
        guests: formData?.guests,
        location: formData?.location,
        categories: selectedVendors,
        categoryBudgets: savedCategoryBudgets,
      });
      setSmartPlan(result);
    } catch (err) {
      console.error('Smart plan fetch failed:', err);
      setPlanError(true);
      setPlanErrorMsg(err?.message || "Unknown error");
    } finally {
      setPlanLoading(false);
    }
  };

  const TIER_SPLITS = {
    essential: { Caterer: 45, Decorator: 20, Photographer: 20, "DJ Setup": 15 },
    balanced:  { Caterer: 40, Decorator: 25, Photographer: 20, "DJ Setup": 15 },
    premium:   { Caterer: 35, Decorator: 30, Photographer: 25, "DJ Setup": 10 },
  };
  const TIER_META = {
    essential: { label: "Essential",  desc: "Smart basics, great value",    color: "#6b7280" },
    balanced:  { label: "Balanced",   desc: "Most popular split",           color: "#C47A2E", recommended: true },
    premium:   { label: "Premium",    desc: "Elevated decoration & photos", color: "#7c3aed" },
  };

  const applyTier = (tier) => {
    setSelectedTier(tier);
    const splits = TIER_SPLITS[tier];
    const cats = selectedVendors.filter(c => splits[c] !== undefined);
    const total = cats.reduce((s, c) => s + splits[c], 0) || 1;
    const adjusted = Object.fromEntries(cats.map(c => [c, Math.round(totalPlanBudget * splits[c] / total)]));
    setSplitPct(splits);
    dispatch(setCategoryBudgets(adjusted));
    fetch(`${BASE_URL}/smart-plans/tier-choice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier, eventType: formData?.eventType, city: formData?.location, guests: formData?.guests }),
    }).catch(() => {});
    fetchSmartPlan();
  };
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [showAuthForPlan, setShowAuthForPlan] = useState(false);
  const [createdConversationId, setCreatedConversationId] = useState(null);
  const [wizardAnswers, setWizardAnswers] = useState(() => { try { return JSON.parse(sessionStorage.getItem("tendr_wiz_answers") || "{}"); } catch { return {}; } });
  const [planSubmitted, setPlanSubmitted] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("tendr_smart_plan") || "null");
      if (!raw) return false;
      if (raw.__expiresAt && Date.now() > raw.__expiresAt) { localStorage.removeItem("tendr_smart_plan"); return false; }
      return true;
    } catch { return false; }
  });
  const [confirmedPlan, setConfirmedPlan] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("tendr_smart_plan") || "null");
      if (!raw) return null;
      if (raw.__expiresAt && Date.now() > raw.__expiresAt) { localStorage.removeItem("tendr_smart_plan"); return null; }
      const { __expiresAt, ...plan } = raw;
      return plan;
    } catch { return null; }
  });
  const [submitLoading, setSubmitLoading] = useState(false);
  const [selectedPackages, setSelectedPackages] = useState(() => { try { return JSON.parse(sessionStorage.getItem("tendr_wiz_packages") || "{}"); } catch { return {}; } });
  const [pkgExpanded, setPkgExpanded] = useState({}); // { "Caterer-Basic": true }
  const [catererMenu, setCatererMenu] = useState([]);
  const [showYouDoItBudget, setShowYouDoItBudget] = useState(false);
  const [menuLoading, setMenuLoading] = useState(false);
  const [pickedVendors, setPickedVendors] = useState({});
  const [browseModalCat, setBrowseModalCat] = useState(null);
  const [browseVendorList, setBrowseVendorList] = useState([]);
  const [browseVendorLoading, setBrowseVendorLoading] = useState(false);
  const [ydiSubmitLoading, setYdiSubmitLoading] = useState(false);
  const [showYdiConfirm, setShowYdiConfirm] = useState(false);
  const [liveSlots, setLiveSlots] = useState(null);
  const [invitePersonName, setInvitePersonName] = useState(() => { try { return localStorage.getItem('tendr_person_name') || ''; } catch { return ''; } });
  const [inviteVenueAddress, setInviteVenueAddress] = useState(() => { try { return localStorage.getItem('tendr_venue_address') || ''; } catch { return ''; } });

  // Poll live plan status every 30s when waiting for approval
  useEffect(() => {
    if (!planSubmitted || !confirmedPlan?._id) return;
    const poll = async () => {
      try {
        const res = await fetch(`${BASE_URL}/smart-plans/${confirmedPlan._id}`);
        if (res.ok) {
          const data = await res.json();
          if (data.plan?.vendorSlots) setLiveSlots(data.plan.vendorSlots);
        }
      } catch {}
    };
    poll();
    const t = setInterval(poll, 30000);
    return () => clearInterval(t);
  }, [planSubmitted, confirmedPlan?._id]);

  const dispatch = useDispatch();
  const {
    currentStep,
    formData,
    showVendorScreen,
    bookingType,
    selectedVendors,
    categoryBudgets: savedCategoryBudgets,
    selectedPerformer,
  } = useSelector((state) => state.eventPlanning);
  const extraRequirements = formData?.extraRequirements || [];
  const { token, user: authUser } = useSelector((state) => state.auth);
  const funActivitiesItems = useSelector(selectFunCartItems);
  const giftHamperItems    = useSelector(selectGhCartItems);
  const { startSession, trackClick, trackSelect, trackDeselect, trackIgnored } = useRecommendationTracking();
  const [conversionRates, setConversionRates] = useState({ services: {}, themes: {} });
  useEffect(() => { fetchConversionRates().then(setConversionRates); }, []);

  // Fire-and-forget: create an EventPlan in admin Bookings the moment the customer submits a plan
  const createEarlyEventPlan = (bType, services = []) => {
    if (!token) return;
    const fd = formData || {};
    if (!fd.eventType || !fd.date || !fd.location || !fd.guests) return;
    try { sessionStorage.setItem('tendr_early_plan_created', '1'); } catch {}
    fetch(`${BASE_URL}/event-plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      credentials: 'include',
      body: JSON.stringify({
        bookingType: bType,
        eventName: fd.eventType,
        eventType: fd.eventType,
        guests: String(fd.guests),
        location: fd.location,
        date: fd.date,
        budget: fd.budget || '',
        additionalInfo: (fd.extraRequirements || []).join(', '),
        selectedServices: services,
        finalisedVendors: {},
        ...(selectedPerformer ? { selectedPerformer } : {}),
      }),
    }).catch(() => { try { sessionStorage.removeItem('tendr_early_plan_created'); } catch {} });
  };

  // Scroll to top whenever the smart plan screen opens (must be after showVendorScreen is declared)
  useEffect(() => {
    if (showVendorScreen && smartPlan) window.scrollTo({ top: 0, behavior: "instant" });
  }, [showVendorScreen, smartPlan]);

  // Live performance prompt state
  const [showPerfModal, setShowPerfModal] = useState(false);
  const [perfLoading, setPerfLoading] = useState(false);
  const [availablePerfs, setAvailablePerfs] = useState(null);
  const [perfPromptSkipped, setPerfPromptSkipped] = useState(false);

  // Per-category budget modal state
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [draftBudgets, setDraftBudgets] = useState({});
  const [budgetModalCallback, setBudgetModalCallback] = useState(null);
  const [totalDraftBudget, setTotalDraftBudget] = useState(50000);
  const [budgetTab, setBudgetTab] = useState("per-service");
  const SPLIT_PCT = { Caterer: 40, Decorator: 25, Photographer: 20, "DJ Setup": 15 };

  const CAT_BUDGET_RANGES = {
    Caterer:      { min: 0, max: 5000,   step: 50,    default: 500,   emoji: "🍽️", perPerson: true },
    Decorator:    { min: 0, max: 1000000, step: 5000,  default: 15000, emoji: "🎨" },
    Photographer: { min: 0, max: 1000000, step: 5000,  default: 15000, emoji: "📸" },
    "DJ Setup":   { min: 0, max: 1000000, step: 5000,  default: 10000, emoji: "🎵" },
  };

  const fmtBudget = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

  const openBudgetModal = (onConfirm) => {
    const init = {};
    selectedVendors.forEach(cat => {
      init[cat] = savedCategoryBudgets[cat] || CAT_BUDGET_RANGES[cat]?.default || 10000;
    });
    setDraftBudgets(init);
    setBudgetModalCallback(() => onConfirm);
    setShowBudgetModal(true);
  };

  const confirmBudgets = () => {
    dispatch(setCategoryBudgets(draftBudgets));
    setShowBudgetModal(false);
    if (budgetModalCallback) {
      budgetModalCallback(draftBudgets);
      setBudgetModalCallback(null);
    }
  };

  // pick bookingType from URL (?bookingType=you-do-it | let-us-do-it)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get("bookingType");
    if (t === "you-do-it" || t === "let-us-do-it") {
      dispatch(setBookingType(t));
    } else {
      dispatch(setBookingType("you-do-it"));
    }
  }, [location.search, dispatch]);

  const questions = [
    {
      id: "eventType",
      title: "What type of event are you planning?",
      subtitle: "This helps us suggest the right vendors",
      type: "select",
      options: [
        "Get-together",
        "Birthday",
        "1st Birthday",
        "Baby Shower",
        "Newborn Welcome",
        "Wedding",
        "Anniversary",
        "Bachelorette",
        "Office Party",
        "Housewarming",
        "Graduation",
        "Farewell",
        "Retirement",
        "Kitty Party",
        "Festival",
        "Corporate Event",
        "Others",
      ],
      icon: <Calendar className="w-8 h-8" />,
    },
    {
      id: "guests",
      title: formData.eventType === "Corporate Event" ? "How many employees will attend?" : "How many guests will attend?",
      subtitle: "An approximate number is fine — you can skip this",
      type: "number",
      placeholder: "e.g., 50",
      optional: true,
      icon: <Users className="w-8 h-8" />,
    },
    ...(authUser?.isAdmin && formData.eventType === "Corporate Event" ? [{
      id: "companyName",
      title: "What is the company name?",
      subtitle: "Used in the event summary and vendor communications",
      type: "text",
      placeholder: "e.g., Acme Technologies Pvt. Ltd.",
      icon: <Briefcase className="w-8 h-8" />,
    }] : []),
    {
      id: "location",
      title: "Where will your event take place?",
      subtitle: "City or venue name",
      type: "select",
      options: ["Delhi", "Noida", "Greater Noida", "Ghaziabad"],
      icon: <MapPin className="w-8 h-8" />,
    },
    {
      id: "date",
      title: "When is your event?",
      subtitle: "Select your preferred date",
      type: "date",
      icon: <Calendar className="w-8 h-8" />,
    },
    {
      id: "eventTime",
      title: "What time does your event start?",
      subtitle: "Used on your invitation flyer — you can skip this",
      type: "time",
      optional: true,
      icon: <Clock className="w-8 h-8" />,
    },
    {
      id: "vision",
      title: "Describe your dream event",
      subtitle: "Write freely in English, Hindi, or Hinglish — theme, vibe, must-haves, anything. The more you share, the better we personalise vendors, activities, and gifts for you.",
      type: "textarea",
      placeholder: "e.g. Outdoor birthday for 60 log, pastel theme, live music zaroor chahiye, photo booth bhi... aur ek surprise element bhi add karna hai!",
      optional: true,
      icon: <Sparkles style={{ width: 22, height: 22 }} />,
    },
  ];

  const vendors = [
    {
      id: "Caterer",
      title: "Catering",
      icon: <Utensils className="w-6 h-6" />,
      description: "Authentic flavours for every celebration",
      photo: "https://images.unsplash.com/photo-1567521464027-f127ff144326?auto=format&fit=crop&w=600&h=340&q=80",
    },
    {
      id: "Photographer",
      title: "Photography",
      icon: <Camera className="w-6 h-6" />,
      description: "Timeless memories, beautifully captured",
      photo: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&h=340&q=80",
    },
    {
      id: "DJ Setup",
      title: "DJ & Music",
      icon: <Music className="w-6 h-6" />,
      description: "High-energy beats to keep the party alive",
      photo: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&h=340&q=80",
    },
    {
      id: "Decorator",
      title: "Decoration",
      icon: <Palette style={{ width: 22, height: 22 }} />,
      description: "Stunning balloon setups, floral themes and more",
      photo: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=600&h=340&q=80",
    },
  ];

  const [vendorCounts, setVendorCounts] = useState({});
  const [availabilityLoaded, setAvailabilityLoaded] = useState(false);

  // On mount: ping the server so it's warm by the time the user picks a date
  useEffect(() => {
    fetch(`${BASE_URL}/vendors/availability/by-date?date=warmup`, { method: "HEAD" }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // If navigated here from MyEvent "Continue" banner, reset to form view so the user
  // continues the wizard rather than landing directly on the vendor-selection screen.
  useEffect(() => {
    if (location.state?.backToForm && showVendorScreen) {
      dispatch(backToFormAction());
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // When date is set: fetch date-specific availability counts (5s timeout)
  useEffect(() => {
    if (!formData?.date) return;
    setAvailabilityLoaded(false);
    const controller = new AbortController();
    const timer = setTimeout(() => { controller.abort(); setAvailabilityLoaded(true); }, 5000);
    const fetchAvailability = async () => {
      try {
        const params = new URLSearchParams({ date: formData.date });
        if (formData?.location) params.set('city', formData.location);
        const res = await fetch(`${BASE_URL}/vendors/availability/by-date?${params}`, { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          if (data.available) setVendorCounts(data.available);
        }
      } catch (_) {}
      finally { clearTimeout(timer); setAvailabilityLoaded(true); }
    };
    fetchAvailability();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [formData?.date, formData?.location]);

  // Safety: reset step if out-of-range (e.g. admin question removed between sessions)
  useEffect(() => {
    if (!showVendorScreen && questions.length > 0 && currentStep >= questions.length) {
      dispatch(setCurrentStep(0));
    }
  }, [currentStep, showVendorScreen, questions.length, dispatch]);

  const handleInputChange = (field, value) => {
    dispatch(setFormData({ field, value, token }));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && formData[currentQuestion.id]) {
      e.preventDefault();
      nextStep();
    }
  };

  const handleTextareaKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && formData[currentQuestion.id]) {
      e.preventDefault();
      nextStep();
    }
  };

  const advance = () => {
    if (animating) return;
    setAnimating(true);
    window.scrollTo({ top: 0, behavior: "smooth" });

    // When leaving the vision step, fire AI personalisation in background
    if (currentQuestion?.id === 'vision' && formData.vision?.trim()) {
      fetch(`${BASE_URL}/ai-recommendations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: formData.vision,
          eventType: formData.eventType,
          guests: formData.guests,
          location: formData.location,
        }),
      })
        .then(r => r.json())
        .then(d => {
          if (d?.recommendations) {
            setAiRecs(d.recommendations);
            try { sessionStorage.setItem('tendr_ai_recs', JSON.stringify(d.recommendations)); } catch {}
          }
        })
        .catch(() => {});
    }

    setTimeout(() => {
      if (currentStep < questions.length - 1) {
        dispatch(goToNextStep());
      } else {
        dispatch(showVendorScreenAction());
      }
      setAnimating(false);
    }, TRANSITION_MS);
  };

  /**
   * On Next:
   * - If not last question → advance step.
   * - On last question → always open vendor screen.
   *   Then we branch UI by bookingType:
   *   - you-do-it  → grid (existing)
   *   - let-us-do-it → checklist screen (new)
   */
  const nextStep = (valueOverride) => {
    if (animating) return;
    if (valueOverride === undefined && !formData[currentQuestion.id] && !currentQuestion.optional) return;
    advance();
  };

  // Called when user picks a select option or a date — saves value then auto-advances
  const selectAndAdvance = (field, value) => {
    dispatch(setFormData({ field, value, token }));
    setTimeout(advance, 350);
  };

  const prevStep = () => {
    if (animating || currentStep === 0) return;
    setAnimating(true);
    setTimeout(() => {
      dispatch(goToPreviousStep());
      setAnimating(false);
    }, TRANSITION_MS);
  };

  // Modal open/close for vendor type (grid flow)
  const openModal = (vendorType) => setActiveModal(vendorType);
  const closeModal = () => setActiveModal(null);

  const currentQuestion = questions[currentStep];
  const progress = ((currentStep + 1) / questions.length) * 100;

  // Persist wizard state so closing and re-opening doesn't lose answers
  useEffect(() => { try { sessionStorage.setItem("tendr_wiz_answers", JSON.stringify(wizardAnswers)); } catch {} }, [wizardAnswers]);
  useEffect(() => { try { sessionStorage.setItem("tendr_wiz_packages", JSON.stringify(selectedPackages)); } catch {} }, [selectedPackages]);

  // ── You-Do-It package helpers ──────────────────────────────────────────────
  const YDI_ICON = { Caterer: <Utensils size="1em" />, Photographer: <Camera size="1em" />, Decorator: <Palette size="1em" />, "DJ Setup": <Music size="1em" /> };
  const YDI_LABEL = { Caterer: "Catering", Photographer: "Photography", Decorator: "Decoration", "DJ Setup": "DJ & Music" };

  const openBrowseModal = async (cat) => {
    setBrowseModalCat(cat);
    setBrowseVendorList([]);
    setBrowseVendorLoading(true);
    try {
      const data = await getVendors({ serviceTypes: cat, location: formData?.location || "", date: formData?.date || "" });
      setBrowseVendorList(Array.isArray(data) ? data : (data.vendors || []));
    } catch {}
    setBrowseVendorLoading(false);
  };

  const submitYouDoItPlan = async () => {
    setYdiSubmitLoading(true);
    setShowYdiConfirm(false);
    try {
      const vendorSlots = Object.entries(pickedVendors).map(([category, vendor]) => ({
        category,
        vendorId: vendor?._id || null,
        vendorName: vendor?.name || vendor?.businessName || "",
        estimatedCost: vendor?.startingPrice || vendor?.minPrice || vendor?.price || 0,
        percentage: Math.round(100 / Math.max(1, Object.keys(pickedVendors).length)),
        status: "Pending",
      }));
      const result = await confirmSmartPlan({
        customerId: authUser?._id || null,
        customerName: authUser?.name || "",
        customerPhone: authUser?.phoneNumber || "",
        eventDetails: {
          eventType: formData?.eventType,
          guests: Number(formData?.guests) || 0,
          location: formData?.location,
          date: formData?.date,
          budget: formData?.budget,
          extraRequirements: formData?.extraRequirements || [],
        },
        vendorSlots,
        bookingType: "you-do-it",
        selectedPackages,
        funActivities: funActivitiesItems.map(a => ({ id: a.id, name: a.name, emoji: a.emoji, totalPrice: a.totalPrice || 0 })),
        giftHampers: giftHamperItems.map(h => ({ name: h.name, quantity: h.quantity, pricePerUnit: h.pricePerUnit, subtotal: h.subtotal })),
      });
      const planData = {
        ...result.plan,
        conversationId: result.conversationId || null,
        _savedAt: Date.now(),
      };
      localStorage.setItem("tendr_smart_plan", JSON.stringify(planData));
      window.dispatchEvent(new CustomEvent('tendr:plan-confirmed'));
      setConfirmedPlan(planData);
      if (result.conversationId) setCreatedConversationId(result.conversationId);
    } catch (e) {
      console.error("Package request failed:", e);
    }
    createEarlyEventPlan('you-do-it', Object.keys(pickedVendors));
    setPlanSubmitted(true);
    setYdiSubmitLoading(false);
  };
  // ──────────────────────────────────────────────────────────────────────────

  /** =======================
   *  SERVICE CATEGORY SCREEN (Both Flows — unified design)
   *  ======================= */

  if (showVendorScreen && smartPlan) {
    const fmt = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
    const stars = (n) => {
      const r = Math.round(n * 2) / 2;
      return "★".repeat(Math.floor(r)) + (r % 1 ? "½" : "") + "☆".repeat(5 - Math.ceil(r));
    };
    const CAT_EMOJI_MAP = { Caterer: "🍽", Decorator: "🎀", Photographer: "📸", "DJ Setup": "🎵" };

    const currentVendors = smartPlan.lineup.map(({ category, vendors: vs, estimatedCost: lineupCost }) => {
      const pool = vs.slice(0, 3); // max 3 suggestions per category
      const offset = vendorOffset[category] || 0;
      const vendor = pool.length > 0 ? pool[offset % pool.length] : null;
      const estimatedCost = savedCategoryBudgets[category] || lineupCost || 0;
      return { category, estimatedCost, vendor, totalVendors: pool.length };
    });

    const wizardCatOrder = ['Caterer', 'Decorator', 'Photographer', 'DJ Setup'];
    // Any other selected category (e.g. a specific vendor added via Browse/Listings,
    // which can be any backend service type — Florist, Makeup Artist, Band, etc.) still
    // gets a short question step, via the generic fallback in renderWizardStep() below —
    // just appended after the 4 categories that have a bespoke step.
    const otherCats = selectedVendors.filter(c => !wizardCatOrder.includes(c));
    const wizardSteps = [
      { id: 'confirm', label: 'Confirm Details' },
      ...wizardCatOrder.filter(c => selectedVendors.includes(c)).map(c => ({
        // "DJ Setup" can't lowercase into the internal step id 'dj' the renderWizardStep()
        // switch below keys off, so it's mapped explicitly instead of via .toLowerCase().
        id: c === 'DJ Setup' ? 'dj' : c.toLowerCase(),
        label: c === 'Caterer' ? 'Food & Catering' : c === 'Decorator' ? 'Decoration' : c === 'Photographer' ? 'Photography' : 'DJ & Music',
      })),
      ...otherCats.map(c => ({ id: `other:${c}`, label: c })),
    ];
    const isLastStep = wizardStep === wizardSteps.length - 1;

    const updAns = (sec, field, val) => setWizardAnswers(p => ({ ...p, [sec]: { ...(p[sec] || {}), [field]: val } }));
    const togMulti = (sec, field, val) => setWizardAnswers(p => {
      const cur = p[sec]?.[field] || [];
      return { ...p, [sec]: { ...(p[sec] || {}), [field]: cur.includes(val) ? cur.filter(x => x !== val) : [...cur, val] } };
    });

    // allowSubstituteAnswer takes precedence over the allowSubstitute state so
    // the caller (handleAvailabilityAnswer below) doesn't have to wait a render
    // for setAllowSubstitute to land before this reads the right value.
    const submitPlan = async (allowSubstituteAnswer = allowSubstitute) => {
      setSubmitLoading(true);
      try {
        // The venue photo (if any) is sent as its own [img:...] chat message below —
        // keep it out of wizardAnswers here so the backend's text summary (which prints
        // every wizardAnswers field inline) doesn't embed a giant base64 string.
        const { venuePhoto: _omitVenuePhoto, ...decorationWithoutPhoto } = wizardAnswers.decoration || {};
        const wizardAnswersForSummary = { ...wizardAnswers, decoration: decorationWithoutPhoto };
        const result = await confirmSmartPlan({
          customerId: authUser?._id || null,
          customerName: authUser?.name || '',
          customerPhone: authUser?.phoneNumber || '',
          eventDetails: { eventType: formData?.eventType, guests: Number(formData?.guests) || 0, totalBudget: smartPlan.totalBudget, location: formData?.location, date: formData?.date, budget: formData?.budget },
          vendorSlots: currentVendors.map(({ category, estimatedCost, vendor }) => ({
            category,
            percentage: smartPlan?.totalBudget > 0 ? Math.round((estimatedCost / smartPlan.totalBudget) * 100) : 25,
            estimatedCost,
            vendorId: vendor?._id || null, vendorName: vendor?.name || '',
            status: 'Pending',
          })),
          openToAlternateVendor: !!allowSubstituteAnswer,
          wizardAnswers: { ...wizardAnswersForSummary, selectedPackages },
        });
        const eventDate = formData?.date;
        const expiresAt = eventDate ? new Date(eventDate).getTime() + 86400000 : Date.now() + 7 * 86400000;
        const planData = { ...result.plan, conversationId: result.conversationId || null, _savedAt: Date.now(), __expiresAt: expiresAt };
        localStorage.setItem("tendr_smart_plan", JSON.stringify(planData));
        window.dispatchEvent(new CustomEvent('tendr:plan-confirmed'));
        try { const t = localStorage.getItem("tendr_token") || localStorage.getItem("jwt"); if (t) import("../../utils/progressSync").then(m => m.scheduleSyncToServer(t)); } catch {}
        setConfirmedPlan(planData);
        if (result.conversationId) {
          setCreatedConversationId(result.conversationId);
          // Attach the decorator's venue photo (if provided) as a chat image — same
          // [img:dataURI] convention the chat UI already renders/downloads.
          const venuePhoto = wizardAnswers.decoration?.venuePhoto;
          if (venuePhoto) {
            try {
              const authToken = localStorage.getItem("tendr_token") || localStorage.getItem("jwt");
              if (authToken) {
                fetch(`${BASE_URL}/messages/${result.conversationId}/message`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
                  credentials: "include",
                  body: JSON.stringify({ sender: "user", content: `[img:${venuePhoto}]` }),
                }).catch(() => {});
              }
            } catch {}
          }
        }
      } catch (e) {
        console.error('Plan submit failed:', e);
      }
      createEarlyEventPlan('let-us-do-it', selectedVendors || []);
      setPlanSubmitted(true);
      setShowWizard(false);
      setSubmitLoading(false);
    };

    // "Confirm Plan"/"Skip & Confirm" → availability prompt → this → submitPlan
    const handleAvailabilityAnswer = (answer) => {
      setAllowSubstitute(answer);
      setAvailabilityPromptOpen(false);
      submitPlan(answer);
    };

    const OptBtn = ({ sec, field, val, multi }) => {
      const sel = multi ? (wizardAnswers[sec]?.[field] || []).includes(val) : wizardAnswers[sec]?.[field] === val;
      return (
        <button onClick={() => multi ? togMulti(sec, field, val) : updAns(sec, field, val)}
          style={{ padding: "10px 12px", borderRadius: 10, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.08)" : "#FFFCF5", color: "#2C1A0E", fontSize: 13, fontWeight: sel ? 700 : 500, cursor: "pointer", fontFamily: "'Outfit', sans-serif", textAlign: "center", transition: "all 0.15s" }}>
          {sel && <><Check size={12} style={{ verticalAlign: "-1px" }} /> </>}{val}
        </button>
      );
    };

    const renderWizardStep = () => {
      const { id } = wizardSteps[wizardStep] || {};
      if (id === 'confirm') return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {[{ l: "Event", v: formData?.eventType }, { l: "Date", v: formData?.date }, { l: "Location", v: formData?.location }, { l: "Guests", v: formData?.guests }].filter(r => r.v).map(r => (
            <div key={r.l} style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "rgba(196,122,46,0.05)", borderRadius: 10, border: "1px solid rgba(196,122,46,0.12)" }}>
              <span style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", fontWeight: 600 }}>{r.l}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{r.v}</span>
            </div>
          ))}
          <p style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", textAlign: "center", marginTop: 4 }}>These details will be sent to all your vendors.</p>
        </div>
      );
      if (id === 'caterer') {
        const catVendorId = currentVendors.find(cv => cv.category === 'Caterer')?.vendor?._id;
        const fetchMenu = async (pkg) => {
          if (!catVendorId) return;
          setMenuLoading(true);
          try {
            const res = await fetch(`${BASE_URL}/vendors/${catVendorId}/menu`);
            if (res.ok) { const d = await res.json(); setCatererMenu(d.menuItems || []); }
          } catch {} finally { setMenuLoading(false); }
        };
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {[{ label: "Food Preference", field: "foodPreference", opts: ["Veg only", "Non-veg", "Both"], multi: false },
              { label: "Meal Type", field: "mealType", opts: ["Buffet", "Plated", "Live counters", "High Tea"], multi: false },
              { label: "Cuisine (multi-select)", field: "cuisine", opts: ["North Indian", "South Indian", "Chinese", "Continental", "Mixed"], multi: true },
              { label: "Beverage Service", field: "beverages", opts: ["Soft drinks only", "Mocktails included", "Alcohol permitted (BYO)", "Not needed"], multi: false },
              { label: "Service Staff", field: "serviceStaff", opts: ["Vendor provides staff", "We'll arrange our own"], multi: false }
            ].map(({ label, field, opts, multi }) => (
              <div key={field}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>{label}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                  {opts.map(v => <OptBtn key={v} sec="catering" field={field} val={v} multi={multi} />)}
                </div>
              </div>
            ))}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Dietary Restrictions <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", textTransform: "none" }}>(optional)</span></div>
              <input type="text" placeholder="e.g. No onion-garlic, Jain food..." value={wizardAnswers.catering?.dietaryRestrictions || ""} onChange={e => updAns("catering", "dietaryRestrictions", e.target.value)} style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: "'Outfit', sans-serif", fontSize: 13, color: "#2C1A0E", outline: "none", background: "#FFFCF5", boxSizing: "border-box" }} />
            </div>
            {/* Packages — expandable cards */}
            <div style={{ borderTop: "1px solid rgba(196,122,46,0.15)", paddingTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em" }}>Choose a Package</div>
                <button onClick={() => isLastStep ? setAvailabilityPromptOpen(true) : setWizardStep(s => s + 1)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", padding: 0, fontFamily: "'Outfit',sans-serif" }}>{isLastStep ? "Skip & Confirm →" : "Skip →"}</button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {CHAT_PACKAGES.Caterer.map(p => {
                  const sel = selectedPackages.Caterer === p.tier;
                  const key = `Caterer-${p.tier}`;
                  const open = !!pkgExpanded[key];
                  return (
                    <div key={p.tier} style={{ borderRadius: 12, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.05)" : "#FFFCF5", overflow: "hidden" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 14px", cursor: "pointer" }}
                        onClick={() => { setSelectedPackages(s => ({ ...s, Caterer: p.tier })); fetchMenu(p.tier); }}>
                        <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: sel ? "#C47A2E" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          {sel && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff" }} />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{p.tier}</div>
                          {p.guests && <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 1 }}>For {p.guests} guests</div>}
                        </div>
                        <button onClick={e => { e.stopPropagation(); setPkgExpanded(x => ({ ...x, [key]: !open })); }}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, padding: "2px 4px", lineHeight: 1, transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>⌄</button>
                      </div>
                      {open && (
                        <div style={{ padding: "8px 14px 12px", borderTop: "1px solid rgba(196,122,46,0.1)" }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {(p.items || p.desc.split(' · ')).map((item, i) => (
                              <span key={i} style={{ fontSize: 11, background: "rgba(196,122,46,0.08)", border: "1px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "3px 9px", color: "#6B3A1F", fontWeight: 500 }}>{item}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Menu preview */}
            {selectedPackages.Caterer && catererMenu.length > 0 && (
              <div style={{ background: "rgba(196,122,46,0.04)", borderRadius: 10, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.15)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Menu</div>
                {menuLoading ? <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>Loading menu…</div> : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {catererMenu.slice(0, 8).map((item, i) => (
                      <div key={i} style={{ fontSize: 12, color: "#2C1A0E", display: "flex", justifyContent: "space-between" }}>
                        <span>{item.name || item}</span>
                        {item.price && <span style={{ color: "#C47A2E", fontWeight: 600 }}>₹{item.price}</span>}
                      </div>
                    ))}
                    {catererMenu.length > 8 && <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>+{catererMenu.length - 8} more items</div>}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }
      if (id === 'decorator') return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {[{ label: "Venue Type", field: "venueType", opts: ["Indoor hall", "Outdoor", "Home"], multi: false },
            { label: "Theme / Color Palette", field: "theme", opts: ["Pastel", "Gold & White", "Vibrant & Colorful", "Monochrome", "Floral/Garden", "No preference"], multi: false },
            { label: "Must-haves (multi-select)", field: "mustHave", opts: ["Balloon decor", "Floral arrangements", "Fairy lights", "Backdrop/Photo wall", "Stage decor", "Table centerpieces"], multi: true }
          ].map(({ label, field, opts, multi }) => (
            <div key={field}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>{label}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                {opts.map(v => <OptBtn key={v} sec="decoration" field={field} val={v} multi={multi} />)}
              </div>
            </div>
          ))}
          {/* Which places need decor? — same 8-focus-area picker as the Plan-an-Occasion Decorator panel */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>Which places need decor? (multi-select)</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
              {DECOR_FOCUS_AREA_IDS.map(areaId => {
                const area = DECOR_FOCUS_AREAS[areaId];
                const sel = (wizardAnswers.decoration?.focusAreas || []).includes(areaId);
                return (
                  <button key={areaId} onClick={() => togMulti("decoration", "focusAreas", areaId)}
                    style={{ textAlign: "left", padding: "9px 11px", borderRadius: 10, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.08)" : "#FFFCF5", cursor: "pointer", fontFamily: "'Outfit', sans-serif", display: "flex", alignItems: "center", gap: 7 }}>
                    <span style={{ fontSize: 16, flexShrink: 0 }}>{area.emoji}</span>
                    <span style={{ fontSize: 12, fontWeight: sel ? 700 : 500, color: "#2C1A0E", lineHeight: 1.25 }}>{area.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Venue photo — optional, helps the decorator plan the space */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>Add a photo of your venue <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", textTransform: "none" }}>(optional)</span></div>
            {wizardAnswers.decoration?.venuePhoto ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.2)", background: "#FFFCF5" }}>
                <img src={wizardAnswers.decoration.venuePhoto} alt="Venue" style={{ width: 42, height: 42, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: 12, fontWeight: 600, color: "#2C1A0E" }}>Photo added</span>
                <button onClick={() => updAns("decoration", "venuePhoto", null)} style={{ fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline", fontFamily: "'Outfit',sans-serif" }}>Remove</button>
              </div>
            ) : (
              <>
                <input id="decor-wizard-photo-input" type="file" accept="image/*" style={{ display: "none" }}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = ev => updAns("decoration", "venuePhoto", ev.target.result);
                    reader.readAsDataURL(file);
                    e.target.value = "";
                  }} />
                <button onClick={() => document.getElementById("decor-wizard-photo-input").click()}
                  style={{ padding: "9px 14px", borderRadius: 100, background: "#C47A2E", color: "#fff", fontFamily: "'Outfit',sans-serif", fontWeight: 700, fontSize: 12.5, border: "none", cursor: "pointer" }}>
                  Upload photo
                </button>
              </>
            )}
          </div>
          <div style={{ borderTop: "1px solid rgba(196,122,46,0.15)", paddingTop: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Choose a Package</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CHAT_PACKAGES.Decorator.map(p => { const sel = selectedPackages.Decorator === p.tier; const key = `Decorator-${p.tier}`; const open = !!pkgExpanded[key]; return (
                <div key={p.tier} style={{ borderRadius: 12, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.05)" : "#FFFCF5", overflow: "hidden" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 14px", cursor: "pointer" }} onClick={() => setSelectedPackages(s => ({ ...s, Decorator: p.tier }))}>
                    <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: sel ? "#C47A2E" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{sel && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff" }} />}</div>
                    <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{p.tier}</div>{p.guests && <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 1 }}>For {p.guests} guests</div>}</div>
                    <button onClick={e => { e.stopPropagation(); setPkgExpanded(x => ({ ...x, [key]: !open })); }} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, padding: "2px 4px", transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>⌄</button>
                  </div>
                  {open && <div style={{ padding: "8px 14px 12px", borderTop: "1px solid rgba(196,122,46,0.1)" }}><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{(p.items || p.desc.split(' · ')).map((item, i) => <span key={i} style={{ fontSize: 11, background: "rgba(196,122,46,0.08)", border: "1px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "3px 9px", color: "#6B3A1F", fontWeight: 500 }}>{item}</span>)}</div></div>}
                </div>
              ); })}
            </div>
          </div>
        </div>
      );
      if (id === 'photographer') return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {[{ label: "What do you need?", field: "coverage", opts: ["Photos only", "Video only", "Both"], multi: false },
            { label: "Style", field: "style", opts: ["Candid", "Traditional", "Cinematic"], multi: false },
            { label: "Duration", field: "duration", opts: ["Half day (4 hrs)", "Full day (8 hrs)"], multi: false },
            { label: "Deliverables (multi-select)", field: "deliverables", opts: ["Edited photos", "Printed album", "Highlights reel", "Full video"], multi: true },
            { label: "Team Size", field: "teamSize", opts: ["1 photographer", "2 photographers", "Photographer + videographer"], multi: false },
            { label: "Drone Coverage", field: "drone", opts: ["Yes", "No"], multi: false }
          ].map(({ label, field, opts, multi }) => (
            <div key={field}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>{label}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                {opts.map(v => <OptBtn key={v} sec="photography" field={field} val={v} multi={multi} />)}
              </div>
            </div>
          ))}
          <div style={{ borderTop: "1px solid rgba(196,122,46,0.15)", paddingTop: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Choose a Package</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CHAT_PACKAGES.Photographer.map(p => { const sel = selectedPackages.Photographer === p.tier; const key = `Photographer-${p.tier}`; const open = !!pkgExpanded[key]; return (
                <div key={p.tier} style={{ borderRadius: 12, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.05)" : "#FFFCF5", overflow: "hidden" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 14px", cursor: "pointer" }} onClick={() => setSelectedPackages(s => ({ ...s, Photographer: p.tier }))}>
                    <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: sel ? "#C47A2E" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{sel && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff" }} />}</div>
                    <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{p.tier}</div>{p.guests && <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 1 }}>For {p.guests} guests</div>}</div>
                    <button onClick={e => { e.stopPropagation(); setPkgExpanded(x => ({ ...x, [key]: !open })); }} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, padding: "2px 4px", transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>⌄</button>
                  </div>
                  {open && <div style={{ padding: "8px 14px 12px", borderTop: "1px solid rgba(196,122,46,0.1)" }}><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{(p.items || p.desc.split(' · ')).map((item, i) => <span key={i} style={{ fontSize: 11, background: "rgba(196,122,46,0.08)", border: "1px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "3px 9px", color: "#6B3A1F", fontWeight: 500 }}>{item}</span>)}</div></div>}
                </div>
              ); })}
            </div>
          </div>
        </div>
      );
      if (id === 'dj') return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {[{ label: "Music Genre", field: "genre", opts: ["Bollywood", "English", "Both", "Regional"], multi: false },
            { label: "Duration", field: "duration", opts: ["2 hrs", "4 hrs", "Full event"], multi: false },
            { label: "MC / Anchor Needed?", field: "mcNeeded", opts: ["Yes", "No"], multi: false },
            { label: "Sound Setup", field: "soundSetup", opts: ["Basic PA system", "Premium sound + lighting", "Not sure — vendor to advise"], multi: false },
            { label: "Extras (multi-select)", field: "extras", opts: ["Dance floor lighting", "Fog/smoke effect", "LED screen", "Not needed"], multi: true }
          ].map(({ label, field, opts, multi }) => (
            <div key={field}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>{label}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                {opts.map(v => <OptBtn key={v} sec="dj" field={field} val={v} multi={multi} />)}
              </div>
            </div>
          ))}
          <div style={{ borderTop: "1px solid rgba(196,122,46,0.15)", paddingTop: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Choose a Package</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CHAT_PACKAGES["DJ Setup"].map(p => { const sel = selectedPackages["DJ Setup"] === p.tier; const key = `DJ-${p.tier}`; const open = !!pkgExpanded[key]; return (
                <div key={p.tier} style={{ borderRadius: 12, border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.2)"}`, background: sel ? "rgba(196,122,46,0.05)" : "#FFFCF5", overflow: "hidden" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 14px", cursor: "pointer" }} onClick={() => setSelectedPackages(s => ({ ...s, "DJ Setup": p.tier }))}>
                    <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${sel ? "#C47A2E" : "rgba(196,122,46,0.3)"}`, background: sel ? "#C47A2E" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{sel && <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff" }} />}</div>
                    <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E" }}>{p.tier}</div>{p.guests && <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 1 }}>For {p.guests} guests</div>}</div>
                    <button onClick={e => { e.stopPropagation(); setPkgExpanded(x => ({ ...x, [key]: !open })); }} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, padding: "2px 4px", transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>⌄</button>
                  </div>
                  {open && <div style={{ padding: "8px 14px 12px", borderTop: "1px solid rgba(196,122,46,0.1)" }}><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{(p.items || p.desc.split(' · ')).map((item, i) => <span key={i} style={{ fontSize: 11, background: "rgba(196,122,46,0.08)", border: "1px solid rgba(196,122,46,0.2)", borderRadius: 100, padding: "3px 9px", color: "#6B3A1F", fontWeight: 500 }}>{item}</span>)}</div></div>}
                </div>
              ); })}
            </div>
          </div>
        </div>
      );
      // Generic fallback — any selected category outside the 4 bespoke ones above
      // (e.g. a specific vendor added via Browse/Listings: Florist, Makeup Artist,
      // Band, etc.) still gets a short question so its requirements reach the chat summary.
      if (id?.startsWith('other:')) {
        const cat = id.slice('other:'.length);
        const sec = `other_${cat}`;
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>Priority for {cat}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 7 }}>
                {["Budget-friendly", "Balanced", "Premium"].map(v => <OptBtn key={v} sec={sec} field="priority" val={v} multi={false} />)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Any specific requirements? <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", textTransform: "none" }}>(optional)</span></div>
              <input type="text" placeholder={`e.g. preferences for your ${cat.toLowerCase()}...`} value={wizardAnswers[sec]?.notes || ""} onChange={e => updAns(sec, "notes", e.target.value)}
                style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.25)", fontFamily: "'Outfit', sans-serif", fontSize: 13, color: "#2C1A0E", outline: "none", background: "#FFFCF5", boxSizing: "border-box" }} />
            </div>
          </div>
        );
      }
      return null;
    };

    // ── Waiting for approval — chat-style Tendr Concierge screen ─────────────
    if (planSubmitted) {
      const slots = confirmedPlan?.vendorSlots || currentVendors.map(cv => ({ category: cv.category, vendorName: cv.vendor?.name || cv.category, estimatedCost: cv.estimatedCost }));
      const CAT_EMOJI = { Caterer: '🍽', Decorator: '🎀', Photographer: '📸', "DJ Setup": '🎵' };
      const F = "'Outfit', sans-serif";
      const GOLD = "#C47A2E";
      const BROWN = "#2C1A0E";

      // Build chat messages from wizard answers
      const WIZARD_LABELS = {
        catering: { foodPreference: 'Food Preference', mealType: 'Meal Type', cuisine: 'Cuisine', dietaryRestrictions: 'Dietary Notes', beverages: 'Beverage Service', serviceStaff: 'Service Staff' },
        decoration: { venueType: 'Venue Type', theme: 'Theme', mustHave: 'Must-haves' },
        photography: { coverage: 'Coverage', style: 'Style', duration: 'Duration', deliverables: 'Deliverables', teamSize: 'Team Size', drone: 'Drone Coverage' },
        dj: { genre: 'Music Genre', duration: 'Duration', mcNeeded: 'MC / Anchor', soundSetup: 'Sound Setup', extras: 'Extras' },
      };
      const wizChatBubbles = [];
      Object.entries(wizardAnswers).forEach(([sec, answers]) => {
        const labels = WIZARD_LABELS[sec] || {};
        const lines = Object.entries(answers)
          .filter(([, v]) => v && (Array.isArray(v) ? v.length > 0 : true))
          .map(([k, v]) => `${labels[k] || k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        if (lines.length) wizChatBubbles.push({ section: sec, lines });
      });
      if (Object.keys(selectedPackages).length) {
        wizChatBubbles.push({ section: 'packages', lines: Object.entries(selectedPackages).map(([cat, pkg]) => `${cat}: ${pkg} Package`) });
      }

      return (
        <div style={{ height: "100dvh", overflow: "hidden", display: "flex", flexDirection: "column", background: "#f8f4ef", fontFamily: F }}>
          <BasicSpeedDial />
          <HamburgerNav active="Browse" noCompare showBack />

          {/* Chat header — Tendr Concierge style */}
          <div style={{ background: "#fff", borderBottom: "1px solid rgba(139,69,19,0.1)", boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}>
            <div style={{ maxWidth: 860, margin: "0 auto", padding: "12px 20px", display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#fff" }}><Sparkles size={20} /></div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#1a1a1a" }}>Tendr Concierge</div>
                <div style={{ fontSize: 12, color: "#22c55e", fontWeight: 600 }}>● Coordinating your vendors</div>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, background: "#fffbeb", color: "#b45309", border: "1px solid #fde68a", borderRadius: 100, padding: "3px 10px" }}>Pending review</span>
            </div>
          </div>

          {/* Messages area */}
          <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 32px" }}>
            <div style={{ maxWidth: 860, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>

              {/* Event summary — Tendr greeting */}
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{ maxWidth: "80%", background: "#fff", borderRadius: "18px 18px 18px 4px", padding: "12px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: 14, color: "#1a1a1a", lineHeight: 1.55 }}>
                  👋 Thanks for choosing <strong>Let Us Do It</strong>! Here's a quick summary of your event:
                </div>
              </div>

              {/* User's event details bubble */}
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <div style={{ maxWidth: "80%", background: "linear-gradient(135deg,#CCAB4A,#e8c96a)", color: "#fff", borderRadius: "18px 18px 4px 18px", padding: "12px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: 13, lineHeight: 1.6 }}>
                  {[formData?.eventType && `🎉 ${formData.eventType}`, formData?.date && `📅 ${formData.date}`, formData?.location && `📍 ${formData.location}`, formData?.guests && `👥 ${formData.guests} guests`].filter(Boolean).join('\n')}
                </div>
              </div>

              {/* Tendr: here's what you've picked */}
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{ maxWidth: "80%", background: "#fff", borderRadius: "18px 18px 18px 4px", padding: "12px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: 14, color: "#1a1a1a", lineHeight: 1.55 }}>
                  Your selected services and preferences:
                </div>
              </div>

              {/* Wizard answers as user bubbles */}
              {wizChatBubbles.map((item, idx) => {
                const secLabel = item.section === 'packages' ? '📦 Packages' : item.section === 'catering' ? '🍽 Catering' : item.section === 'decoration' ? '🎀 Decoration' : item.section === 'photography' ? '📸 Photography' : item.section === 'dj' ? '🎵 DJ & Music' : item.section;
                return (
                  <div key={idx} style={{ display: "flex", justifyContent: "flex-end" }}>
                    <div style={{ maxWidth: "80%", background: "linear-gradient(135deg,#CCAB4A,#e8c96a)", color: "#fff", borderRadius: "18px 18px 4px 18px", padding: "12px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: 13, lineHeight: 1.7 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 5, opacity: 0.85 }}>{secLabel}</div>
                      {item.lines.join('\n')}
                    </div>
                  </div>
                );
              })}

              {/* Vendor lineup */}
              {slots.length > 0 && (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <div style={{ maxWidth: "80%", background: "linear-gradient(135deg,#CCAB4A,#e8c96a)", color: "#fff", borderRadius: "18px 18px 4px 18px", padding: "12px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: 13, lineHeight: 1.7 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 5, opacity: 0.85 }}>Suggested Vendors</div>
                    {slots.map((s, i) => `${CAT_EMOJI[s.category] || '🏷'} ${s.vendorName || s.category} — ₹${Number(s.estimatedCost || 0).toLocaleString('en-IN')}`).join('\n')}
                  </div>
                </div>
              )}

              {/* ── Tendr checking with vendors message ── */}
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{ maxWidth: "85%", background: "#fff", borderRadius: "18px 18px 18px 4px", padding: "14px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: 14, color: "#1a1a1a", lineHeight: 1.6 }}>
                  <div style={{ fontWeight: 700, color: BROWN, marginBottom: 8 }}>✅ We're on it! Checking with vendors now...</div>
                  <div style={{ color: "#555", fontSize: 13, marginBottom: 10 }}>Our team will reach out to each vendor and confirm their availability for your date. You'll hear back on WhatsApp within a few hours.</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {['🔍 Checking vendor availability for your date', '💬 Coordinating pricing and preferences', '📩 We\'ll confirm on WhatsApp once all slots are locked'].map((step, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: "#6B3A1F" }}>
                        <span style={{ flexShrink: 0 }}>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Install app */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg,rgba(196,122,46,0.1),rgba(204,171,74,0.08))", border: "1.5px solid rgba(196,122,46,0.28)", borderRadius: 12, padding: "12px 14px" }}>
                <span style={{ color: "#C47A2E", flexShrink: 0, display: "flex" }}><Smartphone size={22} /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#C47A2E", marginBottom: 2 }}>Install the Tendr App</div>
                  <div style={{ fontSize: 11, color: "#6B3A1F", lineHeight: 1.4 }}>Get notified the moment your vendors are confirmed.</div>
                </div>
                <button onClick={() => canInstall ? triggerInstall() : window.open("/install", "_self")} style={{ flexShrink: 0, padding: "6px 12px", borderRadius: 8, background: "#C47A2E", color: "#fff", fontSize: 11, fontWeight: 700, border: "none", cursor: "pointer", whiteSpace: "nowrap" }}>
                  Install →
                </button>
              </div>

              {/* Next steps */}
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{ maxWidth: "85%", background: "#fff", borderRadius: "18px 18px 18px 4px", padding: "14px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: GOLD, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>What happens next</div>
                  {[{ icon: <Hourglass size={16} />, text: 'Wait for WhatsApp confirmation (usually 2–4 hrs)' }, { icon: <MessageCircle size={16} />, text: 'Check View Chats in your dashboard to track status' }, { icon: <Check size={16} />, text: 'Once confirmed, you can finalise and pay' }].map((s, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: i < 2 ? 8 : 0 }}>
                      <span style={{ flexShrink: 0, display: "flex", color: "#6B3A1F" }}>{s.icon}</span>
                      <span style={{ fontSize: 13, color: "#6B3A1F", lineHeight: 1.5 }}>{s.text}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>

          {/* Bottom nav */}
          <div style={{ padding: "12px 16px 20px", background: "#fff", borderTop: "1px solid rgba(196,122,46,0.1)", display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button onClick={() => navigate("/")}
              style={{ flex: "1 1 120px", padding: "12px 0", borderRadius: 12, border: `1.5px solid rgba(196,122,46,0.25)`, background: "#fff", color: GOLD, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
              Home
            </button>
            <button onClick={() => navigate("/my-event")}
              style={{ flex: "1 1 140px", padding: "12px 0", borderRadius: 12, border: `1.5px solid rgba(196,122,46,0.3)`, background: "#fff", color: BROWN, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: F }}>
              <ClipboardList size={14} style={{ verticalAlign: "-2px" }} /> Manage My Event
            </button>
            <button onClick={() => createdConversationId ? openAllBookingsChat() : navigate("/chats")}
              className="btn-primary"
              style={{ flex: "1 1 120px", padding: "12px 0", fontSize: 13, fontFamily: F }}>
              View Chat →
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
      {/* ── Wizard overlay ── */}
      {showWizard && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "max(12px, env(safe-area-inset-top, 12px)) 16px max(12px, env(safe-area-inset-bottom, 12px))", fontFamily: "'Outfit', sans-serif" }}>
          <div style={{ background: "#fff", borderRadius: 20, width: "100%", maxWidth: 520, maxHeight: "88dvh", display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.3)", overflow: "hidden" }}>
            {/* Progress bar — fixed */}
            <div style={{ height: 4, background: "rgba(196,122,46,0.15)", flexShrink: 0 }}>
              <div style={{ height: "100%", width: `${((wizardStep + 1) / wizardSteps.length) * 100}%`, background: "linear-gradient(90deg,#C47A2E,#CCAB4A)", transition: "width 0.3s ease" }} />
            </div>
            {/* Header — fixed */}
            <div style={{ padding: "clamp(10px,3vw,16px) clamp(14px,4vw,24px) 8px", flexShrink: 0, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 3 }}>Step {wizardStep + 1} of {wizardSteps.length}</div>
                <h3 style={{ fontSize: "clamp(14px,4vw,18px)", fontWeight: 800, color: "#2C1A0E", margin: 0 }}>{wizardSteps[wizardStep]?.label}</h3>
              </div>
              <button onClick={() => setShowWizard(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 20, lineHeight: 1, padding: 4, flexShrink: 0 }}><X size={20} /></button>
            </div>
            {/* Step content — scrollable */}
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 clamp(14px,4vw,24px)" }}>
              {renderWizardStep()}
            </div>
            {/* Back/Next — fixed footer, always visible */}
            <div style={{ display: "flex", gap: 10, padding: "12px clamp(14px,4vw,24px) clamp(12px,3vw,18px)", flexShrink: 0, borderTop: "1px solid rgba(196,122,46,0.08)" }}>
              {wizardStep > 0 && (
                <button onClick={() => setWizardStep(s => s - 1)} style={{ flex: 1, padding: "11px 0", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "transparent", color: "#C47A2E", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>← Back</button>
              )}
              <button onClick={() => isLastStep ? setAvailabilityPromptOpen(true) : setWizardStep(s => s + 1)} disabled={submitLoading}
                style={{ flex: 1, padding: "11px 0", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: submitLoading ? "not-allowed" : "pointer", fontFamily: "'Outfit', sans-serif", opacity: submitLoading ? 0.7 : 1 }}>
                {submitLoading ? "Submitting…" : isLastStep ? "Confirm Plan →" : "Next →"}
              </button>
            </div>
          </div>
        </div>
      )}

      <VendorAvailabilityPrompt
        open={availabilityPromptOpen}
        vendorLabel="one of these vendors"
        onAnswer={handleAvailabilityAnswer}
        onClose={() => setAvailabilityPromptOpen(false)}
      />

      {/* ── Package view ── */}
      <div className="min-h-screen w-full" style={{ background: "#fff8f2", fontFamily: "'Outfit', sans-serif" }}>
        <BasicSpeedDial />
        <HamburgerNav active="Browse" noCompare showBack />

        <div className="w-full px-4 sm:px-6 lg:px-12 pt-8 pb-24 flex flex-col items-center">

          {/* Package header card */}
          <div style={{ width: "100%", maxWidth: 1100, marginBottom: 20 }}>
            <div className="sp-pkg-header" style={{ background: "linear-gradient(135deg,#4A2810,#7A4020)", borderRadius: 20, padding: "22px 24px", color: "#fff", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: -24, right: -24, width: 110, height: 110, borderRadius: "50%", background: "rgba(204,171,74,0.07)" }} />
              <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(204,171,74,0.8)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 6 }}>Your Event Package</div>
              <h2 style={{ fontSize: "clamp(1.1rem,2.5vw,1.5rem)", fontWeight: 900, color: "#CCAB4A", marginBottom: 8, letterSpacing: "-0.01em" }}>
                {formData?.eventType || "Your Event"} — Smart Package
              </h2>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 14, display: "flex", gap: 12, flexWrap: "wrap" }}>
                {formData?.location && <span>{formData.location}</span>}
                {formData?.date && <span>{formData.date}</span>}
                {formData?.guests && <span>{formData.guests} guests</span>}
              </div>
              <div style={{ display: "flex", flexWrap: "nowrap", overflowX: "auto", gap: 8, paddingBottom: 2, msOverflowStyle: "none", scrollbarWidth: "none" }}>
                {currentVendors.map(({ category, estimatedCost }) => (
                  <div key={category} style={{ background: "transparent", borderRadius: 10, padding: "6px 12px", border: "1px solid rgba(255,255,255,0.1)", flexShrink: 0, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>{category}</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "#CCAB4A" }}>{fmt(estimatedCost)}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Budget split tier selector */}
          {smartPlanMode === 'total' && (
            <div style={{ width: "100%", maxWidth: 1100, marginBottom: 16 }}>
              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#2C1A0E" }}>How would you like to split your {fmt(totalPlanBudget)} budget?</div>
                  <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", marginTop: 2 }}>Based on past choices of customers with similar events</div>
                </div>
              </div>
              {/* Tier Cards */}
              <div className="budget-tier-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
                {['balanced','premium'].map(tier => {
                  const meta = TIER_META[tier];
                  const splits = TIER_SPLITS[tier];
                  const isActive = selectedTier === tier;
                  const cats = selectedVendors.filter(c => splits[c] !== undefined);
                  const totalPct = cats.reduce((s, c) => s + splits[c], 0) || 1;
                  return (
                    <div key={tier} onClick={() => applyTier(tier)}
                      style={{ background: isActive ? (tier === 'balanced' ? "linear-gradient(145deg,#FFFCF0,#FFF4E0)" : "linear-gradient(145deg,#F5F0FF,#EDE8FF)") : "#fff", borderRadius: 14, border: isActive ? `2px solid ${meta.color}` : "1.5px solid rgba(0,0,0,0.06)", padding: "12px 10px 10px", cursor: "pointer", position: "relative", boxShadow: isActive ? `0 4px 16px ${meta.color}28` : "0 2px 8px rgba(0,0,0,0.05)", transition: "all 0.2s" }}>
                      {/* Recommendation badge — AI pick takes priority over default */}
                      {aiRecs?.tier === tier ? (
                        <div style={{ position: "absolute", top: -9, left: "50%", transform: "translateX(-50%)", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: 100, padding: "2px 10px", whiteSpace: "nowrap" }}>
                          <span style={{ fontSize: 9, fontWeight: 800, color: "#fff", letterSpacing: "0.04em" }}><Sparkles size={9} style={{ verticalAlign: "-1px" }} /> AI PICK</span>
                        </div>
                      ) : meta.recommended && !aiRecs && (
                        <div style={{ position: "absolute", top: -9, left: "50%", transform: "translateX(-50%)", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", borderRadius: 100, padding: "2px 10px", whiteSpace: "nowrap" }}>
                          <span style={{ fontSize: 9, fontWeight: 800, color: "#fff", letterSpacing: "0.04em" }}>RECOMMENDED</span>
                        </div>
                      )}
                      {/* Tier label */}
                      <div style={{ marginTop: meta.recommended ? 4 : 0, marginBottom: 3 }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: meta.color }}>{meta.label}</span>
                        {isActive && <Check size={11} style={{ marginLeft: 5, verticalAlign: "-1px", color: meta.color }} />}
                      </div>
                      <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", marginBottom: 9 }}>{meta.desc}</div>
                      {/* Per-category split rows */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                        {cats.map(cat => {
                          const pct = splits[cat];
                          const amt = Math.round(totalPlanBudget * pct / totalPct);
                          return (
                            <div key={cat} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                              <span style={{ fontSize: 10, color: "#5A3E2B", flex: 1, fontWeight: 600 }}>{cat}</span>
                              <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>{pct}%</span>
                              <span style={{ fontSize: 11, fontWeight: 800, color: meta.color, minWidth: 48, textAlign: "right" }}>{fmt(amt)}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* How to book strip — smart planning */}
          <div style={{ width: "100%", maxWidth: 1100, marginBottom: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, background: "linear-gradient(135deg,rgba(196,122,46,0.12),rgba(204,171,74,0.08))", border: "1.5px solid rgba(196,122,46,0.22)", borderRadius: 12, padding: "11px 16px", fontFamily: "'Outfit',sans-serif" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, color: "#7A4A1A", fontWeight: 700 }}>How it works:</span>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "nowrap", overflowX: "auto", paddingBottom: 2, msOverflowStyle: "none", scrollbarWidth: "none" }}>
                {["Quick View", "Confirm Package", "Coordinate", "Review & Pay"].map((label, i) => (
                  <span key={i} style={{ background: "rgba(196,122,46,0.15)", color: "#7A4020", fontWeight: 700, fontSize: 11, padding: "3px 10px", borderRadius: 100, whiteSpace: "nowrap", flexShrink: 0, border: "1px solid rgba(196,122,46,0.22)" }}>
                    {i + 1}. {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Vendor cards — 4-column compact, normal flow style */}
          <style>{`@media(max-width:900px){.smart-vendor-grid{grid-template-columns:repeat(2,1fr)!important}}@media(max-width:540px){.smart-vendor-grid{grid-template-columns:repeat(2,1fr)!important}}`}</style>
          <div style={{ width: "100%", maxWidth: 1100, display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 24 }} className="smart-vendor-grid">
            {currentVendors.map(({ category, estimatedCost, vendor, totalVendors }) => (
              <div key={category} style={{ background: "#fff", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.15)", overflow: "hidden", boxShadow: "0 2px 10px rgba(196,122,46,0.07)", display: "flex", flexDirection: "column" }}>
                {/* Photo */}
                <div style={{ position: "relative", height: 140, background: "#f3ebe0", overflow: "hidden" }}>
                  {vendor?.portfolioPhotos?.[0] ? <img src={vendor.portfolioPhotos[0]} alt={vendor?.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#f3e8d4,#eddcc4)", fontSize: 13, fontWeight: 700, color: "#C47A2E" }}>{category}</div>}
                  {/* Category + budget badges */}
                  <div style={{ position: "absolute", bottom: 8, left: 8, display: "flex", gap: 5 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, background: "rgba(196,122,46,0.92)", color: "#fff", borderRadius: 100, padding: "2px 8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>{category}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, background: "rgba(0,0,0,0.6)", color: "#fff", borderRadius: 100, padding: "2px 8px" }}>{fmt(estimatedCost)}</span>
                  </div>
                  {/* Swap arrows */}
                  {vendor && totalVendors > 1 && (
                    <div style={{ position: "absolute", top: 6, right: 6, display: "flex", gap: 6 }}>
                      <button onClick={() => { setVendorOffset(p => { const cur = p[category] || 0; return { ...p, [category]: (cur - 1 + totalVendors) % totalVendors }; }); }}
                        style={{ width: 28, height: 28, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.5)", color: "#fff", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>‹</button>
                      <button onClick={() => { setVendorOffset(p => ({ ...p, [category]: ((p[category] || 0) + 1) % totalVendors })); }}
                        style={{ width: 28, height: 28, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.5)", color: "#fff", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>›</button>
                    </div>
                  )}
                </div>
                {vendor ? (
                  <div style={{ padding: "8px 10px 10px", flex: 1, display: "flex", flexDirection: "column" }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#2C1A0E", marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{vendor.name}</div>
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 5 }}>
                      {vendor.avgReviewScore > 0 && <span style={{ fontSize: 10, color: "#CCAB4A", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 2 }}>{vendor.avgReviewScore.toFixed(1)} <Star size={10} fill="#CCAB4A" /></span>}
                      {vendor.yearsOfExperience > 0 && <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>{vendor.yearsOfExperience}y exp</span>}
                      {vendor.teamSize > 0 && <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>Team {vendor.teamSize}</span>}
                      {vendor.totalEventsCompleted > 0 && <span style={{ fontSize: 9.5, background: "rgba(196,122,46,0.08)", color: "#7A4A1A", borderRadius: 100, padding: "1px 5px", fontWeight: 700 }}>{vendor.totalEventsCompleted}+ events</span>}
                    </div>
                    {vendor.locations?.length > 0 && <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", marginBottom: 7 }}>{vendor.locations.slice(0, 2).join(", ")}</div>}
                    <div style={{ marginTop: "auto" }}>
                      <button onClick={() => openQuickView(vendor)}
                        style={{ width: "100%", padding: "7px 0", borderRadius: 8, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", touchAction: "manipulation" }}>
                        Quick View
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: "14px", textAlign: "center", color: "#C4A882", fontSize: 12, flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    No vendors in {formData?.location}
                    <button onClick={openChatWithSocket} style={{ background: "none", border: "none", color: "#C47A2E", fontWeight: 700, cursor: "pointer", fontSize: 11, padding: "4px 0 0", fontFamily: "'Outfit', sans-serif" }}>Chat with our team</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* ── Corporate split screen ── */}
          {formData?.eventType === "Corporate Event" && authUser?.isAdmin && (
            <div style={{ width: "100%", maxWidth: 1100, marginBottom: 20 }}>
              <div style={{ background: "linear-gradient(135deg,#1a0f00,#2C1A0E)", borderRadius: 16, padding: "20px 24px", marginBottom: 14 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(204,171,74,0.15)", border: "1px solid rgba(204,171,74,0.3)", borderRadius: 100, padding: "3px 12px", marginBottom: 10 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#CCAB4A", textTransform: "uppercase", letterSpacing: "0.1em" }}><Briefcase size={10} style={{ verticalAlign: "-1px" }} /> Corporate Event</span>
                </div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.65)", marginBottom: 4 }}>
                  {formData?.companyName && <span style={{ fontWeight: 700, color: "#CCAB4A" }}>{formData.companyName} · </span>}
                  {formData?.guests && <span>{formData.guests} employees · </span>}
                  {formData?.location}
                </div>
                <div style={{ fontSize: 11, color: "rgba(204,171,74,0.6)" }}>How would you like to proceed?</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                {/* You Do It */}
                <div style={{ background: "#FFFCF5", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.2)", padding: "20px 20px 16px", display: "flex", flexDirection: "column" }}>
                  <div style={{ marginBottom: 8, color: "#C47A2E" }}><Search size={22} /></div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "#2C1A0E", marginBottom: 4 }}>Browse Yourself</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5, marginBottom: 14, flex: 1 }}>Compare vendor profiles, chat directly, negotiate your own price.</div>
                  <button
                    onClick={() => { trackIgnored(selectedVendors); dispatch(setFilters({ serviceType: selectedVendors[0], eventType: formData?.eventType, locationType: formData?.location, date: formData?.date, guestCount: Number(formData?.guests) || 0 })); navigate("/listings?fromPlan=1", { state: { selectedCategories: selectedVendors } }); }}
                    style={{ width: "100%", padding: "11px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                    Browse Vendors →
                  </button>
                </div>
                {/* Smart Planning */}
                <div style={{ background: "linear-gradient(135deg,rgba(196,122,46,0.06),rgba(204,171,74,0.04))", borderRadius: 14, border: "2px solid rgba(196,122,46,0.35)", padding: "20px 20px 16px", display: "flex", flexDirection: "column" }}>
                  <div style={{ marginBottom: 8, color: "#C47A2E" }}><Sparkles size={22} /></div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "#2C1A0E", marginBottom: 4 }}>Build My Package <span style={{ fontSize: 10, fontWeight: 700, background: "#C47A2E", color: "#fff", borderRadius: 100, padding: "2px 7px", marginLeft: 4 }}>Recommended</span></div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5, marginBottom: 14, flex: 1 }}>Tell us your budget once. We'll build a complete vendor package and coordinate everything.</div>
                  <button
                    onClick={() => { trackIgnored(selectedVendors); dispatch(setBookingType("let-us-do-it")); fetchSmartPlan(); }}
                    style={{ width: "100%", padding: "11px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 3px 12px rgba(196,122,46,0.3)" }}>
                    Get Corporate Package →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Browse All Vendors — smart planning exit to normal flow */}
          <div style={{ width: "100%", maxWidth: 1100, marginBottom: 16, padding: "14px 20px", background: "#fff", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.15)", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", boxShadow: "0 2px 8px rgba(196,122,46,0.06)" }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E", marginBottom: 2 }}>Didn't find the perfect vendor?</div>
              <div style={{ fontSize: 11.5, color: "rgba(107, 58, 31, 0.7)" }}>Browse all vendors with your budget and preferences already applied.</div>
            </div>
            <button
              onClick={() => {
                dispatch(setFilters({
                  serviceType: selectedVendors[0],
                  eventType: formData?.eventType || "",
                  locationType: formData?.location || "",
                  date: formData?.date || "",
                  guestCount: Number(formData?.guests) || 0,
                }));
                navigate("/listings?fromPlan=1", { state: { selectedCategories: selectedVendors } });
              }}
              style={{ padding: "10px 22px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#2C1A0E,#4A2810)", color: "#CCAB4A", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", flexShrink: 0 }}>
              Browse All Vendors →
            </button>
          </div>


          {/* Primary CTA */}
          <div style={{ width: "100%", maxWidth: 1100, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <button
              onClick={() => {
                if (!token) { setShowAuthForPlan(true); return; }
                setWizardStep(0); setWizardAnswers({}); setShowWizard(true);
              }}
              style={{ width: "100%", padding: "15px 0", borderRadius: 14, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 20px rgba(196,122,46,0.38)", letterSpacing: "0.01em" }}>
              Confirm This Package →
            </button>
            <div style={{ display: "flex", gap: 16 }}>
              <button onClick={() => setSmartPlan(null)} style={{ background: "transparent", border: "1.5px solid rgba(196,122,46,0.3)", color: "#C47A2E", fontSize: 13, fontWeight: 600, cursor: "pointer", padding: "8px 20px", borderRadius: 10, fontFamily: "'Outfit', sans-serif" }}>← Change Services</button>
              <button onClick={openChatWithSocket} style={{ background: "none", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, cursor: "pointer", textDecoration: "underline", fontFamily: "'Outfit', sans-serif" }}>Talk to our team</button>
            </div>
          </div>
        </div>
      </div>
      {/* Auth gate for Confirm Package */}
      <AuthModal
        open={showAuthForPlan}
        onClose={() => setShowAuthForPlan(false)}
        onSuccess={() => { setShowAuthForPlan(false); setWizardStep(0); setWizardAnswers({}); setShowWizard(true); }}
      />

      {/* Smart Plan QuickView side panel */}
      {spQuickView && (
        <>
          <div onClick={() => setSpQuickView(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 1100 }} />
          <div style={{ position: "fixed", right: 0, top: 0, height: "100dvh", width: 420, maxWidth: "92vw", background: "#FFFCF5", zIndex: 1101, overflowY: "auto", boxShadow: "-8px 0 48px rgba(139,69,19,0.18)", animation: "qv-slide 0.32s cubic-bezier(0.4,0,0.2,1)", fontFamily: "'Outfit',sans-serif" }}>
            {/* Cover */}
            <div style={{ position: "relative", height: 230, flexShrink: 0 }}>
              <img src={spQuickView.portfolioPhotos?.[0] || spQuickView.image || "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=600&q=80"} alt={spQuickView.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <button className="tap-target" onClick={() => setSpQuickView(null)} style={{ position: "absolute", top: 12, right: 12, width: 34, height: 34, borderRadius: "50%", background: "rgba(0,0,0,0.55)", border: "none", color: "#fff", fontSize: 16, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
              {spQuickView.avgReviewScore > 0 && (
                <div style={{ position: "absolute", top: 12, left: 12, background: "rgba(196,122,46,0.92)", color: "#fff", borderRadius: 100, padding: "5px 12px", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                  <Star size={13} fill="#fff" /> {Number(spQuickView.avgReviewScore).toFixed(1)}
                </div>
              )}
              <span style={{ position: "absolute", bottom: 10, left: 12, fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", background: "rgba(196,122,46,0.9)", color: "#fff", padding: "3px 9px", borderRadius: 20 }}>
                {spQuickView.serviceType}
              </span>
            </div>
            {/* Content — matches normal booking Quick View style */}
            <div style={{ padding: "18px 20px 80px" }}>
              {/* Name + category badge */}
              <h2 style={{ fontSize: 20, fontWeight: 900, color: "#2C1A0E", margin: "0 0 8px", letterSpacing: "-0.01em" }}>{spQuickView.name}</h2>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 14 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", background: "rgba(196,122,46,0.12)", borderRadius: 100, padding: "3px 10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>{spQuickView.serviceType}</span>
                {spQuickView.isVerified && <span style={{ fontSize: 11, fontWeight: 700, color: "#15803d", background: "rgba(21,128,61,0.1)", borderRadius: 100, padding: "3px 10px" }}><Check size={11} style={{ verticalAlign: "-1px" }} /> Verified</span>}
                {spQuickView.isTopRated && <span style={{ fontSize: 11, fontWeight: 700, color: "#b45309", background: "rgba(245,158,11,0.1)", borderRadius: 100, padding: "3px 10px" }}><Star size={11} fill="#b45309" style={{ verticalAlign: "-1px" }} /> Top Rated</span>}
              </div>

              {/* Location + exp + team chips */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
                {(spQuickView.city || spQuickView.locations?.[0]) && <div style={{ fontSize: 12, color: "#6B3A1F", background: "#f5ede0", borderRadius: 20, padding: "5px 12px", display: "flex", alignItems: "center", gap: 4 }}><MapPin size={12} /> {spQuickView.city || spQuickView.locations?.[0]}</div>}
                {spQuickView.yearsOfExperience > 0 && <div style={{ fontSize: 12, color: "#6B3A1F", background: "#f5ede0", borderRadius: 20, padding: "5px 12px", display: "flex", alignItems: "center", gap: 4 }}><Clock size={12} /> {spQuickView.yearsOfExperience}y experience</div>}
                {spQuickView.teamSize > 0 && <div style={{ fontSize: 12, color: "#6B3A1F", background: "#f5ede0", borderRadius: 20, padding: "5px 12px", display: "flex", alignItems: "center", gap: 4 }}><Users size={12} /> Team of {spQuickView.teamSize}</div>}
              </div>

              {/* ABOUT section — 2×2 grid */}
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 10 }}>About</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {[
                    { label: "Events Completed", value: spQuickView.totalEventsCompleted > 0 ? `${spQuickView.totalEventsCompleted}+` : "—" },
                    { label: "Team Size",         value: spQuickView.teamSize > 0 ? `${spQuickView.teamSize}` : "—" },
                    { label: "Experience",        value: spQuickView.yearsOfExperience > 0 ? `${spQuickView.yearsOfExperience} years` : "—" },
                    { label: "Serves",            value: spQuickView.locations?.length > 0 ? spQuickView.locations.slice(0,2).join(", ") : (spQuickView.city || "—") },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ background: "#FFFCF5", borderRadius: 10, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.1)" }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>{label}</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E" }}>{value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SPECIALTIES — only if data present */}
              {(spQuickView.cuisine?.length > 0 || spQuickView.serviceStyle?.length > 0 || spQuickView.menuType?.length > 0 || spQuickView.avgReviewScore > 0) && (
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 10 }}>Specialties</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {spQuickView.cuisine?.length > 0 && (
                      <div style={{ background: "#FFFCF5", borderRadius: 10, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.1)" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Cuisine</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#2C1A0E", lineHeight: 1.4 }}>{(Array.isArray(spQuickView.cuisine) ? spQuickView.cuisine : [spQuickView.cuisine]).join(", ")}</div>
                      </div>
                    )}
                    {spQuickView.serviceStyle?.length > 0 && (
                      <div style={{ background: "#FFFCF5", borderRadius: 10, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.1)" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Service Style</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#2C1A0E", lineHeight: 1.4 }}>{(Array.isArray(spQuickView.serviceStyle) ? spQuickView.serviceStyle : [spQuickView.serviceStyle]).join(", ")}</div>
                      </div>
                    )}
                    {spQuickView.menuType?.length > 0 && (
                      <div style={{ background: "#FFFCF5", borderRadius: 10, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.1)" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Menu Type</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#2C1A0E", lineHeight: 1.4 }}>{(Array.isArray(spQuickView.menuType) ? spQuickView.menuType : [spQuickView.menuType]).join(", ")}</div>
                      </div>
                    )}
                    {spQuickView.avgReviewScore > 0 && (
                      <div style={{ background: "#FFFCF5", borderRadius: 10, padding: "12px 14px", border: "1px solid rgba(196,122,46,0.1)" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Rating</div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#C47A2E", display: "flex", alignItems: "center", gap: 4 }}><Star size={14} fill="#C47A2E" /> {Number(spQuickView.avgReviewScore).toFixed(1)}</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button onClick={() => setSpQuickView(null)}
                style={{ width: "100%", padding: "12px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "#C47A2E", fontSize: 14, fontWeight: 700, fontFamily: "'Outfit',sans-serif", cursor: "pointer", marginTop: 4 }}>
                <X size={14} style={{ verticalAlign: "-2px" }} /> Close
              </button>
            </div>
          </div>
          <style>{`@keyframes qv-slide { from { transform: translateX(100%) } to { transform: translateX(0) } }`}</style>
        </>
      )}

      {/* ── Centered Full Profile modal (smart planner) ── */}
      {spProfileView && (
        <>
          <div onClick={() => setSpProfileView(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1200, backdropFilter: "blur(4px)" }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 1201, background: "#FFFCF5", borderRadius: 22, width: "95%", maxWidth: 640, maxHeight: "92vh", overflowY: "auto", boxShadow: "0 28px 72px rgba(0,0,0,0.3)", fontFamily: "'Outfit',sans-serif" }}>
            {/* Hero photo */}
            <div style={{ position: "relative", height: 240, flexShrink: 0 }}>
              <img src={spProfileView.portfolioPhotos?.[0] || spProfileView.image || "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=800&q=80"} alt={spProfileView.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.65) 0%, transparent 55%)" }} />
              <button className="tap-target" onClick={() => setSpProfileView(null)} style={{ position: "absolute", top: 14, right: 14, width: 34, height: 34, borderRadius: "50%", background: "rgba(0,0,0,0.55)", border: "none", color: "#fff", fontSize: 17, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={17} /></button>
              {spProfileView.avgReviewScore > 0 && <div style={{ position: "absolute", top: 14, left: 14, background: "rgba(196,122,46,0.95)", color: "#fff", borderRadius: 100, padding: "5px 13px", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}><Star size={13} fill="#fff" /> {Number(spProfileView.avgReviewScore).toFixed(1)}</div>}
              {spProfileView.isVerified && <div style={{ position: "absolute", top: 14, left: spProfileView.avgReviewScore > 0 ? 90 : 14, background: "rgba(21,128,61,0.92)", color: "#fff", borderRadius: 100, padding: "5px 13px", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}><Check size={12} /> Verified</div>}
              <div style={{ position: "absolute", bottom: 16, left: 18 }}>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", background: "rgba(196,122,46,0.9)", color: "#fff", padding: "3px 10px", borderRadius: 20 }}>{spProfileView.serviceType}</span>
                <h2 style={{ fontSize: "clamp(1.2rem,3vw,1.6rem)", fontWeight: 900, color: "#fff", margin: "6px 0 0", letterSpacing: "-0.01em" }}>{spProfileView.name}</h2>
              </div>
            </div>

            {/* Content */}
            <div style={{ padding: "20px 24px 28px" }}>
              {/* Info chips */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                {spProfileView.city && <span style={{ fontSize: 12, color: "#6B3A1F", background: "rgba(196,122,46,0.07)", borderRadius: 20, padding: "5px 13px", border: "1px solid rgba(196,122,46,0.15)", display: "inline-flex", alignItems: "center", gap: 4 }}><MapPin size={12} /> {spProfileView.city}</span>}
                {spProfileView.yearsOfExperience > 0 && <span style={{ fontSize: 12, color: "#6B3A1F", background: "rgba(196,122,46,0.07)", borderRadius: 20, padding: "5px 13px", border: "1px solid rgba(196,122,46,0.15)", display: "inline-flex", alignItems: "center", gap: 4 }}><Clock size={12} /> {spProfileView.yearsOfExperience}y exp</span>}
                {spProfileView.teamSize > 0 && <span style={{ fontSize: 12, color: "#6B3A1F", background: "rgba(196,122,46,0.07)", borderRadius: 20, padding: "5px 13px", border: "1px solid rgba(196,122,46,0.15)", display: "inline-flex", alignItems: "center", gap: 4 }}><Users size={12} /> Team {spProfileView.teamSize}</span>}
                {spProfileView.totalEventsCompleted > 0 && <span style={{ fontSize: 12, color: "#6B3A1F", background: "rgba(196,122,46,0.07)", borderRadius: 20, padding: "5px 13px", border: "1px solid rgba(196,122,46,0.15)", display: "inline-flex", alignItems: "center", gap: 4 }}><PartyPopper size={12} /> {spProfileView.totalEventsCompleted}+ events</span>}
                {spProfileView.price > 0 && <span style={{ fontSize: 12, color: "#C47A2E", background: "rgba(196,122,46,0.07)", borderRadius: 20, padding: "5px 13px", border: "1px solid rgba(196,122,46,0.15)", fontWeight: 700 }}>₹{Number(spProfileView.price).toLocaleString("en-IN")}+</span>}
              </div>

              {/* Stats grid — like VendorDetails */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
                {[
                  { label: "Rating",    value: spProfileView.avgReviewScore > 0 ? <><Star size={13} fill="#2C1A0E" style={{ verticalAlign: "-2px" }} /> {Number(spProfileView.avgReviewScore).toFixed(1)}</> : "—" },
                  { label: "Experience", value: spProfileView.yearsOfExperience > 0 ? `${spProfileView.yearsOfExperience} yrs` : "—" },
                  { label: "Team",      value: spProfileView.teamSize > 0 ? spProfileView.teamSize : "—" },
                  { label: "Events",    value: spProfileView.totalEventsCompleted > 0 ? `${spProfileView.totalEventsCompleted}+` : "—" },
                ].map(({ label, value }) => (
                  <div key={label} style={{ background: "#fff", borderRadius: 10, padding: "10px 12px", border: "1px solid rgba(196,122,46,0.1)", textAlign: "center" }}>
                    <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>{label}</div>
                    <div style={{ fontSize: 15, fontWeight: 900, color: "#2C1A0E" }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Bio */}
              {spProfileView.bio && (
                <p style={{ fontSize: 13.5, color: "#6B3A1F", lineHeight: 1.7, margin: "0 0 18px", padding: "14px 16px", background: "rgba(196,122,46,0.04)", borderRadius: 12, border: "1px solid rgba(196,122,46,0.1)" }}>{spProfileView.bio}</p>
              )}

              {/* Portfolio photos */}
              {spProfileView.portfolioPhotos?.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 10px" }}>Portfolio</p>
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                    {spProfileView.portfolioPhotos.slice(0, 8).map((photo, i) => (
                      <img key={i} src={photo} alt="" style={{ width: 100, height: 80, objectFit: "cover", borderRadius: 10, flexShrink: 0, border: "1.5px solid rgba(196,122,46,0.12)" }} />
                    ))}
                  </div>
                </div>
              )}

              {/* Locations */}
              {spProfileView.locations?.length > 0 && (
                <div style={{ marginBottom: 16, padding: "12px 16px", background: "rgba(196,122,46,0.04)", borderRadius: 10, border: "1px solid rgba(196,122,46,0.1)" }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#6B3A1F" }}><MapPin size={12} style={{ verticalAlign: "-2px" }} /> Serves: </span>
                  <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>{spProfileView.locations.join(", ")}</span>
                </div>
              )}

              {/* Amenities / highlights if available */}
              {spProfileView.amenities?.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 8px" }}>Highlights</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {spProfileView.amenities.slice(0, 8).map((a, i) => (
                      <span key={i} style={{ fontSize: 11.5, color: "#6B3A1F", background: "rgba(196,122,46,0.06)", borderRadius: 100, padding: "3px 10px", border: "1px solid rgba(196,122,46,0.12)", display: "inline-flex", alignItems: "center", gap: 4 }}><Check size={11} /> {a}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Request to Chat CTA */}
              <button
                onClick={() => {
                  setSpProfileView(null);
                  dispatch(setBookingType("let-us-do-it"));
                  openVendorChat({ _id: spProfileView._id, name: spProfileView.name, serviceType: spProfileView.serviceType });
                }}
                style={{ width: "100%", padding: "14px", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.25)", background: "#fff", color: "#C47A2E", fontSize: 14, fontWeight: 700, fontFamily: "'Outfit',sans-serif", cursor: "pointer" }}>
                <MessageCircle size={14} style={{ verticalAlign: "-2px" }} /> Request to Chat
              </button>
            </div>
          </div>
        </>
      )}

      <style>{`
        @media (max-width: 900px) { .smart-vendor-grid { grid-template-columns: repeat(2,1fr) !important; } }
        @media (max-width: 540px) { .smart-vendor-grid { grid-template-columns: repeat(2,1fr) !important; } }
      `}</style>
      </>
    );
  }

  if (showVendorScreen && planLoading) {
    return (
      <>
      <div style={{ minHeight: "100vh", background: "#fff8f2", fontFamily: "'Outfit', sans-serif" }}>
        <BasicSpeedDial />
        <HamburgerNav active="Browse" noCompare showBack />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "calc(100vh - 72px)", padding: "40px 20px", textAlign: "center" }}>
          <div style={{ width: 60, height: 60, border: "5px solid rgba(196,122,46,0.15)", borderTopColor: "#C47A2E", borderRadius: "50%", animation: "tendr-spin 0.8s linear infinite", marginBottom: 32 }} />
          <h2 style={{ fontSize: "clamp(1.5rem, 3vw, 2rem)", fontWeight: 800, color: "#2C1A0E", marginBottom: 10, letterSpacing: "-0.01em" }}>
            Building your plan…
          </h2>
          <p style={{ fontSize: 15, color: "rgba(107, 58, 31, 0.7)", maxWidth: 340 }}>
            Matching top vendors to your budget &amp; event preferences
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 28, flexWrap: "wrap", justifyContent: "center" }}>
            {selectedVendors.map(cat => (
              <span key={cat} style={{ padding: "5px 14px", borderRadius: 100, background: "rgba(196,122,46,0.1)", color: "#C47A2E", fontSize: 12, fontWeight: 700, border: "1.5px solid rgba(196,122,46,0.2)", display: "inline-flex", alignItems: "center", gap: 5 }}>
                {cat === "Caterer" ? <Utensils size={12} /> : cat === "Decorator" ? <Palette size={12} /> : cat === "Photographer" ? <Camera size={12} /> : <Music size={12} />} {cat}
              </span>
            ))}
          </div>
        </div>
        <style>{`@keyframes tendr-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
      </>
    );
  }

  if (showVendorScreen) {
    const isYouDoIt = bookingType === "you-do-it";

    return (
      <>
      {/* ── Inline Vendor Picker Modal ─────────────────────────────────────── */}
      {isYouDoIt && browseModalCat && (
        <>
          <div onClick={() => setBrowseModalCat(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 9990 }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 9991, background: "#FFFCF5", borderRadius: 20, width: "92%", maxWidth: 480, maxHeight: "80dvh", display: "flex", flexDirection: "column", boxShadow: "0 24px 64px rgba(0,0,0,0.3)", fontFamily: "'Outfit', sans-serif", overflow: "hidden" }}>
            <div style={{ padding: "16px 18px 12px", borderBottom: "1px solid rgba(196,122,46,0.12)", flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 3 }}>{YDI_ICON[browseModalCat]} {YDI_LABEL[browseModalCat] || browseModalCat}</div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: "#2C1A0E", margin: 0 }}>Pick a vendor for your package</h3>
                </div>
                <button className="tap-target" onClick={() => setBrowseModalCat(null)} style={{ width: 32, height: 32, borderRadius: "50%", border: "1.5px solid rgba(196,122,46,0.2)", background: "transparent", cursor: "pointer", color: "rgba(107, 58, 31, 0.7)", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
              </div>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>
              {browseVendorLoading ? (
                <div style={{ padding: "40px 0", textAlign: "center", color: "rgba(107, 58, 31, 0.7)", fontSize: 13 }}>Loading vendors…</div>
              ) : browseVendorList.length === 0 ? (
                <div style={{ padding: "36px 18px", textAlign: "center" }}>
                  <div style={{ marginBottom: 8, color: "rgba(107, 58, 31, 0.7)", display: "flex", justifyContent: "center" }}><Frown size={22} /></div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", marginBottom: 4 }}>No vendors found</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)" }}>Try browsing all vendors on the listings page</div>
                </div>
              ) : browseVendorList.map((v, i) => {
                const isPicked = pickedVendors[browseModalCat]?._id === v._id;
                const photo = v.portfolioPhotos?.[0] || v.image || v.coverImage || "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=200&q=80";
                const price = v.startingPrice || v.minPrice || v.price;
                return (
                  <div key={v._id || i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 18px", borderBottom: "1px solid rgba(196,122,46,0.06)", background: isPicked ? "rgba(21,128,61,0.04)" : "transparent" }}>
                    <img src={photo} alt={v.name} style={{ width: 52, height: 44, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: "#2C1A0E", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name || v.businessName || "Vendor"}</div>
                      <div style={{ display: "flex", gap: 8, marginTop: 2, flexWrap: "wrap" }}>
                        {price && <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E" }}>₹{Number(price).toLocaleString("en-IN")}+</span>}
                        {v.isVerified && <span style={{ fontSize: 10, fontWeight: 700, color: "#15803d" }}><Check size={10} style={{ verticalAlign: "-1px" }} /> Verified</span>}
                        {(v.city || v.locations?.[0]) && <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}><MapPin size={10} style={{ verticalAlign: "-1px" }} /> {v.city || v.locations[0]}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => { setPickedVendors(p => ({ ...p, [browseModalCat]: v })); setBrowseModalCat(null); }}
                      style={{ padding: "7px 14px", borderRadius: 9, border: "none", background: isPicked ? "#15803d" : "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}
                    >{isPicked ? <><Check size={12} style={{ verticalAlign: "-2px" }} /> Picked</> : "Pick"}</button>
                  </div>
                );
              })}
            </div>
            <div style={{ padding: "10px 18px 14px", borderTop: "1px solid rgba(196,122,46,0.1)", textAlign: "center", flexShrink: 0 }}>
              <button
                onClick={() => { setBrowseModalCat(null); dispatch(setFilters({ serviceType: browseModalCat, eventType: formData?.eventType || "", locationType: formData?.location || "", date: formData?.date || "", guestCount: Number(formData?.guests) || 0 })); navigate("/listings?fromPlan=1"); }}
                style={{ background: "none", border: "none", color: "#C47A2E", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'Outfit', sans-serif", textDecoration: "underline" }}
              >Browse more on the listings page →</button>
            </div>
          </div>
        </>
      )}

      {/* ── You-Do-It Confirm & Send Modal ─────────────────────────────────── */}
      {isYouDoIt && showYdiConfirm && (
        <>
          <div onClick={() => setShowYdiConfirm(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 9992 }} />
          <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 9993, background: "#FFFCF5", borderRadius: 20, width: "92%", maxWidth: 440, boxShadow: "0 24px 64px rgba(0,0,0,0.3)", fontFamily: "'Outfit', sans-serif", overflow: "hidden" }}>
            <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "16px 20px" }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: "rgba(204,171,74,0.7)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 4 }}>Confirm Package Request</div>
              <h3 style={{ fontSize: 16, fontWeight: 900, color: "#CCAB4A", margin: 0 }}>Send request to your vendors?</h3>
            </div>
            <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ background: "rgba(196,122,46,0.05)", borderRadius: 10, padding: "10px 14px", border: "1px solid rgba(196,122,46,0.12)", marginBottom: 2 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Event Details</div>
                {[{ l: "Type", v: formData?.eventType }, { l: "Date", v: formData?.date }, { l: "Location", v: formData?.location }, { l: "Guests", v: formData?.guests && `${formData.guests} guests` }].filter(r => r.v).map(r => (
                  <div key={r.l} style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", fontWeight: 600 }}>{r.l}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>{r.v}</span>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 10, fontWeight: 800, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 2 }}>Vendors Selected</div>
              {Object.entries(pickedVendors).map(([cat, v]) => (
                <div key={cat} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 10, background: "rgba(21,128,61,0.05)", border: "1px solid rgba(21,128,61,0.12)" }}>
                  <span style={{ fontSize: 15, display: "inline-flex" }}>{YDI_ICON[cat] || <Tag size="1em" />}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>{v.name || v.businessName}</div>
                    <div style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)" }}>{YDI_LABEL[cat] || cat}</div>
                  </div>
                  {(v.startingPrice || v.price) && <span style={{ fontSize: 12, fontWeight: 800, color: "#C47A2E" }}>₹{Number(v.startingPrice || v.price).toLocaleString("en-IN")}+</span>}
                </div>
              ))}
              <p style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)", textAlign: "center", margin: "4px 0 0", lineHeight: 1.55 }}>Our team will coordinate with each vendor on your behalf. You'll track everything in one chat.</p>
            </div>
            <div style={{ padding: "0 20px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
              <button onClick={submitYouDoItPlan} disabled={ydiSubmitLoading}
                style={{ width: "100%", padding: "13px 0", borderRadius: 12, border: "none", background: ydiSubmitLoading ? "rgba(196,122,46,0.4)" : "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 14, fontWeight: 800, cursor: ydiSubmitLoading ? "not-allowed" : "pointer", fontFamily: "'Outfit', sans-serif" }}
              >{ydiSubmitLoading ? "Sending…" : "Confirm & Send →"}</button>
              <button onClick={() => setShowYdiConfirm(false)}
                style={{ width: "100%", padding: "10px 0", borderRadius: 12, border: "1.5px solid rgba(196,122,46,0.25)", background: "transparent", color: "rgba(107, 58, 31, 0.7)", fontSize: 13, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}
              >Back</button>
            </div>
          </div>
        </>
      )}

      <div
        className="min-h-screen w-full"
        style={{ background: "#fff8f2", fontFamily: "'Outfit', sans-serif" }}
      >
        <BasicSpeedDial />
        <HamburgerNav active="Browse" noCompare showBack />


        <style>{`
          @media(max-width:600px){
            .event-cat-img{height:55px!important}
            .event-cat-body{padding:6px 8px 8px!important}
            .event-cat-body h3{font-size:11px!important}
            .event-cat-body p{font-size:10px!important;margin-bottom:3px!important}
            .tendr-suggests-wrap{padding:8px 12px 10px!important;gap:6px!important}
            .tendr-suggests-header{padding:8px 12px 0!important}
            .budget-tier-grid{gap:8px!important}
            .sp-pkg-header{padding:14px 16px!important;border-radius:14px!important}
            .smart-vendor-grid{gap:8px!important}
          }
        `}</style>
        <div className="w-full px-4 sm:px-8 lg:px-16 pt-10 pb-16 flex flex-col items-center">

          {/* Title */}
          <div className="text-center mb-6">
            <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.4rem)", fontWeight: 800, color: "#2C1A0E", letterSpacing: "-0.02em", marginBottom: 10 }}>
              Select Services You Need
            </h2>
            <p style={{ fontSize: 16, color: "#6B4226", fontWeight: 400 }}>
              {isYouDoIt
                ? "Choose one or more — we'll show you the best vendors next"
                : "Choose one or more — we'll instantly build your event lineup"}
            </p>
          </div>

          {/* ── Tendr Smart Suggestions strip ── */}
          {(() => {
            if (!formData.eventType) return null;
            const recs = getRecommendations({
              eventType: formData.eventType,
              guests: formData.guests,
              categoryBudgets: savedCategoryBudgets,
            });
            recs.services = reorderByConversion(recs.services, conversionRates.services);
            recs.themes   = reorderByConversion(recs.themes, conversionRates.themes);
            const guests = parseInt(formData.guests, 10);
            const hasGuests = guests > 0;
            const hasBudget = recs.totalBudget > 0;
            const fmtBudgetShort = (n) => n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${Math.round(n / 1000)}k`;

            // Fire session tracking on first render of this strip
            startSession({
              eventType: formData.eventType,
              guestCount: guests || 0,
              budgetRange: hasBudget ? fmtBudgetShort(recs.totalBudget) : "",
              city: formData.location || "",
              userId: authUser?._id || null,
              recommendedServices: recs.services,
            });

            return (
              <div style={{ width: "100%", maxWidth: 1100, marginBottom: 16, borderRadius: 14, overflow: "hidden", background: "linear-gradient(135deg, #1a0f06 0%, #2C1A0E 55%, #3a1e0a 100%)", border: "1.5px solid rgba(204,171,74,0.2)", boxShadow: "0 4px 16px rgba(0,0,0,0.15)" }}>
                <div className="tendr-suggests-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 14px", flexWrap: "wrap", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <Sparkles size={13} color="#CCAB4A" />
                    <span style={{ fontSize: 11, fontWeight: 800, color: "#CCAB4A", letterSpacing: "0.06em", textTransform: "uppercase" }}>Tendr Suggests</span>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.4)" }}>
                      · For your {formData.eventType}
                      {hasGuests ? ` · ${guests} Guests` : ""}
                      {hasBudget ? ` · ${fmtBudgetShort(recs.totalBudget)}` : ""}
                    </span>
                  </div>
                </div>
                <div className="tendr-suggests-wrap" style={{ padding: "6px 14px 10px", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {recs.services.map((svc) => (
                      <span key={svc} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: "#fff", background: "rgba(204,171,74,0.14)", border: "1px solid rgba(204,171,74,0.3)", borderRadius: 100, padding: "3px 10px" }}>
                        <Check size={10} color="#CCAB4A" style={{ strokeWidth: 3 }} />
                        {SERVICE_LABELS[svc] || svc}
                      </span>
                    ))}
                    {recs.themes.slice(0, 3).map((theme) => (
                      <span key={theme} style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.7)", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 100, padding: "3px 10px" }}>
                        {theme}
                      </span>
                    ))}
                  </div>
                  {recs.tip && (
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", lineHeight: 1.4, display: "flex", alignItems: "flex-start", gap: 4 }}><Lightbulb size={12} style={{ flexShrink: 0, marginTop: 1 }} /> {recs.tip}</div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Vendor category cards */}
          {(() => {
            const recs = formData.eventType
              ? getRecommendations({ eventType: formData.eventType, guests: formData.guests, categoryBudgets: savedCategoryBudgets })
              : { services: [] };
            recs.services = reorderByConversion(recs.services, conversionRates.services);

            // Recommended cards first, then the rest
            const sortedVendors = [
              ...vendors.filter(v => recs.services.includes(v.id)),
              ...vendors.filter(v => !recs.services.includes(v.id)),
            ];

            return (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-5 w-full" style={{ maxWidth: 1100, marginBottom: 36 }}>
                {sortedVendors.map((vendor) => {
                  const isSelected = selectedVendors.includes(vendor.id);
                  const isRecommended = recs.services.includes(vendor.id) || (aiRecs?.vendorCategories || []).includes(vendor.id);
                  const count = vendorCounts[vendor.id] ?? vendorCounts[vendor.id.toLowerCase()] ?? vendorCounts[Object.keys(vendorCounts).find(k => k.toLowerCase() === vendor.id.toLowerCase())];
                  return (
                    <div
                      key={vendor.id}
                      onClick={() => {
                        if (isSelected) {
                          dispatch(removeSelectedVendor(vendor.id));
                          if (isRecommended) trackDeselect(vendor.id);
                        } else {
                          dispatch(addSelectedVendor(vendor.id));
                          if (isRecommended) { trackClick(vendor.id); trackSelect(vendor.id); }
                        }
                      }}
                      style={{
                        background: "#fff",
                        border: isSelected
                          ? "2.5px solid #C47A2E"
                          : isRecommended
                          ? "2px solid rgba(196,122,46,0.35)"
                          : "2px solid rgba(0,0,0,0.06)",
                        borderRadius: 20,
                        overflow: "hidden",
                        cursor: "pointer",
                        boxShadow: isSelected
                          ? "0 6px 24px rgba(196,122,46,0.22)"
                          : isRecommended
                          ? "0 4px 18px rgba(196,122,46,0.14)"
                          : "0 2px 12px rgba(0,0,0,0.07)",
                        transition: "all 0.22s ease",
                        position: "relative",
                        transform: isSelected ? "translateY(-3px)" : "translateY(0)",
                      }}
                    >
                      <div className="event-cat-img" style={{ position: "relative", height: 90, overflow: "hidden" }}>
                        <img
                          src={vendor.photo}
                          alt={vendor.title}
                          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", filter: isSelected ? "brightness(1.05)" : "brightness(0.92)", transition: "filter 0.22s" }}
                        />
                        <div style={{ position: "absolute", inset: 0, background: isSelected ? "linear-gradient(to top, rgba(196,122,46,0.55) 0%, transparent 60%)" : "linear-gradient(to top, rgba(0,0,0,0.45) 0%, transparent 60%)", transition: "background 0.22s" }} />

                        {/* Recommended badge — top left */}
                        {isRecommended && !isSelected && (
                          <div style={{ position: "absolute", top: 9, left: 9, background: "linear-gradient(135deg, #C47A2E, #CCAB4A)", borderRadius: 100, padding: "3px 9px", display: "flex", alignItems: "center", gap: 4 }}>
                            <Sparkles size={9} color="#fff" />
                            <span style={{ fontSize: 9, color: "#fff", fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase" }}>Recommended</span>
                          </div>
                        )}

                        {/* Selected checkmark — top right */}
                        <div style={{ position: "absolute", top: 10, right: 10, width: 26, height: 26, borderRadius: "50%", background: isSelected ? "#C47A2E" : "rgba(255,255,255,0.6)", display: "flex", alignItems: "center", justifyContent: "center", color: isSelected ? "#fff" : "transparent", border: isSelected ? "none" : "2px solid rgba(255,255,255,0.7)", transition: "all 0.2s", backdropFilter: "blur(4px)" }}>
                          <Check size={14} />
                        </div>
                      </div>

                      <div className="event-cat-body" style={{ padding: "10px 12px 12px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                          <span style={{ color: "#C47A2E" }}>{vendor.icon}</span>
                          <h3 style={{ fontSize: 13, fontWeight: 700, color: "#2C1A0E", margin: 0 }}>{vendor.title}</h3>
                        </div>
                        <p style={{ fontSize: 12, color: "#6B3A1F", fontWeight: 400, margin: "0 0 6px", lineHeight: 1.45 }}>{vendor.description}</p>
                        {isRecommended && aiRecs?.vendorMatches?.[vendor.id]?.length > 0 && (
                          <div style={{ fontSize: 11, color: "#C47A2E", fontWeight: 600, marginBottom: 6, lineHeight: 1.4 }}>
                            e.g. {aiRecs.vendorMatches[vendor.id][0].name}
                            {aiRecs.vendorMatches[vendor.id][0].price > 0 ? ` — ₹${aiRecs.vendorMatches[vendor.id][0].price.toLocaleString("en-IN")}` : ""}
                          </div>
                        )}
                        {isRecommended && !aiRecs?.vendorMatches?.[vendor.id]?.length && aiRecs?.categoryPricing?.[vendor.id]?.headline && (
                          <div style={{ fontSize: 11, color: "#C47A2E", fontWeight: 600, marginBottom: 6 }}>
                            Typically ₹{aiRecs.categoryPricing[vendor.id].headline.min.toLocaleString("en-IN")}–₹{aiRecs.categoryPricing[vendor.id].headline.max.toLocaleString("en-IN")}
                          </div>
                        )}
                        {isYouDoIt && (
                          <span style={{ display: "inline-block", fontSize: 11.5, fontWeight: 600, color: count !== undefined && count > 0 ? "#16a34a" : "#C47A2E", background: count !== undefined && count > 0 ? "rgba(22,163,74,0.08)" : "rgba(196,122,46,0.1)", padding: "3px 9px", borderRadius: 100, animation: (count === undefined && formData.date) ? "tendr-pulse 1.2s ease-in-out infinite" : "none" }}>
                            {count !== undefined && count > 0
                              ? <><Check size={11} style={{ verticalAlign: "-1px" }} /> {count} available on {new Date(formData.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</>
                              : !availabilityLoaded && formData.date ? "Fetching availability…"
                              : formData.date ? "Tap to browse vendors" : "Add a date to check availability"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Extra requirements chips — always visible, same for both flows */}
          {(() => {
            const _eic = (d) => <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true">{d}</svg>;
            const EXTRA_ICONS = {
              "Tables":          _eic(<><rect x="3" y="8" width="18" height="2" rx="1"/><path d="M6 10v6M18 10v6M4 16h16"/></>),
              "Mats / Carpets":  _eic(<><rect x="2" y="8" width="20" height="8" rx="1"/><line x1="2" y1="12" x2="22" y2="12"/></>),
              "Generator":       _eic(<><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/></>),
              "Air Cooler":      _eic(<><path d="M12 22V2M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07l14.14-14.14"/><circle cx="12" cy="12" r="4"/></>),
              "Heater":          _eic(<><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z"/></>),
              "Fan Arrangement": _eic(<><path d="M12 22V2M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07l14.14-14.14"/><circle cx="12" cy="12" r="2"/></>),
              "Washroom Setup":  _eic(<><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></>),
              "Security Staff":  _eic(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></>),
              "Valet Parking":   _eic(<><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 5v3h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></>),
              "LED Screen":      _eic(<><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></>),
              "Standees":        _eic(<><rect x="5" y="2" width="14" height="18" rx="1"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="12" y2="22"/></>),
              "Welcome Board":   _eic(<><rect x="3" y="3" width="18" height="13" rx="1"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="16" x2="12" y2="21"/></>),
            };
            const EXTRA_GROUPS = [
              {
                label: "Infrastructure",
                items: ["Tables", "Mats / Carpets", "Generator", "Air Cooler", "Heater", "Fan Arrangement", "Washroom Setup"].map(id => ({ id })),
              },
              {
                label: "Staff",
                items: ["Security Staff", "Valet Parking"].map(id => ({ id })),
              },
              {
                label: "Display",
                items: ["LED Screen", "Standees", "Welcome Board"].map(id => ({ id })),
              },
            ];
            return (
              <div className="w-full mt-2" style={{ maxWidth: 1100, marginBottom: 32, padding: "18px 20px", background: "#fff", borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.14)", boxShadow: "0 2px 8px rgba(196,122,46,0.05)" }}>
                <p style={{ fontSize: 13, color: "#2C1A0E", fontWeight: 700, marginBottom: 14, letterSpacing: "0.01em" }}>
                  Anything else needed at the venue?
                  {extraRequirements.length > 0 && (
                    <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: "#C47A2E", background: "rgba(196,122,46,0.1)", borderRadius: 100, padding: "2px 9px" }}>
                      {extraRequirements.length} selected
                    </span>
                  )}
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {EXTRA_GROUPS.map(group => (
                    <div key={group.label}>
                      <div style={{ fontSize: 10, fontWeight: 800, color: "rgba(107, 58, 31, 0.7)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>{group.label}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {group.items.map(({ id }) => {
                          const on = extraRequirements.includes(id);
                          return (
                            <button
                              key={id}
                              onClick={() => dispatch(toggleExtraRequirement(id))}
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 5,
                                padding: "6px 13px", borderRadius: 100, fontSize: 12, fontWeight: 600,
                                fontFamily: "'Outfit', sans-serif", cursor: "pointer", transition: "all 0.15s",
                                border: on ? "1.5px solid #C47A2E" : "1.5px solid rgba(196,122,46,0.22)",
                                background: on ? "linear-gradient(135deg,rgba(196,122,46,0.14),rgba(204,171,74,0.12))" : "#FAFAF8",
                                color: on ? "#7A3A0E" : "#6B5540",
                                boxShadow: on ? "0 2px 8px rgba(196,122,46,0.15)" : "none",
                              }}
                            >
                              {EXTRA_ICONS[id]} {id}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Live performance prompt */}
          {selectedVendors.length > 0 && !perfPromptSkipped && (() => {
            const openPerfModal = async () => {
              setShowPerfModal(true);
              if (availablePerfs !== null) return;
              setPerfLoading(true);
              try {
                const cached = (() => { try { const r = sessionStorage.getItem('tendr_perf_avail_v1'); return r ? JSON.parse(r) : null; } catch { return null; } })();
                if (cached) {
                  setAvailablePerfs(PERFORMER_TYPES.filter(p => cached.includes(p.type)));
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
                  setAvailablePerfs(PERFORMER_TYPES.filter(p => avail.includes(p.type)));
                }
              } finally {
                setPerfLoading(false);
              }
            };
            if (selectedPerformer) {
              return (
                <div className="w-full" style={{ maxWidth: 1100, marginBottom: 24 }}>
                  <div style={{ borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.22)", background: "linear-gradient(135deg,rgba(196,122,46,0.07),rgba(204,171,74,0.05))", padding: "16px 20px", fontFamily: "'Outfit', sans-serif", display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ fontSize: 28, flexShrink: 0 }}>{selectedPerformer.emoji}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: "#2C1A0E", marginBottom: 2 }}>
                        {selectedPerformer.label} added to your event
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.4 }}>
                        We'll recommend you the best {selectedPerformer.label.toLowerCase()} for your event.
                        <button onClick={() => dispatch(setSelectedPerformer(null))} style={{ marginLeft: 8, background: "none", border: "none", cursor: "pointer", color: "#C47A2E", fontSize: 12, fontWeight: 700, padding: 0, fontFamily: "'Outfit', sans-serif" }}>Change →</button>
                      </div>
                    </div>
                    <button onClick={() => dispatch(setSelectedPerformer(null))} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(28,9,0,0.35)", fontSize: 18, padding: 4, lineHeight: 1, flexShrink: 0 }}><X size={18} /></button>
                  </div>
                </div>
              );
            }
            return (
              <div className="w-full" style={{ maxWidth: 1100, marginBottom: 24 }}>
                <div style={{ borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.16)", background: "#fff", padding: "16px 20px", fontFamily: "'Outfit', sans-serif", display: "flex", alignItems: "center", gap: 14 }}>
                  <span style={{ color: "#C47A2E", flexShrink: 0, display: "flex" }}><Mic size={28} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: "#2C1A0E", marginBottom: 4 }}>Want live performance at your event?</div>
                    <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", marginBottom: 12, lineHeight: 1.4 }}>Add a singer, live band, anchor, choreographer and more.</div>
                    <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
                      <button onClick={openPerfModal} style={{ padding: "7px 16px", borderRadius: 10, background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", border: "none", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                        Yes, show options
                      </button>
                      <button onClick={() => setPerfPromptSkipped(true)} style={{ padding: "7px 14px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.2)", background: "#fff", color: "rgba(107, 58, 31, 0.7)", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                        Not now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Performer picker modal */}
          {showPerfModal && (
            <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.52)", backdropFilter: "blur(6px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
              onClick={() => setShowPerfModal(false)}>
              <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 24, padding: "28px 24px", maxWidth: 460, width: "100%", boxShadow: "0 24px 80px rgba(0,0,0,0.22)", fontFamily: "'Outfit', sans-serif" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: "#2C1A0E" }}>Live Performance</div>
                    <div style={{ fontSize: 12.5, color: "rgba(107, 58, 31, 0.7)", marginTop: 3 }}>Select what kind you'd like for your event</div>
                  </div>
                  <button className="tap-target" onClick={() => setShowPerfModal(false)} style={{ background: "rgba(196,122,46,0.08)", border: "none", cursor: "pointer", borderRadius: "50%", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, color: "rgba(107, 58, 31, 0.7)", flexShrink: 0 }}><X size={16} /></button>
                </div>
                {perfLoading ? (
                  <div style={{ textAlign: "center", padding: "32px 0", color: "rgba(107, 58, 31, 0.7)" }}>Checking availability…</div>
                ) : !availablePerfs || availablePerfs.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "32px 0", color: "rgba(107, 58, 31, 0.7)" }}>No performers available right now.</div>
                ) : (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 16 }}>
                      {availablePerfs.map(p => (
                        <button key={p.type}
                          onClick={() => { dispatch(setSelectedPerformer(p)); setShowPerfModal(false); }}
                          style={{ position: "relative", aspectRatio: "1 / 1.05", borderRadius: 14, border: "1.5px solid rgba(196,122,46,0.2)", overflow: "hidden", cursor: "pointer", padding: 0, transition: "all 0.18s", background: "#1C0A04" }}
                          onMouseEnter={e => { e.currentTarget.style.border = "1.5px solid #C47A2E"; e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "0 8px 20px rgba(196,122,46,0.25)"; }}
                          onMouseLeave={e => { e.currentTarget.style.border = "1.5px solid rgba(196,122,46,0.2)"; e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "none"; }}>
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

          {/* DIY flow: prompt users to browse and shortlist vendors */}
          {isYouDoIt && selectedVendors.length > 0 && (
            <div className="w-full" style={{ maxWidth: 1100, marginBottom: 24 }}>
              <div style={{ borderRadius: 16, border: "1.5px solid rgba(196,122,46,0.18)", background: "linear-gradient(135deg,rgba(196,122,46,0.06),rgba(204,171,74,0.04))", padding: "18px 22px", fontFamily: "'Outfit', sans-serif", display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ color: "#C47A2E", flexShrink: 0, display: "flex" }}><ShoppingBag size={32} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#2C1A0E", marginBottom: 3 }}>Browse &amp; shortlist vendors</div>
                  <div style={{ fontSize: 12, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5 }}>
                    Use the <strong>Browse →</strong> links for each service in the sidebar to find vendors. Shortlist as many as you like — then send a single request from the shortlist icon.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Event form summary */}
          <div className="w-full mb-8" style={{ maxWidth: 1100 }}>
            <EventFormSummary />
          </div>

          {/* CTA buttons */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, width: "100%", maxWidth: 860 }}>

            {/* Error state */}
            {planError && (
              <div style={{ background: "#fff8f2", border: "1.5px solid rgba(196,122,46,0.25)", borderRadius: 14, padding: "18px 24px", textAlign: "center", maxWidth: 420, fontFamily: "'Outfit', sans-serif" }}>
                <div style={{ marginBottom: 8, display:"flex", justifyContent:"center" }}><svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
                <p style={{ fontSize: 14, fontWeight: 700, color: "#2C1A0E", margin: "0 0 6px" }}>Couldn't build your plan right now</p>
                <p style={{ fontSize: 13, color: "rgba(107, 58, 31, 0.7)", margin: "0 0 14px" }}>Our server may be waking up — try again in a moment.</p>
                {planErrorMsg && <p style={{ fontSize: 11, color: "#bbb", margin: "0 0 12px", wordBreak: "break-all" }}>{planErrorMsg}</p>}
                <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                  <button onClick={() => fetchSmartPlan()}
                    style={{ padding: "9px 20px", borderRadius: 10, border: "1.5px solid rgba(196,122,46,0.3)", background: "#fff", color: "#C47A2E", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                    ↺ Try Again
                  </button>
                  <button onClick={() => { setPlanError(false); openBaatKaroChat(); }}
                    style={{ padding: "9px 20px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                    Talk to Our Team
                  </button>
                </div>
              </div>
            )}

            {/* Budget Modal — two column: per-category left, total right */}
            {showBudgetModal && (() => {
              const totalWeight = selectedVendors.reduce((s, c) => s + (SPLIT_PCT[c] || 25), 0) || 1;
              const splitAmounts = Object.fromEntries(
                selectedVendors.map(c => [c, Math.round(totalDraftBudget * (SPLIT_PCT[c] || 25) / totalWeight)])
              );
              return (
              <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px 16px max(16px, env(safe-area-inset-bottom, 16px))", paddingLeft: window.innerWidth >= 1024 ? 240 : 16, fontFamily: "'Outfit', sans-serif" }}>
                <div style={{ background: "#F8F4EF", borderRadius: 20, width: "100%", maxWidth: 860, boxShadow: "0 24px 64px rgba(0,0,0,0.35)", overflow: "hidden", maxHeight: "80dvh", display: "flex", flexDirection: "column" }}>

                  {/* Header */}
                  <div className="budget-modal-header" style={{ background: "linear-gradient(135deg,#4A2810,#7A4020)", padding: "14px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 800, color: "#CCAB4A", margin: "0 0 2px" }}>How would you like to set your budget?</h3>
                      <p style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", margin: 0 }}>Choose the approach that works best for you</p>
                      <button onClick={() => openPriceEstimator({ occasion: formData?.eventType, onFinalise: (avg) => setTotalDraftBudget(avg) })}
                        style={{ background: "none", border: "none", padding: 0, marginTop: 5, fontSize: 11, fontWeight: 700, color: "#CCAB4A", cursor: "pointer", fontFamily: "'Outfit', sans-serif", textDecoration: "underline" }}>
                        Not sure what to set? Try the Price Estimator →
                      </button>
                    </div>
                    <button className="tap-target" onClick={() => setShowBudgetModal(false)}
                      style={{ background: "transparent", border: "none", color: "#fff", width: 28, height: 28, borderRadius: "50%", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><X size={14} /></button>
                  </div>

                  {/* Two columns on desktop, tabs on mobile */}
                  <style>{`
                    @media(max-width:640px){
                      .budget-modal-cols{grid-template-columns:1fr!important}
                      .budget-modal-left{border-right:none!important;border-bottom:none!important;padding:10px 14px 12px!important;max-height:none!important}
                      .budget-modal-right{padding:10px 14px 12px!important}
                      .budget-modal-tab-bar{display:flex!important}
                      .budget-modal-left,.budget-modal-right{display:none}
                      .budget-modal-left.tab-active,.budget-modal-right.tab-active{display:block!important}
                    }
                    @media(min-width:641px){.budget-modal-tab-bar{display:none!important}.budget-modal-left,.budget-modal-right{display:block!important}}
                  `}</style>
                  {/* Mobile tab switcher */}
                  <div className="budget-modal-tab-bar" style={{ display: "none", borderBottom: "1.5px solid rgba(196,122,46,0.15)", background: "#fff" }}>
                    {[["per-service","Per Service"],["total","Total Budget"]].map(([id, label]) => (
                      <button key={id} onClick={() => setBudgetTab(id)}
                        style={{ flex: 1, padding: "10px 0", border: "none", background: "transparent", fontFamily: "'Outfit', sans-serif", fontSize: 13, fontWeight: 700, cursor: "pointer", color: budgetTab === id ? "#C47A2E" : "rgba(107, 58, 31, 0.7)", borderBottom: budgetTab === id ? "2.5px solid #C47A2E" : "2.5px solid transparent" }}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0 }} className="budget-modal-cols">

                    {/* LEFT — per-category sliders */}
                    <div className={`budget-modal-left${budgetTab === "per-service" ? " tab-active" : ""}`} style={{ padding: "16px 20px", borderRight: "1.5px solid rgba(196,122,46,0.15)", overflowY: "auto", maxHeight: "55dvh" }}>
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: "#2C1A0E", marginBottom: 2 }}>Set budget per service</div>
                        <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>Set an upper limit for each category</div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                        {selectedVendors.map(cat => {
                          const range = CAT_BUDGET_RANGES[cat] || { min: 0, max: 1000000, step: 5000, default: 15000, emoji: "🏷️" };
                          const val = draftBudgets[cat] || range.default;
                          const pp = range.perPerson;
                          return (
                            <div key={cat}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>{cat}{pp && <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", fontWeight: 500, marginLeft: 4 }}>(per person)</span>}</span>
                                <span style={{ fontSize: 13, fontWeight: 800, color: "#C47A2E" }}>Up to {fmtBudget(val)}{pp && <span style={{ fontSize: 10, fontWeight: 600 }}> pp</span>}</span>
                              </div>
                              <input type="range" min={range.min} max={range.max} step={range.step} value={val}
                                onChange={e => setDraftBudgets(p => ({ ...p, [cat]: Number(e.target.value) }))}
                                style={{ width: "100%", accentColor: "#C47A2E", cursor: "pointer" }} />
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#bbb", marginTop: 1 }}>
                                <span>{fmtBudget(range.min)}{pp && " pp"}</span><span>{fmtBudget(range.max)}{pp && " pp"}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <button onClick={() => { setSmartPlanMode('perCategory'); confirmBudgets(); }}
                        style={{ width: "100%", marginTop: 12, padding: "10px 0", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 14px rgba(196,122,46,0.3)" }}>
                        Get My Plan →
                      </button>
                    </div>

                    {/* RIGHT — total budget with split */}
                    <div className={`budget-modal-right${budgetTab === "total" ? " tab-active" : ""}`} style={{ padding: "16px 20px" }}>
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: "#2C1A0E", marginBottom: 2 }}>Set your total budget</div>
                        <div style={{ fontSize: 11, color: "rgba(107, 58, 31, 0.7)" }}>We'll show you vendors that fit — you can adjust the split on the next screen</div>
                      </div>
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>Total Budget</span>
                          <span style={{ fontSize: 19, fontWeight: 900, color: "#C47A2E" }}>{fmtBudget(totalDraftBudget)}</span>
                        </div>
                        <input type="range" min={5000} max={1000000} step={5000} value={totalDraftBudget}
                          onChange={e => setTotalDraftBudget(Number(e.target.value))}
                          style={{ width: "100%", accentColor: "#C47A2E", cursor: "pointer", height: 6 }} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#bbb", marginTop: 3 }}>
                          <span>₹5,000</span><span>₹10,00,000</span>
                        </div>
                      </div>
                      <div style={{ padding: "9px 12px", background: "rgba(196,122,46,0.05)", borderRadius: 9, marginBottom: 12, fontSize: 11, color: "rgba(107, 58, 31, 0.7)", lineHeight: 1.5 }}>
                        After seeing your vendors, you'll be able to adjust how the budget is split across each service and change the % allocation.
                      </div>
                      <button
                        onClick={() => {
                          setSmartPlanMode('total');
                          setTotalPlanBudget(totalDraftBudget);
                          setSplitPct({ Caterer: 40, Decorator: 25, Photographer: 20, "DJ Setup": 15 });
                          const tw = selectedVendors.reduce((s, c) => s + (SPLIT_PCT[c] || 25), 0) || 1;
                          const sa = Object.fromEntries(selectedVendors.map(c => [c, Math.round(totalDraftBudget * (SPLIT_PCT[c] || 25) / tw)]));
                          if (budgetModalCallback) {
                            dispatch(setCategoryBudgets(sa));
                            setShowBudgetModal(false);
                            budgetModalCallback(sa);
                            setBudgetModalCallback(null);
                          }
                        }}
                        style={{ width: "100%", padding: "10px 0", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#2C1A0E,#4A2810)", color: "#CCAB4A", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 14px rgba(44,26,14,0.25)" }}>
                        Get My Plan →
                      </button>
                    </div>
                  </div>

                  <style>{`@media(max-width:640px){.budget-modal-grid{grid-template-columns:1fr!important;}}`}</style>
                </div>
                </div>
              </div>
              );
            })()}

            {/* You Do It — budget range popup (small window) */}
            {showYouDoItBudget && (
              <>
                <div onClick={() => setShowYouDoItBudget(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 9998 }} />
                <div style={{ position: "fixed", top: "50%", left: window.innerWidth >= 1024 ? "calc(50% + 110px)" : "50%", transform: "translate(-50%,-50%)", zIndex: 9999, background: "#FFFCF5", borderRadius: 18, width: "92%", maxWidth: 420, boxShadow: "0 20px 50px rgba(0,0,0,0.22)", overflow: "hidden", fontFamily: "'Outfit', sans-serif" }}>
                  {/* Header */}
                  <div style={{ background: "linear-gradient(135deg,#2C1A0E,#4A2810)", padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <h3 style={{ fontSize: 15, fontWeight: 900, color: "#CCAB4A", margin: 0 }}>Set budget per service</h3>
                      <p style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", margin: "2px 0 0" }}>Adjust anytime while browsing</p>
                    </div>
                    <button className="tap-target" onClick={() => setShowYouDoItBudget(false)} style={{ width: 26, height: 26, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.2)", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={14} /></button>
                  </div>
                  {/* Per-category sliders */}
                  <div style={{ padding: "14px 18px 18px", display: "flex", flexDirection: "column", gap: 14, maxHeight: "60vh", overflowY: "auto" }}>
                    <button
                      onClick={() => openPriceEstimator({
                        occasion: formData?.eventType,
                        guestCount: Number(formData?.guests) || undefined,
                        categories: selectedVendors.map(mapServiceTypeToSimpleCategory).filter(Boolean),
                        onFinalise: (_avg, priced) => {
                          const updates = { ...savedCategoryBudgets };
                          (priced?.rows || []).forEach(r => {
                            const amt = Math.round((r.min + r.max) / 2);
                            selectedVendors.filter(sv => mapServiceTypeToSimpleCategory(sv) === r.key).forEach(sv => { updates[sv] = amt; });
                          });
                          dispatch(setCategoryBudgets(updates));
                        },
                      })}
                      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", padding: "9px", borderRadius: 10, border: "1.5px dashed rgba(204,171,74,0.4)", background: "rgba(204,171,74,0.08)", color: "#CCAB4A", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>
                      Not sure? Try the Price Estimator →
                    </button>
                    {selectedVendors.map(cat => {
                      const range = CAT_BUDGET_RANGES[cat] || { min: 0, max: 1000000, step: 5000, default: 15000 };
                      const val = savedCategoryBudgets[cat] || range.default;
                      const pp = range.perPerson;
                      return (
                        <div key={cat}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "#2C1A0E" }}>{cat}{pp && <span style={{ fontSize: 10, color: "rgba(107, 58, 31, 0.7)", fontWeight: 500, marginLeft: 4 }}>(per person)</span>}</span>
                            <span style={{ fontSize: 13, fontWeight: 900, color: "#C47A2E" }}>Up to {fmtBudget(val)}{pp && <span style={{ fontSize: 10, fontWeight: 600 }}> pp</span>}</span>
                          </div>
                          <input type="range" min={range.min} max={range.max} step={range.step} value={val}
                            onChange={e => dispatch(setCategoryBudgets({ ...savedCategoryBudgets, [cat]: Number(e.target.value) }))}
                            style={{ width: "100%", accentColor: "#C47A2E", cursor: "pointer", height: 5 }} />
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#bbb", marginTop: 1 }}>
                            <span>{fmtBudget(range.min)}{pp && " pp"}</span><span>{fmtBudget(range.max)}{pp && " pp"}</span>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      onClick={() => {
                        setShowYouDoItBudget(false);
                        dispatch(setFilters({ serviceType: selectedVendors[0], eventType: formData?.eventType || "", locationType: formData?.location || "", date: formData?.date || "", guestCount: Number(formData?.guests) || 0 }));
                        navigate("/listings?fromPlan=1", { state: { selectedCategories: selectedVendors } });
                      }}
                      className="btn-primary"
                      style={{ width: "100%", padding: "12px", fontSize: 14, fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 14px rgba(196,122,46,0.3)", marginTop: 2 }}>
                      Browse Vendors →
                    </button>
                  </div>
                </div>
              </>
            )}

            {isYouDoIt ? (
              <>
                <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", justifyContent: "center" }}>
                  <button
                    onClick={() => window.open('/timeline-picker', '_blank')}
                    style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 18px", borderRadius: 20, border: "1.5px solid rgba(196,122,46,0.3)", background: "#FFFCF5", color: "#2C1A0E", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 2px 8px rgba(196,122,46,0.08)" }}
                  >
                    <Calendar size={14} /> Plan Timeline
                  </button>
                  <button
                    onClick={() => window.open('/equipment-generator', '_blank')}
                    style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 18px", borderRadius: 20, border: "1.5px solid rgba(196,122,46,0.3)", background: "#FFFCF5", color: "#2C1A0E", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 2px 8px rgba(196,122,46,0.08)" }}
                  >
                    <Wrench size={14} /> Equipment List
                  </button>
                </div>
                <button
                  disabled={selectedVendors.length === 0}
                  onClick={() => { if (selectedVendors.length > 0) { const init = {}; selectedVendors.forEach(c => { init[c] = savedCategoryBudgets[c] || CAT_BUDGET_RANGES[c]?.default || 10000; }); dispatch(setCategoryBudgets(init)); setShowYouDoItBudget(true); } }}
                  style={{ background: selectedVendors.length > 0 ? "linear-gradient(135deg, #C47A2E, #CCAB4A)" : "#e5e7eb", color: selectedVendors.length > 0 ? "#fff" : "#9ca3af", fontSize: 16, fontWeight: 700, padding: "14px 52px", borderRadius: 14, border: "none", cursor: selectedVendors.length > 0 ? "pointer" : "not-allowed", boxShadow: selectedVendors.length > 0 ? "0 4px 20px rgba(196,122,46,0.35)" : "none", transition: "all 0.2s", letterSpacing: "0.02em", fontFamily: "'Outfit', sans-serif" }}
                  onMouseEnter={(e) => { if (selectedVendors.length > 0) { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 28px rgba(196,122,46,0.45)"; } }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = selectedVendors.length > 0 ? "0 4px 20px rgba(196,122,46,0.35)" : "none"; }}
                >
                  Set Budget & Browse →
                </button>
              </>
            ) : (
              <button
                disabled={selectedVendors.length === 0 || planLoading}
                onClick={() => {
                  if (selectedVendors.length === 0) return;
                  openBudgetModal(() => fetchSmartPlan());
                }}
                style={{ background: selectedVendors.length > 0 ? "linear-gradient(135deg, #C47A2E, #CCAB4A)" : "#e5e7eb", color: selectedVendors.length > 0 ? "#fff" : "#9ca3af", fontSize: 16, fontWeight: 700, padding: "14px 52px", borderRadius: 14, border: "none", cursor: selectedVendors.length > 0 && !planLoading ? "pointer" : "not-allowed", boxShadow: selectedVendors.length > 0 ? "0 4px 20px rgba(196,122,46,0.35)" : "none", transition: "all 0.2s", letterSpacing: "0.02em", fontFamily: "'Outfit', sans-serif" }}
                onMouseEnter={(e) => { if (selectedVendors.length > 0 && !planLoading) { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 8px 28px rgba(196,122,46,0.45)"; } }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = selectedVendors.length > 0 ? "0 4px 20px rgba(196,122,46,0.35)" : "none"; }}
              >
                {planLoading ? "Building your plan…" : "Get My Plan →"}
              </button>
            )}

            <button
              onClick={() => dispatch(backToFormAction())}
              style={{ background: "transparent", border: "none", color: "rgba(107, 58, 31, 0.7)", fontSize: 14, fontWeight: 500, cursor: "pointer", padding: "4px 12px", fontFamily: "'Outfit', sans-serif" }}
            >
              ← Back to form
            </button>
          </div>

        </div>
      </div>

      </>
    );
  }



  // Guard: if step is out of range, render nothing until useEffect resets it
  if (!currentQuestion) return null;

  /** =======================
   *  QUESTION-BY-QUESTION FORM
   *  ======================= */

  return (
    <div style={{ minHeight: "100vh", background: "#F8F4EF", fontFamily: "'Outfit', sans-serif" }}>
      <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>
      <style>{`
        @media(max-width:600px){
          .event-question-card { padding: 18px 16px 16px !important; }
          .eq-title { font-size: 1.25rem !important; }
          .eq-subtitle { font-size: 0.8rem !important; }
          .eq-icon-wrap { width: 38px !important; height: 38px !important; }
          .ep-outer { padding-bottom: calc(80px + env(safe-area-inset-bottom, 0px)) !important; }
        }
        .event-question-card { background: #FFFCF7; border-radius: 22px; padding: 28px 26px 24px; margin-bottom: 20px; border: 1.5px solid rgba(196,122,46,0.12); box-shadow: 0 2px 20px rgba(44,26,14,0.07); }
      `}</style>
      <HamburgerNav active="Plan" />
      <BasicSpeedDial />
      <SelectedVendorsFloat />
      <div className="ep-outer" style={{ display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: 16, paddingBottom: "calc(80px + env(safe-area-inset-bottom, 0px))", paddingLeft: 16, paddingRight: 16 }}>
      <div style={{ width: "100%", maxWidth: 560 }}>

        {/* Step indicator dots + progress */}
        <div style={{ marginBottom: 28 }}>
          {/* Dot stepper */}
          <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 12 }}>
            {questions.map((_, i) => {
              const done = i < currentStep;
              const active = i === currentStep;
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", flex: i < questions.length - 1 ? 1 : "none" }}>
                  <div style={{ width: active ? 24 : 8, height: 8, borderRadius: 100, background: done ? "#C47A2E" : active ? "linear-gradient(90deg,#C47A2E,#CCAB4A)" : "rgba(196,122,46,0.18)", transition: "all 0.4s cubic-bezier(0.25,0.46,0.45,0.94)", flexShrink: 0 }} />
                  {i < questions.length - 1 && <div style={{ flex: 1, height: 1, background: done ? "rgba(196,122,46,0.4)" : "rgba(196,122,46,0.12)", margin: "0 3px" }} />}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(107, 58, 31, 0.7)", letterSpacing: "0.04em" }}>
              Step {currentStep + 1} of {questions.length}
            </span>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#C47A2E", letterSpacing: "0.03em" }}>{Math.round(progress)}% done</span>
          </div>
        </div>

        {/* Question Card */}
        <div
          className="event-question-card"
          style={{
            transition: `opacity ${TRANSITION_MS}ms ease, transform ${TRANSITION_MS}ms ease`,
            opacity: animating ? 0 : 1,
            transform: animating ? 'translateY(10px)' : 'translateY(0)',
          }}
        >
          {/* Icon + title */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 22 }}>
            <div className="eq-icon-wrap" style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(196,122,46,0.1)", border: "1.5px solid rgba(196,122,46,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#C47A2E", flexShrink: 0, marginTop: 2 }}>
              {currentQuestion.icon}
            </div>
            <div>
              <h1 className="eq-title" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "1.6rem", fontWeight: 300, color: "#1C0A04", margin: "0 0 5px", lineHeight: 1.2, letterSpacing: "0.01em", textWrap: "balance" }}>
                {currentQuestion.title}
              </h1>
              <p className="eq-subtitle" style={{ fontSize: 13, fontWeight: 400, color: "#7A5A3A", margin: 0, lineHeight: 1.5 }}>
                {currentQuestion.subtitle}
              </p>
            </div>
          </div>

          {/* Input Types */}
          <div style={{ marginBottom: 8 }}>
            <style>{`
              .eq-input { width:100%; box-sizing:border-box; padding:13px 16px; border-radius:14px; border:1.5px solid rgba(196,122,46,0.3); background:#fff; font-size:16px; font-family:'Outfit',sans-serif; color:#1C0A04; outline:none; transition:border-color 0.18s; }
              .eq-input::placeholder { color:#C4A882; }
              .eq-input:focus { border-color:#C47A2E; box-shadow:0 0 0 3px rgba(196,122,46,0.1); }
            `}</style>
            {currentQuestion.type === "text" && (
              <input
                type="text"
                value={formData[currentQuestion.id] || ""}
                onChange={e => handleInputChange(currentQuestion.id, e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={currentQuestion.placeholder}
                className="eq-input"
                autoFocus
              />
            )}

            {currentQuestion.type === "number" && (
              <input
                type="number"
                value={formData[currentQuestion.id] || ""}
                onChange={e => handleInputChange(currentQuestion.id, e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={currentQuestion.placeholder}
                className="eq-input"
                autoFocus
              />
            )}

            {currentQuestion.type === "date" && (() => {
              const todayLocal = new Date();
              todayLocal.setHours(0, 0, 0, 0);
              const todayStr = `${todayLocal.getFullYear()}-${String(todayLocal.getMonth() + 1).padStart(2, "0")}-${String(todayLocal.getDate()).padStart(2, "0")}`;
              const rawVal = formData[currentQuestion.id] || "";
              const currentVal = rawVal && rawVal >= todayStr ? rawVal : "";
              return (
                <div>
                  <style>{`
                    input[type="date"]::-webkit-date-and-time-value{text-align:left;font-size:14px;padding:0}
                    input[type="date"]::-webkit-inner-spin-button{display:none}
                    input[type="date"]::-webkit-calendar-picker-indicator{opacity:0.6;cursor:pointer;min-width:20px}
                  `}</style>
                  <input
                    type="date"
                    min={todayStr}
                    value={currentVal}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (!v || v < todayStr) return;
                      handleInputChange(currentQuestion.id, v);
                    }}
                    style={{ width: "100%", minWidth: 0, padding: "14px 12px", borderRadius: 16, border: "2px solid #CCAB4A", background: "#fff", fontSize: 15, fontFamily: "'Outfit', sans-serif", color: currentVal ? "#1f2937" : "#9ca3af", boxSizing: "border-box", cursor: "pointer", outline: "none", colorScheme: "light", minHeight: 52, WebkitAppearance: "none", display: "block" }}
                  />
                  {currentVal && (
                    <button onClick={() => setTimeout(advance, 100)}
                      style={{ width: "100%", marginTop: 12, padding: "12px", borderRadius: 14, border: "none", background: "linear-gradient(135deg,#C47A2E,#CCAB4A)", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: "'Outfit', sans-serif", boxShadow: "0 4px 14px rgba(196,122,46,0.3)" }}>
                      Confirm Date →
                    </button>
                  )}
                </div>
              );
            })()}

            {currentQuestion.type === "time" && (() => {
              const val = formData.eventTime || "";
              return (
                <div>
                  <input
                    type="time"
                    value={val || ""}
                    onChange={(e) => { if (e.target.value) selectAndAdvance(currentQuestion.id, e.target.value); }}
                    style={{ width: "100%", padding: "14px 18px", borderRadius: 16, border: "2px solid #CCAB4A", background: "#fff", fontSize: 18, fontFamily: "'Outfit', sans-serif", color: val ? "#1f2937" : "#9ca3af", boxSizing: "border-box", cursor: "pointer", outline: "none", colorScheme: "light", minHeight: 56 }}
                  />
                  <p style={{ textAlign: "center", marginTop: 14, fontSize: 13, color: "rgba(107, 58, 31, 0.7)" }}>
                    Don't know yet?{" "}
                    <button onClick={() => advance()} style={{ background: "none", border: "none", color: "#C47A2E", fontWeight: 700, cursor: "pointer", padding: 0, fontSize: 13, fontFamily: "'Outfit', sans-serif" }}>
                      Skip this step →
                    </button>
                  </p>
                </div>
              );
            })()}

            {currentQuestion.type === "textarea" && (
              <textarea
                value={formData[currentQuestion.id] || ""}
                onChange={e => handleInputChange(currentQuestion.id, e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder={currentQuestion.placeholder}
                rows={4}
                className="eq-input"
                style={{ resize: "none", lineHeight: 1.6 }}
                autoFocus
              />
            )}

            {currentQuestion.type === "select" && (() => {
              const INVITE_NAME_TYPES = ["Birthday","1st Birthday","Anniversary","Baby Shower","Newborn Welcome","Graduation"];
              const NAME_LABELS = { "Birthday":"Whose birthday is it?","1st Birthday":"Whose birthday is it?","Anniversary":"Whose anniversary?","Baby Shower":"Baby's name (if decided)","Newborn Welcome":"Baby's name","Graduation":"Who's graduating?" };
              const NAME_PLACEHOLDERS = { "Birthday":"e.g., Aarav's","1st Birthday":"e.g., little Riya's","Anniversary":"e.g., Priya & Rahul","Baby Shower":"e.g., Arjun","Newborn Welcome":"e.g., Aanya","Graduation":"e.g., Ananya" };
              const needsNameInput = currentQuestion.id === "eventType" && INVITE_NAME_TYPES.includes(formData.eventType);
              const handleOptionClick = (option) => {
                const isNameType = INVITE_NAME_TYPES.includes(option);
                if (currentQuestion.id === "eventType" && isNameType) {
                  // Save only — don't advance; show name input below
                  dispatch(setFormData({ field: "eventType", value: option, token }));
                } else if (currentQuestion.id === "location") {
                  // Save only — don't advance; show address input below
                  dispatch(setFormData({ field: "location", value: option, token }));
                } else {
                  selectAndAdvance(currentQuestion.id, option);
                }
              };
              return (
                <>
                  <div
                    className={currentQuestion.id !== "eventType" ? "space-y-3" : ""}
                    style={currentQuestion.id === "eventType" ? { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } : undefined}
                  >
                    {currentQuestion.options.map((option, index) => {
                      const selected = formData[currentQuestion.id] === option;
                      return (
                        <button
                          type="button"
                          key={index}
                          tabIndex={0}
                          onClick={() => handleOptionClick(option)}
                          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleOptionClick(option); } }}
                          style={{
                            width: "100%", textAlign: "left", borderRadius: 12,
                            padding: currentQuestion.id === "eventType" ? "11px 14px" : "14px 16px",
                            border: `1.5px solid ${selected ? "#C47A2E" : "rgba(196,122,46,0.22)"}`,
                            background: selected ? "rgba(196,122,46,0.1)" : "#fff",
                            color: selected ? "#1C0A04" : "#4A2C0E",
                            fontSize: currentQuestion.id === "eventType" ? 14 : 15,
                            fontWeight: selected ? 700 : 400,
                            fontFamily: "'Outfit', sans-serif",
                            cursor: "pointer",
                            transition: "all 0.15s",
                            boxShadow: selected ? "0 2px 10px rgba(196,122,46,0.18)" : "none",
                            display: "flex", alignItems: "center", justifyContent: "space-between",
                          }}
                        >
                          {option}
                          {selected && (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="20 6 9 17 4 12"/></svg>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Invite-only: person name — for Birthday, Anniversary, Baby Shower, Graduation */}
                  {needsNameInput && (
                    <div style={{ marginTop: 14 }}>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
                        {NAME_LABELS[formData.eventType]}
                        <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0, color: "rgba(107, 58, 31, 0.7)" }}> — for invitation flyer</span>
                      </label>
                      <input
                        type="text"
                        value={invitePersonName}
                        onChange={(e) => { setInvitePersonName(e.target.value); try { localStorage.setItem('tendr_person_name', e.target.value); } catch {} }}
                        placeholder={NAME_PLACEHOLDERS[formData.eventType] || "Optional"}
                        className="eq-input"
                        style={{ fontSize: 15 }}
                      />
                    </div>
                  )}

                  {/* Invite-only: venue address — appears after city is selected */}
                  {currentQuestion.id === "location" && formData.location && (
                    <div style={{ marginTop: 14 }}>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#C47A2E", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
                        Venue name & address
                        <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0, color: "rgba(107, 58, 31, 0.7)" }}> — for invitation flyer</span>
                      </label>
                      <input
                        type="text"
                        value={inviteVenueAddress}
                        onChange={(e) => { setInviteVenueAddress(e.target.value); try { localStorage.setItem('tendr_venue_address', e.target.value); } catch {} }}
                        placeholder="e.g., The Grand Pavilion, Sector 45"
                        className="eq-input"
                        style={{ fontSize: 15 }}
                      />
                    </div>
                  )}

                  {currentQuestion.id === "eventType" && formData.eventType && (
                    <EventIdeasPanel eventType={formData.eventType} style={{ marginTop: 16 }} />
                  )}
                </>
              );
            })()}
          </div>
        </div>

        {/* Navigation */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", maxWidth: 672, gap: 12 }}>
          {/* PREVIOUS / BACK TO HOME on first step */}
          {currentStep === 0 ? (
            <button
              onClick={() => navigate("/")}
              style={{
                display: "flex", alignItems: "center", gap: 4,
                fontSize: 15, padding: "11px 16px", borderRadius: 12,
                border: "1.5px solid rgba(196,122,46,0.2)", background: "transparent",
                color: "#7A5A3A", fontFamily: "'Outfit', sans-serif", cursor: "pointer",
                flexShrink: 0, transition: "background 0.15s",
              }}
            >
              <ChevronLeft style={{ width: 18, height: 18 }} />
              Home
            </button>
          ) : (
            <button
              onClick={prevStep}
              disabled={animating}
              style={{
                display: "flex", alignItems: "center", gap: 4,
                fontSize: 15, padding: "11px 16px", borderRadius: 12,
                border: "1.5px solid rgba(196,122,46,0.2)", background: "transparent",
                color: animating ? "#C4A882" : "#7A5A3A",
                fontFamily: "'Outfit', sans-serif",
                cursor: animating ? "not-allowed" : "pointer",
                flexShrink: 0, transition: "background 0.15s",
              }}
            >
              <ChevronLeft style={{ width: 18, height: 18 }} />
              Prev
            </button>
          )}

          {/* NEXT */}
          {(() => {
            const canAdvance = (formData[currentQuestion.id] || currentQuestion.optional) && !animating;
            return (
              <button
                onClick={nextStep}
                disabled={!canAdvance}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  fontSize: 15, padding: "12px 28px", borderRadius: 12,
                  border: "none",
                  background: canAdvance ? "linear-gradient(135deg,#C47A2E,#CCAB4A)" : "rgba(196,122,46,0.12)",
                  color: canAdvance ? "#fff" : "#C4A882",
                  fontFamily: "'Outfit', sans-serif", fontWeight: 600,
                  cursor: canAdvance ? "pointer" : "not-allowed",
                  flexShrink: 0, maxWidth: "calc(100% - 90px)",
                  boxShadow: canAdvance ? "0 4px 16px rgba(196,122,46,0.35)" : "none",
                  transition: "all 0.2s",
                }}
              >
                {currentStep === questions.length - 1 ? "Continue" : "Next"}
                <ChevronRight style={{ width: 18, height: 18, flexShrink: 0 }} />
              </button>
            );
          })()}
        </div>
      </div>
      </div>{/* closes flex wrapper */}
    </div>
  );


};

export default EventPlanning;