// Sauvegarde locale (sur l'appareil) des données du MJ : groupe, rencontres préparées, monstres personnalisés, combat en cours.
import { newId } from '../../js/store.js';

const KEY = 'dndmj.v1';
const empty = () => ({ players: [], encounters: [], fight: null, favs: [], recent: [], custom: [], logs: [] });
let data = null;

export function db() {
  if (!data) {
    try { data = { ...empty(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { data = empty(); }
  }
  return data;
}

export function save() { localStorage.setItem(KEY, JSON.stringify(data)); }

export const getPlayer = (id) => db().players.find((p) => p.id === id) || null;
export const getEncounter = (id) => db().encounters.find((e) => e.id === id) || null;

/** Ajoute un joueur, ou met à jour sa fiche (même identifiant). Les notes du MJ sont gardées. Renvoie vrai si c'est une mise à jour. */
export function upsertPlayer(card) {
  const old = getPlayer(card.id);
  const p = { notes: '', ...old, ...card, updatedAt: new Date().toISOString() };
  if (old) Object.assign(old, p); else db().players.push(p);
  db().players.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  save();
  return !!old;
}

export function removePlayer(id) { db().players = db().players.filter((p) => p.id !== id); save(); }

export function saveEncounter(enc) {
  const list = db().encounters;
  const i = list.findIndex((e) => e.id === enc.id);
  if (i >= 0) list[i] = enc; else list.unshift(enc);
  save();
}
export function removeEncounter(id) { db().encounters = db().encounters.filter((e) => e.id !== id); save(); }

export const isFav = (id) => db().favs.includes(id);
/** Ajoute ou retire un monstre des favoris. Renvoie vrai s'il est maintenant favori. */
export function toggleFav(id) {
  const on = !isFav(id);
  db().favs = on ? [...db().favs, id] : db().favs.filter((x) => x !== id);
  save();
  return on;
}
/** Derniers monstres ajoutés à un combat ou à une rencontre, le plus récent d'abord. */
export function addRecent(ids) {
  db().recent = [...new Set([...ids, ...db().recent])].slice(0, 8);
  save();
}

/** Ajoute ou remplace un monstre personnalisé. */
export function saveMonster(m) {
  const i = db().custom.findIndex((x) => x.id === m.id);
  if (i >= 0) db().custom[i] = m; else db().custom.push(m);
  save();
}
/** Supprime un monstre personnalisé, et le retire des rencontres, favoris et récents. */
export function removeMonster(id) {
  const d = db();
  d.custom = d.custom.filter((m) => m.id !== id);
  for (const e of d.encounters) e.monsters = e.monsters.filter((x) => x.id !== id);
  d.favs = d.favs.filter((x) => x !== id);
  d.recent = d.recent.filter((x) => x !== id);
  save();
}

// Saisies en cours (monstre pas encore enregistré), gardées à part : elles ne vont pas dans la sauvegarde.
const DRAFTS = 'dndmj.drafts';
const readDrafts = () => { try { return JSON.parse(localStorage.getItem(DRAFTS)) || {}; } catch { return {}; } };
export const drafts = {
  get: (key) => readDrafts()[key] || null,
  set(key, value) {
    const all = readDrafts();
    if (value) all[key] = value; else delete all[key];
    try { localStorage.setItem(DRAFTS, JSON.stringify(all)); } catch { /* stockage plein : pas de brouillon */ }
  },
};

export function exportAll() {
  return JSON.stringify({ app: 'dnd-mj', version: 1, exportedAt: new Date().toISOString(), data: db() }, null, 2);
}

/** Lit une sauvegarde de l'app MJ (sans l'appliquer). Lève une erreur si le fichier n'en est pas une. */
export function readBackup(text) {
  const f = JSON.parse(text);
  if (f?.app !== 'dnd-mj' || !Array.isArray(f.data?.players) || !Array.isArray(f.data?.encounters)) throw new Error('Fichier non reconnu');
  const d = { ...empty(), ...f.data };
  if (!Array.isArray(d.custom)) d.custom = [];
  if (!Array.isArray(d.logs)) d.logs = [];
  return d;
}
export function restoreAll(d) { data = d; save(); }

export { newId };
