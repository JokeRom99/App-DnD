// Chargement des données de règles (SRD 5.1) et fonctions d'accès.
import { settings } from './store.js';

export let DB = null;

export async function loadData() {
  const res = await fetch('data/srd-2014.json');
  DB = await res.json();
  DB.classById = Object.fromEntries(DB.classes.map((c) => [c.id, c]));
  DB.raceById = Object.fromEntries(DB.races.map((r) => [r.id, r]));
  DB.backgroundById = Object.fromEntries(DB.backgrounds.map((b) => [b.id, b]));
  DB.skillById = Object.fromEntries(DB.skills.map((s) => [s.id, s]));
  DB.spellById = Object.fromEntries(DB.spells.map((s) => [s.id, s]));
  DB.conditionById = Object.fromEntries(DB.conditions.map((c) => [c.id, c]));
  DB.abilityById = Object.fromEntries(DB.abilities.map((a) => [a.id, a]));
  return DB;
}

/** Nom d'un élément selon la langue choisie (français si disponible). */
export function nm(item) {
  if (!item) return '';
  if (settings().lang === 'en') return item.en;
  return item.fr || item.en;
}

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export function abbr(id) { return DB.abilityById[id]?.abbr ?? id.toUpperCase(); }
export function abilityName(id) { return nm(DB.abilityById[id]); }

/** Lien « plus d'infos » vers AideDD pour un sort (à partir du nom anglais). */
export function spellLink(spell) {
  return `https://www.aidedd.org/dnd/sorts.php?vo=${encodeURIComponent(spell.id)}`;
}
