// Sorts accordés par la race ou la sous-classe (SRD 5.1) : ajoutés tout seuls à la liste de sorts.
import { DB, nm, spellById, spellList } from './data.js';
import * as R from './rules.js';

// [niveau de classe, sorts] — sorts de domaine, de serment et de cercle : toujours préparés
const SUBCLASS = {
  life: { src: 'Domaine de la Vie', list: [[1, ['bless', 'cure-wounds']], [3, ['lesser-restoration', 'spiritual-weapon']], [5, ['beacon-of-hope', 'revivify']], [7, ['death-ward', 'guardian-of-faith']], [9, ['mass-cure-wounds', 'raise-dead']]] },
  devotion: { src: 'Serment de dévotion', list: [[3, ['protection-from-evil-and-good', 'sanctuary']], [5, ['lesser-restoration', 'zone-of-truth']], [9, ['beacon-of-hope', 'dispel-magic']], [13, ['freedom-of-movement', 'guardian-of-faith']], [17, ['commune', 'flame-strike']]] },
};
const LAND = {
  arctic: { 3: ['hold-person', 'spike-growth'], 5: ['sleet-storm', 'slow'], 7: ['freedom-of-movement', 'ice-storm'], 9: ['commune-with-nature', 'cone-of-cold'] },
  coast: { 3: ['mirror-image', 'misty-step'], 5: ['water-breathing', 'water-walk'], 7: ['control-water', 'freedom-of-movement'], 9: ['conjure-elemental', 'scrying'] },
  desert: { 3: ['blur', 'silence'], 5: ['create-food-and-water', 'protection-from-energy'], 7: ['blight', 'hallucinatory-terrain'], 9: ['insect-plague', 'wall-of-stone'] },
  forest: { 3: ['barkskin', 'spider-climb'], 5: ['call-lightning', 'plant-growth'], 7: ['divination', 'freedom-of-movement'], 9: ['commune-with-nature', 'tree-stride'] },
  grassland: { 3: ['invisibility', 'pass-without-trace'], 5: ['daylight', 'haste'], 7: ['divination', 'freedom-of-movement'], 9: ['dream', 'insect-plague'] },
  mountain: { 3: ['spider-climb', 'spike-growth'], 5: ['lightning-bolt', 'meld-into-stone'], 7: ['stone-shape', 'stoneskin'], 9: ['passwall', 'wall-of-stone'] },
  swamp: { 3: ['acid-arrow', 'darkness'], 5: ['water-walk', 'stinking-cloud'], 7: ['freedom-of-movement', 'locate-creature'], 9: ['insect-plague', 'scrying'] },
};
const LAND_FR = { arctic: 'Arctique', coast: 'Côte', desert: 'Désert', forest: 'Forêt', grassland: 'Prairie', mountain: 'Montagne', swamp: 'Marais' };

/** Tours de magie de magicien, pour le choix du haut-elfe. */
export function wizardCantrips() {
  return DB.spells.filter((s) => s.level === 0 && s.classes.includes('wizard')).sort((a, b) => nm(a).localeCompare(nm(b), 'fr'));
}
export const HIGH_ELF_KEY = 'high-elf-cantrip';

/** Sorts accordés au personnage : [{ id, src, ability, always, note }]. */
export function grantedSpells(ch) {
  const out = [];
  const add = (id, src, extra = {}) => { if (spellById(id, ch) && !out.some((g) => g.id === id)) out.push({ id, src, ability: null, always: false, note: '', ...extra }); };
  // sous-classe (niveau de classe = niveau du personnage)
  const sc = SUBCLASS[ch.subclassId];
  if (sc && (ch.classId === 'cleric' || ch.classId === 'paladin')) {
    for (const [lv, ids] of sc.list) if (ch.level >= lv) ids.forEach((id) => add(id, sc.src, { always: true }));
  }
  if (ch.classId === 'druid' && ch.subclassId === 'land') {
    const terrain = String(ch.featureChoices?.['circle-of-the-land'] || '').replace('circle-of-the-land-', '');
    for (const [lv, ids] of Object.entries(LAND[terrain] || {})) {
      if (ch.level >= Number(lv)) ids.forEach((id) => add(id, `Cercle de la terre (${LAND_FR[terrain]})`, { always: true }));
    }
  }
  // race
  if (ch.raceId === 'tiefling') {
    add('thaumaturgy', 'Héritage infernal', { ability: 'cha' });
    if (ch.level >= 3) add('hellish-rebuke', 'Héritage infernal', { ability: 'cha', note: '1 fois par repos long, au niveau 2' });
    if (ch.level >= 5) add('darkness', 'Héritage infernal', { ability: 'cha', note: '1 fois par repos long' });
  }
  if (ch.subraceId === 'high-elf' && ch.raceChoices?.[HIGH_ELF_KEY]) add(ch.raceChoices[HIGH_ELF_KEY], 'Tour de magie de haut-elfe', { ability: 'int' });
  // bibliothèque : sous-classe, race et sous-race lues dans leur texte
  if (ch.subclassId === 'custom' && ch.customSubclass) {
    for (const g of subclassTextSpells(ch.customSubclass, ch.classId)) if (ch.level >= g.level) add(g.id, g.src, { always: g.always });
  }
  for (const r of [ch.raceId === 'custom' ? ch.customRace : null, ch.subraceId === 'custom' ? ch.customSubrace : null]) {
    if (!r?.desc) continue;
    for (const g of raceTextSpells(r.desc)) if (ch.level >= g.level) add(g.id, g.src, { ability: g.ability, note: g.note });
  }
  return out;
}

// --- Lecture des sorts dans les textes de la bibliothèque --------------------------------------

const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').trim();
let index = null;
let indexSize = -1;
/** Noms de sorts (français et anglais, SRD et bibliothèque) → sort. */
function spellIndex() {
  const list = spellList();
  if (index && indexSize === list.length) return index;
  index = new Map();
  for (const sp of list) for (const n of [sp.fr, sp.en, nm(sp)]) if (n && !index.has(fold(n))) index.set(fold(n), sp);
  indexSize = list.length;
  return index;
}
const clean = (n) => fold(n).replace(/[*_]/g, '').replace(/\s*\(.*$/, '').replace(/[.;:!]+$/, '').trim();
/** Le sort dont le nom est exactement ce texte. */
function exact(name) { return spellIndex().get(clean(name)) || null; }
/** Le sort dont le nom commence ce texte (le plus long). */
function startsWith(text) {
  const t = fold(text).replace(/[*_]/g, '');
  let best = null;
  for (const [n, sp] of spellIndex()) {
    if (n.length > (best?.[0].length || 0) && t.startsWith(n) && !/[a-z]/.test(t.charAt(n.length))) best = [n, sp];
  }
  return best?.[1] || null;
}
const PREPARED_CLASSES = ['cleric', 'druid', 'paladin'];
/** Sorts d'une sous-classe de la bibliothèque : tableaux « Niveau de … | Sorts » et phrases « le sort mineur … ». */
export function subclassTextSpells(sc, classId) {
  const out = [];
  const src = sc.name || 'Sous-classe';
  for (const f of sc.features || []) {
    const text = [f.desc].flat().join('\n');
    const ft = fold(text);
    // liste « étendue » (occultiste) : des choix possibles, pas des sorts connus
    if (/liste (de sorts )?etendue|ajoutez les sorts suivants a la liste|choisir parmi une liste/.test(ft) || /etendue/.test(fold(f.name))) continue;
    let table = false;
    for (const line of text.split('\n')) {
      if (/^\s*\|.*niveau.*\|.*sorts?/i.test(fold(line))) { table = true; continue; }
      const m = table && line.match(/^\s*\|\s*(\d+)\s*(?:er|e|eme|ème)?\s*\|\s*([^|]+)\|/i);
      if (!m) continue;
      // « mythes et légendes » est un seul sort : on ne coupe sur « et » que si le morceau entier n'en est pas un
      for (const part of m[2].split(',')) {
        for (const n of exact(part) ? [part] : part.split(/\bet\b/)) {
          const sp = exact(n);
          if (sp) out.push({ id: sp.id, level: Number(m[1]), src, always: PREPARED_CLASSES.includes(classId) });
        }
      }
    }
    // disciplines (moine des quatre éléments…) : des sorts au choix, payés en ki, pas des sorts connus
    if (/discipline|points? de ki/.test(ft)) continue;
    for (const m of text.matchAll(/(?:le sort mineur|lancer le sort|connaissez le sort)\s+\*?([^.;(]+)/gi)) {
      const sp = startsWith(m[1]);
      if (sp) out.push({ id: sp.id, level: f.level || 1, src, always: false });
    }
  }
  return out;
}
const ABIL = { force: 'str', dexterite: 'dex', constitution: 'con', intelligence: 'int', sagesse: 'wis', charisme: 'cha' };
/** Sorts d'une race de la bibliothèque : noms en italique dans les traits qui donnent une caractéristique d'incantation. */
export function raceTextSpells(desc) {
  const out = [];
  const text = [desc].flat().join('\n');
  const parts = text.split(/\*\*([^*]+)\*\*/);
  // parts : [avant, titre1, texte1, titre2, texte2…]
  for (let i = 1; i < parts.length; i += 2) {
    const title = parts[i].replace(/[.\s]+$/, '');
    const body = parts[i + 1] || '';
    if (/optionnel/i.test(title)) continue;
    const ab = fold(body).match(/caracteristique d'incantation\s*:\s*([a-z]+)/);
    if (!ab) continue;
    for (const sentence of body.split(/(?<=[.;])\s+/)) {
      for (const m of sentence.matchAll(/\*([^*]+)\*/g)) {
        const sp = exact(m[1]);
        if (!sp) continue;
        const before = fold(sentence.slice(0, m.index));
        const lv = [...before.matchAll(/niveau\s+(\d+)/g)].pop();
        out.push({ id: sp.id, level: lv ? Number(lv[1]) : 1, src: title, ability: ABIL[ab[1]] || null,
          note: sp.level > 0 && /une fois|1 fois/.test(fold(sentence)) ? '1 fois par repos long' : '' });
      }
    }
  }
  return out;
}

/** Met la fiche à jour : ajoute les sorts accordés, retire ceux qui ne le sont plus (s'ils avaient été ajoutés tout seuls).
 *  Renvoie les noms des sorts ajoutés (vide si rien n'a changé). */
export function syncGranted(ch) {
  const list = grantedSpells(ch);
  const sp = ch.spells;
  const before = JSON.stringify([sp.granted || {}, sp.auto || []]);
  const ids = list.map((g) => g.id);
  const auto = new Set(sp.auto || []);
  // retire les sorts ajoutés automatiquement qui ne sont plus accordés (changement de sous-classe, de terrain…)
  for (const id of [...auto]) {
    if (!ids.includes(id)) {
      sp.known = sp.known.filter((x) => x !== id);
      sp.prepared = sp.prepared.filter((x) => x !== id);
      auto.delete(id);
    }
  }
  const added = [];
  for (const id of ids) {
    if (!sp.known.includes(id)) {
      const spell = spellById(id, ch);
      sp.known.push(id); auto.add(id); added.push(nm(spell));
      // sort de la bibliothèque : copié dans la fiche pour rester même si la bibliothèque change
      if (spell?.lib) (sp.lib ||= {})[id] = spell;
    }
  }
  sp.granted = Object.fromEntries(list.map(({ id, ...g }) => [id, g]));
  sp.auto = [...auto];
  const changed = added.length || before !== JSON.stringify([sp.granted, sp.auto]);
  return { added, changed };
}

/** Bonus d'attaque et DD d'un sort accordé avec sa propre caractéristique (race), sinon ceux de la classe. */
export function spellNumbers(ch, id) {
  const g = ch.spells.granted?.[id];
  const ab = g?.ability || (R.isCaster(ch) ? R.spellAbility(ch) : null);
  if (!ab) return null;
  const m = R.abilityMod(ch, ab);
  return { attack: R.profBonus(ch) + m, dc: 8 + R.profBonus(ch) + m };
}
