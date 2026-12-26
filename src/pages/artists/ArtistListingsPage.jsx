import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import HamburgerNav from '../../components/HamburgerNav';
import SEO from '../../components/SEO';
import BasicSpeedDial from '../../components/BasicSpeedDial';
import AuthModal from '../../components/AuthModal';
import { PERFORMER_TYPES } from '../../components/PerformerSuggestions';
import { getVendors } from '../../apis/vendorApi';
import { setFinalisedVendor } from '../../redux/listingFiltersSlice';
import { addSelectedVendor } from '../../redux/eventPlanningSlice';
import { SERVICED_CITIES } from '../../data/indianCities';

const font = "'Outfit', sans-serif";
const serif = "'Cormorant Garamond', Georgia, serif";
const gold = '#C47A2E';
const bg = '#FDFAF5';

// Every category now shares the same gold accent as the rest of the site
// instead of a different color per type — only the label changes.
const PERFORMER_INFO = {
  Singer:        { color: gold, bg: '#FFFCF5', label: 'Singer' },
  Band:          { color: gold, bg: '#FFFCF5', label: 'Live Band' },
  Anchor:        { color: gold, bg: '#FFFCF5', label: 'Anchor / MC' },
  Choreographer: { color: gold, bg: '#FFFCF5', label: 'Choreographer' },
  Musician:      { color: gold, bg: '#FFFCF5', label: 'Musician' },
  Emcee:         { color: gold, bg: '#FFFCF5', label: 'Emcee' },
};

// Shared artist card — the single hero card in the mobile swipe carousel and
// each cell in the desktop grid render the exact same markup (just a size
// variant), so the two layouts can never drift apart. No vendor photo yet?
// Show an honest "photo coming soon" panel instead of a stock image standing
// in for a real artist — a mismatched stock photo reads as less trustworthy
// for a booking decision, not more.
function ArtistCard({ vendor, activeType, info, variant = 'hero', onBook, onProfile }) {
  const [imgError, setImgError] = useState(false);
  const photoUrl = vendor?.portfolioPhotos?.[0] || vendor?.image || null;
  const showPhoto = photoUrl && !imgError;
  const rating = vendor?.rating ? Number(vendor.rating).toFixed(1) : null;
  const isHero = variant === 'hero';
  const muted = '#8B6545'; // darker than the old rgba(107,58,31,0.7) — same family, better contrast

  return (
    <div style={{
      borderRadius: isHero ? 28 : 20,
      background: '#fff',
      border: `1.5px solid ${info.color}30`,
      boxShadow: isHero ? `0 8px 48px ${info.color}22` : `0 4px 20px ${info.color}18`,
      overflow: 'hidden',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
    }}>
      <div style={{ position: 'relative', width: '100%', aspectRatio: isHero ? '4/5' : '1/1', maxHeight: isHero ? '44vh' : 'none', overflow: 'hidden', background: `linear-gradient(135deg, ${info.color}1A, ${info.color}33)` }}>
        {showPhoto ? (
          <img
            src={photoUrl}
            alt={vendor?.name || activeType.label}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
            onError={() => setImgError(true)}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: isHero ? 44 : 30, opacity: 0.55 }}>{activeType.emoji}</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: info.color, opacity: 0.8 }}>Photo coming soon</span>
          </div>
        )}
        <div style={{ position: 'absolute', top: 14, left: 14, background: info.color, borderRadius: 100, padding: '4px 12px', fontSize: 11, fontWeight: 700, color: '#fff', letterSpacing: '0.05em' }}>
          {activeType.emoji} {activeType.label}
        </div>
        <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 6, flexDirection: 'column', alignItems: 'flex-end' }}>
          {rating && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#fff', borderRadius: 100, padding: '4px 10px', fontSize: 11, fontWeight: 800, color: '#2C1A0E', boxShadow: '0 2px 8px rgba(28,9,0,0.18)' }}>
              <span style={{ color: '#F59E0B' }}>★</span> {rating}{vendor.reviewCount > 0 && ` (${vendor.reviewCount})`}
            </span>
          )}
          {vendor?.isPhoneVerified && (
            <span style={{ background: '#16a34a', borderRadius: 100, padding: '3px 9px', fontSize: 10, fontWeight: 700, color: '#fff' }}>✓ Verified</span>
          )}
          {vendor?.isTopRated && (
            <span style={{ background: `linear-gradient(135deg,${gold},#CCAB4A)`, borderRadius: 100, padding: '3px 9px', fontSize: 10, fontWeight: 700, color: '#fff' }}>⭐ Top Rated</span>
          )}
        </div>
      </div>

      <div style={{ padding: isHero ? '10px 16px 14px' : '10px 14px 12px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ fontSize: isHero ? 'clamp(1.05rem,3.4vw,1.4rem)' : 16, fontWeight: 300, fontFamily: serif, color: '#1C0900', fontStyle: 'italic', lineHeight: 1.15, marginBottom: 2 }}>
          {vendor?.name || 'Artist'}
        </div>
        {/* Tagline + location on one line — rating already lives on the photo badge now. */}
        {(vendor?.tagline || vendor?.location) && (
          <div style={{ fontSize: 12, color: '#6B3A1F', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {vendor?.tagline}{vendor?.tagline && vendor?.location && ' • '}{vendor?.location}
          </div>
        )}

        {/* Stat chips — only real, on-record data (years of experience, events
            completed, listed price); no invented trust signals like fabricated
            "available this weekend" or "fast responder" badges. */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          {vendor?.yearsOfExperience > 0 && (
            <span style={{ fontSize: 11, fontWeight: 700, color: muted, background: '#FDFAF5', border: '1px solid rgba(196,122,46,0.18)', borderRadius: 8, padding: '4px 9px' }}>
              {vendor.yearsOfExperience} Yrs Exp
            </span>
          )}
          {vendor?.totalEventsCompleted > 0 && (
            <span style={{ fontSize: 11, fontWeight: 700, color: muted, background: '#FDFAF5', border: '1px solid rgba(196,122,46,0.18)', borderRadius: 8, padding: '4px 9px' }}>
              {vendor.totalEventsCompleted} Shows
            </span>
          )}
          <span style={{ fontSize: 11, fontWeight: 700, color: gold, background: '#FDFAF5', border: '1px solid rgba(196,122,46,0.18)', borderRadius: 8, padding: '4px 9px' }}>
            {vendor?.price > 0 ? `From ₹${Number(vendor.price).toLocaleString('en-IN')}` : 'Price on request'}
          </span>
        </div>

        {isHero && vendor?.description && !vendor?.tagline && (
          <p style={{ fontSize: 12, color: '#6B3A1F', lineHeight: 1.45, margin: '0 0 10px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {vendor.description}
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
          <button
            onClick={onBook}
            style={{ width: '100%', padding: '9px', borderRadius: 13, border: 'none', background: `linear-gradient(135deg,${info.color},${info.color}bb)`, color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: font, boxShadow: `0 4px 16px ${info.color}40`, letterSpacing: '0.01em' }}
          >
            🎤 Book Artist
          </button>
          <button
            onClick={onProfile}
            style={{ width: '100%', padding: '9px 16px', borderRadius: 13, border: `1.5px solid rgba(196,122,46,0.25)`, background: '#fff', color: '#9A5A1E', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: font, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            Profile <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ArtistListingsPage() {
  const { serviceType } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const token = useSelector(s => s.auth?.token);

  const activeType = PERFORMER_TYPES.find(p => p.type.toLowerCase() === serviceType?.toLowerCase()) || PERFORMER_TYPES[0];
  const info = PERFORMER_INFO[activeType.type] || { color: gold, bg: '#FFFCF5', label: activeType.label };

  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [animDir, setAnimDir] = useState(null); // 'left' | 'right' | null
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // City filter — without this, every artist of a type showed regardless of where they're
  // actually based, so a customer could book someone and only find out afterwards they
  // don't serve their city. Remembered across visits like the other saved-preference fields
  // in this app (tendr_venue_address, tendr_person_name).
  const [cityFilter, setCityFilter] = useState(() => {
    try { return localStorage.getItem('tendr_artist_city_filter') || ''; } catch { return ''; }
  });
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);

  // Desktop gets a multi-card grid (comparing artists side by side is the
  // point of a listing page); mobile keeps the single-card swipe carousel,
  // where one focused card at a time is the better fit for the screen.
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 860);
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 860);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Artist booking state
  const [showBookModal, setShowBookModal] = useState(false);
  const [showTCModal, setShowTCModal] = useState(false);
  const [tcChecked, setTCChecked] = useState(false);

  // Login gate — same resume-after-login pattern as VendorDetails.jsx, so
  // logging in from here reopens the book modal instead of losing the
  // vendor the visitor was swiping through.
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const pendingActionRef = useRef(null);
  const requireAuth = (action) => { pendingActionRef.current = action; setAuthModalOpen(true); };
  useEffect(() => {
    if (token && pendingActionRef.current) {
      const fn = pendingActionRef.current;
      pendingActionRef.current = null;
      fn();
    }
  }, [token]);

  // Touch swipe
  const touchStartX = useRef(null);
  const cardRef = useRef(null);

  const setCity = (c) => {
    setCityFilter(c);
    try { localStorage.setItem('tendr_artist_city_filter', c); } catch {}
    setCityDropdownOpen(false);
  };

  useEffect(() => {
    setLoading(true);
    setCurrentIdx(0);
    getVendors({ serviceTypes: [activeType.type], limit: 30, sortBy: 'rankingScore', sortOrder: 'desc', includeDemo: true, ...(cityFilter && { location: cityFilter }) })
      .then(r => { setVendors(r?.vendors || []); })
      .catch(() => setVendors([]))
      .finally(() => setLoading(false));
  }, [activeType.type, cityFilter]);

  const go = useCallback((dir) => {
    setAnimDir(dir);
    setTimeout(() => {
      setCurrentIdx(i => dir === 'next'
        ? Math.min(i + 1, vendors.length - 1)
        : Math.max(i - 1, 0)
      );
      setAnimDir(null);
    }, 200);
  }, [vendors.length]);

  // Desktop: 2 artists per page with arrow navigation, instead of showing
  // every vendor in one long grid — easier to compare a pair at a time.
  const DESKTOP_PAGE_SIZE = 2;
  const [desktopPage, setDesktopPage] = useState(0);
  const [desktopAnimDir, setDesktopAnimDir] = useState(null);
  const totalDesktopPages = Math.max(1, Math.ceil(vendors.length / DESKTOP_PAGE_SIZE));
  useEffect(() => { setDesktopPage(0); }, [activeType.type, cityFilter]);

  const goDesktop = useCallback((dir) => {
    setDesktopAnimDir(dir);
    setTimeout(() => {
      setDesktopPage(p => dir === 'next'
        ? Math.min(p + 1, totalDesktopPages - 1)
        : Math.max(p - 1, 0)
      );
      setDesktopAnimDir(null);
    }, 220);
  }, [totalDesktopPages]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') isDesktop ? goDesktop('prev') : go('prev');
      if (e.key === 'ArrowRight') isDesktop ? goDesktop('next') : go('next');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, goDesktop, isDesktop]);

  const vendor = vendors[currentIdx] || null;

  const openBookModal = () => {
    if (!token) { requireAuth(openBookModal); return; }
    setTCChecked(false);
    setShowBookModal(true);
  };

  // Grid cards (desktop) aren't tied to currentIdx the way the carousel's
  // hero card is, so selecting one to book first moves currentIdx to match —
  // the booking/T&C modals both read `vendor` off currentIdx already.
  const bookVendor = (v) => {
    const idx = vendors.findIndex(x => x._id === v._id);
    if (idx >= 0) setCurrentIdx(idx);
    openBookModal();
  };

  const confirmBooking = () => {
    if (!vendor) return;
    dispatch(setFinalisedVendor(vendor));
    dispatch(addSelectedVendor(vendor.serviceType));
    setShowTCModal(false);
    navigate('/booking/review');
  };

  // visible tabs: all 6 types, scroll on mobile
  const visibleTabs = PERFORMER_TYPES;

  return (
    <>
      <SEO
        title={`${activeType.label}s for Events — Tendr`}
        description={`Book the best ${activeType.label.toLowerCase()}s for your event. Browse artists, chat or book directly.`}
        path={`/artists/${activeType.type}`}
      />
      <BasicSpeedDial />
      <HamburgerNav />

      <div style={{ minHeight: '100vh', background: bg, fontFamily: font, paddingBottom: 'var(--mobile-nav-clearance, 80px)' }}>

        {/* Compact hero/context line explaining what this page actually is,
            before the filter controls start. */}
        <div style={{ textAlign: 'center', padding: '18px 24px 14px', borderBottom: '1px solid rgba(196,122,46,0.1)' }}>
          <div style={{ fontSize: 'clamp(1.2rem,3vw,1.6rem)', fontWeight: 300, fontFamily: serif, fontStyle: 'italic', color: '#1C0900' }}>
            Live Artists &amp; Performers
          </div>
          <div style={{ fontSize: 12.5, color: '#8B6545', marginTop: 4 }}>
            Curated singers, bands and MCs for weddings &amp; private events
          </div>
        </div>

        {/* Filter bar — category pills, city filter and result count all in one
            compact sticky row instead of two separate header blocks. */}
        <div style={{ background: '#fff', borderBottom: '1px solid rgba(196,122,46,0.12)', position: 'sticky', top: 0, zIndex: 50 }}>
          <div style={{ display: 'flex', gap: 10, padding: '7px 16px', alignItems: 'center' }}>
            <style>{`._cat-scroll::-webkit-scrollbar{display:none}`}</style>
            <div className="_cat-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none', flex: 1, minWidth: 0 }}>
              {visibleTabs.map(p => {
                const isActive = p.type === activeType.type;
                const pinf = PERFORMER_INFO[p.type] || { color: gold, bg: '#fff' };
                return (
                  <button
                    key={p.type}
                    onClick={() => navigate(`/artists/${p.type}`)}
                    style={{
                      flexShrink: 0,
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      height: 29, padding: '0 13px', borderRadius: 100,
                      border: `1.5px solid ${isActive ? pinf.color : 'rgba(196,122,46,0.16)'}`,
                      background: isActive ? `${pinf.color}14` : '#fff',
                      color: isActive ? pinf.color : '#6B5440',
                      fontSize: 11.5, fontWeight: isActive ? 800 : 600,
                      letterSpacing: isActive ? '0.01em' : 'normal',
                      cursor: 'pointer', fontFamily: font, transition: 'all 0.18s',
                      whiteSpace: 'nowrap',
                      boxShadow: isActive ? `0 3px 10px ${pinf.color}33` : 'none',
                    }}
                  >
                    <span style={{ fontSize: 12.5, lineHeight: 1 }}>{p.emoji}</span>
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* City filter — defaults to every city; without it, customers couldn't tell an
                artist actually serves their area until after booking. */}
            <div style={{ position: 'relative', display: 'inline-block', flexShrink: 0 }}>
              <button
                onClick={() => setCityDropdownOpen(o => !o)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 100, border: `1.5px solid ${cityFilter ? info.color : 'rgba(196,122,46,0.25)'}`, background: cityFilter ? info.bg : '#fff', color: cityFilter ? info.color : '#6B3A1F', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: font, whiteSpace: 'nowrap' }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                {cityFilter || 'All cities'}
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ transform: cityDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              {cityDropdownOpen && (
                <>
                  <div onClick={() => setCityDropdownOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 60 }} />
                  <div style={{ position: 'absolute', top: '110%', right: 0, zIndex: 61, background: '#fff', borderRadius: 14, border: '1px solid rgba(196,122,46,0.15)', boxShadow: '0 12px 32px rgba(28,14,4,0.16)', padding: 6, minWidth: 180 }}>
                    <button onClick={() => setCity('')}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8, border: 'none', background: !cityFilter ? 'rgba(196,122,46,0.08)' : 'transparent', color: !cityFilter ? gold : '#2C1A0E', fontSize: 13, fontWeight: !cityFilter ? 700 : 500, cursor: 'pointer', fontFamily: font }}>
                      All cities
                    </button>
                    {SERVICED_CITIES.map(c => (
                      <button key={c} onClick={() => setCity(c)}
                        style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8, border: 'none', background: cityFilter === c ? 'rgba(196,122,46,0.08)' : 'transparent', color: cityFilter === c ? gold : '#2C1A0E', fontSize: 13, fontWeight: cityFilter === c ? 700 : 500, cursor: 'pointer', fontFamily: font }}>
                        {c}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
          {!loading && vendors.length > 0 && (
            <div style={{ padding: '0 16px 7px', fontSize: 11.5, fontWeight: 600, color: '#8B6545' }}>
              Showing {vendors.length} artist{vendors.length === 1 ? '' : 's'}
            </div>
          )}
        </div>

        {/* Listing area — single-card swipe carousel on mobile, multi-card grid on desktop */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '80px 24px' }}>
            <div style={{ textAlign: 'center', color: '#8B6545' }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>🎭</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Finding artists…</div>
            </div>
          </div>
        ) : vendors.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 24px', color: '#8B6545' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>{activeType.emoji}</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#2C1A0E', marginBottom: 8 }}>No {activeType.label}s listed yet</div>
            <div style={{ fontSize: 13, marginBottom: 24 }}>We're onboarding artists in your city. Check back soon!</div>
            <button onClick={() => navigate('/artists')}
              style={{ padding: '10px 24px', borderRadius: 12, background: `linear-gradient(135deg,${gold},#CCAB4A)`, color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
              Browse Other Categories
            </button>
          </div>
        ) : isDesktop ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '16px 24px 100px', maxWidth: 1280, margin: '0 auto' }}>
            <button
              onClick={() => desktopPage > 0 && goDesktop('prev')}
              aria-label="Previous artists"
              disabled={desktopPage === 0}
              style={{
                flexShrink: 0, width: 44, height: 44, borderRadius: '50%', border: '1px solid rgba(196,122,46,0.25)',
                background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: desktopPage === 0 ? 'default' : 'pointer', opacity: desktopPage === 0 ? 0.3 : 1,
                transition: 'all 0.15s', boxShadow: '0 2px 10px rgba(28,9,0,0.06)',
              }}
              onMouseEnter={e => { if (desktopPage > 0) e.currentTarget.style.background = 'rgba(196,122,46,0.08)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = '#fff'; }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>

            <div
              key={desktopPage}
              style={{
                flex: '1 1 auto', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(236px, 340px))', gap: 20, justifyContent: 'center',
                opacity: desktopAnimDir ? 0 : 1,
                transform: desktopAnimDir === 'next' ? 'translateX(-28px)' : desktopAnimDir === 'prev' ? 'translateX(28px)' : 'translateX(0)',
                transition: 'opacity 0.22s ease, transform 0.22s ease',
              }}
            >
              {vendors.slice(desktopPage * DESKTOP_PAGE_SIZE, desktopPage * DESKTOP_PAGE_SIZE + DESKTOP_PAGE_SIZE).map(v => (
                <ArtistCard
                  key={v._id}
                  vendor={v}
                  activeType={activeType}
                  info={info}
                  variant="grid"
                  onBook={() => bookVendor(v)}
                  onProfile={() => window.open(`/vendor/${v._id}`, '_blank', 'noopener')}
                />
              ))}
            </div>

            <button
              onClick={() => desktopPage < totalDesktopPages - 1 && goDesktop('next')}
              aria-label="Next artists"
              disabled={desktopPage >= totalDesktopPages - 1}
              style={{
                flexShrink: 0, width: 44, height: 44, borderRadius: '50%', border: '1px solid rgba(196,122,46,0.25)',
                background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: desktopPage >= totalDesktopPages - 1 ? 'default' : 'pointer', opacity: desktopPage >= totalDesktopPages - 1 ? 0.3 : 1,
                transition: 'all 0.15s', boxShadow: '0 2px 10px rgba(28,9,0,0.06)',
              }}
              onMouseEnter={e => { if (desktopPage < totalDesktopPages - 1) e.currentTarget.style.background = 'rgba(196,122,46,0.08)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = '#fff'; }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        ) : (
          // Mobile: no side arrow buttons — they crowded the card edges and
          // partially overlapped it on narrow screens. Swipe, the dot
          // indicators below, and the keyboard arrow-key handler (desktop
          // narrow-window case) cover navigation instead.
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px 16px 0' }}>
            <div
              ref={cardRef}
              onTouchStart={e => { touchStartX.current = e.touches[0].clientX; }}
              onTouchEnd={e => {
                if (touchStartX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchStartX.current;
                touchStartX.current = null;
                if (Math.abs(dx) < 40) return;
                if (dx < 0 && currentIdx < vendors.length - 1) go('next');
                if (dx > 0 && currentIdx > 0) go('prev');
              }}
              style={{
                flex: '1 1 0', maxWidth: 440, minWidth: 0,
                opacity: animDir ? 0 : 1,
                transform: animDir === 'next' ? 'translateX(-24px)' : animDir === 'prev' ? 'translateX(24px)' : 'translateX(0)',
                transition: 'opacity 0.18s ease, transform 0.18s ease',
                userSelect: 'none',
              }}
            >
              <ArtistCard
                vendor={vendor}
                activeType={activeType}
                info={info}
                variant="hero"
                onBook={openBookModal}
                onProfile={() => window.open(`/vendor/${vendor._id}`, '_blank', 'noopener')}
              />
            </div>
          </div>
        )}

        {/* Page dots — desktop pagination only, when there's more than one page */}
        {isDesktop && totalDesktopPages > 1 && !loading && (
          <div style={{ textAlign: 'center', padding: '14px 24px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {Array.from({ length: totalDesktopPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => { if (i === desktopPage) return; setDesktopAnimDir(i > desktopPage ? 'next' : 'prev'); setTimeout(() => { setDesktopPage(i); setDesktopAnimDir(null); }, 200); }}
                  style={{
                    width: i === desktopPage ? 20 : 8, height: 8, borderRadius: 100,
                    background: i === desktopPage ? info.color : 'rgba(196,122,46,0.18)',
                    border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.2s',
                  }}
                  aria-label={`Go to page ${i + 1}`}
                />
              ))}
            </div>
            <span style={{ fontSize: 12, color: '#8B6545', fontWeight: 600 }}>
              Page {desktopPage + 1} of {totalDesktopPages}
            </span>
          </div>
        )}

        {/* Counter + dots — carousel mode only; the grid shows every artist at once */}
        {!isDesktop && vendors.length > 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '16px 24px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            {/* Dot indicators (up to 10) */}
            {vendors.length <= 20 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 320 }}>
                {vendors.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => { setAnimDir(i > currentIdx ? 'next' : 'prev'); setTimeout(() => { setCurrentIdx(i); setAnimDir(null); }, 200); }}
                    style={{
                      width: i === currentIdx ? 20 : 8, height: 8, borderRadius: 100,
                      background: i === currentIdx ? info.color : 'rgba(196,122,46,0.18)',
                      border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.2s',
                    }}
                    aria-label={`Go to artist ${i + 1}`}
                  />
                ))}
              </div>
            )}
            <span style={{ fontSize: 12, color: '#8B6545', fontWeight: 600 }}>
              {currentIdx + 1} of {vendors.length}
            </span>
          </div>
        )}

        {/* Bottom hint — only when there's more than one screen of artists to browse */}
        {!loading && (isDesktop ? totalDesktopPages > 1 : vendors.length > 1) && (
          <p style={{ textAlign: 'center', fontSize: 11.5, color: 'rgba(155,116,80,0.85)', marginTop: 8, padding: '0 24px' }}>
            Use arrow keys {isDesktop ? '' : 'or swipe '}to browse
          </p>
        )}

      </div>

      {/* ── Book Artist modal: Chat or Book Directly ── */}
      {showBookModal && vendor && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => setShowBookModal(false)}>
          <div style={{ background: '#fff', borderRadius: 24, padding: '30px 26px', maxWidth: 420, width: '100%', boxShadow: '0 24px 80px rgba(0,0,0,0.28)', fontFamily: font }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 22 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: info.color, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Book Artist</div>
                <div style={{ fontSize: 19, fontWeight: 800, color: '#2C1A0E', lineHeight: 1.2 }}>{vendor.name}</div>
                <div style={{ fontSize: 12.5, color: 'rgba(107, 58, 31, 0.7)', marginTop: 3 }}>
                  {activeType.label}{vendor.location && <> · based in <strong style={{ color: '#2C1A0E' }}>{vendor.location}</strong></>} · How would you like to proceed?
                </div>
              </div>
              <button className="tap-target" onClick={() => setShowBookModal(false)} style={{ background: 'rgba(196,122,46,0.08)', border: 'none', cursor: 'pointer', borderRadius: '50%', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: 'rgba(107, 58, 31, 0.7)', flexShrink: 0 }}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button
                onClick={() => { setShowBookModal(false); navigate(`/vendor/${vendor._id}`); }}
                style={{ padding: '18px 20px', borderRadius: 16, border: '2px solid rgba(196,122,46,0.2)', background: '#FDFAF5', cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, transition: 'all 0.15s' }}
                onMouseEnter={e => { e.currentTarget.style.border = `2px solid ${gold}`; e.currentTarget.style.background = 'rgba(196,122,46,0.04)'; }}
                onMouseLeave={e => { e.currentTarget.style.border = '2px solid rgba(196,122,46,0.2)'; e.currentTarget.style.background = '#FDFAF5'; }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(196,122,46,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>💬</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#2C1A0E', marginBottom: 3 }}>Chat with Artist</div>
                  <div style={{ fontSize: 12, color: 'rgba(107, 58, 31, 0.7)', lineHeight: 1.4 }}>Discuss details, availability and pricing. Finalize and pay after approval.</div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>

              <button
                onClick={() => { setShowBookModal(false); setTCChecked(false); setShowTCModal(true); }}
                style={{ padding: '18px 20px', borderRadius: 16, border: '2px solid rgba(196,122,46,0.2)', background: `linear-gradient(135deg, ${info.bg}, rgba(204,171,74,0.04))`, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, transition: 'all 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.border = `2px solid ${gold}`}
                onMouseLeave={e => e.currentTarget.style.border = '2px solid rgba(196,122,46,0.2)'}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: `linear-gradient(135deg,${info.color},${info.color}88)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>⚡</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#2C1A0E', marginBottom: 3 }}>Book Directly</div>
                  <div style={{ fontSize: 12, color: 'rgba(107, 58, 31, 0.7)', lineHeight: 1.4 }}>Add to your booking and proceed to payment. Confirmed within hours.</div>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>

            <p style={{ fontSize: 11.5, color: '#B8956A', textAlign: 'center', margin: '18px 0 0', lineHeight: 1.4 }}>
              Both options handled by Tendr. Payment collected after final confirmation.
            </p>
          </div>
        </div>
      )}

      {/* ── T&C modal ── */}
      {showTCModal && vendor && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 2001, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => setShowTCModal(false)}>
          <div style={{ background: '#fff', borderRadius: 24, padding: '30px 26px', maxWidth: 440, width: '100%', boxShadow: '0 24px 80px rgba(0,0,0,0.28)', fontFamily: font }}
            onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 22 }}>
              <div style={{ fontSize: 36, marginBottom: 10 }}>📋</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#2C1A0E', marginBottom: 5 }}>Artist Booking Terms</div>
              <div style={{ fontSize: 12.5, color: 'rgba(107, 58, 31, 0.7)' }}>Please review before proceeding</div>
            </div>

            <div style={{ background: '#FDFAF5', borderRadius: 14, padding: '16px 18px', marginBottom: 18, fontSize: 12.5, color: '#6B3A1F', lineHeight: 1.6 }}>
              {[
                'By booking, you are requesting this artist through Tendr\'s platform.',
                'Final pricing and availability will be confirmed by our team within 2–4 hours.',
                'Payment is due before the event date. You will be guided to complete payment via the Review & Pay page.',
                'Cancellation must be made at least 48 hours before the event for a full refund.',
                'Tendr acts as a facilitator — we ensure quality and timely communication between you and the artist.',
              ].map((t, i, arr) => (
                <div key={i} style={{ display: 'flex', gap: 10, marginBottom: i < arr.length - 1 ? 10 : 0 }}>
                  <span style={{ color: gold, fontWeight: 700, flexShrink: 0 }}>·</span>
                  <span>{t}</span>
                </div>
              ))}
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 20, cursor: 'pointer' }}>
              <input type="checkbox" checked={tcChecked} onChange={e => setTCChecked(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: gold, marginTop: 2, flexShrink: 0, cursor: 'pointer' }} />
              <span style={{ fontSize: 12.5, color: '#6B3A1F', lineHeight: 1.45 }}>
                I have read and agree to the artist booking terms and conditions.
              </span>
            </label>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setShowTCModal(false)}
                style={{ flex: 1, padding: '12px', borderRadius: 12, border: '1.5px solid rgba(196,122,46,0.25)', background: '#fff', color: 'rgba(107, 58, 31, 0.7)', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                Back
              </button>
              <button
                disabled={!tcChecked}
                onClick={confirmBooking}
                style={{ flex: 2, padding: '12px', borderRadius: 12, border: 'none', background: tcChecked ? `linear-gradient(135deg,${gold},#CCAB4A)` : 'rgba(196,122,46,0.2)', color: tcChecked ? '#fff' : 'rgba(196,122,46,0.5)', fontSize: 13.5, fontWeight: 800, cursor: tcChecked ? 'pointer' : 'default', fontFamily: font, boxShadow: tcChecked ? '0 4px 16px rgba(196,122,46,0.4)' : 'none', transition: 'all 0.2s' }}>
                Confirm &amp; Proceed to Pay →
              </button>
            </div>
          </div>
        </div>
      )}

      <AuthModal open={authModalOpen} onClose={() => { setAuthModalOpen(false); pendingActionRef.current = null; }} onSuccess={() => setAuthModalOpen(false)} />
    </>
  );
}
