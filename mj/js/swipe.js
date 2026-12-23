// Glisser le doigt vers la gauche ou la droite pour passer d'un onglet à l'autre (seulement sur la page principale des onglets).
import { TABS } from './nav.js';

const EDGE = 24; // le bord de l'écran reste au téléphone (geste « retour »)
const LOCK = 10; // distance avant de décider : glissement de côté, ou défilement normal
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let bySwipe = false;
/** Vrai pendant l'affichage d'un onglet atteint en glissant : il garde alors ses filtres (le geste a pu être involontaire). */
export const arrivedBySwipe = () => bySwipe;

/** Onglet affiché, ou -1 sur une fiche ou un formulaire : là, un geste de travers ferait perdre la saisie. */
function current() {
  const h = location.hash.replace(/^#\/?/, '');
  return TABS.findIndex(([t]) => t === (h || 'combat'));
}
/** Une zone qui défile elle-même de côté (rangée de boutons, tableau) garde son geste. */
function scrollsSideways(el) {
  for (let x = el; x && x !== document.body; x = x.parentElement) {
    if (x.scrollWidth > x.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(x).overflowX)) return true;
  }
  return false;
}

export function installSwipe() {
  let g = null;
  const page = () => document.querySelector('.mj-page');
  const back = () => {
    const el = page();
    if (!el || !g?.on) return;
    const from = el.style.transform;
    el.style.transform = '';
    if (!still()) el.animate([{ transform: from }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
  };
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { back(); g = null; return; }
    const t = e.touches[0];
    const i = current();
    g = i < 0 || document.querySelector('dialog[open]') || t.clientX < EDGE || t.clientX > innerWidth - EDGE
      || e.target.closest?.('input, select, textarea') || scrollsSideways(e.target) ? null : { i, x: t.clientX, y: t.clientY, dx: 0, at: Date.now(), on: false };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    g.dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.on) {
      if (Math.max(Math.abs(g.dx), Math.abs(dy)) < LOCK) return;
      if (Math.abs(g.dx) < Math.abs(dy) * 1.5) { g = null; return; }
      g.on = true;
    }
    const next = TABS[g.i + (g.dx < 0 ? 1 : -1)];
    page().style.transform = `translateX(${Math.round(g.dx * (next ? 0.6 : 0.15))}px)`; // au dernier onglet, la page résiste
  }, { passive: true });
  document.addEventListener('touchcancel', () => { back(); g = null; });
  document.addEventListener('touchend', () => {
    if (!g?.on) { g = null; return; }
    const dir = g.dx < 0 ? 1 : -1;
    const next = TABS[g.i + dir];
    const far = Math.abs(g.dx);
    const quick = far > 45 && far / (Date.now() - g.at) > 0.5;
    if (!next || !(far > Math.min(110, innerWidth * 0.28) || quick)) { back(); g = null; return; }
    g = null;
    bySwipe = true;
    // l'écran est redessiné par la navigation habituelle ; la nouvelle page entre ensuite du bon côté
    window.addEventListener('hashchange', () => {
      bySwipe = false;
      if (!still()) page()?.animate([{ transform: `translateX(${dir * 45}%)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
    }, { once: true });
    location.hash = `#/${next[0]}`;
  });
}
