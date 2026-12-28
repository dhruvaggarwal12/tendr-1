import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { PERFORMER_TYPES } from './PerformerSuggestions';
import { PERFORMER_DETAIL, DEFAULT_PERFORMER_DETAIL } from '../data/performerTypeDetail';
import { getVendors } from '../apis/vendorApi';

const CACHE_KEY = 'tendr_perf_avail_v1';
const font = "'Outfit', sans-serif";
const MAX_SHOWN = 4;

// Centered preview of live-artist categories, styled to match the full /artists
// page's cards — the same popup is reused from the home page category strip,
// the mobile bottom nav and the sidebar "Artists" link so every entry point
// behaves identically. Shows up to MAX_SHOWN cards plus a "View More" button
// that takes the user to the full /artists page.
export default function ArtistsPreviewPopup({ open, onClose }) {
  const navigate = useNavigate();
  const [available, setAvailable] = useState(null); // null = loading

  useEffect(() => {
    if (!open) return;
    const cached = (() => { try { return JSON.parse(sessionStorage.getItem(CACHE_KEY)); } catch { return null; } })();
    if (cached !== null) { setAvailable(cached); return; }
    Promise.all(
      PERFORMER_TYPES.map(p =>
        getVendors({ serviceTypes: [p.type], limit: 1, includeDemo: true })
          .then(r => ({ type: p.type, has: (r?.vendors || []).length > 0 }))
          .catch(() => ({ type: p.type, has: false }))
      )
    ).then(results => {
      const avail = results.filter(r => r.has).map(r => r.type);
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(avail)); } catch {}
      setAvailable(avail);
    });
  }, [open]);

  if (!open) return null;

  const shown = (available === null ? PERFORMER_TYPES : PERFORMER_TYPES.filter(p => available.includes(p.type))).slice(0, MAX_SHOWN);

  const goToType = (type) => { onClose(); navigate(`/artists/${type}`); };
  const viewMore = () => { onClose(); navigate('/artists'); };

  return (
    <>
      <div onClick={onClose}
        style={{ position: 'fixed', inset: 0, background: 'rgba(10,4,0,0.62)', zIndex: 999995, backdropFilter: 'blur(4px)', pointerEvents: 'auto' }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
        zIndex: 999996, pointerEvents: 'auto', background: '#0E0A06', borderRadius: 24, padding: '26px 20px 22px',
        width: '92%', maxWidth: 460, maxHeight: '86vh', overflowY: 'auto',
        boxShadow: '0 24px 64px rgba(28,10,4,0.3)', border: '1px solid rgba(255,252,245,0.08)',
        fontFamily: font,
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 19, fontWeight: 800, color: '#FFFCF5' }}>Artists &amp; Performers</div>
            <div style={{ fontSize: 12.5, color: 'rgba(255,252,245,0.55)', marginTop: 3 }}>Book a live artist for your event</div>
          </div>
          <button onClick={onClose} className="tap-target"
            style={{ background: 'rgba(255,252,245,0.08)', border: 'none', cursor: 'pointer', color: 'rgba(255,252,245,0.6)', lineHeight: 1, width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
          ><X size={16} /></button>
        </div>

        {available === null ? (
          <div style={{ textAlign: 'center', padding: '28px 0', color: '#C47A2E', fontSize: 13 }}>Loading…</div>
        ) : shown.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '28px 0', color: 'rgba(255,252,245,0.5)', fontSize: 13 }}>No artists available yet — check back soon.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {shown.map(p => {
              const d = PERFORMER_DETAIL[p.type] || DEFAULT_PERFORMER_DETAIL;
              return (
                <div key={p.type}
                  onClick={() => goToType(p.type)}
                  style={{ borderRadius: 16, background: d.bg, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.28)', position: 'relative', cursor: 'pointer' }}>
                  <div aria-hidden style={{ position: 'absolute', top: -24, right: -16, width: 90, height: 90, borderRadius: '50%', background: `radial-gradient(circle, ${d.color}40 0%, transparent 70%)`, pointerEvents: 'none' }} />
                  <div style={{ padding: '14px 13px 12px', position: 'relative', zIndex: 1 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 11, background: `${d.color}22`, border: `1.5px solid ${d.color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, marginBottom: 10 }}>
                      {d.icon}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#FFFCF5', marginBottom: 3, letterSpacing: '-0.01em' }}>{p.label}</div>
                    {d.price && <div style={{ fontSize: 10.5, fontWeight: 700, color: d.color }}>{d.price}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button onClick={viewMore}
          style={{ width: '100%', marginTop: 16, padding: '12px', borderRadius: 12, border: '1.5px solid rgba(196,122,46,0.3)', background: 'rgba(196,122,46,0.1)', color: '#E8B873', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: font, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          View More <span aria-hidden="true">→</span>
        </button>
      </div>
    </>
  );
}
