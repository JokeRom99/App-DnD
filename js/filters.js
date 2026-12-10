// Liste avec recherche et panneau de filtres (boutons à allumer / éteindre), utilisée pour l'ajout
// de sorts et d'objets magiques. Une rubrique sans bouton allumé ne filtre rien.
import { esc } from './ui.js';

const STORE = 'dndc.filters.v1';
const readAll = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Monte la liste filtrable dans `host`.
 * cfg : {
 *   key          nom de mémorisation des filtres,
 *   items        éléments à proposer,
 *   text(item)   texte cherché par la recherche,
 *   row(item)    HTML d'une ligne (sans la case à cocher),
 *   detail(item) HTML des détails, affichés par le bouton « + » à gauche,
 *   groups       [{ id, label, options: [{ v, label, short?, off? }], test(item, values), one?, keep? }]
 *                one : un seul choix toujours allumé (tri) ; keep : non mémorisé (ex. la classe du personnage),
 *   defaults     { [groupId]: [valeurs] },
 *   sorts        { [valeur du groupe « sort »]: (a, b) => nombre },
 *   noun         ['sort', 'sorts'], placeholder,
 *   selectAll    true : case « Tout cocher » pour la liste affichée,
 *   readOnly     true : simple consultation, sans cases à cocher (toucher le nom ouvre le détail),
 * }
 * Renvoie { picked() } : identifiants cochés.
 */
export function mountFilters(host, cfg) {
  const saved = readAll()[cfg.key] || {};
  const valid = (g, vals) => (vals || []).filter((v) => g.options.some((o) => o.v === v && !o.off));
  const initial = () => Object.fromEntries(cfg.groups.map((g) => [g.id, valid(g, cfg.defaults[g.id])]));
  const sel = initial();
  for (const g of cfg.groups) if (!g.keep && Array.isArray(saved[g.id])) sel[g.id] = valid(g, saved[g.id]);
  for (const g of cfg.groups) if (g.one && !sel[g.id].length) sel[g.id] = [g.options[0].v];
  const picked = new Set();
  const opened = new Set();
  let open = false;
  let query = '';
  let shown = [];

  host.innerHTML = `
    <input type="search" class="search" placeholder="${esc(cfg.placeholder)}" name="q">
    <div class="fbar"><button type="button" class="fbtn" data-f="toggle"></button><span class="count"></span></div>
    <div class="factive"></div>
    ${cfg.selectAll ? '<label class="fall"><input type="checkbox" name="all"><span></span></label>' : ''}
    <div class="fpanel" hidden>
      <p class="fnote">Touche un bouton pour l'activer, retouche-le pour l'éteindre. Rubrique sans bouton allumé = tout afficher.</p>
      ${cfg.groups.map((g) => `<h4>${esc(g.label)}</h4><div class="chips">${g.options.map((o) => `<button type="button" class="chip"
        data-g="${g.id}" data-v="${esc(o.v)}" ${o.off ? 'disabled' : ''}>${esc(o.label)}</button>`).join('')}</div>`).join('')}
      <div class="row two fpanel-btns"><button type="button" data-f="reset">Réinitialiser</button>
        <button type="button" class="primary" data-f="close"></button></div>
    </div>
    <div class="spell-pick"></div>`;
  const $ = (s) => host.querySelector(s);

  const isActive = (g) => !g.one && sel[g.id].length > 0;
  const result = () => {
    const q = fold(query.trim());
    const list = cfg.items.filter((it) => (!q || fold(cfg.text(it)).includes(q))
      && cfg.groups.every((g) => g.one || !sel[g.id].length || g.test(it, sel[g.id])));
    const sortBy = cfg.groups.find((g) => g.one);
    const cmp = sortBy && cfg.sorts?.[sel[sortBy.id][0]];
    return cmp ? list.sort(cmp) : list;
  };
  const persist = () => {
    const all = readAll();
    all[cfg.key] = Object.fromEntries(cfg.groups.filter((g) => !g.keep).map((g) => [g.id, sel[g.id]]));
    try { localStorage.setItem(STORE, JSON.stringify(all)); } catch { /* stockage plein : tant pis */ }
  };

  const syncAll = () => {
    const box = host.querySelector('input[name=all]');
    if (!box) return;
    const n = shown.filter((it) => picked.has(it.id)).length;
    box.checked = shown.length > 0 && n === shown.length;
    box.indeterminate = n > 0 && n < shown.length;
    box.nextElementSibling.textContent = `Tout cocher (${shown.length} ${shown.length > 1 ? cfg.noun[1] : cfg.noun[0]})`;
    box.parentElement.hidden = open || !shown.length;
  };

  const draw = () => {
    const list = result();
    shown = list;
    const n = list.length;
    const count = `${n} ${n > 1 ? cfg.noun[1] : cfg.noun[0]}`;
    const active = cfg.groups.filter(isActive);
    $('.fbtn').textContent = `⚙ Filtres (${active.length}) ${open ? '▴' : '▾'}`;
    $('.count').textContent = count;
    $('[data-f=close]').textContent = `Voir ${count}`;
    $('.fpanel').hidden = !open;
    host.closest('dialog')?.classList.toggle('filters-open', open);
    $('.factive').hidden = open || !active.length;
    $('.factive').innerHTML = active.map((g) => {
      const labels = g.options.filter((o) => sel[g.id].includes(o.v)).map((o) => o.short || o.label);
      return `<button type="button" class="ftag" data-clear="${g.id}">${esc(labels.join(', '))} ✕</button>`;
    }).join('');
    host.querySelectorAll('.fpanel [data-g]').forEach((b) => b.classList.toggle('on', sel[b.dataset.g].includes(b.dataset.v)));
    const pick = $('.spell-pick');
    pick.hidden = open;
    pick.innerHTML = list.map((it) => {
      const open = opened.has(it.id);
      return `<div class="pick-row ${open ? 'open' : ''}">
        <button type="button" class="xbtn" data-x="${esc(it.id)}" aria-expanded="${open}" aria-label="${open ? 'Masquer' : 'Voir'} les détails">${open ? '−' : '+'}</button>
        ${cfg.readOnly ? `<button type="button" class="xname" data-x="${esc(it.id)}">${cfg.row(it)}</button>`
    : `<label>${cfg.row(it)}<input type="checkbox" value="${esc(it.id)}" ${picked.has(it.id) ? 'checked' : ''}></label>`}
        ${open ? `<div class="xdet">${cfg.detail(it)}</div>` : ''}</div>`;
    }).join('') || `<p class="empty">Aucun ${cfg.noun[0]} ne correspond.</p>`;
    syncAll();
  };

  host.addEventListener('input', (e) => { if (e.target.name === 'q') { query = e.target.value; draw(); } });
  host.addEventListener('change', (e) => {
    const c = e.target;
    if (c.name === 'all') {
      for (const it of shown) if (c.checked) picked.add(it.id); else picked.delete(it.id);
      host.querySelectorAll('.spell-pick input[type=checkbox]').forEach((x) => { x.checked = c.checked; });
      syncAll();
    } else if (c.type === 'checkbox' && c.closest('.spell-pick')) {
      if (c.checked) picked.add(c.value); else picked.delete(c.value);
      syncAll();
    }
  });
  host.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.x !== undefined) {
      const id = b.dataset.x;
      if (opened.has(id)) opened.delete(id); else opened.add(id);
      const y = $('.spell-pick').scrollTop;
      draw();
      $('.spell-pick').scrollTop = y;
      return;
    }
    if (b.dataset.f === 'toggle' || b.dataset.f === 'close') open = !open && b.dataset.f === 'toggle';
    else if (b.dataset.f === 'reset') Object.assign(sel, initial());
    else if (b.dataset.clear) sel[b.dataset.clear] = [];
    else if (b.dataset.g) {
      const g = cfg.groups.find((x) => x.id === b.dataset.g);
      const v = b.dataset.v;
      if (g.one) sel[g.id] = [v];
      else sel[g.id] = sel[g.id].includes(v) ? sel[g.id].filter((x) => x !== v) : [...sel[g.id], v];
    } else return;
    persist();
    draw();
  });
  draw();
  return { picked: () => [...picked] };
}
