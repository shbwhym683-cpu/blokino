/* Blokino — visual directions. One place that decides background, text,
   button colours, the six cube colours and the board materials, so switching
   the chosen direction is a single name. */

export const THEMES = {
  // the build's own look: deep violet "galaxy"
  galaxy: {
    css: {
      'bg0': '#150a2b', 'bg1': '#241046', 'bg2': '#351556',
      'ink': '#f6efff', 'ink-dim': '#b9a8d6',
      'card': 'rgba(255,255,255,.06)', 'card-line': 'rgba(255,255,255,.10)',
      'empty': 'rgba(255,255,255,.055)'
    },
    palette: [
      ['#ffe08a', '#ffb02e', '#b96a00'],
      ['#ffa7b8', '#ff5675', '#b41d44'],
      ['#c6aaff', '#8b5cf6', '#5521b0'],
      ['#8bf3dd', '#21c9ab', '#0a7b67'],
      ['#9bd8ff', '#3b9bf0', '#1460a5'],
      ['#dcf68a', '#a3d232', '#65870d']
    ],
    tray: 0x2c1c4d, socket: 0x1c1132, rim: 0x9f7bff,
    cube: { roughness: 0.34, metalness: 0.12 }
  },

  // 1 — neon arcade: near-black, glowing cube edges
  neon: {
    css: {
      'bg0': '#07030f', 'bg1': '#12062a', 'bg2': '#1d0a3d',
      'ink': '#f4f1ff', 'ink-dim': '#8e7fc0',
      'card': 'rgba(140,80,255,.10)', 'card-line': 'rgba(180,120,255,.28)',
      'empty': 'rgba(120,80,255,.10)'
    },
    palette: [
      ['#9df6ff', '#22d3ee', '#0b6f8a'],
      ['#ff9bf0', '#e935c8', '#8a0d72'],
      ['#c3a6ff', '#8b5cf6', '#3d1d8f'],
      ['#9dffc9', '#22e08a', '#08724a'],
      ['#ffe59d', '#ffb01f', '#8a5c00'],
      ['#ff9db0', '#f43f5e', '#8a0f2a']
    ],
    tray: 0x0d0620, socket: 0x201548, rim: 0xb06bff, rimI: 1.0,
    cube: { roughness: 0.16, metalness: 0.38 }
  },

  // 2 — candy / toy: pastel, thick glossy blocks
  candy: {
    css: {
      'bg0': '#fdf1fb', 'bg1': '#f7e9ff', 'bg2': '#e9e4ff',
      'ink': '#4a2350', 'ink-dim': '#9a7fa8',
      'card': 'rgba(255,255,255,.85)', 'card-line': 'rgba(180,120,200,.18)',
      'empty': 'rgba(120,90,180,.10)'
    },
    palette: [
      ['#ffe08a', '#ffb43d', '#c9761a'],
      ['#ffb3c7', '#ff6f96', '#c23361'],
      ['#d3b8ff', '#a97bff', '#6a3fc4'],
      ['#a8f0dd', '#4fd7bb', '#1c9c82'],
      ['#a9d8ff', '#59a9f5', '#2a6cb5'],
      ['#e2f79a', '#b2d94f', '#7c9e1f']
    ],
    tray: 0xffffff, socket: 0xe7e1f5, rim: 0xffc2dd,
    cube: { roughness: 0.26, metalness: 0.02 }
  },

  // 3 — clean modern glass: light, quiet, premium
  glass: {
    css: {
      'bg0': '#f6f8fc', 'bg1': '#eef2f8', 'bg2': '#e3e9f3',
      'ink': '#16202e', 'ink-dim': '#6f7d90',
      'card': 'rgba(255,255,255,.72)', 'card-line': 'rgba(20,40,70,.10)',
      'empty': 'rgba(20,40,70,.06)'
    },
    palette: [
      ['#ffe0a3', '#f6a92b', '#a76a05'],
      ['#ffb0b8', '#ef5b6b', '#a52234'],
      ['#c9b6ff', '#8461f0', '#4a27a8'],
      ['#9deee0', '#2fc7b0', '#0d7f70'],
      ['#a8d5ff', '#3f8fe0', '#175a9e'],
      ['#dcf39c', '#9fcc3d', '#5f8412']
    ],
    tray: 0xffffff, socket: 0xdde5f0, rim: 0xbfd3ff,
    cube: { roughness: 0.22, metalness: 0.06 }
  },

  // 4 — warm natural: wood tray, jewel blocks
  natural: {
    css: {
      'bg0': '#251a13', 'bg1': '#33251b', 'bg2': '#453324',
      'ink': '#f6ece0', 'ink-dim': '#c2ab95',
      'card': 'rgba(255,240,220,.07)', 'card-line': 'rgba(255,225,190,.14)',
      'empty': 'rgba(255,225,190,.07)'
    },
    palette: [
      ['#ffd98a', '#e8a33c', '#96601a'],
      ['#ffb4a0', '#e2684f', '#8f3323'],
      ['#c3b0f0', '#8a6fd0', '#4c3a8f'],
      ['#9fe3cf', '#3fbfa2', '#156f5c'],
      ['#a8d4e8', '#4b93b8', '#1e5a7a'],
      ['#d8e89a', '#9cbb45', '#5f7a1c']
    ],
    tray: 0x6b4a33, socket: 0x412a1c, rim: 0xffcf9a,
    cube: { roughness: 0.3, metalness: 0.1 }
  }
};

export function themeName() {
  let n = null;
  try { n = new URLSearchParams(location.search).get('t'); } catch (e) {}
  if (n && THEMES[n]) return n;
  try {
    const saved = localStorage.getItem('blokino.theme.v1');
    if (saved && THEMES[saved]) return saved;
  } catch (e) {}
  return 'neon';
}

export function currentTheme() { return THEMES[themeName()]; }

export function applyTheme(t) {
  const root = document.documentElement;
  for (const k in t.css) root.style.setProperty('--' + k, t.css[k]);
  root.setAttribute('data-theme', themeName());
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.css.bg0);
  return t;
}

export function setTheme(name) {
  if (!THEMES[name]) return false;
  try { localStorage.setItem('blokino.theme.v1', name); } catch (e) {}
  applyTheme(THEMES[name]);
  return true;
}
