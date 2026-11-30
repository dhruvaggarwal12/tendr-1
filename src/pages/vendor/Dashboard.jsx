import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../../redux/authSlice';
import VendorAvailabilityCalendar from '../../components/VendorAvailabilityCalendar';
import PageTour from '../../components/PageTour';
import logo from '../../assets/logos/tendr-logo-secondary.png';
import { DOC_THEMES, generateQuote, generateStandaloneInvoicePDF, generateContractPDF } from '../../utils/vendorDocs';
import { performanceLabel } from '../../constants/performerCategories';
import { TendrBookingsTab, DirectMessagesTab } from '../../components/vendor/ChatLists';
const FlyerBuilderLazy    = lazy(() => import('./FlyerBuilder'));
const LinktreeBuilderLazy = lazy(() => import('./LinktreeBuilder'));

const BASE_URL = import.meta.env.VITE_BASE_URL;
const BASE = BASE_URL; // alias
const font = "'Outfit', sans-serif";
const gold = '#C47A2E';
const goldLt = '#CCAB4A';
const ink = '#2C1A0E';
const cream = '#FFFCF5';

// Decode vendorId from JWT without library
const parseJwt = (t) => { try { return JSON.parse(atob(t.split('.')[1])); } catch { return {}; } };

const authHeaders = (token) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });

// Shown instead of a tab's real content when the vendor is on the Free plan.
function LockedFeaturePanel({ label, onUpgrade, upgrading, upgradeError }) {
  return (
    <div style={{ background:'#fff', borderRadius:18, padding:'32px 24px', border:'1.5px solid rgba(196,122,46,0.18)', textAlign:'center', maxWidth:440, margin:'40px auto' }}>
      <div style={{ width:48, height:48, borderRadius:14, background:'rgba(196,122,46,0.08)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 14px' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <div style={{ fontSize:16, fontWeight:800, color:ink, marginBottom:6 }}>{label} is a Paid plan feature</div>
      <div style={{ fontSize:13, color:'#9B7450', lineHeight:1.55, marginBottom:18 }}>Manage all your gigs in one place — including outside bookings at 0% commission. Upgrade to Tendr Business Dashboard to unlock {label.toLowerCase()} and everything else that comes with it.</div>
      {upgradeError && <div style={{ fontSize:11.5, color:'#DC2626', background:'rgba(220,38,38,0.06)', border:'1px solid rgba(220,38,38,0.15)', borderRadius:8, padding:'8px 10px', marginBottom:12 }}>{upgradeError}</div>}
      <button onClick={onUpgrade} disabled={upgrading}
        style={{ padding:'12px 28px', borderRadius:11, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:800, cursor:upgrading?'wait':'pointer', boxShadow:'0 3px 14px rgba(196,122,46,0.3)', opacity:upgrading?0.75:1 }}>
        {upgrading ? 'Opening checkout…' : 'Upgrade — ₹399/mo'}
      </button>
    </div>
  );
}

// ── Color helpers ──────────────────────────────────────────────────────────────
const STATUS_COLOR = {
  Pending:   { bg: '#FEF9C3', color: '#92400E', dot: '#F59E0B' },
  Confirmed: { bg: '#DCFCE7', color: '#166534', dot: '#22C55E' },
  Completed: { bg: '#DBEAFE', color: '#1E40AF', dot: '#3B82F6' },
  Cancelled: { bg: '#FEE2E2', color: '#991B1B', dot: '#EF4444' },
};
const PAY_COLOR = {
  Pending: '#D97706',
  Partial: '#7C3AED',
  Paid:    '#16A34A',
};
const dsic = (d) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const SOURCE_EMOJI = {
  WhatsApp: '💬', Instagram: '📸', Facebook: '👥', Referral: '🤝',
  'Walk-in': '🚶', Phone: '📞', 'Tendr Profile': '🔗', Other: '📋',
};
const SOURCE_ICON = {
  WhatsApp:  dsic(<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>),
  Instagram: dsic(<><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></>),
  Facebook:  dsic(<><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></>),
  Referral:  dsic(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>),
  'Walk-in': dsic(<><circle cx="12" cy="5" r="1"/><path d="m9 20 3-3 1.5 3"/><path d="m6 8 3 1.5L12 8l1.5 4-3 3"/><path d="M18 14v-4"/></>),
  Phone:     dsic(<><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.29 6.29l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></>),
  'Tendr Profile': dsic(<><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></>),
  Other:     dsic(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>),
};

// ── Stat tile ──────────────────────────────────────────────────────────────────
function Stat({ label, value, sub, icon, accent }) {
  return (
    <div style={{ background: '#fff', borderRadius: 16, padding: '18px 20px', boxShadow: '0 2px 12px rgba(196,122,46,0.08)', border: '1px solid rgba(196,122,46,0.12)', flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>{label}</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: ink, lineHeight: 1 }}>{value}</div>
          {sub && <div style={{ fontSize: 12, color: '#9B7450', marginTop: 4 }}>{sub}</div>}
        </div>
        <div style={{ width: 38, height: 38, borderRadius: 10, background: accent || 'rgba(196,122,46,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</div>
      </div>
    </div>
  );
}

// ── Outside Order Form Modal ───────────────────────────────────────────────────
const EVENT_TYPES = ['Birthday', '1st Birthday', 'Baby Shower', 'Anniversary', 'Wedding', 'Engagement', 'Housewarming', 'Graduation', 'Puja/Religious', 'Corporate', 'Office Party', 'Get-together', 'Other'];
const SOURCES = ['WhatsApp', 'Instagram', 'Facebook', 'Referral', 'Walk-in', 'Phone', 'Tendr Profile', 'Other'];
const STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];

const BLANK_FORM = { clientName: '', clientPhone: '', clientEmail: '', eventType: '', eventDate: '', startTime: '', endTime: '', equipment: [], amount: '', paidAmount: '', source: 'WhatsApp', status: 'Pending', notes: '', milestones: [], expenses: [], reminders: [], crew: [], travel: { mode: '', departureTime: '', venueAddress: '', hotelNeeded: false, hotelName: '', notes: '' }, guestCount: '', perPlateRate: '', vegCount: '', nonvegCount: '', jainCount: '', menuItems: [] };
const CREW_ROLES = ['Vocalist', 'Guitarist', 'Drummer', 'Bassist', 'Keyboardist', 'Violinist', 'Sound Engineer', 'Lighting Tech', 'Photographer', 'Assistant', 'Driver', 'Other'];
const TRAVEL_MODES = ['Own Car', 'Cab / Taxi', 'Auto', 'Bus', 'Train', 'Flight', 'Client Arranged'];
const REMINDER_PRESETS = [
  { label: 'Day of event', days: 0 },
  { label: '1 day before', days: 1 },
  { label: '3 days before', days: 3 },
  { label: '1 week before', days: 7 },
  { label: '2 weeks before', days: 14 },
];
const ENTERTAINMENT_TYPES = ['DJ', 'Emcee/Host', 'Anchor', 'Band', 'Singer', 'Musician', 'Performer', 'Stand-up Comedian', 'Magician', 'Choreographer'];

// Per-type dashboard config
const TYPE_CONFIG = {
  'DJ': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎧', term:'Gig', terms:'Gigs', invLabel:'Equipment', invEmoji:'🎛️',
    invCats:['DJ Console','Mixer','Speaker','Subwoofer','Amplifier','Microphone','Lighting','Effect Lights','Cables','Stand','Generator','Other'],
    invPlaceholder:'e.g. Pioneer CDJ-3000',
    profileTools:[
      { label:'Demo Mix / SoundCloud', sub:'Link to your best mix',      icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></> },
      { label:'Genres',                sub:'EDM, Bollywood, Sufi, Hip-hop…', icon:<><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube, SoundCloud', icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
      { label:'Technical Rider',       sub:'PA, power & stage requirements', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></> },
    ],
    quickTips:['Log your gig before the event so you don\'t forget','Add equipment to know what goes to each gig','Share your page link in your Instagram bio'],
    emptyGigMsg:'No gigs yet — start logging outside bookings to track your income.',
  },
  'Emcee/Host': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎙️', term:'Show', terms:'Shows', invLabel:'Kit', invEmoji:'🎤',
    invCats:['Wireless Mic','Lavalier Mic','Earpiece / IEM','Portable Speaker','Prompter Script Stand','Formal Outfit','Blazer / Sherwani','Other'],
    invPlaceholder:'e.g. Sennheiser Wireless Mic',
    profileTools:[
      { label:'Demo Reel',             sub:'Video from past shows',          icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Languages',             sub:'Hindi, English, Punjabi, Marwari…', icon:<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></> },
      { label:'Event Types Hosted',    sub:'Wedding, Corporate, Award Night…', icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube',              icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Add a demo reel to get 3× more enquiries','List the languages you host in — clients filter by this','Keep your event types up to date'],
    emptyGigMsg:'No shows yet — log your first hosting gig to start tracking income.',
  },
  'Anchor': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎙️', term:'Show', terms:'Shows', invLabel:'Kit', invEmoji:'🎤',
    invCats:['Wireless Mic','Lavalier Mic','Earpiece / IEM','Portable Speaker','Prompter Script Stand','Formal Outfit','Blazer / Sherwani','Other'],
    invPlaceholder:'e.g. Sennheiser Wireless Mic',
    profileTools:[
      { label:'Demo Reel',             sub:'Video from past shows',          icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Languages',             sub:'Hindi, English, Punjabi, Marwari…', icon:<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></> },
      { label:'Event Types Hosted',    sub:'Wedding, Corporate, Award Night…', icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube',              icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Add a demo reel to get 3× more enquiries','List the languages you anchor in — clients filter by this','Mention event types you specialise in'],
    emptyGigMsg:'No shows yet — log your first anchoring gig to start tracking income.',
  },
  'Band': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎸', term:'Gig', terms:'Gigs', invLabel:'Equipment', invEmoji:'🎸',
    invCats:['Guitar','Drum Kit','Keyboard / Piano','Bass Guitar','Violin','Trumpet','Saxophone','PA System','Microphone','Cables & Snakes','Stand','Other'],
    invPlaceholder:'e.g. Yamaha Stage Custom Drum Kit',
    profileTools:[
      { label:'Band Members',          sub:'Vocalist, guitarist, drummer…',  icon:<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></> },
      { label:'Live Performance Video',sub:'Clip from a recent gig',         icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Setlist & Genres',      sub:'Bollywood, Jazz, Rock, Sufi…',   icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></> },
      { label:'Technical Rider',       sub:'PA, backline, stage & power needs', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
    ],
    quickTips:['Upload a live video — it converts enquiries fastest','Add all band members so clients know the full lineup','Your rider saves back-and-forth with every new client'],
    emptyGigMsg:'No gigs yet — start logging band bookings to track your collective income.',
  },
  'Singer': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎤', term:'Performance', terms:'Performances', invLabel:'Equipment', invEmoji:'🎵',
    invCats:['Microphone','Wireless Mic','IEM / In-Ear Monitor','Speaker','Karaoke / Backing Track Player','Cables','Mic Stand','Other'],
    invPlaceholder:'e.g. Shure SM58 Wireless Mic',
    profileTools:[
      { label:'Voice Sample / Demo',   sub:'Audio or video clip of your voice', icon:<><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></> },
      { label:'Languages & Genres',    sub:'Hindi, English, Punjabi, ghazal…', icon:<><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></> },
      { label:'Song Repertoire',       sub:'Top tracks, categories & mood',    icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube, Spotify',      icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['A 60-second voice clip doubles your booking rate','Add languages — clients always search by this','List your top 20 songs to save time on enquiries'],
    emptyGigMsg:'No performances yet — log your first singing gig to start tracking income.',
  },
  'Musician': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎻', term:'Performance', terms:'Performances', invLabel:'Equipment', invEmoji:'🎼',
    invCats:['Primary Instrument','Secondary Instrument','Amp / Amplifier','Effects Pedal','Cables','Mic / DI Box','Stand','Case / Bag','Other'],
    invPlaceholder:'e.g. Yamaha P-125 Digital Piano',
    profileTools:[
      { label:'Instrument & Style',    sub:'Piano, guitar, tabla, violin…',   icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></> },
      { label:'Demo Recording',        sub:'Audio or video sample',            icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Genres & Occasions',    sub:'Classical, fusion, wedding, jazz…', icon:<><path d="M3 18v-6a9 9 0 0 1 18 0v6"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube, SoundCloud',   icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Upload a demo to showcase your style','Specify your instrument clearly — clients search by it','List genres: classical, fusion, folk, jazz — all help'],
    emptyGigMsg:'No performances logged yet — start tracking your gigs here.',
  },
  'Performer': {
    isArtist:true, modules:['performance','equipment'], emoji:'🎭', term:'Show', terms:'Shows', invLabel:'Kit', invEmoji:'🎭',
    invCats:['Costume / Outfit','Props','Lighting','Sound System','Backdrop','Makeup Kit','Other'],
    invPlaceholder:'e.g. LED costume or prop',
    profileTools:[
      { label:'Performance Video',     sub:'Best clip of your act',           icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Act Type',              sub:'Dance, magic, acrobatics…',       icon:<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube',              icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
      { label:'Show Duration Options', sub:'30 min / 45 min / 1 hour',       icon:<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></> },
    ],
    quickTips:['A 30-second video clip sells your act better than any description','Mention event types you perform at','Set clear duration options so clients know what to expect'],
    emptyGigMsg:'No shows logged yet — start tracking your performance bookings.',
  },
  'Stand-up Comedian': {
    isArtist:true, modules:['performance','equipment'], emoji:'😄', term:'Show', terms:'Shows', invLabel:'Kit', invEmoji:'😄',
    invCats:['Wireless Mic','Lavalier Mic','Speaker','Backdrop / Banner','Outfit','Other'],
    invPlaceholder:'e.g. Shure handheld mic',
    profileTools:[
      { label:'Promo Video / Clip',    sub:'Your best bit or reel',           icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Languages',             sub:'Hindi, English, Hinglish…',       icon:<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></> },
      { label:'Set Duration',          sub:'20 min / 45 min / 1 hour options', icon:<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube',              icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['A 1-min clip from a show is your best business card','Mention whether you do clean / crowd-safe sets','List the languages you perform in'],
    emptyGigMsg:'No shows logged yet — start tracking your comedy bookings.',
  },
  'Magician': {
    isArtist:true, modules:['performance','equipment'], emoji:'🪄', term:'Show', terms:'Shows', invLabel:'Kit', invEmoji:'🪄',
    invCats:['Close-up Props','Stage Props','Costume','Sound System','Backdrop','Other'],
    invPlaceholder:'e.g. levitation platform',
    profileTools:[
      { label:'Show Video',            sub:'Stage or close-up performance clip', icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Act Types',             sub:'Close-up, stage, mentalism…',    icon:<><circle cx="12" cy="12" r="10"/></> },
      { label:'Show Duration',         sub:'15 min / 30 min / 1 hour',       icon:<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube',              icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Close-up magic photos work better than text descriptions','Mention whether you work with kids, adults or corporate groups'],
    emptyGigMsg:'No shows logged yet — start tracking your magic bookings.',
  },
  // ── Vendors ──
  'Decorator': {
    isArtist:false, emoji:'🌸', term:'Order', terms:'Orders', invLabel:'Inventory', invEmoji:'🌺',
    invCats:['Flowers / Floral','Draping / Fabric','Balloons','LED Panels / Lights','Fairy Lights','Centrepieces','Furniture / Prop','Tools','Packaging','Other'],
    invPlaceholder:'e.g. Fairy light string (100m)',
    profileTools:[
      { label:'Portfolio / Theme Photos', sub:'Floral, balloon, luxury draping…', icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Style Tags',            sub:'Minimal, grand, traditional, fusion', icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Occasion Specialties',  sub:'Wedding, corporate, birthdays…',  icon:<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></> },
      { label:'Social Links',          sub:'Instagram, Pinterest',             icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Instagram photos drive 80% of decoration enquiries','Tag your themes (floral/balloon/draping) — clients search by style','Show a before/after setup to build trust'],
    emptyGigMsg:'No decoration orders yet — log your first setup to start tracking.',
  },
  'Caterer': {
    isArtist:false, emoji:'🍽️', term:'Order', terms:'Orders', invLabel:'Inventory', invEmoji:'🍲',
    invCats:['Utensils / Crockery','Chafing Dishes','Serving Equipment','Gas Cylinders','Disposable Packaging','Ingredients (Bulk)','Chilling Equipment','Other'],
    invPlaceholder:'e.g. Chafing dish set (10 pcs)',
    profileTools:[
      { label:'Menu / Food Photos',    sub:'Your signature dishes & spreads',  icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Cuisine Types',         sub:'North Indian, South Indian, Chinese, Continental…', icon:<><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></> },
      { label:'Dietary Options',       sub:'Veg, Non-Veg, Jain, Gluten-Free…', icon:<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></> },
      { label:'Serving Style',         sub:'Buffet, plated, live counters, home delivery', icon:<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></> },
    ],
    quickTips:['Food photos get the most saves on WhatsApp — keep your best ones ready','Mention Jain / vegan options — it removes the biggest booking hesitation','Add your per-plate price range so clients don\'t need to call just to check'],
    emptyGigMsg:'No catering orders yet — log your first event to start tracking.',
  },
  'Photographer': {
    isArtist:false, emoji:'📷', term:'Shoot', terms:'Shoots', invLabel:'Gear', invEmoji:'📷',
    invCats:['Camera Body','Lens','Flash / Strobe','Tripod / Monopod','Gimbal','Backdrop','Editing PC / Laptop','Hard Drive','Bag / Case','Other'],
    invPlaceholder:'e.g. Sony A7 IV Camera Body',
    profileTools:[
      { label:'Portfolio / Gallery',   sub:'Best shots from recent events',   icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Shooting Style',        sub:'Candid, traditional, fine-art, photojournalism', icon:<><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></> },
      { label:'Package Options',       sub:'2hr / 4hr / Full-day / Album deals', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Social Links',          sub:'Instagram, Facebook, website',     icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Your portfolio is your business — keep it updated with recent work','Candid vs traditional is the #1 client question — state it clearly','Add your turnaround time for edited photos in your profile'],
    emptyGigMsg:'No shoots logged yet — start tracking your photography bookings.',
  },
  'DJ Setup': {
    isArtist:false, emoji:'🎚️', term:'Order', terms:'Orders', invLabel:'Equipment', invEmoji:'🎛️',
    invCats:['DJ Console','Mixer','Speaker','Subwoofer','Amplifier','Microphone','Lighting','Effect Lights','Cables','Stand','Generator','Other'],
    invPlaceholder:'e.g. Pioneer CDJ-3000',
    profileTools:[
      { label:'Setup Photos',          sub:'Rigs, lighting & past events',    icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Setup Type',            sub:'Basic Setup or Full Production',  icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></> },
      { label:'Event Types',           sub:'House Party, Corporate, Venue',   icon:<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube, website',     icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['State clearly whether lights are included — it\'s the most-asked question','Mention if you offer Basic Setup or Full Production so clients self-filter','Add past event photos — a clean rig builds trust fast'],
    emptyGigMsg:'No orders yet — log your first setup to start tracking.',
  },
  'Videographer': {
    isArtist:false, emoji:'🎬', term:'Shoot', terms:'Shoots', invLabel:'Gear', invEmoji:'🎬',
    invCats:['Camera Body','Cinema Lens','Gimbal / Stabilizer','Drone','Tripod','LED Light Panel','Hard Drive','Editing PC','Microphone','Other'],
    invPlaceholder:'e.g. DJI Mavic 3 Pro Drone',
    profileTools:[
      { label:'Highlight Reel',        sub:'1-2 min video of your best work',  icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Editing Style',         sub:'Cinematic, documentary, highlight', icon:<><path d="M15 10l4.553-2.069A1 1 0 0 1 21 8.87v6.26a1 1 0 0 1-1.447.899L15 14M3 8h12v8H3z"/></> },
      { label:'Package Options',       sub:'Highlight video, full-day, drone add-on', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Social Links',          sub:'Instagram, YouTube, Vimeo',        icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['A 2-minute highlight reel is worth 100 photos — keep it current','State clearly if you offer drone — it\'s the most-asked question','Add your delivery timeline — clients want to know when they get the video'],
    emptyGigMsg:'No shoots logged yet — start tracking your videography bookings.',
  },
  // ── Beauty & Grooming ──
  'Makeup Artist': {
    isArtist:false, emoji:'💄', term:'Booking', terms:'Bookings', invLabel:'Kit', invEmoji:'💄',
    invCats:['Foundation & Concealer','Eyeshadow Palette','Lipstick & Gloss','Blush & Highlighter','Setting Spray','Brushes Set','False Lashes','Primer','Contour Kit','Airbrush Machine','Ring Light','Makeup Chair','Kit Bag / Trolley','Other'],
    invPlaceholder:'e.g. MAC Studio Fix Foundation',
    profileTools:[
      { label:'Portfolio / Bridal Looks', sub:'Before & after, bridal, editorial',   icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Specialisations',          sub:'Bridal, HD, airbrush, party, editorial', icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Brands Used',              sub:'MAC, Huda, Kryolan, Armani…',          icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Social Links',             sub:'Instagram, YouTube',                   icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Bridal trial bookings convert fastest — offer them upfront','List which brands you use — brides always ask','Before/after reels get the most DMs on Instagram'],
    emptyGigMsg:'No bookings yet — log your first makeup session to start tracking.',
  },
  'Mehendi Artist': {
    isArtist:false, emoji:'🌿', term:'Session', terms:'Sessions', invLabel:'Supplies', invEmoji:'🌿',
    invCats:['Mehendi Cones (natural)','Essential Oil (Eucalyptus/Clove)','Glitter & Stones','Stencils','Lemon & Sugar Mix','Tissues & Wet Wipes','Cape / Apron','Cone Storage Bag','Other'],
    invPlaceholder:'e.g. Natural henna cones (box of 12)',
    profileTools:[
      { label:'Design Portfolio',         sub:'Bridal, bridesmaid, and guest designs', icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Design Styles',            sub:'Arabic, Indian, Fusion, Moroccan',      icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Coverage Packages',        sub:'Bride full, bridesmaids, guest hands',  icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Social Links',             sub:'Instagram, WhatsApp catalogue',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Upload fresh bridal hand photos every week — Instagram traffic follows','Quote by hand count (bride + bridesmaids + guests), not by time','Always carry extra cones — running short mid-session loses repeat clients'],
    emptyGigMsg:'No sessions yet — log your first mehendi booking to start tracking.',
  },
  'Hair Stylist': {
    isArtist:false, emoji:'💇', term:'Booking', terms:'Bookings', invLabel:'Kit', invEmoji:'✂️',
    invCats:['Hair Dryer','Straightener / Flat Iron','Curling Wand / Tong','Bobby Pins & Clips','Hair Spray','Serum & Oils','Hair Extensions','Combs & Brushes','Rollers','Sectioning Clips','Kit Bag','Other'],
    invPlaceholder:'e.g. Dyson Supersonic Hair Dryer',
    profileTools:[
      { label:'Style Portfolio',          sub:'Bridal, party, editorial looks',        icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Specialisations',          sub:'Bridal updo, extensions, highlights',   icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Hair Types',               sub:'Straight, wavy, curly, thick, fine',    icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Social Links',             sub:'Instagram, YouTube',                    icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Bridal hairstyle photos convert better than any description','Mention extension services — high-value add-on clients specifically search for it','Bundle with a makeup artist for combo package bookings'],
    emptyGigMsg:'No bookings yet — log your first hair styling session to start tracking.',
  },
  // ── Food & Sweet ──
  'Cake Artist': {
    isArtist:false, emoji:'🎂', term:'Order', terms:'Orders', invLabel:'Pantry', invEmoji:'🎂',
    invCats:['Flour','Sugar','Butter / Oil','Eggs','Fondant (white & coloured)','Food Colouring','Flavouring / Essence','Chocolate','Cake Boards','Cake Boxes','Piping Bags & Tips','Moulds & Cutters','Other'],
    invPlaceholder:'e.g. Fondant, white, 5kg',
    profileTools:[
      { label:'Cake Gallery',             sub:'Custom cakes, themes, wedding tiers',   icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Cake Styles & Flavours',   sub:'Fondant, cream, drip, naked, floral',   icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Pricing & Minimums',       sub:'Per-kg rate, minimum order, lead time', icon:<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></> },
      { label:'Social Links',             sub:'Instagram, Zomato, website',            icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Clear white-background cake photos get the most DMs','Always clarify delivery vs pickup at order time — it affects your pricing','Add your minimum order size — saves back-and-forth on last-minute tiny enquiries'],
    emptyGigMsg:'No cake orders yet — log your first custom order to start tracking.',
  },
  'Bartender': {
    isArtist:false, emoji:'🍹', term:'Job', terms:'Jobs', invLabel:'Bar Stock', invEmoji:'🍸',
    invCats:['Cocktail Shaker & Strainer','Jigger / Measuring Tools','Bar Spoon & Muddler','Ice Machine / Ice Bags','Glassware (various)','Bar Counter / Foldable Table','Garnish Kit','Blender','Soda Siphon / Machine','Apron & Uniform','Display Bottles','Other'],
    invPlaceholder:'e.g. Professional cocktail shaker set',
    profileTools:[
      { label:'Bar Setup Photos',         sub:'Past setups, styling, presentation',    icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Drink Menu',               sub:'Cocktails, mocktails, shots, LIIT…',    icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Specialisations',          sub:'Cocktails, mocktails, wine service',    icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Social Links',             sub:'Instagram, LinkedIn',                   icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['A mocktail menu gets family events booked faster — always include one','Offer a "house special" per event — clients love personalisation','Confirm setup space & ice supply availability before confirming the booking'],
    emptyGigMsg:'No bar jobs yet — log your first bartending event to start tracking.',
  },
  'Food Truck': {
    isArtist:false, emoji:'🚚', term:'Job', terms:'Jobs', invLabel:'Equipment', invEmoji:'🍳',
    invCats:['Gas Cylinder','Cooking Range / Burner','Serving Counter','Utensils & Ladles','Disposable Packaging','Generator','Water Tank','Awning / Shade Canopy','Menu Board','Signage / Banner','Gloves & Safety Kit','Other'],
    invPlaceholder:'e.g. 5-burner cooking range',
    profileTools:[
      { label:'Menu & Food Photos',       sub:'Signature dishes, live counter setup',  icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Counter Types',            sub:'Chaat, dosa, pizza, biryani, desserts', icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Space & Power Needs',      sub:'Sq ft required, kW load, water point',  icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Social Links',             sub:'Instagram, Zomato, Swiggy',             icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Live chaat counter is the most-requested for house parties — price it well','Show your setup running at an event — video converts better than static photos','State your power and space requirements upfront to save back-and-forth'],
    emptyGigMsg:'No live counter jobs yet — log your first event to start tracking.',
  },
  // ── Gifting ──
  'Gift Hamper': {
    isArtist:false, emoji:'🎁', term:'Order', terms:'Orders', invLabel:'Stock', invEmoji:'🎁',
    invCats:['Baskets / Boxes','Tissue Paper & Filler','Ribbons & Bows','Gift Tags','Customised Printed Items','Dry Fruits / Nuts','Chocolates','Candles','Skincare Products','Drinkware / Mugs','Packing Tape & Scissors','Other'],
    invPlaceholder:'e.g. Premium wicker basket, medium',
    profileTools:[
      { label:'Hamper Gallery',           sub:'Themes, occasions, unboxing photos',    icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Occasion Specialities',    sub:'Wedding, corporate, Diwali, baby shower', icon:<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></> },
      { label:'Customisation Options',    sub:'Branding, personalised items, themes',  icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Social Links',             sub:'Instagram, WhatsApp catalogue',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Diwali & wedding hampers sell out early — take advance orders in bulk','Show the unboxing experience — reels work brilliantly for hampers','Offer bulk corporate pricing — one corporate client equals 50+ orders'],
    emptyGigMsg:'No hamper orders yet — log your first order to start tracking.',
  },
  // ── Décor Specialists ──
  'Florist': {
    isArtist:false, emoji:'🌹', term:'Order', terms:'Orders', invLabel:'Flowers & Stock', invEmoji:'🌸',
    invCats:['Roses','Marigold (Genda)','Orchids','Lilies','Carnations','Tuberose / Rajnigandha','Baby\'s Breath','Greenery / Foliage','Floral Foam / Oasis','Vases & Pots','Ribbons & Wire','Floral Tape','Other'],
    invPlaceholder:'e.g. Red roses, 100 stems',
    profileTools:[
      { label:'Floral Work Portfolio',    sub:'Mandap, bouquet, centrepiece, garland', icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Arrangement Types',        sub:'Bouquet, centrepiece, arch, garland',   icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Seasonal Availability',    sub:'Which flowers are in season when',      icon:<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></> },
      { label:'Social Links',             sub:'Instagram, WhatsApp catalogue',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Wedding mandap florals are highest value — specialise and price accordingly','Mention which flowers are seasonal — clients appreciate transparency','A freshness guarantee in your profile builds trust faster than photos alone'],
    emptyGigMsg:'No floral orders yet — log your first event to start tracking.',
  },
  'Balloon Artist': {
    isArtist:false, emoji:'🎈', term:'Order', terms:'Orders', invLabel:'Supplies', invEmoji:'🎈',
    invCats:['Latex Balloons (11")','Latex Balloons (5")','Foil Balloons (various)','Number & Letter Balloons','Balloon Strip / Grid','Helium Tank','Electric Balloon Pump','Ribbon','Balloon Weights','LED Balloon Lights','Confetti Balloons','Other'],
    invPlaceholder:'e.g. 11" latex balloons, bag of 100',
    profileTools:[
      { label:'Design Portfolio',         sub:'Organic arches, columns, ceilings',     icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Balloon Styles',           sub:'Organic arch, column, bouquet, mosaic', icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Colour Matching',          sub:'Theme-based palettes & custom colours', icon:<><circle cx="12" cy="12" r="10"/></> },
      { label:'Social Links',             sub:'Instagram, WhatsApp catalogue',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Organic balloon arches are the most Instagrammed backdrop — price them well','Show your colour matching skill — clients search by theme colour','Confirm helium availability before booking — shortages happen without warning'],
    emptyGigMsg:'No balloon orders yet — log your first decoration event to start tracking.',
  },
  'Tent House': {
    isArtist:false, emoji:'⛺', term:'Job', terms:'Jobs', invLabel:'Inventory', invEmoji:'🏕️',
    invCats:['Shamiana / Tent','Mandap Structure','Chairs (folding)','Chairs (banquet/cushioned)','Tables (round)','Tables (rectangular)','Stage / Platform','Red Carpet','Draping Fabric','Basic Lighting','Generator','Cooler / AC Unit','Other'],
    invPlaceholder:'e.g. 40×60 ft shamiana tent',
    profileTools:[
      { label:'Setup Photos',             sub:'Past weddings, tent & mandap setups',   icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Setup Types & Capacity',   sub:'Wedding, reception, corporate pavilion', icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Delivery Radius',          sub:'Areas you cover & outstation charges',  icon:<><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></> },
      { label:'Social Links',             sub:'WhatsApp, Facebook, Instagram',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Show your largest setup — it anchors client expectations and upsells naturally','List your delivery radius clearly — saves you from unworkable bookings','Always do a site visit before finalising — venue constraints change pricing'],
    emptyGigMsg:'No tent or mandap jobs yet — log your first event to start tracking.',
  },
  // ── Planning & Coordination ──
  'Wedding Planner': {
    isArtist:false, emoji:'📋', term:'Event', terms:'Events', invLabel:'Supplies', invEmoji:'📦',
    invCats:['Stationery & Folders','Emergency Kit','Walkie-Talkies','Measuring Tape & Tools','Laptop / iPad','Extension Board','Signage Board','Vendor Contact Book','Other'],
    invPlaceholder:'e.g. Professional coordinator emergency kit',
    profileTools:[
      { label:'Event Portfolio',          sub:'Weddings, receptions, corporate events', icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Services Offered',         sub:'Full planning, partial, day coordination', icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Vendor Network',           sub:'Your go-to caterers, DJs, décor vendors', icon:<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></> },
      { label:'Social Links',             sub:'Instagram, LinkedIn, website',           icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Day-of coordination is your easiest entry point — then upsell to full planning','Your vendor network is your biggest differentiator — name your trusted vendors','A sample event timeline in your portfolio signals professionalism instantly'],
    emptyGigMsg:'No events yet — log your first wedding or event to start tracking.',
  },
  'Choreographer': {
    isArtist:true, modules:['performance','equipment'], emoji:'💃', term:'Session', terms:'Sessions', invLabel:'Studio Gear', invEmoji:'🎵',
    invCats:['Bluetooth Speaker','Extension Board','Dance Floor Mat','Portable Mirror','Demo Costume / Outfit','Props','Laptop / Phone Stand','Other'],
    invPlaceholder:'e.g. JBL Partybox Bluetooth Speaker',
    profileTools:[
      { label:'Performance / Reel Video', sub:'Sangeet, couple, group performance clips', icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Dance Styles',             sub:'Bollywood, contemporary, bhangra, hip-hop', icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></> },
      { label:'Package Options',          sub:'Sangeet sessions, private, group classes', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Social Links',             sub:'Instagram, YouTube',                      icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['A 30-second sangeet reel on Instagram is your best advertisement','Sangeet packages with 4–6 sessions convert best — bundle and price them together','Film your students performing at the event — it\'s free content that sells your work'],
    emptyGigMsg:'No sessions yet — log your first choreography booking to start tracking.',
  },
  // ── Tech Specialists ──
  'Drone Operator': {
    isArtist:false, emoji:'🚁', term:'Shoot', terms:'Shoots', invLabel:'Equipment', invEmoji:'🚁',
    invCats:['Primary Drone','Backup Drone','Battery Pack (set)','Remote Controller','Tablet / Monitor','ND Filters','Spare Props & Blades','Carrying Case','Landing Pad','Other'],
    invPlaceholder:'e.g. DJI Mavic 3 Pro',
    profileTools:[
      { label:'Aerial Footage Reel',      sub:'Wedding, landscape, event aerials',     icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Drone Models & Specs',     sub:'Camera resolution, flight time, range', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Permit & Licence Info',    sub:'DGCA certification, no-fly zone process', icon:<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></> },
      { label:'Social Links',             sub:'Instagram, YouTube, Vimeo',             icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Upload a 60-second aerial wedding reel — it sells itself','Always check DGCA no-fly zones before confirming a venue booking','Battery count limits your flight time — be upfront about turnaround between shots'],
    emptyGigMsg:'No aerial shoots yet — log your first drone shoot to start tracking.',
  },
  'Live Streaming': {
    isArtist:false, emoji:'📡', term:'Stream', terms:'Streams', invLabel:'Equipment', invEmoji:'📡',
    invCats:['Streaming Camera','Capture Card','Laptop / PC (encoding)','ATEM / Video Switcher','Microphone','Ring Light / Panel Light','Tripod','HDMI Cables','Internet Dongle / Router','OBS / Streaming Software Licence','Other'],
    invPlaceholder:'e.g. ATEM Mini Pro Switcher',
    profileTools:[
      { label:'Past Stream Recordings',   sub:'Links to past live streams & weddings', icon:<><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></> },
      { label:'Platforms Supported',      sub:'YouTube, Zoom, Facebook, custom RTMP',  icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Tech Specs',               sub:'Resolution, bitrate, camera count',     icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Social Links',             sub:'Instagram, LinkedIn, YouTube',          icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Always carry a backup internet connection — mobile hotspot at minimum','Show a past stream link in your profile — it\'s the fastest trust-builder','Confirm venue internet speed 48hrs before — it\'s the #1 failure point for streams'],
    emptyGigMsg:'No streams yet — log your first live streaming job to start tracking.',
  },
  'Photo Booth': {
    isArtist:false, emoji:'🎞️', term:'Job', terms:'Jobs', invLabel:'Equipment', invEmoji:'📸',
    invCats:['Booth Structure / Frame','360 Platform','Camera (DSLR / Mirrorless)','Ring Light / Strobe','Backdrop / Green Screen','Props Box','Printer','Printer Paper & Ink','iPad / Touchscreen Kiosk','Laptop (control)','Extension Board','Other'],
    invPlaceholder:'e.g. 360 photo booth platform',
    profileTools:[
      { label:'Sample Prints & Photos',   sub:'Print templates, photo quality samples', icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Booth Types',              sub:'Open, enclosed, 360, mirror, GIF booth', icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Customisation Options',    sub:'Branded overlay, logo, print template', icon:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></> },
      { label:'Social Links',             sub:'Instagram, LinkedIn',                   icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['360 booths are the biggest trend right now — if you have one, lead with it','Branded print overlays are your upsell to corporate clients — always offer them','Show a crowded queue at your booth — that energy is what sells bookings'],
    emptyGigMsg:'No photo booth jobs yet — log your first event to start tracking.',
  },
  // ── Stationery & Print ──
  'Invitation Designer': {
    isArtist:false, emoji:'✉️', term:'Order', terms:'Orders', invLabel:'Stock', invEmoji:'🖨️',
    invCats:['Paper (250 GSM)','Paper (350 GSM)','Envelopes','Printing Ink / Cartridges','Foil / Embossing Tools','Ribbons & Wax Seals','Tissue & Wrapping','Boxes','Stamps & Dies','Binding Materials','Other'],
    invPlaceholder:'e.g. 350 GSM matte art paper, 500 sheets',
    profileTools:[
      { label:'Design Portfolio',         sub:'Wedding, corporate, birthday invites',  icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Print Styles',             sub:'Digital, letterpress, foil, embossed',  icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Turnaround & Minimums',    sub:'Lead time, minimum quantity, rush orders', icon:<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></> },
      { label:'Social Links',             sub:'Instagram, Pinterest, website',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Wedding invitation designs are your portfolio anchors — keep them updated monthly','Quote by quantity — price breaks at 50, 100, 200, 500 cards keep clients on the phone','Always get content approved in writing before printing — saves disputes every time'],
    emptyGigMsg:'No stationery orders yet — log your first design order to start tracking.',
  },
  // ── Key-alias fixes: match exact registration values ──
  'Tent & Furniture': {
    isArtist:false, emoji:'⛺', term:'Job', terms:'Jobs', invLabel:'Inventory', invEmoji:'🏕️',
    invCats:['Shamiana / Tent','Mandap Structure','Chairs (folding)','Chairs (banquet/cushioned)','Tables (round)','Tables (rectangular)','Stage / Platform','Red Carpet','Draping Fabric','Basic Lighting','Generator','Cooler / AC Unit','Other'],
    invPlaceholder:'e.g. 40×60 ft shamiana tent',
    profileTools:[
      { label:'Setup Photos',             sub:'Past weddings, tent & mandap setups',   icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Setup Types & Capacity',   sub:'Wedding, reception, corporate pavilion', icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Delivery Radius',          sub:'Areas you cover & outstation charges',  icon:<><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></> },
      { label:'Social Links',             sub:'WhatsApp, Facebook, Instagram',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Show your largest setup — it anchors client expectations and upsells naturally','List your delivery radius clearly — saves you from unworkable bookings','Always do a site visit before finalising — venue constraints change pricing'],
    emptyGigMsg:'No tent or furniture jobs yet — log your first event to start tracking.',
  },
  'Gift & Favours': {
    isArtist:false, emoji:'🎁', term:'Order', terms:'Orders', invLabel:'Stock', invEmoji:'🎁',
    invCats:['Baskets / Boxes','Tissue Paper & Filler','Ribbons & Bows','Gift Tags','Customised Printed Items','Dry Fruits / Nuts','Chocolates','Candles','Skincare Products','Drinkware / Mugs','Packing Tape & Scissors','Other'],
    invPlaceholder:'e.g. Premium wicker basket, medium',
    profileTools:[
      { label:'Hamper Gallery',           sub:'Themes, occasions, unboxing photos',    icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Occasion Specialities',    sub:'Wedding, corporate, Diwali, baby shower', icon:<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></> },
      { label:'Customisation Options',    sub:'Branding, personalised items, themes',  icon:<><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></> },
      { label:'Social Links',             sub:'Instagram, WhatsApp catalogue',         icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Diwali & wedding hampers sell out early — take advance orders in bulk','Show the unboxing experience — reels work brilliantly for hampers','Offer bulk corporate pricing — one corporate client equals 50+ orders'],
    emptyGigMsg:'No gift orders yet — log your first order to start tracking.',
  },
  'Transportation': {
    isArtist:false, emoji:'🚗', term:'Job', terms:'Jobs', invLabel:'Fleet', invEmoji:'🚗',
    invCats:['Sedan / Car','SUV / Luxury Car','Vintage / Classic Car','Mini Bus (18-seater)','Bus (32-seater)','Tempo Traveller','Truck / Goods Vehicle','Bike / Two-wheeler','Decoration Kit','Driver Uniform','Other'],
    invPlaceholder:'e.g. Mercedes E-Class, 2023',
    profileTools:[
      { label:'Fleet Photos',             sub:'Vehicle photos, decorated & clean',     icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Vehicle Types',            sub:'Luxury car, vintage, bus, tempo…',      icon:<><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 5v3h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></> },
      { label:'Service Areas',            sub:'Routes, outstation, airport transfers', icon:<><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></> },
      { label:'Social Links',             sub:'WhatsApp, Instagram, website',          icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Decorated bridal car photos get the most enquiries — always have them ready','State your outstation rate clearly — per km or flat package per day','Confirm driver licensing & insurance before every booking — clients always ask'],
    emptyGigMsg:'No transport jobs yet — log your first event booking to start tracking.',
  },
  'Security': {
    isArtist:false, emoji:'🛡️', term:'Job', terms:'Jobs', invLabel:'Equipment', invEmoji:'🛡️',
    invCats:['Uniform Set','Walkie-Talkie','Baton / Lathi','Metal Detector (handheld)','Door Frame Metal Detector','Barricades','Hi-Viz Vest','Torch / Flashlight','First Aid Kit','Vehicle','Other'],
    invPlaceholder:'e.g. Handheld metal detector (10 units)',
    profileTools:[
      { label:'Past Event Photos',        sub:'Crowd management, event security',      icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Services Offered',         sub:'Crowd management, VIP escort, patrol',  icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Team & Licensing',         sub:'Guard count, certifications, PSARA',    icon:<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></> },
      { label:'Social Links',             sub:'LinkedIn, WhatsApp, website',           icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
    ],
    quickTips:['Always confirm the guard-to-guest ratio before quoting — 1:50 is standard for events','List your PSARA licence prominently — it\'s the first thing organisers check','Metal detector availability is an upsell — quote it separately'],
    emptyGigMsg:'No security jobs yet — log your first event to start tracking.',
  },
  // Default fallback for any unlisted type
  'default': {
    isArtist:false, emoji:'💼', term:'Order', terms:'Orders', invLabel:'Inventory', invEmoji:'📦',
    invCats:['Equipment','Materials','Tools','Supplies','Furniture','Other'],
    invPlaceholder:'e.g. item name',
    profileTools:[
      { label:'Portfolio / Photos',    sub:'Show your best work',             icon:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></> },
      { label:'Services Offered',      sub:'What you do & specialise in',     icon:<><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/></> },
      { label:'Social Links',          sub:'Instagram, Facebook, website',    icon:<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></> },
      { label:'Pricing Info',          sub:'Starting rates or package info',  icon:<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></> },
    ],
    quickTips:['Keep your profile photo updated — it builds trust fast','Add a portfolio link to show your work','Reply to enquiries within 1 hour for best conversion'],
    emptyGigMsg:'No orders yet — log your first booking to start tracking.',
  },
};

// Auto-assign modules for any type that doesn't explicitly declare them
Object.values(TYPE_CONFIG).forEach(cfg => {
  if (!cfg.modules) cfg.modules = cfg.isArtist ? ['performance'] : ['equipment'];
});

const BLANK_MILESTONE = { label: 'Advance', amount: '', dueDate: '', paid: false, paidDate: '' };
const MILESTONE_LABELS = ['Advance', '50% Pre-event', 'Final Payment', 'Custom'];
const EXPENSE_CATS = ['Materials', 'Labour', 'Transport', 'Equipment', 'Food', 'Other'];

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
}

// ── Invoice generator ──────────────────────────────────────────────────────────
function generateInvoice(order, vendorName, serviceType = '') {
  const totalExpenses = (order.expenses || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCollected = order.milestones?.length
    ? order.milestones.filter(m => m.paid).reduce((s, m) => s + (Number(m.amount) || 0), 0)
    : (Number(order.paidAmount) || 0);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Invoice — ${escapeHtml(order.clientName)}</title>
<style>
  body{font-family:'Outfit',Arial,sans-serif;max-width:680px;margin:40px auto;padding:0 24px;color:#2C1A0E;background:#fff}
  .hdr{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:20px;border-bottom:2px solid #C47A2E;margin-bottom:24px}
  .brand{font-size:22px;font-weight:800;color:#C47A2E}
  .brand-sub{font-size:12px;color:#9B7450;margin-top:2px}
  .inv-meta{text-align:right;font-size:13px;color:#6B4A2A}
  h3{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#9B7450;margin:20px 0 8px;border-bottom:1px solid #f0e8dc;padding-bottom:4px}
  .row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f8f2ea;font-size:13px}
  .row.bold{font-weight:700;font-size:15px;border-bottom:2px solid #C47A2E;margin-top:4px}
  .pill{display:inline-block;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700}
  .paid{background:#DCFCE7;color:#166534}.partial{background:#EDE9FE;color:#4C1D95}.pending{background:#FEF9C3;color:#92400E}
  .profit-box{background:#f0fdf4;border:1.5px solid #86efac;border-radius:12px;padding:14px 18px;margin-top:16px;display:flex;justify-content:space-between;align-items:center}
  footer{margin-top:40px;font-size:11px;color:#c0a880;text-align:center;border-top:1px solid #f0e8dc;padding-top:16px}
  @media print{body{margin:20px}}
</style></head><body>
<div class="hdr">
  <div><div class="brand">Tendr</div><div class="brand-sub">${escapeHtml(vendorName)}</div></div>
  <div class="inv-meta">
    <div style="font-size:18px;font-weight:800;color:#2C1A0E">INVOICE</div>
    <div>Date: ${new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</div>
    <div style="margin-top:4px;display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap">
      <span class="pill ${totalCollected >= Number(order.amount) ? 'paid' : totalCollected > 0 ? 'partial' : 'pending'}">${totalCollected >= Number(order.amount) ? 'PAID' : totalCollected > 0 ? 'PARTIAL' : 'PENDING'}</span>
      ${(serviceType || order.serviceType) ? `<span style="padding:3px 10px;border-radius:20px;background:rgba(196,122,46,0.12);color:#6B3A1F;font-size:11px;font-weight:700">${escapeHtml(serviceType || order.serviceType)}</span>` : ''}
    </div>
  </div>
</div>

<h3>Bill To</h3>
<div style="font-size:14px;font-weight:700">${escapeHtml(order.clientName)}</div>
${order.clientPhone ? `<div style="font-size:13px;color:#9B7450">📞 ${escapeHtml(order.clientPhone)}</div>` : ''}
${order.clientEmail ? `<div style="font-size:13px;color:#9B7450">✉ ${escapeHtml(order.clientEmail)}</div>` : ''}

<h3>Event Details</h3>
<div class="row"><span>Event Type</span><span>${escapeHtml(order.eventType || '—')}</span></div>
${order.eventDate ? `<div class="row"><span>Event Date</span><span>${new Date(order.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</span></div>` : ''}
${order.startTime ? `<div class="row"><span>Performance Time</span><span>${order.startTime}${order.endTime ? ` – ${order.endTime}` : ''}</span></div>` : ''}
${order.equipment?.length ? `<div class="row"><span>Equipment</span><span style="max-width:60%;text-align:right">${order.equipment.filter(Boolean).map(escapeHtml).join(', ')}</span></div>` : ''}
${order.guestCount ? `<div class="row"><span>Guest Count</span><span>${Number(order.guestCount).toLocaleString('en-IN')} guests</span></div>` : ''}
${order.perPlateRate ? `<div class="row"><span>Per Plate Rate</span><span>₹${Number(order.perPlateRate).toLocaleString('en-IN')}/plate</span></div>` : ''}
${(order.vegCount||order.nonvegCount||order.jainCount) ? `<div class="row"><span>Dietary Split</span><span>${[order.vegCount?`${order.vegCount} Veg`:'',order.nonvegCount?`${order.nonvegCount} Non-Veg`:'',order.jainCount?`${order.jainCount} Jain`:''].filter(Boolean).join(' · ')}</span></div>` : ''}
${order.menuItems?.filter(Boolean).length ? `<div class="row"><span>Menu</span><span style="max-width:60%;text-align:right">${order.menuItems.filter(Boolean).map(escapeHtml).join(', ')}</span></div>` : ''}
${order.notes ? `<div class="row"><span>Notes</span><span style="max-width:60%;text-align:right">${escapeHtml(order.notes)}</span></div>` : ''}

<h3>Payment Schedule</h3>
${order.milestones?.length ? order.milestones.map(m => `
<div class="row">
  <span>${escapeHtml(m.label)}${m.dueDate ? ` <span style="font-size:11px;color:#9B7450">(due ${new Date(m.dueDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'})})</span>` : ''}</span>
  <span style="display:flex;align-items:center;gap:8px">₹${Number(m.amount).toLocaleString('en-IN')} <span class="pill ${m.paid ? 'paid' : 'pending'}">${m.paid ? '✓ Paid' : 'Pending'}</span></span>
</div>`).join('') : `
<div class="row"><span>Total Amount</span><span>₹${Number(order.amount||0).toLocaleString('en-IN')}</span></div>
<div class="row"><span>Amount Paid</span><span>₹${Number(order.paidAmount||0).toLocaleString('en-IN')}</span></div>`}
<div class="row bold"><span>Total</span><span>₹${Number(order.amount||0).toLocaleString('en-IN')}</span></div>
<div class="row bold" style="color:#16A34A"><span>Collected</span><span>₹${totalCollected.toLocaleString('en-IN')}</span></div>

${order.expenses?.length ? `
<h3>Expenses (internal)</h3>
${order.expenses.map(e => `<div class="row"><span>${escapeHtml(e.category)} — ${escapeHtml(e.description||'')}</span><span>₹${Number(e.amount).toLocaleString('en-IN')}</span></div>`).join('')}
<div class="row bold"><span>Total Expenses</span><span>₹${totalExpenses.toLocaleString('en-IN')}</span></div>
<div class="profit-box"><span style="font-weight:700;color:#166534">Net Profit on this event</span><span style="font-size:20px;font-weight:800;color:#16A34A">₹${(totalCollected - totalExpenses).toLocaleString('en-IN')}</span></div>
` : ''}

<footer>Generated by Tendr · tendr.in · Event Planning Platform · Delhi NCR</footer>
</body></html>`;
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  setTimeout(() => { win.focus(); win.print(); }, 400);
}

function OrderModal({ initial, onSave, onClose, saving, existingClients = [], serviceType = '' }) {
  const [form, setForm] = useState(() => ({ ...BLANK_FORM, ...(initial || {}), milestones: initial?.milestones || [], expenses: initial?.expenses || [], equipment: initial?.equipment || [], reminders: initial?.reminders || [], crew: initial?.crew || [], menuItems: initial?.menuItems || [], travel: { ...BLANK_FORM.travel, ...(initial?.travel || {}) } }));
  const isEntertainment = ENTERTAINMENT_TYPES.includes(serviceType);
  const isCaterer = serviceType === 'Caterer';
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const phoneDigits = (form.clientPhone || '').replace(/\D/g, '');
  const matchedClient = !initial && phoneDigits.length >= 10
    ? existingClients.find(c => c.clientPhone?.replace(/\D/g, '') === phoneDigits)
    : null;

  // Auto-compute paidAmount from milestones
  const milestonePaid = form.milestones.filter(m => m.paid).reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const milestoneTotal = form.milestones.reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const useMilestones = form.milestones.length > 0;
  const effectivePaid = useMilestones ? milestonePaid : (Number(form.paidAmount) || 0);
  const effectiveTotal = useMilestones ? milestoneTotal : (Number(form.amount) || 0);
  const payStatus = effectiveTotal > 0 && effectivePaid >= effectiveTotal ? 'Paid' : effectivePaid > 0 ? 'Partial' : 'Pending';

  const totalExpenses = form.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const profit = effectivePaid - totalExpenses;

  const addMilestone = () => set('milestones', [...form.milestones, { ...BLANK_MILESTONE, label: MILESTONE_LABELS[Math.min(form.milestones.length, 2)] }]);
  const updateMilestone = (i, k, v) => set('milestones', form.milestones.map((m, idx) => idx === i ? { ...m, [k]: v } : m));
  const removeMilestone = (i) => set('milestones', form.milestones.filter((_, idx) => idx !== i));

  const addExpense = () => set('expenses', [...form.expenses, { category: 'Materials', description: '', amount: '' }]);
  const updateExpense = (i, k, v) => set('expenses', form.expenses.map((e, idx) => idx === i ? { ...e, [k]: v } : e));
  const removeExpense = (i) => set('expenses', form.expenses.filter((_, idx) => idx !== i));

  const addEquipItem    = () => set('equipment', [...(form.equipment || []), '']);
  const updateEquipItem = (i, v) => set('equipment', (form.equipment || []).map((it, idx) => idx === i ? v : it));
  const removeEquipItem = (i)   => set('equipment', (form.equipment || []).filter((_, idx) => idx !== i));

  const addCrewMember    = () => set('crew', [...(form.crew || []), { name: '', role: 'Assistant' }]);
  const updateCrew       = (i, k, v) => set('crew', (form.crew || []).map((c, idx) => idx === i ? { ...c, [k]: v } : c));
  const removeCrew       = (i) => set('crew', (form.crew || []).filter((_, idx) => idx !== i));
  const setTravel        = (k, v) => set('travel', { ...(form.travel || {}), [k]: v });

  // Auto-compute order total from guest count × per-plate rate for caterers
  useEffect(() => {
    if (!isCaterer || useMilestones) return;
    const guests = Number(form.guestCount) || 0;
    const rate = Number(form.perPlateRate) || 0;
    if (guests > 0 && rate > 0) set('amount', String(guests * rate));
  }, [form.guestCount, form.perPlateRate]); // eslint-disable-line react-hooks/exhaustive-deps

  const inp = (style) => ({ width: '100%', padding: '9px 12px', borderRadius: 9, border: '1.5px solid rgba(196,122,46,0.25)', fontFamily: font, fontSize: 13.5, color: ink, outline: 'none', background: '#FFFCF5', boxSizing: 'border-box', ...style });
  const lbl = { display: 'block', fontSize: 11.5, fontWeight: 700, color: '#6B3A1F', marginBottom: 4 };
  const row = { display: 'flex', gap: 12 };
  const half = { flex: 1, minWidth: 0 };

  // Sync milestoneTotal → form.amount and milestonePaid → form.paidAmount for backend
  const formToSave = useMilestones
    ? { ...form, amount: milestoneTotal || form.amount, paidAmount: milestonePaid, crew: form.crew || [], travel: form.travel || {} }
    : { ...form, crew: form.crew || [], travel: form.travel || {} };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, background: 'rgba(28,9,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onClick={onClose}>
      <div style={{ width: '100%', maxWidth: 540, background: cream, borderRadius: 20, boxShadow: '0 24px 60px rgba(0,0,0,0.22)', fontFamily: font, maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ padding: '16px 22px 0', borderBottom: '1px solid rgba(196,122,46,0.12)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 800, color: ink }}>{initial ? 'Edit Order' : 'Add Outside Order'}</div>
              <div style={{ fontSize: 12, color: '#9B7450', marginTop: 1 }}>Log a booking received outside Tendr</div>
            </div>
            <button onClick={onClose} style={{ width: 30, height: 30, borderRadius: '50%', background: 'rgba(196,122,46,0.1)', border: 'none', cursor: 'pointer', fontSize: 17, color: '#9B7450', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
          </div>
        </div>

        {/* Form body */}
        <div style={{ overflowY: 'auto', padding: '16px 22px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>

          {/* ── Details ── */}
          <>
            <div>
              <label style={lbl}>Where did this booking come from?</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SOURCES.map(s => (
                  <button key={s} onClick={() => set('source', s)}
                    style={{ padding: '5px 12px', borderRadius: 100, fontSize: 12.5, fontWeight: 600, fontFamily: font, cursor: 'pointer', border: '1.5px solid', transition: 'all 0.15s',
                      borderColor: form.source === s ? gold : 'rgba(196,122,46,0.22)',
                      background: form.source === s ? gold : 'transparent',
                      color: form.source === s ? '#fff' : '#9B7450' }}>
                    {SOURCE_EMOJI[s]} {s}
                  </button>
                ))}
              </div>
            </div>

            <div style={row}>
              <div style={half}>
                <label style={lbl}>Client Name *</label>
                <input style={inp()} value={form.clientName} onChange={e => set('clientName', e.target.value)} placeholder="e.g. Priya Sharma" />
              </div>
              <div style={half}>
                <label style={lbl}>Phone / WhatsApp</label>
                <input style={inp()} value={form.clientPhone} onChange={e => set('clientPhone', e.target.value)} placeholder="10-digit number" type="tel" />
              </div>
            </div>

            {matchedClient && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '9px 12px', borderRadius: 10, background: 'rgba(196,122,46,0.07)', border: '1.5px solid rgba(196,122,46,0.25)' }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: ink }}>Existing client: {matchedClient.clientName}</div>
                  <div style={{ fontSize: 11, color: '#9B7450' }}>Fill their name automatically?</div>
                </div>
                <button onClick={() => { set('clientName', matchedClient.clientName); if (matchedClient.clientEmail) set('clientEmail', matchedClient.clientEmail); }}
                  style={{ padding: '5px 14px', borderRadius: 8, border: 'none', background: gold, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: font, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  Use
                </button>
              </div>
            )}

            <div style={row}>
              <div style={half}>
                <label style={lbl}>Event Type</label>
                <select style={inp()} value={form.eventType} onChange={e => set('eventType', e.target.value)}>
                  <option value="">Select event</option>
                  {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div style={half}>
                <label style={lbl}>Event Date</label>
                <input style={inp()} type="date" value={form.eventDate} onChange={e => set('eventDate', e.target.value)} />
              </div>
            </div>

            {isEntertainment && (
              <div style={row}>
                <div style={half}>
                  <label style={lbl}>Performance Start</label>
                  <input style={inp()} type="time" value={form.startTime} onChange={e => set('startTime', e.target.value)} />
                </div>
                <div style={half}>
                  <label style={lbl}>Performance End</label>
                  <input style={inp()} type="time" value={form.endTime} onChange={e => set('endTime', e.target.value)} />
                </div>
              </div>
            )}

            {isEntertainment && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={lbl}>Equipment for this Gig</label>
                  <button onClick={addEquipItem}
                    style={{ padding: '3px 10px', borderRadius: 7, border: 'none', background: `linear-gradient(135deg,${gold},${goldLt})`, color: '#fff', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                    + Add
                  </button>
                </div>
                {(form.equipment || []).length === 0 ? (
                  <div style={{ fontSize: 12, color: '#9B7450', fontStyle: 'italic', padding: '4px 0' }}>e.g. main speaker, lighting rig, DJ console, wireless mic</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(form.equipment || []).map((it, i) => (
                      <div key={i} style={{ display: 'flex', gap: 6 }}>
                        <input value={it} onChange={e => updateEquipItem(i, e.target.value)}
                          placeholder={`Item ${i + 1} — e.g. Speaker`}
                          style={{ flex: 1, ...inp(), padding: '7px 10px', fontSize: 12.5 }} />
                        <button onClick={() => removeEquipItem(i)}
                          style={{ width: 28, height: 34, borderRadius: 7, border: '1px solid rgba(220,38,38,0.3)', background: 'transparent', color: '#DC2626', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Caterer-specific fields ── */}
            {isCaterer && <>
              <div style={row}>
                <div style={half}>
                  <label style={lbl}>Total Guests</label>
                  <input style={inp()} type="number" min="0" value={form.guestCount} onChange={e => set('guestCount', e.target.value)} placeholder="e.g. 150" />
                </div>
                <div style={half}>
                  <label style={lbl}>Per Plate Rate (₹)</label>
                  <input style={inp()} type="number" min="0" value={form.perPlateRate} onChange={e => set('perPlateRate', e.target.value)} placeholder="e.g. 450" />
                </div>
              </div>
              {Number(form.guestCount) > 0 && Number(form.perPlateRate) > 0 && (
                <div style={{ padding: '8px 12px', borderRadius: 9, background: 'rgba(196,122,46,0.06)', border: '1px solid rgba(196,122,46,0.15)', fontSize: 12.5, color: '#9B7450' }}>
                  Auto-total: <span style={{ fontWeight: 700, color: gold }}>₹{(Number(form.guestCount) * Number(form.perPlateRate)).toLocaleString('en-IN')}</span>
                  <span style={{ marginLeft: 6 }}>· {form.guestCount} guests × ₹{Number(form.perPlateRate).toLocaleString('en-IN')}/plate</span>
                </div>
              )}
              <div>
                <label style={lbl}>Dietary Split</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[['vegCount','🟢 Veg'],['nonvegCount','🔴 Non-Veg'],['jainCount','🟡 Jain']].map(([key, dietLabel]) => (
                    <div key={key} style={{ flex: 1 }}>
                      <div style={{ fontSize: 10.5, color: '#9B7450', marginBottom: 3 }}>{dietLabel}</div>
                      <input style={inp()} type="number" min="0" value={form[key]} onChange={e => set(key, e.target.value)} placeholder="0" />
                    </div>
                  ))}
                </div>
                {(() => {
                  const dietTotal = Number(form.vegCount) + Number(form.nonvegCount) + Number(form.jainCount);
                  const guestTotal = Number(form.guestCount) || 0;
                  if (!dietTotal || !guestTotal) return null;
                  if (dietTotal > guestTotal) return <div style={{ fontSize: 11, color: '#DC2626', marginTop: 4 }}>⚠️ Split ({dietTotal}) exceeds guest count ({guestTotal})</div>;
                  if (dietTotal < guestTotal) return <div style={{ fontSize: 11, color: '#9B7450', marginTop: 4 }}>{guestTotal - dietTotal} guests unaccounted for</div>;
                  return <div style={{ fontSize: 11, color: '#16A34A', marginTop: 4 }}>✓ Dietary split accounts for all {guestTotal} guests</div>;
                })()}
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={lbl}>Menu — what's being served</label>
                  <button onClick={() => set('menuItems', [...(form.menuItems || []), ''])}
                    style={{ padding: '3px 10px', borderRadius: 7, border: 'none', background: `linear-gradient(135deg,${gold},${goldLt})`, color: '#fff', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                    + Add Dish
                  </button>
                </div>
                {(form.menuItems || []).length === 0 ? (
                  <div style={{ fontSize: 12, color: '#9B7450', fontStyle: 'italic' }}>e.g. Paneer Butter Masala, Dal Makhani, Biryani, Raita, Gulab Jamun</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(form.menuItems || []).map((item, i) => (
                      <div key={i} style={{ display: 'flex', gap: 6 }}>
                        <input value={item} onChange={e => set('menuItems', (form.menuItems || []).map((it, idx) => idx === i ? e.target.value : it))}
                          placeholder={`Dish ${i + 1}`} style={{ flex: 1, ...inp(), padding: '7px 10px', fontSize: 12.5 }} />
                        <button onClick={() => set('menuItems', (form.menuItems || []).filter((_, idx) => idx !== i))}
                          style={{ width: 28, height: 34, borderRadius: 7, border: '1px solid rgba(220,38,38,0.3)', background: 'transparent', color: '#DC2626', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>}

            {!useMilestones && (
              <div style={row}>
                <div style={half}>
                  <label style={lbl}>{isCaterer ? 'Total Amount (₹) — auto-filled above' : 'Total Amount (₹)'}</label>
                  <input style={inp()} type="number" min="0" value={form.amount} onChange={e => set('amount', e.target.value)} placeholder="0" />
                </div>
                <div style={half}>
                  <label style={lbl}>Paid So Far (₹)</label>
                  <input style={inp()} type="number" min="0" value={form.paidAmount} onChange={e => set('paidAmount', e.target.value)} placeholder="0" />
                </div>
              </div>
            )}
            {useMilestones && (
              <div style={{ padding: '8px 12px', borderRadius: 9, background: 'rgba(196,122,46,0.06)', border: '1px solid rgba(196,122,46,0.15)', fontSize: 12.5, color: '#9B7450' }}>
                Payment split across {form.milestones.length} milestone{form.milestones.length > 1 ? 's' : ''} · ₹{milestonePaid.toLocaleString('en-IN')} of ₹{milestoneTotal.toLocaleString('en-IN')} collected
              </div>
            )}

            {(effectiveTotal > 0) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 9, background: 'rgba(196,122,46,0.06)', border: '1px solid rgba(196,122,46,0.15)' }}>
                <span style={{ fontSize: 12, color: '#9B7450' }}>Payment:</span>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: PAY_COLOR[payStatus] }}>{payStatus}</span>
                <span style={{ fontSize: 11, color: '#9B7450' }}>(₹{effectivePaid.toLocaleString('en-IN')} / ₹{effectiveTotal.toLocaleString('en-IN')})</span>
              </div>
            )}

            <div>
              <label style={lbl}>Status</label>
              <div style={{ display: 'flex', gap: 6 }}>
                {STATUSES.map(s => {
                  const c = STATUS_COLOR[s];
                  const active = form.status === s;
                  return (
                    <button key={s} onClick={() => {
                        if (s === 'Cancelled' && form.status === 'Confirmed') {
                          if (!window.confirm('Cancel this confirmed booking?\n\nRepeated cancellations affect your account — rating drops, higher commission, or suspension on confirmed bookings (see Cancellation Policy). The client won\'t be notified automatically, so message them directly.')) return;
                        }
                        set('status', s);
                      }}
                      style={{ flex: 1, padding: '7px 4px', borderRadius: 9, fontSize: 12, fontWeight: 700, fontFamily: font, cursor: 'pointer', border: '1.5px solid', transition: 'all 0.15s',
                        borderColor: active ? c.dot : 'rgba(196,122,46,0.15)',
                        background: active ? c.bg : 'transparent',
                        color: active ? c.color : '#9B7450' }}>
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label style={lbl}>Notes (optional)</label>
              <textarea style={{ ...inp(), height: 72, resize: 'vertical' }} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Theme preference, venue, special requests…" />
            </div>
          </>

          {/* ── Payments ── */}
          <div style={{ borderTop: '1.5px solid rgba(196,122,46,0.12)', paddingTop: 16, marginTop: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: ink }}>Payment Milestones</div>
              <button onClick={addMilestone}
                style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: `linear-gradient(135deg,${gold},${goldLt})`, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                + Add Milestone
              </button>
            </div>

            {form.milestones.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#9B7450', fontSize: 13 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>💳</div>
                <div style={{ marginBottom: 4 }}>No milestones yet</div>
                <div style={{ fontSize: 12 }}>Split your payment into advance, pre-event, and final installments</div>
                <button onClick={addMilestone} style={{ marginTop: 12, padding: '7px 18px', borderRadius: 9, border: `1.5px solid ${gold}`, background: 'transparent', color: gold, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                  + Add First Milestone
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {form.milestones.map((m, i) => (
                  <div key={i} style={{ padding: '12px 14px', borderRadius: 12, border: `1.5px solid ${m.paid ? 'rgba(22,163,74,0.3)' : 'rgba(196,122,46,0.2)'}`, background: m.paid ? 'rgba(22,163,74,0.04)' : '#FFFCF5', position: 'relative' }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                      <select value={m.label} onChange={e => updateMilestone(i, 'label', e.target.value)}
                        style={{ flex: 1, ...inp(), padding: '7px 10px', fontSize: 12.5 }}>
                        {MILESTONE_LABELS.map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                      <input type="number" min="0" placeholder="Amount ₹" value={m.amount} onChange={e => updateMilestone(i, 'amount', e.target.value)}
                        style={{ width: 110, ...inp(), padding: '7px 10px', fontSize: 12.5 }} />
                      <button onClick={() => removeMilestone(i)}
                        style={{ width: 28, height: 32, borderRadius: 7, border: '1px solid rgba(220,38,38,0.3)', background: 'transparent', color: '#DC2626', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 120 }}>
                        <div style={{ fontSize: 10.5, color: '#9B7450', marginBottom: 3 }}>Due date</div>
                        <input type="date" value={m.dueDate} onChange={e => updateMilestone(i, 'dueDate', e.target.value)} style={{ width: '100%', ...inp(), padding: '6px 10px', fontSize: 12 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 16 }}>
                        <button onClick={() => updateMilestone(i, 'paid', !m.paid)}
                          style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 14px', borderRadius: 9, border: `1.5px solid ${m.paid ? '#16A34A' : 'rgba(196,122,46,0.3)'}`, background: m.paid ? 'rgba(22,163,74,0.1)' : 'transparent', color: m.paid ? '#16A34A' : '#9B7450', fontFamily: font, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s' }}>
                          <div style={{ width: 14, height: 14, borderRadius: '50%', background: m.paid ? '#16A34A' : 'transparent', border: `2px solid ${m.paid ? '#16A34A' : '#9B7450'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {m.paid && <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>}
                          </div>
                          {m.paid ? 'Received' : 'Mark Received'}
                        </button>
                        {m.paid && m.amount && (
                          <a href={`https://wa.me/91${(form.clientPhone||'').replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${form.clientName}, thank you for the ${m.label} payment of ₹${Number(m.amount).toLocaleString('en-IN')}! 🙏`)}`}
                            target="_blank" rel="noopener noreferrer"
                            style={{ fontSize: 11.5, color: '#25D366', fontWeight: 700, textDecoration: 'none' }}>
                            WhatsApp ✓
                          </a>
                        )}
                        {!m.paid && m.amount && form.clientPhone && (
                          <a href={`https://wa.me/91${(form.clientPhone||'').replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${form.clientName}, gentle reminder — ${m.label} of ₹${Number(m.amount).toLocaleString('en-IN')} is due${m.dueDate ? ` on ${new Date(m.dueDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}` : ''}. Please arrange at your earliest. Thank you! 🙏`)}`}
                            target="_blank" rel="noopener noreferrer"
                            style={{ fontSize: 11.5, color: '#D97706', fontWeight: 700, textDecoration: 'none' }}>
                            Remind
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                <div style={{ display: 'flex', gap: 16, padding: '10px 14px', borderRadius: 10, background: 'rgba(196,122,46,0.06)', border: '1px solid rgba(196,122,46,0.12)', fontSize: 13 }}>
                  <div><span style={{ color: '#9B7450' }}>Total: </span><strong>₹{milestoneTotal.toLocaleString('en-IN')}</strong></div>
                  <div><span style={{ color: '#9B7450' }}>Collected: </span><strong style={{ color: '#16A34A' }}>₹{milestonePaid.toLocaleString('en-IN')}</strong></div>
                  <div><span style={{ color: '#9B7450' }}>Pending: </span><strong style={{ color: '#D97706' }}>₹{(milestoneTotal - milestonePaid).toLocaleString('en-IN')}</strong></div>
                </div>
              </div>
            )}
          </div>

          {/* ── Expenses ── */}
          <div style={{ borderTop: '1.5px solid rgba(196,122,46,0.12)', paddingTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: ink }}>Event Expenses</div>
              <button onClick={addExpense}
                style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: '#DC2626', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                + Add Expense
              </button>
            </div>

            {form.expenses.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#9B7450', fontSize: 13 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>📦</div>
                <div style={{ marginBottom: 4 }}>No expenses yet</div>
                <div style={{ fontSize: 12 }}>Track materials, labour, transport and other costs to see your actual profit</div>
                <button onClick={addExpense} style={{ marginTop: 12, padding: '7px 18px', borderRadius: 9, border: '1.5px solid #DC2626', background: 'transparent', color: '#DC2626', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                  + Add First Expense
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {form.expenses.map((e, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select value={e.category} onChange={ev => updateExpense(i, 'category', ev.target.value)}
                      style={{ width: 110, ...inp(), padding: '7px 8px', fontSize: 12, flexShrink: 0 }}>
                      {EXPENSE_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input value={e.description} onChange={ev => updateExpense(i, 'description', ev.target.value)}
                      placeholder="Description" style={{ flex: 1, ...inp(), padding: '7px 10px', fontSize: 12.5 }} />
                    <input type="number" min="0" value={e.amount} onChange={ev => updateExpense(i, 'amount', ev.target.value)}
                      placeholder="₹" style={{ width: 90, ...inp(), padding: '7px 8px', fontSize: 12.5, flexShrink: 0 }} />
                    <button onClick={() => removeExpense(i)}
                      style={{ width: 28, height: 32, borderRadius: 7, border: '1px solid rgba(220,38,38,0.3)', background: 'transparent', color: '#DC2626', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
                  </div>
                ))}

                <div style={{ display: 'flex', gap: 12, padding: '12px 14px', borderRadius: 12, background: profit >= 0 ? 'rgba(22,163,74,0.06)' : 'rgba(220,38,38,0.06)', border: `1.5px solid ${profit >= 0 ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)'}`, marginTop: 4 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Revenue</div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: ink }}>₹{effectivePaid.toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ fontSize: 20, color: '#9B7450', alignSelf: 'center' }}>−</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Expenses</div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: '#DC2626' }}>₹{totalExpenses.toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ fontSize: 20, color: '#9B7450', alignSelf: 'center' }}>=</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Net Profit</div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: profit >= 0 ? '#16A34A' : '#DC2626' }}>₹{profit.toLocaleString('en-IN')}</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Crew ── */}
          <div style={{ borderTop: '1.5px solid rgba(196,122,46,0.12)', paddingTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: ink }}>Crew for this Gig</div>
                <div style={{ fontSize: 11.5, color: '#9B7450', marginTop: 2 }}>Who's coming with you — band members, techs, assistants</div>
              </div>
              <button onClick={addCrewMember}
                style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: '#7C3AED', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: font, flexShrink: 0 }}>
                + Add
              </button>
            </div>

            {(form.crew || []).length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 0', color: '#9B7450', fontSize: 13 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>👥</div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>No crew added yet</div>
                <div style={{ fontSize: 12 }}>Add band members, sound engineers, assistants or technicians coming to this gig</div>
                <button onClick={addCrewMember} style={{ marginTop: 12, padding: '7px 18px', borderRadius: 9, border: '1.5px solid #7C3AED', background: 'transparent', color: '#7C3AED', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: font }}>
                  + Add First Member
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(form.crew || []).map((c, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '10px 12px', borderRadius: 11, background: 'rgba(124,58,237,0.04)', border: '1px solid rgba(124,58,237,0.15)' }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(124,58,237,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>
                      {c.name ? c.name[0].toUpperCase() : '?'}
                    </div>
                    <input value={c.name} onChange={e => updateCrew(i, 'name', e.target.value)}
                      placeholder="Name" style={{ flex: 1, ...inp(), padding: '7px 10px', fontSize: 12.5 }} />
                    <select value={c.role} onChange={e => updateCrew(i, 'role', e.target.value)}
                      style={{ width: 130, ...inp(), padding: '7px 8px', fontSize: 12, flexShrink: 0 }}>
                      {CREW_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                    <button onClick={() => removeCrew(i)}
                      style={{ width: 28, height: 32, borderRadius: 7, border: '1px solid rgba(220,38,38,0.3)', background: 'transparent', color: '#DC2626', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
                  </div>
                ))}
                <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.12)', fontSize: 12.5, color: '#7C3AED', fontWeight: 600 }}>
                  {(form.crew || []).length} member{(form.crew || []).length !== 1 ? 's' : ''} on this gig
                </div>
              </div>
            )}
          </div>

          {/* ── Travel ── */}
          {(() => {
            const tr = form.travel || {};
            return <div style={{ borderTop: '1.5px solid rgba(196,122,46,0.12)', paddingTop: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: ink, marginBottom: 2 }}>Travel</div>
              <div style={{ fontSize: 12, color: '#9B7450', marginBottom: 14 }}>Venue, how you're getting there, stay details</div>

              <div>
                <label style={lbl}>Venue / Location</label>
                <input style={inp()} value={tr.venueAddress || ''} onChange={e => setTravel('venueAddress', e.target.value)}
                  placeholder="e.g. Taj Hotel, Aerocity, Delhi" />
              </div>

              <div>
                <label style={lbl}>Travel Mode</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {TRAVEL_MODES.map(m => (
                    <button key={m} onClick={() => setTravel('mode', m)}
                      style={{ padding: '5px 12px', borderRadius: 100, fontSize: 12, fontWeight: 600, fontFamily: font, cursor: 'pointer', border: '1.5px solid', transition: 'all 0.14s',
                        borderColor: tr.mode === m ? '#0891B2' : 'rgba(196,122,46,0.22)',
                        background: tr.mode === m ? '#0891B2' : 'transparent',
                        color: tr.mode === m ? '#fff' : '#9B7450' }}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>Departure Time</label>
                  <input type="time" style={inp()} value={tr.departureTime || ''} onChange={e => setTravel('departureTime', e.target.value)} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>Distance (approx)</label>
                  <input style={inp()} value={tr.distance || ''} onChange={e => setTravel('distance', e.target.value)}
                    placeholder="e.g. 45 km" />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 11, background: tr.hotelNeeded ? 'rgba(8,145,178,0.06)' : 'rgba(196,122,46,0.04)', border: `1.5px solid ${tr.hotelNeeded ? 'rgba(8,145,178,0.25)' : 'rgba(196,122,46,0.15)'}` }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: ink }}>Hotel / Stay needed?</div>
                  <div style={{ fontSize: 11.5, color: '#9B7450', marginTop: 1 }}>Out-of-city or late-night gig</div>
                </div>
                <button onClick={() => setTravel('hotelNeeded', !tr.hotelNeeded)}
                  style={{ width: 44, height: 24, borderRadius: 12, border: 'none', background: tr.hotelNeeded ? '#0891B2' : 'rgba(196,122,46,0.2)', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
                  <div style={{ position: 'absolute', top: 3, left: tr.hotelNeeded ? 23 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.18)' }} />
                </button>
              </div>

              {tr.hotelNeeded && (
                <div>
                  <label style={lbl}>Hotel Name / Address</label>
                  <input style={inp()} value={tr.hotelName || ''} onChange={e => setTravel('hotelName', e.target.value)}
                    placeholder="e.g. Lemon Tree, Gurugram" />
                </div>
              )}

              <div>
                <label style={lbl}>Travel Notes</label>
                <textarea style={{ ...inp(), height: 66, resize: 'vertical' }} value={tr.notes || ''} onChange={e => setTravel('notes', e.target.value)}
                  placeholder="Parking instructions, who's driving, client to arrange pickup…" />
              </div>
            </div>;
          })()}

          {/* ── Reminders ── */}
          <div style={{ borderTop: '1.5px solid rgba(196,122,46,0.12)', paddingTop: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: ink, marginBottom: 6 }}>Reminders</div>
            <div style={{ fontSize: 12, color: '#9B7450', marginBottom: 10, lineHeight: 1.5 }}>
              Get reminded before this {isEntertainment ? 'gig' : 'booking'}. Appears on your dashboard home.
            </div>

            {!form.eventDate && (
              <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(217,119,6,0.07)', border: '1.5px solid rgba(217,119,6,0.2)', fontSize: 12.5, color: '#92400E' }}>
                Set an event date above first — reminders are calculated from it.
              </div>
            )}

            {form.eventDate && (
              <>
                {/* Preset options */}
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6B3A1F', marginBottom: 8 }}>Quick options</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {REMINDER_PRESETS.map(preset => {
                      const reminderDate = new Date(form.eventDate);
                      reminderDate.setDate(reminderDate.getDate() - preset.days);
                      const alreadySet = (form.reminders||[]).some(r => r.days === preset.days);
                      const isPast = reminderDate < new Date() && preset.days > 0;
                      return (
                        <button key={preset.days} onClick={() => {
                          const current = form.reminders || [];
                          if (alreadySet) {
                            set('reminders', current.filter(r => r.days !== preset.days));
                          } else if (!isPast) {
                            set('reminders', [...current, { days: preset.days, label: preset.label, reminderDate: reminderDate.toISOString().split('T')[0] }]);
                          }
                        }}
                          disabled={isPast && !alreadySet}
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 14px', borderRadius: 11, border: `1.5px solid ${alreadySet ? '#2563EB' : 'rgba(196,122,46,0.2)'}`, background: alreadySet ? 'rgba(59,130,246,0.07)' : '#FFFCF5', cursor: isPast && !alreadySet ? 'default' : 'pointer', opacity: isPast && !alreadySet ? 0.45 : 1, fontFamily: font, transition: 'all 0.15s' }}>
                          <div style={{ textAlign: 'left' }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: alreadySet ? '#2563EB' : ink }}>{preset.label}</div>
                            <div style={{ fontSize: 11, color: '#9B7450', marginTop: 2 }}>
                              {isPast ? 'Date already passed' : reminderDate.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                            </div>
                          </div>
                          <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${alreadySet ? '#2563EB' : 'rgba(196,122,46,0.3)'}`, background: alreadySet ? '#2563EB' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {alreadySet && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom days input */}
                <div style={{ paddingTop: 14, borderTop: '1px solid rgba(196,122,46,0.1)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6B3A1F', marginBottom: 8 }}>Custom reminder</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="number" min="0" max="365" id="customReminderDays" placeholder="e.g. 10"
                      style={{ width: 90, padding: '9px 12px', borderRadius: 9, border: '1.5px solid rgba(196,122,46,0.25)', fontFamily: font, fontSize: 13.5, color: ink, outline: 'none', background: '#FFFCF5', boxSizing: 'border-box' }} />
                    <span style={{ fontSize: 13, color: '#9B7450' }}>days before the event</span>
                    <button onClick={() => {
                      const input = document.getElementById('customReminderDays');
                      const d = parseInt(input?.value, 10);
                      if (isNaN(d) || d < 0) return;
                      const reminderDate = new Date(form.eventDate);
                      reminderDate.setDate(reminderDate.getDate() - d);
                      const alreadySet = (form.reminders||[]).some(r => r.days === d);
                      if (!alreadySet) {
                        set('reminders', [...(form.reminders||[]), { days: d, label: `${d === 0 ? 'Day of event' : `${d} day${d===1?'':'s'} before`}`, reminderDate: reminderDate.toISOString().split('T')[0] }]);
                        if (input) input.value = '';
                      }
                    }} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: `linear-gradient(135deg,${gold},${goldLt})`, color: '#fff', fontFamily: font, fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}>
                      Add
                    </button>
                  </div>
                </div>

                {/* Active reminders summary */}
                {(form.reminders||[]).length > 0 && (
                  <div style={{ marginTop: 4, padding: '10px 14px', borderRadius: 11, background: 'rgba(59,130,246,0.06)', border: '1.5px solid rgba(59,130,246,0.15)' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: '#2563EB', marginBottom: 8 }}>{(form.reminders||[]).length} reminder{(form.reminders||[]).length===1?'':'s'} set</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {[...(form.reminders||[])].sort((a,b) => b.days-a.days).map((r, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, color: ink }}>
                          <span>🔔 {r.label} — {new Date(r.reminderDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                          <button onClick={() => set('reminders', (form.reminders||[]).filter((_,idx) => idx !== i))}
                            style={{ background: 'none', border: 'none', color: '#9B7450', cursor: 'pointer', fontSize: 15, padding: '0 4px', lineHeight: 1 }}>×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 22px 18px', borderTop: '1px solid rgba(196,122,46,0.1)', display: 'flex', gap: 10, flexShrink: 0 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '11px', borderRadius: 10, border: '1.5px solid rgba(196,122,46,0.25)', background: 'transparent', color: '#9B7450', fontFamily: font, fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button onClick={() => onSave(formToSave)} disabled={saving || !form.clientName.trim()}
            style={{ flex: 2, padding: '11px', borderRadius: 10, border: 'none', background: `linear-gradient(135deg,${gold},${goldLt})`, color: '#fff', fontFamily: font, fontSize: 13.5, fontWeight: 800, cursor: saving || !form.clientName.trim() ? 'default' : 'pointer', opacity: saving || !form.clientName.trim() ? 0.6 : 1, boxShadow: '0 3px 12px rgba(196,122,46,0.35)' }}>
            {saving ? 'Saving…' : initial ? 'Save Changes' : '+ Add Order'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Quote Modal ───────────────────────────────────────────────────────────────
const QUOTE_TYPE_ITEMS = {
  DJ: [
    { desc:'DJ Performance Fee', qty:1, rate:'' },
    { desc:'Sound System & Equipment', qty:1, rate:'' },
    { desc:'Lighting Setup', qty:1, rate:'' },
    { desc:'Travel & Setup Charges', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  'Emcee/Host': [
    { desc:'Event Hosting Fee (4 hrs)', qty:1, rate:'' },
    { desc:'Custom Script Writing', qty:1, rate:'' },
    { desc:'Crowd Engagement Games', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  Anchor: [
    { desc:'Event Anchoring Fee (4 hrs)', qty:1, rate:'' },
    { desc:'Bilingual Script Writing', qty:1, rate:'' },
    { desc:'Games & Activity Hosting', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  Photographer: [
    { desc:'Photography Coverage (Full Day)', qty:1, rate:'' },
    { desc:'Pre-Wedding / Pre-Event Shoot', qty:1, rate:'' },
    { desc:'Edited Photos Delivery', qty:1, rate:'' },
    { desc:'Photo Album / Prints', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
  ],
  Videographer: [
    { desc:'Videography Coverage (Full Day)', qty:1, rate:'' },
    { desc:'Cinematic Highlight Reel', qty:1, rate:'' },
    { desc:'Raw Footage Delivery', qty:1, rate:'' },
    { desc:'Drone Add-on', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
  ],
  Caterer: [
    { desc:'Veg Buffet (per plate)', qty:'', rate:'' },
    { desc:'Non-Veg Add-on (per plate)', qty:'', rate:'' },
    { desc:'Live Counters Setup', qty:1, rate:'' },
    { desc:'Service Staff', qty:'', rate:'' },
    { desc:'Crockery & Equipment Rental', qty:1, rate:'' },
  ],
  Decorator: [
    { desc:'Stage & Entrance Décor', qty:1, rate:'' },
    { desc:'Floral Centrepieces (per table)', qty:'', rate:'' },
    { desc:'Balloon Arch / Setup', qty:1, rate:'' },
    { desc:'Lighting Arrangement', qty:1, rate:'' },
    { desc:'Cleanup & Breakdown', qty:1, rate:'' },
  ],
  'Makeup Artist': [
    { desc:'Bridal Makeup (full)', qty:1, rate:'' },
    { desc:'Bridesmaid Makeup (each)', qty:'', rate:'' },
    { desc:'Hair Styling', qty:1, rate:'' },
    { desc:'Pre-Wedding Trial', qty:1, rate:'' },
    { desc:'Touch-Up Kit', qty:1, rate:'' },
  ],
  Band: [
    { desc:'Live Band Performance (2 hrs)', qty:1, rate:'' },
    { desc:'Soundcheck & Setup', qty:1, rate:'' },
    { desc:'Extra Set (30 min)', qty:'', rate:'' },
    { desc:'Equipment Transport', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  Choreographer: [
    { desc:'Group Choreography (per session)', qty:'', rate:'' },
    { desc:'Private Coaching (per session)', qty:'', rate:'' },
    { desc:'Flash Mob Coordination', qty:1, rate:'' },
    { desc:'Rehearsal Day', qty:1, rate:'' },
    { desc:'Costume Consultation', qty:1, rate:'' },
  ],
  Singer: [
    { desc:'Live Singing Performance', qty:1, rate:'' },
    { desc:'Sound System & Mic Setup', qty:1, rate:'' },
    { desc:'Song Customisation / Tribute', qty:'', rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  Musician: [
    { desc:'Live Music Performance', qty:1, rate:'' },
    { desc:'Instrument Setup', qty:1, rate:'' },
    { desc:'Sound System Coordination', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  'Stand-up Comedian': [
    { desc:'Comedy Set Fee (45 min)', qty:1, rate:'' },
    { desc:'Custom / Roast Set Writing', qty:1, rate:'' },
    { desc:'Sound System Coordination', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  Magician: [
    { desc:'Magic Show Fee (45 min)', qty:1, rate:'' },
    { desc:'Props & Setup', qty:1, rate:'' },
    { desc:'Extra Act Add-on', qty:'', rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
  Performer: [
    { desc:'Performance Fee', qty:1, rate:'' },
    { desc:'Sound System & Setup', qty:1, rate:'' },
    { desc:'Costume & Props', qty:1, rate:'' },
    { desc:'Travel & Logistics', qty:1, rate:'' },
    { desc:'Miscellaneous', qty:1, rate:'' },
  ],
};
const QUOTE_ITEMS_FALLBACK = [
  { desc:'Service Fee',      qty:1, rate:'' },
  { desc:'Setup Charge',     qty:1, rate:'' },
  { desc:'Materials Cost',   qty:1, rate:'' },
  { desc:'Travel Allowance', qty:1, rate:'' },
  { desc:'Miscellaneous',    qty:1, rate:'' },
];

function QuoteModal({ initial, onSave, onClose, serviceType = '' }) {
  const DEFAULT_ITEMS = initial?.items || QUOTE_TYPE_ITEMS[serviceType] || QUOTE_ITEMS_FALLBACK;
  const BLANK = { clientName:'', clientPhone:'', eventType:'', eventDate:'', items: DEFAULT_ITEMS, discount:'', notes:'', status:'Draft' };
  const [form, setForm] = useState(() => ({ ...BLANK, ...(initial||{}) }));
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setItem = (i, k, v) => setForm(f => ({ ...f, items: f.items.map((it, idx) => idx === i ? { ...it, [k]: v } : it) }));
  const addItem = () => setForm(f => ({ ...f, items: [...f.items, { desc:'', qty:1, rate:'' }] }));
  const removeItem = (i) => setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const subtotal = form.items.reduce((s, i) => s + (Number(i.qty)||1) * (Number(i.rate)||0), 0);
  const discount = Number(form.discount) || 0;
  const total = subtotal - discount;
  const inp = { width:'100%', padding:'8px 11px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' };
  const lbl = { display:'block', fontSize:11, fontWeight:700, color:'#6B3A1F', marginBottom:3 };
  return (
    <div style={{ position:'fixed', inset:0, zIndex:500, background:'rgba(28,9,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={onClose}>
      <div style={{ width:'100%', maxWidth:520, background:cream, borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.22)', fontFamily:font, maxHeight:'92vh', display:'flex', flexDirection:'column' }} onClick={e => e.stopPropagation()}>
        <div style={{ padding:'16px 20px 14px', borderBottom:'1px solid rgba(196,122,46,0.12)', display:'flex', justifyContent:'space-between', alignItems:'center', flexShrink:0 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:800, color:ink }}>New Quote / Estimate</div>
            <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>Share a price estimate with your client before booking</div>
          </div>
          <button onClick={onClose} style={{ width:28, height:28, borderRadius:'50%', background:'rgba(196,122,46,0.1)', border:'none', cursor:'pointer', fontSize:16, color:'#9B7450' }}>×</button>
        </div>
        <div style={{ overflowY:'auto', padding:'16px 20px', display:'flex', flexDirection:'column', gap:11, flex:1 }}>
          <div style={{ display:'flex', gap:10 }}>
            <div style={{ flex:1 }}><label style={lbl}>Client Name *</label><input style={inp} value={form.clientName} onChange={e => set('clientName', e.target.value)} placeholder="e.g. Rahul Gupta" autoFocus /></div>
            <div style={{ flex:1 }}><label style={lbl}>Phone</label><input style={inp} type="tel" value={form.clientPhone} onChange={e => set('clientPhone', e.target.value)} placeholder="10-digit" /></div>
          </div>
          <div style={{ display:'flex', gap:10 }}>
            <div style={{ flex:1 }}>
              <label style={lbl}>Event Type</label>
              <select style={inp} value={form.eventType} onChange={e => set('eventType', e.target.value)}>
                <option value="">Select</option>
                {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div style={{ flex:1 }}><label style={lbl}>Event Date</label><input style={inp} type="date" value={form.eventDate} onChange={e => set('eventDate', e.target.value)} /></div>
          </div>
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <label style={{ ...lbl, marginBottom:0 }}>Services / Line Items</label>
              <button onClick={addItem} style={{ padding:'4px 11px', borderRadius:7, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>+ Add Item</button>
            </div>
            <div style={{ border:'1.5px solid rgba(196,122,46,0.15)', borderRadius:10, overflow:'hidden' }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 52px 90px 26px', padding:'7px 10px', background:'rgba(196,122,46,0.05)', fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>
                <span>Description</span><span style={{ textAlign:'center' }}>Qty</span><span style={{ textAlign:'right' }}>Rate (₹)</span><span />
              </div>
              {form.items.map((it, i) => (
                <div key={i} style={{ display:'grid', gridTemplateColumns:'1fr 52px 90px 26px', gap:4, padding:'7px 10px', borderTop:'1px solid rgba(196,122,46,0.08)', alignItems:'center' }}>
                  <input value={it.desc} onChange={e => setItem(i,'desc',e.target.value)} placeholder={`Item ${i+1}`}
                    style={{ padding:'6px 8px', borderRadius:7, border:'1.5px solid rgba(196,122,46,0.2)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', background:'#FFFCF5', width:'100%', boxSizing:'border-box' }} />
                  <input type="number" min="1" value={it.qty} onChange={e => setItem(i,'qty',e.target.value)}
                    style={{ padding:'6px 4px', borderRadius:7, border:'1.5px solid rgba(196,122,46,0.2)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', background:'#FFFCF5', width:'100%', boxSizing:'border-box', textAlign:'center' }} />
                  <input type="number" min="0" value={it.rate} onChange={e => setItem(i,'rate',e.target.value)} placeholder="0"
                    style={{ padding:'6px 8px', borderRadius:7, border:'1.5px solid rgba(196,122,46,0.2)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', background:'#FFFCF5', width:'100%', boxSizing:'border-box', textAlign:'right' }} />
                  <button onClick={() => removeItem(i)} disabled={form.items.length === 1}
                    style={{ width:22, height:22, borderRadius:5, border:'1px solid rgba(220,38,38,0.2)', background:'transparent', color:'#DC2626', cursor:form.items.length===1?'default':'pointer', fontSize:13, display:'flex', alignItems:'center', justifyContent:'center', opacity:form.items.length===1?0.3:1 }}>×</button>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display:'flex', gap:10, alignItems:'flex-end' }}>
            <div style={{ flex:1 }}><label style={lbl}>Discount (₹)</label><input style={inp} type="number" min="0" value={form.discount} onChange={e => set('discount', e.target.value)} placeholder="0" /></div>
            <div style={{ flex:1, padding:'9px 14px', borderRadius:9, background:'rgba(196,122,46,0.07)', border:'1px solid rgba(196,122,46,0.15)', textAlign:'right' }}>
              <div style={{ fontSize:10, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Total Estimate</div>
              <div style={{ fontSize:20, fontWeight:800, color:gold }}>₹{total.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <div><label style={lbl}>Notes (optional)</label><textarea style={{ ...inp, height:60, resize:'vertical' }} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Payment terms, inclusions, validity, advance required…" /></div>
        </div>
        <div style={{ padding:'12px 20px 16px', borderTop:'1px solid rgba(196,122,46,0.1)', display:'flex', gap:8, flexShrink:0, flexWrap:'wrap' }}>
          <button onClick={onClose} style={{ padding:'10px 16px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.25)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:13, fontWeight:600, cursor:'pointer' }}>Cancel</button>
          <button onClick={() => generateQuote(form, '', serviceType)} disabled={!form.clientName.trim()}
            style={{ padding:'10px 14px', borderRadius:10, border:'1.5px solid rgba(124,58,237,0.3)', background:'rgba(124,58,237,0.08)', color:'#7C3AED', fontFamily:font, fontSize:13, fontWeight:700, cursor:form.clientName.trim()?'pointer':'default', opacity:form.clientName.trim()?1:0.5, display:'flex', alignItems:'center', gap:6 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            PDF
          </button>
          <button onClick={() => onSave(form)} disabled={!form.clientName.trim()}
            style={{ flex:1, padding:'10px', borderRadius:10, border:'none', background:form.clientName.trim()?`linear-gradient(135deg,${gold},${goldLt})`:'rgba(196,122,46,0.2)', color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:800, cursor:form.clientName.trim()?'pointer':'default', boxShadow:form.clientName.trim()?'0 3px 12px rgba(196,122,46,0.3)':'none' }}>
            Save Quote
          </button>
        </div>
      </div>
    </div>
  );
}

// ── View the quote/invoice already sent for a gig — read-only from here;
// revising it (which replaces it everywhere) only happens from inside the
// chat, same rule the plan settled on.
function ViewDocModal({ kind, doc, job, onClose, onOpenChat }) {
  const items = doc.items || [];
  const total = kind === 'quote'
    ? items.reduce((s, it) => s + (Number(it.qty) || 1) * (Number(it.rate) || 0), 0) - (Number(doc.discount) || 0)
    : Number(doc.total || 0);
  return (
    <div style={{ position:'fixed', inset:0, zIndex:500, background:'rgba(28,9,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={onClose}>
      <div style={{ width:'100%', maxWidth:440, background:cream, borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.22)', fontFamily:font, maxHeight:'88vh', display:'flex', flexDirection:'column' }} onClick={e => e.stopPropagation()}>
        <div style={{ padding:'16px 20px 14px', borderBottom:'1px solid rgba(196,122,46,0.12)', display:'flex', justifyContent:'space-between', alignItems:'center', flexShrink:0 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:800, color:ink }}>{kind === 'quote' ? 'Quote' : 'Invoice'} already sent</div>
            <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>To revise it, open the chat — it'll replace this one everywhere.</div>
          </div>
          <button onClick={onClose} style={{ width:28, height:28, borderRadius:'50%', background:'rgba(196,122,46,0.1)', border:'none', cursor:'pointer', fontSize:16, color:'#9B7450' }}>×</button>
        </div>
        <div style={{ overflowY:'auto', padding:'16px 20px', display:'flex', flexDirection:'column', gap:10, flex:1 }}>
          <div style={{ fontSize:14, fontWeight:700, color:ink }}>{doc.clientName}</div>
          {kind === 'invoice' && (
            <span style={{ alignSelf:'flex-start', fontSize:10.5, fontWeight:700, padding:'2px 8px', borderRadius:100, background:doc.status==='Paid'?'rgba(22,163,74,0.1)':'rgba(217,119,6,0.1)', color:doc.status==='Paid'?'#166534':'#92400E' }}>
              {doc.status === 'Paid' ? '✓ Paid' : 'Unpaid'}
            </span>
          )}
          <div style={{ border:'1.5px solid rgba(196,122,46,0.15)', borderRadius:10, overflow:'hidden' }}>
            {items.map((it, i) => (
              <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'8px 12px', borderTop:i>0?'1px solid rgba(196,122,46,0.08)':'none', fontSize:13, color:ink }}>
                <span>{it.desc || 'Item'}{Number(it.qty) > 1 ? ` ×${it.qty}` : ''}</span>
                <span style={{ fontWeight:700 }}>₹{((Number(it.qty)||1)*(Number(it.rate)||0)).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:14, fontWeight:800, color:ink, padding:'4px 2px' }}>
            <span>Total</span><span>₹{total.toLocaleString('en-IN')}</span>
          </div>
        </div>
        <div style={{ padding:'12px 20px 18px', borderTop:'1px solid rgba(196,122,46,0.1)', display:'flex', gap:10, flexShrink:0 }}>
          <button onClick={onClose} style={{ flex:1, padding:'11px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.25)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:13.5, fontWeight:600, cursor:'pointer' }}>Close</button>
          <button onClick={() => { onOpenChat(job); onClose(); }} disabled={!job.conversationId}
            style={{ flex:2, padding:'11px', borderRadius:10, border:'none', background:job.conversationId?`linear-gradient(135deg,${gold},${goldLt})`:'rgba(196,122,46,0.2)', color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:800, cursor:job.conversationId?'pointer':'default' }}>
            💬 Open Chat to Revise
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Send Quote / Send Invoice picker, from any Jobs row ────────────────────────
function GigDocModal({ kind, job, onClose, onSubmit, saving }) {
  const isTendr = job._source === 'Tendr Explore';
  const [clientName]  = useState(isTendr ? (job.customerName || '') : (job.clientName || ''));
  const [items, setItems] = useState([{ desc: '', qty: 1, rate: job.amount && kind === 'invoice' ? job.amount : '' }]);
  const setItem = (i, k, v) => setItems(its => its.map((it, idx) => idx === i ? { ...it, [k]: v } : it));
  const addItem = () => setItems(its => [...its, { desc: '', qty: 1, rate: '' }]);
  const removeItem = (i) => setItems(its => its.filter((_, idx) => idx !== i));
  const total = items.reduce((s, it) => s + (Number(it.qty) || 1) * (Number(it.rate) || 0), 0);
  const inp = { width:'100%', padding:'8px 11px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' };
  const noChat = !job.conversationId;
  return (
    <div style={{ position:'fixed', inset:0, zIndex:500, background:'rgba(28,9,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={onClose}>
      <div style={{ width:'100%', maxWidth:480, background:cream, borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.22)', fontFamily:font, maxHeight:'92vh', display:'flex', flexDirection:'column' }} onClick={e => e.stopPropagation()}>
        <div style={{ padding:'16px 20px 14px', borderBottom:'1px solid rgba(196,122,46,0.12)', display:'flex', justifyContent:'space-between', alignItems:'center', flexShrink:0 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:800, color:ink }}>{kind === 'quote' ? 'Send Quote' : 'Send Invoice'}</div>
            <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>To {clientName || 'this client'} — posts straight into your chat</div>
          </div>
          <button onClick={onClose} style={{ width:28, height:28, borderRadius:'50%', background:'rgba(196,122,46,0.1)', border:'none', cursor:'pointer', fontSize:16, color:'#9B7450' }}>×</button>
        </div>
        <div style={{ overflowY:'auto', padding:'16px 20px', display:'flex', flexDirection:'column', gap:11, flex:1 }}>
          {noChat && (
            <div style={{ fontSize:12, color:'#DC2626', background:'rgba(220,38,38,0.06)', border:'1px solid rgba(220,38,38,0.15)', borderRadius:8, padding:'8px 10px' }}>
              No chat thread is linked to this {job._source === 'Manual' ? 'manually-logged entry' : 'gig'} yet, so this will be saved but not sent anywhere. Open a conversation with this client first if you want it delivered.
            </div>
          )}
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <label style={{ fontSize:11, fontWeight:700, color:'#6B3A1F' }}>Line Items</label>
              <button onClick={addItem} style={{ padding:'4px 11px', borderRadius:7, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>+ Add Item</button>
            </div>
            <div style={{ border:'1.5px solid rgba(196,122,46,0.15)', borderRadius:10, overflow:'hidden' }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 52px 90px 26px', padding:'7px 10px', background:'rgba(196,122,46,0.05)', fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>
                <span>Description</span><span style={{ textAlign:'center' }}>Qty</span><span style={{ textAlign:'right' }}>Rate (₹)</span><span />
              </div>
              {items.map((it, i) => (
                <div key={i} style={{ display:'grid', gridTemplateColumns:'1fr 52px 90px 26px', gap:4, padding:'7px 10px', borderTop:'1px solid rgba(196,122,46,0.08)', alignItems:'center' }}>
                  <input value={it.desc} onChange={e => setItem(i,'desc',e.target.value)} placeholder={`Item ${i+1}`} style={{ ...inp, padding:'6px 8px', fontSize:12.5 }} />
                  <input type="number" min="1" value={it.qty} onChange={e => setItem(i,'qty',e.target.value)} style={{ ...inp, padding:'6px 4px', fontSize:12.5, textAlign:'center' }} />
                  <input type="number" min="0" value={it.rate} onChange={e => setItem(i,'rate',e.target.value)} placeholder="0" style={{ ...inp, padding:'6px 8px', fontSize:12.5, textAlign:'right' }} />
                  <button onClick={() => removeItem(i)} disabled={items.length === 1} style={{ width:22, height:22, borderRadius:5, border:'1px solid rgba(220,38,38,0.2)', background:'transparent', color:'#DC2626', cursor:items.length===1?'default':'pointer', fontSize:13, opacity:items.length===1?0.3:1 }}>×</button>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:14, fontWeight:800, color:ink, padding:'4px 2px' }}>
            <span>Total</span><span>₹{total.toLocaleString('en-IN')}</span>
          </div>
        </div>
        <div style={{ padding:'12px 20px 18px', borderTop:'1px solid rgba(196,122,46,0.1)', display:'flex', gap:10, flexShrink:0 }}>
          <button onClick={onClose} style={{ flex:1, padding:'11px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.25)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:13.5, fontWeight:600, cursor:'pointer' }}>Cancel</button>
          <button onClick={() => onSubmit({ clientName, items, total })} disabled={saving || !total}
            style={{ flex:2, padding:'11px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:800, cursor:saving||!total?'default':'pointer', opacity:saving||!total?0.6:1 }}>
            {saving ? 'Sending…' : kind === 'quote' ? 'Send Quote' : 'Send Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Booking card (Tendr) ───────────────────────────────────────────────────────
function BookingCard({ b, font: fnt, onDispute, vendorName: bVendorName }) {
  const sc = STATUS_COLOR[b.status] || STATUS_COLOR.Pending;
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tendr:bookingNotes') || '{}')[b._id||b.id] || ''; } catch { return ''; }
  });
  const [noteSaved, setNoteSaved] = useState(false);
  return (
    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid rgba(196,122,46,0.12)', overflow: 'hidden' }}>
      <div
        onClick={() => setExpanded(e => !e)}
        style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}
      >
        <div style={{ width: 38, height: 38, borderRadius: '50%', background: `linear-gradient(135deg,${gold},${goldLt})`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 15, flexShrink: 0 }}>
          {b.customerName?.charAt(0)?.toUpperCase() || '?'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, color: ink, fontSize: 14 }}>{b.customerName || 'Customer'}</span>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 100, background: sc.bg, color: sc.color }}>{b.status}</span>
          </div>
          <div style={{ fontSize: 12, color: '#9B7450', marginTop: 2, display: 'flex', flexWrap: 'wrap', gap: '2px 10px' }}>
            {b.eventType && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>)}{b.eventType}</span>}
            {b.eventDate && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>)}{new Date(b.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
            {b.guestCount && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>)}{b.guestCount}</span>}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {b.amount != null && <div style={{ fontWeight: 800, color: ink, fontSize: 15 }}>₹{b.amount.toLocaleString('en-IN')}</div>}
          <span style={{ fontSize: 13, color: '#9B7450' }}>{expanded ? '▲' : '▼'}</span>
        </div>
      </div>
      {expanded && (
        <div style={{ padding: '0 16px 14px', borderTop: '1px solid rgba(196,122,46,0.1)' }}>
          <div style={{ paddingTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {b.location && <span style={{ fontSize: 12, color: '#5a3a1a', background: 'rgba(196,122,46,0.07)', borderRadius: 8, padding: '3px 10px' }}>📍 {b.location}</span>}
            {b.customerPhone && <a href={`tel:${b.customerPhone}`} style={{ fontSize: 12, color: gold, background: 'rgba(196,122,46,0.07)', borderRadius: 8, padding: '3px 10px', textDecoration: 'none' }}>📞 {b.customerPhone}</a>}
            {b.serviceType && <span style={{ fontSize: 12, color: '#5a3a1a', background: 'rgba(196,122,46,0.07)', borderRadius: 8, padding: '3px 10px' }}>{b.serviceType}</span>}
          </div>
          {b.specialRequests && (
            <div style={{ fontSize: 12, color: '#5a3a1a', marginBottom: 10, background: 'rgba(196,122,46,0.04)', borderRadius: 8, padding: '8px 10px', lineHeight: 1.5 }}>
              <span style={{ fontWeight: 700, color: gold }}>Notes: </span>{b.specialRequests}
            </div>
          )}
          <div style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6B3A1F', marginBottom: 5 }}>Your notes</div>
            <textarea
              value={note}
              onChange={e => { setNote(e.target.value); setNoteSaved(false); }}
              rows={2}
              placeholder="Add private notes about this booking…"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid rgba(196,122,46,0.22)', fontSize: 12, fontFamily: fnt, resize: 'vertical', boxSizing: 'border-box', outline: 'none', color: ink }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap:'wrap' }}>
            <button
              onClick={() => {
                try { const stored = JSON.parse(localStorage.getItem('tendr:bookingNotes') || '{}'); stored[b._id||b.id] = note; localStorage.setItem('tendr:bookingNotes', JSON.stringify(stored)); setNoteSaved(true); } catch {}
              }}
              style={{ padding: '6px 16px', borderRadius: 8, border: 'none', background: gold, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: fnt }}
            >
              {noteSaved ? '✓ Saved' : 'Save Note'}
            </button>
            <button
              onClick={() => generateInvoice({ ...b, clientName: b.customerName, clientPhone: b.customerPhone }, bVendorName || '', b.serviceType || '')}
              style={{ padding:'6px 14px', borderRadius:8, border:'1.5px solid rgba(196,122,46,0.28)', background:'rgba(196,122,46,0.07)', color:'#7A4F1E', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:fnt }}>
              Invoice ↗
            </button>
            {onDispute && (
              <button onClick={() => onDispute(b)}
                style={{ padding:'6px 14px', borderRadius:8, border:'1.5px solid rgba(220,38,38,0.3)', background:'rgba(220,38,38,0.05)', color:'#DC2626', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:fnt }}>
                ⚑ Dispute
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Enquiry card — a chat with no price agreed yet, either source ──────────────
// Deliberately lighter than BookingCard/OutsideOrderCard: no edit/delete/status
// actions, since there's no real record behind it yet to act on — just enough
// to see who's asking and when, with the real date the pre-chat form captured.
function EnquiryCard({ e, font: fnt }) {
  return (
    <div style={{ background:'#fff', borderRadius:14, padding:'14px 16px', border:'1.5px dashed rgba(196,122,46,0.25)' }}>
      <div style={{ display:'flex', alignItems:'flex-start', gap:12 }}>
        <div style={{ width:38, height:38, borderRadius:10, background:'rgba(124,58,237,0.08)', display:'flex', alignItems:'center', justifyContent:'center', color:'#7C3AED', fontWeight:800, fontSize:15, flexShrink:0 }}>
          {(e.customerName || e.clientName || '?').charAt(0).toUpperCase()}
        </div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
            <span style={{ fontWeight:700, color:ink, fontSize:14 }}>{e.customerName || e.clientName}</span>
            <span style={{ fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:100, background:'rgba(124,58,237,0.1)', color:'#7C3AED' }}>Enquiry — no price agreed yet</span>
          </div>
          <div style={{ fontSize:12, color:'#9B7450', marginTop:2, display:'flex', flexWrap:'wrap', gap:'2px 10px' }}>
            {e.eventType && <span>{e.eventType}</span>}
            {e.eventDate && <span>{new Date(e.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>}
            {e.guestCount && <span>{e.guestCount} guests</span>}
            {e.customerPhone && <span>{e.customerPhone}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Uniform 5-action bar for any Jobs row, regardless of source ────────────────
// Tendr Explore / Profile Share / Manual all end up here with the same five
// actions — only what's actually meaningful for the row's current state is
// shown (a still-pending Request has nothing to invoice or mark paid yet).
const PAY_TAG_COLOR = { Unpaid: { bg:'rgba(220,38,38,0.08)', color:'#DC2626' }, Partial: { bg:'rgba(124,58,237,0.1)', color:'#7C3AED' }, Paid: { bg:'rgba(22,163,74,0.1)', color:'#16A34A' } };
function GigActionBar({ j, font: fnt, onOpenChat, onSendQuote, onSendInvoice, onRemindPayment, onMarkPaymentStatus, onConfirm }) {
  const isTendr = j._source === 'Tendr Explore';
  // A pending request from the Tendr marketplace (not yet a paid Booking)
  // needs an explicit confirm — same "blocks the calendar" contract as
  // confirming an Outside Tendr order already has.
  const needsConfirm = isTendr && j._type === 'request' && j.status === 'Pending';
  // A pending Request or a mere enquiry (either source) has no price/payment
  // yet — nothing to invoice, remind on, or mark paid until something's agreed.
  const isCommitted = j._type !== 'enquiry' && (!isTendr || j._type === 'booking');
  const payStatus = j.paymentStatus || 'Pending';
  const payTag = PAY_TAG_COLOR[payStatus] || PAY_TAG_COLOR.Unpaid;
  const btn = { padding:'5px 11px', borderRadius:8, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:fnt, fontSize:11.5, fontWeight:600, cursor:'pointer' };
  return (
    <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:6, paddingLeft:2 }}>
      {needsConfirm && (
        <button style={{ ...btn, border:'1.5px solid rgba(22,163,74,0.3)', background:'rgba(22,163,74,0.1)', color:'#15803D' }} onClick={() => onConfirm(j)}>✅ Confirm</button>
      )}
      <button style={{ ...btn, opacity:j.conversationId?1:0.4, cursor:j.conversationId?'pointer':'default' }} disabled={!j.conversationId} onClick={() => onOpenChat(j)}>💬 Open Chat</button>
      <button style={btn} onClick={() => onSendQuote(j)}>📋 Send Quote</button>
      {isCommitted && <button style={btn} onClick={() => onSendInvoice(j)}>🧾 Send Invoice</button>}
      {isCommitted && <button style={btn} onClick={() => onRemindPayment(j)}>🔔 Remind Payment</button>}
      {isCommitted && (
        <select value={payStatus === 'Pending' ? 'Unpaid' : payStatus} onChange={(e) => onMarkPaymentStatus(j, e.target.value)}
          style={{ padding:'5px 9px', borderRadius:8, border:'none', background:payTag.bg, color:payTag.color, fontFamily:fnt, fontSize:11.5, fontWeight:700, cursor:'pointer', outline:'none' }}>
          {['Unpaid','Partial','Paid'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      )}
    </div>
  );
}

// ── Outside order card ─────────────────────────────────────────────────────────
function OutsideOrderCard({ order, onEdit, onDelete, onStatus, onRequestPayment, vendorName, profileUrl, token: authToken, serviceType = '' }) {
  const sc = STATUS_COLOR[order.status] || STATUS_COLOR.Pending;
  const [menuOpen, setMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [contractModal, setContractModal] = useState(false);
  const [contractTerms, setContractTerms] = useState(order.contract?.terms || '');
  const [contractSaving, setContractSaving] = useState(false);
  const [contractCopied, setContractCopied] = useState(false);
  const [reviewCopied, setReviewCopied] = useState(false);
  const menuRef = useRef(null);

  const saveContractTerms = async () => {
    setContractSaving(true);
    try {
      await fetch(`${BASE}/vendors/outside-orders/${order._id}/contract`, {
        method: 'PATCH', headers: authHeaders(authToken), body: JSON.stringify({ terms: contractTerms }),
      });
      setContractModal(false);
    } catch {}
    setContractSaving(false);
  };

  const copyContractLink = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/contract/${order.contract?.token}`);
    setContractCopied(true); setTimeout(() => setContractCopied(false), 2000);
  };

  const copyReviewLink = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/rate/${order.reviewToken}`);
    setReviewCopied(true); setTimeout(() => setReviewCopied(false), 2000);
  };
  useEffect(() => {
    const h = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const milestones = order.milestones || [];
  const expenses = order.expenses || [];
  const milestonePaid = milestones.filter(m => m.paid).reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const milestoneTotal = milestones.reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const useMilestones = milestones.length > 0;
  const effectivePaid = useMilestones ? milestonePaid : (Number(order.paidAmount) || 0);
  const effectiveTotal = useMilestones ? milestoneTotal : (Number(order.amount) || 0);
  const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const cardProfit = effectivePaid - totalExpenses;
  const crew = order.crew || [];
  const travel = order.travel || {};
  const hasTravelInfo = !!(travel.venueAddress || travel.mode || travel.departureTime);
  const hasPerformanceDetails = !!(order.startTime || order.endTime || (order.equipment?.filter(Boolean).length > 0));
  const hasDetails = milestones.length > 0 || expenses.length > 0 || hasPerformanceDetails || crew.length > 0 || hasTravelInfo;

  return (
    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid rgba(196,122,46,0.12)', overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          {/* Source badge */}
          <div style={{ width: 38, height: 38, borderRadius: 10, background: order.source === 'Tendr Profile' ? 'rgba(196,122,46,0.15)' : 'rgba(196,122,46,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: order.source === 'Tendr Profile' ? '#C47A2E' : '#9B7450', flexShrink: 0, border: order.source === 'Tendr Profile' ? '1.5px solid rgba(196,122,46,0.3)' : 'none' }}>
            {SOURCE_ICON[order.source] || dsic(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)}
          </div>

          {/* Info */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, color: ink, fontSize: 14 }}>{order.clientName}</span>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 100, background: sc.bg, color: sc.color }}>{order.status}</span>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 100, background: order.source === 'Tendr Profile' ? 'rgba(196,122,46,0.12)' : 'rgba(196,122,46,0.08)', color: order.source === 'Tendr Profile' ? '#C47A2E' : '#9B7450', border: order.source === 'Tendr Profile' ? '1px solid rgba(196,122,46,0.25)' : 'none' }}>{order.source === 'Tendr Profile' ? '🔗 Tendr Profile' : order.source}</span>
            </div>
            <div style={{ fontSize: 12, color: '#9B7450', marginTop: 3, display: 'flex', flexWrap: 'wrap', gap: '2px 12px' }}>
              {order.clientPhone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.29 6.29l.91-.91a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></>)}{order.clientPhone}</span>}
              {order.eventType   && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>)}{order.eventType}</span>}
              {order.eventDate   && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>)}{new Date(order.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
              {order.guestCount  && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{dsic(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>)}{order.guestCount} guests{order.perPlateRate ? ` · ₹${Number(order.perPlateRate).toLocaleString('en-IN')}/plate` : ''}</span>}
              {(order.vegCount || order.nonvegCount || order.jainCount) && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{order.vegCount ? `🟢${order.vegCount}` : ''}{order.nonvegCount ? ` 🔴${order.nonvegCount}` : ''}{order.jainCount ? ` 🟡${order.jainCount}` : ''}</span>}
            </div>
            {/* Cancellation reason — only set once a reason was actually given */}
            {order.status === 'Cancelled' && order.cancellation?.reason && (
              <div style={{ marginTop: 5, fontSize: 11.5, color: '#991B1B', background: 'rgba(220,38,38,0.06)', borderRadius: 8, padding: '4px 9px', display: 'inline-block' }}>
                ✕ {order.cancellation.reason}{order.cancellation.refundAmount > 0 ? ` — ₹${order.cancellation.refundAmount.toLocaleString('en-IN')} refunded` : ''}
              </div>
            )}
            {/* Contract signed badge */}
            {order.contract?.terms && (
              <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: order.contract.signedByClient ? '#16A34A' : '#D97706', background: order.contract.signedByClient ? 'rgba(22,163,74,0.08)' : 'rgba(217,119,6,0.08)', padding: '2px 8px', borderRadius: 100 }}>
                {order.contract.signedByClient ? '✅ Contract Signed' : '📋 Contract Pending'}
              </div>
            )}
            {/* Client star rating */}
            {order.clientRating > 0 && (
              <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                {'★'.repeat(order.clientRating)}{'☆'.repeat(5 - order.clientRating)}
                <span style={{ color: '#9B7450', fontWeight: 600 }}>from client</span>
              </div>
            )}
            {order.notes && <div style={{ fontSize: 12, color: '#9B7450', marginTop: 4, fontStyle: 'italic' }}>"{order.notes}"</div>}
          </div>

          {/* Amount + menu */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
            {effectiveTotal > 0 && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, color: ink, fontSize: 15 }}>₹{effectiveTotal.toLocaleString('en-IN')}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: effectivePaid >= effectiveTotal ? '#16A34A' : effectivePaid > 0 ? '#D97706' : '#9B7450' }}>
                  {effectivePaid >= effectiveTotal ? 'Paid' : effectivePaid > 0 ? 'Partial' : 'Pending'}
                </div>
                {effectivePaid > 0 && effectivePaid < effectiveTotal && (
                  <div style={{ fontSize: 10, color: '#9B7450' }}>₹{effectivePaid.toLocaleString('en-IN')} paid</div>
                )}
                {totalExpenses > 0 && (
                  <div style={{ fontSize: 10, fontWeight: 700, color: cardProfit >= 0 ? '#16A34A' : '#DC2626', marginTop: 2 }}>
                    Net ₹{Math.abs(cardProfit).toLocaleString('en-IN')}{cardProfit < 0 ? ' loss' : ' profit'}
                  </div>
                )}
              </div>
            )}
            {/* Kebab menu */}
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button onClick={() => setMenuOpen(m => !m)}
                style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid rgba(196,122,46,0.2)', background: 'transparent', cursor: 'pointer', fontSize: 16, color: '#9B7450', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>⋮</button>
              {menuOpen && (
                <div style={{ position: 'absolute', top: 32, right: 0, background: '#fff', borderRadius: 12, boxShadow: '0 8px 28px rgba(0,0,0,0.14)', border: '1px solid rgba(196,122,46,0.15)', zIndex: 50, minWidth: 160, padding: '6px 0', fontFamily: font }}>
                  <button onClick={() => { onEdit(order); setMenuOpen(false); }}
                    style={{ width: '100%', padding: '8px 16px', border: 'none', background: 'none', textAlign: 'left', fontSize: 13, fontWeight: 600, color: ink, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>Edit</button>
                  {STATUSES.filter(s => s !== order.status).map(s => (
                    <button key={s} onClick={() => {
                      if (s === 'Cancelled') {
                        const reason = window.prompt(`Why is this gig being cancelled?\n\n(This is kept on record — it's the only cancellation-reason tracking outside/manual gigs have today.)`, '');
                        if (reason === null) return; // backed out, don't cancel
                        const pending = Math.max(0, (order.amount || 0) - (order.paidAmount || 0));
                        const alreadyPaid = order.paidAmount || 0;
                        let refundAmount = 0;
                        if (alreadyPaid > 0) {
                          const r = window.prompt(`Already collected ₹${alreadyPaid.toLocaleString('en-IN')}. How much of that is being refunded? (0 if none)`, '0');
                          if (r !== null) refundAmount = Number(r) || 0;
                        }
                        onStatus(order._id, s, { cancellationReason: reason.trim() || 'No reason given', refundAmount });
                      } else {
                        onStatus(order._id, s);
                      }
                      setMenuOpen(false);
                    }}
                      style={{ width: '100%', padding: '8px 16px', border: 'none', background: 'none', textAlign: 'left', fontSize: 13, fontWeight: 600, color: STATUS_COLOR[s].color, cursor: 'pointer' }}>
                      → Mark {s}
                    </button>
                  ))}
                  <div style={{ borderTop: '1px solid rgba(196,122,46,0.1)', margin: '4px 0' }} />
                  <button onClick={() => { generateInvoice(order, vendorName || '', serviceType); setMenuOpen(false); }}
                    style={{ width: '100%', padding: '8px 16px', border: 'none', background: 'none', textAlign: 'left', fontSize: 13, fontWeight: 600, color: gold, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                    Invoice
                  </button>
                  {onRequestPayment && (() => {
                    const pendingAmt = effectiveTotal - effectivePaid;
                    return pendingAmt > 0 ? (
                      <button onClick={() => { onRequestPayment({ order, pendingAmt }); setMenuOpen(false); }}
                        style={{ width: '100%', padding: '8px 16px', border: 'none', background: 'none', textAlign: 'left', fontSize: 13, fontWeight: 600, color: '#7C3AED', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                        Request Payment (₹{pendingAmt.toLocaleString('en-IN')})
                      </button>
                    ) : null;
                  })()}
                  <div style={{ borderTop: '1px solid rgba(196,122,46,0.1)', margin: '4px 0' }} />
                  <button onClick={() => { setContractModal(true); setMenuOpen(false); }}
                    style={{ width:'100%', padding:'8px 16px', border:'none', background:'none', textAlign:'left', fontSize:13, fontWeight:600, color:'#7C3AED', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                    {order.contract?.terms ? 'Edit Contract' : 'Create Contract'}
                  </button>
                  {order.contract?.terms && (
                    <button onClick={() => { copyContractLink(); setMenuOpen(false); }}
                      style={{ width:'100%', padding:'8px 16px', border:'none', background:'none', textAlign:'left', fontSize:13, fontWeight:600, color:'#7C3AED', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                      {contractCopied ? '✓ Link Copied!' : 'Share Contract Link'}
                    </button>
                  )}
                  {order.status === 'Completed' && order.reviewToken && (
                    <button onClick={() => { copyReviewLink(); setMenuOpen(false); }}
                      style={{ width:'100%', padding:'8px 16px', border:'none', background:'none', textAlign:'left', fontSize:13, fontWeight:600, color:'#128C7E', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                      {reviewCopied ? '✓ Copied!' : 'Copy Review Link'}
                    </button>
                  )}
                  <button onClick={() => { onDelete(order._id); setMenuOpen(false); }}
                    style={{ width: '100%', padding: '8px 16px', border: 'none', background: 'none', textAlign: 'left', fontSize: 13, fontWeight: 600, color: '#DC2626', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>Delete</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expand toggle */}
        {hasDetails && (
          <button onClick={() => setExpanded(e => !e)}
            style={{ marginTop: 10, width: '100%', padding: '6px', borderRadius: 8, border: '1px dashed rgba(196,122,46,0.25)', background: 'transparent', color: '#9B7450', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: font, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            {expanded ? '▲ Hide details' : `▼ Show ${[milestones.length > 0 && `${milestones.length} payment${milestones.length > 1 ? 's' : ''}`, expenses.length > 0 && `${expenses.length} expense${expenses.length > 1 ? 's' : ''}`, crew.length > 0 && `${crew.length} crew`, hasTravelInfo && 'travel'].filter(Boolean).join(' · ') || 'details'}`}
          </button>
        )}

        {/* Request Review — shown for completed orders with a phone + reviewToken */}
        {order.status === 'Completed' && order.clientPhone && order.reviewToken && (
          <a href={`https://wa.me/91${order.clientPhone.replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${order.clientName||'there'}, thank you for having me at your ${order.eventType||'event'}! 🎉 A quick review would mean a lot to me 🙏\n\n${window.location.origin}/rate/${order.reviewToken}`)}`}
            target="_blank" rel="noopener noreferrer"
            style={{ marginTop:10, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', borderRadius:9, background:'rgba(37,211,102,0.07)', border:'1.5px solid rgba(37,211,102,0.22)', color:'#128C7E', fontSize:12.5, fontWeight:700, textDecoration:'none', fontFamily:font }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            {order.clientRating ? `★${order.clientRating} — Request another review` : 'Request a Review via WhatsApp'}
          </a>
        )}
      </div>

      {/* Expanded panel */}
      {expanded && hasDetails && (
        <div style={{ borderTop: '1px solid rgba(196,122,46,0.1)', padding: '14px 16px', background: 'rgba(255,252,245,0.6)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Milestones */}
          {milestones.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Payment Schedule</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {milestones.map((m, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', borderRadius: 9, background: m.paid ? 'rgba(22,163,74,0.06)' : '#fff', border: `1px solid ${m.paid ? 'rgba(22,163,74,0.2)' : 'rgba(196,122,46,0.12)'}` }}>
                    <div style={{ width: 16, height: 16, borderRadius: '50%', background: m.paid ? '#16A34A' : 'transparent', border: `2px solid ${m.paid ? '#16A34A' : '#D97706'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {m.paid && <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>}
                    </div>
                    <span style={{ flex: 1, fontSize: 12.5, fontWeight: 600, color: ink }}>{m.label}</span>
                    {m.dueDate && <span style={{ fontSize: 11, color: '#9B7450' }}>{new Date(m.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                    <span style={{ fontSize: 13, fontWeight: 700, color: m.paid ? '#16A34A' : ink }}>₹{Number(m.amount || 0).toLocaleString('en-IN')}</span>
                    <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 100, background: m.paid ? 'rgba(22,163,74,0.1)' : 'rgba(217,119,6,0.1)', color: m.paid ? '#16A34A' : '#D97706' }}>{m.paid ? 'Received' : 'Pending'}</span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', fontSize: 12, color: '#9B7450' }}>
                  <span>Total ₹{milestoneTotal.toLocaleString('en-IN')}</span>
                  <span style={{ color: '#16A34A', fontWeight: 700 }}>₹{milestonePaid.toLocaleString('en-IN')} collected</span>
                  {milestoneTotal > milestonePaid && <span style={{ color: '#D97706', fontWeight: 700 }}>₹{(milestoneTotal - milestonePaid).toLocaleString('en-IN')} pending</span>}
                </div>
              </div>
            </div>
          )}

          {/* Expenses */}
          {expenses.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Expenses</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {expenses.map((e, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px', borderRadius: 8, background: '#fff', border: '1px solid rgba(220,38,38,0.1)' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 7px', borderRadius: 100, background: 'rgba(220,38,38,0.08)', color: '#DC2626' }}>{e.category}</span>
                    <span style={{ flex: 1, fontSize: 12.5, color: ink }}>{e.description || '—'}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#DC2626' }}>₹{Number(e.amount || 0).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Performance details */}
          {hasPerformanceDetails && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Performance Details</div>
              {(order.startTime || order.endTime) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px', borderRadius: 9, background: '#fff', border: '1px solid rgba(196,122,46,0.12)', marginBottom: 6 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9B7450" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  <span style={{ fontSize: 12.5, color: ink, fontWeight: 600 }}>
                    {order.startTime}{order.endTime ? ` – ${order.endTime}` : ''}
                  </span>
                </div>
              )}
              {order.equipment?.filter(Boolean).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {order.equipment.filter(Boolean).map((it, i) => (
                    <span key={i} style={{ fontSize: 12, padding: '3px 9px', borderRadius: 100, background: 'rgba(196,122,46,0.08)', color: gold, fontWeight: 600 }}>{it}</span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Crew */}
          {crew.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Crew ({crew.length})</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {crew.map((c, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '4px 10px', borderRadius: 100, background: 'rgba(124,58,237,0.08)', color: '#7C3AED', fontWeight: 600 }}>
                    <span style={{ width: 18, height: 18, borderRadius: '50%', background: '#7C3AED', color: '#fff', fontSize: 10, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{c.name?.[0]?.toUpperCase() || '?'}</span>
                    {c.name || 'Member'} {c.role ? `· ${c.role}` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Travel */}
          {hasTravelInfo && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Travel</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {travel.venueAddress && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: ink }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9B7450" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    {travel.venueAddress}
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {travel.mode && <span style={{ fontSize: 12, padding: '3px 9px', borderRadius: 100, background: 'rgba(8,145,178,0.08)', color: '#0891B2', fontWeight: 600 }}>{travel.mode}</span>}
                  {travel.departureTime && <span style={{ fontSize: 12, padding: '3px 9px', borderRadius: 100, background: 'rgba(196,122,46,0.08)', color: gold, fontWeight: 600 }}>Depart {travel.departureTime}</span>}
                  {travel.distance && <span style={{ fontSize: 12, padding: '3px 9px', borderRadius: 100, background: 'rgba(22,163,74,0.08)', color: '#16A34A', fontWeight: 600 }}>{travel.distance}</span>}
                  {travel.hotelNeeded && <span style={{ fontSize: 12, padding: '3px 9px', borderRadius: 100, background: 'rgba(124,58,237,0.08)', color: '#7C3AED', fontWeight: 600 }}>🏨 {travel.hotelName || 'Hotel needed'}</span>}
                </div>
                {travel.notes && <div style={{ fontSize: 12, color: '#9B7450', fontStyle: 'italic', paddingLeft: 2 }}>"{travel.notes}"</div>}
              </div>
            </div>
          )}

          {/* Profit summary */}
          {(expenses.length > 0 || milestones.length > 0) && (
            <div style={{ display: 'flex', gap: 10, padding: '10px 14px', borderRadius: 12, background: cardProfit >= 0 ? 'rgba(22,163,74,0.07)' : 'rgba(220,38,38,0.07)', border: `1.5px solid ${cardProfit >= 0 ? 'rgba(22,163,74,0.25)' : 'rgba(220,38,38,0.25)'}` }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Collected</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#16A34A' }}>₹{effectivePaid.toLocaleString('en-IN')}</div>
              </div>
              {expenses.length > 0 && <>
                <div style={{ fontSize: 18, color: '#9B7450', alignSelf: 'center' }}>−</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Expenses</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#DC2626' }}>₹{totalExpenses.toLocaleString('en-IN')}</div>
                </div>
                <div style={{ fontSize: 18, color: '#9B7450', alignSelf: 'center' }}>=</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Net Profit</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: cardProfit >= 0 ? '#16A34A' : '#DC2626' }}>₹{cardProfit.toLocaleString('en-IN')}</div>
                </div>
              </>}
              <button onClick={() => generateInvoice(order, vendorName || '', serviceType)}
                style={{ alignSelf: 'center', padding: '7px 14px', borderRadius: 9, border: `1.5px solid ${gold}`, background: 'transparent', color: gold, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: font, whiteSpace: 'nowrap', flexShrink: 0 }}>
                Invoice ↗
              </button>
            </div>
          )}
        </div>
      )}

      {/* Contract modal */}
      {contractModal && (
        <div onClick={() => setContractModal(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.45)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}>
          <div onClick={e => e.stopPropagation()} style={{ background:'#fff', borderRadius:20, width:'100%', maxWidth:480, padding:'24px 20px', boxShadow:'0 20px 60px rgba(0,0,0,0.2)', fontFamily:font }}>
            <div style={{ fontSize:16, fontWeight:800, color:ink, marginBottom:4 }}>
              {order.contract?.terms ? 'Edit Contract Terms' : 'Create Contract'}
            </div>
            <div style={{ fontSize:12, color:'#9B7450', marginBottom:16 }}>
              {order.clientName} · {order.eventType || 'Event'}
              {order.contract?.signedByClient && <span style={{ marginLeft:8, color:'#16A34A', fontWeight:700 }}>✅ Signed</span>}
            </div>
            <textarea
              value={contractTerms}
              onChange={e => setContractTerms(e.target.value)}
              placeholder={`e.g.\n• 50% advance required to confirm booking\n• Artist to arrive 30 min before event\n• Cancellation within 48 hrs forfeits advance\n• Sound system to be arranged by client`}
              rows={8}
              style={{ width:'100%', padding:'12px 14px', borderRadius:12, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13.5, color:ink, outline:'none', background:'#FFFCF5', resize:'vertical', boxSizing:'border-box', lineHeight:1.6 }}
            />
            <div style={{ display:'flex', gap:10, marginTop:14, flexWrap:'wrap' }}>
              {order.contract?.terms && (
                <button onClick={copyContractLink} style={{ flex:1, padding:'11px', borderRadius:11, border:`1.5px solid #7C3AED`, background:'rgba(124,58,237,0.05)', color:'#7C3AED', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:font }}>
                  {contractCopied ? '✓ Copied!' : '🔗 Copy Client Link'}
                </button>
              )}
              <button onClick={saveContractTerms} disabled={contractSaving}
                style={{ flex:1, padding:'11px', borderRadius:11, border:'none', background:contractSaving ? 'rgba(196,122,46,0.4)' : `linear-gradient(135deg,${gold},#CCAB4A)`, color:'#fff', fontSize:13, fontWeight:700, cursor: contractSaving ? 'wait' : 'pointer', fontFamily:font }}>
                {contractSaving ? 'Saving…' : 'Save & Close'}
              </button>
            </div>
            <div style={{ marginTop:12, fontSize:11.5, color:'#9B7450', lineHeight:1.6 }}>
              After saving, share the contract link with your client via WhatsApp. They can read the terms and tap "I Agree" to confirm.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Revenue Trend Chart ───────────────────────────────────────────────────────
function RevenueChart({ orders }) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { label: d.toLocaleDateString('en-IN', { month: 'short' }), year: d.getFullYear(), month: d.getMonth(), revenue: 0, collected: 0 };
  });
  orders.forEach(o => {
    const d = new Date(o.createdAt || o.eventDate);
    if (isNaN(d)) return;
    const m = months.find(m => m.month === d.getMonth() && m.year === d.getFullYear());
    if (m) { m.revenue += o.amount || 0; m.collected += o.paidAmount || 0; }
  });
  const maxVal = Math.max(...months.map(m => m.revenue), 1);
  return (
    <div style={{ background: '#fff', borderRadius: 18, padding: '18px 20px', border: '1px solid rgba(196,122,46,0.12)', boxShadow: '0 2px 12px rgba(196,122,46,0.06)', marginTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: ink }}>Revenue Trend <span style={{ fontSize: 12, fontWeight: 500, color: '#9B7450' }}>(last 6 months)</span></div>
        <div style={{ display: 'flex', gap: 14 }}>
          {[['#C47A2E', 'Billed'], ['#16A34A', 'Collected']].map(([c, l]) => (
            <span key={l} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#9B7450' }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: c, display: 'inline-block' }} />{l}
            </span>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', height: 110, paddingTop: 20 }}>
        {months.map(m => {
          const rh = Math.max(Math.round((m.revenue / maxVal) * 86), 0);
          const ch = Math.max(Math.round((m.collected / maxVal) * 86), 0);
          return (
            <div key={m.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, height: '100%' }}>
              <div style={{ flex: 1, width: '100%', display: 'flex', alignItems: 'flex-end', gap: 3, justifyContent: 'center', position: 'relative' }}>
                <div style={{ width: '38%', background: '#C47A2E', borderRadius: '4px 4px 0 0', height: `${rh}%`, minHeight: m.revenue > 0 ? 3 : 0, opacity: 0.85, position: 'relative' }}>
                  {m.revenue > 0 && <span style={{ position: 'absolute', top: -16, left: '50%', transform: 'translateX(-50%)', fontSize: 9, fontWeight: 700, color: '#C47A2E', whiteSpace: 'nowrap' }}>{m.revenue >= 1000 ? `${(m.revenue / 1000).toFixed(0)}k` : m.revenue}</span>}
                </div>
                <div style={{ width: '38%', background: '#16A34A', borderRadius: '4px 4px 0 0', height: `${ch}%`, minHeight: m.collected > 0 ? 3 : 0, opacity: 0.75 }} />
              </div>
              <div style={{ fontSize: 9.5, color: '#9B7450', fontWeight: 600, fontFamily: font }}>{m.label}</div>
            </div>
          );
        })}
      </div>
      {months.every(m => m.revenue === 0) && (
        <div style={{ textAlign: 'center', fontSize: 12, color: '#9B7450', marginTop: 8 }}>Add outside orders to see your revenue trend</div>
      )}
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────────
// ── Translations ───────────────────────────────────────────────────────────────
const T = {
  en: {
    navHome:'Home', navWork:'My Work', navGigs:'My Gigs', navShows:'My Shows',
    navEarnings:'Earnings', navStats:'Stats', navPage:'My Page', navAvail:'Avail.',
    navChats:'Chats', navEditProfile:'Edit Profile', navSignOut:'Sign Out',
    addGig:'Add Gig', addShow:'Add Show', newQuote:'+ New Quote', addItem:'+ Add Item', copyLink:'Copy Link', copyDirectLink:'Copy Direct Link', directLinkCopied:'Direct link copied!',
    navClients:'Clients', crmTitle:'My Clients', crmEmpty:'No clients yet — your outside bookings will appear here.', crmRepeat:'Repeat', crmTotal:'Total', crmPaid:'Paid', crmPending:'Pending', crmLastEvent:'Last event', crmBookings:'bookings',
    greetMorning:'Good morning', greetAfternoon:'Good afternoon', greetEvening:'Good evening',
    noGigsMonth:'No {t} logged yet this month',
    gigsMonth:'{n} {t} this month · ₹{a} logged',
    milestone:'events served — a real milestone!',
    milestoneShare:'Share this achievement on your social media or WhatsApp status.',
    reminders:'reminder', remindersFor:'for you',
    conflictTitle:'Time slot conflict', conflictMsg:'gig{s} overlap on the same date and time.',
    callClient:'Call Client', viewDetails:'View Details →', logGig:'Log a',
    logGigSub:'Tap to track a booking from WhatsApp, referral or walk-in',
    collectPayment:'Collect payment', viewAll:'View all', sendReminder:'Send reminder',
    view:'View', balance:'Balance',
    pending:'Pending', confirmed:'Confirmed', completed:'Completed', cancelled:'Cancelled',
    paid:'Paid', partial:'Partial',
    tendrGigs:'Tendr Gigs', outsideGigs:'Outside Gigs', quotes:'Quotes',
    allF:'All', searchPlaceholder:'Search by name or event…',
    totalRevenue:'Total Revenue', collected:'Collected', outstanding:'Outstanding',
    statsTitle:'Performance Stats', totalGigsL:'Total Gigs', completedGigsL:'Completed',
    avgGigValue:'Avg. Gig Value', collectionRate:'Collection Rate',
    repeatClients:'Repeat Clients', netProfit:'Net Profit',
    bookingSources:'Booking Sources', eventTypes:'Event Types', monthlyActivity:'Monthly Activity',
    topClients:'Top Clients', comingSoon:'Coming soon',
    quickTips:'Quick Tips', today:'Today', happeningToday:'HAPPENING TODAY', tomorrowLabel:'TOMORROW',
    profileLinkCopied:'Profile link copied!',
    langToggle:'हिंदी',
    gigConflict:'gig',
  },
  hi: {
    navHome:'होम', navWork:'मेरे काम', navGigs:'मेरे गिग', navShows:'मेरे शो',
    navEarnings:'कमाई', navStats:'आंकड़े', navPage:'मेरा पेज', navAvail:'उपलब्धता',
    navChats:'चैट', navEditProfile:'प्रोफ़ाइल बदलें', navSignOut:'साइन आउट',
    addGig:'गिग जोड़ें', addShow:'शो जोड़ें', newQuote:'+ नया कोटेशन', addItem:'+ आइटम जोड़ें', copyLink:'लिंक कॉपी करें', copyDirectLink:'डायरेक्ट लिंक कॉपी करें', directLinkCopied:'डायरेक्ट लिंक कॉपी हो गया!',
    navClients:'क्लाइंट', crmTitle:'मेरे क्लाइंट', crmEmpty:'अभी कोई क्लाइंट नहीं — आपकी बाहरी बुकिंग यहाँ दिखेगी।', crmRepeat:'दोबारा', crmTotal:'कुल', crmPaid:'जमा', crmPending:'बाकी', crmLastEvent:'आखिरी इवेंट', crmBookings:'बुकिंग',
    greetMorning:'सुप्रभात', greetAfternoon:'नमस्कार', greetEvening:'शुभ संध्या',
    noGigsMonth:'इस महीने कोई {t} दर्ज नहीं',
    gigsMonth:'इस महीने {n} {t} · ₹{a} दर्ज',
    milestone:'इवेंट पूरे — एक बड़ी उपलब्धि!',
    milestoneShare:'इस उपलब्धि को सोशल मीडिया या WhatsApp स्टेटस पर शेयर करें।',
    reminders:'रिमाइंडर', remindersFor:'आपके लिए',
    conflictTitle:'टाइम स्लॉट टकराव', conflictMsg:'गिग एक ही तारीख और समय पर हैं।',
    callClient:'क्लाइंट को कॉल करें', viewDetails:'विवरण देखें →', logGig:'दर्ज करें',
    logGigSub:'WhatsApp, रेफरल या वॉक-इन बुकिंग ट्रैक करें',
    collectPayment:'पेमेंट लें', viewAll:'सब देखें', sendReminder:'रिमाइंडर भेजें',
    view:'देखें', balance:'बकाया',
    pending:'पेंडिंग', confirmed:'कन्फर्म', completed:'पूरा', cancelled:'रद्द',
    paid:'पेड', partial:'आंशिक',
    tendrGigs:'Tendr गिग', outsideGigs:'बाहरी गिग', quotes:'कोटेशन',
    allF:'सभी', searchPlaceholder:'नाम या इवेंट से खोजें…',
    totalRevenue:'कुल कमाई', collected:'वसूल', outstanding:'बकाया',
    statsTitle:'परफॉर्मेंस आंकड़े', totalGigsL:'कुल गिग', completedGigsL:'पूरे',
    avgGigValue:'औसत गिग मूल्य', collectionRate:'वसूली दर',
    repeatClients:'दोबारा क्लाइंट', netProfit:'शुद्ध मुनाफा',
    bookingSources:'बुकिंग के स्रोत', eventTypes:'इवेंट प्रकार', monthlyActivity:'मासिक गतिविधि',
    topClients:'शीर्ष क्लाइंट', comingSoon:'जल्द आ रहा है',
    quickTips:'जरूरी सुझाव', today:'आज', happeningToday:'आज हो रहा है', tomorrowLabel:'कल',
    profileLinkCopied:'प्रोफ़ाइल लिंक कॉपी हो गया!',
    langToggle:'English',
    gigConflict:'गिग',
  },
};

export default function VendorDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, token } = useSelector((s) => s.auth);

  // Derive vendorId from user or JWT
  const jwt = parseJwt(token || '');
  const vendorId = user?._id || user?.id || jwt.vendorId;
  const vendorName = user?.name || 'Vendor';
  const initial = vendorName.charAt(0).toUpperCase();

  // No route-level guard exists for /vendor/dashboard — without this, a logged-out
  // visitor (or a logged-in customer holding a consumer token, not a vendor one) gets
  // the full dashboard shell rendered, with every data fetch below just silently
  // no-op'ing instead of redirecting to login. jwt.vendorId (decoded straight from the
  // token, not the possibly-stale shared `user` object) is what actually proves this is
  // a vendor session.
  useEffect(() => {
    if (!token || !jwt.vendorId) navigate('/vendor/login', { replace: true });
  }, [token, jwt.vendorId]); // eslint-disable-line

const [tab, setTab] = useState('home');
  const [openGroup, setOpenGroup] = useState('EVENTS');
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  // ── Dashboard-feature plan (free|paid, set at registration / upgradeable here) ──
  // Distinct from the vendor's search-visibility subscriptionTier — see Vendor.js comment.
  const isPro = user?.plan === 'paid';
  const PLAN_GATED_TABS = ['money', 'tools', 'inventory', 'insights', 'market'];
  const tabLocked = PLAN_GATED_TABS.includes(tab) && !isPro;
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeError, setUpgradeError] = useState('');
  const handleUpgradePlan = async () => {
    setUpgradeError('');
    setUpgrading(true);
    try {
      const orderRes = await fetch(`${BASE_URL}/vendor-plan/create-order`, {
        method: 'POST', headers: authHeaders(token),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || 'Could not start checkout');

      const options = {
        key: orderData.razorpayKey,
        amount: orderData.amount * 100,
        currency: 'INR',
        name: 'Tendr',
        description: 'Tendr Business Dashboard — Paid Plan',
        order_id: orderData.orderId,
        handler: async (response) => {
          try {
            const verifyRes = await fetch(`${BASE_URL}/vendor-plan/verify`, {
              method: 'POST', headers: authHeaders(token),
              body: JSON.stringify({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || verifyData.plan !== 'paid') throw new Error(verifyData.error || 'Payment could not be verified');
            const updatedUser = { ...user, plan: 'paid' };
            localStorage.setItem('tendr_user', JSON.stringify(updatedUser));
            dispatch({ type: 'auth/login/fulfilled', payload: { consumer: updatedUser, token } });
          } catch (e) {
            setUpgradeError(e.message || 'Payment verification failed — contact support if you were charged.');
          } finally {
            setUpgrading(false);
          }
        },
        modal: { ondismiss: () => setUpgrading(false) },
        theme: { color: '#C47A2E' },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (e) {
      setUpgradeError(e.message || 'Something went wrong. Please try again.');
      setUpgrading(false);
    }
  };

  // Language
  const [lang, setLang] = useState(() => { try { return localStorage.getItem('tendr_dash_lang') || 'en'; } catch { return 'en'; } });
  const t = (key) => T[lang]?.[key] ?? T.en[key] ?? key;
  const toggleLang = () => { const nl = lang === 'en' ? 'hi' : 'en'; setLang(nl); try { localStorage.setItem('tendr_dash_lang', nl); } catch {} };

  // Data
  const [bookings, setBookings]       = useState([]);
  const [outsideOrders, setOutside]   = useState([]);
  // Chats that haven't become a real gig yet — no price agreed, so these
  // never touch Money/Clients/the Availability calendar, but they're real
  // prospective dates worth showing on the right Jobs tab.
  const [enquiries, setEnquiries]     = useState({ tendr: [], outside: [] });
  const [stats, setStats]             = useState(null);
  const [loading, setLoading]         = useState(true);
  const [outsideLoading, setOL]       = useState(false);

  // Outside order modal
  const [modal, setModal]             = useState(null); // null | 'add' | order object
  const [saving, setSaving]           = useState(false);
  const [toast, setToast]             = useState(null);

  // Outside orders tab filters
  const [oFilter, setOFilter]         = useState('all');
  const [oSearch, setOSearch]         = useState('');
  // General reminders
  const [genReminders, setGenReminders]     = useState([]);
  const [remLoaded, setRemLoaded]           = useState(false);
  const [remAdding, setRemAdding]           = useState(false);
  const [newRemText, setNewRemText]         = useState('');
  const [newRemDate, setNewRemDate]         = useState('');
  // General expenses
  const [genExpenses, setGenExpenses]       = useState([]);
  const [expLoaded, setExpLoaded]           = useState(false);
  const [expAdding, setExpAdding]           = useState(false);
  const [newExpDesc, setNewExpDesc]         = useState('');
  const [newExpAmt, setNewExpAmt]           = useState('');
  const [newExpCat, setNewExpCat]           = useState('');
  const [newExpDate, setNewExpDate]         = useState('');

  // Mobile detection
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  // Inventory (backend-persisted)
  const [inventory, setInventory] = useState([]);
  const [invModal, setInvModal]   = useState(false);
  const [invForm, setInvForm]     = useState({ name:'', qty:'1', unit:'', category:'', condition:'Good', notes:'' });

  // Media links (video/demo links) — persisted in backend
  const [mediaLinks, setMediaLinks] = useState([]);
  const [mediaModal, setMediaModal] = useState(false);
  const [mediaForm, setMediaForm]   = useState({ title:'', url:'', category:'' });
  const [mediaLoading, setMediaLoading] = useState(false);
  const [photoCount, setPhotoCount] = useState(null); // null = not loaded yet
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoFileRef = useRef(null);

  const uploadPortfolioPhotos = async (files) => {
    if (!files?.length || photoUploading) return;
    setPhotoUploading(true);
    const fd = new FormData();
    Array.from(files).forEach(f => fd.append('photos', f));
    try {
      const r = await fetch(`${BASE}/vendors/${vendorId}/portfolio-photos`, {
        method: 'POST', credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Upload failed');
      setPhotoCount((data.portfolioPhotos||[]).length);
      setPortfolioPhotos(data.portfolioPhotos || []);
      showToast(`${files.length} photo${files.length > 1 ? 's' : ''} uploaded!`);
    } catch (e) {
      showToast(e.message || 'Upload failed', false);
    }
    setPhotoUploading(false);
  };

  const addMediaLink = async () => {
    if (!mediaForm.url.trim() || mediaLoading) return;
    setMediaLoading(true);
    try {
      const newLink = { id: Date.now().toString(), title: mediaForm.title, url: mediaForm.url.trim(), category: mediaForm.category.trim() };
      const r = await fetch(`${BASE}/vendors/me/media-links`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(newLink),
      });
      const data = await r.json();
      if (r.ok) { setMediaLinks(data.mediaLinks); setMediaForm({ title:'', url:'', category:'' }); setMediaModal(false); }
    } catch {}
    setMediaLoading(false);
  };
  const removeMediaLink = async (id) => {
    try {
      const r = await fetch(`${BASE}/vendors/me/media-links/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await r.json();
      if (r.ok) setMediaLinks(data.mediaLinks);
    } catch {}
  };

  // Work tab sub-tab
  const [workSubTab, setWorkSubTab] = useState('tendr'); // 'tendr' | 'outside' | 'manual' | 'clients' | 'review'
  const [chatSubTab, setChatSubTab] = useState('tendr'); // 'tendr' | 'direct'
  const [moneySubTab, setMoneySubTab] = useState('pl'); // 'pl' | 'stats'

  // Payment request modal (UPI)
  const [vendorUPI, setVendorUPI] = useState('');
  // The real rating that actually affects search ranking — maintained from
  // post-event reviews (EventPlan.review), not the legacy per-booking Review
  // list below. Was never shown to the vendor before; admin could already see it.
  const [realRating, setRealRating] = useState({ avg: 0, count: 0 });
  const [payReqModal, setPayReqModal] = useState(null); // null | { order, pendingAmt }
  const saveUPI = async (upi) => {
    setVendorUPI(upi);
    try {
      await fetch(`${BASE}/vendors/me/upi`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ upiId: upi }) });
    } catch {}
  };

  // Quotes (backend-persisted)
  const [quotes, setQuotes] = useState([]);
  const [quoteModal, setQuoteModal] = useState(false);
  const [editQuote, setEditQuote] = useState(null);

  // Business Tools tab
  const [toolSection, setToolSection] = useState('quotes');
  const [toolInvoice, setToolInvoice] = useState({ clientName:'', clientPhone:'', clientEmail:'', eventType:'', eventDate:'', items:[{desc:'',qty:1,rate:''}], discount:'', notes:'' });
  const [toolContract, setToolContract] = useState({ clientName:'', clientPhone:'', eventType:'', eventDate:'', location:'', amount:'', advance:'', customTerms:'' });
  const [toolQuoteTheme, setToolQuoteTheme] = useState('classic');
  const [toolInvoiceTheme, setToolInvoiceTheme] = useState('classic');
  const [toolContractTheme, setToolContractTheme] = useState('classic');
  const [toolGenerating, setToolGenerating] = useState(null); // 'quotes' | 'invoice' | 'contract' | null, while a PDF is being built
  const [setlistDraft, setSetlistDraft] = useState('');
  const addOrUpdateQuote = async (form) => {
    try {
      const id = editQuote ? editQuote.id : Date.now().toString();
      const payload = { ...form, id, createdAt: editQuote?.createdAt || new Date().toISOString() };
      if (editQuote) {
        const r = await fetch(`${BASE}/vendors/me/quotes/${id}`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify(form) });
        const d = await r.json();
        if (r.ok) { setQuotes(d.quotes); showToast('Quote updated!'); }
        else showToast(d.error || 'Failed', false);
      } else {
        const r = await fetch(`${BASE}/vendors/me/quotes`, { method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload) });
        const d = await r.json();
        if (r.ok) { setQuotes(d.quotes); showToast('Quote saved!'); }
        else showToast(d.error || 'Failed', false);
      }
    } catch { showToast('Failed to save quote', false); }
    setQuoteModal(false);
    setEditQuote(null);
  };
  const deleteQuote = async (id) => {
    try {
      const r = await fetch(`${BASE}/vendors/me/quotes/${id}`, { method: 'DELETE', headers: authHeaders(token) });
      const d = await r.json();
      if (r.ok) setQuotes(d.quotes);
    } catch {}
  };
  const updateQuoteStatus = async (id, status) => {
    try {
      const r = await fetch(`${BASE}/vendors/me/quotes/${id}`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ status }) });
      const d = await r.json();
      if (r.ok) setQuotes(d.quotes);
    } catch {}
  };
  // Turns a quote into a real gig (OutsideOrder) without retyping its line
  // items — the backend folds them into the new order's notes and turns any
  // advance into an already-paid milestone. The quote stays listed as
  // 'Converted' rather than disappearing.
  const convertQuoteToOrder = async (quote) => {
    const advanceStr = window.prompt(`Convert "${quote.clientName}"'s quote into a gig.\n\nHas the client paid an advance? Enter the amount (or leave blank for ₹0):`, '');
    if (advanceStr === null) return;
    try {
      const r = await fetch(`${BASE}/vendors/me/quotes/${quote.id}/convert`, { method: 'POST', headers: authHeaders(token), body: JSON.stringify({ advancePaid: Number(advanceStr) || 0 }) });
      const d = await r.json();
      if (!r.ok) { showToast(d.error || 'Failed to convert quote', false); return; }
      setQuotes(d.quotes);
      setOutside(os => [d.order, ...os]);
      showToast('Quote converted to a gig!');
      setTab('work'); setWorkSubTab(d.order?.source === 'Tendr Profile' ? 'outside' : 'manual');
    } catch { showToast('Failed to convert quote', false); }
  };

  // Invoices (backend-persisted) — the finalized, payable document for any
  // gig (Tendr booking or outside order). Line items lock once Paid; the
  // Paid/Unpaid tag itself can flip from here, from the Jobs row, or from
  // an in-chat invoice card — all three read/write this same list.
  const [invoices, setInvoices] = useState([]);
  const setInvoiceStatus = async (id, status) => {
    try {
      const r = await fetch(`${BASE}/vendors/me/invoices/${id}`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ status }) });
      const d = await r.json();
      if (r.ok) { setInvoices(d.invoices); showToast(status === 'Paid' ? 'Marked as paid' : 'Marked as unpaid'); }
      else showToast(d.error || 'Failed to update invoice', false);
    } catch { showToast('Failed to update invoice', false); }
  };

  // Drops a quote/invoice "card" into a chat thread — works for any
  // conversation this vendor owns (Tendr marketplace or Direct Message
  // alike). Encodes the structured payload after a plain-text summary line,
  // same [img:...]-style convention the chat already uses, so a client that
  // doesn't parse the marker yet still sees something readable.
  // Send Quote / Send Invoice picker, opened from any Jobs row
  const [docModal, setDocModal] = useState(null); // null | { kind:'quote'|'invoice', job }
  const [viewDocModal, setViewDocModal] = useState(null); // null | { kind, doc, job } — already sent, view-only
  const [docSaving, setDocSaving] = useState(false);

  const submitGigDoc = async ({ clientName, items, total }) => {
    const { kind, job } = docModal;
    const isTendr = job._source === 'Tendr Explore';
    const clientPhone = isTendr ? job.customerPhone : job.clientPhone;
    const gigType = isTendr ? 'booking' : 'outsideOrder';
    setDocSaving(true);
    try {
      // Same one-per-gig upsert the in-chat composer uses — this fallback is
      // only reached when the row has no linked chat at all (a plain Manual
      // entry), so there's nowhere to actually send it, but it's still the
      // one live quote/invoice record for this gig either way.
      const endpoint = kind === 'quote' ? 'quotes' : 'invoices';
      const body = kind === 'quote'
        ? { gigType, gigId: job._id, clientName, clientPhone, eventType: job.eventType || job.serviceType || '', eventDate: job.eventDate || '', items, discount: '', notes: '', sent: true }
        : { gigType, gigId: job._id, clientName, clientPhone, items, total, sent: true };
      const r = await fetch(`${BASE}/vendors/me/${endpoint}/for-gig`, { method: 'POST', headers: authHeaders(token), body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) { showToast(d.error || `Failed to save ${kind}`, false); return; }
      if (kind === 'quote') setQuotes(qs => [...qs.filter(q => !(q.gigType === gigType && q.gigId === job._id)), d.quote]);
      else setInvoices(is => [...is.filter(i => !(i.gigType === gigType && i.gigId === job._id)), d.invoice]);
      showToast(`${kind === 'quote' ? 'Quote' : 'Invoice'} saved — no chat is linked to this entry yet, so it wasn't sent anywhere`);
      setDocModal(null);
    } catch { showToast(`Failed to send ${kind}`, false); }
    finally { setDocSaving(false); }
  };

  const openGigChat = (j, openComposer) => {
    if (!j.conversationId) return;
    // An enquiry's `_id` is the Conversation itself, not a real Booking/
    // OutsideOrder — only pass gigId once there's an actual gig to attach a
    // quote/invoice to; the composer falls back to matching by conversation
    // alone until then (see the for-gig endpoints' dual-key lookup).
    const gigId = j._type === 'enquiry' ? undefined : j._id;
    if (j._source === 'Tendr Explore') {
      navigate('/vendor/chat', { state: { chatId: j.conversationId, customerName: j.customerName, eventType: j.eventType || j.serviceType, eventDate: j.eventDate, customerPhone: j.customerPhone, gigId, openComposer } });
    } else {
      navigate(`/vendor/direct-chat/${j.conversationId}`, { state: { openComposer, gigId } });
    }
  };

  // Send Quote/Invoice: when the row has a live chat thread, jump straight
  // into it with the real PDF composer open (same one already built for
  // Direct Message chats — theme picker, line items, persists the record).
  // Without a thread (a plain Manual log with no chat), fall back to the
  // lighter GigDocModal below, which just saves the record for tracking.
  // If a quote/invoice already exists and was actually SENT for this gig,
  // clicking the Jobs-row button shows it (view-only — sending/revising only
  // happens from inside the chat). An unsent draft just resumes straight
  // into the chat composer, same as having nothing yet.
  const sendGigDoc = async (j, kind) => {
    const isTendr = j._source === 'Tendr Explore';
    const gigType = j._type === 'enquiry' ? '' : (isTendr ? 'booking' : 'outsideOrder');
    const gigId = j._type === 'enquiry' ? '' : j._id;
    try {
      const params = new URLSearchParams();
      if (gigId) { params.set('gigType', gigType); params.set('gigId', gigId); }
      else if (j.conversationId) params.set('conversationId', j.conversationId);
      if (params.toString()) {
        const r = await fetch(`${BASE}/vendors/me/${kind}s/for-gig?${params}`, { headers: authHeaders(token) });
        if (r.ok) {
          const d = await r.json();
          const doc = d[kind];
          const isSent = doc && (kind === 'quote' ? doc.status !== 'Draft' : doc.sent);
          if (isSent) { setViewDocModal({ kind, doc, job: j }); return; }
        }
      }
    } catch { /* fall through to the normal compose flow on any lookup failure */ }
    if (j.conversationId) openGigChat(j, kind);
    else setDocModal({ kind, job: j });
  };

  const openGigPaymentReminder = (j) => {
    const isTendr = j._source === 'Tendr Explore';
    const order = isTendr ? { clientName: j.customerName, clientPhone: j.customerPhone, eventType: j.eventType || j.serviceType } : j;
    const pendingAmt = Math.max(0, (j.amount || 0) - (j.paidAmount || 0));
    setPayReqModal({ order, pendingAmt });
  };

  // One tag, settable from the Jobs row, the Quotes & Invoices tab, or an
  // in-chat invoice card — same underlying Booking/OutsideOrder record.
  const markGigPaymentStatus = async (j, status) => {
    let paidAmount;
    if (status === 'Unpaid') paidAmount = 0;
    else if (status === 'Paid') paidAmount = j.amount || 0;
    else {
      const amtStr = window.prompt(`How much has ${j.clientName || j.customerName || 'the client'} paid so far? (Total: ₹${(j.amount || 0).toLocaleString('en-IN')})`, String(j.paidAmount || ''));
      if (amtStr === null) return;
      paidAmount = Number(amtStr) || 0;
    }
    try {
      if (j._source === 'Tendr Explore') {
        const r = await fetch(`${BASE}/vendors/bookings/${j._id}/payment-status`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ paymentStatus: status, paidAmount }) });
        const d = await r.json();
        if (r.ok) { setBookings(bs => bs.map(b => b._id === j._id ? { ...b, paymentStatus: d.paymentStatus, paidAmount: d.paidAmount } : b)); showToast(`Marked ${status}`); }
        else showToast(d.error || 'Failed to update', false);
      } else {
        const r = await fetch(`${BASE}/vendors/outside-orders/${j._id}`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ paidAmount }) });
        const d = await r.json();
        if (r.ok) { setOutside(os => os.map(o => o._id === j._id ? d.order : o)); showToast(`Marked ${status}`); }
        else showToast(d.error || 'Failed to update', false);
      }
    } catch { showToast('Failed to update payment status', false); }
  };

  // Confirms a pending Tendr-marketplace request — same calendar contract as
  // confirming an Outside Tendr order: the vendor's Availability calendar
  // blocks this date (backend: PATCH /vendors/bookings/:id/accept).
  const confirmTendrJob = async (j) => {
    try {
      const r = await fetch(`${BASE}/vendors/bookings/${j._id}/accept`, { method: 'PATCH', headers: authHeaders(token) });
      const d = await r.json();
      if (r.ok) { setBookings(bs => bs.map(b => b._id === j._id ? { ...b, status: 'Confirmed' } : b)); showToast('Booking confirmed — date blocked on your calendar'); }
      else showToast(d.error || 'Failed to confirm', false);
    } catch { showToast('Failed to confirm', false); }
  };

  // Reviews
  const [vendorReviews, setVendorReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewReply, setReviewReply] = useState({});
  const [replyPending, setReplyPending] = useState(null);

  // Packages (localStorage MVP)
  const PKG_KEY = `tendr:pkgs:${vendorId||'v'}`;
  const [packages, setPackages] = useState(() => { try { return JSON.parse(localStorage.getItem(`tendr:pkgs:${vendorId||'v'}`) || '[]'); } catch { return []; } });
  const [pkgModal, setPkgModal] = useState(null); // null | {} (new) | existing obj
  const [pkgDraft, setPkgDraft] = useState({ name:'', description:'', price:'', unit:'per event', items:'' });
  const savePackages = (updated) => { setPackages(updated); try { localStorage.setItem(PKG_KEY, JSON.stringify(updated)); } catch {} };

  // Dispute
  const [disputeModal, setDisputeModal] = useState(null); // null | booking obj
  const [disputeText, setDisputeText] = useState('');
  const [disputeReason, setDisputeReason] = useState('Payment issue');

  // GST / business info
  const [gstDraft, setGstDraft] = useState('');
  const [gstSaving, setGstSaving] = useState(false);

  // Performance details (artists)
  const [perfDraft, setPerfDraft] = useState({
    genresArr:[], styleArr:[], langsArr:[], danceStylesArr:[], showTypeArr:[], equipmentArr:[],
    instruments:'', bandSize:'', setupType:'', lightsIncluded:'', propsNeeded:'',
    setlist:'', showreel:'', instagram:'', youtube:'',
  });
  const [perfSaving, setPerfSaving] = useState(false);
  const [perfLoaded, setPerfLoaded] = useState(false);

  // Notification bell
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  // Insights tab
  const [insightsLoaded, setInsightsLoaded] = useState(false);
  const [profileViews, setProfileViews] = useState(null);
  const [pricingInsights, setPricingInsights] = useState(null);
  const [responseTime, setResponseTime] = useState(null);
  const [quickPriceInput, setQuickPriceInput] = useState('');
  const [savingQuickPrice, setSavingQuickPrice] = useState(false);
  const loadPricingInsights = () => {
    fetch(`${BASE}/vendors/me/pricing-insights`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setPricingInsights(d); })
      .catch(() => {});
  };
  // Lets a vendor contribute their starting price straight from this card — saved as a
  // package via the existing /vendors/me/packages endpoint, which both feeds this same
  // Market Pricing insight for everyone and shows on their public profile.
  const saveQuickPrice = () => {
    const price = Number(quickPriceInput);
    if (!price || price <= 0) return;
    setSavingQuickPrice(true);
    fetch(`${BASE}/vendors/me/packages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ name: 'Starting Price', price, unit: 'per event' }),
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(() => { setQuickPriceInput(''); loadPricingInsights(); })
      .catch(() => {})
      .finally(() => setSavingQuickPrice(false));
  };

  // Portfolio photos for gig-profile media gallery
  const [portfolioPhotos, setPortfolioPhotos] = useState([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);
  // Photo URL -> category label the vendor picked (e.g. "Wedding"), shown as
  // filter pills on the public profile's Portfolio tab.
  const [photoCategories, setPhotoCategories] = useState({});
  const savePhotoCategory = (url, category) => {
    const next = { ...photoCategories, [url]: category };
    setPhotoCategories(next);
    fetch(`${BASE}/vendors/${vendorId}/gigpro`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ photoCategories: next }) }).catch(() => {});
  };

  // Milestone tracking (localStorage)
  const MILESTONE_KEY = `tendr_milestone_${vendorId||'v'}`;
  const [lastMilestone, setLastMilestone] = useState(() => { try { return Number(localStorage.getItem(MILESTONE_KEY)||0); } catch { return 0; } });
  const dismissMilestone = (m) => { setLastMilestone(m); try { localStorage.setItem(MILESTONE_KEY, String(m)); } catch {} };

  // 7-day free trial timer — starts on first sign-in, per vendor
  const TRIAL_KEY = `tendr_trial_${vendorId||'v'}`;
  const [trialStart] = useState(() => {
    try {
      const stored = localStorage.getItem(TRIAL_KEY);
      if (stored) return Number(stored);
      const now = Date.now();
      localStorage.setItem(TRIAL_KEY, String(now));
      return now;
    } catch { return Date.now(); }
  });
  const trialMsElapsed = Date.now() - trialStart;
  const trialDaysLeft = Math.max(0, 7 - Math.floor(trialMsElapsed / 86400000));
  const trialHoursLeft = Math.max(0, Math.ceil((7 * 86400000 - trialMsElapsed) / 3600000));
  const trialExpired = trialDaysLeft <= 0 && trialMsElapsed >= 7 * 86400000;
  const trialUrgent = !trialExpired && trialDaysLeft <= 1;

  const showToast = (msg, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  // Click-outside for profile menu + notification bell
  useEffect(() => {
    const h = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  // Sync open sidebar group when tab changes (e.g. from tour or quick actions)
  useEffect(() => {
    const groupMap = { EVENTS:['home','work','chat','calendar'], MONEY:['money'], MANAGE:['packages','tools','docs','portfolio','reminders','expenses','inventory','profile','gig-profile'], GROW:['market','insights'] };
    const found = Object.entries(groupMap).find(([,keys]) => keys.includes(tab));
    if (found) setOpenGroup(found[0]);
  }, [tab]); // eslint-disable-line

  // Load portfolio photos when gig-profile tab opened
  useEffect(() => {
    if (tab !== 'gig-profile' && tab !== 'portfolio' || photosLoaded || !vendorId) return;
    fetch(`${BASE}/vendors/${vendorId}/portfolio-photos`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) { setPortfolioPhotos(d.photos || []); setPhotoCategories(d.photoCategories || {}); } })
      .catch(() => {})
      .finally(() => setPhotosLoaded(true));
  }, [tab, vendorId, photosLoaded]); // eslint-disable-line

  // Load general reminders
  useEffect(() => {
    if (tab !== 'reminders' || remLoaded || !token) return;
    setRemLoaded(true);
    fetch(`${BASE}/vendors/me/reminders`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setGenReminders(d.reminders || []); })
      .catch(() => {});
  }, [tab, remLoaded, token]); // eslint-disable-line

  // Load general expenses
  useEffect(() => {
    if (tab !== 'expenses' || expLoaded || !token) return;
    setExpLoaded(true);
    fetch(`${BASE}/vendors/me/expenses`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setGenExpenses(d.expenses || []); })
      .catch(() => {});
  }, [tab, expLoaded, token]); // eslint-disable-line

  // Load profile views when insights tab opened
  useEffect(() => {
    if (tab !== 'insights' || insightsLoaded || !vendorId) return;
    setInsightsLoaded(true);
    fetch(`${BASE}/vendors/${vendorId}/insights`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setProfileViews(d.views ?? d.profileViews ?? null); })
      .catch(() => {});
    loadPricingInsights();
    fetch(`${BASE}/vendors/me/response-time`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setResponseTime(d); })
      .catch(() => {});
  }, [tab, vendorId, insightsLoaded]); // eslint-disable-line

  // Load Tendr bookings
  useEffect(() => {
    fetch(`${BASE}/vendors/bookings`, { credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : { data: [] })
      .then(d => setBookings(Array.isArray(d) ? d : d.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  // Load pending enquiries (chats with no price agreed yet) — split the same
  // way Jobs splits everything else: Tendr vs Outside Tendr.
  useEffect(() => {
    if (!token) return;
    fetch(`${BASE}/vendors/me/enquiries`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setEnquiries({ tendr: d.tendr || [], outside: d.outside || [] }); })
      .catch(() => {});
  }, [token]);

  // Load outside orders
  const loadOutside = () => {
    if (!token) return;
    setOL(true);
    fetch(`${BASE}/vendors/outside-orders`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : { orders: [] })
      .then(d => setOutside(d.orders || []))
      .catch(() => {})
      .finally(() => setOL(false));
  };

  useEffect(() => { loadOutside(); }, [token]); // eslint-disable-line

  // Load inventory, quotes, and UPI from backend on login
  useEffect(() => {
    if (!token) return;
    fetch(`${BASE}/vendors/me/inventory`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null).then(d => { if (d) setInventory(d.inventory || []); }).catch(() => {});
    fetch(`${BASE}/vendors/me/quotes`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null).then(d => { if (d) setQuotes(d.quotes || []); }).catch(() => {});
    fetch(`${BASE}/vendors/me/invoices`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null).then(d => { if (d) setInvoices(d.invoices || []); }).catch(() => {});
    fetch(`${BASE}/vendors/me/dashboard`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null).then(d => {
        if (d?.vendor?.upiId) setVendorUPI(d.vendor.upiId);
        if (d?.vendor) setRealRating({ avg: d.vendor.avgReviewScore || 0, count: d.vendor.totalReviews || 0 });
      }).catch(() => {});
  }, [token]); // eslint-disable-line

  // Lazy-load reviews when tab opened
  useEffect(() => {
    if (tab !== 'work' || workSubTab !== 'review' || !token || !vendorId || vendorReviews.length > 0) return;
    setReviewsLoading(true);
    fetch(`${BASE}/vendors/${vendorId}/reviews`, { headers: authHeaders(token) })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setVendorReviews(d.reviews || d || []); })
      .catch(() => {})
      .finally(() => setReviewsLoading(false));
  }, [tab, workSubTab, token, vendorId]); // eslint-disable-line

  // Seed performance draft from user profile when tab opened
  useEffect(() => {
    if (tab !== 'gig-profile' || perfLoaded || !user) return;
    setPerfDraft({
      genresArr:      Array.isArray(user.genres) ? user.genres : [],
      styleArr:       Array.isArray(user.performingStyle) ? user.performingStyle : [],
      langsArr:       Array.isArray(user.languages) ? user.languages : [],
      danceStylesArr: Array.isArray(user.danceStyles) ? user.danceStyles : [],
      showTypeArr:    Array.isArray(user.showType) ? user.showType : [],
      equipmentArr:   Array.isArray(user.equipment) ? user.equipment : [],
      instruments:    (user.instruments || []).join(', '),
      bandSize:       String(user.bandSize || ''),
      setupType:      user.setupType || '',
      lightsIncluded: user.lightsIncluded || '',
      propsNeeded:    user.propsNeeded || '',
      setlist:        user.setlist || '',
      showreel:       user.showreel || user.showreelUrl || '',
      instagram:      user.instagram || user.social?.instagram || '',
      youtube:        user.youtube || user.social?.youtube || '',
    });
    setGstDraft(user.gstNumber || '');
    setPerfLoaded(true);
  }, [tab, user, perfLoaded]); // eslint-disable-line

  // Seed GST from user when profile tab opened
  useEffect(() => {
    if (tab === 'profile' && user?.gstNumber && !gstDraft) setGstDraft(user.gstNumber);
    if (tab === 'profile' && user?.setlist && !setlistDraft) setSetlistDraft(user.setlist || '');
  }, [tab, user]); // eslint-disable-line

  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  // Derived stats
  const tendrCount       = bookings.length;
  const outsideCount     = outsideOrders.length;
  const outsideRevenue   = outsideOrders.reduce((s, o) => s + (o.amount || 0), 0);
  const outsideCollected = outsideOrders.reduce((s, o) => s + (o.paidAmount || 0), 0);
  const tendrRevenue     = bookings.reduce((s, b) => s + (b.amount || 0), 0);
  // Real per-booking collected amount (vendor-marked paymentStatus/paidAmount)
  // rather than assuming confirmed/completed == fully paid.
  const tendrCollected   = bookings.reduce((s, b) => s + (b.paidAmount || 0), 0);
  const pendingCount     = outsideOrders.filter(o => o.status === 'Pending').length;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonthOutside = outsideOrders.filter(o => new Date(o.createdAt) >= monthStart).length;
  const thisMonthRevenue = outsideOrders.filter(o => new Date(o.createdAt) >= monthStart).reduce((s, o) => s + (o.amount || 0), 0);
  const thisMonthCollected = outsideOrders.filter(o => new Date(o.createdAt) >= monthStart).reduce((s, o) => s + (o.paidAmount || 0), 0);
  const thisMonthExpenses = outsideOrders.filter(o => new Date(o.createdAt) >= monthStart).reduce((s, o) => s + (o.expenses||[]).reduce((ss,e) => ss+(Number(e.amount)||0),0), 0);
  const thisMonthProfit = thisMonthCollected - thisMonthExpenses;

  // Unified Work list — three ways a job can reach you, merged into one pipeline and sorted
  // together by date, tagged by source instead of split across separate tabs:
  //  - 'Tendr Explore'   — bookings/requests from customers browsing Tendr itself (admin-mediated)
  //  - 'Profile Share'   — your own shared profile link: the enquiry form (source:'Tendr Profile')
  //                        or a vendor-direct chat you've logged as a job
  //  - 'Manual'          — everything else you type in yourself (WhatsApp, referrals, walk-ins…)
  // All three already share the same 4 status strings (Pending/Confirmed/Completed/Cancelled).
  const allJobs = [
    ...bookings.map(b => ({ ...b, _source: 'Tendr Explore', _sortDate: b.eventDate || b.createdAt })),
    ...outsideOrders.map(o => ({ ...o, _source: o.source === 'Tendr Profile' ? 'Profile Share' : 'Manual', _sortDate: o.eventDate || o.createdAt })),
    // Enquiries — no price agreed yet, so no `amount`/payment fields; kept
    // out of Money/Clients, just shown on the right Jobs tab with whatever
    // real event date the pre-chat form captured.
    ...enquiries.tendr.map(e => ({ ...e, _source: 'Tendr Explore', _type: 'enquiry', status: 'Enquiry', amount: null, _sortDate: e.eventDate || e.createdAt })),
    ...enquiries.outside.map(e => ({ ...e, _source: 'Profile Share', _type: 'enquiry', status: 'Enquiry', amount: null, _sortDate: e.eventDate || e.createdAt })),
  ].sort((a, b) => new Date(b._sortDate || 0) - new Date(a._sortDate || 0));
  // Work's three order tabs each scope to one source, then apply the same
  // status/search filters that used to apply to the single merged list.
  const jobsBySource = (sourceName) => allJobs
    .filter(j => j._source === sourceName)
    .filter(j => oFilter === 'all' ? true : j.status === oFilter)
    .filter(j => !oSearch || (j.customerName || j.clientName)?.toLowerCase().includes(oSearch.toLowerCase()) || j.eventType?.toLowerCase().includes(oSearch.toLowerCase()) || j.clientPhone?.includes(oSearch));

  // Reminders firing today or overdue (not yet completed/cancelled)
  const reminderCheckDate = new Date().toISOString().split('T')[0];
  const activeReminders = outsideOrders
    .filter(o => o.status !== 'Cancelled' && o.status !== 'Completed' && (o.reminders||[]).length > 0)
    .flatMap(o => (o.reminders||[]).filter(r => r.reminderDate && r.reminderDate <= reminderCheckDate).map(r => ({ ...r, order: o })));

  // Pending payments (partial or fully unpaid, not cancelled)
  const pendingPayments = outsideOrders
    .filter(o => o.status !== 'Cancelled' && (o.amount || 0) > (o.paidAmount || 0))
    .map(o => ({ ...o, due: (o.amount || 0) - (o.paidAmount || 0), daysSince: Math.floor((Date.now() - new Date(o.createdAt)) / 86400000) }))
    .sort((a, b) => b.due - a.due);
  const totalDue = pendingPayments.reduce((s, o) => s + o.due, 0);

  // Artist/vendor branching
  const serviceType   = user?.serviceType || '';
  const typeConfig    = TYPE_CONFIG[serviceType] || TYPE_CONFIG['default'];
  const modules       = typeConfig.modules;
  const isArtist      = modules.includes('performance');
  const term          = typeConfig.term;
  const terms         = typeConfig.terms;

  // Inventory helpers (backend-persisted)
  const addInvItem = async () => {
    if (!invForm.name.trim()) return;
    try {
      const payload = { ...invForm, qty: Number(invForm.qty)||1, id: Date.now().toString() };
      const r = await fetch(`${BASE}/vendors/me/inventory`, { method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload) });
      const d = await r.json();
      if (r.ok) { setInventory(d.inventory); setInvForm({ name:'', qty:'1', unit:'', category:'', condition:'Good', notes:'' }); setInvModal(false); }
      else showToast(d.error || 'Failed to add item', false);
    } catch { showToast('Failed to add item', false); }
  };
  const removeInvItem = async (id) => {
    try {
      const r = await fetch(`${BASE}/vendors/me/inventory/${id}`, { method: 'DELETE', headers: authHeaders(token) });
      const d = await r.json();
      if (r.ok) setInventory(d.inventory);
    } catch {}
  };
  const updateInvCond = async (id, condition) => {
    try {
      const r = await fetch(`${BASE}/vendors/me/inventory/${id}`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ condition }) });
      const d = await r.json();
      if (r.ok) setInventory(d.inventory);
    } catch {}
  };

  // Fetch photo count + media links when My Page tab is active
  useEffect(() => {
    if (tab !== 'profile' || !vendorId || photoCount !== null) return;
    fetch(`${BASE}/vendors/${vendorId}`, { credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.ok ? r.json() : null)
      .then(v => {
        if (!v) return;
        setPhotoCount((v.portfolioPhotos||[]).length);
        if (v.mediaLinks) setMediaLinks(v.mediaLinks);
      })
      .catch(() => {});
  }, [tab, vendorId, token, photoCount]);

  // Today + upcoming week
  const todayStr   = new Date().toISOString().split('T')[0];
  const allGigs    = [...bookings.map(b => ({...b, _src:'tendr'})), ...outsideOrders.map(o => ({...o, _src:'outside'}))];
  const todaysGigs = allGigs.filter(g => g.eventDate && new Date(g.eventDate).toISOString().split('T')[0] === todayStr);
  const upcomingWeek = allGigs.filter(g => {
    if (!g.eventDate) return false;
    const d = new Date(g.eventDate); d.setHours(12,0,0,0);
    const today = new Date(); today.setHours(0,0,0,0);
    const next7 = new Date(today); next7.setDate(next7.getDate()+7);
    return d >= today && d <= next7 && g.status !== 'Cancelled';
  }).sort((a,b) => new Date(a.eventDate)-new Date(b.eventDate));

  // Gig conflict detection — same date/time overlap, any vendor type (nobody can be in two places at once)
  const gigConflicts = new Set();
  {
    const wt = outsideOrders.filter(o => o.eventDate && o.startTime && o.status !== 'Cancelled');
    wt.forEach((a, i) => { wt.slice(i+1).forEach(b => {
      const aD = new Date(a.eventDate).toISOString().split('T')[0];
      const bD = new Date(b.eventDate).toISOString().split('T')[0];
      if (aD !== bD) return;
      const [ash,asm] = a.startTime.split(':').map(Number);
      const [aeh,aem] = (a.endTime||'23:59').split(':').map(Number);
      const [bsh,bsm] = b.startTime.split(':').map(Number);
      const [beh,bem] = (b.endTime||'23:59').split(':').map(Number);
      if ((ash*60+asm)<(beh*60+bem) && (aeh*60+aem)>(bsh*60+bsm)) { gigConflicts.add(a._id); gigConflicts.add(b._id); }
    }); });
  }

  // ── Event-platform intelligence ─────────────────────────────────────────────
  // Next upcoming event across all sources
  const nextEvent = allGigs.filter(g => {
    if (!g.eventDate || g.status === 'Cancelled') return false;
    const d = new Date(g.eventDate); d.setHours(23,59,59,0);
    return d >= new Date();
  }).sort((a,b) => new Date(a.eventDate)-new Date(b.eventDate))[0] || null;
  const daysUntilNext = nextEvent
    ? Math.max(0, Math.ceil((new Date(nextEvent.eventDate).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 86400000))
    : null;

  // Total completed events (for milestone)
  const totalEventsDone = allGigs.filter(g => g.status === 'Completed').length;
  const MILESTONES = [10, 25, 50, 100, 200, 500];
  const currentMilestone = MILESTONES.filter(m => totalEventsDone >= m).slice(-1)[0] || 0;
  const showMilestone = currentMilestone > 0 && currentMilestone > lastMilestone;

  // Equipment double-booked on the same date (same gear can't be at two events)
  const equipmentConflicts = new Map(); // orderId -> [{ withOrder, items }]
  {
    const withEquip = outsideOrders.filter(o => o.eventDate && o.status !== 'Cancelled' && (o.equipment||[]).length > 0);
    withEquip.forEach((a, i) => withEquip.slice(i+1).forEach(b => {
      if (new Date(a.eventDate).toISOString().split('T')[0] !== new Date(b.eventDate).toISOString().split('T')[0]) return;
      const shared = (a.equipment||[]).filter(e => (b.equipment||[]).includes(e));
      if (shared.length === 0) return;
      equipmentConflicts.set(a._id, [...(equipmentConflicts.get(a._id)||[]), { withOrder: b, items: shared }]);
      equipmentConflicts.set(b._id, [...(equipmentConflicts.get(b._id)||[]), { withOrder: a, items: shared }]);
    }));
  }

  // Completed gigs with no review requested yet
  const pendingReviewRequests = outsideOrders.filter(o => o.status === 'Completed' && o.reviewToken && o.clientPhone && !o.reviewedAt);

  // Quotes sent 3+ days ago with no client response
  const staleQuotes = quotes.filter(q => q.status === 'Sent' && q.createdAt && (Date.now() - new Date(q.createdAt).getTime()) > 3 * 86400000);

  // Out-of-town gigs in the next 5 days still missing hotel arrangements
  const travelGaps = outsideOrders.filter(o => {
    if (!o.eventDate || o.status === 'Cancelled') return false;
    const d = new Date(o.eventDate); d.setHours(0,0,0,0);
    const today = new Date(); today.setHours(0,0,0,0);
    const daysOut = Math.ceil((d - today) / 86400000);
    if (daysOut < 0 || daysOut > 5) return false;
    return !!(o.travel?.hotelNeeded && !o.travel?.hotelName);
  }).sort((a,b) => new Date(a.eventDate) - new Date(b.eventDate));

  // Event type breakdown from outside orders
  const evtTypeCounts = outsideOrders.reduce((acc, o) => {
    const t = (o.eventType||'Other').trim(); acc[t] = (acc[t]||0)+1; return acc;
  }, {});
  const topEventTypes = Object.entries(evtTypeCounts).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const evtTypeTotal = topEventTypes.reduce((s,[,c])=>s+c,0);

  // Season awareness nudge
  const curMonth = new Date().getMonth();
  const SEASON_INFO = (curMonth>=9||curMonth<=1)
    ? { text:'Wedding season is here (Oct–Feb) — peak booking period.', sub:'Keep availability updated and portfolio photos fresh.', bg:'rgba(196,122,46,0.07)', border:'rgba(196,122,46,0.18)', dot:'#C47A2E' }
    : (curMonth>=2&&curMonth<=3)
    ? { text:'Post-wedding season — corporate & birthday events pick up.', sub:'Good time to add corporate to your profile.', bg:'rgba(124,58,237,0.07)', border:'rgba(124,58,237,0.18)', dot:'#7C3AED' }
    : (curMonth>=4&&curMonth<=7)
    ? { text:'Off-peak season — best time to build portfolio and reviews.', sub:'New photos and reviews now will drive Oct–Feb bookings.', bg:'rgba(22,163,74,0.07)', border:'rgba(22,163,74,0.18)', dot:'#16A34A' }
    : { text:'Year-end corporate & festive season — Q4 bookings are active.', sub:'Tag corporate events in your profile to capture leads.', bg:'rgba(37,99,235,0.07)', border:'rgba(37,99,235,0.18)', dot:'#2563EB' };

  // Yearly heatmap data (all gigs, current calendar year)
  const heatYear = new Date().getFullYear();
  const heatMap = Array.from({length:12},(_,i) => {
    const label = new Date(heatYear,i,1).toLocaleDateString('en-IN',{month:'short'});
    const count = allGigs.filter(g => {
      if (!g.eventDate) return false;
      const d = new Date(g.eventDate);
      return d.getFullYear()===heatYear && d.getMonth()===i;
    }).length;
    return {month:i, label, count};
  });
  const heatMax = Math.max(...heatMap.map(m=>m.count), 1);

  // Client history — grouped by phone (falling back to name), merged across
  // both outside orders and Tendr-brokered bookings so a client shows up as
  // one person regardless of which side they booked through. Tendr gigs are
  // always fully paid (totalPaid = totalSpent for those) since money for them
  // moves through Tendr's own payment rails, not the vendor directly.
  const clientMap = {};
  outsideOrders.forEach(o => {
    const key = (o.clientPhone||'').replace(/\D/g,'') || (o.clientName||'').toLowerCase().trim() || 'unknown';
    if (!clientMap[key]) clientMap[key] = { clientName:o.clientName, clientPhone:o.clientPhone, gigs:[], totalSpent:0, totalPaid:0, lastEventDate:null, lastEventType:'' };
    // Same 3-way split Jobs already uses: a 'Tendr Profile' order came in through
    // the vendor's own shared profile link (customer filled the enquiry form
    // themselves) — everything else is the vendor typing it in by hand.
    clientMap[key].gigs.push({ ...o, _src: o.source === 'Tendr Profile' ? 'Profile Share' : 'Manual' });
    clientMap[key].totalSpent += (o.amount||0);
    clientMap[key].totalPaid  += (o.paidAmount||0);
    if (o.eventDate && (!clientMap[key].lastEventDate || o.eventDate > clientMap[key].lastEventDate)) {
      clientMap[key].lastEventDate = o.eventDate;
      clientMap[key].lastEventType = o.eventType;
    }
  });
  bookings.forEach(b => {
    const key = (b.customerPhone||'').replace(/\D/g,'') || (b.customerName||'').toLowerCase().trim() || `tendr-${b._id}`;
    if (!clientMap[key]) clientMap[key] = { clientName:b.customerName, clientPhone:b.customerPhone, gigs:[], totalSpent:0, totalPaid:0, lastEventDate:null, lastEventType:'' };
    clientMap[key].gigs.push({ ...b, _src:'Tendr Explore', eventType: b.eventType || 'Tendr booking' });
    clientMap[key].totalSpent += (b.amount||0);
    clientMap[key].totalPaid  += (b.amount||0);
    if (b.eventDate && (!clientMap[key].lastEventDate || b.eventDate > clientMap[key].lastEventDate)) {
      clientMap[key].lastEventDate = b.eventDate;
      clientMap[key].lastEventType = b.eventType || 'Tendr booking';
    }
  });
  const clientList = Object.values(clientMap).sort((a,b) => b.totalSpent - a.totalSpent);

  // CSV export
  const exportCSV = () => {
    const headers = ['Client Name', 'Phone', 'Email', 'Event Type', 'Event Date', 'Total (₹)', 'Paid (₹)', 'Payment Status', 'Booking Status', 'Source', 'Notes', 'Created At'];
    const rows = outsideOrders.map(o => [
      o.clientName || '', o.clientPhone || '', o.clientEmail || '', o.eventType || '',
      o.eventDate ? new Date(o.eventDate).toLocaleDateString('en-IN') : '',
      o.amount || 0, o.paidAmount || 0, o.paymentStatus || '', o.status || '', o.source || '',
      (o.notes || '').replace(/"/g, '""'),
      o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })), download: `tendr-orders-${new Date().toISOString().split('T')[0]}.csv` });
    a.click();
  };

  // ── API actions ──────────────────────────────────────────────────────────────
  const saveOrder = async (form) => {
    if (!token) return;
    setSaving(true);
    try {
      const isEdit = modal && typeof modal === 'object' && modal._id;
      const url  = isEdit ? `${BASE}/vendors/outside-orders/${modal._id}` : `${BASE}/vendors/outside-orders`;
      const method = isEdit ? 'PATCH' : 'POST';
      const r = await fetch(url, { method, headers: authHeaders(token), body: JSON.stringify(form) });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error || 'Failed'); }
      const d = await r.json();
      if (isEdit) setOutside(os => os.map(o => o._id === modal._id ? d.order : o));
      else setOutside(os => [d.order, ...os]);
      setModal(null);
      showToast(isEdit ? 'Order updated!' : 'Order added!');
    } catch (e) {
      showToast(e.message || 'Failed to save order', false);
    } finally {
      setSaving(false);
    }
  };

  const deleteOrder = async (id) => {
    if (!window.confirm('Delete this order?')) return;
    try {
      const r = await fetch(`${BASE}/vendors/outside-orders/${id}`, { method: 'DELETE', headers: authHeaders(token) });
      if (!r.ok) throw new Error();
      setOutside(os => os.filter(o => o._id !== id));
      showToast('Order deleted');
    } catch {
      showToast('Failed to delete', false);
    }
  };

  const setOrderStatus = async (id, status, extra = {}) => {
    try {
      const r = await fetch(`${BASE}/vendors/outside-orders/${id}`, { method: 'PATCH', headers: authHeaders(token), body: JSON.stringify({ status, ...extra }) });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setOutside(os => os.map(o => o._id === id ? d.order : o));
      showToast(`Marked ${status}`);
    } catch {
      showToast('Failed to update status', false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  const NAV_ITEMS = [
    { key: 'home',        group: 'EVENTS',   label: t('navHome'),                                                         icon: dsic(<><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></>) },
    { key: 'work',        group: 'EVENTS',   label: isArtist ? t(terms==='Shows'?'navShows':'navGigs') : t('navWork'), icon: dsic(<><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></>) },
    { key: 'chat',        group: 'EVENTS',   label: 'Chat',                                                               icon: dsic(<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>) },
    { key: 'money',       group: 'MONEY',    label: 'Money',                                                              icon: dsic(<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></>) },
    { key: 'packages',    group: 'MANAGE',   label: 'Packages',                                                           icon: dsic(<><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></>) },
    { key: 'tools',       group: 'MANAGE',   label: 'Tools',                                                              icon: dsic(<><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></>) },
    { key: 'docs',        group: 'MANAGE',   label: 'Quotes & Invoices',                                                  icon: dsic(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8"/></>) },
    { key: 'portfolio',   group: 'MANAGE',   label: 'Portfolio',                                                          icon: dsic(<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></>) },
    { key: 'reminders',   group: 'MANAGE',   label: 'Reminders',                                                          icon: dsic(<><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></>) },
    { key: 'expenses',    group: 'MANAGE',   label: 'Expenses',                                                           icon: dsic(<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></>) },
    ...(modules.includes('equipment') ? [{ key: 'inventory', group: 'MANAGE', label: typeConfig.invLabel, icon: dsic(<><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></>) }] : []),
    { key: 'profile',     group: 'MANAGE',   label: t('navPage'),                                                         icon: dsic(<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>) },
    ...(modules.includes('performance') ? [{ key: 'gig-profile', group: 'ARTIST', label: 'Performance', icon: dsic(<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></>) }] : []),
    { key: 'calendar',    group: 'SCHEDULE', label: 'Availability',                                                       icon: dsic(<><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>) },
    { key: 'market',      group: 'GROW',     label: 'Grow',                                                               icon: dsic(<><path d="M22 2L11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>) },
    { key: 'insights',    group: 'GROW',     label: 'Insights',                                                           icon: dsic(<><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></>) },
  ];
  const sideW = 220;

  const TOUR_STEPS = [
    {
      target: 'body',
      placement: 'center',
      title: `Welcome, ${vendorName.split(' ')[0]} 👋`,
      content: "You're now on your Tendr vendor dashboard. Let's take a quick tour of everything available to you — it only takes a minute.",
    },
    {
      target: '#tour-nav-home',
      placement: isMobile ? 'top' : 'right',
      title: 'Home',
      content: "Your command centre. See today's gigs, a countdown to your next event, upcoming reminders, conflict alerts, and seasonal business tips — all at a glance.",
    },
    {
      target: '#tour-nav-work',
      placement: isMobile ? 'top' : 'right',
      title: 'My Work',
      content: 'Every order, split by how it reached you — Tendr, your shared profile, or logged by hand — plus your clients and reviews. Send quotes, invoices, and payment reminders right from each card.',
    },
    {
      target: '#tour-nav-money',
      placement: isMobile ? 'top' : 'right',
      title: 'Money',
      content: 'Track every rupee. P&L by month, collected vs pending, expense tracking, profit, and your 12-month gig volume trend — all in one place.',
    },
    {
      target: '#tour-nav-inventory',
      placement: isMobile ? 'top' : 'right',
      title: typeConfig.invLabel,
      content: `Track your ${typeConfig.invLabel.toLowerCase()} by category, log quantities and condition, and get alerts when equipment needs service or repair.`,
    },
    {
      target: '#tour-nav-profile',
      placement: isMobile ? 'top' : 'right',
      title: 'My Page',
      content: 'Preview your public profile exactly as clients see it. Share your Tendr link or a direct tracking link with a single tap.',
    },
    {
      target: '#tour-nav-calendar',
      placement: isMobile ? 'top' : 'right',
      title: 'Availability',
      content: 'Mark your available and blocked dates so Tendr customers only see you for events you can actually take.',
    },
    {
      target: '#tour-nav-market',
      placement: isMobile ? 'top' : 'right',
      title: 'Grow',
      content: 'Your marketing toolkit — generate a shareable flyer for WhatsApp or Instagram, and build your personal link hub with your portfolio, showreel, and booking link.',
    },
  ];

  const COND_COLOR = { 'Good': { bg:'rgba(22,163,74,0.08)', color:'#16A34A', dot:'#16A34A' }, 'Needs Service': { bg:'rgba(217,119,6,0.08)', color:'#D97706', dot:'#D97706' }, 'Out of Order': { bg:'rgba(220,38,38,0.08)', color:'#DC2626', dot:'#DC2626' } };
  const INV_CATS    = typeConfig.invCats;

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#FAF7F2', fontFamily:font }}>
      {/* Shared suggestions for photo/video category inputs — always rendered so
          both the photo grid and the "Add Video Link" modal can reference it
          regardless of which tab is open or whether any photos exist yet. */}
      <datalist id="photo-category-suggestions">
        <option value="Wedding" /><option value="Corporate" /><option value="Birthday" /><option value="Behind the Scenes" />
      </datalist>

      {/* ── Sidebar (desktop) ── */}
      {!isMobile && (() => {
        const SIDEBAR_GROUPS = [
          {
            key: 'EVENTS',
            label: 'Events',
            icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
            items: NAV_ITEMS.filter(n => ['EVENTS','SCHEDULE'].includes(n.group)),
          },
          {
            key: 'MONEY',
            label: 'Money',
            icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
            items: NAV_ITEMS.filter(n => n.group === 'MONEY'),
          },
          {
            key: 'MANAGE',
            label: 'Manage',
            icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M16.24 7.76a6 6 0 0 1 0 8.49M4.93 4.93a10 10 0 0 0 0 14.14M7.76 7.76a6 6 0 0 0 0 8.49"/></svg>,
            items: NAV_ITEMS.filter(n => ['MANAGE','ARTIST'].includes(n.group)),
          },
          {
            key: 'GROW',
            label: 'Grow',
            icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
            items: NAV_ITEMS.filter(n => n.group === 'GROW'),
          },
        ];

        const activeBadge = (key) => {
          if (key==='home' && todaysGigs.length>0) return <span style={{ fontSize:9, fontWeight:700, background:'rgba(22,163,74,0.15)', color:'#16A34A', borderRadius:100, padding:'1px 5px' }}>{todaysGigs.length}</span>;
          if (key==='work' && (pendingCount+bookings.filter(b=>b.status==='Pending').length)>0) return <span style={{ fontSize:9, fontWeight:700, background:'rgba(220,38,38,0.12)', color:'#DC2626', borderRadius:100, padding:'1px 5px' }}>{pendingCount+bookings.filter(b=>b.status==='Pending').length}</span>;
          if (key==='inventory' && inventory.filter(i=>i.condition==='Needs Service'||i.condition==='Out of Order').length>0) return <span style={{ fontSize:9, fontWeight:700, background:'rgba(220,38,38,0.1)', color:'#DC2626', borderRadius:100, padding:'1px 5px' }}>!</span>;
          return null;
        };

        return (
          <div style={{ width:sideW, background:'linear-gradient(170deg, #FFF8EE 0%, #FDECD0 55%, #F9DDB0 100%)', borderRight:'1px solid rgba(196,122,46,0.14)', position:'fixed', top:0, left:0, bottom:0, display:'flex', flexDirection:'column', zIndex:100 }}>
            <div style={{ padding:'18px 16px 14px', borderBottom:'1px solid rgba(196,122,46,0.13)', cursor:'pointer' }} onClick={() => navigate('/')}>
              <img src={logo} alt="Tendr" style={{ height:28, display:'block', marginBottom:10 }} />
              <div style={{ fontSize:13.5, fontWeight:800, color:'#3A1A06', lineHeight:1.2 }}>{vendorName}</div>
              {serviceType && <div style={{ fontSize:11, color:'#C47A2E', fontWeight:600, marginTop:2 }}>{serviceType}</div>}
            </div>

            <nav style={{ padding:'12px 12px', flex:1, overflowY:'auto' }}>
              {SIDEBAR_GROUPS.map(group => {
                const isOpen = openGroup === group.key;
                const hasActive = group.items.some(i => i.key === tab);
                return (
                  <div key={group.key} style={{ marginBottom:3 }}>
                    <button
                      onClick={() => setOpenGroup(isOpen ? null : group.key)}
                      style={{ width:'100%', padding:'10px 12px', borderRadius:10, border:'none',
                        background: hasActive ? 'rgba(196,122,46,0.13)' : isOpen ? 'rgba(196,122,46,0.06)' : 'transparent',
                        color: hasActive ? '#6B3A1F' : '#8B5E3C',
                        cursor:'pointer', fontFamily:font, fontSize:14, fontWeight: hasActive ? 700 : 600,
                        display:'flex', alignItems:'center', gap:10, textAlign:'left', transition:'all 0.15s' }}>
                      <span style={{ color: hasActive ? '#C47A2E' : '#BFA080', display:'flex', flexShrink:0 }}>{group.icon}</span>
                      <span style={{ flex:1 }}>{group.label}</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={hasActive?'#C47A2E':'#BFA080'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                        style={{ transition:'transform 0.2s', transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', flexShrink:0 }}>
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </button>

                    {isOpen && (
                      <div style={{ paddingLeft:14, paddingTop:2, paddingBottom:6 }}>
                        {group.items.map(item => {
                          const active = tab === item.key;
                          const badge = activeBadge(item.key);
                          return (
                            <button key={item.key} id={`tour-nav-${item.key}`}
                              onClick={() => setTab(item.key)}
                              style={{ width:'100%', padding:'6px 10px', border:'none', background:'none',
                                color: active ? '#C47A2E' : '#7A4A28',
                                cursor:'pointer', fontFamily:font, fontSize:13, fontWeight: active ? 700 : 400,
                                textAlign:'left', display:'flex', alignItems:'center', gap:6,
                                textDecoration: active ? 'none' : 'none', transition:'color 0.12s' }}>
                              {active && <span style={{ width:3, height:3, borderRadius:'50%', background:'#C47A2E', flexShrink:0 }}/>}
                              {!active && <span style={{ width:3, flexShrink:0 }}/>}
                              {item.label}
                              {badge}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div style={{ padding:'8px 12px 16px', borderTop:'1px solid rgba(196,122,46,0.13)' }}>
              <button onClick={toggleLang} style={{ width:'100%', padding:'8px 12px', borderRadius:10, border:'1px solid rgba(196,122,46,0.22)', background:'rgba(196,122,46,0.07)', color:'#8B5E3C', cursor:'pointer', fontFamily:font, fontSize:12.5, fontWeight:700, display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                {t('langToggle')}
              </button>
              <button onClick={() => navigate('/vendor/chats')} style={{ width:'100%', padding:'8px 12px', borderRadius:10, border:'none', background:'transparent', color:'#9B7450', cursor:'pointer', fontFamily:font, fontSize:13, display:'flex', alignItems:'center', gap:10, marginBottom:1 }}>
                {dsic(<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>)} {t('navChats')}
              </button>
              <button onClick={() => navigate('/vendor/profile')} style={{ width:'100%', padding:'8px 12px', borderRadius:10, border:'none', background:'transparent', color:'#9B7450', cursor:'pointer', fontFamily:font, fontSize:13, display:'flex', alignItems:'center', gap:10, marginBottom:1 }}>
                {dsic(<><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></>)} {t('navEditProfile')}
              </button>
              <button onClick={() => dispatch(logout()).then(() => navigate('/'))} style={{ width:'100%', padding:'8px 12px', borderRadius:10, border:'none', background:'transparent', color:'rgba(220,38,38,0.7)', cursor:'pointer', fontFamily:font, fontSize:13, display:'flex', alignItems:'center', gap:10 }}>
                {dsic(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>)} {t('navSignOut')}
              </button>
            </div>
          </div>
        );
      })()}

      {/* ── Main content ── */}
      <div style={{ flex:1, marginLeft:isMobile?0:sideW, display:'flex', flexDirection:'column', minHeight:'100vh' }}>

        {/* Top bar */}
        <div style={{ background:'#fff', borderBottom:'1px solid rgba(196,122,46,0.1)', padding:'0 18px', height:54, display:'flex', alignItems:'center', justifyContent:'space-between', position:'sticky', top:0, zIndex:90, flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            {isMobile && <img src={logo} alt="Tendr" style={{ height:26, cursor:'pointer' }} onClick={() => navigate('/')} />}
            <div style={{ fontSize:15, fontWeight:800, color:ink }}>{NAV_ITEMS.find(n=>n.key===tab)?.label}</div>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            {isMobile && (
              <button onClick={toggleLang} style={{ padding:'5px 10px', borderRadius:8, border:'1px solid rgba(196,122,46,0.22)', background:'transparent', color:gold, fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>
                {t('langToggle')}
              </button>
            )}
            {tab==='work' && ['outside','manual'].includes(workSubTab) && <button onClick={() => setModal('add')}    style={{ padding:'7px 14px', borderRadius:9, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>+ {terms==='Shows'?t('addShow'):t('addGig')}</button>}
            {tab==='docs'   && <button onClick={() => { setEditQuote(null); setQuoteModal(true); }}    style={{ padding:'7px 14px', borderRadius:9, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>{t('newQuote')}</button>}
            {tab==='inventory' && !tabLocked && <button onClick={() => setInvModal(true)}  style={{ padding:'7px 14px', borderRadius:9, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>{t('addItem')}</button>}
            {tab==='profile'   && <button onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/vendor/${vendorId}`).then(() => showToast(t('profileLinkCopied'))); }}
              style={{ padding:'7px 14px', borderRadius:9, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>{t('copyLink')}</button>}
            {tab==='profile'   && <button onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/vendor/${vendorId}?src=direct`).then(() => showToast(t('directLinkCopied'))); }}
              style={{ padding:'7px 14px', borderRadius:9, border:`1.5px solid ${gold}`, background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>{t('copyDirectLink')}</button>}
            {/* ── Notification Bell ── */}
            {(() => {
              const pendingBookings = bookings.filter(b => b.status === 'Pending');
              const unansweredReviews = vendorReviews.filter(r => !r.vendorResponse);
              const unpaidOrders = outsideOrders.filter(o => (o.amount||0) - (o.paidAmount||0) > 0 && ['Confirmed','Completed'].includes(o.status));
              const tomorrowStr = (() => { const d = new Date(); d.setDate(d.getDate()+1); return d.toISOString().slice(0,10); })();
              const tomorrowGigs = outsideOrders.filter(o => (o.eventDate||'').slice(0,10) === tomorrowStr);
              const notifs = [
                ...pendingBookings.map(b => ({ type:'booking', icon:'🎯', title:`New booking — ${b.customerName||'Customer'}`, sub:`${b.eventType||''} · ${b.eventDate ? new Date(b.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'}) : ''}`, action:() => { setTab('work'); setNotifOpen(false); } })),
                ...unansweredReviews.map(r => ({ type:'review', icon:'⭐', title:`Review from ${r.customerName||'Customer'}`, sub:r.rating ? `${r.rating}/5 — tap to respond` : 'Tap to respond', action:() => { setTab('work'); setWorkSubTab('review'); setNotifOpen(false); } })),
                ...tomorrowGigs.map(g => ({ type:'tomorrow', icon:'📅', title:`Tomorrow: ${g.clientName||g.eventType||'Event'}`, sub:g.eventType||'', action:() => { setTab('work'); setNotifOpen(false); } })),
                ...unpaidOrders.slice(0,3).map(o => ({ type:'payment', icon:'💸', title:`Payment pending — ${o.clientName||'Client'}`, sub:`₹${((o.amount||0)-(o.paidAmount||0)).toLocaleString('en-IN')} outstanding`, action:() => { setTab('money'); setNotifOpen(false); } })),
              ];
              const count = notifs.length;
              return (
                <div ref={notifRef} style={{ position:'relative' }}>
                  <button onClick={() => setNotifOpen(p => !p)} style={{ width:34, height:34, borderRadius:'50%', border:`1.5px solid rgba(196,122,46,${count>0?0.4:0.18})`, background:count>0?'rgba(196,122,46,0.08)':'transparent', color:count>0?gold:'#9B7450', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', position:'relative', flexShrink:0 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                    {count > 0 && <span style={{ position:'absolute', top:-3, right:-3, width:16, height:16, borderRadius:'50%', background:'#DC2626', color:'#fff', fontSize:9, fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center', border:'2px solid #fff' }}>{count > 9 ? '9+' : count}</span>}
                  </button>
                  {notifOpen && (
                    <div style={{ position:'absolute', top:42, right:0, background:'#fff', borderRadius:16, boxShadow:'0 8px 32px rgba(0,0,0,0.16)', border:'1px solid rgba(196,122,46,0.14)', zIndex:300, width:300, maxHeight:400, overflowY:'auto', fontFamily:font }}>
                      <div style={{ padding:'12px 16px 8px', borderBottom:'1px solid rgba(196,122,46,0.1)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                        <div style={{ fontSize:13, fontWeight:800, color:ink }}>Notifications</div>
                        {count > 0 && <span style={{ fontSize:10, fontWeight:700, color:'#DC2626', background:'rgba(220,38,38,0.08)', borderRadius:6, padding:'2px 7px' }}>{count} new</span>}
                      </div>
                      {notifs.length === 0 ? (
                        <div style={{ padding:'24px 16px', textAlign:'center' }}>
                          <div style={{ fontSize:24, marginBottom:8 }}>✅</div>
                          <div style={{ fontSize:13, color:'#9B7450' }}>All caught up! Nothing needs attention.</div>
                        </div>
                      ) : (
                        <div>
                          {notifs.map((n, i) => (
                            <button key={i} onClick={n.action} style={{ width:'100%', padding:'11px 16px', border:'none', background:'none', textAlign:'left', cursor:'pointer', display:'flex', gap:10, alignItems:'flex-start', borderBottom:i<notifs.length-1?'1px solid rgba(196,122,46,0.07)':'none', fontFamily:font, transition:'background 0.12s' }}
                              onMouseEnter={e=>e.currentTarget.style.background='rgba(196,122,46,0.04)'}
                              onMouseLeave={e=>e.currentTarget.style.background='none'}>
                              <span style={{ fontSize:18, flexShrink:0, marginTop:1 }}>{n.icon}</span>
                              <div style={{ flex:1, minWidth:0 }}>
                                <div style={{ fontSize:12.5, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{n.title}</div>
                                <div style={{ fontSize:11, color:'#9B7450', marginTop:1 }}>{n.sub}</div>
                              </div>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2.5" strokeLinecap="round" style={{ flexShrink:0, marginTop:3 }}><polyline points="9 18 15 12 9 6"/></svg>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
            <div ref={profileRef} style={{ position:'relative' }}>
              <button onClick={() => setProfileOpen(p => !p)} style={{ width:34, height:34, borderRadius:'50%', background:`linear-gradient(135deg,${gold},${goldLt})`, border:'none', color:'#fff', fontWeight:800, fontSize:14, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>{initial}</button>
              {profileOpen && (
                <div style={{ position:'absolute', top:42, right:0, background:'#fff', borderRadius:14, boxShadow:'0 8px 28px rgba(0,0,0,0.14)', border:'1px solid rgba(196,122,46,0.14)', zIndex:200, minWidth:180, padding:'8px 0', fontFamily:font }}>
                  <div style={{ padding:'8px 16px 10px', borderBottom:'1px solid rgba(196,122,46,0.1)' }}>
                    <div style={{ fontSize:13, fontWeight:700, color:ink }}>{vendorName}</div>
                    {serviceType && <div style={{ fontSize:11, color:gold, fontWeight:600 }}>{serviceType}</div>}
                  </div>
                  <button onClick={toggleLang} style={{ width:'100%', padding:'9px 16px', border:'none', background:'rgba(196,122,46,0.05)', textAlign:'left', fontSize:13, fontWeight:700, color:gold, cursor:'pointer', fontFamily:font }}>{t('langToggle')}</button>
                  <button onClick={() => { navigate('/vendor/profile'); setProfileOpen(false); }} style={{ width:'100%', padding:'9px 16px', border:'none', background:'none', textAlign:'left', fontSize:13, fontWeight:600, color:ink, cursor:'pointer', fontFamily:font }}>{t('navEditProfile')}</button>
                  <button onClick={() => { navigate('/vendor/chats'); setProfileOpen(false); }} style={{ width:'100%', padding:'9px 16px', border:'none', background:'none', textAlign:'left', fontSize:13, fontWeight:600, color:ink, cursor:'pointer', fontFamily:font }}>{t('navChats')}</button>
                  <div style={{ borderTop:'1px solid rgba(196,122,46,0.1)', margin:'4px 0' }} />
                  <button onClick={() => dispatch(logout()).then(() => navigate('/'))} style={{ width:'100%', padding:'9px 16px', border:'none', background:'none', textAlign:'left', fontSize:13, fontWeight:600, color:'#DC2626', cursor:'pointer', fontFamily:font }}>{t('navSignOut')}</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Trial countdown banner */}
        {!trialExpired && (
          <div style={{ background: trialUrgent ? 'rgba(220,38,38,0.08)' : 'rgba(196,122,46,0.07)', borderBottom: `1px solid ${trialUrgent ? 'rgba(220,38,38,0.2)' : 'rgba(196,122,46,0.15)'}`, padding:'8px 18px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:12, flexShrink:0 }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <span style={{ fontSize:16 }}>{trialUrgent ? '⚠️' : '⏳'}</span>
              <div>
                <span style={{ fontSize:12.5, fontWeight:700, color: trialUrgent ? '#DC2626' : ink }}>
                  {trialDaysLeft > 0 ? `${trialDaysLeft} day${trialDaysLeft !== 1 ? 's' : ''} left in your free trial` : `${trialHoursLeft} hour${trialHoursLeft !== 1 ? 's' : ''} left in your free trial`}
                </span>
                <span style={{ fontSize:11.5, color:'#9B7450', marginLeft:8, display: isMobile ? 'none' : 'inline' }}>Upgrade to keep full access to your dashboard</span>
              </div>
            </div>
            <a href="https://wa.me/919211668427?text=I%20want%20to%20upgrade%20my%20Tendr%20vendor%20plan" target="_blank" rel="noopener noreferrer"
              style={{ padding:'6px 14px', borderRadius:8, background: trialUrgent ? '#DC2626' : `linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:12, fontWeight:700, textDecoration:'none', whiteSpace:'nowrap', flexShrink:0, fontFamily:font }}>
              Upgrade Now
            </a>
          </div>
        )}

        {/* Page body */}
        <div style={{ flex:1, padding:isMobile?'16px 14px 88px':'24px 28px 48px' }}>

          {/* ── HOME ── */}
          {tab === 'home' && (
            <>
              {/* Greeting + compact month stat row */}
              <div style={{ marginBottom:18 }}>
                <div style={{ fontSize:isMobile?20:24, fontWeight:800, color:ink, marginBottom:12 }}>
                  {new Date().getHours()<12?t('greetMorning'):new Date().getHours()<17?t('greetAfternoon'):t('greetEvening')}, {vendorName.split(' ')[0]}
                </div>
                {/* 3-stat compact row: This Month */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8 }}>
                  {[
                    { label: new Date().toLocaleDateString('en-IN',{month:'short'})+' gigs', value: thisMonthOutside, color: gold },
                    { label: 'Collected', value: thisMonthCollected > 0 ? `₹${thisMonthCollected >= 1000 ? (thisMonthCollected/1000).toFixed(1)+'k' : thisMonthCollected.toLocaleString('en-IN')}` : '₹0', color: '#16A34A' },
                    { label: 'Profit', value: thisMonthProfit > 0 ? `₹${thisMonthProfit >= 1000 ? (thisMonthProfit/1000).toFixed(1)+'k' : thisMonthProfit.toLocaleString('en-IN')}` : '₹0', color: thisMonthProfit > 0 ? '#16A34A' : '#9B7450' },
                  ].map(({ label, value, color }) => (
                    <div key={label} style={{ background:'#fff', borderRadius:12, padding:'10px 12px', border:'1px solid rgba(196,122,46,0.1)', textAlign:'center' }}>
                      <div style={{ fontSize:isMobile?15:17, fontWeight:800, color, fontVariantNumeric:'tabular-nums' }}>{value}</div>
                      <div style={{ fontSize:10.5, color:'#9B7450', fontWeight:600, marginTop:2, textTransform:'uppercase', letterSpacing:'0.04em' }}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick actions */}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:18 }}>
                {[
                  { label:'View Public Profile', icon:'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', action:() => window.open(`${window.location.origin}/vendor/${vendorId}`, '_blank'), accent:gold },
                  { label:'Share Profile', icon:'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13', action:() => { navigator.clipboard?.writeText(`${window.location.origin}/vendor/${vendorId}`).then(() => showToast(t('profileLinkCopied'))); }, accent:'#16A34A' },
                  { label:'New Quote', icon:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8', action:() => { setEditQuote(null); setQuoteModal(true); }, accent:'#7C3AED' },
                  { label:'Edit Profile', icon:'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z', action:() => setTab('profile'), accent:'#9B7450' },
                ].map((a, i) => (
                  <button key={i} onClick={a.action} style={{ padding:'12px 14px', borderRadius:14, background:'#fff', border:'1px solid rgba(196,122,46,0.12)', display:'flex', alignItems:'center', gap:10, cursor:'pointer', fontFamily:font, boxShadow:'0 2px 8px rgba(28,10,4,0.04)', textAlign:'left' }}>
                    <div style={{ width:34, height:34, borderRadius:10, background:`${a.accent}18`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={a.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={a.icon}/></svg>
                    </div>
                    <span style={{ fontSize:13, fontWeight:600, color:ink }}>{a.label}</span>
                  </button>
                ))}
              </div>

              {/* Business Tools shortcut */}
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#9B7450', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Business Tools</div>
                <button onClick={() => setTab('tools')}
                  style={{ width:'100%', padding:'14px 18px', borderRadius:14, background:'#fff', border:'1.5px solid rgba(196,122,46,0.18)', display:'flex', alignItems:'center', gap:14, cursor:'pointer', fontFamily:font, boxShadow:'0 2px 8px rgba(28,10,4,0.04)', textAlign:'left' }}>
                  <div style={{ width:40, height:40, borderRadius:12, background:'rgba(124,58,237,0.1)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13.5, fontWeight:800, color:ink }}>Quotes · Invoices · Contracts</div>
                    <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>Create PDFs, use templates, manage estimates</div>
                  </div>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C47A2E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                </button>
              </div>

              {/* Milestone banner */}
              {showMilestone && (
                <div style={{ background:'linear-gradient(135deg,rgba(204,171,74,0.13),rgba(196,122,46,0.07))', borderRadius:16, padding:'14px 18px', marginBottom:16, border:'1.5px solid rgba(196,122,46,0.22)', display:'flex', alignItems:'center', gap:14 }}>
                  <div style={{ fontSize:34, flexShrink:0 }}>🎉</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>{currentMilestone}+ {t('milestone')}</div>
                    <div style={{ fontSize:12, color:'#9B7450', marginTop:2 }}>{t('milestoneShare')}</div>
                  </div>
                  <button onClick={() => dismissMilestone(currentMilestone)} style={{ width:26, height:26, borderRadius:'50%', border:'none', background:'rgba(196,122,46,0.12)', color:'#9B7450', cursor:'pointer', fontSize:15, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:font }}>×</button>
                </div>
              )}

              {/* Reminders alert */}
              {activeReminders.length > 0 && (
                <div style={{ background:'rgba(37,99,235,0.05)', border:'1.5px solid rgba(37,99,235,0.18)', borderRadius:14, padding:'12px 16px', marginBottom:16 }}>
                  <div style={{ fontSize:13, fontWeight:800, color:'#1D4ED8', marginBottom:8 }}>🔔 {activeReminders.length} {t('reminders')}{lang==='en'&&activeReminders.length!==1?'s':''} {t('remindersFor')}</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {activeReminders.slice(0,4).map((r,i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, padding:'8px 12px', background:'rgba(37,99,235,0.05)', borderRadius:10 }}>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:12.5, fontWeight:700, color:'#1D4ED8', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.order.clientName} · {r.order.eventType||'Event'}</div>
                          <div style={{ fontSize:11, color:'#9B7450', marginTop:2 }}>{r.label} — {r.order.eventDate ? new Date(r.order.eventDate).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'}) : ''}</div>
                        </div>
                        {r.order.clientPhone && (
                          <a href={`https://wa.me/91${r.order.clientPhone.replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${r.order.clientName}, just a reminder about your ${r.order.eventType||'event'}${r.order.eventDate?' on '+new Date(r.order.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):''} 🎉`)}`}
                            target="_blank" rel="noopener noreferrer"
                            style={{ padding:'5px 10px', borderRadius:8, background:'#25D366', color:'#fff', fontSize:11, fontWeight:700, textDecoration:'none', flexShrink:0 }}>WA</a>
                        )}
                        <button onClick={() => setTab('work')} style={{ padding:'5px 10px', borderRadius:8, border:'1.5px solid rgba(37,99,235,0.25)', background:'transparent', color:'#2563EB', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:font, flexShrink:0 }}>View</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Date clash alert — same date/time overlap, any vendor type */}
              {gigConflicts.size>0 && (
                <div style={{ background:'rgba(220,38,38,0.05)', border:'1.5px solid rgba(220,38,38,0.18)', borderRadius:14, padding:'12px 16px', marginBottom:16, display:'flex', gap:10, alignItems:'flex-start' }}>
                  <span style={{ color:'#DC2626', flexShrink:0 }}>{dsic(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:'#DC2626', marginBottom:2 }}>{t('conflictTitle')}</div>
                    <div style={{ fontSize:12, color:'#9B7450' }}>{gigConflicts.size} {lang==='en'?`gig${gigConflicts.size!==1?'s':''} overlap on the same date and time.`:t('conflictMsg')}</div>
                  </div>
                  <button onClick={() => setTab('work')} style={{ fontSize:12, fontWeight:700, color:'#DC2626', background:'none', border:'none', cursor:'pointer', fontFamily:font, flexShrink:0, padding:0 }}>View →</button>
                </div>
              )}

              {/* Equipment clash alert — same gear booked for two same-day events */}
              {equipmentConflicts.size>0 && (
                <div style={{ background:'rgba(220,38,38,0.05)', border:'1.5px solid rgba(220,38,38,0.18)', borderRadius:14, padding:'12px 16px', marginBottom:16, display:'flex', gap:10, alignItems:'flex-start' }}>
                  <span style={{ color:'#DC2626', flexShrink:0 }}>{dsic(<><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 3v4M8 3v4"/></>)}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:'#DC2626', marginBottom:2 }}>Equipment double-booked</div>
                    <div style={{ fontSize:12, color:'#9B7450' }}>{equipmentConflicts.size} order{equipmentConflicts.size!==1?'s':''} share gear with another event on the same date — check what's actually free.</div>
                  </div>
                  <button onClick={() => setTab('work')} style={{ fontSize:12, fontWeight:700, color:'#DC2626', background:'none', border:'none', cursor:'pointer', fontFamily:font, flexShrink:0, padding:0 }}>View →</button>
                </div>
              )}

              {/* UPI / payout not set up */}
              {!vendorUPI.trim() && (
                <div style={{ background:'rgba(217,119,6,0.05)', border:'1.5px solid rgba(217,119,6,0.18)', borderRadius:14, padding:'12px 16px', marginBottom:16, display:'flex', gap:10, alignItems:'center' }}>
                  <span style={{ fontSize:20, flexShrink:0 }}>💳</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:'#D97706', marginBottom:2 }}>No UPI ID on file</div>
                    <div style={{ fontSize:12, color:'#9B7450' }}>Add one so clients can pay you directly from a payment request link.</div>
                  </div>
                  <button onClick={() => { const upi = window.prompt('Enter your UPI ID (e.g. yourname@okaxis)'); if (upi && upi.trim()) saveUPI(upi.trim()); }}
                    style={{ fontSize:12, fontWeight:700, color:'#D97706', background:'none', border:'none', cursor:'pointer', fontFamily:font, flexShrink:0, padding:0, whiteSpace:'nowrap' }}>Add →</button>
                </div>
              )}

              {/* Next event countdown card */}
              {nextEvent ? (
                <div style={{ background:`linear-gradient(135deg,${ink},#3D2510)`, borderRadius:20, padding:'20px 22px', marginBottom:18, color:'#fff', position:'relative', overflow:'hidden' }}>
                  <div style={{ position:'absolute', top:-24, right:-24, width:110, height:110, borderRadius:'50%', background:'rgba(196,122,46,0.07)', pointerEvents:'none' }} />
                  <div style={{ position:'absolute', bottom:-28, right:55, width:80, height:80, borderRadius:'50%', background:'rgba(204,171,74,0.05)', pointerEvents:'none' }} />
                  <div style={{ fontSize:10, fontWeight:700, letterSpacing:'0.14em', textTransform:'uppercase', color:'rgba(255,255,255,0.4)', marginBottom:5 }}>
                    {daysUntilNext===0 ? '🔴 HAPPENING TODAY' : daysUntilNext===1 ? '⏰ TOMORROW' : `📅 IN ${daysUntilNext} DAYS`}
                  </div>
                  <div style={{ fontSize:isMobile?18:20, fontWeight:800, marginBottom:2, color:'#fff' }}>
                    {nextEvent.customerName||nextEvent.clientName||'Client'}
                  </div>
                  <div style={{ fontSize:13, color:'#CCAB4A', fontWeight:600, marginBottom:16 }}>
                    {[nextEvent.eventType, nextEvent.eventDate && new Date(nextEvent.eventDate).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'}), nextEvent.startTime && `${nextEvent.startTime}${nextEvent.endTime?` – ${nextEvent.endTime}`:''}`].filter(Boolean).join(' · ')}
                  </div>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                    {(nextEvent.clientPhone||nextEvent.customerPhone) && (
                      <a href={`tel:${nextEvent.clientPhone||nextEvent.customerPhone}`}
                        style={{ padding:'8px 16px', borderRadius:10, background:'rgba(255,255,255,0.13)', color:'#fff', fontSize:12.5, fontWeight:700, textDecoration:'none', flexShrink:0 }}>
                        {t('callClient')}
                      </a>
                    )}
                    {(nextEvent.clientPhone||nextEvent.customerPhone) && (
                      <a href={`https://wa.me/91${(nextEvent.clientPhone||nextEvent.customerPhone||'').replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${nextEvent.customerName||nextEvent.clientName||'there'}, just confirming I'll be there for your ${nextEvent.eventType||'event'}${nextEvent.eventDate?' on '+new Date(nextEvent.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):''} 🎉`)}`}
                        target="_blank" rel="noopener noreferrer"
                        style={{ padding:'8px 16px', borderRadius:10, background:'#25D366', color:'#fff', fontSize:12.5, fontWeight:700, textDecoration:'none', flexShrink:0 }}>
                        WhatsApp
                      </a>
                    )}
                    <button onClick={() => setTab('work')}
                      style={{ padding:'8px 16px', borderRadius:10, background:'rgba(255,255,255,0.07)', color:'rgba(255,255,255,0.65)', fontSize:12.5, fontWeight:600, border:'none', cursor:'pointer', fontFamily:font, flexShrink:0 }}>
                      {t('viewDetails')}
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setModal('add')} style={{ width:'100%', background:`linear-gradient(135deg,${gold},${goldLt})`, borderRadius:18, padding:'20px 22px', marginBottom:18, border:'none', cursor:'pointer', fontFamily:font, textAlign:'left', boxShadow:'0 4px 18px rgba(196,122,46,0.28)', display:'flex', alignItems:'center', gap:16 }}>
                  <div style={{ width:48, height:48, borderRadius:14, background:'rgba(255,255,255,0.18)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, flexShrink:0 }}>+</div>
                  <div>
                    <div style={{ fontSize:16, fontWeight:800, color:'#fff', marginBottom:2 }}>{t('logGig')} {lang==='en'?term.toLowerCase():''}</div>
                    <div style={{ fontSize:12.5, color:'rgba(255,255,255,0.78)' }}>{t('logGigSub')}</div>
                  </div>
                </button>
              )}

              {/* Today's Gigs — events happening today */}
              {todaysGigs.length > 0 && (
                <div style={{ background:'#fff', borderRadius:18, padding:'16px 20px', border:'1.5px solid rgba(22,163,74,0.18)', marginBottom:18 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>
                      Today's {todaysGigs.length === 1 ? term : terms}
                      <span style={{ fontSize:11, fontWeight:700, background:'rgba(22,163,74,0.1)', color:'#16A34A', borderRadius:100, padding:'2px 7px', marginLeft:8 }}>{todaysGigs.length}</span>
                    </div>
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {todaysGigs.map((g, i) => (
                      <div key={g._id||i} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 12px', background:'rgba(22,163,74,0.04)', borderRadius:12, border:'1px solid rgba(22,163,74,0.1)' }}>
                        <div style={{ width:36, height:36, borderRadius:'50%', background:'rgba(22,163,74,0.1)', display:'flex', alignItems:'center', justifyContent:'center', color:'#16A34A', fontWeight:800, fontSize:14, flexShrink:0 }}>{g.customerName?.charAt(0)?.toUpperCase()||g.clientName?.charAt(0)?.toUpperCase()||'?'}</div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:13, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{g.customerName||g.clientName||'Client'}</div>
                          <div style={{ fontSize:11.5, color:'#9B7450' }}>{[g.eventType, g.startTime&&`${g.startTime}${g.endTime?`–${g.endTime}`:''}`].filter(Boolean).join(' · ')}</div>
                        </div>
                        <div style={{ textAlign:'right', flexShrink:0 }}>
                          {(g.amount||0) > 0 && <div style={{ fontSize:13, fontWeight:700, color:ink }}>₹{Number(g.amount).toLocaleString('en-IN')}</div>}
                          <div style={{ fontSize:10, fontWeight:700, color:'#16A34A' }}>TODAY</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pending payments — shown only when money is owed */}
              {pendingPayments.length>0 && (
                <div style={{ background:'#fff', borderRadius:18, padding:'16px 20px', border:'1.5px solid rgba(217,119,6,0.2)', marginBottom:18 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                    <div>
                      <div style={{ fontSize:14, fontWeight:800, color:ink }}>
                        {t('collectPayment')}
                        <span style={{ fontSize:11, fontWeight:700, color:'#D97706', background:'rgba(217,119,6,0.1)', borderRadius:100, padding:'2px 7px', marginLeft:6 }}>{pendingPayments.length}</span>
                      </div>
                      <div style={{ fontSize:12, color:'#9B7450', marginTop:1 }}>₹{totalDue.toLocaleString('en-IN')} outstanding</div>
                    </div>
                    <button onClick={() => setTab('work')} style={{ fontSize:12, fontWeight:700, color:gold, background:'none', border:'none', cursor:'pointer', fontFamily:font }}>All →</button>
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                    {pendingPayments.slice(0,3).map(o => (
                      <div key={o._id} style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', background:'#FFFCF5', borderRadius:10, border:'1px solid rgba(217,119,6,0.1)' }}>
                        <div style={{ width:32, height:32, borderRadius:'50%', background:'rgba(217,119,6,0.1)', display:'flex', alignItems:'center', justifyContent:'center', color:'#D97706', fontWeight:800, fontSize:13, flexShrink:0 }}>{o.clientName?.charAt(0)?.toUpperCase()||'?'}</div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:13, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{o.clientName}</div>
                          <div style={{ fontSize:11, color:'#9B7450' }}>{o.eventType||''}</div>
                        </div>
                        <div style={{ fontSize:14, fontWeight:800, color:'#D97706', flexShrink:0 }}>₹{o.due.toLocaleString('en-IN')}</div>
                        {o.clientPhone && (
                          <a href={`https://wa.me/91${o.clientPhone.replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${o.clientName}, gentle reminder that ₹${o.due.toLocaleString('en-IN')} is pending for your ${o.eventType||'event'}. Please arrange payment. Thank you! 🙏`)}`}
                            target="_blank" rel="noopener noreferrer"
                            style={{ padding:'6px 11px', borderRadius:8, background:'#25D366', color:'#fff', fontSize:11, fontWeight:700, textDecoration:'none', flexShrink:0 }}>WA</a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Travel/logistics gap — out-of-town gig soon, hotel not arranged */}
              {travelGaps.length>0 && (
                <div style={{ background:'rgba(217,119,6,0.05)', border:'1.5px solid rgba(217,119,6,0.2)', borderRadius:14, padding:'12px 16px', marginBottom:16, display:'flex', flexDirection:'column', gap:8 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:'#D97706' }}>🧳 Travel not sorted yet</div>
                  {travelGaps.slice(0,3).map(o => (
                    <div key={o._id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, fontSize:12, color:'#9B7450' }}>
                      <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{o.clientName} · {o.eventType||'Event'} — {new Date(o.eventDate).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}</span>
                      <button onClick={() => setModal(o)} style={{ fontSize:11.5, fontWeight:700, color:'#D97706', background:'none', border:'none', cursor:'pointer', fontFamily:font, flexShrink:0 }}>Fix →</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Stale quotes — sent 3+ days ago, no client response */}
              {staleQuotes.length>0 && (
                <div style={{ background:'rgba(37,99,235,0.05)', border:'1.5px solid rgba(37,99,235,0.18)', borderRadius:14, padding:'12px 16px', marginBottom:16, display:'flex', alignItems:'center', gap:10 }}>
                  <span style={{ fontSize:18, flexShrink:0 }}>📄</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:'#1D4ED8', marginBottom:2 }}>{staleQuotes.length} quote{staleQuotes.length!==1?'s':''} awaiting a reply</div>
                    <div style={{ fontSize:12, color:'#9B7450' }}>Sent 3+ days ago with no response — a follow-up often closes it.</div>
                  </div>
                  <button onClick={() => setTab('docs')} style={{ fontSize:12, fontWeight:700, color:'#2563EB', background:'none', border:'none', cursor:'pointer', fontFamily:font, flexShrink:0 }}>View →</button>
                </div>
              )}

              {/* Ask for a review — completed gigs with no review requested yet */}
              {pendingReviewRequests.length>0 && (
                <div style={{ background:'rgba(22,163,74,0.05)', border:'1.5px solid rgba(22,163,74,0.18)', borderRadius:14, padding:'12px 16px', marginBottom:18, display:'flex', flexDirection:'column', gap:8 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:'#16A34A' }}>⭐ Ask for a review</div>
                  {pendingReviewRequests.slice(0,3).map(o => (
                    <div key={o._id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:10 }}>
                      <span style={{ fontSize:12, color:'#9B7450', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{o.clientName} · {o.eventType||'Event'}</span>
                      <a href={`https://wa.me/91${o.clientPhone.replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${o.clientName||'there'}, thank you for having me at your ${o.eventType||'event'}! 🎉 A quick review would mean a lot to me 🙏\n\n${window.location.origin}/rate/${o.reviewToken}`)}`}
                        target="_blank" rel="noopener noreferrer"
                        style={{ padding:'5px 10px', borderRadius:8, background:'#25D366', color:'#fff', fontSize:11, fontWeight:700, textDecoration:'none', flexShrink:0 }}>WA</a>
                    </div>
                  ))}
                </div>
              )}

              {/* Upcoming — next 5 events */}
              {upcomingWeek.length>0 && (
                <div style={{ background:'#fff', borderRadius:18, padding:'16px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:18 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>Coming up</div>
                    <button onClick={() => setTab('work')} style={{ fontSize:12, fontWeight:700, color:gold, background:'none', border:'none', cursor:'pointer', fontFamily:font }}>All {terms.toLowerCase()} →</button>
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {upcomingWeek.slice(0,5).map((g,i) => (
                      <div key={g._id||i} style={{ display:'flex', alignItems:'center', gap:12 }}>
                        <div style={{ width:40, height:40, borderRadius:10, background:'rgba(196,122,46,0.06)', border:'1px solid rgba(196,122,46,0.12)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                          <div style={{ fontSize:14, fontWeight:800, color:gold, lineHeight:1 }}>{new Date(g.eventDate).getDate()}</div>
                          <div style={{ fontSize:9, fontWeight:700, color:'#9B7450', textTransform:'uppercase' }}>{new Date(g.eventDate).toLocaleDateString('en-IN',{month:'short'})}</div>
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:13, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{g.customerName||g.clientName}</div>
                          <div style={{ fontSize:11.5, color:'#9B7450' }}>{[g.eventType, g.startTime&&`${g.startTime}${g.endTime?`–${g.endTime}`:''}`].filter(Boolean).join(' · ')}</div>
                        </div>
                        <div style={{ textAlign:'right', flexShrink:0 }}>
                          {g.amount>0 && <div style={{ fontSize:13, fontWeight:700, color:ink }}>₹{Number(g.amount).toLocaleString('en-IN')}</div>}
                          <div style={{ fontSize:10, fontWeight:700, padding:'1px 6px', borderRadius:100, background:STATUS_COLOR[g.status]?.bg||'rgba(196,122,46,0.08)', color:STATUS_COLOR[g.status]?.color||'#9B7450', display:'inline-block', marginTop:2 }}>{g.status||'Pending'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tendr vs Outside booking breakdown */}
              {(tendrCount > 0 || outsideCount > 0) && (
                <div style={{ background:'#fff', borderRadius:16, border:'1px solid rgba(196,122,46,0.12)', padding:'14px 18px', marginBottom:18 }}>
                  <div style={{ fontSize:12, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:12 }}>Booking Sources</div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                    <div style={{ background:'rgba(196,122,46,0.05)', borderRadius:12, padding:'12px 14px', border:'1.5px solid rgba(196,122,46,0.15)' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:6 }}>
                        <span style={{ fontSize:13, fontWeight:800, color:gold }}>Tendr</span>
                        <span style={{ fontSize:10, fontWeight:700, background:gold, color:'#fff', borderRadius:100, padding:'1px 6px' }}>{tendrCount}</span>
                      </div>
                      <div style={{ fontSize:17, fontWeight:800, color:ink }}>₹{tendrRevenue.toLocaleString('en-IN')}</div>
                      <div style={{ fontSize:11, color:'#9B7450', marginTop:2 }}>Platform bookings</div>
                    </div>
                    <div style={{ background:'rgba(22,163,74,0.04)', borderRadius:12, padding:'12px 14px', border:'1.5px solid rgba(22,163,74,0.15)' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:6 }}>
                        <span style={{ fontSize:13, fontWeight:800, color:'#16A34A' }}>Outside</span>
                        <span style={{ fontSize:10, fontWeight:700, background:'#16A34A', color:'#fff', borderRadius:100, padding:'1px 6px' }}>{outsideCount}</span>
                      </div>
                      <div style={{ fontSize:17, fontWeight:800, color:ink }}>₹{outsideRevenue.toLocaleString('en-IN')}</div>
                      <div style={{ fontSize:11, color:'#9B7450', marginTop:2 }}>Collected ₹{outsideCollected.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Empty state — nothing logged yet */}
              {outsideOrders.length===0 && bookings.length===0 && !nextEvent && (
                <div style={{ textAlign:'center', padding:'32px 20px', background:'#fff', borderRadius:18, border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                  <div style={{ fontSize:36, marginBottom:10 }}>📋</div>
                  <div style={{ fontSize:14, fontWeight:700, color:ink, marginBottom:4 }}>No bookings yet</div>
                  <div style={{ fontSize:13, color:'#9B7450', marginBottom:16, lineHeight:1.55 }}>Start by logging a booking — WhatsApp, referral, direct — it all goes here.</div>
                  <button onClick={() => setModal('add')} style={{ padding:'11px 24px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:700, cursor:'pointer' }}>
                    + Log your first {term.toLowerCase()}
                  </button>
                </div>
              )}

              {/* Share profile card */}
              <div style={{ marginTop:16, padding:'14px 18px', borderRadius:16, background:'rgba(196,122,46,0.05)', border:'1.5px solid rgba(196,122,46,0.14)', display:'flex', alignItems:'center', gap:14 }}>
                <div style={{ fontSize:26, flexShrink:0 }}>🔗</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:ink }}>Share your profile</div>
                  <div style={{ fontSize:11.5, color:'#9B7450', marginTop:2, lineHeight:1.45 }}>Send to clients directly — they can book through Tendr or contact you straight.</div>
                </div>
                <button onClick={() => {
                  const url = `${window.location.origin}/vendor/${vendorId}`;
                  if (navigator.share) { navigator.share({ title: vendorName, text: `Check out ${vendorName} on Tendr`, url }).catch(() => {}); }
                  else { navigator.clipboard?.writeText(url).then(() => showToast('Profile link copied!')); }
                }} style={{ padding:'8px 14px', borderRadius:9, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontFamily:font, fontSize:12.5, fontWeight:700, cursor:'pointer', flexShrink:0 }}>
                  Share
                </button>
              </div>
            </>
          )}

          {/* ── WORK ── */}
          {tab === 'work' && (
            <div>
              {/* Main sub-tab row */}
              <div style={{ display:'flex', gap:2, marginBottom:16, borderBottom:'2px solid rgba(196,122,46,0.1)', overflowX:'auto' }}>
                {[
                  ['tendr',   'Tendr Orders',  allJobs.filter(j=>j._source==='Tendr Explore').length || ''],
                  ['outside', 'Outside Tendr', allJobs.filter(j=>j._source==='Profile Share').length || ''],
                  ['manual',  'Manual Orders', allJobs.filter(j=>j._source==='Manual').length || ''],
                  ['clients', lang==='hi'?'क्लाइंट':'Clients', clientList.length>0?clientList.length:''],
                  ['review',  'Reviews', vendorReviews.filter(r=>!r.vendorResponse).length || ''],
                ].map(([key,label,badge]) => (
                  <button key={key} onClick={() => { setWorkSubTab(key); setOSearch(''); setOFilter('all'); }}
                    style={{ padding:'8px 16px', border:'none', background:'transparent', fontFamily:font, fontSize:13, fontWeight:workSubTab===key?700:500, color:workSubTab===key?gold:'#9B7450', cursor:'pointer', borderBottom:workSubTab===key?`2.5px solid ${gold}`:'2.5px solid transparent', marginBottom:-2, transition:'all 0.15s', display:'flex', alignItems:'center', gap:5, whiteSpace:'nowrap', flexShrink:0 }}>
                    {label}
                    {badge ? <span style={{ fontSize:10.5, fontWeight:700, background:'rgba(196,122,46,0.12)', color:gold, borderRadius:10, padding:'1px 6px' }}>{badge}</span> : null}
                  </button>
                ))}
              </div>

              {/* ── ORDERS — one source per tab (Tendr / Outside Tendr / Manual), same
                  card + 5-action bar on every row ── */}
              {['tendr','outside','manual'].includes(workSubTab) && (() => {
                const SOURCE_BY_KEY = { tendr: 'Tendr Explore', outside: 'Profile Share', manual: 'Manual' };
                const sourceName = SOURCE_BY_KEY[workSubTab];
                const sourceJobs = allJobs.filter(j => j._source === sourceName);
                const visible = jobsBySource(sourceName);
                const isTendrTab = sourceName === 'Tendr Explore';
                const rev = sourceJobs.reduce((s,j) => s + (j.amount||0), 0);
                const col = sourceJobs.reduce((s,j) => s + (j.paidAmount||0), 0);
                return (
                  <div>
                    {!isTendrTab && (
                      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                        <div style={{ fontSize:12, color:'#9B7450' }}>
                          {workSubTab==='outside' ? 'Booked through your own shared profile link — no Tendr commission.' : 'Logged by you — WhatsApp, Instagram, referrals, walk-ins.'}
                        </div>
                        {sourceJobs.length>0 && <button onClick={exportCSV} style={{ padding:'5px 12px', borderRadius:8, border:'1.5px solid rgba(196,122,46,0.2)', background:'#fff', color:'#9B7450', fontFamily:font, fontSize:12, fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:5, flexShrink:0 }}>{dsic(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>)} CSV</button>}
                      </div>
                    )}
                    {gigConflicts.size>0 && sourceJobs.some(j=>gigConflicts.has(j._id)) && (
                      <div style={{ padding:'10px 14px', borderRadius:12, background:'rgba(220,38,38,0.05)', border:'1.5px solid rgba(220,38,38,0.18)', marginBottom:12, display:'flex', alignItems:'center', gap:10 }}>
                        <span style={{ color:'#DC2626' }}>{dsic(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)}</span>
                        <span style={{ fontSize:12.5, color:'#DC2626', fontWeight:600 }}>{gigConflicts.size} time conflict{gigConflicts.size!==1?'s':''} detected</span>
                      </div>
                    )}
                    {workSubTab==='manual' && (
                      <button onClick={() => setModal('add')} style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'12px 16px', borderRadius:12, border:'1.5px dashed rgba(37,211,102,0.45)', background:'rgba(37,211,102,0.06)', cursor:'pointer', fontFamily:font, marginBottom:12, textAlign:'left' }}>
                        <span style={{ fontSize:20 }}>📲</span>
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:13, fontWeight:700, color:'#15803D' }}>Log a WhatsApp / Direct Booking</div>
                          <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>Record bookings from WhatsApp, Instagram, referrals or walk-ins</div>
                        </div>
                        <span style={{ fontSize:14, color:'#15803D', fontWeight:700 }}>+</span>
                      </button>
                    )}
                    {sourceJobs.length>0 && (
                      <div style={{ display:'flex', gap:8, marginBottom:12, flexWrap:'wrap' }}>
                        {['all','Pending','Confirmed','Completed','Cancelled'].map(s => {
                          const n = s==='all' ? sourceJobs.length : sourceJobs.filter(j=>j.status===s).length;
                          if (s!=='all' && n===0) return null;
                          const active = oFilter===s||(s==='all'&&oFilter==='all');
                          return (
                            <button key={s} onClick={() => setOFilter(s==='all'?'all':s)}
                              style={{ padding:'5px 13px', borderRadius:100, fontSize:12, fontWeight:700, fontFamily:font, cursor:'pointer', border:'1.5px solid', borderColor:active?gold:'rgba(196,122,46,0.2)', background:active?gold:'#fff', color:active?'#fff':'#9B7450', transition:'all 0.15s' }}>
                              {s==='all'?'All':s} ({n})
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <input value={oSearch} onChange={e => setOSearch(e.target.value)} placeholder="Search by name, event type, or phone…"
                      style={{ width:'100%', maxWidth:380, padding:'9px 14px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#fff', boxSizing:'border-box', marginBottom:14 }} />
                    {(loading || outsideLoading) ? <div style={{ textAlign:'center', padding:'24px', color:'#9B7450' }}>Loading…</div>
                    : visible.length===0 ? (
                      <div style={{ background:'#fff', borderRadius:16, padding:'40px 24px', textAlign:'center', border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                        <div style={{ fontSize:36, marginBottom:10 }}>📋</div>
                        <div style={{ fontSize:15, fontWeight:700, color:ink, marginBottom:6 }}>{sourceJobs.length===0?`No ${terms.toLowerCase()} yet`:`No ${terms.toLowerCase()} match`}</div>
                        {sourceJobs.length===0 && isTendrTab && <div style={{ fontSize:13, color:'#9B7450', maxWidth:300, margin:'0 auto' }}>Clients browsing Tendr will book you here automatically.</div>}
                        {sourceJobs.length===0 && !isTendrTab && <>
                          <div style={{ fontSize:13, color:'#9B7450', marginBottom:16, maxWidth:300, margin:'0 auto 16px' }}>{workSubTab==='outside' ? 'Share your Tendr profile link — enquiries land here automatically.' : 'Log a WhatsApp, Instagram, referral or walk-in booking to track it here.'}</div>
                          <button onClick={() => setModal('add')} style={{ padding:'10px 22px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:700, cursor:'pointer' }}>+ Log Your First {term}</button>
                        </>}
                      </div>
                    ) : (
                      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                        {visible.map(j => (
                          <div key={`${j._source}-${j._id||j.id}`}>
                            {j._type === 'enquiry' ? (
                              <EnquiryCard e={j} font={font} />
                            ) : isTendrTab ? (
                              <BookingCard b={j} font={font} vendorName={vendorName} onDispute={bk => { setDisputeModal(bk); setDisputeText(''); setDisputeReason('Payment issue'); }} />
                            ) : (
                              <div style={{ outline:gigConflicts.has(j._id)?'2px solid #DC2626':'none', borderRadius:14 }}>
                                <OutsideOrderCard order={j} onEdit={setModal} onDelete={deleteOrder} onStatus={setOrderStatus} onRequestPayment={setPayReqModal} vendorName={vendorName} profileUrl={`${window.location.origin}/vendor/${vendorId}`} token={token} serviceType={serviceType} />
                              </div>
                            )}
                            <GigActionBar j={j} font={font}
                              onOpenChat={(job) => openGigChat(job)}
                              onSendQuote={(job) => sendGigDoc(job, 'quote')}
                              onSendInvoice={(job) => sendGigDoc(job, 'invoice')}
                              onRemindPayment={openGigPaymentReminder}
                              onMarkPaymentStatus={markGigPaymentStatus}
                              onConfirm={confirmTendrJob}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    {sourceJobs.length>0 && (
                      <div style={{ display:'flex', gap:20, padding:'14px 18px', borderRadius:14, background:'#fff', border:'1px solid rgba(196,122,46,0.1)', marginTop:16, flexWrap:'wrap' }}>
                        <div><div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Revenue</div><div style={{ fontSize:18, fontWeight:800, color:ink }}>₹{rev.toLocaleString('en-IN')}</div></div>
                        <div><div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Collected</div><div style={{ fontSize:18, fontWeight:800, color:'#16A34A' }}>₹{col.toLocaleString('en-IN')}</div></div>
                        <div><div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Pending</div><div style={{ fontSize:18, fontWeight:800, color:'#D97706' }}>₹{Math.max(0,rev-col).toLocaleString('en-IN')}</div></div>
                      </div>
                    )}
                  </div>
                );
              })()}
              {/* ── CLIENTS VIEW ── */}
              {workSubTab === 'clients' && (
                <div>
                  {clientList.length === 0 ? (
                    <div style={{ background:'#fff', borderRadius:18, padding:'48px 24px', textAlign:'center', border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                      <div style={{ fontSize:40, marginBottom:12 }}>👥</div>
                      <div style={{ fontSize:15, fontWeight:700, color:ink, marginBottom:8 }}>No clients yet</div>
                      <div style={{ fontSize:13, color:'#9B7450', maxWidth:300, margin:'0 auto 18px' }}>Log outside bookings and your client history will build up automatically.</div>
                      <button onClick={() => { setWorkSubTab('manual'); setModal('add'); }}
                        style={{ padding:'11px 24px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:700, cursor:'pointer' }}>
                        + Log First {term}
                      </button>
                    </div>
                  ) : (
                    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                      {/* Summary strip */}
                      <div style={{ display:'flex', gap:16, padding:'14px 18px', borderRadius:14, background:'#fff', border:'1px solid rgba(196,122,46,0.1)', flexWrap:'wrap', marginBottom:4 }}>
                        <div><div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Clients</div><div style={{ fontSize:18, fontWeight:800, color:ink }}>{clientList.length}</div></div>
                        <div><div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Total Revenue</div><div style={{ fontSize:18, fontWeight:800, color:ink }}>₹{clientList.reduce((s,c)=>s+c.totalSpent,0).toLocaleString('en-IN')}</div></div>
                        <div><div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Repeat Clients</div><div style={{ fontSize:18, fontWeight:800, color:gold }}>{clientList.filter(c=>c.gigs.length>1).length}</div></div>
                      </div>

                      {clientList.map((c, i) => {
                        const due = c.totalSpent - c.totalPaid;
                        const phoneDigits = (c.clientPhone||'').replace(/\D/g,'');
                        return (
                          <div key={i} style={{ background:'#fff', borderRadius:14, padding:'14px 16px', border:'1px solid rgba(196,122,46,0.12)' }}>
                            <div style={{ display:'flex', alignItems:'flex-start', gap:12 }}>
                              {/* Avatar */}
                              <div style={{ width:44, height:44, borderRadius:12, background:`linear-gradient(135deg,rgba(196,122,46,0.12),rgba(196,122,46,0.06))`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, border:`1.5px solid rgba(196,122,46,0.15)` }}>
                                <span style={{ fontSize:18, fontWeight:800, color:gold }}>{(c.clientName||'?').charAt(0).toUpperCase()}</span>
                              </div>

                              {/* Info */}
                              <div style={{ flex:1, minWidth:0 }}>
                                <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                                  <span style={{ fontSize:14, fontWeight:800, color:ink }}>{c.clientName}</span>
                                  {(() => {
                                    // Same 3-way split as Jobs: Tendr Explore (platform-brokered),
                                    // Profile Share (customer booked via the vendor's own shared
                                    // link), Manual (vendor typed the whole thing in by hand).
                                    const srcs = new Set(c.gigs.map(g => g._src));
                                    const SRC_TAG = {
                                      'Tendr Explore': { label:'Tendr',          bg:'rgba(196,122,46,0.1)', color:gold },
                                      'Profile Share':  { label:'Outside gigs',   bg:'rgba(14,165,233,0.12)', color:'#0284C7' },
                                      'Manual':         { label:'Manually added', bg:'rgba(124,58,237,0.1)', color:'#7C3AED' },
                                    };
                                    return [...srcs].map(s => SRC_TAG[s]).filter(Boolean).map((tag,ti) => (
                                      <span key={ti} style={{ fontSize:9, fontWeight:700, color:tag.color, background:tag.bg, borderRadius:6, padding:'2px 7px', textTransform:'uppercase', letterSpacing:'0.03em' }}>{tag.label}</span>
                                    ));
                                  })()}
                                  {c.gigs.length > 1 && (
                                    <span style={{ fontSize:9.5, fontWeight:700, background:'rgba(196,122,46,0.1)', color:gold, borderRadius:100, padding:'2px 7px' }}>
                                      {c.gigs.length}× repeat
                                    </span>
                                  )}
                                </div>
                                {c.clientPhone && (
                                  <div style={{ fontSize:12, color:'#9B7450', marginTop:2 }}>{c.clientPhone}</div>
                                )}
                                <div style={{ display:'flex', gap:12, marginTop:6, flexWrap:'wrap' }}>
                                  <div>
                                    <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.07em' }}>{c.gigs.length} {c.gigs.length===1?term:terms}</div>
                                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>₹{c.totalSpent.toLocaleString('en-IN')}</div>
                                  </div>
                                  {due > 0 && (
                                    <div>
                                      <div style={{ fontSize:10, fontWeight:700, color:'#D97706', textTransform:'uppercase', letterSpacing:'0.07em' }}>Pending</div>
                                      <div style={{ fontSize:14, fontWeight:800, color:'#D97706' }}>₹{due.toLocaleString('en-IN')}</div>
                                    </div>
                                  )}
                                  {c.lastEventDate && (
                                    <div>
                                      <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.07em' }}>Last Event</div>
                                      <div style={{ fontSize:12, fontWeight:600, color:ink }}>{c.lastEventType||'Event'} · {new Date(c.lastEventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Action row */}
                            {phoneDigits && (
                              <div style={{ display:'flex', gap:6, marginTop:12 }}>
                                <a href={`tel:${c.clientPhone}`}
                                  style={{ flex:1, padding:'7px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:12, fontWeight:700, textDecoration:'none', textAlign:'center' }}>
                                  📞 Call
                                </a>
                                <a href={`https://wa.me/91${phoneDigits}`} target="_blank" rel="noopener noreferrer"
                                  style={{ flex:1, padding:'7px', borderRadius:9, border:'none', background:'#25D366', color:'#fff', fontFamily:font, fontSize:12, fontWeight:700, textDecoration:'none', textAlign:'center' }}>
                                  WhatsApp
                                </a>
                                {due > 0 && (
                                  <a href={`https://wa.me/91${phoneDigits}?text=${encodeURIComponent(`Hi ${c.clientName}, just a gentle reminder — ₹${due.toLocaleString('en-IN')} is pending from your last event. Please let me know when it's convenient. 🙏 — ${vendorName}`)}`}
                                    target="_blank" rel="noopener noreferrer"
                                    style={{ flex:1.5, padding:'7px', borderRadius:9, border:'none', background:'rgba(217,119,6,0.1)', color:'#D97706', fontFamily:font, fontSize:12, fontWeight:700, textDecoration:'none', textAlign:'center' }}>
                                    Remind Payment
                                  </a>
                                )}
                              </div>
                            )}

                            {/* Gig history */}
                            <div style={{ marginTop:10, borderTop:'1px solid rgba(196,122,46,0.08)', paddingTop:10, display:'flex', flexDirection:'column', gap:4 }}>
                              {c.gigs.slice(0,3).map((g,gi) => (
                                <div key={g._id||gi} style={{ display:'flex', alignItems:'center', gap:8 }}>
                                  <div style={{ width:6, height:6, borderRadius:'50%', background:g.status==='Completed'?'#16A34A':g.status==='Cancelled'?'#DC2626':'#D97706', flexShrink:0 }} />
                                  <div style={{ flex:1, fontSize:11.5, color:'#9B7450' }}>
                                    {[g.eventType, g.eventDate&&new Date(g.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})].filter(Boolean).join(' · ')}
                                  </div>
                                  <div style={{ fontSize:11.5, fontWeight:700, color:ink }}>₹{(g.amount||0).toLocaleString('en-IN')}</div>
                                  <button onClick={() => g._src!=='Tendr Explore' ? setModal(g) : (() => { setWorkSubTab('tendr'); setOSearch(c.clientPhone || c.clientName || ''); })()} style={{ fontSize:10.5, fontWeight:600, color:gold, background:'none', border:'none', cursor:'pointer', fontFamily:font, padding:0 }}>View →</button>
                                </div>
                              ))}
                              {c.gigs.length > 3 && (
                                <div style={{ fontSize:11, color:'#9B7450', paddingLeft:14 }}>+{c.gigs.length-3} more {c.gigs.length-3===1?term:terms}</div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {/* Free-plan lock — shown in place of any gated tab's real content */}
          {tabLocked && (
            <LockedFeaturePanel
              label={{money:'Money & P&L tracking',tools:'Quotes, invoices & contracts',clients:'Client CRM',inventory:isArtist?'Equipment tracker':'Inventory tracker',insights:'Analytics & Insights',market:'Grow (Flyer Builder & promoted placement)'}[tab] || 'This'}
              onUpgrade={handleUpgradePlan} upgrading={upgrading} upgradeError={upgradeError}
            />
          )}

          {/* ── CHAT ── */}
          {tab === 'chat' && (
            <div>
              <div style={{ display:'flex', gap:2, marginBottom:16, borderBottom:'2px solid rgba(196,122,46,0.1)' }}>
                {[['tendr','Tendr Bookings'],['direct','Direct Messages']].map(([key,label]) => (
                  <button key={key} onClick={() => setChatSubTab(key)}
                    style={{ padding:'8px 16px', border:'none', background:'transparent', fontFamily:font, fontSize:13, fontWeight:chatSubTab===key?700:500, color:chatSubTab===key?gold:'#9B7450', cursor:'pointer', borderBottom:chatSubTab===key?`2.5px solid ${gold}`:'2.5px solid transparent', marginBottom:-2, transition:'all 0.15s' }}>
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ background:'#fff', borderRadius:16, border:'1px solid rgba(196,122,46,0.1)', overflow:'hidden' }}>
                {chatSubTab === 'tendr'  && <TendrBookingsTab  token={token} />}
                {chatSubTab === 'direct' && <DirectMessagesTab token={token} />}
              </div>
            </div>
          )}

          {/* ── EARNINGS / P&L ── */}
          {tab === 'money' && !tabLocked && (() => {
            const earnNow = new Date();
            const plMonths = Array.from({ length: 6 }, (_, i) => {
              const d = new Date(earnNow.getFullYear(), earnNow.getMonth() - (5 - i), 1);
              return { label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), year: d.getFullYear(), month: d.getMonth(), revenue: 0, collected: 0, expenses: 0, count: 0 };
            });
            outsideOrders.forEach(o => {
              const d = new Date(o.createdAt || o.eventDate);
              if (isNaN(d)) return;
              const m = plMonths.find(m => m.month === d.getMonth() && m.year === d.getFullYear());
              if (!m) return;
              const orderExpenses = (o.expenses||[]).reduce((s,e) => s+(Number(e.amount)||0), 0);
              const paid = (o.milestones||[]).length > 0
                ? o.milestones.filter(m=>m.paid).reduce((s,m)=>s+(Number(m.amount)||0),0)
                : Number(o.paidAmount)||0;
              m.revenue += Number(o.amount)||0;
              m.collected += paid;
              m.expenses += orderExpenses;
              m.count++;
            });
            // Include Tendr bookings in monthly totals
            bookings.forEach(b => {
              const d = new Date(b.createdAt || b.eventDate);
              if (isNaN(d)) return;
              const m = plMonths.find(m => m.month === d.getMonth() && m.year === d.getFullYear());
              if (!m) return;
              m.revenue += Number(b.amount)||0;
              if (['Completed','Confirmed'].includes(b.status)) m.collected += Number(b.amount)||0;
              m.count++;
            });
            const totalExpensesAll = outsideOrders.reduce((s,o) => s + (o.expenses||[]).reduce((ss,e) => ss+(Number(e.amount)||0), 0), 0);
            const totalRevenue   = outsideRevenue + tendrRevenue;
            const totalCollected = outsideCollected + tendrCollected;
            const netProfit = totalCollected - totalExpensesAll;
            const thisM = plMonths[plMonths.length - 1];
            const prevM = plMonths[plMonths.length - 2];
            const momChange = prevM?.collected > 0 ? Math.round(((thisM.collected - prevM.collected) / prevM.collected) * 100) : null;
            const maxBar = Math.max(...plMonths.map(m => m.revenue), 1);
            return (
              <div>
                {/* Money sub-tab: P&L | Stats */}
                <div style={{ display:'flex', gap:2, marginBottom:18, borderBottom:'2px solid rgba(196,122,46,0.1)' }}>
                  {[['pl','P&L'],['stats','Stats']].map(([key,label]) => (
                    <button key={key} onClick={() => setMoneySubTab(key)}
                      style={{ padding:'8px 18px', border:'none', background:'transparent', fontFamily:font, fontSize:13, fontWeight:moneySubTab===key?700:500, color:moneySubTab===key?gold:'#9B7450', cursor:'pointer', borderBottom:moneySubTab===key?`2.5px solid ${gold}`:'2.5px solid transparent', marginBottom:-2, transition:'all 0.15s', whiteSpace:'nowrap' }}>
                      {label}
                    </button>
                  ))}
                </div>
                {moneySubTab === 'pl' && <>
                {/* Top stats */}
                <div style={{ display:'flex', gap:12, marginBottom:20, flexWrap:'wrap' }}>
                  <Stat label="Total Revenue"  value={totalRevenue>=1000?`₹${(totalRevenue/1000).toFixed(1)}k`:`₹${totalRevenue}`} sub={tendrRevenue>0?`incl. ₹${tendrRevenue.toLocaleString('en-IN')} Tendr`:'all time billed'} icon={dsic(<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></>)} accent="rgba(196,122,46,0.1)" />
                  <Stat label="Total Collected" value={totalCollected>=1000?`₹${(totalCollected/1000).toFixed(1)}k`:`₹${totalCollected}`} sub={`₹${(totalRevenue-totalCollected).toLocaleString('en-IN')} pending`} icon={dsic(<><polyline points="20 6 9 17 4 12"/></>)} accent="rgba(22,163,74,0.1)" />
                  <Stat label="Total Expenses" value={totalExpensesAll>=1000?`₹${(totalExpensesAll/1000).toFixed(1)}k`:`₹${totalExpensesAll}`} sub="materials, travel, labour" icon={dsic(<><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></>)} accent="rgba(220,38,38,0.07)" />
                  <Stat label="Net Profit" value={netProfit>=1000?`₹${(netProfit/1000).toFixed(1)}k`:`₹${netProfit}`} sub={momChange!==null?`${momChange>=0?'+':''}${momChange}% vs last month`:'collected − expenses'} icon={dsic(<><path d="M23 6l-9.5 9.5-5-5L1 18"/><polyline points="17 6 23 6 23 12"/></>)} accent={netProfit>=0?'rgba(22,163,74,0.1)':'rgba(220,38,38,0.07)'} />
                </div>

                {/* Monthly bar chart */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
                    <div style={{ fontSize:15, fontWeight:800, color:ink }}>Monthly Revenue <span style={{ fontSize:12, fontWeight:500, color:'#9B7450' }}>(last 6 months)</span></div>
                    <div style={{ display:'flex', gap:12 }}>
                      {[['#C47A2E','Billed'],['#16A34A','Collected'],['#DC2626','Expenses']].map(([c,l]) => (
                        <span key={l} style={{ display:'flex', alignItems:'center', gap:4, fontSize:11, color:'#9B7450' }}>
                          <span style={{ width:9, height:9, borderRadius:3, background:c, display:'inline-block' }} />{l}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:6, alignItems:'flex-end', height:110, paddingTop:20 }}>
                    {plMonths.map(m => {
                      const rh = Math.max(Math.round((m.revenue/maxBar)*86),0);
                      const ch = Math.max(Math.round((m.collected/maxBar)*86),0);
                      const eh = Math.max(Math.round((m.expenses/maxBar)*86),0);
                      return (
                        <div key={m.label} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', height:'100%' }}>
                          <div style={{ flex:1, width:'100%', display:'flex', alignItems:'flex-end', gap:2, justifyContent:'center' }}>
                            <div style={{ width:'30%', background:'#C47A2E', borderRadius:'3px 3px 0 0', height:`${rh}%`, minHeight:m.revenue>0?3:0, opacity:0.8 }} />
                            <div style={{ width:'30%', background:'#16A34A', borderRadius:'3px 3px 0 0', height:`${ch}%`, minHeight:m.collected>0?3:0, opacity:0.8 }} />
                            <div style={{ width:'30%', background:'#DC2626', borderRadius:'3px 3px 0 0', height:`${eh}%`, minHeight:m.expenses>0?3:0, opacity:0.7 }} />
                          </div>
                          <div style={{ fontSize:9.5, color:'#9B7450', fontWeight:600, marginTop:3, fontFamily:font }}>{m.label}</div>
                        </div>
                      );
                    })}
                  </div>
                  {plMonths.every(m => m.revenue === 0) && <div style={{ textAlign:'center', fontSize:12, color:'#9B7450', marginTop:8 }}>Log outside orders to see revenue trend here</div>}
                </div>

                {/* Yearly event heatmap */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:14 }}>
                    <div style={{ fontSize:15, fontWeight:800, color:ink }}>Event Calendar <span style={{ fontSize:11.5, fontWeight:500, color:'#9B7450' }}>{heatYear}</span></div>
                    <div style={{ fontSize:11, color:'#9B7450' }}>all {terms.toLowerCase()}</div>
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(6,1fr)', gap:8 }}>
                    {heatMap.map(m => {
                      const intensity = m.count / heatMax;
                      const isNow = m.month === new Date().getMonth();
                      return (
                        <div key={m.month} style={{ textAlign:'center', padding:'10px 4px', borderRadius:10, background:`rgba(196,122,46,${0.05+intensity*0.45})`, border:`1.5px solid ${isNow?gold:'rgba(196,122,46,'+(0.1+intensity*0.2)+')'}`, transition:'background 0.2s' }}>
                          <div style={{ fontSize:18, fontWeight:800, color:intensity>0.25?gold:ink, fontVariantNumeric:'tabular-nums' }}>{m.count}</div>
                          <div style={{ fontSize:10, color:'#9B7450', fontWeight:600, marginTop:2, letterSpacing:'0.04em' }}>{m.label}</div>
                          {isNow && <div style={{ width:5, height:5, borderRadius:'50%', background:gold, margin:'3px auto 0' }} />}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:14, marginTop:12, justifyContent:'flex-end' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:5 }}>
                      <div style={{ width:12, height:12, borderRadius:3, background:'rgba(196,122,46,0.1)', border:'1px solid rgba(196,122,46,0.15)' }} />
                      <span style={{ fontSize:10, color:'#9B7450' }}>0 events</span>
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:5 }}>
                      <div style={{ width:12, height:12, borderRadius:3, background:'rgba(196,122,46,0.5)' }} />
                      <span style={{ fontSize:10, color:'#9B7450' }}>busy</span>
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:5 }}>
                      <div style={{ width:5, height:5, borderRadius:'50%', background:gold }} />
                      <span style={{ fontSize:10, color:'#9B7450' }}>current month</span>
                    </div>
                  </div>
                </div>

                {/* Monthly P&L table */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ fontSize:15, fontWeight:800, color:ink, marginBottom:14 }}>Month-by-Month P&L</div>
                  <div style={{ overflowX:'auto' }}>
                    <table style={{ width:'100%', borderCollapse:'collapse', fontFamily:font, fontSize:12.5 }}>
                      <thead>
                        <tr style={{ borderBottom:'1.5px solid rgba(196,122,46,0.12)' }}>
                          {['Month','Orders','Billed','Collected','Expenses','Net Profit'].map(h => (
                            <th key={h} style={{ padding:'7px 10px', textAlign:h==='Month'||h==='Orders'?'left':'right', fontSize:10.5, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', whiteSpace:'nowrap' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[...plMonths].reverse().map((m, i) => {
                          const net = m.collected - m.expenses;
                          return (
                            <tr key={m.label} style={{ borderBottom:'1px solid rgba(196,122,46,0.07)', background:i===0?'rgba(196,122,46,0.03)':'transparent' }}>
                              <td style={{ padding:'9px 10px', fontWeight:i===0?700:400, color:ink }}>{m.label}{i===0?<span style={{ fontSize:10, color:gold, marginLeft:5, fontWeight:700 }}>← this month</span>:null}</td>
                              <td style={{ padding:'9px 10px', textAlign:'left', color:'#9B7450' }}>{m.count}</td>
                              <td style={{ padding:'9px 10px', textAlign:'right', color:ink, fontWeight:600 }}>₹{m.revenue.toLocaleString('en-IN')}</td>
                              <td style={{ padding:'9px 10px', textAlign:'right', color:'#16A34A', fontWeight:600 }}>₹{m.collected.toLocaleString('en-IN')}</td>
                              <td style={{ padding:'9px 10px', textAlign:'right', color:m.expenses>0?'#DC2626':'#9B7450', fontWeight:600 }}>₹{m.expenses.toLocaleString('en-IN')}</td>
                              <td style={{ padding:'9px 10px', textAlign:'right', fontWeight:700, color:net>=0?'#16A34A':'#DC2626' }}>₹{net.toLocaleString('en-IN')}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr style={{ borderTop:'2px solid rgba(196,122,46,0.15)' }}>
                          <td colSpan={2} style={{ padding:'9px 10px', fontWeight:800, color:ink }}>All Time</td>
                          <td style={{ padding:'9px 10px', textAlign:'right', fontWeight:800, color:ink }}>₹{outsideRevenue.toLocaleString('en-IN')}</td>
                          <td style={{ padding:'9px 10px', textAlign:'right', fontWeight:800, color:'#16A34A' }}>₹{outsideCollected.toLocaleString('en-IN')}</td>
                          <td style={{ padding:'9px 10px', textAlign:'right', fontWeight:800, color:'#DC2626' }}>₹{totalExpensesAll.toLocaleString('en-IN')}</td>
                          <td style={{ padding:'9px 10px', textAlign:'right', fontWeight:800, color:netProfit>=0?'#16A34A':'#DC2626' }}>₹{netProfit.toLocaleString('en-IN')}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Pending dues */}
                {pendingPayments.length > 0 && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'16px 20px', border:'1.5px solid rgba(217,119,6,0.15)' }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:12 }}>
                      Outstanding Dues <span style={{ fontSize:11, fontWeight:700, color:'#D97706', background:'rgba(217,119,6,0.1)', borderRadius:100, padding:'2px 7px', marginLeft:5 }}>₹{totalDue.toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                      {pendingPayments.slice(0,5).map(o => (
                        <div key={o._id} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 12px', background:'#FFFCF5', borderRadius:10, border:'1px solid rgba(217,119,6,0.1)' }}>
                          <div style={{ width:28, height:28, borderRadius:'50%', background:'rgba(217,119,6,0.1)', color:'#D97706', fontWeight:800, fontSize:12, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>{o.clientName?.charAt(0)||'?'}</div>
                          <div style={{ flex:1, minWidth:0 }}><div style={{ fontSize:12.5, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{o.clientName}</div><div style={{ fontSize:11, color:'#9B7450' }}>{o.eventType}</div></div>
                          <div style={{ fontSize:13, fontWeight:800, color:'#D97706', flexShrink:0 }}>₹{o.due.toLocaleString('en-IN')}</div>
                          {o.clientPhone && (
                            <a href={`https://wa.me/91${o.clientPhone.replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${o.clientName}, gentle reminder — ₹${o.due.toLocaleString('en-IN')} is pending for your ${o.eventType||'event'}. Thank you! 🙏`)}`}
                              target="_blank" rel="noopener noreferrer"
                              style={{ padding:'5px 10px', borderRadius:7, background:'#25D366', color:'#fff', fontSize:11, fontWeight:700, textDecoration:'none', flexShrink:0 }}>WA</a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                </>}
              </div>
            );
          })()}

          {/* ── STATS (inside Money tab) ── */}
          {tab === 'money' && !tabLocked && moneySubTab === 'stats' && (() => {
            const totalGigs      = allGigs.length;
            const completedGigs  = allGigs.filter(g => g.status === 'Completed').length;
            const tendrCount     = bookings.length;
            const outsideCount   = outsideOrders.length;
            const avgGigValue    = outsideCount > 0 ? Math.round(outsideRevenue / outsideCount) : 0;
            const collectionRate = outsideRevenue > 0 ? Math.round((outsideCollected / outsideRevenue) * 100) : 0;
            const repeatClients  = clientList.filter(c => c.gigs.length > 1).length;
            const repeatRate     = clientList.length > 0 ? Math.round((repeatClients / clientList.length) * 100) : 0;
            const totalExpenses  = outsideOrders.reduce((s,o) => s + (o.expenses||[]).reduce((ss,e) => ss+(Number(e.amount)||0), 0), 0);
            const netProfit      = outsideCollected - totalExpenses;

            // Last 12 months across all gigs
            const now = new Date();
            const last12 = Array.from({length: 12}, (_, i) => {
              const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
              const lbl = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
              const cnt = allGigs.filter(g => {
                if (!g.eventDate) return false;
                const gd = new Date(g.eventDate);
                return gd.getFullYear() === d.getFullYear() && gd.getMonth() === d.getMonth();
              }).length;
              return { label: lbl, count: cnt };
            });
            const chartMax  = Math.max(...last12.map(m => m.count), 1);
            const bestMonth = [...last12].sort((a,b) => b.count - a.count)[0];

            const ink2  = '#2C1A0E';
            const gold  = '#C47A2E';
            const card  = { background:'#fff', border:'1px solid rgba(44,26,14,0.08)', borderRadius:12, padding:'18px 20px' };
            const sh    = (key, fallback) => <div style={{ fontSize:11, fontWeight:700, color:gold, textTransform:'uppercase', letterSpacing:'0.12em', marginBottom:14 }}>{T[lang]?.[key] || fallback || key}</div>;

            return (
              <div style={{ padding:'0 0 40px' }}>
                <div style={{ marginBottom:22 }}>
                  <h2 style={{ fontFamily:"'Cormorant Garamond',Georgia,serif", fontSize:'1.55rem', fontWeight:600, color:ink2, margin:'0 0 4px' }}>{t('statsTitle')}</h2>
                  <p style={{ fontSize:12.5, color:'#9B7450', margin:0 }}>{lang==='hi'?'आपके सभी गिग और क्लाइंट डेटा की झलक।':'Your business at a glance — from all gigs and client data.'}</p>
                </div>

                {/* KPI row */}
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(145px,1fr))', gap:11, marginBottom:14 }}>
                  <Stat label={t('totalGigsL')}      value={totalGigs}    sub={`${completedGigs} ${t('completedGigsL').toLowerCase()}`}                                                             icon={dsic(<><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></>)}                                                                                               accent="rgba(196,122,46,0.08)" />
                  <Stat label={t('avgGigValue')}   value={avgGigValue>=1000?`₹${(avgGigValue/1000).toFixed(1)}k`:`₹${avgGigValue}`} sub={lang==='hi'?'बाहरी बुकिंग':'outside bookings'}           icon={dsic(<><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></>)}                                                   accent="rgba(22,163,74,0.07)" />
                  <Stat label={t('collectionRate')} value={`${collectionRate}%`} sub={`₹${(outsideRevenue-outsideCollected).toLocaleString('en-IN')} ${t('outstanding').toLowerCase()}`}          icon={dsic(<><polyline points="20 6 9 17 4 12"/></>)}                                                                                                             accent={collectionRate>=80?'rgba(22,163,74,0.08)':'rgba(217,119,6,0.08)'} />
                  <Stat label={t('netProfit')}      value={netProfit>=1000?`₹${(netProfit/1000).toFixed(1)}k`:`₹${Math.max(netProfit,0)}`} sub={lang==='hi'?`₹${(totalExpenses/1000).toFixed(1)}k खर्च के बाद`:`after ₹${(totalExpenses/1000).toFixed(1)}k expenses`} icon={dsic(<><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></>)}                                                                             accent="rgba(196,122,46,0.08)" />
                  <Stat label={t('repeatClients')}  value={`${repeatRate}%`}    sub={lang==='hi'?`${repeatClients} में से ${clientList.length} क्लाइंट`:`${repeatClients} of ${clientList.length} clients`}                                icon={dsic(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>)} accent="rgba(124,58,237,0.07)" />
                </div>

                {/* Sources + Event types */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:11, marginBottom:11 }}>
                  <div style={card}>
                    {sh('bookingSources')}
                    {[
                      { label:'Via Tendr', count:tendrCount, color:gold },
                      { label:'Outside',   count:outsideCount, color:'#7C3AED' },
                    ].map(({ label, count, color }) => (
                      <div key={label} style={{ marginBottom:14 }}>
                        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                          <span style={{ fontSize:12, fontWeight:600, color:ink2 }}>{label}</span>
                          <span style={{ fontSize:12, fontWeight:700, color:ink2 }}>{count} gig{count!==1?'s':''}</span>
                        </div>
                        <div style={{ height:6, background:'rgba(44,26,14,0.07)', borderRadius:100, overflow:'hidden' }}>
                          <div style={{ height:'100%', width:totalGigs>0?`${(count/totalGigs)*100}%`:'0%', background:color, borderRadius:100, transition:'width 0.5s ease' }} />
                        </div>
                      </div>
                    ))}
                    {totalGigs===0 && <p style={{ fontSize:12, color:'#9B7450', marginTop:4 }}>No gigs recorded yet.</p>}
                  </div>

                  <div style={card}>
                    {sh('eventTypes')}
                    {topEventTypes.length===0
                      ? <p style={{ fontSize:12, color:'#9B7450', margin:0 }}>No outside orders yet.</p>
                      : <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                          {topEventTypes.map(([type, count]) => (
                            <div key={type}>
                              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                                <span style={{ fontSize:12, fontWeight:500, color:ink2 }}>{type}</span>
                                <span style={{ fontSize:11, fontWeight:700, color:'#9B7450' }}>{count} · {evtTypeTotal>0?Math.round((count/evtTypeTotal)*100):0}%</span>
                              </div>
                              <div style={{ height:5, background:'rgba(44,26,14,0.07)', borderRadius:100, overflow:'hidden' }}>
                                <div style={{ height:'100%', width:evtTypeTotal>0?`${(count/evtTypeTotal)*100}%`:'0%', background:gold, borderRadius:100 }} />
                              </div>
                            </div>
                          ))}
                        </div>
                    }
                  </div>
                </div>

                {/* Monthly bar chart */}
                <div style={{ ...card, marginBottom:11 }}>
                  {sh('monthlyActivity')}
                  {bestMonth&&bestMonth.count>0&&(
                    <p style={{ fontSize:11.5, color:'#9B7450', margin:'0 0 14px' }}>
                      Best month: <strong style={{ color:ink2 }}>{bestMonth.label}</strong> ({bestMonth.count} gig{bestMonth.count!==1?'s':''})
                    </p>
                  )}
                  {totalGigs===0
                    ? <p style={{ fontSize:12, color:'#9B7450', margin:0 }}>No gig data yet.</p>
                    : <div style={{ display:'flex', alignItems:'flex-end', gap:5, height:88 }}>
                        {last12.map((m,i) => (
                          <div key={i} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', height:'100%', justifyContent:'flex-end' }}>
                            <div
                              title={`${m.label}: ${m.count} gig${m.count!==1?'s':''}`}
                              style={{ width:'100%', minHeight:m.count>0?4:2, height:`${m.count>0?Math.max((m.count/chartMax)*100,6):2}%`, background:m.count>0?gold:'rgba(44,26,14,0.07)', borderRadius:'3px 3px 0 0', transition:'height 0.4s ease' }}
                            />
                            <span style={{ fontSize:8.5, color:'#9B7450', whiteSpace:'nowrap', display:'block', marginTop:5, transform:'rotate(-40deg)', transformOrigin:'top center' }}>{m.label}</span>
                          </div>
                        ))}
                      </div>
                  }
                </div>

                {/* Top clients */}
                {clientList.length>0 && (
                  <div style={{ ...card, marginBottom:11 }}>
                    {sh('topClients')}
                    {clientList.slice(0,5).map((c,i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:11, padding:'11px 0', borderBottom:i<Math.min(clientList.length,5)-1?'1px solid rgba(44,26,14,0.06)':'none' }}>
                        <div style={{ width:32, height:32, borderRadius:'50%', background:`rgba(196,122,46,${0.12+i*0.04})`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                          <span style={{ fontSize:12, fontWeight:700, color:gold }}>{(c.clientName||'?').charAt(0).toUpperCase()}</span>
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:13, fontWeight:600, color:ink2, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{c.clientName||'Unknown'}</div>
                          <div style={{ fontSize:11, color:'#9B7450' }}>{c.gigs.length} gig{c.gigs.length!==1?'s':''} · {c.lastEventType||'—'}</div>
                        </div>
                        <div style={{ textAlign:'right', flexShrink:0 }}>
                          <div style={{ fontSize:13, fontWeight:700, color:ink2 }}>₹{c.totalSpent.toLocaleString('en-IN')}</div>
                          <div style={{ fontSize:10, fontWeight:600, color:c.totalPaid===c.totalSpent?'#16A34A':'#D97706' }}>
                            {c.totalPaid===c.totalSpent?'Fully paid':`₹${c.totalPaid.toLocaleString('en-IN')} paid`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Placeholder cards for backend-needed metrics */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:11 }}>
                  {[
                    { label:'Profile Views',       icon:dsic(<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>),            desc:'How many people viewed your Tendr profile' },
                    { label:'Enquiries Received',  icon:dsic(<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>),                       desc:'Total leads from your Tendr listing' },
                  ].map(({ label, icon, desc }) => (
                    <div key={label} style={{ ...card, opacity:0.6 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
                        <div style={{ width:28, height:28, borderRadius:7, background:'rgba(44,26,14,0.06)', display:'flex', alignItems:'center', justifyContent:'center' }}>{icon}</div>
                        <span style={{ fontSize:11, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em' }}>{label}</span>
                      </div>
                      <div style={{ fontSize:22, fontWeight:800, color:'rgba(44,26,14,0.2)', marginBottom:4 }}>—</div>
                      <div style={{ fontSize:11, color:'#9B7450' }}>{desc}</div>
                      <div style={{ marginTop:8, fontSize:10, fontWeight:700, color:gold, background:'rgba(196,122,46,0.08)', borderRadius:5, padding:'3px 8px', display:'inline-block' }}>{t('comingSoon')}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* ── INVENTORY / EQUIPMENT ── */}
          {tab === 'inventory' && !tabLocked && (() => {
            const grouped = INV_CATS.reduce((acc,cat) => { acc[cat]=inventory.filter(i=>i.category===cat); return acc; }, {});
            const uncategorized = inventory.filter(i => !i.category||!INV_CATS.includes(i.category));
            const needsService = inventory.filter(i => i.condition === 'Needs Service');
            const outOfOrder   = inventory.filter(i => i.condition === 'Out of Order');
            return (
              <div>
                {/* Condition alert banner */}
                {(outOfOrder.length > 0 || needsService.length > 0) && (
                  <div style={{ marginBottom:16, borderRadius:14, overflow:'hidden' }}>
                    {outOfOrder.length > 0 && (
                      <div style={{ background:'rgba(220,38,38,0.07)', border:'1.5px solid rgba(220,38,38,0.25)', borderRadius:12, padding:'10px 14px', marginBottom:8, display:'flex', alignItems:'flex-start', gap:10 }}>
                        <span style={{ fontSize:16, flexShrink:0 }}>🔴</span>
                        <div>
                          <div style={{ fontSize:13, fontWeight:700, color:'#DC2626', marginBottom:2 }}>Out of Order — needs repair before next gig</div>
                          <div style={{ fontSize:12, color:'#991B1B' }}>{outOfOrder.map(i => i.name).join(' · ')}</div>
                        </div>
                      </div>
                    )}
                    {needsService.length > 0 && (
                      <div style={{ background:'rgba(217,119,6,0.07)', border:'1.5px solid rgba(217,119,6,0.25)', borderRadius:12, padding:'10px 14px', display:'flex', alignItems:'flex-start', gap:10 }}>
                        <span style={{ fontSize:16, flexShrink:0 }}>🟡</span>
                        <div>
                          <div style={{ fontSize:13, fontWeight:700, color:'#D97706', marginBottom:2 }}>Needs Service — schedule maintenance soon</div>
                          <div style={{ fontSize:12, color:'#92400E' }}>{needsService.map(i => i.name).join(' · ')}</div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <div style={{ display:'flex', gap:12, marginBottom:20, flexWrap:'wrap' }}>
                  <Stat label={`Total ${typeConfig.invLabel}`} value={inventory.length} sub="in stock" icon={dsic(<><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></>)} />
                  <Stat label="Need Service" value={inventory.filter(i=>i.condition==='Needs Service').length} sub="check soon" icon={dsic(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)} accent="rgba(217,119,6,0.1)" />
                  <Stat label="Out of Order" value={inventory.filter(i=>i.condition==='Out of Order').length} sub="needs repair" icon={dsic(<><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></>)} accent="rgba(220,38,38,0.08)" />
                </div>

                {inventory.length===0 ? (
                  <div style={{ background:'#fff', borderRadius:20, padding:'48px 24px', textAlign:'center', border:'1px solid rgba(196,122,46,0.12)' }}>
                    <div style={{ fontSize:44, marginBottom:12 }}>{typeConfig.invEmoji}</div>
                    <div style={{ fontSize:17, fontWeight:800, color:ink, marginBottom:8 }}>No {typeConfig.invLabel.toLowerCase()} logged yet</div>
                    <div style={{ fontSize:13, color:'#9B7450', marginBottom:20, maxWidth:360, margin:'0 auto 20px' }}>
                      Track everything you own — know what you have, what needs attention, and plan each {term.toLowerCase()} better.
                    </div>
                    <button onClick={() => setInvModal(true)} style={{ padding:'11px 24px', borderRadius:12, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:700, cursor:'pointer', boxShadow:'0 4px 14px rgba(196,122,46,0.35)' }}>
                      + Add First Item
                    </button>
                    <div style={{ marginTop:22, display:'flex', flexWrap:'wrap', gap:8, justifyContent:'center' }}>
                      {INV_CATS.slice(0,5).map(cat => (
                        <button key={cat} onClick={() => { setInvForm(f => ({...f, category:cat})); setInvModal(true); }}
                          style={{ padding:'6px 14px', borderRadius:100, border:'1.5px solid rgba(196,122,46,0.2)', background:'#FFFCF5', color:'#9B7450', fontSize:12.5, fontWeight:600, cursor:'pointer', fontFamily:font }}>
                          + {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                    {INV_CATS.filter(cat => grouped[cat]?.length>0).map(cat => (
                      <div key={cat}>
                        <div style={{ fontSize:11, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:8 }}>{cat} <span style={{ fontWeight:500, opacity:0.6 }}>({grouped[cat].length})</span></div>
                        <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                          {grouped[cat].map(item => (
                            <div key={item.id} style={{ background:'#fff', borderRadius:14, padding:'11px 15px', border:'1px solid rgba(196,122,46,0.1)', display:'flex', alignItems:'center', gap:12 }}>
                              <div style={{ flex:1, minWidth:0 }}>
                                <div style={{ fontSize:13.5, fontWeight:700, color:ink }}>{item.name}</div>
                                {(item.qty>1||item.unit) && <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>Qty: {item.qty}{item.unit?` ${item.unit}`:''}</div>}
                                {item.notes && <div style={{ fontSize:11, color:'#9B7450', fontStyle:'italic', marginTop:1 }}>{item.notes}</div>}
                              </div>
                              <div style={{ display:'flex', gap:5, alignItems:'center', flexShrink:0 }}>
                                {['Good','Needs Service','Out of Order'].map(c => (
                                  <button key={c} onClick={() => updateInvCond(item.id, c)} title={c}
                                    style={{ width:10, height:10, borderRadius:'50%', border:`2px solid ${item.condition===c?COND_COLOR[c].dot:'rgba(196,122,46,0.2)'}`, background:item.condition===c?COND_COLOR[c].dot:'transparent', cursor:'pointer', padding:0 }} />
                                ))}
                              </div>
                              <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:100, background:COND_COLOR[item.condition||'Good'].bg, color:COND_COLOR[item.condition||'Good'].color, flexShrink:0 }}>{item.condition||'Good'}</span>
                              <button onClick={() => removeInvItem(item.id)} style={{ width:26, height:26, borderRadius:7, border:'1px solid rgba(220,38,38,0.2)', background:'transparent', color:'#DC2626', cursor:'pointer', fontSize:13, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>×</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    {uncategorized.length>0 && (
                      <div>
                        <div style={{ fontSize:11, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:8 }}>Other</div>
                        {uncategorized.map(item => (
                          <div key={item.id} style={{ background:'#fff', borderRadius:14, padding:'11px 15px', border:'1px solid rgba(196,122,46,0.1)', display:'flex', alignItems:'center', gap:12, marginBottom:7 }}>
                            <div style={{ flex:1 }}><div style={{ fontSize:13.5, fontWeight:700, color:ink }}>{item.name}</div></div>
                            <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:100, background:COND_COLOR[item.condition||'Good'].bg, color:COND_COLOR[item.condition||'Good'].color }}>{item.condition||'Good'}</span>
                            <button onClick={() => removeInvItem(item.id)} style={{ width:26, height:26, borderRadius:7, border:'1px solid rgba(220,38,38,0.2)', background:'transparent', color:'#DC2626', cursor:'pointer', fontSize:13, display:'flex', alignItems:'center', justifyContent:'center' }}>×</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── MY PAGE (Profile) ── */}
          {tab === 'profile' && (() => {
            const profileUrl = `${window.location.origin}/vendor/${vendorId}`;
            const checks = [
              { label:'Name set',        done:!!(vendorName&&vendorName!=='Vendor') },
              { label:'Service category',done:!!serviceType },
              { label:'Profile photo',   done:!!(user?.image||user?.profilePhoto) },
              { label:'City / location', done:!!(user?.city) },
              { label:'Phone number',    done:!!(user?.phoneNumber) },
            ];
            const donePct = Math.round((checks.filter(c=>c.done).length/checks.length)*100);
            return (
              <div>
                {/* Hero card */}
                <div style={{ background:`linear-gradient(135deg,${ink},#3D2510)`, borderRadius:20, padding:'22px 24px', marginBottom:20, color:'#fff' }}>
                  <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', textTransform:'uppercase', color:'rgba(255,255,255,0.4)', marginBottom:6 }}>Your Public Profile</div>
                  <div style={{ fontSize:18, fontWeight:800, marginBottom:2 }}>{vendorName}</div>
                  {serviceType && <div style={{ fontSize:13, color:goldLt, fontWeight:600, marginBottom:16 }}>{serviceType}</div>}
                  <div style={{ background:'transparent', borderRadius:12, padding:'10px 14px', display:'flex', alignItems:'center', gap:10, marginBottom:14 }}>
                    <div style={{ flex:1, fontSize:12, color:'rgba(255,255,255,0.7)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', fontFamily:'monospace' }}>{profileUrl}</div>
                    <button onClick={() => navigator.clipboard?.writeText(profileUrl).then(() => showToast('Copied!'))}
                      style={{ padding:'6px 14px', borderRadius:8, border:'none', background:gold, color:'#fff', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:font, whiteSpace:'nowrap', flexShrink:0 }}>Copy</button>
                  </div>
                  <div style={{ display:'flex', gap:10 }}>
                    <a href={profileUrl} target="_blank" rel="noopener noreferrer"
                      style={{ flex:1, padding:'9px', borderRadius:10, border:'1.5px solid rgba(255,255,255,0.2)', color:'#fff', fontSize:12.5, fontWeight:700, textDecoration:'none', textAlign:'center' }}>
                      Preview
                    </a>
                    <a href={`https://wa.me/?text=${encodeURIComponent(`Check out my profile on Tendr: ${profileUrl}`)}`} target="_blank" rel="noopener noreferrer"
                      style={{ flex:1, padding:'9px', borderRadius:10, border:'none', color:'#fff', fontSize:12.5, fontWeight:700, textDecoration:'none', textAlign:'center', background:'#25D366' }}>
                      Share on WhatsApp
                    </a>
                  </div>
                </div>

                {/* Portfolio link */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                    <div>
                      <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:2 }}>Portfolio</div>
                      <div style={{ fontSize:12, color:'#9B7450' }}>{photoCount === null ? 'Loading…' : photoCount === 0 ? 'No photos yet — add some to impress customers' : `${photoCount} photo${photoCount!==1?'s':''} uploaded`}</div>
                    </div>
                    <button onClick={() => setTab('portfolio')}
                      style={{ padding:'8px 18px', borderRadius:10, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontSize:12.5, fontWeight:700, cursor:'pointer', fontFamily:font, whiteSpace:'nowrap' }}>
                      Manage →
                    </button>
                  </div>
                </div>

                {/* Profile Completeness + Tools — merged card */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  {/* Completeness bar */}
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>Profile Completeness</div>
                    <div style={{ fontSize:13, fontWeight:800, color:donePct===100?'#16A34A':gold }}>{donePct}%</div>
                  </div>
                  <div style={{ height:5, borderRadius:3, background:'rgba(196,122,46,0.1)', marginBottom:12, overflow:'hidden' }}>
                    <div style={{ height:'100%', borderRadius:3, background:donePct===100?'#16A34A':`linear-gradient(90deg,${gold},${goldLt})`, width:`${donePct}%`, transition:'width 0.5s ease' }} />
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', gap:6, marginBottom:14 }}>
                    {checks.map(c => (
                      <div key={c.label} style={{ display:'flex', alignItems:'center', gap:9 }}>
                        <div style={{ width:18, height:18, borderRadius:'50%', background:c.done?'rgba(22,163,74,0.1)':'rgba(196,122,46,0.07)', border:`1.5px solid ${c.done?'#16A34A':'rgba(196,122,46,0.2)'}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                          {c.done && <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>}
                        </div>
                        <span style={{ fontSize:12.5, color:c.done?ink:'#9B7450', fontWeight:c.done?600:400, flex:1 }}>{c.label}</span>
                        {!c.done && <button onClick={() => navigate('/vendor/profile')} style={{ fontSize:11, color:gold, fontWeight:700, background:'none', border:'none', cursor:'pointer', fontFamily:font, padding:0 }}>Add →</button>}
                      </div>
                    ))}
                  </div>

                  {/* Profile Tools — same card, divider */}
                  <div style={{ borderTop:'1px solid rgba(196,122,46,0.1)', paddingTop:14 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:10 }}>Profile Tools</div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                      {typeConfig.profileTools.filter(a => a.label !== 'Social Links').map(a => {
                        const isPortfolio = a.label.toLowerCase().includes('portfolio');
                        return (
                          <button key={a.label} onClick={() => isPortfolio ? setTab('portfolio') : navigate('/vendor/profile')}
                            style={{ padding:'12px', borderRadius:12, border:'1.5px solid rgba(196,122,46,0.15)', background:'#FFFCF5', color:ink, textAlign:'left', cursor:'pointer', fontFamily:font, transition:'all 0.15s' }}>
                            <div style={{ color:gold, marginBottom:5 }}>{dsic(a.icon)}</div>
                            <div style={{ fontSize:12.5, fontWeight:700 }}>{a.label}</div>
                            <div style={{ fontSize:11, color:'#9B7450', marginTop:1 }}>{a.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {donePct<100 && <button onClick={() => navigate('/vendor/profile')} style={{ marginTop:12, width:'100%', padding:'10px', borderRadius:10, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer' }}>Complete Profile →</button>}
                </div>

                {/* My Plan */}
                {(() => {
                  const FREE_FEATURES = [
                    { label:'Listed on Tendr', included:true },
                    { label:'Public profile page', included:true },
                    { label:'Customer enquiries via chat', included:true },
                    { label:'All bookings in one place — Tendr + outside', included:isPro, lockMsg:'₹399/mo' },
                    { label:'Invoice & quote PDF generation', included:isPro, lockMsg:'₹399/mo' },
                    { label:'Profit per booking & P&L tracking', included:isPro, lockMsg:'₹399/mo' },
                    { label:`${isArtist?'Equipment':'Inventory'} tracker`, included:isPro, lockMsg:'₹399/mo' },
                    { label:'Promoted placement in search', included:isPro, lockMsg:'₹399/mo' },
                  ];
                  return (
                    <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:`1.5px solid ${isPro?'rgba(22,163,74,0.2)':'rgba(196,122,46,0.18)'}`, marginBottom:20 }}>
                      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                        <div>
                          <div style={{ fontSize:14, fontWeight:800, color:ink }}>My Plan</div>
                          <div style={{ fontSize:11, color:'#9B7450', marginTop:1 }}>Tendr Business Dashboard</div>
                        </div>
                        <span style={{ padding:'4px 13px', borderRadius:100, background:isPro?'rgba(22,163,74,0.1)':'rgba(196,122,46,0.1)', color:isPro?'#16A34A':gold, fontSize:12, fontWeight:700 }}>{isPro ? 'Pro ✓' : 'Free'}</span>
                      </div>
                      {!isPro && (
                        <div style={{ fontSize:12, color:'#6B3A1F', lineHeight:1.55, marginBottom:14, padding:'10px 12px', background:'rgba(196,122,46,0.05)', borderRadius:9, border:'1px solid rgba(196,122,46,0.12)' }}>
                          Whether the booking comes from Tendr, WhatsApp, Instagram or a referral — run your entire event business from one place.
                        </div>
                      )}
                      <div style={{ display:'flex', flexDirection:'column', gap:7, marginBottom:isPro?0:14 }}>
                        {FREE_FEATURES.map(f => (
                          <div key={f.label} style={{ display:'flex', alignItems:'center', gap:8 }}>
                            <div style={{ width:16, height:16, borderRadius:'50%', background:f.included?'rgba(22,163,74,0.1)':'rgba(196,122,46,0.06)', border:`1.5px solid ${f.included?'#16A34A':'rgba(196,122,46,0.18)'}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                              {f.included
                                ? <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                                : <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#9B7450" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                              }
                            </div>
                            <span style={{ fontSize:12.5, color:f.included?ink:'#9B7450', fontWeight:f.included?500:400, flex:1 }}>{f.label}</span>
                            {f.lockMsg && !f.included && <span style={{ fontSize:10.5, color:'#D97706', fontWeight:700 }}>{f.lockMsg}</span>}
                          </div>
                        ))}
                      </div>
                      {!isPro && upgradeError && (
                        <div style={{ fontSize:11.5, color:'#DC2626', background:'rgba(220,38,38,0.06)', border:'1px solid rgba(220,38,38,0.15)', borderRadius:8, padding:'8px 10px', marginBottom:10 }}>{upgradeError}</div>
                      )}
                      {!isPro && (
                        <button onClick={handleUpgradePlan} disabled={upgrading}
                          style={{ marginTop:2, width:'100%', padding:'12px', borderRadius:11, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:800, cursor:upgrading?'wait':'pointer', boxShadow:'0 3px 14px rgba(196,122,46,0.3)', opacity:upgrading?0.75:1 }}>
                          {upgrading ? 'Opening checkout…' : 'Run your event business on Tendr — ₹399/mo'}
                        </button>
                      )}
                      {!isPro && <div style={{ textAlign:'center', fontSize:11, color:'#9B7450', marginTop:6 }}>Cancel anytime · No hidden fees · Instant activation</div>}
                      {isPro && <div style={{ marginTop:6, fontSize:12, color:'#16A34A', fontWeight:600, textAlign:'center' }}>All Pro features active ✓</div>}
                    </div>
                  );
                })()}

                {/* Reviews shortcut */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:4 }}>Reviews</div>
                  <div style={{ fontSize:12, color:'#9B7450', marginBottom:12 }}>Customers who book through Tendr can leave reviews on your profile. Respond to build trust.</div>
                  <div style={{ display:'flex', gap:8 }}>
                    <a href={profileUrl} target="_blank" rel="noopener noreferrer" style={{ padding:'9px 16px', borderRadius:10, border:`1.5px solid ${gold}`, color:gold, fontFamily:font, fontSize:13, fontWeight:700, textDecoration:'none' }}>View Public Profile →</a>
                    <button onClick={() => { setTab('work'); setWorkSubTab('review'); }} style={{ padding:'9px 16px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer' }}>Manage Reviews</button>
                  </div>
                </div>

                {/* Setlist / Script (performers only) */}
                {isArtist && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:4 }}>
                      {performanceLabel(serviceType)}
                    </div>
                    <div style={{ fontSize:12, color:'#9B7450', marginBottom:12 }}>Shown on your public profile — helps event planners understand your act</div>
                    <textarea value={setlistDraft} onChange={e => setSetlistDraft(e.target.value)} rows={5}
                      placeholder={['Emcee/Host','Anchor'].includes(serviceType) ? 'e.g. Welcome address, Games, Couple Q&A, Award rounds, Closing…' : 'List songs, sets, or themes you perform — helps event planners book you faster'}
                      style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', resize:'vertical', boxSizing:'border-box' }} />
                    <button
                      onClick={async () => {
                        try {
                          await fetch(`${BASE}/vendors/${vendorId}/gigpro`, { method:'PATCH', headers:authHeaders(token), body:JSON.stringify({ setlist: setlistDraft }) });
                          showToast('Setlist saved!');
                        } catch { showToast('Could not save', false); }
                      }}
                      style={{ marginTop:10, padding:'9px 20px', borderRadius:9, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer' }}>
                      Save Setlist
                    </button>
                    <button onClick={() => setTab('gig-profile')}
                      style={{ marginTop:10, marginLeft:8, padding:'9px 16px', borderRadius:9, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer' }}>
                      Full Performance Details →
                    </button>
                  </div>
                )}

                {/* GST & Business Info */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                  <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:4 }}>GST & Business Info</div>
                  <div style={{ fontSize:12, color:'#9B7450', marginBottom:14 }}>Your GST number appears on invoices. Clients can claim input credit if you're GST registered.</div>
                  <div style={{ marginBottom:12 }}>
                    <label style={{ fontSize:12, fontWeight:700, color:'#6B3A1F', display:'block', marginBottom:5 }}>GST Number (optional)</label>
                    <input value={gstDraft} onChange={e => setGstDraft(e.target.value.toUpperCase())} placeholder="e.g. 07AABCU9603R1ZP"
                      style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', boxSizing:'border-box', letterSpacing:'0.04em' }} />
                  </div>
                  <button
                    onClick={async () => {
                      setGstSaving(true);
                      try {
                        await fetch(`${BASE}/vendors/${vendorId}`, { method:'PATCH', headers:authHeaders(token), body:JSON.stringify({ gstNumber: gstDraft }) });
                        showToast('GST number saved!');
                      } catch { showToast('Could not save', false); }
                      setGstSaving(false);
                    }}
                    style={{ padding:'9px 20px', borderRadius:9, border:'none', background:gold, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:gstSaving?'default':'pointer', opacity:gstSaving?0.7:1 }}>
                    {gstSaving ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ── PORTFOLIO TAB ── */}
          {tab === 'portfolio' && (() => {
            return (
              <div>
                {/* Photos section */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>Portfolio Photos</div>
                    <div style={{ display:'flex', gap:8 }}>
                      <input ref={photoFileRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e => { uploadPortfolioPhotos(e.target.files); e.target.value=''; }} />
                      <button onClick={() => photoFileRef.current?.click()} disabled={photoUploading || (portfolioPhotos||[]).length >= 10}
                        style={{ padding:'7px 16px', borderRadius:9, border:'none', background:(portfolioPhotos||[]).length >= 10?'#e5e7eb':`linear-gradient(135deg,${gold},${goldLt})`, color:(portfolioPhotos||[]).length >= 10?'#9B7450':'#fff', fontSize:12.5, fontWeight:700, cursor:(portfolioPhotos||[]).length >= 10?'not-allowed':'pointer', fontFamily:font }}>
                        {photoUploading ? 'Uploading…' : (portfolioPhotos||[]).length >= 10 ? 'Max 10' : '+ Upload Photos'}
                      </button>
                    </div>
                  </div>

                  {(portfolioPhotos||[]).length === 0 ? (
                    <div style={{ textAlign:'center', padding:'32px 0', color:'#9B7450' }}>
                      <div style={{ fontSize:40, marginBottom:10 }}>📸</div>
                      <div style={{ fontSize:13, fontWeight:600, marginBottom:4 }}>No photos yet</div>
                      <div style={{ fontSize:12 }}>Upload up to 10 photos — customers see these on your public profile</div>
                      <button onClick={() => photoFileRef.current?.click()} disabled={photoUploading}
                        style={{ marginTop:14, padding:'9px 22px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer' }}>
                        + Upload First Photo
                      </button>
                    </div>
                  ) : (
                    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(120px,1fr))', gap:10 }}>
                      {(portfolioPhotos||[]).map((p, i) => {
                        const url = p.url || p;
                        return (
                        <div key={p.public_id||url||i}>
                          <div style={{ position:'relative', aspectRatio:'1', borderRadius:12, overflow:'hidden', border:'1.5px solid rgba(196,122,46,0.13)' }}>
                            {i === 0 && <span style={{ position:'absolute', top:6, left:6, fontSize:10, fontWeight:700, background:gold, color:'#fff', padding:'2px 7px', borderRadius:6, zIndex:1 }}>Cover</span>}
                            <img src={url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                            <button onClick={async () => {
                              try {
                                const pubId = p.public_id || p;
                                await fetch(`${BASE}/vendors/${vendorId}/portfolio-photos/${encodeURIComponent(pubId)}`, { method:'DELETE', headers:authHeaders(token) });
                                setPortfolioPhotos(ps => ps.filter((_,idx) => idx !== i));
                                setPhotoCount(c => Math.max(0,(c||1)-1));
                                showToast('Photo removed');
                              } catch { showToast('Failed to remove', false); }
                            }} style={{ position:'absolute', top:4, right:4, width:24, height:24, borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.55)', color:'#fff', cursor:'pointer', fontSize:14, display:'flex', alignItems:'center', justifyContent:'center', zIndex:2 }}>×</button>
                          </div>
                          <input list="photo-category-suggestions" defaultValue={photoCategories[url] || ''}
                            placeholder="Category (e.g. Wedding)"
                            onBlur={e => { if (e.target.value.trim() !== (photoCategories[url]||'')) savePhotoCategory(url, e.target.value.trim()); }}
                            style={{ marginTop:6, width:'100%', padding:'5px 7px', borderRadius:7, border:'1px solid rgba(196,122,46,0.2)', fontSize:11, fontFamily:font, boxSizing:'border-box' }} />
                        </div>
                      );})}
                      {(portfolioPhotos||[]).length < 10 && (
                        <button onClick={() => photoFileRef.current?.click()} disabled={photoUploading}
                          style={{ aspectRatio:'1', borderRadius:12, border:'2px dashed rgba(196,122,46,0.25)', background:'transparent', cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:6, color:'#9B7450' }}>
                          <span style={{ fontSize:24 }}>+</span>
                          <span style={{ fontSize:11, fontWeight:600 }}>Add Photo</span>
                        </button>
                      )}
                    </div>
                  )}
                  <div style={{ marginTop:12, fontSize:11.5, color:'#9B7450' }}>{(portfolioPhotos||[]).length}/10 photos uploaded. First photo is your cover image. Give each one a category so customers can filter your gallery.</div>
                </div>

                {/* Video/Demo Links */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>{isArtist ? 'Demo Reels & Mixes' : 'Videos & Showcases'}</div>
                    {mediaLinks.length < 6 && (
                      <button onClick={() => setMediaModal(true)}
                        style={{ padding:'7px 14px', borderRadius:9, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:font }}>
                        + Add Link
                      </button>
                    )}
                  </div>
                  {mediaLinks.length === 0 ? (
                    <button onClick={() => setMediaModal(true)}
                      style={{ width:'100%', padding:'14px', borderRadius:12, border:'2px dashed rgba(196,122,46,0.25)', background:'transparent', cursor:'pointer', fontFamily:font, textAlign:'center' }}>
                      <div style={{ fontSize:12.5, color:'#9B7450', fontWeight:600 }}>+ Add a YouTube, Instagram, or SoundCloud link</div>
                      <div style={{ fontSize:11, color:'#BDA282', marginTop:4 }}>Customers see these on your profile page</div>
                    </button>
                  ) : (
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      {mediaLinks.map(m => {
                        const isYT = m.url.includes('youtu');
                        const isIG = m.url.includes('instagram');
                        const isSC = m.url.includes('soundcloud');
                        const isSP = m.url.includes('spotify');
                        const icon = isYT ? '▶' : isIG ? '📸' : isSC ? '🎵' : isSP ? '🎶' : '🔗';
                        const platform = isYT ? 'YouTube' : isIG ? 'Instagram' : isSC ? 'SoundCloud' : isSP ? 'Spotify' : 'Link';
                        return (
                          <div key={m.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:11, border:'1.5px solid rgba(196,122,46,0.13)', background:'#FFFCF5' }}>
                            <span style={{ fontSize:18, flexShrink:0 }}>{icon}</span>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontSize:12.5, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{m.title || platform}</div>
                              <a href={m.url} target="_blank" rel="noopener noreferrer" style={{ fontSize:11, color:gold, textDecoration:'none', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', display:'block' }}>{m.url.length > 40 ? m.url.slice(0,40)+'…' : m.url}</a>
                            </div>
                            <button onClick={() => removeMediaLink(m.id)} style={{ width:26, height:26, borderRadius:'50%', border:'none', background:'rgba(220,38,38,0.08)', color:'#dc2626', cursor:'pointer', fontSize:14, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>×</button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ── OUTSIDE ORDERS TAB ── */}

          {/* ── REMINDERS TAB ── */}
          {tab === 'reminders' && (() => {
            const pending = genReminders.filter(r => !r.done);
            const done    = genReminders.filter(r => r.done);
            const addReminder = async () => {
              if (!newRemText.trim()) return;
              setRemAdding(true);
              try {
                const r = await fetch(`${BASE}/vendors/me/reminders`, { method:'POST', headers: authHeaders(token), body: JSON.stringify({ text: newRemText.trim(), date: newRemDate }) });
                const d = await r.json();
                if (r.ok) { setGenReminders(d.reminders || []); setNewRemText(''); setNewRemDate(''); }
              } catch {} finally { setRemAdding(false); }
            };
            const toggleDone = async (rem) => {
              try {
                const r = await fetch(`${BASE}/vendors/me/reminders/${rem.id}`, { method:'PATCH', headers: authHeaders(token), body: JSON.stringify({ done: !rem.done }) });
                const d = await r.json();
                if (r.ok) setGenReminders(d.reminders || []);
              } catch {}
            };
            const deleteRem = async (id) => {
              try {
                const r = await fetch(`${BASE}/vendors/me/reminders/${id}`, { method:'DELETE', headers: authHeaders(token) });
                const d = await r.json();
                if (r.ok) setGenReminders(d.reminders || []);
              } catch {}
            };
            return (
              <div>
                {/* Add reminder */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:14 }}>Add Reminder</div>
                  <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                    <input value={newRemText} onChange={e => setNewRemText(e.target.value)}
                      placeholder="e.g. Call client before event, renew insurance…"
                      onKeyDown={e => e.key === 'Enter' && addReminder()}
                      style={{ flex:'2 1 200px', padding:'9px 13px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5' }} />
                    <input type="date" value={newRemDate} onChange={e => setNewRemDate(e.target.value)}
                      style={{ flex:'1 1 140px', padding:'9px 13px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5' }} />
                    <button onClick={addReminder} disabled={remAdding || !newRemText.trim()}
                      style={{ padding:'9px 20px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer', opacity: (!newRemText.trim()||remAdding)?0.5:1, whiteSpace:'nowrap' }}>
                      {remAdding ? 'Adding…' : '+ Add'}
                    </button>
                  </div>
                </div>

                {/* Pending */}
                {pending.length > 0 && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:16 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:12 }}>Pending ({pending.length})</div>
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      {pending.sort((a,b) => (a.date||'9999') > (b.date||'9999') ? 1 : -1).map(rem => {
                        const isOverdue = rem.date && new Date(rem.date) < new Date();
                        return (
                          <div key={rem.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:11, border:`1.5px solid ${isOverdue?'rgba(220,38,38,0.2)':'rgba(196,122,46,0.13)'}`, background: isOverdue?'rgba(220,38,38,0.03)':'#FFFCF5' }}>
                            <button onClick={() => toggleDone(rem)} style={{ width:20, height:20, borderRadius:'50%', border:`2px solid ${gold}`, background:'transparent', cursor:'pointer', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' }} />
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontSize:13, fontWeight:600, color:ink }}>{rem.text}</div>
                              {rem.date && <div style={{ fontSize:11, color: isOverdue?'#DC2626':'#9B7450', marginTop:1 }}>{isOverdue?'Overdue · ':''}{new Date(rem.date+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>}
                            </div>
                            <button onClick={() => deleteRem(rem.id)} style={{ width:24, height:24, borderRadius:'50%', border:'none', background:'rgba(220,38,38,0.08)', color:'#DC2626', cursor:'pointer', fontSize:14, flexShrink:0 }}>×</button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Empty */}
                {genReminders.length === 0 && (
                  <div style={{ textAlign:'center', padding:'40px 24px', background:'#fff', borderRadius:18, border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                    <div style={{ fontSize:36, marginBottom:10 }}>🔔</div>
                    <div style={{ fontSize:14, fontWeight:700, color:ink, marginBottom:4 }}>No reminders yet</div>
                    <div style={{ fontSize:13, color:'#9B7450' }}>Set reminders for anything — follow-ups, renewals, rehearsals.</div>
                  </div>
                )}

                {/* Done */}
                {done.length > 0 && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.1)', opacity:0.7 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:12 }}>Completed ({done.length})</div>
                    <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                      {done.map(rem => (
                        <div key={rem.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 12px', borderRadius:10, border:'1px solid rgba(196,122,46,0.1)' }}>
                          <button onClick={() => toggleDone(rem)} style={{ width:20, height:20, borderRadius:'50%', border:`2px solid #16A34A`, background:'rgba(22,163,74,0.1)', cursor:'pointer', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                          </button>
                          <div style={{ flex:1, fontSize:13, color:'#9B7450', textDecoration:'line-through' }}>{rem.text}</div>
                          <button onClick={() => deleteRem(rem.id)} style={{ width:24, height:24, borderRadius:'50%', border:'none', background:'rgba(220,38,38,0.08)', color:'#DC2626', cursor:'pointer', fontSize:14 }}>×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── EXPENSES TAB ── */}
          {tab === 'expenses' && (() => {
            const totalExp = genExpenses.reduce((s, e) => s + (Number(e.amount)||0), 0);
            const byCategory = EXPENSE_CATS.map(cat => ({
              cat, total: genExpenses.filter(e => e.category === cat).reduce((s,e) => s + (Number(e.amount)||0), 0)
            })).filter(c => c.total > 0);
            const addExpense = async () => {
              if (!newExpDesc.trim() || !newExpAmt) return;
              setExpAdding(true);
              try {
                const r = await fetch(`${BASE}/vendors/me/expenses`, { method:'POST', headers: authHeaders(token), body: JSON.stringify({ description: newExpDesc.trim(), amount: Number(newExpAmt), category: newExpCat, date: newExpDate }) });
                const d = await r.json();
                if (r.ok) { setGenExpenses(d.expenses || []); setNewExpDesc(''); setNewExpAmt(''); setNewExpCat(''); setNewExpDate(''); }
              } catch {} finally { setExpAdding(false); }
            };
            const deleteExp = async (id) => {
              try {
                const r = await fetch(`${BASE}/vendors/me/expenses/${id}`, { method:'DELETE', headers: authHeaders(token) });
                const d = await r.json();
                if (r.ok) setGenExpenses(d.expenses || []);
              } catch {}
            };
            return (
              <div>
                {/* Summary */}
                {genExpenses.length > 0 && (
                  <div style={{ display:'grid', gridTemplateColumns: byCategory.length ? `repeat(${Math.min(byCategory.length+1,4)},1fr)` : '1fr', gap:10, marginBottom:20 }}>
                    <div style={{ background:'#fff', borderRadius:14, padding:'14px 16px', border:'1px solid rgba(196,122,46,0.15)', textAlign:'center' }}>
                      <div style={{ fontSize:20, fontWeight:800, color:ink }}>₹{totalExp.toLocaleString('en-IN')}</div>
                      <div style={{ fontSize:11, color:'#9B7450', marginTop:2 }}>Total Expenses</div>
                    </div>
                    {byCategory.map(c => (
                      <div key={c.cat} style={{ background:'#fff', borderRadius:14, padding:'14px 16px', border:'1px solid rgba(196,122,46,0.12)', textAlign:'center' }}>
                        <div style={{ fontSize:18, fontWeight:800, color:ink }}>₹{c.total.toLocaleString('en-IN')}</div>
                        <div style={{ fontSize:11, color:'#9B7450', marginTop:2 }}>{c.cat}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add form */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', marginBottom:20 }}>
                  <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:14 }}>Log Expense</div>
                  <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginBottom:10 }}>
                    <input value={newExpDesc} onChange={e => setNewExpDesc(e.target.value)}
                      placeholder="Description e.g. Sound equipment rental"
                      style={{ flex:'2 1 200px', padding:'9px 13px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5' }} />
                    <input type="number" value={newExpAmt} onChange={e => setNewExpAmt(e.target.value)} placeholder="Amount ₹"
                      style={{ flex:'1 1 100px', padding:'9px 13px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5' }} />
                  </div>
                  <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                    <select value={newExpCat} onChange={e => setNewExpCat(e.target.value)}
                      style={{ flex:'1 1 130px', padding:'9px 13px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, background:'#FFFCF5', outline:'none' }}>
                      <option value="">Category</option>
                      {EXPENSE_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input type="date" value={newExpDate} onChange={e => setNewExpDate(e.target.value)}
                      style={{ flex:'1 1 140px', padding:'9px 13px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5' }} />
                    <button onClick={addExpense} disabled={expAdding || !newExpDesc.trim() || !newExpAmt}
                      style={{ padding:'9px 20px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer', opacity:(!newExpDesc.trim()||!newExpAmt||expAdding)?0.5:1, whiteSpace:'nowrap' }}>
                      {expAdding ? 'Adding…' : '+ Log'}
                    </button>
                  </div>
                </div>

                {/* List */}
                {genExpenses.length === 0 ? (
                  <div style={{ textAlign:'center', padding:'40px 24px', background:'#fff', borderRadius:18, border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                    <div style={{ fontSize:36, marginBottom:10 }}>💸</div>
                    <div style={{ fontSize:14, fontWeight:700, color:ink, marginBottom:4 }}>No expenses logged</div>
                    <div style={{ fontSize:13, color:'#9B7450' }}>Track general business expenses — equipment, travel, subscriptions, anything not tied to a specific booking.</div>
                  </div>
                ) : (
                  <div style={{ background:'#fff', borderRadius:18, border:'1px solid rgba(196,122,46,0.12)', overflow:'hidden' }}>
                    <div style={{ padding:'14px 18px', borderBottom:'1px solid rgba(196,122,46,0.1)', fontSize:12, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>All Expenses ({genExpenses.length})</div>
                    <div style={{ display:'flex', flexDirection:'column' }}>
                      {[...genExpenses].sort((a,b)=>(b.date||'0')>(a.date||'0')?1:-1).map((e,i) => (
                        <div key={e.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 18px', borderBottom: i < genExpenses.length-1 ? '1px solid rgba(196,122,46,0.08)' : 'none' }}>
                          {e.category && <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:20, background:'rgba(196,122,46,0.1)', color:'#6B3A1F', whiteSpace:'nowrap' }}>{e.category}</span>}
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ fontSize:13, fontWeight:600, color:ink }}>{e.description}</div>
                            {e.date && <div style={{ fontSize:11, color:'#9B7450', marginTop:1 }}>{new Date(e.date+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>}
                          </div>
                          <div style={{ fontSize:14, fontWeight:800, color:ink, whiteSpace:'nowrap' }}>₹{Number(e.amount||0).toLocaleString('en-IN')}</div>
                          <button onClick={() => deleteExp(e.id)} style={{ width:26, height:26, borderRadius:'50%', border:'none', background:'rgba(220,38,38,0.08)', color:'#DC2626', cursor:'pointer', fontSize:14, flexShrink:0 }}>×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── AVAILABILITY ── */}
          {tab === 'calendar' && (
            <div>
              <div style={{ fontSize:13, color:'#9B7450', marginBottom:16 }}>Block dates you're booked. Customers see your availability before reaching out. Each day has Morning (10AM–2PM) and Evening (4PM–9PM) slots.</div>
              <div style={{ background:'#fff', borderRadius:18, padding:'20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                <VendorAvailabilityCalendar vendorId={vendorId} isVendorView token={token} />
              </div>
            </div>
          )}

          {/* ── REVIEWS (Work → Review) ── */}
          {tab === 'work' && workSubTab === 'review' && (
            <div>
              {/* Your real rating — this is the actual score that affects your ranking
                  in search, kept up to date from customers' post-event reviews. The
                  list below is a separate, older per-booking review feed that's
                  mostly empty for most vendors today — don't read "no reviews below"
                  as "no one has rated you". */}
              {realRating.count > 0 && (
                <div style={{ display:'flex', alignItems:'center', gap:16, background:`linear-gradient(135deg,${ink},#3D2510)`, borderRadius:16, padding:'16px 20px', marginBottom:16, color:'#fff' }}>
                  <div style={{ textAlign:'center', flexShrink:0 }}>
                    <div style={{ fontSize:32, fontWeight:800, lineHeight:1 }}>{realRating.avg.toFixed(1)}</div>
                    <div style={{ display:'flex', gap:1, justifyContent:'center', margin:'4px 0 2px' }}>
                      {[1,2,3,4,5].map(s => <span key={s} style={{ fontSize:12, color:s<=Math.round(realRating.avg)?'#CCAB4A':'rgba(255,255,255,0.25)' }}>★</span>)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize:13, fontWeight:700 }}>Your real rating</div>
                    <div style={{ fontSize:11.5, color:'rgba(255,255,255,0.6)', marginTop:2 }}>From {realRating.count} rated event{realRating.count!==1?'s':''} — this is what actually affects how often you show up in search.</div>
                  </div>
                </div>
              )}
              {reviewsLoading ? (
                <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                  {[1,2,3].map(i => <div key={i} style={{ height:100, borderRadius:16, background:'linear-gradient(90deg,#f0ebe3 25%,#faf5ee 50%,#f0ebe3 75%)', backgroundSize:'200% 100%', animation:'shimmer 1.4s infinite' }} />)}
                </div>
              ) : vendorReviews.length === 0 ? (
                <div style={{ textAlign:'center', padding:'56px 24px', background:'#fff', borderRadius:18, border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                  <div style={{ fontSize:40, marginBottom:12 }}>⭐</div>
                  <div style={{ fontSize:15, fontWeight:700, color:ink, marginBottom:6 }}>No reviews yet</div>
                  <div style={{ fontSize:13, color:'#9B7450', maxWidth:300, margin:'0 auto' }}>After completing a Tendr booking, customers can leave a review. Share your profile to get more bookings.</div>
                  <button onClick={() => setTab('profile')} style={{ marginTop:16, padding:'9px 20px', borderRadius:10, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer' }}>View My Profile →</button>
                </div>
              ) : (
                <div>
                  {/* Rating summary */}
                  {(() => {
                    const avg = vendorReviews.reduce((s,r) => s+(r.rating||0), 0) / vendorReviews.length;
                    const dist = [5,4,3,2,1].map(n => ({ n, count: vendorReviews.filter(r=>Math.round(r.rating)===n).length }));
                    return (
                      <div style={{ background:`linear-gradient(135deg,${ink},#3D2510)`, borderRadius:20, padding:'20px 22px', marginBottom:18, color:'#fff', display:'flex', gap:24, alignItems:'center' }}>
                        <div style={{ textAlign:'center', flexShrink:0 }}>
                          <div style={{ fontSize:44, fontWeight:800, lineHeight:1 }}>{avg.toFixed(1)}</div>
                          <div style={{ display:'flex', gap:2, justifyContent:'center', margin:'6px 0 2px' }}>
                            {[1,2,3,4,5].map(s => <span key={s} style={{ fontSize:14, color:s<=Math.round(avg)?'#CCAB4A':'rgba(255,255,255,0.25)' }}>★</span>)}
                          </div>
                          <div style={{ fontSize:11, color:'rgba(255,255,255,0.5)' }}>{vendorReviews.length} review{vendorReviews.length!==1?'s':''}</div>
                        </div>
                        <div style={{ flex:1, display:'flex', flexDirection:'column', gap:5 }}>
                          {dist.map(({ n, count }) => (
                            <div key={n} style={{ display:'flex', alignItems:'center', gap:8 }}>
                              <span style={{ fontSize:11, color:'rgba(255,255,255,0.5)', width:12, textAlign:'right' }}>{n}</span>
                              <span style={{ fontSize:11, color:'#CCAB4A' }}>★</span>
                              <div style={{ flex:1, height:5, background:'rgba(255,255,255,0.1)', borderRadius:100, overflow:'hidden' }}>
                                <div style={{ height:'100%', width:vendorReviews.length>0?`${(count/vendorReviews.length)*100}%`:'0%', background:'#CCAB4A', borderRadius:100 }} />
                              </div>
                              <span style={{ fontSize:11, color:'rgba(255,255,255,0.4)', width:16 }}>{count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                  {/* Review cards */}
                  <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                    {vendorReviews.map((r, i) => (
                      <div key={r._id||i} style={{ background:'#fff', borderRadius:16, padding:'16px 18px', border:'1px solid rgba(196,122,46,0.12)' }}>
                        <div style={{ display:'flex', alignItems:'flex-start', gap:12, marginBottom:10 }}>
                          <div style={{ width:38, height:38, borderRadius:'50%', background:`linear-gradient(135deg,${gold},${goldLt})`, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:800, fontSize:15, flexShrink:0 }}>
                            {(r.customerName||r.reviewerName||'?').charAt(0).toUpperCase()}
                          </div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <div style={{ fontSize:13.5, fontWeight:700, color:ink }}>{r.customerName||r.reviewerName||'Customer'}</div>
                            <div style={{ display:'flex', gap:2, margin:'3px 0' }}>
                              {[1,2,3,4,5].map(s => <span key={s} style={{ fontSize:13, color:s<=(r.rating||0)?'#CCAB4A':'#D1C5BB' }}>★</span>)}
                              <span style={{ fontSize:11, color:'#9B7450', marginLeft:6 }}>{r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) : ''}</span>
                            </div>
                          </div>
                        </div>
                        {r.comment && <div style={{ fontSize:13, color:'#4B2E1A', lineHeight:1.6, marginBottom:10 }}>{r.comment}</div>}
                        {/* Vendor response */}
                        {r.vendorResponse ? (
                          <div style={{ background:'rgba(196,122,46,0.06)', borderRadius:10, padding:'10px 14px', borderLeft:`3px solid ${gold}` }}>
                            <div style={{ fontSize:11, fontWeight:700, color:gold, marginBottom:3 }}>Your response</div>
                            <div style={{ fontSize:12.5, color:'#4B2E1A', lineHeight:1.5 }}>{r.vendorResponse}</div>
                          </div>
                        ) : (
                          <div>
                            {reviewReply[r._id] !== undefined ? (
                              <div>
                                <textarea value={reviewReply[r._id]} onChange={e => setReviewReply(prev => ({...prev, [r._id]: e.target.value}))}
                                  rows={3} placeholder="Write a professional, helpful response…"
                                  style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:`1.5px solid rgba(196,122,46,0.22)`, fontFamily:font, fontSize:12.5, color:ink, outline:'none', resize:'vertical', boxSizing:'border-box' }} />
                                <div style={{ display:'flex', gap:8, marginTop:6 }}>
                                  <button
                                    disabled={replyPending===r._id}
                                    onClick={async () => {
                                      setReplyPending(r._id);
                                      try {
                                        const res = await fetch(`${BASE}/vendors/reviews/${r._id}/respond`, { method:'POST', headers:authHeaders(token), body:JSON.stringify({ response: reviewReply[r._id] }) });
                                        if (res.ok) {
                                          setVendorReviews(prev => prev.map(rv => rv._id===r._id ? {...rv, vendorResponse: reviewReply[r._id]} : rv));
                                          setReviewReply(prev => { const n={...prev}; delete n[r._id]; return n; });
                                          showToast('Response posted!');
                                        } else showToast('Could not post', false);
                                      } catch { showToast('Error', false); }
                                      setReplyPending(null);
                                    }}
                                    style={{ padding:'7px 16px', borderRadius:8, border:'none', background:gold, color:'#fff', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:font, opacity:replyPending===r._id?0.7:1 }}>
                                    {replyPending===r._id ? 'Posting…' : 'Post Response'}
                                  </button>
                                  <button onClick={() => setReviewReply(prev => { const n={...prev}; delete n[r._id]; return n; })}
                                    style={{ padding:'7px 14px', borderRadius:8, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:font }}>Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <button onClick={() => setReviewReply(prev => ({...prev, [r._id]: ''}))}
                                style={{ padding:'6px 14px', borderRadius:8, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:font }}>Reply →</button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── BUSINESS TOOLS ── */}
          {tab === 'tools' && !tabLocked && (() => {
            const toolInp = { width:'100%', padding:'8px 11px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' };
            const toolLbl = (t) => <label style={{ display:'block', fontSize:11, fontWeight:700, color:'#6B3A1F', marginBottom:3 }}>{t}</label>;
            const TOOL_PILLS = [
              { key:'quotes',   label:'Quote Builder',    icon:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8', accent:'#7C3AED' },
              { key:'invoice',  label:'Invoice Maker',    icon:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 18v-6M9 15h6', accent:gold },
              { key:'contract', label:'Contract Generator', icon:'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z', accent:'#0EA5E9' },
            ];

            // Service-type-specific line item templates for quick fill
            const TEMPLATES = {
              DJ: ['DJ Performance (4 hrs)', 'Sound System Setup', 'LED Dance Floor Lighting', 'Extra Hour Charge', 'MC Hosting Add-on'],
              Singer: ['Solo Performance (45 min)', 'Backing Track Session', 'Live Band Accompaniment', 'Soundcheck (30 min)', 'Custom Song Learning Fee'],
              Musician: ['Live Performance (1 hr)', 'Rehearsal Session', 'Custom Arrangement Fee', 'Equipment Hire Add-on', 'Travel & Logistics'],
              Band: ['Live Band Performance (2 hrs)', 'Soundcheck & Setup', 'Extra Set (30 min)', 'Custom Song Arrangement', 'Equipment Transport'],
              Choreographer: ['Group Choreography (12 sessions)', 'Private Coaching (per session)', 'Flash Mob Coordination', 'Costume Consultation', 'Show Rehearsal Day'],
              Anchor: ['Event Anchoring (4 hrs)', 'Bilingual Script Writing', 'Games & Activities Hosting', 'Custom Script Consultation', 'Travel & Logistics'],
              'Emcee/Host': ['Event Hosting (4 hrs)', 'Custom Script Writing', 'Crowd Engagement Games', 'AV Coordination', 'Travel & Logistics'],
              Photographer: ['Wedding Photography (Full Day)', 'Pre-Wedding Shoot', 'Edited Photo Album (100 prints)', 'Digital Gallery Delivery', 'Second Photographer Add-on'],
              Videographer: ['Wedding Film (Full Day)', 'Cinematic Highlight Reel (5 min)', 'Raw Footage Delivery', 'Drone Add-on', 'Same-Day Edit'],
              Caterer: ['Veg Buffet (per plate)', 'Non-Veg Add-on (per plate)', 'Live Counters Setup (each)', 'Service Staff (per person per day)', 'Crockery & Chafing Dish Rental'],
              Decorator: ['Stage & Entrance Décor', 'Floral Centrepieces (per table)', 'Balloon Arch Setup', 'Lighting Arrangement', 'Cleanup & Breakdown'],
              'Makeup Artist': ['Bridal Makeup (full)', 'Bridesmaids Makeup (each)', 'Hair Styling', 'Pre-Wedding Trial', 'Touch-Up Kit'],
            };
            const tplList = TEMPLATES[serviceType] || ['Service Fee', 'Setup Charge', 'Materials Cost', 'Travel Allowance', 'Miscellaneous'];

            // 5 selectable PDF looks, reused across Quote/Invoice/Contract — every one carries
            // the Tendr logo + vendor name at the top, just with a different accent/layout.
            const ThemeSwatchPicker = ({ value, onChange }) => (
              <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:4 }}>
                {DOC_THEMES.map(th => (
                  <button key={th.id} onClick={() => onChange(th.id)} title={th.name}
                    style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 12px', borderRadius:100, border:`1.5px solid ${value===th.id?th.swatch:'rgba(196,122,46,0.2)'}`, background:value===th.id?`${th.swatch}14`:'#fff', color:value===th.id?th.swatch:'#6B3A1F', fontFamily:font, fontSize:11.5, fontWeight:700, cursor:'pointer' }}>
                    <span style={{ width:12, height:12, borderRadius:'50%', background:th.swatch, flexShrink:0, border:th.id==='mono'?'1px solid rgba(0,0,0,0.15)':'none' }} />
                    {th.name}
                  </button>
                ))}
              </div>
            );

            // Shared Download/Share action row for a themed document — `make` returns the
            // {download,share} promise from generateQuote/generateStandaloneInvoicePDF/generateContractPDF.
            const DocActions = ({ sectionKey, accent, make, disabled }) => {
              const busy = toolGenerating === sectionKey;
              const run = (share) => {
                if (disabled || busy) return;
                setToolGenerating(sectionKey);
                make(share, (ok, wentToWhatsapp) => {
                  setToolGenerating(null);
                  if (ok) showToast(wentToWhatsapp ? 'Downloaded — attach it in WhatsApp' : (share ? 'Shared!' : 'Downloaded!'));
                  else showToast('Could not generate the PDF — try again', false);
                });
              };
              return (
                <div style={{ display:'flex', gap:10 }}>
                  <button disabled={disabled||busy} onClick={() => run(false)}
                    style={{ flex:1, padding:'12px', borderRadius:11, border:'none', background:disabled?'rgba(196,122,46,0.2)':`linear-gradient(135deg,${accent},${accent}cc)`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:700, cursor:disabled||busy?'default':'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8, opacity:busy?0.7:1 }}>
                    {!busy && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>}
                    {busy ? 'Generating…' : 'Download PDF'}
                  </button>
                  <button disabled={disabled||busy} onClick={() => run(true)}
                    style={{ padding:'12px 16px', borderRadius:11, border:`1.5px solid ${disabled?'rgba(196,122,46,0.2)':accent}`, background:'transparent', color:disabled?'rgba(107,58,31,0.4)':accent, fontFamily:font, fontSize:14, fontWeight:700, cursor:disabled||busy?'default':'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                    Share
                  </button>
                </div>
              );
            };

            // Quote builder section
            const setInvItem = (i, k, v) => setToolInvoice(f => ({ ...f, items: f.items.map((it, idx) => idx === i ? { ...it, [k]: v } : it) }));
            const addInvItem = () => setToolInvoice(f => ({ ...f, items: [...f.items, {desc:'',qty:1,rate:''}] }));
            const removeInvItem = (i) => setToolInvoice(f => ({ ...f, items: f.items.filter((_,idx) => idx !== i) }));
            const invSubtotal = toolInvoice.items.reduce((s,i) => s+(Number(i.qty)||1)*(Number(i.rate)||0), 0);
            const invDiscount = Number(toolInvoice.discount)||0;
            const invTotal = invSubtotal - invDiscount;

            return (
              <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

                {/* Section pills */}
                <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                  {TOOL_PILLS.map(p => (
                    <button key={p.key} onClick={() => setToolSection(p.key)}
                      style={{ display:'flex', alignItems:'center', gap:7, padding:'9px 18px', borderRadius:100, border:'1.5px solid', borderColor:toolSection===p.key?p.accent:'rgba(196,122,46,0.2)', background:toolSection===p.key?`${p.accent}18`:'#fff', color:toolSection===p.key?p.accent:'#6B3A1F', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer', transition:'all 0.15s' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={p.icon}/></svg>
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* ── QUOTE BUILDER ── */}
                {toolSection === 'quotes' && (
                  <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                    {/* Pre-written templates */}
                    <div style={{ background:'rgba(124,58,237,0.05)', borderRadius:14, padding:'14px 16px', border:'1.5px solid rgba(124,58,237,0.14)' }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'#7C3AED', marginBottom:10 }}>⚡ Quick Templates — {serviceType || 'Common Services'}</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                        {tplList.map((tpl, i) => (
                          <button key={i} onClick={() => { setEditQuote(null); setQuoteModal(true); }}
                            style={{ padding:'5px 12px', borderRadius:100, background:'rgba(124,58,237,0.1)', border:'1.5px solid rgba(124,58,237,0.22)', color:'#7C3AED', fontFamily:font, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                            {tpl}
                          </button>
                        ))}
                      </div>
                      <div style={{ fontSize:11, color:'#9B7450', marginTop:8 }}>Click a template to open it in the quote builder, then edit and save.</div>
                    </div>

                    {/* New Quote button */}
                    <button onClick={() => { setEditQuote(null); setQuoteModal(true); }}
                      style={{ padding:'12px', borderRadius:11, border:'none', background:`linear-gradient(135deg,#7C3AED,#A855F7)`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      New Quote / Estimate
                    </button>

                    {/* PDF look — applies when downloading/sharing any quote below */}
                    {quotes.length > 0 && (
                      <div>
                        <div style={{ fontSize:11, fontWeight:700, color:'#7C3AED', marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>PDF Template</div>
                        <ThemeSwatchPicker value={toolQuoteTheme} onChange={setToolQuoteTheme} />
                      </div>
                    )}

                    {/* Saved quotes list */}
                    {quotes.length === 0 ? (
                      <div style={{ textAlign:'center', padding:'36px 24px', background:'#fff', borderRadius:16, border:'1px solid rgba(196,122,46,0.1)' }}>
                        <div style={{ fontSize:30, marginBottom:8 }}>📋</div>
                        <div style={{ fontSize:14, fontWeight:700, color:ink, marginBottom:4 }}>No quotes yet</div>
                        <div style={{ fontSize:12, color:'#9B7450' }}>Create your first estimate and download it as a PDF to share with clients.</div>
                      </div>
                    ) : (
                      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                        {quotes.map((q, qi) => {
                          const subtotal = (q.items||[]).reduce((s,i) => s+(Number(i.qty)||1)*(Number(i.rate)||0), 0);
                          const qTotal = subtotal - (Number(q.discount)||0);
                          const rowBusy = toolGenerating === `quote-${qi}`;
                          const runQuote = (share) => {
                            if (rowBusy) return;
                            setToolGenerating(`quote-${qi}`);
                            generateQuote(q, vendorName, serviceType, toolQuoteTheme, { share, onDone: (ok, wa) => {
                              setToolGenerating(null);
                              if (ok) showToast(wa ? 'Downloaded — attach it in WhatsApp' : (share ? 'Shared!' : 'Downloaded!'));
                              else showToast('Could not generate the PDF — try again', false);
                            }});
                          };
                          return (
                            <div key={qi} style={{ background:'#fff', borderRadius:14, border:'1px solid rgba(196,122,46,0.12)', padding:'14px 16px', display:'flex', alignItems:'center', gap:12, flexWrap:'wrap' }}>
                              <div style={{ flex:1, minWidth:0 }}>
                                <div style={{ fontSize:14, fontWeight:700, color:ink }}>{q.clientName || 'Client'}</div>
                                <div style={{ fontSize:11.5, color:'#9B7450', marginTop:2 }}>{q.eventType || ''}{q.eventDate ? ' · ' + new Date(q.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'}) : ''}</div>
                              </div>
                              <div style={{ fontSize:16, fontWeight:800, color:'#7C3AED' }}>₹{qTotal.toLocaleString('en-IN')}</div>
                              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                                {q.status === 'Converted' ? (
                                  <span style={{ fontSize:12, fontWeight:700, color:'#16A34A' }}>✓ Converted to a gig</span>
                                ) : (
                                  <>
                                    <button onClick={() => { setEditQuote(q); setQuoteModal(true); }}
                                      style={{ padding:'6px 12px', borderRadius:8, border:'1.5px solid rgba(124,58,237,0.25)', background:'transparent', color:'#7C3AED', fontFamily:font, fontSize:12, fontWeight:700, cursor:'pointer' }}>Edit</button>
                                    <button disabled={rowBusy} onClick={() => runQuote(false)}
                                      style={{ padding:'6px 12px', borderRadius:8, border:'none', background:'rgba(124,58,237,0.12)', color:'#7C3AED', fontFamily:font, fontSize:12, fontWeight:700, cursor:rowBusy?'default':'pointer', opacity:rowBusy?0.6:1 }}>{rowBusy?'…':'Download ↓'}</button>
                                    <button disabled={rowBusy} onClick={() => runQuote(true)}
                                      style={{ padding:'6px 12px', borderRadius:8, border:'1.5px solid rgba(124,58,237,0.25)', background:'transparent', color:'#7C3AED', fontFamily:font, fontSize:12, fontWeight:700, cursor:rowBusy?'default':'pointer', opacity:rowBusy?0.6:1 }}>Share</button>
                                    <button onClick={() => convertQuoteToOrder(q)}
                                      style={{ padding:'6px 12px', borderRadius:8, border:'none', background:'#16A34A', color:'#fff', fontFamily:font, fontSize:12, fontWeight:700, cursor:'pointer' }}>Convert to Invoice</button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ── INVOICE MAKER ── */}
                {toolSection === 'invoice' && (
                  <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                    {/* Templates */}
                    <div style={{ background:`rgba(196,122,46,0.06)`, borderRadius:14, padding:'14px 16px', border:`1.5px solid rgba(196,122,46,0.18)` }}>
                      <div style={{ fontSize:12, fontWeight:700, color:gold, marginBottom:10 }}>⚡ Quick Line Items — {serviceType || 'Common Services'}</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                        {tplList.map((tpl, i) => (
                          <button key={i}
                            onClick={() => setToolInvoice(f => ({ ...f, items: f.items.some(it => it.desc === tpl) ? f.items : [...f.items.filter(it => it.desc), {desc:tpl,qty:1,rate:''}] }))}
                            style={{ padding:'5px 12px', borderRadius:100, background:`rgba(196,122,46,0.12)`, border:`1.5px solid rgba(196,122,46,0.25)`, color:'#7A5535', fontFamily:font, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                            + {tpl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ background:'#fff', borderRadius:16, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', display:'flex', flexDirection:'column', gap:12 }}>
                      <div style={{ display:'flex', gap:10 }}>
                        <div style={{ flex:1 }}>{toolLbl('Client Name *')}<input style={toolInp} value={toolInvoice.clientName} onChange={e => setToolInvoice(f=>({...f,clientName:e.target.value}))} placeholder="e.g. Rahul Sharma" /></div>
                        <div style={{ flex:1 }}>{toolLbl('Phone')}<input style={toolInp} type="tel" value={toolInvoice.clientPhone} onChange={e => setToolInvoice(f=>({...f,clientPhone:e.target.value}))} placeholder="10-digit" /></div>
                      </div>
                      <div>{toolLbl('Email (optional)')}<input style={toolInp} type="email" value={toolInvoice.clientEmail} onChange={e => setToolInvoice(f=>({...f,clientEmail:e.target.value}))} placeholder="client@email.com" /></div>
                      <div style={{ display:'flex', gap:10 }}>
                        <div style={{ flex:1 }}>{toolLbl('Event Type')}<select style={toolInp} value={toolInvoice.eventType} onChange={e => setToolInvoice(f=>({...f,eventType:e.target.value}))}><option value="">Select</option>{EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                        <div style={{ flex:1 }}>{toolLbl('Event Date')}<input style={toolInp} type="date" value={toolInvoice.eventDate} onChange={e => setToolInvoice(f=>({...f,eventDate:e.target.value}))} /></div>
                      </div>

                      {/* Line items */}
                      <div>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                          {toolLbl('Services / Line Items')}
                          <button onClick={addInvItem} style={{ padding:'4px 11px', borderRadius:7, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>+ Add</button>
                        </div>
                        <div style={{ border:'1.5px solid rgba(196,122,46,0.15)', borderRadius:10, overflow:'hidden' }}>
                          <div style={{ display:'grid', gridTemplateColumns:'1fr 52px 90px 26px', padding:'7px 10px', background:'rgba(196,122,46,0.05)', fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>
                            <span>Description</span><span style={{textAlign:'center'}}>Qty</span><span style={{textAlign:'right'}}>Rate (₹)</span><span/>
                          </div>
                          {toolInvoice.items.map((it, i) => (
                            <div key={i} style={{ display:'grid', gridTemplateColumns:'1fr 52px 90px 26px', gap:4, padding:'7px 10px', borderTop:'1px solid rgba(196,122,46,0.08)', alignItems:'center' }}>
                              <input value={it.desc} onChange={e => setInvItem(i,'desc',e.target.value)} placeholder={`Item ${i+1}`} style={{ padding:'6px 8px', borderRadius:7, border:'1.5px solid rgba(196,122,46,0.2)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', background:'#FFFCF5', width:'100%', boxSizing:'border-box' }} />
                              <input type="number" min="1" value={it.qty} onChange={e => setInvItem(i,'qty',e.target.value)} style={{ padding:'6px 4px', borderRadius:7, border:'1.5px solid rgba(196,122,46,0.2)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', background:'#FFFCF5', width:'100%', boxSizing:'border-box', textAlign:'center' }} />
                              <input type="number" min="0" value={it.rate} onChange={e => setInvItem(i,'rate',e.target.value)} placeholder="0" style={{ padding:'6px 8px', borderRadius:7, border:'1.5px solid rgba(196,122,46,0.2)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', background:'#FFFCF5', width:'100%', boxSizing:'border-box', textAlign:'right' }} />
                              <button onClick={() => removeInvItem(i)} disabled={toolInvoice.items.length===1} style={{ width:22, height:22, borderRadius:5, border:'1px solid rgba(220,38,38,0.2)', background:'transparent', color:'#DC2626', cursor:toolInvoice.items.length===1?'default':'pointer', fontSize:13, display:'flex', alignItems:'center', justifyContent:'center', opacity:toolInvoice.items.length===1?0.3:1 }}>×</button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div style={{ display:'flex', gap:10, alignItems:'flex-end' }}>
                        <div style={{ flex:1 }}>{toolLbl('Discount (₹)')}<input style={toolInp} type="number" min="0" value={toolInvoice.discount} onChange={e => setToolInvoice(f=>({...f,discount:e.target.value}))} placeholder="0" /></div>
                        <div style={{ flex:1, padding:'9px 14px', borderRadius:9, background:'rgba(196,122,46,0.07)', border:'1px solid rgba(196,122,46,0.15)', textAlign:'right' }}>
                          <div style={{ fontSize:10, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em' }}>Total</div>
                          <div style={{ fontSize:20, fontWeight:800, color:gold }}>₹{invTotal.toLocaleString('en-IN')}</div>
                        </div>
                      </div>
                      <div>{toolLbl('Notes (payment terms, inclusions…)')}<textarea style={{ ...toolInp, height:60, resize:'vertical' }} value={toolInvoice.notes} onChange={e => setToolInvoice(f=>({...f,notes:e.target.value}))} placeholder="e.g. 50% advance to confirm booking. Balance due before event." /></div>

                      <div>
                        {toolLbl('PDF Template')}
                        <ThemeSwatchPicker value={toolInvoiceTheme} onChange={setToolInvoiceTheme} />
                      </div>
                      <DocActions sectionKey="invoice" accent={gold} disabled={!toolInvoice.clientName.trim() || !(invTotal > 0)}
                        make={(share, onDone) => generateStandaloneInvoicePDF(toolInvoice, vendorName, toolInvoiceTheme, { share, onDone })} />
                    </div>
                  </div>
                )}

                {/* ── CONTRACT GENERATOR ── */}
                {toolSection === 'contract' && (
                  <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                    {/* Pre-written terms preview */}
                    <div style={{ background:'rgba(14,165,233,0.05)', borderRadius:14, padding:'14px 16px', border:'1.5px solid rgba(14,165,233,0.18)' }}>
                      <div style={{ fontSize:12, fontWeight:700, color:'#0284C7', marginBottom:8 }}>📄 Pre-written Terms Included</div>
                      <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                        {['Payment & advance schedule','Cancellation & refund policy','One free reschedule clause','Equipment & setup responsibilities','Portfolio usage rights','Force majeure protection','Dispute resolution clause'].map((t,i) => (
                          <div key={i} style={{ display:'flex', alignItems:'center', gap:7, fontSize:12, color:'#0369A1' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                            {t}
                          </div>
                        ))}
                      </div>
                      <div style={{ fontSize:11, color:'#9B7450', marginTop:8 }}>These are auto-included. Add custom terms below to override or extend.</div>
                    </div>

                    <div style={{ background:'#fff', borderRadius:16, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)', display:'flex', flexDirection:'column', gap:12 }}>
                      <div style={{ display:'flex', gap:10 }}>
                        <div style={{ flex:1 }}>{toolLbl('Client Name *')}<input style={toolInp} value={toolContract.clientName} onChange={e => setToolContract(f=>({...f,clientName:e.target.value}))} placeholder="e.g. Priya Mehta" /></div>
                        <div style={{ flex:1 }}>{toolLbl('Client Phone')}<input style={toolInp} type="tel" value={toolContract.clientPhone} onChange={e => setToolContract(f=>({...f,clientPhone:e.target.value}))} placeholder="10-digit" /></div>
                      </div>
                      <div style={{ display:'flex', gap:10 }}>
                        <div style={{ flex:1 }}>{toolLbl('Event Type')}<select style={toolInp} value={toolContract.eventType} onChange={e => setToolContract(f=>({...f,eventType:e.target.value}))}><option value="">Select</option>{EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                        <div style={{ flex:1 }}>{toolLbl('Event Date')}<input style={toolInp} type="date" value={toolContract.eventDate} onChange={e => setToolContract(f=>({...f,eventDate:e.target.value}))} /></div>
                      </div>
                      <div>{toolLbl('Event Location')}<input style={toolInp} value={toolContract.location} onChange={e => setToolContract(f=>({...f,location:e.target.value}))} placeholder="e.g. The Grand, Vasant Kunj, Delhi" /></div>
                      <div style={{ display:'flex', gap:10 }}>
                        <div style={{ flex:1 }}>{toolLbl('Total Amount (₹) *')}<input style={toolInp} type="number" min="0" value={toolContract.amount} onChange={e => setToolContract(f=>({...f,amount:e.target.value}))} placeholder="e.g. 25000" /></div>
                        <div style={{ flex:1 }}>{toolLbl('Advance Amount (₹)')}<input style={toolInp} type="number" min="0" value={toolContract.advance} onChange={e => setToolContract(f=>({...f,advance:e.target.value}))} placeholder="e.g. 10000" /></div>
                      </div>
                      <div>{toolLbl('Custom Terms (optional — leave blank to use defaults)')}<textarea style={{ ...toolInp, height:100, resize:'vertical' }} value={toolContract.customTerms} onChange={e => setToolContract(f=>({...f,customTerms:e.target.value}))} placeholder={'Write your own terms, or leave blank to use Tendr\'s standard template:\n• Payment schedule\n• Cancellation policy\n• Rescheduling clause\n…and more'} /></div>

                      <div>
                        {toolLbl('PDF Template')}
                        <ThemeSwatchPicker value={toolContractTheme} onChange={setToolContractTheme} />
                      </div>
                      <DocActions sectionKey="contract" accent="#0EA5E9" disabled={!toolContract.clientName.trim() || !(Number(toolContract.amount) > 0)}
                        make={(share, onDone) => generateContractPDF(toolContract, vendorName, serviceType, toolContractTheme, { share, onDone })} />
                    </div>
                  </div>
                )}

              </div>
            );
          })()}

          {/* ── QUOTES & INVOICES ── */}
          {tab === 'docs' && (() => {
            const INV_STATUS_COLOR = { Unpaid: { bg:'rgba(217,119,6,0.1)', color:'#92400E' }, Paid: { bg:'rgba(22,163,74,0.1)', color:'#166534' } };
            const QSTATUS = { Draft:{ bg:'rgba(156,163,175,0.12)', color:'#6B7280' }, Sent:{ bg:'rgba(59,130,246,0.1)', color:'#1D4ED8' }, Accepted:{ bg:'rgba(22,163,74,0.1)', color:'#166534' }, Declined:{ bg:'rgba(220,38,38,0.08)', color:'#991B1B' }, Converted:{ bg:'rgba(22,163,74,0.14)', color:'#15803D' } };
            return (
              <div>
                <div style={{ fontSize:13, color:'#9B7450', marginBottom:18 }}>Every quote and invoice you've sent, across Tendr chats, Direct Messages, and anything you've logged manually — all in one place.</div>

                <div style={{ fontSize:13, fontWeight:800, color:ink, marginBottom:10 }}>Quotes ({quotes.length})</div>
                {quotes.length === 0 ? (
                  <div style={{ background:'#fff', borderRadius:18, padding:'40px 24px', textAlign:'center', border:'1px solid rgba(196,122,46,0.1)', marginBottom:24 }}>
                    <div style={{ fontSize:36, marginBottom:10 }}>📋</div>
                    <div style={{ fontSize:15, fontWeight:800, color:ink, marginBottom:6 }}>No quotes yet</div>
                    <div style={{ fontSize:13, color:'#9B7450', marginBottom:16, maxWidth:320, margin:'0 auto 16px' }}>
                      Create estimates for clients before they confirm. A professional quote converts enquiries into bookings.
                    </div>
                    <button onClick={() => { setEditQuote(null); setQuoteModal(true); }} style={{ padding:'10px 22px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:700, cursor:'pointer' }}>
                      + Create First Quote
                    </button>
                  </div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:24 }}>
                    {quotes.map(q => {
                      const qtotal = (q.items||[]).reduce((s,i) => s+(Number(i.qty)||1)*(Number(i.rate)||0), 0) - (Number(q.discount)||0);
                      const qs = QSTATUS[q.status] || QSTATUS.Draft;
                      return (
                        <div key={q.id} style={{ background:'#fff', borderRadius:14, padding:'14px 16px', border:'1px solid rgba(196,122,46,0.12)' }}>
                          <div style={{ display:'flex', alignItems:'flex-start', gap:12 }}>
                            <div style={{ width:38, height:38, borderRadius:10, background:'rgba(196,122,46,0.07)', display:'flex', alignItems:'center', justifyContent:'center', color:gold, fontWeight:800, fontSize:15, flexShrink:0 }}>
                              {(q.clientName||'?').charAt(0).toUpperCase()}
                            </div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                                <span style={{ fontWeight:700, color:ink, fontSize:14 }}>{q.clientName}</span>
                                <span style={{ fontSize:10.5, fontWeight:700, padding:'2px 8px', borderRadius:100, background:qs.bg, color:qs.color }}>{q.status||'Draft'}</span>
                              </div>
                              <div style={{ fontSize:12, color:'#9B7450', marginTop:2, display:'flex', flexWrap:'wrap', gap:'2px 10px' }}>
                                {q.eventType && <span>{q.eventType}</span>}
                                {q.eventDate && <span>{new Date(q.eventDate).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>}
                                {q.clientPhone && <span>{q.clientPhone}</span>}
                              </div>
                            </div>
                            <div style={{ textAlign:'right', flexShrink:0 }}>
                              <div style={{ fontSize:16, fontWeight:800, color:ink }}>₹{qtotal.toLocaleString('en-IN')}</div>
                              <div style={{ fontSize:10, color:'#9B7450', marginTop:1 }}>{(q.items||[]).length} item{(q.items||[]).length!==1?'s':''}</div>
                            </div>
                          </div>
                          <div style={{ display:'flex', gap:6, marginTop:10, flexWrap:'wrap' }}>
                            <button onClick={() => generateQuote(q, vendorName, serviceType)}
                              style={{ padding:'5px 12px', borderRadius:8, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontFamily:font, fontSize:12, fontWeight:700, cursor:'pointer' }}>
                              Print / PDF
                            </button>
                            {q.clientPhone && (
                              <a href={`https://wa.me/91${q.clientPhone.replace(/\D/g,'')}?text=${encodeURIComponent(`Hi ${q.clientName}, please find your estimate for the ${q.eventType||'event'}: Total ₹${qtotal.toLocaleString('en-IN')}. Contact me for full details. — ${vendorName}`)}`}
                                target="_blank" rel="noopener noreferrer"
                                style={{ padding:'5px 12px', borderRadius:8, border:'none', background:'#25D366', color:'#fff', fontFamily:font, fontSize:12, fontWeight:700, textDecoration:'none' }}>
                                WhatsApp
                              </a>
                            )}
                            {q.status !== 'Converted' && ['Sent','Accepted','Declined'].filter(s => s !== q.status).map(s => (
                              <button key={s} onClick={() => updateQuoteStatus(q.id, s)}
                                style={{ padding:'5px 12px', borderRadius:8, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                                → {s}
                              </button>
                            ))}
                            {q.status === 'Converted' ? (
                              <span style={{ padding:'5px 12px', borderRadius:8, fontSize:12, fontWeight:700, color:'#16A34A' }}>✓ Converted to a gig</span>
                            ) : (
                              <button onClick={() => convertQuoteToOrder(q)}
                                style={{ padding:'5px 12px', borderRadius:8, border:'none', background:'#16A34A', color:'#fff', fontFamily:font, fontSize:12, fontWeight:700, cursor:'pointer' }}>
                                Convert to Invoice
                              </button>
                            )}
                            {q.status !== 'Converted' && <button onClick={() => { setEditQuote(q); setQuoteModal(true); }}
                              style={{ padding:'5px 12px', borderRadius:8, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                              Edit
                            </button>}
                            {q.status !== 'Converted' && <button onClick={() => { if (window.confirm('Delete this quote?')) deleteQuote(q.id); }}
                              style={{ padding:'5px 10px', borderRadius:8, border:'1.5px solid rgba(220,38,38,0.2)', background:'transparent', color:'#DC2626', fontFamily:font, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                              ×
                            </button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ fontSize:13, fontWeight:800, color:ink, marginBottom:10 }}>Invoices ({invoices.length})</div>
                {invoices.length === 0 ? (
                  <div style={{ background:'#fff', borderRadius:14, padding:'24px', textAlign:'center', border:'1.5px dashed rgba(196,122,46,0.18)', color:'#9B7450', fontSize:13 }}>No invoices yet — send one from a Jobs row or a chat.</div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {invoices.slice().reverse().map(inv => {
                      const is = INV_STATUS_COLOR[inv.status] || INV_STATUS_COLOR.Unpaid;
                      return (
                        <div key={inv.id} style={{ background:'#fff', borderRadius:12, border:'1px solid rgba(196,122,46,0.12)', padding:'11px 14px', display:'flex', alignItems:'center', gap:12, flexWrap:'wrap' }}>
                          <div style={{ flex:1, minWidth:120 }}>
                            <div style={{ fontSize:13.5, fontWeight:700, color:ink }}>{inv.clientName || 'Client'}</div>
                            <div style={{ fontSize:11, color:'#9B7450' }}>{inv.gigType === 'booking' ? '🔷 Tendr booking' : '📋 Outside gig'}</div>
                          </div>
                          <div style={{ fontSize:14, fontWeight:800, color:ink }}>₹{Number(inv.total||0).toLocaleString('en-IN')}</div>
                          <select value={inv.status} onChange={(e) => setInvoiceStatus(inv.id, e.target.value)}
                            style={{ padding:'5px 10px', borderRadius:8, border:'none', background:is.bg, color:is.color, fontFamily:font, fontSize:11.5, fontWeight:700, cursor:'pointer', outline:'none' }}>
                            {['Unpaid','Paid'].map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── PACKAGES ── */}
          {tab === 'packages' && (
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
                <div>
                  <div style={{ fontSize:15, fontWeight:800, color:ink }}>Your Packages</div>
                  <div style={{ fontSize:12, color:'#9B7450', marginTop:2 }}>Clients see these on your profile. Helps them understand your offerings and pricing upfront.</div>
                </div>
                <button onClick={() => { setPkgDraft({ name:'', description:'', price:'', unit:'per event', items:'' }); setPkgModal('new'); }}
                  style={{ padding:'9px 16px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13, fontWeight:700, cursor:'pointer', flexShrink:0, boxShadow:'0 3px 12px rgba(196,122,46,0.3)' }}>
                  + Add Package
                </button>
              </div>
              {packages.length === 0 ? (
                <div style={{ textAlign:'center', padding:'56px 24px', background:'#fff', borderRadius:18, border:'1.5px dashed rgba(196,122,46,0.18)' }}>
                  <div style={{ fontSize:40, marginBottom:12 }}>🏷️</div>
                  <div style={{ fontSize:15, fontWeight:700, color:ink, marginBottom:6 }}>No packages yet</div>
                  <div style={{ fontSize:13, color:'#9B7450', marginBottom:16, maxWidth:300, margin:'0 auto 16px' }}>Create packages so clients know exactly what to expect — Bronze, Silver, Gold or whatever fits your service.</div>
                  <button onClick={() => { setPkgDraft({ name:'', description:'', price:'', unit:'per event', items:'' }); setPkgModal('new'); }}
                    style={{ padding:'10px 22px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:700, cursor:'pointer' }}>
                    + Create First Package
                  </button>
                </div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                  {packages.map((pkg, i) => (
                    <div key={i} style={{ background:'#fff', borderRadius:16, padding:'16px 18px', border:'1px solid rgba(196,122,46,0.12)', display:'flex', alignItems:'flex-start', gap:14 }}>
                      <div style={{ width:44, height:44, borderRadius:12, background:`linear-gradient(135deg,${gold},${goldLt})`, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:800, fontSize:18, flexShrink:0 }}>
                        {['🥉','🥈','🥇','💎'][Math.min(i,3)]}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:2 }}>{pkg.name}</div>
                        {pkg.description && <div style={{ fontSize:12.5, color:'#9B7450', marginBottom:6, lineHeight:1.5 }}>{pkg.description}</div>}
                        {pkg.items && <div style={{ fontSize:11.5, color:'#6B3A1F', lineHeight:1.6 }}>
                          {pkg.items.split('\n').filter(Boolean).map((it,j) => <div key={j}>• {it}</div>)}
                        </div>}
                      </div>
                      <div style={{ textAlign:'right', flexShrink:0 }}>
                        {pkg.price && <div style={{ fontSize:16, fontWeight:800, color:gold }}>₹{Number(pkg.price).toLocaleString('en-IN')}</div>}
                        {pkg.unit && <div style={{ fontSize:11, color:'#9B7450' }}>{pkg.unit}</div>}
                        <div style={{ display:'flex', gap:6, marginTop:8, justifyContent:'flex-end' }}>
                          <button onClick={() => { setPkgDraft({...pkg}); setPkgModal(i); }}
                            style={{ padding:'5px 12px', borderRadius:7, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>Edit</button>
                          <button onClick={() => { const updated = packages.filter((_,j)=>j!==i); savePackages(updated); showToast('Package removed'); }}
                            style={{ padding:'5px 12px', borderRadius:7, border:'1.5px solid rgba(220,38,38,0.25)', background:'rgba(220,38,38,0.05)', color:'#DC2626', fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>Remove</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Package modal */}
              {pkgModal !== null && (
                <div style={{ position:'fixed', inset:0, background:'rgba(28,10,4,0.55)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={e => { if (e.target===e.currentTarget) setPkgModal(null); }}>
                  <div style={{ background:'#fff', borderRadius:20, padding:'24px 22px', width:'100%', maxWidth:440, boxShadow:'0 20px 60px rgba(28,10,4,0.25)' }}>
                    <div style={{ fontSize:16, fontWeight:800, color:ink, marginBottom:16 }}>{pkgModal==='new' ? 'New Package' : 'Edit Package'}</div>
                    {[
                      { label:'Package Name *', key:'name', placeholder:'e.g. Gold Package' },
                      { label:'Short Description', key:'description', placeholder:'What the client gets at a glance' },
                      { label:'Price (₹)', key:'price', placeholder:'e.g. 15000', type:'number' },
                      { label:'Pricing Unit', key:'unit', placeholder:'per event / per hour / per day' },
                    ].map(({ label, key, placeholder, type }) => (
                      <div key={key} style={{ marginBottom:12 }}>
                        <label style={{ fontSize:12, fontWeight:700, color:'#6B3A1F', display:'block', marginBottom:4 }}>{label}</label>
                        <input type={type||'text'} value={pkgDraft[key]} onChange={e => setPkgDraft(p => ({...p, [key]:e.target.value}))} placeholder={placeholder}
                          style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', boxSizing:'border-box' }} />
                      </div>
                    ))}
                    <div style={{ marginBottom:16 }}>
                      <label style={{ fontSize:12, fontWeight:700, color:'#6B3A1F', display:'block', marginBottom:4 }}>What's Included (one item per line)</label>
                      <textarea value={pkgDraft.items} onChange={e => setPkgDraft(p => ({...p, items:e.target.value}))} rows={4} placeholder={"Sound system setup\nWireless microphone\n4-hour coverage"}
                        style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', resize:'vertical', boxSizing:'border-box' }} />
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <button onClick={() => {
                        if (!pkgDraft.name.trim()) { showToast('Name is required', false); return; }
                        let updated;
                        if (pkgModal === 'new') updated = [...packages, pkgDraft];
                        else { updated = [...packages]; updated[pkgModal] = pkgDraft; }
                        savePackages(updated); setPkgModal(null); showToast(pkgModal==='new'?'Package added!':'Package updated!');
                      }} style={{ flex:1, padding:'11px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:700, cursor:'pointer' }}>
                        {pkgModal === 'new' ? 'Add Package' : 'Save Changes'}
                      </button>
                      <button onClick={() => setPkgModal(null)} style={{ padding:'11px 18px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:13, fontWeight:600, cursor:'pointer' }}>Cancel</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── PERFORMANCE DETAILS (artists only) ── */}
          {tab === 'gig-profile' && modules.includes('performance') && (() => {
            const svc = serviceType;

            const GENRES = ['Bollywood','EDM','Classical','Hip-Hop','Sufi','Punjabi','Jazz','Rock','Pop','Folk','Ghazal','Devotional'];
            const LANGS  = ['Hindi','English','Punjabi','Tamil','Telugu','Kannada','Malayalam','Bengali','Gujarati','Marathi'];
            const DANCE  = ['Bollywood','Classical','Contemporary','Hip-Hop','Salsa','Couple Dance','Group','Kathak','Bharatnatyam','Garba'];

            const TYPE_CFG = {
              DJ:                  { label:'DJ Profile',           sub:'Music, setup, and demo reel', styleOpts:['Indoor','Outdoor','Wedding','Corporate','Club','Festival'], showGenres:true, showDJ:true },
              'Emcee/Host':        { label:'Hosting Profile',      sub:'Languages, style, and script samples', styleOpts:['Formal','Casual','Bilingual','Interactive','High-energy'], showLangs:true },
              Anchor:              { label:'Anchoring Profile',    sub:'Languages, delivery style, and sample scripts', styleOpts:['Formal','Casual','Bilingual','Scripted','Improvised'], showLangs:true },
              Band:                { label:'Band Profile',         sub:'Lineup, genres, and setlist', styleOpts:['Live Band','Cover Songs','Original Compositions','Jazz Set','Bollywood Night','Sufi Night'], showGenres:true, showBand:true },
              Singer:              { label:'Vocalist Profile',     sub:'Vocal genres, languages, and repertoire', styleOpts:['Solo Vocals','Duet','Background Vocals','Live Looping','Classical','Ghazal'], showGenres:true, showLangs:true },
              Musician:            { label:'Musician Profile',     sub:'Instruments, genres, and performance style', styleOpts:['Solo','Duo','Ensemble','Classical','Fusion','Acoustic'], showGenres:true, showInstr:true },
              Choreographer:       { label:'Choreographer Profile',sub:'Dance styles, specialties, and portfolio', styleOpts:['Group Choreography','Solo Coaching','Flash Mob','Stage Direction','Sangeet Specialist'], showDance:true },
              Performer:           { label:'Performer Profile',    sub:'Act type, style, and showcase links', styleOpts:['Stage Act','Walk Act','Flash Mob','Stunt','Dance','Comedy','Circus'] },
              'Stand-up Comedian': { label:'Comedy Profile',       sub:'Comedy style, set material, and socials', styleOpts:['Stand-Up','Roast','Mimicry','Improv','Corporate Safe','Open Mic'], showLangs:true },
              Magician:            { label:'Magic Show Profile',   sub:'Show type and demo reel', showMagic:true },
            };
            const cfg = TYPE_CFG[svc] || { label:'Performance Profile', sub:'Tell event planners about your act' };

            const toggleChip = (field, val) => setPerfDraft(p => {
              const arr = p[field] || [];
              return { ...p, [field]: arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val] };
            });

            const cs = { padding:'6px 14px', borderRadius:100, fontSize:12.5, fontWeight:600, fontFamily:font, cursor:'pointer', transition:'all 0.15s', border:'1.5px solid' };
            const ChipRow = ({ field, opts }) => (
              <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
                {opts.map(opt => {
                  const on = (perfDraft[field] || []).includes(opt);
                  return <button key={opt} onClick={() => toggleChip(field, opt)}
                    style={{ ...cs, background:on?gold:'#fff', color:on?'#fff':'#6B3A1F', borderColor:on?gold:'rgba(196,122,46,0.22)' }}>{opt}</button>;
                })}
              </div>
            );
            const ToggleRow = ({ field, opts }) => (
              <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                {opts.map(opt => {
                  const on = perfDraft[field] === opt;
                  return <button key={opt} onClick={() => setPerfDraft(p => ({ ...p, [field]: p[field] === opt ? '' : opt }))}
                    style={{ ...cs, background:on?gold:'#fff', color:on?'#fff':'#6B3A1F', borderColor:on?gold:'rgba(196,122,46,0.22)' }}>{opt}</button>;
                })}
              </div>
            );
            const lbl = (text) => <label style={{ fontSize:12, fontWeight:700, color:'#6B3A1F', display:'block', marginBottom:6 }}>{text}</label>;
            const inp = (field, placeholder) => (
              <input value={perfDraft[field] || ''} onChange={e => setPerfDraft(p => ({ ...p, [field]: e.target.value }))} placeholder={placeholder}
                style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', boxSizing:'border-box' }} />
            );
            const row = (label, children) => <div>{lbl(label)}{children}</div>;

            const setlistLabel = performanceLabel(svc);
            const setlistPlaceholder = svc === 'Magician' ? 'Describe your show — acts included, duration, audience interaction...' : ['Emcee/Host','Anchor'].includes(svc) ? 'e.g. Welcome address, Games, Couple Q&A, Award rounds, Closing...' : 'List songs, sets, or themes you perform — helps event planners book you faster';

            const savePerfDetails = async () => {
              setPerfSaving(true);
              try {
                const payload = {
                  genres:         perfDraft.genresArr,
                  performingStyle:perfDraft.styleArr,
                  languages:      perfDraft.langsArr,
                  danceStyles:    perfDraft.danceStylesArr,
                  showType:       perfDraft.showTypeArr,
                  equipment:      perfDraft.equipmentArr,
                  instruments:    perfDraft.instruments.split(',').map(s => s.trim()).filter(Boolean),
                  bandSize:       perfDraft.bandSize,
                  setupType:      perfDraft.setupType,
                  lightsIncluded: perfDraft.lightsIncluded,
                  propsNeeded:    perfDraft.propsNeeded,
                  setlist:        perfDraft.setlist,
                  showreel:       perfDraft.showreel,
                  social:         { instagram: perfDraft.instagram, youtube: perfDraft.youtube },
                };
                await fetch(`${BASE}/vendors/${vendorId}/gigpro`, { method:'PATCH', headers:authHeaders(token), body:JSON.stringify(payload) });
                showToast('Performance details saved!');
              } catch { showToast('Could not save', false); }
              setPerfSaving(false);
            };

            return (
              <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
                <div style={{ fontSize:15, fontWeight:800, color:ink, marginBottom:4 }}>{cfg.label}</div>
                <div style={{ fontSize:12, color:'#9B7450', marginTop:-16 }}>{cfg.sub}</div>

                {/* ── Media Gallery ── */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>Media Gallery</div>
                    <button onClick={() => photoFileRef.current?.click()} disabled={photoUploading}
                      style={{ padding:'6px 14px', borderRadius:9, border:`1.5px solid ${gold}`, background:'transparent', color:gold, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:font, opacity:photoUploading?0.6:1 }}>
                      {photoUploading ? 'Uploading…' : '+ Add Photos'}
                    </button>
                    <input ref={photoFileRef} type="file" accept="image/*" multiple style={{ display:'none' }} onChange={e => uploadPortfolioPhotos(e.target.files)} />
                  </div>
                  {portfolioPhotos.length > 0 ? (
                    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(90px,1fr))', gap:8 }}>
                      {portfolioPhotos.map((p, i) => (
                        <div key={i} style={{ aspectRatio:'1', borderRadius:10, overflow:'hidden', background:'rgba(196,122,46,0.06)', border:'1px solid rgba(196,122,46,0.12)' }}>
                          <img src={p.url || p} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign:'center', padding:'24px 0', color:'#9B7450', fontSize:12 }}>
                      <div style={{ fontSize:28, marginBottom:6 }}>📸</div>
                      No photos yet — upload your best work to attract more bookings
                    </div>
                  )}

                  {/* Video / Reel links */}
                  <div style={{ marginTop:16, borderTop:'1px solid rgba(196,122,46,0.08)', paddingTop:14 }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
                      <div style={{ fontSize:13, fontWeight:700, color:ink }}>Video Reels & Demo Links</div>
                      <button onClick={() => setMediaModal(true)} style={{ padding:'5px 12px', borderRadius:8, border:`1.5px solid rgba(196,122,46,0.25)`, background:'transparent', color:gold, fontSize:11.5, fontWeight:700, cursor:'pointer', fontFamily:font }}>+ Add Link</button>
                    </div>
                    {mediaLinks.length > 0 ? (
                      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                        {mediaLinks.map((m, i) => {
                          const url = m.url || '';
                          const isYt = url.includes('youtu');
                          const isIg = url.includes('instagram');
                          const icon = isYt ? '▶️' : isIg ? '📸' : '🔗';
                          return (
                            <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:10, background:'rgba(196,122,46,0.04)', border:'1px solid rgba(196,122,46,0.1)' }}>
                              <span style={{ fontSize:18 }}>{icon}</span>
                              <div style={{ flex:1, minWidth:0 }}>
                                <div style={{ fontSize:12.5, fontWeight:700, color:ink, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{m.title || m.url}</div>
                                <div style={{ fontSize:11, color:'#9B7450', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{m.url}</div>
                              </div>
                              <a href={m.url} target="_blank" rel="noopener noreferrer" style={{ color:gold, fontSize:11.5, fontWeight:700, textDecoration:'none', flexShrink:0 }}>Open</a>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ fontSize:12, color:'#9B7450', textAlign:'center', padding:'10px 0' }}>Add a YouTube/Instagram reel or SoundCloud demo so planners can hear/see your work</div>
                    )}
                  </div>
                </div>

                {/* ── Performance Details form ── */}
                <div style={{ background:'#fff', borderRadius:18, padding:'20px', border:'1px solid rgba(196,122,46,0.12)', display:'flex', flexDirection:'column', gap:16 }}>

                  {/* Performing Style */}
                  {cfg.styleOpts && row('Performing Style', <ChipRow field="styleArr" opts={cfg.styleOpts}/>)}

                  {/* Music Genres */}
                  {cfg.showGenres && row('Music Genres', <ChipRow field="genresArr" opts={GENRES}/>)}

                  {/* Languages */}
                  {cfg.showLangs && row('Languages', <ChipRow field="langsArr" opts={LANGS}/>)}

                  {/* Band: size + instruments */}
                  {cfg.showBand && (<>
                    <div>
                      {lbl('Number of Members')}
                      <input type="number" min="1" value={perfDraft.bandSize || ''} onChange={e => setPerfDraft(p => ({ ...p, bandSize: e.target.value }))} placeholder="e.g. 5"
                        style={{ width:110, padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none' }}/>
                    </div>
                    {row('Instruments (comma-separated)', inp('instruments', 'e.g. Guitar, Tabla, Keyboard, Violin'))}
                  </>)}

                  {/* Musician: instruments only */}
                  {cfg.showInstr && !cfg.showBand && row('Instruments (comma-separated)', inp('instruments', 'e.g. Violin, Tabla, Flute, Sitar'))}

                  {/* Dance Styles */}
                  {cfg.showDance && row('Dance Styles', <ChipRow field="danceStylesArr" opts={DANCE}/>)}

                  {/* DJ: Setup + Lights */}
                  {cfg.showDJ && (<>
                    {row('Setup Type', <ToggleRow field="setupType" opts={['Basic Setup','Full Production','Mobile DJ']}/>)}
                    {row('Lights Included?', <ToggleRow field="lightsIncluded" opts={['Yes','No']}/>)}
                  </>)}

                  {/* Magician: Show Type + Props */}
                  {cfg.showMagic && (<>
                    {row('Show Type', <ChipRow field="showTypeArr" opts={['Close-up Magic','Stage Illusions','Mentalism',"Children's Show",'Corporate Magic','Escape Act']}/>)}
                    {row('Props / Stage Setup Needed?', <ToggleRow field="propsNeeded" opts={['Yes','No']}/>)}
                  </>)}

                  {/* Setlist / description */}
                  <div>
                    {lbl(setlistLabel)}
                    <textarea value={perfDraft.setlist || ''} onChange={e => setPerfDraft(p => ({ ...p, setlist: e.target.value }))} rows={4} placeholder={setlistPlaceholder}
                      style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', resize:'vertical', boxSizing:'border-box' }}/>
                  </div>

                  {/* Showreel */}
                  {row('Showreel / Demo Link', inp('showreel', 'YouTube, Instagram Reel, or SoundCloud URL'))}

                  {/* Social */}
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                    {row('Instagram Handle', inp('instagram', '@yourhandle'))}
                    {row('YouTube Channel', inp('youtube', 'YouTube channel URL'))}
                  </div>

                  <button disabled={perfSaving} onClick={savePerfDetails}
                    style={{ padding:'11px', borderRadius:10, border:'none', background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontFamily:font, fontSize:14, fontWeight:700, cursor:perfSaving?'default':'pointer', opacity:perfSaving?0.7:1 }}>
                    {perfSaving ? 'Saving…' : 'Save Performance Details'}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ── GROW (Flyer Builder + Link Hub) ── */}
          {tab === 'market' && !tabLocked && (
            <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
              {/* Flyer Builder */}
              <div>
                <div style={{ fontSize:11, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.12em', marginBottom:12 }}>Flyer Builder</div>
                <div style={{ background:'#fff', borderRadius:18, padding:'24px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                  <Suspense fallback={<div style={{ color:'#9B7450', fontSize:13 }}>Loading flyer builder…</div>}>
                    <FlyerBuilderLazy vendorName={vendorName} serviceType={serviceType} />
                  </Suspense>
                </div>
              </div>
              {/* Link Hub */}
              <div>
                <div style={{ fontSize:11, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.12em', marginBottom:12 }}>Link Hub</div>
                <div style={{ background:'#fff', borderRadius:18, padding:'24px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                  <Suspense fallback={<div style={{ color:'#9B7450', fontSize:13 }}>Loading Link Hub…</div>}>
                    <LinktreeBuilderLazy token={token} vendorId={vendorId} vendorName={vendorName} />
                  </Suspense>
                </div>
              </div>
            </div>
          )}

          {/* ── INSIGHTS ── */}
          {tab === 'insights' && !tabLocked && (() => {
            const totalGigs = outsideOrders.length + bookings.length;
            const confirmedGigs = outsideOrders.filter(o => ['Confirmed','Completed'].includes(o.status)).length + bookings.filter(b => ['Confirmed','Completed'].includes(b.status)).length;
            const convRate = totalGigs > 0 ? Math.round((confirmedGigs / totalGigs) * 100) : 0;
            const totalRevenue = outsideOrders.reduce((s,o) => s+(o.amount||0), 0) + bookings.reduce((s,b) => s+(b.amount||0), 0);
            const totalCollected = outsideOrders.reduce((s,o) => s+(o.paidAmount||0), 0) + bookings.filter(b=>['Confirmed','Completed'].includes(b.status)).reduce((s,b)=>s+(b.amount||0),0);
            const collectionRate = totalRevenue > 0 ? Math.round((totalCollected / totalRevenue) * 100) : 0;
            const avgDeal = confirmedGigs > 0 ? Math.round(totalRevenue / confirmedGigs) : 0;
            // Top event types
            const typeCounts = {};
            [...outsideOrders, ...bookings].forEach(o => {
              const t = o.eventType || o.occasionType || 'Other';
              typeCounts[t] = (typeCounts[t] || 0) + 1;
            });
            const topTypes = Object.entries(typeCounts).sort((a,b)=>b[1]-a[1]).slice(0,5);
            // Lead sources
            const srcCounts = {};
            outsideOrders.forEach(o => { const s = o.source||'Other'; srcCounts[s]=(srcCounts[s]||0)+1; });
            const topSrcs = Object.entries(srcCounts).sort((a,b)=>b[1]-a[1]).slice(0,6);
            // Monthly trend — last 6 months
            const now6 = new Date();
            const months6 = Array.from({length:6},(_,i) => {
              const d = new Date(now6.getFullYear(), now6.getMonth()-(5-i), 1);
              return { label:d.toLocaleDateString('en-IN',{month:'short'}), year:d.getFullYear(), month:d.getMonth(), rev:0, count:0 };
            });
            [...outsideOrders,...bookings].forEach(o => {
              const d = new Date(o.createdAt||o.eventDate);
              if (isNaN(d)) return;
              const m = months6.find(m=>m.month===d.getMonth()&&m.year===d.getFullYear());
              if (m) { m.rev += Number(o.amount)||0; m.count++; }
            });
            const maxRev = Math.max(...months6.map(m=>m.rev), 1);
            const maxCnt = Math.max(...months6.map(m=>m.count), 1);

            // Rule-based weekly tips — plain thresholds on numbers already computed above
            // (or fetched into pricingInsights/responseTime), not an AI call. Cheap and
            // deterministic beats a nicer-sounding tip that might be wrong; AI phrasing
            // can be layered on top of these later once the underlying numbers are trusted.
            const tips = [];
            if (responseTime?.available && responseTime.platformAvgResponseMinutes != null) {
              const mine = responseTime.avgResponseMinutes, plat = responseTime.platformAvgResponseMinutes;
              const fmt = (m) => m < 60 ? `${m}m` : `${(m/60).toFixed(1)}h`;
              if (mine > plat * 1.3) tips.push({ icon:'⏱️', tone:'warn', text:`Your response time (${fmt(mine)}) is slower than the platform average (${fmt(plat)}) — faster replies correlate with more bookings.` });
              else if (mine < plat * 0.7) tips.push({ icon:'⚡', tone:'good', text:`You respond faster than most vendors (${fmt(mine)} vs ${fmt(plat)} average) — keep it up.` });
            }
            if (totalGigs >= 5 && convRate < 30) tips.push({ icon:'📉', tone:'warn', text:`Your conversion rate (${convRate}%) is on the lower side — review your pricing, response time, or portfolio.` });
            if (totalRevenue - totalCollected > 0 && collectionRate < 50) tips.push({ icon:'💸', tone:'warn', text:`₹${(totalRevenue-totalCollected).toLocaleString('en-IN')} is still outstanding from past gigs — worth following up on pending payments.` });
            if (pricingInsights?.available && pricingInsights.yourPercentile != null) {
              if (pricingInsights.yourPercentile < 20) tips.push({ icon:'🔻', tone:'warn', text:`Your price is in the bottom 20% for your category — you may be underpricing compared to the market.` });
              else if (pricingInsights.yourPercentile > 80) tips.push({ icon:'🔺', tone:'info', text:`Your price is in the top 20% for your category — make sure your portfolio and reviews back up the premium.` });
            }
            if (topTypes.length && totalGigs >= 5) {
              const [topType, topCount] = topTypes[0];
              const share = Math.round((topCount/totalGigs)*100);
              if (share >= 60) tips.push({ icon:'🎯', tone:'info', text:`${share}% of your business is ${topType} events — consider either doubling down on that niche or diversifying.` });
            }
            if (pricingInsights?.categoryConversion && totalGigs >= 5) {
              const catPct = Math.round(pricingInsights.categoryConversion.conversionRate*100);
              if (convRate < catPct - 15) tips.push({ icon:'📊', tone:'warn', text:`Your conversion (${convRate}%) is well below the ${catPct}% of ${serviceType} chats that end up paid site-wide — worth checking your pricing or response time against the rest of this tab.` });
            }

            const statCard = (label, value, sub, color='#C47A2E') => (
              <div style={{ background:'#fff', borderRadius:16, padding:'16px 18px', border:'1px solid rgba(196,122,46,0.12)', flex:1, minWidth:0 }}>
                <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:4 }}>{label}</div>
                <div style={{ fontSize:24, fontWeight:800, color, fontVariantNumeric:'tabular-nums' }}>{value}</div>
                {sub && <div style={{ fontSize:11, color:'#9B7450', marginTop:3 }}>{sub}</div>}
              </div>
            );

            return (
              <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
                <div style={{ fontSize:15, fontWeight:800, color:ink }}>Business Insights</div>

                {/* This week's tips — rule-based, from the numbers already on this page */}
                {tips.length > 0 && (
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {tips.map((t, i) => (
                      <div key={i} style={{
                        display:'flex', alignItems:'flex-start', gap:10, padding:'12px 14px', borderRadius:14,
                        background: t.tone==='warn' ? 'rgba(220,38,38,0.06)' : t.tone==='good' ? 'rgba(22,163,74,0.06)' : 'rgba(196,122,46,0.06)',
                        border: `1.5px solid ${t.tone==='warn' ? 'rgba(220,38,38,0.18)' : t.tone==='good' ? 'rgba(22,163,74,0.18)' : 'rgba(196,122,46,0.18)'}`,
                      }}>
                        <span style={{ fontSize:16, flexShrink:0 }}>{t.icon}</span>
                        <span style={{ fontSize:12.5, color:ink, lineHeight:1.5, fontWeight:600 }}>{t.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* KPI tiles */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                  {statCard('Total Gigs', totalGigs, 'Tendr + outside')}
                  {statCard('Conversion', `${convRate}%`, 'confirmed / total', convRate >= 60 ? '#16A34A' : convRate >= 30 ? gold : '#DC2626')}
                  {statCard('Collection Rate', `${collectionRate}%`, 'collected / billed', collectionRate >= 80 ? '#16A34A' : collectionRate >= 50 ? gold : '#DC2626')}
                  {statCard('Avg Deal Size', avgDeal > 0 ? `₹${avgDeal >= 1000 ? (avgDeal/1000).toFixed(1)+'k' : avgDeal}` : '—', 'per confirmed gig')}
                </div>

                {/* Profile views (from backend if available) */}
                {profileViews !== null && (
                  <div style={{ background:'#fff', borderRadius:16, padding:'16px 18px', border:'1px solid rgba(196,122,46,0.12)', display:'flex', alignItems:'center', gap:14 }}>
                    <div style={{ width:44, height:44, borderRadius:13, background:'rgba(196,122,46,0.1)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    </div>
                    <div>
                      <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em' }}>Profile Views (30 days)</div>
                      <div style={{ fontSize:24, fontWeight:800, color:ink, fontVariantNumeric:'tabular-nums' }}>{profileViews.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                )}

                {/* Market pricing — how your price compares to real listed + actually-paid
                    prices for your category, pooled across every vendor (see
                    services/pricingIntelligence.js on the backend). Gets more accurate as
                    more vendors list pricing and more orders get logged, by anyone. */}
                {pricingInsights && !pricingInsights.available && !pricingInsights.hasOwnPricing && (
                  <div style={{ background:'rgba(196,122,46,0.06)', borderRadius:18, padding:'18px 20px', border:'1.5px dashed rgba(196,122,46,0.3)' }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:6 }}>💰 Add your pricing</div>
                    <div style={{ fontSize:12.5, color:'#9B7450', marginBottom:12, lineHeight:1.5 }}>Tell us what you typically charge to see how it compares to the market — and help other vendors see real numbers too. This also shows as a package on your public profile.</div>
                    <div style={{ display:'flex', gap:8 }}>
                      <input type="number" min="0" value={quickPriceInput} onChange={e => setQuickPriceInput(e.target.value)}
                        placeholder="e.g. 25000" style={{ flex:1, padding:'9px 12px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13, color:ink, outline:'none' }} />
                      <button onClick={saveQuickPrice} disabled={savingQuickPrice || !quickPriceInput} style={{ padding:'9px 16px', borderRadius:10, border:'none', background:gold, color:'#fff', fontFamily:font, fontWeight:700, fontSize:12.5, cursor: savingQuickPrice || !quickPriceInput ? 'default' : 'pointer', opacity: savingQuickPrice || !quickPriceInput ? 0.6 : 1, whiteSpace:'nowrap' }}>
                        {savingQuickPrice ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </div>
                )}
                {pricingInsights?.available && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:4 }}>Market Pricing</div>
                    <div style={{ fontSize:11, color:'#9B7450', marginBottom:14 }}>
                      {pricingInsights.scope === 'city' ? 'Your city' : 'All cities'} · {(pricingInsights.listed?.count||0) + (pricingInsights.actual?.count||0)} data points
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns: pricingInsights.hasOwnPricing ? '1fr 1fr' : '1fr', gap:10, marginBottom: pricingInsights.actual ? 14 : 0 }}>
                      {pricingInsights.hasOwnPricing && (
                        <div>
                          <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4 }}>Your price</div>
                          <div style={{ fontSize:20, fontWeight:800, color:ink, fontVariantNumeric:'tabular-nums' }}>₹{pricingInsights.yourPrice.toLocaleString('en-IN')}</div>
                          {pricingInsights.yourPercentile != null && (
                            <div style={{ fontSize:11, marginTop:3, fontWeight:700, color: pricingInsights.yourPercentile < 33 ? '#DC2626' : pricingInsights.yourPercentile > 66 ? '#16A34A' : gold }}>
                              {pricingInsights.yourPercentile < 33 ? 'Below market' : pricingInsights.yourPercentile > 66 ? 'Above market' : 'At market'} · {pricingInsights.yourPercentile}th percentile
                            </div>
                          )}
                        </div>
                      )}
                      {pricingInsights.listed && (
                        <div>
                          <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4 }}>Vendors in your category list</div>
                          <div style={{ fontSize:20, fontWeight:800, color:ink, fontVariantNumeric:'tabular-nums' }}>₹{pricingInsights.listed.min.toLocaleString('en-IN')}–{pricingInsights.listed.max.toLocaleString('en-IN')}</div>
                          <div style={{ fontSize:11, color:'#9B7450', marginTop:3 }}>avg ₹{pricingInsights.listed.avg.toLocaleString('en-IN')} · {pricingInsights.listed.count} vendors</div>
                        </div>
                      )}
                    </div>
                    {pricingInsights.actual && (
                      <div style={{ borderTop:'1px solid rgba(196,122,46,0.1)', paddingTop:12 }}>
                        <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4 }}>What customers actually paid</div>
                        <div style={{ fontSize:18, fontWeight:800, color:ink, fontVariantNumeric:'tabular-nums' }}>₹{pricingInsights.actual.min.toLocaleString('en-IN')}–₹{pricingInsights.actual.max.toLocaleString('en-IN')}</div>
                        <div style={{ fontSize:11, color:'#9B7450', marginTop:3 }}>avg ₹{pricingInsights.actual.avg.toLocaleString('en-IN')} · {pricingInsights.actual.count} closed deals (Tendr + outside)</div>
                      </div>
                    )}
                    {pricingInsights.categoryConversion && (
                      <div style={{ borderTop:'1px solid rgba(196,122,46,0.1)', paddingTop:12, marginTop: pricingInsights.actual ? 12 : 0 }}>
                        <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4 }}>Category Lead Conversion</div>
                        <div style={{ fontSize:18, fontWeight:800, color:ink, fontVariantNumeric:'tabular-nums' }}>{Math.round(pricingInsights.categoryConversion.conversionRate*100)}%</div>
                        <div style={{ fontSize:11, color:'#9B7450', marginTop:3 }}>of chats with {serviceType} vendors site-wide end up paid · {pricingInsights.categoryConversion.totalLeads} chats tracked</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Response time — how fast leads get answered, vs the platform average */}
                {responseTime?.available && (
                  <div style={{ background:'#fff', borderRadius:16, padding:'16px 18px', border:'1px solid rgba(196,122,46,0.12)', display:'flex', alignItems:'center', gap:14 }}>
                    <div style={{ width:44, height:44, borderRadius:13, background:'rgba(196,122,46,0.1)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    </div>
                    <div>
                      <div style={{ fontSize:10, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.1em' }}>Avg Response Time</div>
                      <div style={{ fontSize:24, fontWeight:800, color:ink, fontVariantNumeric:'tabular-nums' }}>
                        {responseTime.avgResponseMinutes < 60 ? `${responseTime.avgResponseMinutes}m` : `${(responseTime.avgResponseMinutes/60).toFixed(1)}h`}
                      </div>
                      {responseTime.platformAvgResponseMinutes != null && (
                        <div style={{ fontSize:11, color:'#9B7450', marginTop:2 }}>
                          platform avg: {responseTime.platformAvgResponseMinutes < 60 ? `${responseTime.platformAvgResponseMinutes}m` : `${(responseTime.platformAvgResponseMinutes/60).toFixed(1)}h`}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Revenue trend chart */}
                <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink }}>Revenue Trend <span style={{ fontSize:11, fontWeight:500, color:'#9B7450' }}>last 6 months</span></div>
                    <div style={{ display:'flex', gap:10 }}>
                      {[['#C47A2E','Revenue'],['#16A34A','Gigs']].map(([c,l])=>(
                        <span key={l} style={{ display:'flex', alignItems:'center', gap:4, fontSize:10.5, color:'#9B7450' }}>
                          <span style={{ width:8,height:8,borderRadius:2,background:c,display:'inline-block'}} />{l}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:8, alignItems:'flex-end', height:120 }}>
                    {months6.map((m,i) => {
                      const rh = Math.max(Math.round((m.rev/maxRev)*90),0);
                      const ch = Math.max(Math.round((m.count/maxCnt)*90),0);
                      const isLast = i === months6.length-1;
                      return (
                        <div key={m.label} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center' }}>
                          <div style={{ width:'100%', display:'flex', alignItems:'flex-end', gap:2, height:100 }}>
                            <div style={{ flex:1, background:isLast?gold:'rgba(196,122,46,0.35)', borderRadius:'3px 3px 0 0', height:`${rh}%`, minHeight:m.rev>0?3:0, transition:'height 0.3s' }} />
                            <div style={{ flex:1, background:isLast?'#16A34A':'rgba(22,163,74,0.4)', borderRadius:'3px 3px 0 0', height:`${ch}%`, minHeight:m.count>0?3:0, transition:'height 0.3s' }} />
                          </div>
                          <div style={{ fontSize:9.5, color:isLast?ink:'#9B7450', fontWeight:isLast?700:500, marginTop:4 }}>{m.label}</div>
                        </div>
                      );
                    })}
                  </div>
                  {months6.every(m=>m.rev===0) && <div style={{ textAlign:'center', fontSize:12, color:'#9B7450', marginTop:4 }}>Log gigs to see revenue trend</div>}
                </div>

                {/* Top event types */}
                {topTypes.length > 0 && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:14 }}>Top Event Types</div>
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      {topTypes.map(([type, count]) => {
                        const pct = Math.round((count / totalGigs) * 100);
                        return (
                          <div key={type}>
                            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                              <span style={{ fontSize:12.5, fontWeight:600, color:ink }}>{type}</span>
                              <span style={{ fontSize:12, color:'#9B7450', fontVariantNumeric:'tabular-nums' }}>{count} · {pct}%</span>
                            </div>
                            <div style={{ height:6, borderRadius:3, background:'rgba(196,122,46,0.1)', overflow:'hidden' }}>
                              <div style={{ height:'100%', width:`${pct}%`, background:`linear-gradient(90deg,${gold},${goldLt})`, borderRadius:3 }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Lead sources */}
                {topSrcs.length > 0 && (
                  <div style={{ background:'#fff', borderRadius:18, padding:'18px 20px', border:'1px solid rgba(196,122,46,0.12)' }}>
                    <div style={{ fontSize:14, fontWeight:800, color:ink, marginBottom:14 }}>Lead Sources</div>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                      {topSrcs.map(([src, count]) => (
                        <div key={src} style={{ display:'flex', alignItems:'center', gap:6, padding:'7px 14px', borderRadius:100, background:'rgba(196,122,46,0.06)', border:'1.5px solid rgba(196,122,46,0.14)' }}>
                          <span style={{ fontSize:14 }}>{SOURCE_EMOJI[src] || '📋'}</span>
                          <span style={{ fontSize:12, fontWeight:700, color:ink }}>{src}</span>
                          <span style={{ fontSize:11, color:'#9B7450', fontVariantNumeric:'tabular-nums' }}>{count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {totalGigs === 0 && (
                  <div style={{ textAlign:'center', padding:'48px 24px', background:'#fff', borderRadius:18, border:'1px solid rgba(196,122,46,0.1)' }}>
                    <div style={{ fontSize:36, marginBottom:10 }}>📊</div>
                    <div style={{ fontSize:15, fontWeight:700, color:ink, marginBottom:6 }}>No data yet</div>
                    <div style={{ fontSize:13, color:'#9B7450' }}>Log your first gig in the Work tab to start seeing insights.</div>
                  </div>
                )}
              </div>
            );
          })()}

        </div>
      </div>

      {/* ── Bottom nav (mobile) ── */}
      {isMobile && (
        <div style={{ position:'fixed', bottom:0, left:0, right:0, background:'#fff', borderTop:'1px solid rgba(196,122,46,0.12)', zIndex:200, paddingBottom:'env(safe-area-inset-bottom,0px)', overflowX:'auto', display:'flex' }}>
          {NAV_ITEMS.map(item => {
            const active = tab===item.key;
            return (
              <button key={item.key} id={`tour-nav-${item.key}`} onClick={() => setTab(item.key)}
                style={{ flexShrink:0, minWidth:60, padding:'8px 6px 10px', border:'none', background:active?'rgba(196,122,46,0.06)':'transparent', cursor:'pointer', fontFamily:font, display:'flex', flexDirection:'column', alignItems:'center', gap:3 }}>
                <span style={{ color:active?gold:'#BDA282', display:'flex' }}>{item.icon}</span>
                <span style={{ fontSize:9, fontWeight:active?700:500, color:active?gold:'#9B7450', whiteSpace:'nowrap' }}>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* First-time dashboard tour */}
      <PageTour pageKey="vendor-dashboard" steps={TOUR_STEPS} condition={!!vendorId} />

      {/* Toast */}
      {toast && <div style={{ position:'fixed', top:16, right:16, zIndex:9999, padding:'12px 20px', borderRadius:12, background:toast.ok?'#166534':'#991B1B', color:'#fff', fontSize:14, fontWeight:600, boxShadow:'0 4px 20px rgba(0,0,0,0.2)' }}>{toast.ok?'✓':'✕'} {toast.msg}</div>}

      {/* Dispute Modal */}
      {disputeModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(28,10,4,0.6)', zIndex:2000, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={e => { if (e.target===e.currentTarget) setDisputeModal(null); }}>
          <div style={{ background:'#fff', borderRadius:20, padding:'24px 22px', width:'100%', maxWidth:420, boxShadow:'0 20px 60px rgba(28,10,4,0.25)' }}>
            <div style={{ fontSize:16, fontWeight:800, color:'#DC2626', marginBottom:4 }}>⚑ Raise a Dispute</div>
            <div style={{ fontSize:12, color:'#9B7450', marginBottom:16 }}>Booking: {disputeModal.customerName||'Customer'} · {disputeModal.eventType||''}</div>
            <div style={{ marginBottom:12 }}>
              <label style={{ fontSize:12, fontWeight:700, color:'#6B3A1F', display:'block', marginBottom:5 }}>Reason</label>
              <select value={disputeReason} onChange={e => setDisputeReason(e.target.value)}
                style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#fff' }}>
                {['Payment issue','Booking cancelled unfairly','Incorrect booking details','Client no-show','Other'].map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:12, fontWeight:700, color:'#6B3A1F', display:'block', marginBottom:5 }}>Describe the issue *</label>
              <textarea value={disputeText} onChange={e => setDisputeText(e.target.value)} rows={4} placeholder="Provide as much detail as possible — amounts, dates, what happened…"
                style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.22)', fontFamily:font, fontSize:12.5, color:ink, outline:'none', resize:'vertical', boxSizing:'border-box' }} />
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <button
                onClick={async () => {
                  if (!disputeText.trim()) { showToast('Please describe the issue'); return; }
                  try {
                    const res = await fetch(`${BASE_URL}/vendors/disputes`, {
                      method: 'POST',
                      headers: authHeaders(token),
                      body: JSON.stringify({
                        bookingId: disputeModal._id || disputeModal.id || '',
                        customerName: disputeModal.customerName || '',
                        reason: disputeReason,
                        details: disputeText,
                      }),
                    });
                    if (res.ok) {
                      showToast('Dispute submitted. Our team will contact you shortly.');
                      setDisputeModal(null);
                      setDisputeText('');
                      setDisputeReason('Payment issue');
                    } else {
                      showToast('Failed to submit dispute. Please try again.');
                    }
                  } catch { showToast('Network error. Please try again.'); }
                }}
                style={{ flex:1, padding:'11px', borderRadius:10, border:'none', background:'#DC2626', color:'#fff', fontFamily:font, fontSize:13.5, fontWeight:700, cursor:'pointer' }}>
                Send to Support
              </button>
              <button onClick={() => setDisputeModal(null)} style={{ padding:'11px 18px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:13, fontWeight:600, cursor:'pointer' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Order Modal */}
      {modal && (
        <OrderModal
          initial={modal==='add'?null:{...modal, eventDate:modal.eventDate?new Date(modal.eventDate).toISOString().split('T')[0]:'', amount:modal.amount||'', paidAmount:modal.paidAmount||''}}
          onSave={saveOrder} onClose={() => setModal(null)} saving={saving} existingClients={outsideOrders} serviceType={user?.serviceType||''}
        />
      )}

      {/* Add Media Link Modal */}
      {mediaModal && (
        <div style={{ position:'fixed', inset:0, zIndex:500, background:'rgba(28,9,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={() => setMediaModal(false)}>
          <div style={{ width:'100%', maxWidth:420, background:cream, borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.22)', fontFamily:font, overflow:'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding:'18px 22px 14px', borderBottom:'1px solid rgba(196,122,46,0.1)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:16, fontWeight:800, color:ink }}>Add Video / Demo Link</div>
              <button onClick={() => setMediaModal(false)} style={{ width:28, height:28, borderRadius:'50%', background:'rgba(196,122,46,0.1)', border:'none', cursor:'pointer', fontSize:16, color:'#9B7450' }}>×</button>
            </div>
            <div style={{ padding:'18px 22px 22px', display:'flex', flexDirection:'column', gap:14 }}>
              <div style={{ fontSize:12, color:'#9B7450', lineHeight:1.5 }}>
                {isArtist
                  ? 'Paste a YouTube, Instagram Reel, SoundCloud, or Spotify link to your best work.'
                  : 'Paste a YouTube or Instagram link showcasing your work.'}
              </div>
              <div>
                <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:'#6B3A1F', marginBottom:4 }}>Link Title (optional)</label>
                <input
                  style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13.5, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' }}
                  value={mediaForm.title}
                  onChange={e => setMediaForm(f => ({ ...f, title: e.target.value }))}
                  placeholder={isArtist ? 'e.g. New Year Eve Set 2025' : 'e.g. Wedding Decor Showcase'}
                />
              </div>
              <div>
                <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:'#6B3A1F', marginBottom:4 }}>URL *</label>
                <input
                  style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' }}
                  value={mediaForm.url}
                  onChange={e => setMediaForm(f => ({ ...f, url: e.target.value }))}
                  placeholder="https://youtube.com/... or https://instagram.com/..."
                  type="url"
                  autoFocus
                />
              </div>
              <div>
                <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:'#6B3A1F', marginBottom:4 }}>Category (optional)</label>
                <input
                  list="photo-category-suggestions"
                  style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13.5, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' }}
                  value={mediaForm.category}
                  onChange={e => setMediaForm(f => ({ ...f, category: e.target.value }))}
                  placeholder="e.g. Wedding"
                />
              </div>
              <button onClick={addMediaLink} disabled={!mediaForm.url.trim() || mediaLoading}
                style={{ padding:'12px', borderRadius:12, border:'none', background:(mediaForm.url.trim()&&!mediaLoading)?`linear-gradient(135deg,${gold},${goldLt})`:'rgba(196,122,46,0.2)', color:'#fff', fontFamily:font, fontSize:14, fontWeight:800, cursor:(mediaForm.url.trim()&&!mediaLoading)?'pointer':'default', boxShadow:(mediaForm.url.trim()&&!mediaLoading)?'0 3px 12px rgba(196,122,46,0.35)':'none' }}>
                {mediaLoading ? 'Saving…' : 'Add Link'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Request Modal */}
      {payReqModal && (
        <div style={{ position:'fixed', inset:0, zIndex:500, background:'rgba(28,9,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={() => setPayReqModal(null)}>
          <div style={{ width:'100%', maxWidth:420, background:cream, borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.22)', fontFamily:font }} onClick={e => e.stopPropagation()}>
            <div style={{ padding:'18px 22px 14px', borderBottom:'1px solid rgba(196,122,46,0.1)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <div style={{ fontSize:16, fontWeight:800, color:ink }}>Request Payment</div>
                <div style={{ fontSize:11.5, color:'#9B7450', marginTop:1 }}>{payReqModal.order?.clientName} · ₹{payReqModal.pendingAmt?.toLocaleString('en-IN')} pending</div>
              </div>
              <button onClick={() => setPayReqModal(null)} style={{ width:28, height:28, borderRadius:'50%', background:'rgba(196,122,46,0.1)', border:'none', cursor:'pointer', fontSize:16, color:'#9B7450' }}>×</button>
            </div>
            <div style={{ padding:'18px 22px 22px', display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ display:'block', fontSize:11, fontWeight:700, color:'#6B3A1F', marginBottom:4 }}>Your UPI ID</label>
                <input
                  style={{ width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13.5, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' }}
                  value={vendorUPI}
                  onChange={e => saveUPI(e.target.value)}
                  placeholder="yourname@upi or phone@bank"
                  autoFocus
                />
                <div style={{ fontSize:11, color:'#9B7450', marginTop:3 }}>e.g. 9876543210@paytm · saved for next time</div>
              </div>
              {vendorUPI.trim() && (() => {
                const amt = payReqModal.pendingAmt;
                const desc = `${payReqModal.order?.eventType||'Event'} advance — ${vendorName}`;
                const upiLink = `upi://pay?pa=${encodeURIComponent(vendorUPI)}&pn=${encodeURIComponent(vendorName)}&am=${amt}&tn=${encodeURIComponent(desc)}&cu=INR`;
                const waMsg = `Hi ${payReqModal.order?.clientName}, please pay ₹${amt.toLocaleString('en-IN')} for ${payReqModal.order?.eventType||'your event'} using UPI:\n\nUPI ID: *${vendorUPI}*\nAmount: *₹${amt.toLocaleString('en-IN')}*\n\nOr use this link (works on UPI apps):\n${upiLink}\n\nThank you! 🙏`;
                return (
                  <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                    <div style={{ padding:'12px 14px', borderRadius:12, background:'rgba(196,122,46,0.06)', border:'1px solid rgba(196,122,46,0.15)' }}>
                      <div style={{ fontSize:10.5, fontWeight:700, color:'#9B7450', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:6 }}>Payment Details</div>
                      <div style={{ fontSize:12.5, color:ink, marginBottom:3 }}><strong>To:</strong> {vendorUPI}</div>
                      <div style={{ fontSize:12.5, color:ink, marginBottom:3 }}><strong>Amount:</strong> ₹{amt.toLocaleString('en-IN')}</div>
                      <div style={{ fontSize:12, color:'#9B7450' }}><strong>Note:</strong> {desc}</div>
                    </div>
                    <div style={{ display:'flex', gap:8 }}>
                      <a href={upiLink} style={{ flex:1, padding:'10px', borderRadius:10, border:`1.5px solid ${gold}`, color:gold, fontFamily:font, fontSize:12.5, fontWeight:700, textDecoration:'none', textAlign:'center' }}>
                        Open UPI App
                      </a>
                      <a href={`https://wa.me/91${(payReqModal.order?.clientPhone||'').replace(/\D/g,'')}?text=${encodeURIComponent(waMsg)}`}
                        target="_blank" rel="noopener noreferrer"
                        style={{ flex:1, padding:'10px', borderRadius:10, border:'none', background:'#25D366', color:'#fff', fontFamily:font, fontSize:12.5, fontWeight:700, textDecoration:'none', textAlign:'center' }}>
                        Send via WhatsApp
                      </a>
                    </div>
                    <button onClick={() => { navigator.clipboard?.writeText(upiLink).then(() => showToast('UPI link copied!')); }}
                      style={{ padding:'9px', borderRadius:10, border:'1.5px solid rgba(196,122,46,0.2)', background:'transparent', color:'#9B7450', fontFamily:font, fontSize:12.5, fontWeight:600, cursor:'pointer' }}>
                      Copy UPI Link
                    </button>
                  </div>
                );
              })()}
              {!vendorUPI.trim() && <div style={{ fontSize:12, color:'#9B7450', textAlign:'center', padding:'8px 0' }}>Enter your UPI ID above to generate a payment link</div>}
            </div>
          </div>
        </div>
      )}

      {/* Quote Modal */}
      {quoteModal && (
        <QuoteModal
          initial={editQuote}
          onSave={addOrUpdateQuote}
          onClose={() => { setQuoteModal(false); setEditQuote(null); }}
          serviceType={serviceType}
        />
      )}

      {docModal && (
        <GigDocModal
          kind={docModal.kind}
          job={docModal.job}
          saving={docSaving}
          onSubmit={submitGigDoc}
          onClose={() => setDocModal(null)}
        />
      )}

      {viewDocModal && (
        <ViewDocModal
          kind={viewDocModal.kind}
          doc={viewDocModal.doc}
          job={viewDocModal.job}
          onOpenChat={(job) => openGigChat(job, viewDocModal.kind)}
          onClose={() => setViewDocModal(null)}
        />
      )}

      {/* Inventory Add Modal */}
      {invModal && (
        <div style={{ position:'fixed', inset:0, zIndex:500, background:'rgba(28,9,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={() => setInvModal(false)}>
          <div style={{ width:'100%', maxWidth:440, background:cream, borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.22)', fontFamily:font, overflow:'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding:'18px 22px 14px', borderBottom:'1px solid rgba(196,122,46,0.1)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:16, fontWeight:800, color:ink }}><span style={{ marginRight:6 }}>{typeConfig.invEmoji}</span>Add {typeConfig.invLabel} Item</div>
              <button onClick={() => setInvModal(false)} style={{ width:28, height:28, borderRadius:'50%', background:'rgba(196,122,46,0.1)', border:'none', cursor:'pointer', fontSize:16, color:'#9B7450' }}>×</button>
            </div>
            <div style={{ padding:'16px 22px 20px', display:'flex', flexDirection:'column', gap:12 }}>
              {(() => {
                const inp2 = { width:'100%', padding:'9px 12px', borderRadius:9, border:'1.5px solid rgba(196,122,46,0.25)', fontFamily:font, fontSize:13.5, color:ink, outline:'none', background:'#FFFCF5', boxSizing:'border-box' };
                const lbl2 = { display:'block', fontSize:11.5, fontWeight:700, color:'#6B3A1F', marginBottom:4 };
                return (<>
                  <div>
                    <label style={lbl2}>Item Name *</label>
                    <input style={inp2} value={invForm.name} onChange={e => setInvForm(f=>({...f,name:e.target.value}))} placeholder={typeConfig.invPlaceholder} autoFocus />
                  </div>
                  <div style={{ display:'flex', gap:10 }}>
                    <div style={{ flex:1 }}><label style={lbl2}>Quantity</label><input style={inp2} type="number" min="1" value={invForm.qty} onChange={e => setInvForm(f=>({...f,qty:e.target.value}))} /></div>
                    <div style={{ flex:1 }}><label style={lbl2}>Unit (optional)</label><input style={inp2} value={invForm.unit} onChange={e => setInvForm(f=>({...f,unit:e.target.value}))} placeholder="units, pcs, kg…" /></div>
                  </div>
                  <div>
                    <label style={lbl2}>Category</label>
                    <select style={inp2} value={invForm.category} onChange={e => setInvForm(f=>({...f,category:e.target.value}))}>
                      <option value="">Select category</option>
                      {INV_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={lbl2}>Condition</label>
                    <div style={{ display:'flex', gap:8 }}>
                      {['Good','Needs Service','Out of Order'].map(c => {
                        const cc = COND_COLOR[c];
                        const active = invForm.condition===c;
                        return <button key={c} onClick={() => setInvForm(f=>({...f,condition:c}))} style={{ flex:1, padding:'7px 4px', borderRadius:9, fontSize:11.5, fontWeight:700, fontFamily:font, cursor:'pointer', border:'1.5px solid', borderColor:active?cc.dot:'rgba(196,122,46,0.2)', background:active?cc.bg:'transparent', color:active?cc.color:'#9B7450', transition:'all 0.15s' }}>{c}</button>;
                      })}
                    </div>
                  </div>
                  <div>
                    <label style={lbl2}>Notes (optional)</label>
                    <input style={inp2} value={invForm.notes} onChange={e => setInvForm(f=>({...f,notes:e.target.value}))} placeholder={isArtist?'Serial no, purchase year, rack location…':'Supplier, storage location…'} />
                  </div>
                  <button onClick={addInvItem} disabled={!invForm.name.trim()}
                    style={{ padding:'12px', borderRadius:12, border:'none', background:invForm.name.trim()?`linear-gradient(135deg,${gold},${goldLt})`:'rgba(196,122,46,0.2)', color:'#fff', fontFamily:font, fontSize:14, fontWeight:800, cursor:invForm.name.trim()?'pointer':'default', boxShadow:invForm.name.trim()?'0 3px 12px rgba(196,122,46,0.35)':'none' }}>
                    Add Item
                  </button>
                </>);
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ── Trial Expired: Uncancellable Upgrade Popup ── */}
      {trialExpired && (
        <div style={{ position:'fixed', inset:0, zIndex:9999, background:'rgba(10,5,0,0.82)', backdropFilter:'blur(6px)', WebkitBackdropFilter:'blur(6px)', display:'flex', alignItems:'center', justifyContent:'center', padding:'20px' }}>
          <div style={{ background:'#fff', borderRadius:24, padding: isMobile ? '32px 24px 28px' : '40px 44px 36px', maxWidth:440, width:'100%', boxShadow:'0 24px 80px rgba(0,0,0,0.5)', textAlign:'center', fontFamily:font }}>
            <div style={{ width:72, height:72, borderRadius:'50%', background:`linear-gradient(135deg,${gold},${goldLt})`, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 20px', fontSize:32, boxShadow:`0 8px 28px rgba(196,122,46,0.35)` }}>⭐</div>
            <h2 style={{ fontSize: isMobile ? 22 : 26, fontWeight:800, color:ink, margin:'0 0 10px', lineHeight:1.2 }}>Your free trial has ended</h2>
            <p style={{ fontSize:14, color:'#9B7450', margin:'0 0 24px', lineHeight:1.65 }}>
              Upgrade your plan to continue using the Tendr vendor dashboard — manage bookings, track earnings, and grow your business.
            </p>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              <a href="https://wa.me/919211668427?text=I%20want%20to%20upgrade%20my%20Tendr%20vendor%20plan" target="_blank" rel="noopener noreferrer"
                style={{ display:'block', padding:'16px 28px', borderRadius:14, background:`linear-gradient(135deg,${gold},${goldLt})`, color:'#fff', fontSize:16, fontWeight:800, textDecoration:'none', boxShadow:`0 6px 24px rgba(196,122,46,0.4)`, letterSpacing:'0.01em' }}>
                Pay Now &amp; Upgrade ↗
              </a>
              <p style={{ fontSize:11, color:'rgba(155,116,80,0.7)', margin:0 }}>Talk to us on WhatsApp — we'll set you up instantly</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
