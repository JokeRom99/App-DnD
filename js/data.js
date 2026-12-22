// Chargement des données de règles (SRD 5.1) et fonctions d'accès.
import { settings } from './store.js';
import { library } from './library.js';

export let DB = null;

/** Adresse d'un fichier de data/ : la même pour l'app joueur (racine) et l'app MJ (dossier mj/). */
export const dataUrl = (name) => new URL(`../data/${name}`, import.meta.url);

export async function loadData() {
  const [res, resFr] = await Promise.all([fetch(dataUrl('srd-2014.json')), fetch(dataUrl('srd-2014-fr.json')).catch(() => null)]);
  DB = await res.json();
  const fr = resFr?.ok ? await resFr.json().catch(() => null) : null;
  DB.classById = Object.fromEntries(DB.classes.map((c) => [c.id, c]));
  DB.raceById = Object.fromEntries(DB.races.map((r) => [r.id, r]));
  DB.backgroundById = Object.fromEntries(DB.backgrounds.map((b) => [b.id, b]));
  DB.skillById = Object.fromEntries(DB.skills.map((s) => [s.id, s]));
  DB.spellById = Object.fromEntries(DB.spells.map((s) => [s.id, s]));
  DB.conditionById = Object.fromEntries(DB.conditions.map((c) => [c.id, c]));
  DB.abilityById = Object.fromEntries(DB.abilities.map((a) => [a.id, a]));
  addRaceChoices();
  if (fr) prepareFrench(fr);
  applyLang();
  return DB;
}

// --- Traduction française des textes du SRD (capacités, traits, états, races, historique, classes) ---
// Chaque élément traduit garde ses deux versions ; applyLang() met en place celle de la langue choisie.
const I18N = [];
function bilingual(obj, frFields) {
  if (!obj || !frFields) return;
  const en = Object.fromEntries(Object.keys(frFields).map((k) => [k, obj[k]]));
  I18N.push({ obj, en, fr: frFields });
}
function prepareFrench(fr) {
  for (const [id, name] of Object.entries(fr.spellNames || {})) if (DB.spellById[id] && !DB.spellById[id].fr) DB.spellById[id].fr = name;
  for (const b of DB.beasts || []) { const f = fr.beasts?.[b.id]; if (f) { b.fr = f.fr; b.more = f; } }
  for (const [id, f] of Object.entries(fr.features || {})) bilingual(DB.features[id], { en: f.fr, desc: f.desc });
  for (const [id, t] of Object.entries(fr.traits || {})) bilingual(DB.traits[id], { en: t.fr, desc: t.desc });
  for (const [id, desc] of Object.entries(fr.conditions || {})) bilingual(DB.conditionById[id], { desc });
  for (const [id, r] of Object.entries(fr.races || {})) {
    bilingual(DB.raceById[id], { info: r.info, languages: r.languages, ambiance: r.ambiance });
    for (const [sid, desc] of Object.entries(r.subraces || {})) bilingual(DB.raceById[id]?.subraces.find((x) => x.id === sid), { desc });
  }
  for (const [id, b] of Object.entries(fr.backgrounds || {})) bilingual(DB.backgroundById[id], b);
  for (const [id, c] of Object.entries(fr.classes || {})) {
    const { subclassDesc, subclassFlavor, subclassAmbiance, subclassSummary, ...rest } = c;
    bilingual(DB.classById[id], rest);
    if (subclassDesc) bilingual(DB.classById[id]?.subclass, { desc: subclassDesc, flavor: subclassFlavor, ambiance: subclassAmbiance, summary: subclassSummary });
  }
}
/** Met les textes du SRD dans la langue choisie (à rappeler quand la langue change). */
export function applyLang() {
  const french = settings().lang !== 'en';
  for (const x of I18N) Object.assign(x.obj, french ? x.fr : x.en);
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
  if (spell.link) return spell.link;
  return `https://www.aidedd.org/dnd/sorts.php?vo=${encodeURIComponent(spell.id)}`;
}

// --- Sorts : SRD + bibliothèque -------------------------------------------------------------
// Un sort de la bibliothèque qui porte l'identifiant d'un sort du SRD le complète (nom et textes
// en français, classes optionnelles du Tasha) ; les autres sont des sorts en plus.

const arr = (v) => (Array.isArray(v) ? v : v ? [String(v)] : []);
let spellCache = { key: null };

function libSpell(x, tasha) {
  return {
    id: x.id, en: x.name, fr: x.name, level: Math.max(0, Math.min(9, Number(x.level) || 0)), school: x.school || '',
    classes: [...new Set([...arr(x.classes), ...(tasha ? arr(x.tasha) : [])])],
    time: x.time || '', range: x.range || '', comp: x.comp || '', material: x.material || null, duration: x.duration || '',
    conc: !!x.conc, ritual: !!x.ritual, desc: arr(x.desc), higher: arr(x.higher), link: x.link, src: x.src, lib: true,
  };
}

function overlay(srd, x, tasha, french) {
  const out = { ...srd, fr: x.name || srd.fr, classes: [...new Set([...srd.classes, ...(tasha ? arr(x.tasha) : [])])] };
  if (french) {
    for (const k of ['time', 'range', 'comp', 'duration']) if (x[k]) out[k] = x[k];
    if (x.material !== undefined) out.material = x.material;
    if (arr(x.desc).length) { out.desc = arr(x.desc); out.higher = arr(x.higher); }
  }
  return out;
}

function spellIndex() {
  const lib = library();
  const s = settings();
  const tasha = s.tasha !== false;
  const french = s.lang !== 'en';
  const key = `${tasha}|${french}`;
  if (spellCache.lib === lib && spellCache.key === key) return spellCache;
  const over = new Map(lib.spells.map((x) => [x.id, x]));
  const list = DB.spells.map((sp) => (over.has(sp.id) ? overlay(sp, over.get(sp.id), tasha, french) : sp));
  for (const x of lib.spells) if (!DB.spellById[x.id]) list.push(libSpell(x, tasha));
  list.sort((a, b) => a.level - b.level || nm(a).localeCompare(nm(b), 'fr'));
  spellCache = { lib, key, list, byId: Object.fromEntries(list.map((sp) => [sp.id, sp])) };
  return spellCache;
}

/** Tous les sorts connus de l'appli (SRD complété par la bibliothèque). */
export function spellList() { return spellIndex().list; }

/** Un sort par identifiant ; `ch` permet de retrouver la copie gardée par la fiche. */
export function spellById(id, ch) {
  return spellIndex().byId[id] || ch?.spells?.lib?.[id] || null;
}
