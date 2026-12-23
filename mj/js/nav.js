// Cadre commun des écrans : barre du haut et navigation du bas.
import { icon } from '../../js/art.js';
import { esc } from '../../js/ui.js';
import { fight } from './fight.js';

export const TABS = [['combat', 'Combat', 'i-sword'], ['groupe', 'Groupe', 'i-shield'], ['bestiaire', 'Bestiaire', 'i-flame'], ['regles', 'Règles', 'i-book']];

/** Dessine l'écran et renvoie son <main>. opts : { tab, title, sub, back, actions, bar } (actions et bar : HTML). */
export function screen(app, { tab, title, sub = '', back = '', actions = '', bar = '' }) {
  app.innerHTML = `
    <header class="topbar">
      ${back ? `<a class="icon-btn" href="${back}" aria-label="Retour">‹</a>` : ''}
      <div class="title"><h1>${esc(title)}</h1>${sub ? `<small id="sub">${sub}</small>` : ''}</div>
      ${actions}
    </header>
    <main class="page mj-page ${bar ? 'with-bar' : ''}"></main>
    <div class="mj-bottom">${bar}
      <nav class="mj-nav">${TABS.map(([t, l, i]) => `<a href="#/${t}" class="${t === tab ? 'on' : ''}" ${t === tab ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span>
        ${t === 'combat' && fight() && tab !== 'combat' ? '<i class="live" title="Combat en cours"></i>' : ''}</a>`).join('')}</nav></div>`;
  return app.querySelector('main');
}
export const gear = '<a class="icon-btn" href="#/infos" aria-label="Réglages et informations">⚙︎</a>';
