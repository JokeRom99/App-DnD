// Statistiques d'un combat, calculées depuis son journal : totaux, dégâts de chacun à chacun, détail par participant.
import { esc } from '../../../js/ui.js';
import { db } from '../store.js';
import * as F from '../fight.js';
import { killer } from './journal.js';
import { typeName } from './zone.js';
import { screen } from '../nav.js';

const NONE = '?'; // dégâts dont l'auteur n'est pas précisé
let grouped = true;

/** Compte tout. key(uid) : ligne où ranger une créature (elle-même, ou son espèce). Les dégâts sont les PV réellement perdus. */
export function compute(f, key = (u) => u) {
  const P = {};
  const of = (u) => (P[key(u)] ??= { done: 0, taken: 0, given: 0, heal: 0, kills: 0, falls: 0, best: 0, to: {}, doneBy: {}, takenBy: {}, used: {}, conds: {} });
  const add = (o, k, n) => { o[k] = (o[k] || 0) + n; };
  f.log.forEach((e, i) => {
    if (e.k === 'dmg') {
      const n = e.real ?? e.n;
      const by = e.by || NONE;
      of(e.u).taken += n;
      add(of(e.u).takenBy, e.ty || '', n);
      const a = of(by);
      a.done += n;
      a.best = Math.max(a.best, n);
      add(a.to, key(e.u), n);
      add(a.doneBy, e.ty || '', n);
    }
    if (e.k === 'heal') { of(e.u).heal += e.n; if (e.by) of(e.by).given += e.n; }
    if (e.k === 'down') { of(e.u).falls += 1; const k = killer(f.log, i); if (k && k !== e.u) of(k).kills += 1; }
    if (e.k === 'cap') add(of(e.u).used, e.x, 1);
    if (e.k === 'cond') add(of(e.u).conds, e.x, 1);
  });
  return P;
}

export function renderStats(app, id) {
  const f = id ? db().logs.find((x) => x.id === id) : F.fight();
  if (!f) { location.hash = '#/combat'; return; }
  const src = { ...f, log: f.log || [], names: f.names || {} };
  const main = screen(app, { tab: 'combat', title: 'Statistiques', sub: `${esc(f.name)} · round ${f.round}`, back: `#/journal${id ? `/${id}` : ''}` });
  const species = (u) => (src.names[u]?.[1] === 'pc' ? u : (src.names[u]?.[0] || '?').replace(/ \d+$/, ''));
  const size = {};
  for (const u of Object.keys(src.names)) size[species(u)] = (size[species(u)] || 0) + 1;
  const canGroup = Object.values(size).some((n) => n > 1);
  const draw = () => {
    const group = canGroup && grouped;
    const key = (u) => (group && u !== NONE ? species(u) : u);
    const P = compute(src, key);
    const pc = (k) => src.names[k]?.[1] === 'pc';
    const name = (k) => (k === NONE ? 'Non précisé' : src.names[k]?.[0] || `${k}${size[k] > 1 ? ` (×${size[k]})` : ''}`);
    const order = Object.keys(P).sort((a, b) => (a === NONE) - (b === NONE) || P[b].done - P[a].done || P[b].taken - P[a].taken || name(a).localeCompare(name(b), 'fr', { numeric: true }));
    const real = order.filter((k) => k !== NONE);
    const n = (v) => (v ? v.toLocaleString('fr-FR') : '–');
    const COLS = ['done', 'taken', 'heal', 'kills'];
    const HUE = { done: 'q-dmg', taken: 'q-dmg', heal: 'q-heal' };
    const sum = (list, c) => list.reduce((t, k) => t + P[k][c], 0);
    const line = (label, get, cls = '') => `<tr class="${cls}"><th scope="row">${label}</th>${COLS.map((c) => `<td class="${get(c) ? HUE[c] || '' : ''}">${n(get(c))}</td>`).join('')}</tr>`;
    const givers = order.filter((k) => P[k].done);
    const takers = real.filter((k) => P[k].taken).sort((a, b) => pc(b) - pc(a) || P[b].taken - P[a].taken);
    const split = (o) => Object.entries(o).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).map(([t, v]) => `${esc(t ? typeName(t) : 'type non précisé')} ${n(v)}`).join(', ');
    const times = (o) => Object.entries(o).map(([x, c]) => `${esc(x)}${c > 1 ? ` ×${c}` : ''}`).join(', ');
    const dl = (rows) => rows.filter((r) => r[1]).map(([t, v]) => `<dt>${t}</dt><dd>${v}</dd>`).join('');
    main.innerHTML = !order.length ? '<p class="empty">Rien à compter pour l\'instant : les chiffres viennent du journal du combat.</p>' : `
      ${canGroup ? `<label class="radio st-group"><input type="checkbox" name="group" ${group ? 'checked' : ''}><span>Regrouper les monstres identiques</span></label>` : ''}
      <section class="card"><h3>Totaux</h3><div class="st-scroll"><table class="st"><thead><tr><th scope="col">Nom</th><th scope="col">Causés</th><th scope="col">Subis</th><th scope="col">Soins reçus</th><th scope="col">Abattus</th></tr></thead><tbody>
        ${real.map((k) => line(esc(name(k)), (c) => P[k][c])).join('')}
        ${P[NONE] ? line('Non précisé', (c) => P[NONE][c]) : ''}</tbody><tfoot>
        ${line('Joueurs', (c) => sum(real.filter(pc), c), 'sum')}${line('Autres', (c) => sum(real.filter((k) => !pc(k)), c), 'sum')}</tfoot></table></div></section>
      ${givers.length ? `<section class="card"><h3>Qui a blessé qui</h3><p class="hint">En ligne, celui qui inflige ; en colonne, celui qui subit.${takers.length > 2 ? ' Fais glisser le tableau pour voir la suite.' : ''}</p>
        <div class="st-scroll" tabindex="0" role="region" aria-label="Dégâts de chacun à chacun"><table class="st cross"><thead><tr><th scope="col">Inflige ↓</th><th scope="col">Total</th>${takers.map((k) => `<th scope="col">${esc(name(k))}</th>`).join('')}</tr></thead><tbody>
        ${givers.map((g) => `<tr><th scope="row">${esc(name(g))}</th><td class="tot">${n(P[g].done)}</td>${takers.map((k) => `<td class="${P[g].to[k] ? '' : 'nil'}">${n(P[g].to[k])}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr class="sum"><th scope="row">Total subi</th><td class="tot">${n(sum(takers, 'taken'))}</td>${takers.map((k) => `<td>${n(P[k].taken)}</td>`).join('')}</tr></tfoot></table></div></section>` : ''}
      <section class="card"><h3>Détail par participant</h3>${real.map((k) => { const x = P[k];
    return `<details class="rule"><summary>${esc(name(k))}</summary><dl class="meta">${dl([
      ['Dégâts causés', x.done && `<b class="q-dmg">${n(x.done)}</b>, soit ${(x.done / f.round).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} par round`],
      ['Par type', x.done && split(x.doneBy)],
      ['Plus gros coup', x.best && n(x.best)],
      ['Abattus', x.kills],
      ['Dégâts subis', x.taken && `<b class="q-dmg">${n(x.taken)}</b> (${split(x.takenBy)})`],
      ['Tombé à 0 PV', x.falls && `${x.falls} fois`],
      ['Soins', (x.given || x.heal) && `<b class="q-heal">${x.given}</b> PV donnés, <b class="q-heal">${x.heal}</b> reçus`],
      ['États subis', times(x.conds)],
      ['Sorts et capacités', times(x.used)],
    ])}</dl></details>`; }).join('')}</section>
      <p class="hint">Seuls les PV réellement perdus sont comptés. Pour changer un auteur ou un type, touche la ligne dans le journal.</p>`;
  };
  draw();
  main.addEventListener('change', (e) => { if (e.target.name === 'group') { grouped = e.target.checked; draw(); main.querySelector('[name=group]')?.focus({ preventScroll: true }); } });
}
