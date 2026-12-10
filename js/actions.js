// Classement des capacités, sorts et attaques par type d'action (action, action bonus, réaction, passif).
import { nm, spellById } from './data.js';
import { itemLabel, itemActive } from './items.js';
import * as R from './rules.js';

// Armes du SRD 5.1 : [id, nom anglais, nom français, dégâts, type, catégorie, distance ?, propriétés]
const W = [
  ['club', 'Club', 'Gourdin', '1d4', 'c', 's', 0, 'légère'],
  ['dagger', 'Dagger', 'Dague', '1d4', 'p', 's', 0, 'finesse, légère, lancer (6/18 m)'],
  ['greatclub', 'Greatclub', 'Massue', '1d8', 'c', 's', 0, 'à deux mains'],
  ['handaxe', 'Handaxe', 'Hachette', '1d6', 't', 's', 0, 'légère, lancer (6/18 m)'],
  ['javelin', 'Javelin', 'Javeline', '1d6', 'p', 's', 0, 'lancer (9/36 m)'],
  ['light-hammer', 'Light hammer', 'Marteau léger', '1d4', 'c', 's', 0, 'légère, lancer (6/18 m)'],
  ['mace', 'Mace', "Masse d'armes", '1d6', 'c', 's', 0, ''],
  ['quarterstaff', 'Quarterstaff', 'Bâton', '1d6', 'c', 's', 0, 'polyvalente (1d8)'],
  ['sickle', 'Sickle', 'Serpe', '1d4', 't', 's', 0, 'légère'],
  ['spear', 'Spear', 'Lance', '1d6', 'p', 's', 0, 'lancer (6/18 m), polyvalente (1d8)'],
  ['light-crossbow', 'Light crossbow', 'Arbalète légère', '1d8', 'p', 's', 1, 'munitions (24/96 m), chargement, à deux mains'],
  ['dart', 'Dart', 'Fléchette', '1d4', 'p', 's', 1, 'finesse, lancer (6/18 m)'],
  ['shortbow', 'Shortbow', 'Arc court', '1d6', 'p', 's', 1, 'munitions (24/96 m), à deux mains'],
  ['sling', 'Sling', 'Fronde', '1d4', 'c', 's', 1, 'munitions (9/36 m)'],
  ['battleaxe', 'Battleaxe', "Hache d'armes", '1d8', 't', 'm', 0, 'polyvalente (1d10)'],
  ['flail', 'Flail', 'Fléau', '1d8', 'c', 'm', 0, ''],
  ['glaive', 'Glaive', 'Coutille', '1d10', 't', 'm', 0, 'lourde, allonge, à deux mains'],
  ['greataxe', 'Greataxe', 'Hache à deux mains', '1d12', 't', 'm', 0, 'lourde, à deux mains'],
  ['greatsword', 'Greatsword', 'Épée à deux mains', '2d6', 't', 'm', 0, 'lourde, à deux mains'],
  ['halberd', 'Halberd', 'Hallebarde', '1d10', 't', 'm', 0, 'lourde, allonge, à deux mains'],
  ['lance', 'Lance', "Lance d'arçon", '1d12', 'p', 'm', 0, 'allonge, spéciale'],
  ['longsword', 'Longsword', 'Épée longue', '1d8', 't', 'm', 0, 'polyvalente (1d10)'],
  ['maul', 'Maul', "Maillet d'armes", '2d6', 'c', 'm', 0, 'lourde, à deux mains'],
  ['morningstar', 'Morningstar', 'Morgenstern', '1d8', 'p', 'm', 0, ''],
  ['pike', 'Pike', 'Pique', '1d10', 'p', 'm', 0, 'lourde, allonge, à deux mains'],
  ['rapier', 'Rapier', 'Rapière', '1d8', 'p', 'm', 0, 'finesse'],
  ['scimitar', 'Scimitar', 'Cimeterre', '1d6', 't', 'm', 0, 'finesse, légère'],
  ['shortsword', 'Shortsword', 'Épée courte', '1d6', 'p', 'm', 0, 'finesse, légère'],
  ['trident', 'Trident', 'Trident', '1d6', 'p', 'm', 0, 'lancer (6/18 m), polyvalente (1d8)'],
  ['war-pick', 'War pick', 'Pic de guerre', '1d8', 'p', 'm', 0, ''],
  ['warhammer', 'Warhammer', 'Marteau de guerre', '1d8', 'c', 'm', 0, 'polyvalente (1d10)'],
  ['whip', 'Whip', 'Fouet', '1d4', 't', 'm', 0, 'finesse, allonge'],
  ['blowgun', 'Blowgun', 'Sarbacane', '1', 'p', 'm', 1, 'munitions (7,5/30 m), chargement'],
  ['hand-crossbow', 'Hand crossbow', 'Arbalète de poing', '1d6', 'p', 'm', 1, 'munitions (9/36 m), légère, chargement'],
  ['heavy-crossbow', 'Heavy crossbow', 'Arbalète lourde', '1d10', 'p', 'm', 1, 'munitions (30/120 m), lourde, chargement, à deux mains'],
  ['longbow', 'Longbow', 'Arc long', '1d8', 'p', 'm', 1, 'munitions (45/180 m), lourde, à deux mains'],
].map(([id, en, fr, dmg, type, cat, ranged, props]) => ({ id, en, fr, dmg, type, cat, ranged: !!ranged, props }));
const TYPE = { c: 'contondant', p: 'perforant', t: 'tranchant' };

const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nameRe = (n) => new RegExp(`(^|[^a-z])${fold(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, 's?[ -]')}(e?s)?(?![a-z])`);

/** Armes repérées dans l'équipement (texte libre, en anglais ou en français). */
export function weaponsOf(ch) {
  let text = fold(ch.inventory || '');
  const found = [];
  // Les noms les plus longs d'abord (« arbalète légère » avant « lance »…)
  const names = W.flatMap((w) => [[w.en, w], [w.fr, w]]).sort((a, b) => b[0].length - a[0].length);
  for (const [n, w] of names) {
    const re = nameRe(n);
    if (re.test(text)) {
      if (!found.includes(w)) found.push(w);
      text = text.replace(new RegExp(re.source, 'g'), ' ');
    }
  }
  return found;
}

function proficient(ch, w) {
  const profs = fold([...(R.cls(ch).proficiencies || []), ch.otherProfs || ''].join(', '));
  if (profs.includes(w.cat === 's' ? 'simple weapons' : 'martial weapons')) return true;
  if (/armes (courantes|simples)/.test(profs) && w.cat === 's') return true;
  if (/armes de guerre/.test(profs) && w.cat === 'm') return true;
  if (w.id === 'light-crossbow' && profs.includes('crossbows, light')) return true;
  return [w.en, w.fr].some((n) => nameRe(n).test(profs));
}

export function weaponAttack(ch, w, bonus = 0) {
  const str = R.abilityMod(ch, 'str');
  const dex = R.abilityMod(ch, 'dex');
  const finesse = w.props.includes('finesse');
  const m = w.ranged ? dex : finesse ? Math.max(str, dex) : str;
  const prof = proficient(ch, w);
  const hit = m + (prof ? R.profBonus(ch) : 0) + bonus;
  const d = m + bonus;
  const dmg = w.dmg === '1' ? `${Math.max(1, 1 + d)}` : `${w.dmg}${d ? (d > 0 ? `+${d}` : d) : ''}`;
  return { hit, dmg: `${dmg} ${TYPE[w.type]}`, prof };
}

// Repérage du type d'action dans un texte de règle (anglais du SRD ou français de la bibliothèque).
// On cherche la façon dont on UTILISE la capacité (« as a bonus action », « utiliser une action bonus »…),
// pas une simple mention (« en plus de ton action et d'une éventuelle action bonus »).
const BONUS = /\b(as a|use a|use your|using a|spend a|take a|with a|on a|by using a) bonus action\b|\b(par|en|avec|au prix d')\s?une action bonus\b|utilis(?:er|ez|ant) (?:une|votre|ton|son) action bonus/i;
const REACTION = /\b(use (?:your|its|a) reaction|as a reaction|using your reaction|take a reaction)\b|\b(utiliser|utilisez|utilisant) (?:sa|votre|ta) réaction|par une réaction|en réaction/i;
const ACTION = /\b(as an action|use (?:your|an|its) action|take the attack action|attack action)\b|par une action|utilis(?:er|ez|ant) (?:une|votre|ton|son) action|au prix d'une action|l'action attaquer|en prononçant le mot de commande|prononcer (?:son|le) mot de commande/i;
// Capacités du SRD dont le texte trompe le repérage automatique.
const OVERRIDE = { 'action-surge': 'action', 'extra-attack': 'action', 'sneak-attack': 'action', 'martial-arts': 'bonus', 'reckless-attack': 'action', 'quivering-palm': 'action', 'hide-in-plain-sight': 'passive' };
export function kindOf(text, id) {
  if (id && OVERRIDE[id]) return OVERRIDE[id];
  if (id && id.startsWith('wild-shape')) return 'action'; // action (le cercle de la lune la rend bonus)
  const t = Array.isArray(text) ? text.join(' ') : String(text || '');
  if (BONUS.test(t)) return 'bonus';
  if (REACTION.test(t)) return 'reaction';
  if (ACTION.test(t)) return 'action';
  return 'passive';
}

/** Type d'action d'un sort, d'après son temps d'incantation (anglais ou français). */
export function spellKind(s) {
  const t = fold(String(s.time || ''));
  if (t.includes('bonus')) return 'bonus';
  if (t.includes('reaction')) return 'reaction';
  if (/^1 action/.test(t)) return 'action';
  return 'passive';
}

/** Sorts de la fiche (bibliothèque comprise). Pour les lanceurs qui préparent, `unprepared` signale
 *  les sorts ajoutés mais non préparés : ils restent listés, à la suite des sorts préparés. */
export function usableSpells(ch) {
  if (!R.isCaster(ch)) return [];
  const prepares = R.PREPARES.includes(ch.classId);
  return ch.spells.known.map((id) => spellById(id, ch)).filter(Boolean)
    .map((s) => ({ s, unprepared: prepares && s.level > 0 && !ch.spells.prepared.includes(s.id) }))
    .sort((a, b) => a.unprepared - b.unprepared || a.s.level - b.s.level || nm(a.s).localeCompare(nm(b.s), 'fr'));
}

const SAVE_AB = {
  strength: 'FOR', dexterity: 'DEX', constitution: 'CON', intelligence: 'INT', wisdom: 'SAG', charisma: 'CHA',
  force: 'FOR', dexterite: 'DEX', sagesse: 'SAG', charisme: 'CHA',
};
/** Ce que demande un sort : attaque de sort, ou jet de sauvegarde imposé à la cible. */
export function spellStat(s, attack, dc) {
  const d = (s.desc || []).join(' ');
  const f = fold(d);
  if (/\b(ranged|melee) spell attack\b|make a spell attack|spell attack against/i.test(d)
    || /attaque (?:de sort|avec un sort) (?:au corps a corps|a distance)|attaque (?:au corps a corps|a distance) (?:avec un|de) sort|jet d'attaque (?:de sort|avec un sort)/.test(f)) return `Attaque ${attack >= 0 ? '+' : ''}${attack}`;
  const m = d.match(/(?:must (?:make|succeed on)|makes?|succeed on) an? (strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw/i)
    || f.match(/jet de sauvegarde de (force|dexterite|constitution|intelligence|sagesse|charisme)/);
  return m ? `JS ${SAVE_AB[m[1].toLowerCase()]} DD ${dc}` : '';
}

/** Armes magiques équipées, rattachées à une arme du SRD quand le nom le permet (« Épée longue +1 »). */
export function magicWeapons(ch) {
  return (ch.items || []).filter((it) => itemActive(it) && it.category === 'weapon').map((it) => {
    const label = fold(`${it.label || ''} ${it.subtype || ''} ${it.name}`);
    const names = W.flatMap((w) => [[w.en, w], [w.fr, w]]).sort((a, b) => b[0].length - a[0].length);
    const hit = names.find(([n]) => nameRe(n).test(label));
    const bonus = it.effects?.bonusTo === 'attack' ? (it.bonus || 0) : 0;
    return { it, name: itemLabel(it), w: hit ? hit[1] : null, bonus };
  });
}

/** Type d'action d'un objet magique : potion = action ; sinon d'après sa description. */
export function itemKind(it) {
  if (it.category === 'potion' || it.category === 'scroll') return 'action';
  return kindOf(it.desc);
}

export const BASIC_ACTIONS = [
  ['Attaquer', 'Une attaque au corps à corps ou à distance (plus avec Attaque supplémentaire).'],
  ['Lancer un sort', "Lancer un sort dont le temps d'incantation est d'une action."],
  ['Foncer', 'Gagner un déplacement supplémentaire égal à ta vitesse pour ce tour.'],
  ['Se désengager', "Ton déplacement ne provoque pas d'attaque d'opportunité pour le reste du tour."],
  ['Esquiver', "Jusqu'à ton prochain tour, les attaques contre toi ont un désavantage (si tu vois l'attaquant) et tes jets de sauvegarde de Dextérité ont un avantage."],
  ['Aider', "Donner l'avantage à un allié pour un test ou sa prochaine attaque contre une créature à 1,50 m de toi."],
  ['Se cacher', 'Faire un test de Dextérité (Discrétion) pour te cacher.'],
  ['Se tenir prêt', 'Préparer une action qui se déclenchera en réaction à une circonstance que tu définis.'],
  ['Chercher', 'Faire un test de Sagesse (Perception) ou d\'Intelligence (Investigation) pour trouver quelque chose.'],
  ['Utiliser un objet', 'Utiliser un objet qui demande une action (potion, levier…).'],
];

