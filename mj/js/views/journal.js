// Journal du combat : ce qui s'est passé, le bilan de chacun, et la saisie des sorts et capacités.
import { DB, nm } from '../../../js/data.js';
import { icon } from '../../../js/art.js';
import { esc, toast, modal, confirmBox } from '../../../js/ui.js';
import { db, save } from '../store.js';
import * as F from '../fight.js';
import { monster } from '../monsters.js';
import { fold } from '../picker.js';
import { screen } from '../nav.js';
import { zoneDialog } from './zone.js';

const s = (n) => (Math.abs(n) > 1 ? 's' : '');
const FILTERS = [['', 'Tout'], ['dmg', 'Dégâts'], ['heal', 'Soins'], ['cond', 'États'], ['conc', 'Concentration'], ['cap', 'Sorts et capacités'], ['down', 'Morts']];
// Boutons sous lesquels chaque genre de ligne apparaît ; la couleur d'un bouton est celle de ses lignes (mj.css)
const GROUP = { dmg: ['dmg'], heal: ['heal'], temp: ['heal'], set: ['dmg', 'heal'], cond: ['cond'], uncond: ['cond'], conc: ['conc'], unconc: ['conc'], cap: ['cap'], down: ['down'], up: ['down', 'heal'] };
const ICON = { dmg: 'i-blood', heal: 'i-heal', temp: 'i-shield', set: 'i-heal', cond: 'i-flame', uncond: 'i-hourglass', conc: 'i-eye', unconc: 'i-eye', cap: 'i-fire', down: 'i-sword', up: 'i-laurel', note: 'i-quill', add: 'i-wing', del: 'i-wing' };
let filter = '';
let who = ''; // participant choisi : identifiant, 'pc' (les joueurs) ou 'foe' (les autres)

/** Qui a donné le coup fatal : l'auteur des derniers dégâts reçus juste avant. */
function killer(log, i) {
  for (let j = i - 1; j >= 0 && log[j].r === log[i].r && log[j].t === log[i].t; j--) if (log[j].k === 'dmg' && log[j].u === log[i].u) return log[j].by || null;
  return null;
}

/** Une ligne du journal, en morceaux : les noms propres sont marqués par b(). */
function phrase(f, i, b, t) {
  const e = f.log[i];
  const who = (u) => b(f.names?.[u]?.[0] || '?');
  const all = (l) => (l || []).map(who).join(', ');
  switch (e.k) {
    case 'dmg': {
      const n = `${e.n || 'aucun'} dégât${s(e.n)}`;
      const more = [e.why && t(e.why), e.real != null && `il restait ${e.real} PV`].filter(Boolean).join(', ');
      return `${e.by ? `${who(e.by)} ${e.n ? 'inflige' : "n'inflige"} ${n} à ${who(e.u)}` : `${who(e.u)} ${e.n ? 'subit' : 'ne subit'} ${n}`}${more ? ` (${more})` : ''}`;
    }
    case 'heal': return `${who(e.u)} récupère ${e.n} PV${e.by && e.by !== e.u ? ` grâce à ${who(e.by)}` : ''}`;
    case 'temp': return `${who(e.u)} : ${e.n} PV temporaire${s(e.n)}`;
    case 'set': return `${who(e.u)} : PV corrigés de ${e.a} à ${e.b}`;
    case 'cond': return `${who(e.u)} : ${t(e.x)}${e.n ? `, ${e.n} round${s(e.n)}` : ''}`;
    case 'uncond': return `${who(e.u)} : fin de l'état ${t(e.x)}${e.end ? ' (durée écoulée)' : ''}`;
    case 'conc': return `${who(e.u)} se concentre sur un sort`;
    case 'unconc': return `${who(e.u)} : fin de la concentration`;
    case 'cap': return `${who(e.u)} ${e.spell ? 'lance' : 'utilise'} ${t(e.x)}${e.to?.length ? ` sur ${all(e.to)}` : ''}`;
    case 'down': { const k = killer(f.log, i); return f.names?.[e.u]?.[1] === 'pc' ? `${who(e.u)} tombe à 0 PV${k ? ` (${who(k)})` : ''}` : `${who(e.u)} meurt${k ? `, coup fatal de ${who(k)}` : ''}`; }
    case 'up': return `${who(e.u)} se relève`;
    case 'add': return `Arrivée : ${all(e.us)}`;
    case 'del': return `Sortie du combat : ${all(e.us)}`;
    default: return t(e.x || '');
  }
}
/** Vrai si la ligne concerne ce participant : auteur, cible, coup fatal… */
function involves(f, i, w) {
  const e = f.log[i];
  const list = [e.u, e.by, ...(e.to || []), ...(e.us || []), e.k === 'down' && killer(f.log, i)].filter(Boolean);
  return list.some((u) => (w === 'pc' ? f.names?.[u]?.[1] === 'pc' : w === 'foe' ? f.names?.[u]?.[1] !== 'pc' : u === w));
}
const heading = (f, e) => `Round ${e.r}${f.names?.[e.t] ? ` · tour de ${f.names[e.t][0]}` : ''}`;

function plainText(f) {
  let head = '';
  const id = (x) => x;
  return [f.name, ...f.log.map((e, i) => { const h = heading(f, e); const line = `- ${phrase(f, i, id, id)}`; if (h === head) return line; head = h; return `\n${h}\n${line}`; })].join('\n');
}

/** Bilan par créature : dégâts causés et subis (PV réellement perdus), soins reçus, mises à terre, capacités utilisées. */
export function totals(f) {
  const T = {};
  const of = (u) => (T[u] ??= { done: 0, taken: 0, heal: 0, kills: 0, used: {} });
  f.log.forEach((e, i) => {
    if (e.k === 'dmg') { const n = e.real ?? e.n; of(e.u).taken += n; if (e.by) of(e.by).done += n; }
    if (e.k === 'heal') of(e.u).heal += e.n;
    if (e.k === 'down') { const k = killer(f.log, i); if (k) of(k).kills += 1; }
    if (e.k === 'cap') of(e.u).used[e.x] = (of(e.u).used[e.x] || 0) + 1;
  });
  return Object.entries(T).sort((a, b) => b[1].done - a[1].done || b[1].taken - a[1].taken);
}
function summary(f) {
  const list = totals(f);
  if (!list.length) return '';
  return `<details class="card jr-sum"><summary>Bilan de chacun</summary><table><thead><tr><th>Nom</th><th>Causés</th><th>Subis</th><th>Soins reçus</th></tr></thead><tbody>
    ${list.map(([u, x]) => { const used = Object.entries(x.used).map(([n, c]) => `${esc(n)}${c > 1 ? ` ×${c}` : ''}`).join(', ');
    return `<tr><th>${esc(f.names?.[u]?.[0] || '?')}${x.kills ? ` <small>${x.kills} à terre</small>` : ''}</th><td>${x.done || '–'}</td><td>${x.taken || '–'}</td><td>${x.heal || '–'}</td></tr>${used ? `<tr class="used"><td colspan="4">Utilisé : ${used}</td></tr>` : ''}`; }).join('')}</tbody></table>
    <p class="hint">Seuls les PV réellement perdus comptent, et seulement les dégâts dont l'auteur est connu dans « Causés ».</p></details>`;
}

export function renderJournal(app, id) {
  const f = id ? db().logs.find((x) => x.id === id) : F.fight();
  if (!f) { location.hash = '#/combat'; return; }
  f.log ??= [];
  const live = !id;
  const main = screen(app, { tab: 'combat', title: 'Journal', sub: esc(f.name), back: '#/combat' });
  const draw = () => {
    const now = live ? F.fight() : f;
    const log = now.log || [];
    // en combat, le plus récent d'abord ; un combat terminé se lit dans l'ordre
    const people = Object.entries(now.names || {}).sort((a, b) => (b[1][1] === 'pc') - (a[1][1] === 'pc') || a[1][0].localeCompare(b[1][0], 'fr', { numeric: true }));
    if (!['', 'pc', 'foe'].includes(who) && !now.names?.[who]) who = ''; // choisi dans un autre combat
    const rows = log.map((e, i) => [e, i]).filter(([e, i]) => (!filter || GROUP[e.k]?.includes(filter)) && (!who || involves(now, i, who)));
    if (live) rows.reverse();
    let head = '';
    main.innerHTML = `
      ${live ? `<div class="jr-add"><button class="primary" data-j="cap">${icon('i-fire')}Sort ou capacité</button><button data-j="note">${icon('i-quill')}Note</button></div>` : `<p class="hint">Terminé le ${new Date(f.endedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} au round ${f.round}${f.xp ? ` · ${f.xp.toLocaleString('fr-FR')} PX` : ''}</p>`}
      ${summary({ ...now, log })}
      <div class="chips jr-filters" role="group" aria-label="Filtrer le journal">${FILTERS.map(([v, l]) => `<button type="button" class="chip ${v ? `k-${v}` : ''} ${v === filter ? 'on' : ''}" data-f="${v}" aria-pressed="${v === filter}">${l}</button>`).join('')}</div>
      <label class="field jr-who">Participant <select name="who"><option value="">Tout le monde</option>${[['pc', 'Tous les joueurs'], ['foe', 'Tous les autres'], ...people.map(([u, [n]]) => [u, n])].map(([v, l]) => `<option value="${v}" ${v === who ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="jr">${rows.map(([e, i]) => {
    const h = heading(now, e);
    const title = h === head ? '' : `<h4>${esc(h)}</h4>`;
    head = h;
    return `${title}<button type="button" class="jr-line k-${e.k}" data-i="${i}">${icon(ICON[e.k] || 'i-quill')}<span>${phrase(now, i, (x) => `<b>${esc(x)}</b>`, esc)}</span></button>`;
  }).join('') || `<p class="empty">${filter || who ? 'Rien pour ce choix pour l\'instant.' : 'Rien pour l\'instant : dégâts, soins, états et morts s\'inscrivent ici tout seuls.'}</p>`}</div>
      ${log.length ? '<div class="row two jr-end"><button data-j="copy">Copier le journal</button>' + (live ? '' : '<button class="danger" data-j="del">Supprimer</button>') + '</div>' : ''}`;
  };
  draw();
  main.addEventListener('change', (ev) => { if (ev.target.name === 'who') { who = ev.target.value; draw(); main.querySelector('[name=who]').focus({ preventScroll: true }); } });
  main.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const now = live ? F.fight() : f;
    if (b.dataset.f != null) { filter = b.dataset.f; draw(); return; }
    if (b.dataset.i) { if (await editLine(now, Number(b.dataset.i), live)) draw(); return; }
    if (b.dataset.j === 'cap') { if (await capDialog()) draw(); }
    if (b.dataset.j === 'note') {
      const x = await modal({ title: 'Note dans le journal', body: '<label class="field">Texte <textarea name="x" rows="3" maxlength="300" placeholder="Ex. : le pont s\'effondre"></textarea></label>',
        buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => d.querySelector('[name=x]').value.trim() }] });
      if (x) { F.change(() => F.log({ k: 'note', x })); draw(); }
    }
    if (b.dataset.j === 'copy') {
      try { await navigator.clipboard.writeText(plainText(now)); toast('Journal copié'); } catch { toast('Copie impossible sur cet appareil'); }
    }
    if (b.dataset.j === 'del' && await confirmBox('Supprimer', `Supprimer le journal de « ${f.name} » ?`, 'Supprimer', true)) {
      db().logs = db().logs.filter((x) => x.id !== f.id);
      save();
      location.hash = '#/combat';
    }
  });
}

/** Corrige l'auteur d'une ligne, ou la retire. Les PV du combat ne changent pas. */
async function editLine(f, i, live) {
  const e = f.log[i];
  const field = { dmg: 'by', heal: 'by', cap: 'u' }[e.k];
  const names = Object.entries(f.names || {});
  const r = await modal({
    title: 'Ligne du journal',
    body: `<p>${phrase(f, i, (x) => `<b>${esc(x)}</b>`, esc)}</p>
      ${field ? `<label class="field">${e.k === 'cap' ? 'Fait par' : e.k === 'dmg' ? 'Dégâts causés par' : 'Soins donnés par'} <select name="by">${field === 'by' ? '<option value="">Non précisé</option>' : ''}${names.map(([u, [n]]) => `<option value="${u}" ${u === e[field] ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
      <p class="hint">Retirer une ligne ne change pas les PV ni les états. Pour revenir en arrière, utilise « Annuler » dans le combat.</p>`,
    buttons: [...(field ? [{ label: 'Valider', primary: true, value: (d) => ({ by: d.querySelector('[name=by]').value }) }] : []), { label: 'Retirer la ligne', danger: true, value: { del: true } }, { label: 'Fermer', value: null }],
  });
  if (!r) return false;
  const apply = () => { if (r.del) f.log.splice(i, 1); else e[field] = r.by || null; };
  if (live) F.change(apply); else { apply(); save(); }
  return true;
}

// --- Sorts et capacités ---------------------------------------------------------------------

const bare = (n) => n.replace(/\s*\([^)]*\)\s*$/, '').trim();
const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
/** Sorts cités dans les fiches : « 3e niveau (3 emplacements) : boule de feu, contresort ». */
function monsterSpells(m) {
  const out = [];
  for (const [name, text] of m.tr || []) {
    if (!/^sorts/i.test(name)) continue;
    for (const line of String(text).split('\n').slice(1)) {
      const k = line.indexOf(' : ');
      if (k > 0) out.push(...line.slice(k + 3).split(/,(?![^(]*\))/).map((x) => bare(x.replace(/[*.]/g, '').trim())).filter((x) => x && x.length < 50).map(cap1));
    }
  }
  return out;
}
/** Capacités proposées pour une créature : [{ x, label, spell }]. */
export function capsOf(c) {
  const m = c.kind === 'm' && monster(c.ref);
  const out = [];
  const add = (x, label = x, spell = false) => { if (x && !out.some((o) => fold(o.x) === fold(x))) out.push({ x, label, spell }); };
  if (m) {
    for (const [n] of [...(m.act || []), ...(m.leg || []), ...(m.rea || [])]) add(bare(n), n);
    for (const [n] of m.tr || []) if (/\/jour|recharge/i.test(n) && !/^sorts/i.test(n)) add(bare(n), n);
    for (const n of monsterSpells(m)) add(n, n, true);
  }
  // ce qu'elle a déjà fait pendant ce combat (utile surtout pour les joueurs)
  for (const e of F.fight()?.log || []) if (e.k === 'cap' && e.u === c.uid) add(e.x, e.x, !!e.spell);
  return out;
}

/** Note un sort ou une capacité. uid : auteur proposé (sinon la créature dont c'est le tour). */
export async function capDialog(uid) {
  const f = F.fight();
  if (!f.list.length) { toast('Ajoute d\'abord des créatures au combat'); return false; }
  const first = uid || f.turn;
  const spells = DB.spells.map((x) => nm(x));
  const pick = { x: '', spell: false };
  const isSpell = (x) => spells.some((n) => fold(n) === fold(x));
  const read = (d) => {
    const fd = new FormData(d.querySelector('form'));
    const x = fd.get('x').trim();
    return { u: fd.get('who'), x: cap1(x), spell: x === pick.x ? pick.spell : isSpell(x), to: fd.getAll('to') };
  };
  const r = await modal({
    title: 'Sort ou capacité',
    body: `<label class="field">Qui ? <select name="who">${f.list.map((c) => `<option value="${c.uid}" ${c.uid === first ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field">Quoi ? <input name="x" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Choisis ci-dessous ou écris"></label>
      <div class="chips jr-caps"></div>
      <details class="rule"><summary>Cible (facultatif)</summary><div class="chips">${f.list.filter((c) => !F.isOut(c)).map((c) => `<label class="chip"><input type="checkbox" name="to" value="${c.uid}">${esc(c.name)}</label>`).join('')}</div></details>`,
    buttons: [{ label: 'Noter', primary: true, value: (d) => read(d) }, { label: 'Noter et infliger des dégâts', value: (d) => ({ ...read(d), zone: true }) }, { label: 'Annuler', value: null }],
    onOpen: (d) => {
      const input = d.querySelector('[name=x]');
      const ok = d.querySelectorAll('footer button:not(:last-child)');
      const box = d.querySelector('.jr-caps');
      const draw = () => {
        const c = F.creature(d.querySelector('[name=who]').value);
        const q = fold(input.value.trim());
        const used = (x) => (f.log || []).filter((e) => e.k === 'cap' && e.u === c.uid && fold(e.x) === fold(x)).length;
        const own = capsOf(c);
        let list = own;
        if (q && input.value !== pick.x) {
          list = own.filter((o) => fold(o.x).includes(q));
          list.push(...spells.filter((n) => fold(n).includes(q) && !own.some((o) => fold(o.x) === fold(n))).sort((a, b) => fold(b).startsWith(q) - fold(a).startsWith(q) || a.localeCompare(b, 'fr')).slice(0, 8).map((x) => ({ x, label: x, spell: true })));
        }
        // un sort trouvé par la recherche reste affiché une fois choisi
        else if (q && !own.some((o) => o.x === pick.x)) list = [{ x: pick.x, label: pick.x, spell: pick.spell }, ...own];
        box.innerHTML = list.map((o) => `<button type="button" class="chip ${o.x === input.value ? 'on' : ''}" data-x="${esc(o.x)}" ${o.spell ? 'data-spell' : ''} aria-pressed="${o.x === input.value}">${esc(o.label)}${used(o.x) ? ` <small>déjà ×${used(o.x)}</small>` : ''}</button>`).join('')
          || `<p class="hint">${q ? 'Aucun sort de ce nom : ton texte sera noté tel quel.' : 'Écris le début d\'un sort pour le retrouver, ou un texte libre.'}</p>`;
        for (const b of ok) b.disabled = !input.value.trim();
      };
      draw();
      input.addEventListener('input', draw);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
      d.querySelector('[name=who]').addEventListener('change', () => { if (input.value === pick.x) input.value = ''; pick.x = ''; draw(); });
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-x]');
        if (!b) return;
        const same = input.value === b.dataset.x;
        pick.x = same ? '' : b.dataset.x;
        pick.spell = 'spell' in b.dataset;
        input.value = pick.x;
        draw();
      });
    },
  });
  if (!r?.x) return false;
  F.change(() => F.log({ k: 'cap', u: r.u, x: r.x, ...(r.spell && { spell: 1 }), ...(r.to.length && { to: r.to }) }));
  if (r.zone) await zoneDialog({ by: r.u, to: r.to }); else toast('Noté dans le journal');
  return true;
}
