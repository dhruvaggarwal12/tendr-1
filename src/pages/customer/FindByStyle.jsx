import { useState, useRef, useCallback } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import HamburgerNav from '../../components/HamburgerNav';
import AuthModal from '../../components/AuthModal';
import ToolHistoryPanel from '../../components/ToolHistoryPanel';
import { useToolRunHistory } from '../../hooks/useToolRunHistory';
import { useChatOverlay } from '../../context/ChatContext';
import { X, MessageCircle } from 'lucide-react';

const BASE = import.meta.env.VITE_BASE_URL;
const font = "'Outfit', sans-serif";

export default function FindByStyle() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const { token } = useSelector(s => s.auth);
  const { openVendorChat } = useChatOverlay();
  const { recentRuns, refresh: refreshHistory } = useToolRunHistory('find-by-style', token);

  const [preview,  setPreview]  = useState(null);
  const [file,     setFile]     = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [results,  setResults]  = useState(null);
  const [error,    setError]    = useState('');
  const [dragging, setDragging] = useState(false);
  const [quickViewVendor, setQuickViewVendor] = useState(null);
  const [qvLoading, setQvLoading]             = useState(false);
  const [activePhotoIdx, setActivePhotoIdx]   = useState(0);
  const [authModalOpen, setAuthModalOpen]     = useState(false);
  const [pendingChatVendor, setPendingChatVendor] = useState(null);

  const openQuickView = async (partialVendor, matchedPhotoUrl) => {
    // Show panel immediately with what we have, then enrich with full data
    setQuickViewVendor({ ...partialVendor, photoUrl: matchedPhotoUrl });
    setActivePhotoIdx(0);
    setQvLoading(true);
    try {
      const res = await fetch(`${BASE}/vendors/${partialVendor._id}`);
      if (res.ok) {
        const full = await res.json();
        setQuickViewVendor({ ...full, photoUrl: matchedPhotoUrl });
      }
    } catch {}
    setQvLoading(false);
  };

  const handleFile = (f) => {
    if (!f || !f.type.startsWith('image/')) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResults(null);
    setError('');
  };

  const compressImage = (f, maxPx = 900, quality = 0.82) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width  = Math.round(img.width  * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(resolve, 'image/jpeg', quality);
      };
      img.src = URL.createObjectURL(f);
    });

  const handleSearch = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    setResults(null);
    try {
      const compressed = await compressImage(file);
      const fd = new FormData();
      fd.append('photo', compressed, 'photo.jpg');
      const res = await fetch(`${BASE}/vendors/find-by-photo`, { method: 'POST', body: fd });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('coming-soon');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      const output = { items: data.results || [], fallback: !!data.fallbackReason };
      setResults(output);
      // Best-effort history log — a signed-in customer's past searches show up
      // under "Recent" next time they open this tool. Never blocks the result
      // they're already looking at if it fails.
      if (token) {
        try {
          const label = `Photo search · ${output.items.length} match${output.items.length === 1 ? '' : 'es'}`;
          const startRes = await fetch(`${BASE}/tool-runs/find-by-style/start`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ label }),
          });
          const startData = await startRes.json();
          if (startData?.run?._id) {
            await fetch(`${BASE}/tool-runs/${startData.run._id}/complete`, {
              method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ output, label }),
            });
            refreshHistory();
          }
        } catch {}
      }
    } catch (e) {
      setError(e.message === 'coming-soon' ? 'coming-soon' : e.message);
    } finally {
      setLoading(false);
    }
  };

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  }, []);

  const onDragOver = (e) => { e.preventDefault(); setDragging(true); };
  const onDragLeave = () => setDragging(false);

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResults(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleChatClick = (vendorData) => {
    if (!token) {
      setPendingChatVendor(vendorData);
      setAuthModalOpen(true);
      return;
    }
    setQuickViewVendor(null);
    openVendorChat({ _id: vendorData._id, name: vendorData.name, serviceType: vendorData.serviceType });
  };

  // Reopening a past search is a cheap re-display of its stored output — no
  // new AI call. The original uploaded photo itself was never persisted
  // anywhere retrievable, so only the matched-vendor results come back.
  const reopenPastRun = (run) => {
    setResults(run.output || null);
    setError('');
  };

  const displayedItems = results?.items?.slice(0, 2) ?? [];

  return (
    <div style={{ minHeight: '100vh', background: '#FBF6EC', fontFamily: font, position: 'relative' }}>
      <div aria-hidden style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 40% at -6% 102%, rgba(196,122,46,0.14) 0%, transparent 62%)' }} />
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
      <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>
      <HamburgerNav />

      <style>{`
        .fbs-dot-bg {
          background-color: #FFFCF5;
          background-image: radial-gradient(circle, rgba(196,122,46,0.2) 1.5px, transparent 1.5px);
          background-size: 26px 26px;
        }
        @keyframes fbs-in {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fbs-in-0 { animation: fbs-in 0.52s 0.05s cubic-bezier(.22,1,.36,1) both; }
        .fbs-in-1 { animation: fbs-in 0.52s 0.15s cubic-bezier(.22,1,.36,1) both; }
        .fbs-in-2 { animation: fbs-in 0.52s 0.25s cubic-bezier(.22,1,.36,1) both; }
        @keyframes fbs-scan {
          0%   { transform: translateY(0); opacity: 0.7; }
          50%  { transform: translateY(calc(100% - 2px)); opacity: 1; }
          100% { transform: translateY(0); opacity: 0.7; }
        }
        .fbs-scanner { animation: fbs-scan 2.2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .fbs-in-0,.fbs-in-1,.fbs-in-2 { animation: none; opacity: 1; }
          .fbs-scanner { animation: none; }
        }
      `}</style>

      {/* Dot-grid hero */}
      <div className="fbs-dot-bg" style={{ position: 'relative', overflow: 'hidden', borderBottom: '1.5px solid rgba(196,122,46,0.1)', padding: '72px 24px 56px', textAlign: 'center' }}>
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 62% 70% at 50% 50%, rgba(255,252,245,0.95) 0%, rgba(255,252,245,0.6) 60%, transparent 100%)' }} />
        <div style={{ position: 'relative', maxWidth: 540, margin: '0 auto' }}>
          <span className="fbs-in-0" style={{ display: 'inline-block', fontSize: 10, fontWeight: 800, color: '#C47A2E', letterSpacing: '0.22em', textTransform: 'uppercase', background: 'rgba(196,122,46,0.08)', border: '1px solid rgba(196,122,46,0.22)', padding: '5px 14px', borderRadius: 100, marginBottom: 22 }}>
            AI Visual Match
          </span>
          <h1 className="fbs-in-1" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: 'clamp(2.6rem,6vw,4rem)', fontWeight: 300, color: '#2C1A0E', margin: '0 0 16px', lineHeight: 1.05 }}>
            Upload a photo,<br /><em style={{ color: '#C47A2E', fontStyle: 'italic' }}>find the vendor</em>
          </h1>
          <p className="fbs-in-2" style={{ fontSize: 15, color: '#6B3A1F', margin: '0 auto', lineHeight: 1.65, maxWidth: 400 }}>
            See a decoration style you love? Upload the photo and we'll match you with vendors whose work looks closest to it.
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 720, margin: '0 auto', padding: '36px 20px calc(80px + env(safe-area-inset-bottom, 0px))' }}>

        {!preview && !results && (
          <ToolHistoryPanel recentRuns={recentRuns} onSelectRun={reopenPastRun} />
        )}

        {/* Upload area */}
        {!preview ? (
          <div
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onClick={() => inputRef.current?.click()}
            style={{
              border: `2px dashed ${dragging ? '#C47A2E' : 'rgba(196,122,46,0.32)'}`,
              borderRadius: 20, padding: '64px 24px',
              textAlign: 'center', cursor: 'pointer',
              background: dragging ? 'rgba(196,122,46,0.05)' : '#FFFCF5',
              transition: 'all 0.18s',
              marginBottom: 28,
              boxShadow: dragging ? '0 0 0 4px rgba(196,122,46,0.12)' : 'none',
              position: 'relative', overflow: 'hidden',
            }}
          >
            <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(196,122,46,0.08)', border: '1.5px solid rgba(196,122,46,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
              {dragging
                ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
                : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              }
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#2C1A0E', marginBottom: 8 }}>
              {dragging ? 'Drop it here' : 'Drop a photo here'}
            </div>
            <div style={{ fontSize: 13, color: 'rgba(107, 58, 31, 0.7)', marginBottom: 16 }}>or click to browse · JPG, PNG, WebP</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 20px', borderRadius: 100, background: 'linear-gradient(135deg,#C47A2E,#CCAB4A)', color: '#fff', fontSize: 13, fontWeight: 700 }}>
              Choose Photo
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => handleFile(e.target.files?.[0])}
            />
          </div>
        ) : (
          <div style={{ marginBottom: 28 }}>
            <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', marginBottom: 14, maxHeight: 340, background: '#f5f0ea' }}>
              <img src={preview} alt="uploaded" style={{ width: '100%', maxHeight: 340, objectFit: 'cover', display: 'block' }} />
              <button className="tap-target" onClick={reset} style={{
                position: 'absolute', top: 10, right: 10,
                width: 30, height: 30, borderRadius: '50%',
                background: 'rgba(0,0,0,0.55)', border: 'none',
                color: '#fff', fontSize: 14, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}><X size={16} /></button>
            </div>
            <button
              onClick={handleSearch}
              disabled={loading}
              style={{
                width: '100%', padding: '14px', borderRadius: 100,
                background: loading ? '#e8d5b7' : 'linear-gradient(135deg,#C47A2E,#CCAB4A)',
                color: '#fff', border: 'none', fontSize: 16, fontWeight: 700,
                cursor: loading ? 'default' : 'pointer', fontFamily: font,
                boxShadow: loading ? 'none' : '0 4px 18px rgba(196,122,46,0.35)',
                transition: 'all 0.18s',
              }}
            >
              {loading ? 'Searching…' : 'Find Similar Vendors'}
            </button>
          </div>
        )}

        {/* Error */}
        {error && error !== 'coming-soon' && (
          <div style={{ background: '#fff0f0', border: '1px solid #fcc', borderRadius: 10, padding: '12px 16px', color: '#c00', fontSize: 13, marginBottom: 20 }}>
            {error}
          </div>
        )}

        {/* Coming soon */}
        {error === 'coming-soon' && (
          <div style={{ textAlign: 'center', padding: '40px 24px', background: '#FFFCF5', border: '1px solid rgba(196,122,46,0.15)', borderRadius: 16, marginBottom: 20 }}>
            <div style={{ marginBottom: 14 }}><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
            <div style={{ fontSize: 16, fontWeight: 600, color: '#2C1A0E', marginBottom: 8, fontFamily: "'Cormorant Garamond', serif" }}>
              This feature is being set up
            </div>
            <div style={{ fontSize: 13, color: 'rgba(107, 58, 31, 0.7)', lineHeight: 1.6, maxWidth: 320, margin: '0 auto 20px' }}>
              Photo-based vendor matching is coming soon. In the meantime, browse our decorators directly.
            </div>
            <button
              onClick={() => window.location.href = '/search?categories=Decorator'}
              className="btn-primary btn-pill"
              style={{ padding: '11px 24px', fontSize: 13, fontFamily: font }}
            >
              Browse Decorators →
            </button>
          </div>
        )}

        {/* Loading shimmer */}
        {loading && (
          <div className="fbs-grid">
            {[...Array(2)].map((_, i) => (
              <div key={i} style={{ borderRadius: 14, overflow: 'hidden', background: '#f0ebe3', aspectRatio: '4/3', animation: 'pulse 1.4s ease-in-out infinite' }} />
            ))}
          </div>
        )}

        {/* Results */}
        {results && !loading && (
          <>
            <p style={{ fontSize: 13, color: 'rgba(107, 58, 31, 0.7)', marginBottom: 16, fontWeight: 600 }}>
              {displayedItems.length === 0
                ? 'No matches found yet — vendors need to upload portfolio photos first.'
                : results.fallback
                  ? 'Photo matching is being set up — showing top decorators in the meantime'
                  : `Top ${displayedItems.length} closest match${displayedItems.length > 1 ? 'es' : ''} from our vendor network`}
            </p>
            <div className="fbs-grid">
              {displayedItems.map((r, i) => (
                <div key={i} style={{
                  borderRadius: 14, overflow: 'hidden',
                  border: '1.5px solid rgba(196,122,46,0.18)',
                  background: '#fff', boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
                  display: 'flex', flexDirection: 'column',
                  minWidth: 0,
                }}>
                  <div style={{ aspectRatio: '4/3', overflow: 'hidden', background: '#f5f0ea', flexShrink: 0 }}>
                    <img src={r.photoUrl} alt={r.vendor.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  </div>
                  <div style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#2C1A0E', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.vendor.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'rgba(107, 58, 31, 0.7)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.vendor.serviceType}{r.vendor.city ? ` · ${r.vendor.city}` : ''}
                    </div>
                    <button
                      onClick={() => openQuickView(r.vendor, r.photoUrl)}
                      style={{
                        width: '100%', padding: '7px 4px', borderRadius: 8,
                        border: '1.5px solid #C47A2E',
                        background: 'transparent',
                        color: '#C47A2E', fontSize: 12, fontWeight: 700,
                        cursor: 'pointer', fontFamily: font,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}
                    >
                      Quick View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Quick View Side Panel */}
      {quickViewVendor && (() => {
        const v = quickViewVendor;
        const allPhotos = [v.photoUrl, ...(v.portfolioPhotos || []).filter(u => u && u !== v.photoUrl)].filter(Boolean);
        const safeIdx = Math.min(activePhotoIdx, allPhotos.length - 1);
        const city = v.city || v.address?.city || v.locations?.[0];
        return (
          <>
            <div onClick={() => setQuickViewVendor(null)}
              style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 99994, animation: 'qv-fade 0.2s ease' }} />

            <div style={window.innerWidth < 768 ? {
              position: 'fixed', left: 0, right: 0, bottom: 0, top: 0, width: '100vw', height: '100%',
              background: '#FFFCF5', zIndex: 99995, overflowY: 'auto', fontFamily: font,
              animation: 'qv-up 0.32s cubic-bezier(0.4,0,0.2,1)',
            } : {
              position: 'fixed', right: 0, top: 0, height: '100dvh', width: 420, maxWidth: '92vw',
              background: '#FFFCF5', zIndex: 99995,
              boxShadow: '-8px 0 48px rgba(139,69,19,0.18)',
              overflowY: 'auto', fontFamily: font,
              animation: 'qv-slide 0.32s cubic-bezier(0.4,0,0.2,1)',
            }}>
              {/* Cover photo */}
              <div style={{ position: 'relative', height: 230, flexShrink: 0, background: '#f0ebe3' }}>
                {allPhotos[safeIdx] && (
                  <img src={allPhotos[safeIdx]} alt={v.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                )}
                <button className="tap-target" onClick={() => setQuickViewVendor(null)}
                  style={{ position: 'absolute', top: 12, right: 12, width: 34, height: 34, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={17} /></button>
                {allPhotos.length > 1 && (
                  <>
                    <button className="tap-target" onClick={() => setActivePhotoIdx(i => (i - 1 + allPhotos.length) % allPhotos.length)}
                      style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', width: 30, height: 30, borderRadius: '50%', background: 'rgba(0,0,0,0.5)', border: 'none', color: '#fff', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
                    <button className="tap-target" onClick={() => setActivePhotoIdx(i => (i + 1) % allPhotos.length)}
                      style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 30, height: 30, borderRadius: '50%', background: 'rgba(0,0,0,0.5)', border: 'none', color: '#fff', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
                    <div style={{ position: 'absolute', bottom: 8, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 4 }}>
                      {allPhotos.slice(0, 6).map((_, i) => (
                        <div key={i} onClick={() => setActivePhotoIdx(i)}
                          style={{ width: i === safeIdx ? 14 : 5, height: 5, borderRadius: 100, background: i === safeIdx ? '#fff' : 'rgba(255,255,255,0.5)', cursor: 'pointer', transition: 'all 0.2s' }} />
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Content */}
              <div style={{ padding: '22px 24px 32px' }}>
                {/* Name + type */}
                <div style={{ marginBottom: 14 }}>
                  <h2 style={{ fontSize: 21, fontWeight: 800, color: '#2C1A0E', margin: '0 0 6px', letterSpacing: '-0.01em' }}>{v.name}</h2>
                  <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 12px', borderRadius: 100, background: 'rgba(196,122,46,0.12)', color: '#C47A2E' }}>{v.serviceType}</span>
                </div>

                {/* Starting price */}
                {(v.price || v.startingPrice) && (
                  <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 4, marginBottom: 14, background: 'linear-gradient(135deg,#2C1A0E,#4A2810)', borderRadius: 10, padding: '8px 16px' }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Starting price</span>
                    <span style={{ fontSize: 18, fontWeight: 900, color: '#fff' }}>₹{Number(v.price || v.startingPrice).toLocaleString('en-IN')}</span>
                  </div>
                )}

                {/* Stats pills */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                  {city && <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B3A1F', background: 'rgba(196,122,46,0.07)', borderRadius: 20, padding: '5px 12px', border: '1px solid rgba(196,122,46,0.12)' }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>{city}</div>}
                  {v.yearsOfExperience > 0 && <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B3A1F', background: 'rgba(196,122,46,0.07)', borderRadius: 20, padding: '5px 12px', border: '1px solid rgba(196,122,46,0.12)' }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>{v.yearsOfExperience}y experience</div>}
                  {v.teamSize > 0 && <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B3A1F', background: 'rgba(196,122,46,0.07)', borderRadius: 20, padding: '5px 12px', border: '1px solid rgba(196,122,46,0.12)' }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>Team of {v.teamSize}</div>}
                </div>

                {/* About */}
                {[
                  v.totalEventsCompleted > 0 && { label: 'Events completed', value: v.totalEventsCompleted },
                  v.yearsOfExperience > 0    && { label: 'Experience',        value: `${v.yearsOfExperience} years` },
                  v.locations?.length > 0    && { label: 'Serves',            value: v.locations.join(', ') },
                ].filter(Boolean).length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: 'rgba(107, 58, 31, 0.7)', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 10px' }}>About</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {[
                        v.totalEventsCompleted > 0 && { label: 'Events completed', value: v.totalEventsCompleted },
                        v.yearsOfExperience > 0    && { label: 'Experience',        value: `${v.yearsOfExperience} years` },
                        v.locations?.length > 0    && { label: 'Serves',            value: v.locations.join(', ') },
                      ].filter(Boolean).map(({ label, value }) => (
                        <div key={label} style={{ background: 'rgba(196,122,46,0.05)', borderRadius: 10, padding: '8px 12px', border: '1px solid rgba(196,122,46,0.1)' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(107, 58, 31, 0.7)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#2C1A0E' }}>{value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ height: 1, background: 'rgba(196,122,46,0.1)', margin: '4px 0 20px' }} />

                {/* CTAs */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    onClick={() => window.open(`/vendor/${v._id}`, '_blank')}
                    className="btn-primary"
                    style={{ width: '100%', padding: '13px', fontSize: 15, fontFamily: font, boxShadow: '0 4px 14px rgba(196,122,46,0.3)' }}
                  >View Full Profile →</button>
                  <button
                    onClick={() => handleChatClick(v)}
                    style={{ width: '100%', padding: '12px', borderRadius: 12, border: '1.5px solid rgba(196,122,46,0.25)', background: '#fff', color: '#C47A2E', fontSize: 14, fontWeight: 700, fontFamily: font, cursor: 'pointer' }}
                  >{token ? <><MessageCircle size={14} style={{ verticalAlign: '-2px' }} /> Chat with Vendor</> : 'Sign In to Chat'}</button>
                </div>
              </div>
            </div>
          </>
        );
      })()}

      {/* Auth modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => { setAuthModalOpen(false); setPendingChatVendor(null); }}
        onSuccess={() => {
          setAuthModalOpen(false);
          if (pendingChatVendor) {
            openVendorChat({ _id: pendingChatVendor._id, name: pendingChatVendor.name, serviceType: pendingChatVendor.serviceType });
            setPendingChatVendor(null);
          }
        }}
      />

      <style>{`
        @keyframes pulse    { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @keyframes qv-fade  { from{opacity:0} to{opacity:1} }
        @keyframes qv-slide { from{transform:translateX(100%)} to{transform:translateX(0)} }
        @keyframes qv-up    { from{transform:translateY(100%)} to{transform:translateY(0)} }
        .fbs-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:14px; }
        @media (max-width:480px) { .fbs-grid { grid-template-columns:1fr; } }
      `}</style>
      </div>
    </div>
  );
}
