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
  addRaceChoices();
  return DB;
}

/** Choix proposés à la création pour certaines races du SRD. */
function addRaceChoices() {
  const line = 'ligne de 1,50 × 9 m (JdS de Dex)';
  const cone = (save) => `cône de 4,50 m (JdS de ${save})`;
  const dragons = [
    ['Blanc', 'froid', cone('Con')], ['Bleu', 'foudre', line], ['Noir', 'acide', line], ['Rouge', 'feu', cone('Dex')],
    ['Vert', 'poison', cone('Con')], ['Airain', 'feu', line], ['Argent', 'froid', cone('Con')], ['Bronze', 'foudre', line],
    ['Cuivre', 'acide', line], ['Or', 'feu', cone('Dex')],
  ];
  if (DB.raceById.dragonborn) {
    DB.raceById.dragonborn.choices = [{
      name: 'Ascendance draconique',
      options: dragons.map(([n, dmg, area]) => ({ name: n, desc: `Dégâts de ${dmg} : souffle en ${area}, résistance aux dégâts de ${dmg}.` })),
    }];
  }
  if (DB.raceById.dwarf) {
    DB.raceById.dwarf.choices = [{
      name: "Maîtrise d'outils",
      options: ['Outils de forgeron', 'Matériel de brasseur', 'Outils de maçon'].map((n) => ({ name: n, desc: `Vous maîtrisez : ${n.toLowerCase()}.` })),
    }];
  }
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
