// Onglet Règles : l'écran du MJ, avec recherche.
import { DB, nm } from '../../../js/data.js';
import { esc, paragraphs } from '../../../js/ui.js';
import { REFERENCE } from '../reference.js';
import { fold } from '../picker.js';
import { screen, gear } from '../nav.js';

export function renderRules(app) {
  const main = screen(app, { tab: 'regles', title: 'Écran du MJ', actions: gear });
  const groups = [['États', DB.conditions.map((c) => [nm(c), c.desc])], ...REFERENCE];
  main.innerHTML = `<input type="search" class="search" placeholder="Rechercher une règle…" aria-label="Rechercher une règle">
    ${groups.map(([title, list]) => `<section class="card ref"><h3>${esc(title)}</h3>${list.map(([t, d]) => `<details class="rule"><summary>${esc(t)}</summary>${paragraphs(d)}</details>`).join('')}</section>`).join('')}
    <p class="empty" hidden>Aucune règle ne correspond.</p>`;
  let texts = null;
  main.querySelector('.search').addEventListener('input', (e) => {
    const words = fold(e.target.value).split(/\s+/).filter(Boolean);
    // textes préparés à la première recherche, pas à l'ouverture de l'onglet
    texts ??= new Map([...main.querySelectorAll('.ref')].flatMap((s) => [...s.querySelectorAll('details')].map((d) => [d, fold(`${s.querySelector('h3').textContent} ${d.textContent}`)])));
    let any = false;
    for (const s of main.querySelectorAll('.ref')) {
      let n = 0;
      for (const d of s.querySelectorAll('details')) { d.hidden = !words.every((w) => texts.get(d).includes(w)); if (!d.hidden) n++; }
      s.hidden = !n;
      if (n) any = true;
    }
    main.querySelector('.empty').hidden = any;
  });
}
