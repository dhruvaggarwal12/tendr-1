// Shared per-performer-type theming + marketing copy — used by the Artists landing
// page, the artist listings page (background/card/sidebar accent) and the shared
// Artists preview popup, so a type's color stays consistent everywhere it appears.
export const PERFORMER_DETAIL = {
  Singer: {
    subtitle: 'Bollywood, classical, western & more',
    color: '#D94F7A',
    bg: 'linear-gradient(140deg, #2a0a18 0%, #4a1030 100%)',
    occasions: ['Birthdays', 'Anniversaries', 'Weddings'],
    price: '₹8K – ₹60K',
    desc: 'Set the mood from arrival to finale — our vocalists adapt to any crowd and genre.',
    icon: '🎤',
  },
  Band: {
    subtitle: 'Live band for weddings & corporate events',
    color: '#4A7EE0',
    bg: 'linear-gradient(140deg, #0a1228 0%, #1a2a50 100%)',
    occasions: ['Weddings', 'Corporate', 'Get-togethers'],
    price: '₹15K – ₹80K',
    desc: '3 to 8-piece bands playing non-stop Bollywood, jazz, folk or rock sets.',
    icon: '🎸',
  },
  Anchor: {
    subtitle: 'Engage your audience with a pro host',
    color: '#E8932E',
    bg: 'linear-gradient(140deg, #281200 0%, #4a2800 100%)',
    occasions: ['Corporate Events', 'Award Nights', 'All Occasions'],
    price: '₹6K – ₹30K',
    desc: 'From icebreakers to award presentations — a great anchor makes everything flow.',
    icon: '🎙️',
  },
  Choreographer: {
    subtitle: 'Dance performances & group choreography',
    color: '#9B4FD0',
    bg: 'linear-gradient(140deg, #18082a 0%, #30104a 100%)',
    occasions: ['Weddings', 'Birthdays', 'Sangeet'],
    price: '₹8K – ₹40K',
    desc: 'Solo performers, group acts, or choreography workshops for your team or family.',
    icon: '💃',
  },
  Musician: {
    subtitle: 'Instrumentalists — piano, guitar, tabla & more',
    color: '#27A090',
    bg: 'linear-gradient(140deg, #071e1c 0%, #0e3430 100%)',
    occasions: ['Anniversaries', 'Housewarmings', 'Fine Dining'],
    price: '₹6K – ₹25K',
    desc: 'Ambient and elegant — a live musician transforms the atmosphere of any space.',
    icon: '🎹',
  },
  Emcee: {
    subtitle: 'Master of ceremonies for every occasion',
    color: '#D06040',
    bg: 'linear-gradient(140deg, #200a00 0%, #3c1800 100%)',
    occasions: ['Weddings', 'Corporate', 'Galas'],
    price: '₹8K – ₹35K',
    desc: 'Charismatic hosts who keep energy high and transitions smooth all evening.',
    icon: '🎭',
  },
  DJ: {
    subtitle: 'Open-format DJs for weddings, clubs & parties',
    color: '#1E9BB8',
    bg: 'linear-gradient(140deg, #041a20 0%, #0c3038 100%)',
    occasions: ['Weddings', 'Corporate', 'Parties'],
    price: '₹10K – ₹50K',
    desc: 'From a lounge-y cocktail hour to a packed dance floor — DJs who read the room and keep it moving.',
    icon: '🎧',
  },
  Performer: {
    subtitle: 'Specialty acts — dancers, acrobats & circus performers',
    color: '#C23F9E',
    bg: 'linear-gradient(140deg, #280418 0%, #44082c 100%)',
    occasions: ['Weddings', 'Corporate Launches', 'Festivals'],
    price: '₹10K – ₹55K',
    desc: 'Aerial silks, flash mobs, fire and stunt acts — signature performances that make an event unforgettable.',
    icon: '🎪',
  },
  'Stand-up Comedian': {
    subtitle: 'Stand-up comedians for a night of laughs',
    color: '#D9A520',
    bg: 'linear-gradient(140deg, #241800 0%, #3c2800 100%)',
    occasions: ['Corporate Events', 'Private Parties', 'College Fests'],
    price: '₹10K – ₹45K',
    desc: 'Clean or edgy, scripted or crowd-work — comedians who know exactly how to own a room.',
    icon: '😂',
  },
  Magician: {
    subtitle: 'Close-up & stage magicians for any crowd',
    color: '#4538B0',
    bg: 'linear-gradient(140deg, #0c0a28 0%, #181454 100%)',
    occasions: ['Birthdays', 'Corporate Events', 'Weddings'],
    price: '₹8K – ₹40K',
    desc: 'From table-to-table card tricks to full stage illusions — magic that gets everyone talking.',
    icon: '🪄',
  },
};

export const DEFAULT_PERFORMER_DETAIL = {
  subtitle: '', color: '#C47A2E', bg: 'linear-gradient(140deg,#1a0a00,#2c1400)', occasions: [], price: '', desc: '', icon: '🎭',
};

export function getPerformerDetail(type) {
  return PERFORMER_DETAIL[type] || DEFAULT_PERFORMER_DETAIL;
}

// Mixes a hex color toward white — used to derive a "light" accent variant
// (e.g. for gradients) from a single base color per performer type.
export function lightenHex(hex, amount = 0.35) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const mix = (c) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
}
