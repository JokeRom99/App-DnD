// Glisser le doigt vers la gauche ou la droite pour passer d'un onglet à l'autre (seulement sur la page principale des onglets).
import { TABS } from './nav.js';

const EDGE = 24; // le bord de l'écran reste au téléphone (geste « retour »)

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

/** Même geste que dans l'app des joueurs : l'onglet change d'un coup quand on lève le doigt, sans animation. */
export function installSwipe() {
  let start = null;
  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const skip = e.touches.length > 1 || current() < 0 || document.querySelector('dialog[open]') || t.clientX < EDGE || t.clientX > innerWidth - EDGE
      || e.target.closest?.('input, select, textarea') || scrollsSideways(e.target);
    start = skip ? null : { x: t.clientX, y: t.clientY, at: Date.now() };
  }, { passive: true });
  document.addEventListener('touchcancel', () => { start = null; });
  document.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const quick = Date.now() - start.at < 600;
    start = null;
    if (!quick || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const next = TABS[current() + (dx < 0 ? 1 : -1)];
    if (!next) return;
    bySwipe = true;
    window.addEventListener('hashchange', () => { bySwipe = false; }, { once: true });
    location.hash = `#/${next[0]}`;
  }, { passive: true });
}
