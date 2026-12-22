// Fiche résumée pour le MJ : calculée depuis un personnage, transmise par QR code à l'app MJ.
// Fichier commun aux deux applis : l'app joueur écrit le code, l'app MJ le lit.
import { ABILITIES, nm } from './data.js';
import * as R from './rules.js';
import { esc, modal } from './ui.js';

const PREFIX = 'DNDMJ1:';
// Ordre fixe des compétences dans le code : ne pas le changer (les anciennes versions doivent rester lisibles).
export const SKILL_ORDER = ['acrobatics', 'arcana', 'athletics', 'stealth', 'animal-handling', 'sleight-of-hand', 'history', 'intimidation',
  'investigation', 'medicine', 'nature', 'perception', 'insight', 'persuasion', 'religion', 'performance', 'survival', 'deception'];

const cut = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

/** Résumé d'un personnage de l'app joueur. */
export function summary(ch) {
  const sc = R.subclass(ch);
  const caster = R.isCaster(ch);
  return {
    id: ch.id, name: cut(ch.name, 40), player: cut(ch.player, 30), race: cut(nm(R.subrace(ch)) || nm(R.race(ch)), 40),
    cls: cut(nm(R.cls(ch)) + (sc ? ` (${nm(sc)})` : ''), 60), level: ch.level,
    ac: R.armorClass(ch), hp: ch.hp.current, max: R.maxHP(ch), init: R.initiative(ch), speed: R.speed(ch),
    ab: ABILITIES.map((a) => R.score(ch, a)), saves: ABILITIES.map((a) => R.saveBonus(ch, a)),
    skills: SKILL_ORDER.map((s) => R.skillBonus(ch, s)),
    dc: caster ? R.spellDC(ch) : null, atk: caster ? R.spellAttack(ch) : null, lang: cut(ch.languages, 120),
  };
}

const FIELDS = ['id', 'name', 'player', 'race', 'cls', 'level', 'ac', 'hp', 'max', 'init', 'speed', 'ab', 'saves', 'skills', 'dc', 'atk', 'lang'];
const TEXT = ['id', 'name', 'player', 'race', 'cls', 'lang'];
const LISTS = { ab: 6, saves: 6, skills: 18 };

/** Texte du QR code. Les accents sont échappés : tous les lecteurs relisent le code sans erreur. */
export function encodeCard(card) {
  return PREFIX + JSON.stringify(FIELDS.map((f) => card[f]))
    .replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** Lit le texte d'un QR code. Renvoie null si ce n'est pas une fiche de personnage. */
export function decodeCard(text) {
  if (!String(text).startsWith(PREFIX)) return null;
  let v;
  try { v = JSON.parse(text.slice(PREFIX.length)); } catch { return null; }
  if (!Array.isArray(v) || v.length < FIELDS.length) return null;
  const card = Object.fromEntries(FIELDS.map((f, i) => [f, v[i]]));
  for (const f of FIELDS) {
    if (TEXT.includes(f)) card[f] = String(card[f] ?? '').slice(0, 200);
    else if (LISTS[f]) {
      if (!Array.isArray(card[f]) || card[f].length !== LISTS[f] || !card[f].every(Number.isFinite)) return null;
    } else if (card[f] === null && (f === 'dc' || f === 'atk')) continue;
    else if (!Number.isFinite(card[f])) return null;
  }
  return card.id && card.name ? card : null;
}

/** Fenêtre avec le QR code du personnage, à faire scanner par l'app MJ. */
export async function showToGM(ch) {
  const { qrcode } = await import('./lib/qrcode.mjs');
  const qr = qrcode(0, 'L');
  qr.addData(encodeCard(summary(ch)), 'Byte');
  qr.make();
  await modal({
    title: 'Montrer au MJ',
    body: `<div class="qr-box">${qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}</div>
      <p>Le MJ ouvre son app, onglet <b>Groupe</b>, puis <b>Scanner</b>, et vise ce code.</p>
      <p class="hint">Le code contient un résumé de ${esc(ch.name)} (CA, PV, caractéristiques, compétences…) à cet instant.
        Remontre-le après une montée de niveau. Monte la luminosité de l'écran si le scan ne marche pas.</p>`,
  });
}
