// Onglet Bestiaire : créer un monstre, mes monstres, favoris, puis les filtres. La liste s'ouvre sur sa propre page.
import { esc, modal, toast } from '../../../js/ui.js';
import { db, saveEncounter, newId, isFav, toggleFav, addRecent } from '../store.js';
import * as F from '../fight.js';
import { MONSTERS, monster, monsterFilters, statBlock } from '../monsters.js';
import { QUICK, QUICK_TYPES, matches } from '../picker.js';
import { screen, gear } from '../nav.js';
import { arrivedBySwipe } from '../swipe.js';
import { monsterInits } from './combat.js';
import { addMonster } from './encounter.js';

const none = () => ({ cr: [], type: [], size: [], leg: [], env: [], pla: [] });
// Gardé tant que l'app est ouverte : en revenant de la liste ou d'une fiche, on retrouve ses filtres ; par les boutons du bas, on repart à neuf (seul le tri reste).
// tab : 'own' (mes monstres), 'fav' (favoris) ou '' (les filtres) ; page : dernière page du Bestiaire affichée.
const st = { tab: '', query: '', sel: { sort: ['name'], ...none() }, panel: false, opened: new Set(), y: 0, page: '#/bestiaire' };
window.addEventListener('scroll', () => { if (document.querySelector('.bt-list')) st.y = window.scrollY; }, { passive: true });
/** Page à rouvrir en quittant une fiche : la liste si l'on en vient, sinon les filtres. */
export const bestiaryBack = () => st.page;

let from = '';
window.addEventListener('hashchange', (e) => { from = `#${(e.oldURL || '').split('#')[1] || ''}`; });

const star = (id) => `<button type="button" class="bt-star ${isFav(id) ? 'on' : ''}" data-fav="${id}" aria-pressed="${isFav(id)}" aria-label="Favori">${isFav(id) ? '★' : '☆'}</button>`;

/** Groupes de filtres ; « Mes monstres » et « Favoris » ont leur bouton à part. */
function setup() {
  const cfg = monsterFilters();
  return { cfg, groups: cfg.groups.map((g) => (g.id === 'leg' ? { ...g, options: g.options.filter((o) => !['own', 'fav'].includes(o.v)) } : g)) };
}
function results({ cfg, groups }) {
  const { sel } = st;
  const ok = st.tab ? (m) => (st.tab === 'own' ? m.own : isFav(m.id))
    : (m) => (!st.query.trim() || matches(cfg.text(m), st.query)) && groups.every((g) => g.one || !sel[g.id].length || g.test(m, sel[g.id]));
  return MONSTERS.filter(ok).sort(cfg.sorts[sel.sort[0]]);
}
const count = (n) => `${n} monstre${n > 1 ? 's' : ''}`;
const mark = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };

/** Page des filtres : aucun monstre ici, le bouton « Rechercher » ouvre la liste. */
export function renderBestiary(app) {
  const { sel } = st;
  const clear = () => { Object.assign(sel, none()); st.query = ''; };
  if (!/^#\/(monstre\/|bestiaire\/liste)/.test(from) && !arrivedBySwipe()) { clear(); st.panel = false; }
  st.page = '#/bestiaire';
  st.tab = '';
  const main = screen(app, { tab: 'bestiaire', title: 'Bestiaire', actions: gear,
    bar: '<div class="turn-bar bt-go"><button type="button" data-b="reset">✕ Effacer</button><button type="button" class="primary" data-b="go">Rechercher <small class="count" aria-live="polite"></small></button></div>' });
  const all = setup();
  const byId = Object.fromEntries(all.groups.map((g) => [g.id, g]));
  const types = [...byId.type.options].sort((a, b) => (QUICK_TYPES.indexOf(a.v) + 99) % 99 - (QUICK_TYPES.indexOf(b.v) + 99) % 99);
  const chips = (g, options = g.options) => `<h4>${esc(g.label)}</h4><div class="chips" role="group" aria-label="${esc(g.label)}">${options.map((o) => `<button type="button" class="chip" data-g="${g.id}" data-v="${esc(o.v)}">${esc(o.label)}</button>`).join('')}</div>`;
  const own = MONSTERS.filter((m) => m.own).length;
  main.innerHTML = `
    <a class="button primary block bt-new" href="#/monstre/nouveau">＋ Créer un monstre</a>
    <div class="bt-tabs"><button type="button" data-tab="own">Mes monstres (${own})</button><button type="button" data-tab="fav">★ Favoris (${MONSTERS.filter((m) => isFav(m.id)).length})</button></div>
    <section class="card bestiary">
      <input type="search" class="search" name="q" placeholder="Nom du monstre…" aria-label="Nom du monstre" autocomplete="off" enterkeyhint="search" value="${esc(st.query)}">
      <h4>Facteur de puissance</h4><div class="chips" role="group" aria-label="Facteur de puissance">${QUICK.map(([l], i) => `<button type="button" class="chip" data-quick="${i}">${l}</button>`).join('')}</div>
      ${chips(byId.type, types)}${chips(byId.env)}${chips(byId.pla)}
      <button type="button" class="block bt-more" data-b="panel"></button>
      <div class="bt-panel">${chips({ ...byId.cr, label: 'FP précis' })}${chips(byId.size)}${chips(byId.leg)}</div></section>`;
  const draw = () => {
    const inside = sel.size.length + sel.leg.length; // choix faits dans la partie repliée
    app.querySelector('.count').textContent = count(results(all).length);
    main.querySelector('.bt-panel').hidden = !st.panel;
    const more = main.querySelector('[data-b=panel]');
    more.textContent = `Plus de filtres ${inside ? `(${inside}) ` : ''}${st.panel ? '▴' : '▾'}`;
    more.setAttribute('aria-expanded', st.panel);
    app.querySelector('[data-b=reset]').disabled = !st.query.trim() && all.groups.every((g) => g.one || !sel[g.id].length);
    for (const b of main.querySelectorAll('[data-g]')) mark(b, sel[b.dataset.g].includes(b.dataset.v));
    for (const b of main.querySelectorAll('[data-quick]')) mark(b, QUICK[b.dataset.quick][1].every((v) => sel.cr.includes(v)));
  };
  draw();
  const open = () => { location.hash = '#/bestiaire/liste'; };
  const q = main.querySelector('[name=q]');
  q.addEventListener('input', () => { st.query = q.value; draw(); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { q.blur(); open(); } });
  app.querySelector('.bt-go').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.b === 'go') open();
    if (b?.dataset.b === 'reset') { clear(); q.value = ''; draw(); }
  });
  main.addEventListener('click', (e) => {
    const d = e.target.closest('button')?.dataset;
    if (!d) return;
    if (d.tab) { st.tab = d.tab; open(); return; }
    if (d.b === 'panel') st.panel = !st.panel;
    else if (d.quick) {
      const vals = QUICK[d.quick][1];
      sel.cr = vals.every((v) => sel.cr.includes(v)) ? sel.cr.filter((v) => !vals.includes(v)) : [...new Set([...sel.cr, ...vals])];
    } else if (d.g) sel[d.g] = sel[d.g].includes(d.v) ? sel[d.g].filter((x) => x !== d.v) : [...sel[d.g], d.v];
    draw();
  });
}

/** Page de la liste : les filtres choisis en haut (à retirer d'un appui), le tri, puis les monstres. */
export function renderResults(app) {
  const { sel } = st;
  if (!/^#\/monstre\//.test(from)) { st.opened.clear(); st.y = 0; }
  st.page = '#/bestiaire/liste';
  const main = screen(app, { tab: 'bestiaire', title: { own: 'Mes monstres', fav: 'Favoris' }[st.tab] || 'Résultats', back: '#/bestiaire' });
  const all = setup();
  const { cfg, groups } = all;
  const sorts = groups.find((g) => g.id === 'sort').options;
  main.innerHTML = `<div class="bt-chosen chips"></div><section class="card bestiary">
    <div class="bt-bar"><span class="count" aria-live="polite"></span><label>Trier par <select name="sort">${sorts.map((o) => `<option value="${o.v}" ${sel.sort[0] === o.v ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label></div>
    <div class="bt-list"></div></section>`;
  const $ = (q) => main.querySelector(q);
  const detail = (m) => `<div class="xdet">${statBlock(m)}<button type="button" class="block" data-use="${m.id}">＋ Ajouter à une rencontre</button>
    ${m.own ? `<a class="button block" href="#/monstre/${m.id}">Modifier ou supprimer</a>` : ''}<a class="button block" href="#/monstre/${m.id}/copie">Créer une variante</a></div>`;
  const row = (m) => {
    const open = st.opened.has(m.id);
    return `<div class="bt-row ${open ? 'open' : ''}" data-id="${m.id}"><button type="button" class="xname" data-b="open" aria-expanded="${open}">${cfg.row(m)}</button>${star(m.id)}${open ? detail(m) : ''}</div>`;
  };
  let filling = 0;
  /** quick : seulement le haut tout de suite, la suite par morceaux, pour que la page s'ouvre sans attendre. */
  const draw = (quick = true) => {
    clearTimeout(filling);
    const list = results(all);
    const empty = st.tab === 'own' ? 'Tu n\'as pas encore créé de monstre.' : st.tab === 'fav' ? 'Aucun favori : touche l\'étoile ☆ à côté d\'un monstre.' : 'Aucun monstre ne correspond. Retire un filtre ci-dessus, ou reviens en arrière.';
    $('.count').textContent = count(list.length);
    const crs = QUICK.map(([l, vals], i) => [l, vals, i]).filter(([, vals]) => vals.every((v) => sel.cr.includes(v)));
    $('.bt-chosen').innerHTML = st.tab ? '' : [
      st.query.trim() && ['q', '', `« ${st.query.trim()} »`],
      ...crs.map(([l, , i]) => ['quick', i, l]),
      ...groups.filter((g) => !g.one).flatMap((g) => g.options.filter((o) => sel[g.id].includes(o.v) && !(g.id === 'cr' && crs.some(([, vals]) => vals.includes(o.v)))).map((o) => [g.id, o.v, o.short || o.label])),
    ].filter(Boolean).map(([k, v, l]) => `<button type="button" class="chip on" data-off="${k}" data-v="${esc(v)}" aria-label="Retirer le filtre ${esc(l)}">${esc(l)} ✕</button>`).join('');
    const first = quick ? 25 : list.length;
    $('.bt-list').innerHTML = list.slice(0, first).map(row).join('') || `<p class="empty">${empty}</p>`;
    let i = first;
    const more = () => {
      if (!main.isConnected) return;
      $('.bt-list').insertAdjacentHTML('beforeend', list.slice(i, i + 100).map(row).join(''));
      i += 100;
      if (i < list.length) filling = setTimeout(more, 16);
    };
    if (i < list.length) filling = setTimeout(more, 50);
  };
  // en haut de liste, les lignes hors de l'écran ne sont mises en page qu'en approchant ; pour retrouver une place exacte, il les faut toutes
  $('.bt-list').classList.toggle('lazy', !st.y);
  draw(!st.y);
  window.scrollTo(0, st.y);
  main.addEventListener('change', (e) => { if (e.target.name === 'sort') { sel.sort = [e.target.value]; draw(); } });
  main.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.fav) { toggleFav(d.fav); b.outerHTML = star(d.fav); return; }
    if (d.use) { useMonster(d.use); return; }
    if (d.b === 'open') {
      const r = b.closest('.bt-row');
      const { id } = r.dataset;
      if (!st.opened.delete(id)) st.opened.add(id);
      r.outerHTML = row(monster(id));
      return;
    }
    if (!d.off) return;
    if (d.off === 'q') st.query = '';
    else if (d.off === 'quick') sel.cr = sel.cr.filter((v) => !QUICK[d.v][1].includes(v));
    else sel[d.off] = sel[d.off].filter((v) => v !== d.v);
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
