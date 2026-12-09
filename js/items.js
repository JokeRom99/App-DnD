// Objets magiques : catégories, raretés, harmonisation et effets appliqués à la fiche.
import { DB } from './data.js';

export const CATEGORIES = {
  wondrous: 'Objet merveilleux', ring: 'Anneau', weapon: 'Arme', armor: 'Armure', potion: 'Potion',
  wand: 'Baguette', staff: 'Bâton', rod: 'Sceptre', scroll: 'Parchemin',
};
export const RARITIES = ['commun', 'peu commun', 'rare', 'très rare', 'légendaire', 'artéfact', 'variable'];
export const RARITY_LABELS = ['Commun', 'Peu commun', 'Rare', 'Très rare', 'Légendaire', 'Artéfact', 'Variable'];
export const MAX_ATTUNED = 3;

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const CLASS_WORDS = {
  barbare: 'barbarian', barde: 'bard', clerc: 'cleric', druide: 'druid', ensorceleur: 'sorcerer', guerrier: 'fighter',
  magicien: 'wizard', moine: 'monk', occultiste: 'warlock', paladin: 'paladin', rodeur: 'ranger', roublard: 'rogue',
};

/** Rang de rareté (0 = commun) ; -1 si inconnu. */
export function rarityRank(item) {
  const r = fold(item.rarity);
  return RARITIES.map(fold).findIndex((x) => r === x || r.startsWith(`${x} `));
}

/** L'objet peut-il être harmonisé par ce personnage ? (restriction « par un magicien », « par un lanceur de sorts »…) */
export function canAttune(ch, item) {
  if (!item.attunement) return false;
  const by = fold(item.attunementBy);
  if (!by) return true;
  if (by.includes('lanceur de sorts')) return !!DB.classById[ch.classId]?.spellAbility;
  const classes = Object.entries(CLASS_WORDS).filter(([w]) => by.includes(w)).map(([, id]) => id);
  return !classes.length || classes.includes(ch.classId);
}

/** Nom affiché d'un objet porté : « Épée longue +2 » pour un objet à bonus au choix. */
export function itemLabel(it) {
  if (!it.bonus) return it.name;
  const base = it.label || it.name.replace(/\s*\+1, \+2 ou \+3\s*$/, '');
  return `${base} +${it.bonus}`;
}

/** Objet dont les effets s'appliquent : équipé, et harmonisé s'il le faut. */
export function itemActive(it) {
  return !!it.equipped && (!it.attunement || !!it.attuned);
}

/** Bonus des objets actifs : CA, sauvegardes, initiative, attaque de sort, valeurs imposées. */
export function itemBonuses(ch) {
  const out = { ac: 0, saves: 0, checks: 0, init: 0, spellAttack: 0, set: {} };
  for (const it of ch.items || []) {
    if (!itemActive(it)) continue;
    const e = it.effects || {};
    const noArmor = ch.ac == null;
    if (e.ac && (!e.acIf || noArmor)) out.ac += Number(e.ac) || 0;
    if (e.saves) out.saves += Number(e.saves) || 0;
    if (e.initiative) out.init += Number(e.initiative) || 0;
    if (e.checks) out.checks += Number(e.checks) || 0;
    if (it.bonus && e.bonusTo === 'ac') out.ac += it.bonus;
    if (it.bonus && e.bonusTo === 'spellAttack') out.spellAttack += it.bonus;
    for (const [a, v] of Object.entries(e.setAbility || {})) out.set[a] = Math.max(out.set[a] || 0, Number(v) || 0);
  }
  return out;
}

/** Courte description des effets calculés, pour la fiche. */
export function effectText(it) {
  const e = it.effects || {};
  const parts = [];
  if (e.ac) parts.push(`+${e.ac} CA${e.acIf ? ` (${e.acIf})` : ''}`);
  if (e.saves) parts.push(`+${e.saves} sauvegardes`);
  if (e.initiative) parts.push(Number(e.initiative) ? `+${e.initiative} initiative` : 'avantage à l\'initiative');
  if (e.checks) parts.push(`+${e.checks} tests de caractéristique`);
  if (it.bonus && e.bonusTo === 'ac') parts.push(`+${it.bonus} CA`);
  if (it.bonus && e.bonusTo === 'attack') parts.push(`+${it.bonus} attaque et dégâts`);
  if (it.bonus && e.bonusTo === 'spellAttack') parts.push(`+${it.bonus} attaques de sort`);
  for (const [a, v] of Object.entries(e.setAbility || {})) parts.push(`${DB.abilityById[a]?.abbr || a} ${v}`);
  return parts.join(' · ');
}
