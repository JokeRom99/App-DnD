// Éléments graphiques du thème : icônes, cœur de vie, plaques, dés, séparateur.

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <symbol id="i-sword" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M14 4h6v6L9 21l-3-3L17 7M5 14l5 5M3 21l3-3"/></symbol>
  <symbol id="i-heal" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M9 3h6M10 3v5L5 17a3 3 0 0 0 2.6 4.5h8.8A3 3 0 0 0 19 17l-5-9V3M8 14h8"/></symbol>
  <symbol id="i-shield" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 3l8 3c0 7-3 12-8 15-5-3-8-8-8-15z"/></symbol>
  <symbol id="i-fire" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9zM5 21h14"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z"/></symbol>
  <symbol id="i-flame" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-6 0 3 1.5 4 3 4-1-4 0-8 1-11z"/></symbol>
  <symbol id="i-hourglass" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M6 3h12M6 21h12M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9"/><path fill="currentColor" d="M9 20h6l-3-3zM10 7h4l-2 2.5z"/></symbol>
  <symbol id="i-wing" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" d="M3 19c5 0 8-3 10-8 1.6-4 4-7 8-8-.5 3-1.5 4.6-3.2 5.8 1.4.2 2.4 0 3.2-.6-.8 2.6-2.6 4-5 4.4 1 .4 2 .5 3 .3-1.6 2.6-4.4 3.8-7.6 3.6M8 16.5c3-.5 5.5-2.5 7-6"/></symbol>
  <symbol id="i-laurel" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M12 21C6 19 3.5 14 4.5 7M12 21c6-2 8.5-7 7.5-14"/><path d="M5 10c-1.6-.8-2-2.4-1.6-3.6 1.4.3 2.2 1.6 1.6 3.6zM6 14c-1.8-.4-2.6-1.8-2.4-3.2 1.5.2 2.6 1.4 2.4 3.2zM8.6 17.4c-1.8.1-3-1-3.2-2.4 1.5-.2 2.9.8 3.2 2.4zM19 10c1.6-.8 2-2.4 1.6-3.6-1.4.3-2.2 1.6-1.6 3.6zM18 14c1.8-.4 2.6-1.8 2.4-3.2-1.5.2-2.6 1.4-2.4 3.2zM15.4 17.4c1.8.1 3-1 3.2-2.4-1.5-.2-2.9.8-3.2 2.4z"/></g><path fill="currentColor" d="M12 4l1.3 2.8 3 .3-2.3 2 .7 3L12 10.6 9.3 12.1l.7-3-2.3-2 3-.3z"/></symbol>
  <symbol id="i-eye" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M2 12.5s4-7 10.5-7S22 12 22 12s-3.6 6.6-10 6.6S2 12.5 2 12.5z"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/></symbol>
  <symbol id="i-book" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M4 4.5C7 3.5 10 4 12 6c2-2 5-2.5 8-1.5V19c-3-1-6-.5-8 1.5C10 18.5 7 18 4 19zM12 6v14.5"/></symbol>
  <symbol id="i-quill" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M20 3C12 4 7 9 5 19l-1 2M20 3c-1 6-5 10-11 11M8 12h5"/></symbol>
</defs></svg>`;

/** Insère une fois les symboles SVG dans la page. */
export function installSprite() {
  if (!document.getElementById('art-sprite')) {
    const div = document.createElement('div');
    div.id = 'art-sprite';
    div.innerHTML = SPRITE;
    document.body.prepend(div);
  }
}

export const icon = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

/** Séparateur à flamme. */
export const flameSep = () => `<div class="sep" aria-hidden="true"><svg viewBox="0 0 300 18" preserveAspectRatio="xMidYMid meet">
  <path d="M10 9H130M170 9H290" stroke="currentColor" stroke-width="1.5"/><use href="#i-flame" x="140" y="-3" width="20" height="20"/></svg></div>`;

// Cœur : rempli selon les PV ; jauge des PV temporaires le long du contour, depuis la pointe des deux côtés.
// La jauge est un anneau qui suit exactement le contour (masque : trait large moins trait étroit).
const HEART = 'M44 76 C17 58 6 43 6 26 A19 19 0 0 1 44 18 A19 19 0 0 1 82 26 C82 43 71 58 44 76Z';
// Même contour, mais qui part du creux : la pointe tombe au milieu (50), sans coupure.
const GAUGE = 'M44 18 A19 19 0 0 1 82 26 C82 43 71 58 44 76 C17 58 6 43 6 26 A19 19 0 0 1 44 18Z';
const HEART_TOP = 2.6; // haut des arrondis
let heartUid = 0;
export function heart(pct, tmpPct) {
  const p = Math.max(0, Math.min(1, pct));
  const t = Math.max(0, Math.min(1, tmpPct));
  const full = p >= 0.999;
  const y = full ? -4 : HEART_TOP + (76 - HEART_TOP) * (1 - p);
  const u = `h${++heartUid}`;
  const half = t * 50;
  return `<svg class="heart" viewBox="-3 -6 94 92" role="img" aria-label="Points de vie ${Math.round(p * 100)} %">
  <defs><linearGradient id="${u}-liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3b2a"/><stop offset="1" stop-color="#8a0f0a"/></linearGradient>
  <clipPath id="${u}-clip"><path d="${HEART}"/></clipPath>
  <mask id="${u}-ring" maskUnits="userSpaceOnUse" x="-10" y="-12" width="108" height="104">
    <path d="${HEART}" fill="none" stroke="#fff" stroke-width="14" stroke-linejoin="round"/>
    <path d="${HEART}" fill="#000" stroke="#000" stroke-width="6" stroke-linejoin="round"/></mask></defs>
  <g mask="url(#${u}-ring)" fill="none" stroke-width="16">
    <path d="${HEART}" stroke="#3a2a28"/>
    ${t > 0 ? `<path d="${GAUGE}" pathLength="100" stroke="#7cc4f0"${t >= 1 ? '' : ` stroke-dasharray="0 ${50 - half} ${2 * half} 100"`}/>` : ''}</g>
  <path d="${HEART}" fill="#1a0b08"/>
  <g clip-path="url(#${u}-clip)">${p > 0 ? `<rect x="0" y="${y}" width="88" height="90" fill="url(#${u}-liq)"/>
    ${full ? '' : `<path d="M0 ${y} q11 -4 22 0 t22 0 t22 0 t22 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`}` : ''}</g>
  <path d="${HEART}" fill="none" stroke="#f0c45a" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M17 27c0-6 4-10 9-10" stroke="#fff" stroke-opacity=".45" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

// Générateur pseudo-aléatoire déterministe : formes irrégulières mais stables d'un affichage à l'autre.
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function roughRect(seed, j = 3.4) {
  const r = rng(seed), pts = [], N = 7;
  const side = (x0, y0, x1, y1) => {
    for (let i = 0; i < N; i++) {
      const k = i / N;
      pts.push([x0 + (x1 - x0) * k + (r() - 0.5) * j, y0 + (y1 - y0) * k + (r() - 0.5) * j]);
    }
  };
  side(3, 3, 97, 3); side(97, 3, 97, 97); side(97, 97, 3, 97); side(3, 97, 3, 3);
  return 'M' + pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z';
}

/** Fond de plaque en pierre taillée (s'étire à la taille de son conteneur). */
export const plate = (seed) => `<svg class="plate" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="pg${seed}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#2e1912"/><stop offset="1" stop-color="#1c0f0b"/></linearGradient></defs>
  <path d="${roughRect(seed)}" fill="url(#pg${seed})" stroke="#8c5a22" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>`;

/** Grand écu de la CA. */
export const crest = () => `<svg class="plate" viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="crest-g" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#3a1d12"/><stop offset="1" stop-color="#1c0f0b"/></linearGradient></defs>
  <path d="M50 3 C64 9 80 10 96 8 C97 58 86 100 50 127 C16 101 3 60 5 9 C20 11 36 9 50 3Z" fill="url(#crest-g)" stroke="#c9922e" stroke-width="2" vector-effect="non-scaling-stroke"/>
  <path d="M50 10 C62 15 76 16 89 15 C89 58 80 94 50 118 C21 95 11 60 11 16 C24 17 38 15 50 10Z" fill="none" stroke="#5a3a18" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;

const ROT = [-8, 5, -3, 11, -6, 7, -10, 3, 9, -4];
/** Dé à six faces en perspective ; barré s'il est dépensé. */
export function die(i, used) {
  const c = used ? '#6a5040' : '#f0c45a';
  return `<svg class="die" viewBox="0 0 40 40" style="transform:rotate(${ROT[i % ROT.length]}deg)" aria-hidden="true">
    <path d="M20 3 36 11 20 19 4 11Z" fill="${used ? '#2e221c' : '#5a2c18'}" stroke="${c}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M4 11 20 19V37L4 29Z" fill="${used ? '#2a1b15' : '#3a1d12'}" stroke="${c}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M36 11 20 19V37L36 29Z" fill="${used ? '#241914' : '#2a140c'}" stroke="${c}" stroke-width="1.3" stroke-linejoin="round"/>
    ${used ? '<path d="M9 16 31 32M31 16 9 32" stroke="#8c3a1a" stroke-width="1.6" stroke-linecap="round"/>'
      : `<g fill="${c}"><ellipse cx="20" cy="11" rx="2" ry="1.1"/><circle cx="8.5" cy="17.5" r="1.4"/><circle cx="12" cy="23.2" r="1.4"/><circle cx="15.5" cy="29" r="1.4"/><circle cx="24.5" cy="22" r="1.4"/><circle cx="31.5" cy="18" r="1.4"/><circle cx="24.5" cy="32" r="1.4"/><circle cx="31.5" cy="28" r="1.4"/></g>`}</svg>`;
}
