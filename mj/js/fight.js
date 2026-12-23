// Règles du combat : ordre d'initiative, tours, dégâts, états, concentration. Aucune interface ici.
import { db, save, newId, getPlayer } from './store.js';
import { monster, conSaveOf } from './monsters.js';

export const mod = (s) => Math.floor((s - 10) / 2);
export const d20 = () => 1 + Math.floor(Math.random() * 20);

/** Lance une formule simple (« 17d12+85 »). */
export function roll(formula) {
  let total = 0;
  for (const [, sign, n, d] of String(formula).replace(/\s/g, '').matchAll(/([+-]?)(\d+)(?:d(\d+))?/g)) {
    let v = Number(n);
    if (d) { v = 0; for (let i = 0; i < Number(n); i++) v += 1 + Math.floor(Math.random() * Number(d)); }
    total += sign === '-' ? -v : v;
  }
  return total;
}

export const fight = () => db().fight;
export const creature = (uid) => fight()?.list.find((c) => c.uid === uid) || null;
/** Ce personnage dans le combat en cours, ou null : pendant un combat, ses PV à jour sont là. */
export const inFight = (p) => fight()?.list.find((c) => c.kind === 'pc' && c.ref === p.id) || null;
export const isOut = (c) => c.kind !== 'pc' && c.hp <= 0;

// Annulation : les derniers états du combat, tant que l'app reste ouverte.
const past = [];
export const canUndo = () => past.length > 0;
export const clearUndo = () => { past.length = 0; };
let lastKey = null;
let lastAt = 0;
// --- Journal : une ligne par événement, rangée avec le combat (« Annuler » la retire donc aussi) ---
const MAX_LOG = 600;
const touched = new Set(); // créatures dont les PV viennent d'être notés
/** Ajoute une ligne au journal. e : { k: genre, u: créature, by: auteur, … } ; r et t : round et créature dont c'est le tour. */
export function log(e) {
  const f = fight();
  if (!f) return;
  f.log ??= [];
  f.log.push({ r: f.round, t: f.turn, ...e });
  if (f.log.length > MAX_LOG) f.log.shift();
}
/** Auteur probable : la créature dont c'est le tour, sauf si c'est elle qui les subit ; pour des soins, si elle est du même camp. */
function author(c, ally) {
  const cur = creature(fight()?.turn);
  if (!cur) return null;
  if (cur === c) return ally ? c.uid : null;
  return !ally || cur.kind === c.kind || cur.kind === 'x' || c.kind === 'x' ? cur.uid : null;
}
function logHp(c, k, n, real, { tap, by = author(c, k === 'heal'), why, type } = {}) {
  const f = fight();
  if (!f?.list.includes(c)) return;
  touched.add(c.uid);
  const last = f.log?.[f.log.length - 1];
  // des appuis répétés sur − et + ne font qu'une ligne, avec le total
  if (tap && last?.at && last.u === c.uid && last.t === f.turn && last.r === f.round && Date.now() - last.at < 8000) {
    const sum = (last.k === 'dmg' ? -last.n : last.n) + (k === 'dmg' ? -n : n);
    f.log.pop();
    if (!sum) return;
    if ((sum < 0) === (last.k === 'dmg')) { log({ ...last, n: Math.abs(sum), at: Date.now() }); return; }
    log({ k: sum < 0 ? 'dmg' : 'heal', u: c.uid, n: Math.abs(sum), by: author(c, sum > 0), at: Date.now() });
    return;
  }
  log({ k, u: c.uid, n, by, ...(why && { why }), ...(type && { ty: type }), ...(real < n && { real }), ...(tap && { at: Date.now() }) });
}
const naming = (f) => { f.names ??= {}; for (const c of f.list) f.names[c.uid] = [c.name, c.kind]; };
/** Compare le combat avant et après un changement, et note ce qui n'a pas encore de ligne. */
function track(b, f) {
  const at = { r: b.round, t: b.turn };
  const old = Object.fromEntries(b.list.map((c) => [c.uid, c]));
  f.names ??= Object.fromEntries(b.list.map((c) => [c.uid, [c.name, c.kind]]));
  naming(f);
  const key = (k) => k.id || k.name;
  for (const c of f.list) {
    const o = old[c.uid];
    if (!o) continue;
    if (o.hp !== c.hp && !touched.has(c.uid)) log({ ...at, k: 'set', u: c.uid, a: o.hp, b: c.hp });
    if (c.temp > o.temp) log({ ...at, k: 'temp', u: c.uid, n: c.temp });
    if (o.hp > 0 && c.hp <= 0) log({ ...at, k: 'down', u: c.uid });
    if (o.hp <= 0 && c.hp > 0) log({ ...at, k: 'up', u: c.uid });
    for (const k of o.conds) if (!c.conds.some((x) => key(x) === key(k))) log({ ...at, k: 'uncond', u: c.uid, x: k.name, ...(b.turn !== f.turn || b.round !== f.round ? { end: 1 } : {}) });
    for (const k of c.conds) if (!o.conds.some((x) => key(x) === key(k))) log({ ...at, k: 'cond', u: c.uid, x: k.name, ...(k.rounds && { n: k.rounds }) });
    if (!o.conc !== !c.conc) log({ ...at, k: c.conc ? 'conc' : 'unconc', u: c.uid });
  }
  const added = f.list.filter((c) => !old[c.uid]).map((c) => c.uid);
  const gone = b.list.filter((c) => !f.list.some((x) => x.uid === c.uid)).map((c) => c.uid);
  if (added.length) log({ ...at, k: 'add', us: added });
  if (gone.length) log({ ...at, k: 'del', us: gone });
}

/** Applique un changement au combat, l'enregistre, et permet de l'annuler. Des changements rapprochés de même `key` s'annulent d'un coup. */
export function change(fn, key = null) {
  const now = Date.now();
  const before = JSON.stringify(fight());
  touched.clear();
  if (!key || key !== lastKey || now - lastAt > 1500 || !past.length) past.push(before);
  lastKey = key;
  lastAt = now;
  if (past.length > 30) past.shift();
  const r = fn(fight());
  if (fight()) track(JSON.parse(before), fight());
  save();
  return r;
}
export function undo() {
  if (!past.length) return false;
  lastKey = null;
  db().fight = JSON.parse(past.pop());
  save();
  return true;
}

// Une initiative pas encore saisie vaut null : la créature attend en fin de liste.
const rank = (c) => c.init ?? -1000;
function sortList(f) {
  f.list.sort((a, b) => rank(b) - rank(a) || b.dex - a.dex || (a.kind === 'pc' ? 0 : 1) - (b.kind === 'pc' ? 0 : 1) || a.name.localeCompare(b.name, 'fr', { numeric: true }));
}

export function fromPlayer(p, init) {
  return { uid: newId(), kind: 'pc', ref: p.id, name: p.name, init, dex: p.ab?.[1] ?? 10, ac: p.ac, hp: Math.min(p.hp ?? p.max, p.max), max: p.max, temp: 0, conds: [], conc: false, note: '' };
}

/** Crée `n` monstres. opts : { rollHp, roll (l'app lance l'initiative), shared (un seul jet pour tous), inits (valeurs saisies, null : à compléter) }. `list` sert à continuer la numérotation. */
export function fromMonster(id, n, opts = {}, list = []) {
  const m = monster(id);
  if (!m) return [];
  const bonus = mod(m.ab[1]);
  const common = d20() + bonus;
  const init = (i) => (opts.roll ? (opts.shared === false ? d20() + bonus : common) : opts.inits?.[i] ?? null);
  const same = list.filter((c) => c.ref === id);
  // le premier du nom reçoit un numéro dès qu'il n'est plus seul
  if (same.length === 1 && same[0].name === m.fr) same[0].name = `${m.fr} 1`;
  const last = Math.max(0, ...same.map((c) => Number(c.name.match(/ (\d+)$/)?.[1]) || 0));
  return Array.from({ length: n }, (_, i) => {
    const hp = opts.rollHp && m.hd ? Math.max(1, roll(m.hd)) : m.hp;
    return { uid: newId(), kind: 'm', ref: id, name: n + same.length > 1 ? `${m.fr} ${last + i + 1}` : m.fr,
      init: init(i), dex: m.ab[1], ac: m.ac, hp, max: hp, temp: 0, conds: [], conc: false, note: '' };
  });
}

export function fromCustom({ name, ac, hp, init }) {
  return { uid: newId(), kind: 'x', ref: null, name, init, dex: 10, ac, hp, max: hp, temp: 0, conds: [], conc: false, note: '' };
}

export function startFight(name, list, notes = '') {
  past.length = 0;
  const f = { id: newId(), name, round: 1, turn: null, moved: false, list, notes, log: [], startedAt: new Date().toISOString() };
  naming(f);
  sortList(f);
  f.turn = f.list[0]?.uid || null;
  db().fight = f;
  save();
}

/** Fin du combat : les PV des joueurs sont reportés sur leur fiche du groupe, et le journal est gardé (les cinq derniers combats). */
export function endFight() {
  const f = fight();
  if (f?.log?.length) db().logs = [{ id: f.id, name: f.name, round: f.round, xp: wonXp(f), endedAt: new Date().toISOString(), log: f.log, names: f.names }, ...db().logs].slice(0, 5);
  for (const c of fight()?.list || []) {
    const p = c.kind === 'pc' && getPlayer(c.ref);
    if (p) p.hp = c.hp;
  }
  past.length = 0;
  db().fight = null;
  save();
}

export function addCreatures(f, list) {
  f.list.push(...list);
  sortList(f);
  if (!f.turn || f.moved === false) f.turn = f.list[0]?.uid || null;
}

export function setInit(f, c, init) {
  c.init = init;
  sortList(f);
  // personne n'a encore joué : c'est toujours au premier de la liste
  if (f.moved === false) f.turn = f.list[0].uid;
}

const xpOf = (c) => (c.kind === 'm' && isOut(c) ? monster(c.ref)?.xp || 0 : 0);
/** PX des monstres vaincus, y compris ceux déjà retirés de la liste. */
export const wonXp = (f) => (f.xp || 0) + f.list.reduce((n, c) => n + xpOf(c), 0);

export function removeCreature(f, uid) {
  const gone = f.list.find((c) => c.uid === uid);
  if (gone) f.xp = (f.xp || 0) + xpOf(gone);
  if (f.turn === uid) {
    const i = f.list.findIndex((c) => c.uid === uid);
    const order = [...f.list.slice(i + 1), ...f.list.slice(0, i)];
    const next = order.find((c) => !isOut(c)) || order[0];
    if (next && f.list.indexOf(next) < i) f.round += 1;
    f.turn = next?.uid || null;
  }
  f.list = f.list.filter((c) => c.uid !== uid);
}

/**
 * Passe au tour suivant. La durée des états baisse à la fin du tour de la créature qui les subit ;
 * un état posé pendant son propre tour ne compte pas ce tour-là. Renvoie les états qui prennent fin : ["Gobelin 1 : aveuglé"].
 */
export function nextTurn(f) {
  if (!f.list.length) return [];
  f.moved = true;
  const ended = [];
  const i = f.list.findIndex((c) => c.uid === f.turn);
  const cur = f.list[i];
  if (cur) {
    cur.conds = cur.conds.filter((k) => {
      if (!k.rounds) return true;
      if (k.fresh) { delete k.fresh; return true; }
      k.rounds -= 1;
      if (k.rounds > 0) return true;
      ended.push(`${cur.name} : ${k.name}`);
      return false;
    });
  }
  for (let step = 1; step <= f.list.length; step++) {
    const j = (i + step) % f.list.length;
    if (j === 0) f.round += 1;
    if (!isOut(f.list[j])) { f.turn = f.list[j].uid; break; }
  }
  return ended;
}

/** Dégâts (PV temporaires d'abord). Renvoie le DD du jet de concentration à faire, 'lost' si elle est rompue d'office, sinon null.
 * opt : { tap (appui sur −), by (auteur), why (jet réussi, résistance…), type (code de zone.js) }. */
export function damage(c, n, opt) {
  if (n <= 0) { if (opt?.why) logHp(c, 'dmg', 0, 0, opt); return null; }
  logHp(c, 'dmg', n, Math.min(n, c.hp + c.temp), opt);
  const t = Math.min(c.temp, n);
  c.temp -= t;
  c.hp = Math.max(0, c.hp - (n - t));
  if (!c.conc) return null;
  if (c.hp === 0) { c.conc = false; return 'lost'; }
  return Math.max(10, Math.floor(n / 2));
}
export function heal(c, n, opt) {
  const real = Math.min(c.max - c.hp, n);
  if (real > 0) logHp(c, 'heal', real, real, opt);
  c.hp = Math.min(c.max, c.hp + n);
}

/** Pose un état (ou remplace sa durée). `rounds` : 0 = sans durée. */
export function addCond(f, c, k) {
  c.conds = c.conds.filter((x) => (k.id ? x.id !== k.id : x.name !== k.name));
  c.conds.push({ ...k, ...(k.rounds && f.turn === c.uid ? { fresh: true } : {}) });
  // Neutralisé, paralysé, pétrifié, étourdi, inconscient : la concentration est rompue
  if (c.conc && ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].includes(k.id)) { c.conc = false; return 'lost'; }
  return null;
}

/** Change la durée d'un état déjà posé (0 = sans durée). */
export function setRounds(f, c, k, rounds) {
  k.rounds = rounds;
  if (rounds && f.turn === c.uid) k.fresh = true; else delete k.fresh;
}

/** Bonus au jet de sauvegarde de Constitution. */
export function conSave(c) {
  if (c.kind === 'pc') return getPlayer(c.ref)?.saves?.[2] ?? null;
  const m = monster(c.ref);
  return m ? conSaveOf(m) : 0;
}
