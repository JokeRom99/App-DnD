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
/** Applique un changement au combat, l'enregistre, et permet de l'annuler. Des changements rapprochés de même `key` s'annulent d'un coup. */
export function change(fn, key = null) {
  const now = Date.now();
  if (!key || key !== lastKey || now - lastAt > 1500 || !past.length) past.push(JSON.stringify(fight()));
  lastKey = key;
  lastAt = now;
  if (past.length > 30) past.shift();
  const r = fn(fight());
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
  const f = { id: newId(), name, round: 1, turn: null, moved: false, list, notes, startedAt: new Date().toISOString() };
  sortList(f);
  f.turn = f.list[0]?.uid || null;
  db().fight = f;
  save();
}

/** Fin du combat : les PV des joueurs sont reportés sur leur fiche du groupe. */
export function endFight() {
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

/** Dégâts (PV temporaires d'abord). Renvoie le DD du jet de concentration à faire, 'lost' si elle est rompue d'office, sinon null. */
export function damage(c, n) {
  if (n <= 0) return null;
  const t = Math.min(c.temp, n);
  c.temp -= t;
  c.hp = Math.max(0, c.hp - (n - t));
  if (!c.conc) return null;
  if (c.hp === 0) { c.conc = false; return 'lost'; }
  return Math.max(10, Math.floor(n / 2));
}
export function heal(c, n) { c.hp = Math.min(c.max, c.hp + n); }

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
