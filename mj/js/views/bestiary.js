// Onglet Bestiaire : créer un monstre, mes monstres, favoris, puis recherche et filtres en boutons.
import { esc, modal, toast } from '../../../js/ui.js';
import { db, saveEncounter, newId, isFav, toggleFav, addRecent } from '../store.js';
import * as F from '../fight.js';
import { MONSTERS, monster, monsterFilters, statBlock } from '../monsters.js';
import { QUICK, QUICK_TYPES, matches } from '../picker.js';
import { screen, gear } from '../nav.js';
import { arrivedBySwipe } from '../swipe.js';
import { monsterInits } from './combat.js';
import { addMonster } from './encounter.js';

// Gardé tant que l'app est ouverte : en revenant d'une fiche ou en glissant, on retrouve la même liste au même endroit ; par les boutons du bas, on repart d'une liste neuve (seul le tri reste)
const st = { tab: '', query: '', sel: { sort: ['name'], cr: [], type: [], size: [], leg: [], env: [], pla: [] }, panel: false, opened: new Set(), y: 0 };
window.addEventListener('scroll', () => { if (document.querySelector('.bt-list')) st.y = window.scrollY; }, { passive: true });

let fromSheet = false;
window.addEventListener('hashchange', (e) => { fromSheet = /#\/monstre\//.test(e.oldURL); });

const star = (id) => `<button type="button" class="bt-star ${isFav(id) ? 'on' : ''}" data-fav="${id}" aria-pressed="${isFav(id)}" aria-label="Favori">${isFav(id) ? '★' : '☆'}</button>`;

export function renderBestiary(app) {
  const main = screen(app, { tab: 'bestiaire', title: 'Bestiaire', actions: gear });
  const cfg = monsterFilters();
  // « Mes monstres » et « Favoris » ont leur bouton en haut
  const groups = cfg.groups.map((g) => (g.id === 'leg' ? { ...g, options: g.options.filter((o) => !['own', 'fav'].includes(o.v)) } : g));
  const { sel } = st;
  const clear = () => { Object.assign(sel, { cr: [], type: [], size: [], leg: [], env: [], pla: [] }); st.query = ''; };
  if (!fromSheet && !arrivedBySwipe()) { clear(); Object.assign(st, { tab: '', panel: false, y: 0 }); st.opened.clear(); }
  const types = [...groups.find((g) => g.id === 'type').options].sort((a, b) => (QUICK_TYPES.indexOf(a.v) + 99) % 99 - (QUICK_TYPES.indexOf(b.v) + 99) % 99);
  const chip = (g, o) => `<button type="button" class="chip" data-g="${g}" data-v="${esc(o.v)}">${esc(o.label)}</button>`;
  main.innerHTML = `
    <a class="button primary block bt-new" href="#/monstre/nouveau">＋ Créer un monstre</a>
    <div class="bt-tabs"><button type="button" data-tab="own"></button><button type="button" data-tab="fav"></button></div>
    <section class="card bestiary">
      <input type="search" class="search" name="q" placeholder="Rechercher un monstre…" aria-label="Rechercher un monstre" autocomplete="off" enterkeyhint="search" value="${esc(st.query)}">
      <div class="pk-quick" role="group" aria-label="Facteur de puissance">${QUICK.map(([l], i) => `<button type="button" class="chip" data-quick="${i}">${l}</button>`).join('')}</div>
      <div class="pk-quick" role="group" aria-label="Type">${types.map((o) => chip('type', o)).join('')}</div>
      <div class="bt-bar"><button type="button" class="chip" data-b="panel"></button><button type="button" class="chip" data-b="reset">✕ Effacer</button><span class="count" aria-live="polite"></span></div>
      <div class="bt-panel">${groups.filter((g) => g.id !== 'type').map((g) => `<h4>${esc(g.label)}</h4><div class="chips">${g.options.map((o) => chip(g.id, o)).join('')}</div>`).join('')}</div>
      <div class="bt-list"></div></section>`;
  const $ = (q) => main.querySelector(q);

  const tabs = () => {
    const n = { own: MONSTERS.filter((m) => m.own).length, fav: MONSTERS.filter((m) => isFav(m.id)).length };
    for (const b of main.querySelectorAll('[data-tab]')) {
      const k = b.dataset.tab;
      b.textContent = `${k === 'own' ? 'Mes monstres' : '★ Favoris'} (${n[k]})`;
      b.classList.toggle('on', st.tab === k);
      b.setAttribute('aria-pressed', st.tab === k);
    }
  };
  const detail = (m) => `<div class="xdet">${statBlock(m)}<button type="button" class="block" data-use="${m.id}">＋ Ajouter à une rencontre</button>
    ${m.own ? `<a class="button block" href="#/monstre/${m.id}">Modifier ou supprimer</a>` : ''}<a class="button block" href="#/monstre/${m.id}/copie">Créer une variante</a></div>`;
  const row = (m) => {
    const open = st.opened.has(m.id);
    return `<div class="bt-row ${open ? 'open' : ''}" data-id="${m.id}"><button type="button" class="xname" data-b="open" aria-expanded="${open}">${cfg.row(m)}</button>${star(m.id)}${open ? detail(m) : ''}</div>`;
  };
  let filling = 0;
  /** Affiche la liste. quick : seulement le haut tout de suite, la suite par morceaux, pour que l'onglet s'ouvre sans attendre. */
  const draw = (quick = false) => {
    clearTimeout(filling);
    const list = MONSTERS.filter((m) => (!st.tab || (st.tab === 'own' ? m.own : isFav(m.id))) && (!st.query.trim() || matches(cfg.text(m), st.query))
      && groups.every((g) => g.one || !sel[g.id].length || g.test(m, sel[g.id]))).sort(cfg.sorts[sel.sort[0]]);
    const filters = groups.filter((g) => !g.one).reduce((n, g) => n + sel[g.id].length, 0);
    const inside = ['env', 'pla', 'size', 'leg'].reduce((n, k) => n + sel[k].length, 0); // choix faits dans la partie repliée
    const none = st.tab === 'own' && !MONSTERS.some((m) => m.own) ? 'Tu n\'as pas encore créé de monstre.'
      : st.tab === 'fav' && !MONSTERS.some((m) => isFav(m.id)) ? 'Aucun favori : touche l\'étoile ☆ à côté d\'un monstre.' : 'Aucun monstre ne correspond.';
    tabs();
    $('.count').textContent = `${list.length} monstre${list.length > 1 ? 's' : ''}`;
    $('.bt-panel').hidden = !st.panel;
    $('[data-b=panel]').textContent = `Milieu, plan, tri… ${inside ? `(${inside}) ` : ''}${st.panel ? '▴' : '▾'}`;
    $('[data-b=panel]').setAttribute('aria-expanded', st.panel);
    $('[data-b=reset]').hidden = !filters && !st.query.trim();
    const mark = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
    for (const b of main.querySelectorAll('[data-g]')) mark(b, sel[b.dataset.g].includes(b.dataset.v));
    for (const b of main.querySelectorAll('[data-quick]')) mark(b, QUICK[b.dataset.quick][1].every((v) => sel.cr.includes(v)));
    const first = quick ? 25 : list.length;
    $('.bt-list').innerHTML = list.slice(0, first).map(row).join('') || `<p class="empty">${none}</p>`;
    let i = first;
    const more = () => {
      if (!main.isConnected) return;
      $('.bt-list').insertAdjacentHTML('beforeend', list.slice(i, i + 100).map(row).join(''));
      i += 100;
      if (i < list.length) filling = setTimeout(more, 16);
    };
    if (i < list.length) filling = setTimeout(more, 180); // après le glissement
  };
  // en haut de liste, les lignes hors de l'écran ne sont mises en page qu'en approchant ; pour retrouver une place exacte, il les faut toutes
  $('.bt-list').classList.toggle('lazy', !st.y);
  main.style.willChange = 'transform'; // page très longue : préparée d'avance, elle suit le doigt sans à-coup
  draw(!st.y);
  window.scrollTo(0, st.y);

  $('[name=q]').addEventListener('input', (e) => { st.query = e.target.value; draw(); });
  $('[name=q]').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); }); // referme le clavier
  main.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.fav) { toggleFav(d.fav); b.outerHTML = star(d.fav); tabs(); return; }
    if (d.use) { useMonster(d.use); return; }
    if (d.b === 'open') {
      const r = b.closest('.bt-row');
      const { id } = r.dataset;
      if (!st.opened.delete(id)) st.opened.add(id);
      r.outerHTML = row(monster(id));
      return;
    }
    if (d.tab) st.tab = st.tab === d.tab ? '' : d.tab;
    else if (d.b === 'panel') st.panel = !st.panel;
    else if (d.b === 'reset') { clear(); $('[name=q]').value = ''; }
    else if (d.quick) {
      const vals = QUICK[d.quick][1];
      sel.cr = vals.every((v) => sel.cr.includes(v)) ? sel.cr.filter((v) => !vals.includes(v)) : [...new Set([...sel.cr, ...vals])];
    } else if (d.g) {
      if (groups.find((g) => g.id === d.g).one) sel[d.g] = [d.v];
      else sel[d.g] = sel[d.g].includes(d.v) ? sel[d.g].filter((x) => x !== d.v) : [...sel[d.g], d.v];
    } else return;
    draw();
  });
}

export async function useMonster(id) {
  const m = monster(id);
  const live = F.fight();
  const r = await modal({
    title: m.fr,
    body: `<label class="field">Nombre <input type="number" inputmode="numeric" name="n" value="1" min="1" max="50"></label>
      <label class="field">Où l'ajouter ? <select name="to">${live ? `<option value="fight">Combat en cours : ${esc(live.name)}</option>` : ''}
        ${db().encounters.map((x) => `<option value="${x.id}">${esc(x.name || 'Sans nom')}</option>`).join('')}<option value="new">Nouvelle rencontre</option></select></label>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => ({ n: Number(d.querySelector('[name=n]').value), to: d.querySelector('[name=to]').value }) }],
  });
  if (!r) return;
  const n = Math.max(1, Math.min(50, Math.floor(r.n) || 1));
  if (r.to === 'fight') {
    const o = await monsterInits([[id, n]]);
    if (!o) return;
    F.change((f) => F.addCreatures(f, F.fromMonster(id, n, o(id, n), f.list)));
  } else {
    const enc = db().encounters.find((x) => x.id === r.to) || { id: newId(), name: '', monsters: [], notes: '' };
    addMonster(enc, id, n);
    saveEncounter(enc);
  }
  addRecent([id]);
  toast(`${n} × ${m.fr} ajouté${n > 1 ? 's' : ''}`);
}
