// Armes et armures non magiques du SRD 5.1 (CC-BY 4.0), noms français.

// Armes du SRD 5.1 : [id, nom anglais, nom français, dégâts, type, catégorie, distance ?, propriétés]
export const WEAPONS = [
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
export const DMG_TYPES = { c: 'contondant', p: 'perforant', t: 'tranchant' };
export const WEAPON_CATS = { s: 'Arme courante', m: 'Arme de guerre' };

// Armures : [id, nom anglais, nom français, type, CA de base, Force minimale, désavantage en Discrétion, poids (kg), prix (po)]
// type : l = légère (+ Dex), m = intermédiaire (+ Dex, max 2), h = lourde (pas de Dex), s = bouclier (+2)
export const ARMORS = [
  ['padded', 'Padded', 'Armure matelassée', 'l', 11, 0, 1, 4, 5],
  ['leather', 'Leather', 'Armure de cuir', 'l', 11, 0, 0, 5, 10],
  ['studded-leather', 'Studded leather', 'Armure de cuir clouté', 'l', 12, 0, 0, 6.5, 45],
  ['hide', 'Hide', 'Armure de peau', 'm', 12, 0, 0, 6, 10],
  ['chain-shirt', 'Chain shirt', 'Chemise de mailles', 'm', 13, 0, 0, 10, 50],
  ['scale-mail', 'Scale mail', "Armure d'écailles", 'm', 14, 0, 1, 22.5, 50],
  ['breastplate', 'Breastplate', 'Cuirasse', 'm', 14, 0, 0, 10, 400],
  ['half-plate', 'Half plate', 'Demi-plate', 'm', 15, 0, 1, 20, 750],
  ['ring-mail', 'Ring mail', 'Broigne', 'h', 14, 0, 1, 20, 30],
  ['chain-mail', 'Chain mail', 'Cotte de mailles', 'h', 16, 13, 1, 27.5, 75],
  ['splint', 'Splint', 'Clibanion', 'h', 17, 15, 1, 30, 200],
  ['plate', 'Plate', 'Harnois', 'h', 18, 15, 1, 32.5, 1500],
  ['shield', 'Shield', 'Bouclier', 's', 2, 0, 0, 3, 10],
].map(([id, en, fr, type, ac, str, stealth, kg, gp]) => ({ id, en, fr, type, ac, str, stealth: !!stealth, kg, gp }));
export const ARMOR_TYPES = { l: 'Armure légère', m: 'Armure intermédiaire', h: 'Armure lourde', s: 'Bouclier' };

const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Armure et bouclier portés (équipement non magique de la fiche). */
export function wornArmor(ch) {
  const worn = (ch.gear || []).filter((g) => g.kind === 'armor' && g.equipped).map((g) => ARMORS.find((a) => a.id === g.ref)).filter(Boolean);
  return { armor: worn.find((a) => a.type !== 's') || null, shield: worn.some((a) => a.type === 's') };
}

/** CA donnée par une armure : base, + Dex (limitée à 2 pour les intermédiaires, aucune pour les lourdes). */
export function armorBase(a, dex) {
  if (a.type === 'l') return a.ac + dex;
  if (a.type === 'm') return a.ac + Math.min(dex, 2);
  return a.ac;
}

/** Maîtrise d'une armure d'après les maîtrises de classe et les « autres maîtrises » (anglais ou français). */
export function armorProficient(profList, other, a) {
  const p = fold([...(profList || []), other || ''].join(', '));
  if (/all armor|toutes les armures/.test(p) && a.type !== 's') return true;
  if (a.type === 's') return /shields?|boucliers?/.test(p);
  const re = { l: /light armor|armures? legeres?/, m: /medium armor|armures? intermediaires?/, h: /heavy armor|armures? lourdes?/ }[a.type];
  return re.test(p);
}

// --- Équipement de départ : armes et armures citées dans le texte (« deux hachettes », « 4× Javeline »…) ---

const nameRe = (n) => new RegExp(`(^|[^a-z])(${fold(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, 's?[ -]')}(?:e?s)?)(?![a-z])`, 'g');
const NUM = { un: 1, une: 1, a: 1, an: 1, one: 1, deux: 2, two: 2, trois: 3, three: 3, quatre: 4, four: 4, cinq: 5, five: 5, dix: 10, ten: 10, vingt: 20, twenty: 20 };
const ALIASES = [['Bouclier en bois', 'shield'], ['Wooden shield', 'shield']];
let NAMES;
function names() {
  NAMES ||= [
    ...WEAPONS.flatMap((w) => [[w.fr, 'weapon', w.id], [w.en, 'weapon', w.id]]),
    ...ARMORS.flatMap((a) => [[a.fr, 'armor', a.id], [a.en + (a.type === 's' ? '' : ' armor'), 'armor', a.id], [a.en, 'armor', a.id]]),
    ...ALIASES.map(([n, id]) => [n, 'armor', id]),
  ].sort((x, y) => y[0].length - x[0].length);
  return NAMES;
}
/** Quantité écrite juste avant un nom : « 4× », « 20 », « deux », « une »… */
function countBefore(text, start) {
  const m = text.slice(0, start).match(/(?:^|[^a-z0-9])(\d+)\s*[×x]?\s*$|(?:^|[^a-z])(un|une|a|an|one|deux|two|trois|three|quatre|four|cinq|five|dix|ten|vingt|twenty)\s+$/);
  if (!m) return { qty: 1, from: start };
  return { qty: m[1] ? Number(m[1]) : NUM[m[2]], from: start - m[0].replace(/^[^a-z0-9]/, '').length };
}

/** Armes et armures nommées dans un texte : [{ kind, ref, qty, from, to }] (positions dans le texte replié). */
export function findGear(text) {
  let t = fold(text);
  const found = [];
  for (const [n, kind, ref] of names()) {
    for (const m of t.matchAll(nameRe(n))) {
      const start = m.index + m[1].length;
      const end = start + m[2].length;
      const { qty, from } = countBefore(t, start);
      found.push({ kind, ref, qty, from, to: end });
    }
    // masque ce qui est trouvé pour ne pas le compter deux fois (« lance d'arçon » puis « lance »)
    for (const f of found) t = t.slice(0, f.from) + ' '.repeat(f.to - f.from) + t.slice(f.to);
  }
  return found.sort((a, b) => a.from - b.from);
}

/** Formules « n'importe quelle arme courante », « deux armes de guerre », « any martial melee weapon »… */
const GENERIC = /(n'importe quelle|une|deux|any|a|two)\s+(?:armes?\s+(de guerre|courantes?)(\s+de corps a corps)?|(martial|simple)\s+(melee\s+)?weapons?)/g;
export function genericSlots(text) {
  const t = fold(text);
  return [...t.matchAll(GENERIC)].map((m) => ({
    from: m.index, to: m.index + m[0].length,
    count: /^(deux|two)$/.test(m[1]) ? 2 : 1,
    cat: /guerre|martial/.test(m[2] || m[4]) ? 'm' : 's',
    melee: !!(m[3] || m[5]),
  }));
}

/** Range un texte d'équipement : armes et armures reconnues → équipement structuré, le reste reste en texte. */
export function splitGear(text) {
  const gear = [];
  const lines = [];
  for (const line of String(text || '').split('\n')) {
    const found = findGear(line);
    if (!found.length) { lines.push(line); continue; }
    for (const f of found) {
      const same = gear.find((g) => g.kind === f.kind && g.ref === f.ref);
      if (same) same.qty += f.qty; else gear.push({ kind: f.kind, ref: f.ref, qty: f.qty });
    }
    // le texte replié a la même longueur que l'original (lettres accentuées NFC) : on retire les mêmes positions
    let rest = '';
    let pos = 0;
    for (const f of found) { rest += line.slice(pos, f.from); pos = f.to; }
    rest += line.slice(pos);
    rest = rest.replace(/\s+/g, ' ').replace(/^(\s|,|;|et|and|ou|or)+|(\s|,|;|et|and|ou|or|un|une|a|an)+$/gi, '').trim();
    if (rest && !/^(et|and|,|\s)*$/i.test(rest)) lines.push(rest.charAt(0).toUpperCase() + rest.slice(1));
  }
  return { gear, rest: lines.join('\n') };
}

// --- Sacs d'équipement du SRD 5.1 : [id, nom français, nom anglais, prix (po), contenu] ---
export const PACKS = [
  ['burglar', 'Sac de cambrioleur', "Burglar's Pack", 16, ['un sac à dos', 'un sac de 1 000 billes', '3 m de ficelle', 'une clochette', '5 bougies', 'un pied-de-biche', 'un marteau', '10 pitons', 'une lanterne à capote', "2 flasques d'huile", '5 jours de rations', 'une boîte à amadou', 'une outre', '15 m de corde de chanvre']],
  ['diplomat', 'Sac de diplomate', "Diplomat's Pack", 39, ['un coffre', '2 étuis à cartes et parchemins', 'des vêtements fins', "une bouteille d'encre", 'une plume', 'une lampe', "2 flasques d'huile", '5 feuilles de papier', 'une fiole de parfum', 'de la cire à cacheter', 'du savon']],
  ['dungeoneer', "Sac d'exploration souterraine", "Dungeoneer's Pack", 12, ['un sac à dos', 'un pied-de-biche', 'un marteau', '10 pitons', '10 torches', 'une boîte à amadou', '10 jours de rations', 'une outre', '15 m de corde de chanvre']],
  ['entertainer', "Sac d'artiste", "Entertainer's Pack", 40, ['un sac à dos', 'un sac de couchage', '2 costumes', '5 bougies', '5 jours de rations', 'une outre', 'un kit de déguisement']],
  ['explorer', "Sac d'explorateur", "Explorer's Pack", 10, ['un sac à dos', 'un sac de couchage', 'une gamelle', 'une boîte à amadou', '10 torches', '10 jours de rations', 'une outre', '15 m de corde de chanvre']],
  ['priest', "Sac d'ecclésiastique", "Priest's Pack", 19, ['un sac à dos', 'une couverture', '10 bougies', 'une boîte à amadou', 'une boîte à aumônes', "2 bâtonnets d'encens", 'un encensoir', 'des habits de cérémonie', '2 jours de rations', 'une outre']],
  ['scholar', "Sac d'érudit", "Scholar's Pack", 40, ['un sac à dos', 'un livre de connaissances', "une bouteille d'encre", 'une plume', '10 feuilles de parchemin', 'un petit sac de sable', 'un petit couteau']],
].map(([id, fr, en, gp, items]) => ({ id, fr, en, gp, items }));

/** Sacs d'équipement nommés dans un texte (français ou anglais). */
export function findPacks(text) {
  const t = fold(text);
  return PACKS.filter((p) => [p.fr, p.en].some((n) => t.includes(fold(n))));
}

// --- Prix et pièces ------------------------------------------------------------------------

// Prix des armes du SRD 5.1, en po
export const WEAPON_PRICES = {
  club: 0.1, dagger: 2, greatclub: 0.2, handaxe: 5, javelin: 0.5, 'light-hammer': 2, mace: 5, quarterstaff: 0.2, sickle: 1, spear: 1,
  'light-crossbow': 25, dart: 0.05, shortbow: 25, sling: 0.1, battleaxe: 10, flail: 10, glaive: 20, greataxe: 30, greatsword: 50,
  halberd: 20, lance: 10, longsword: 15, maul: 10, morningstar: 15, pike: 5, rapier: 25, scimitar: 25, shortsword: 10, trident: 5,
  'war-pick': 5, warhammer: 15, whip: 2, blowgun: 10, 'hand-crossbow': 75, 'heavy-crossbow': 50, longbow: 50,
};
/** Valeur des pièces : 1 pp = 10 po = 100 pa = 1 000 pc. */
export const COIN_CP = { pp: 1000, gp: 100, sp: 10, cp: 1 };
export const COIN_LABEL = { pp: 'pp', gp: 'po', sp: 'pa', cp: 'pc' };
export const purseCp = (m) => Object.entries(COIN_CP).reduce((t, [k, v]) => t + (Number(m?.[k]) || 0) * v, 0);
/** Répartit une somme (en pc) avec le moins de pièces possible : pc → pa → po → pp. */
export function coinsFromCp(cp) {
  const out = {};
  let rest = Math.max(0, Math.round(cp));
  for (const [k, v] of Object.entries(COIN_CP)) { out[k] = Math.floor(rest / v); rest -= out[k] * v; }
  return out;
}
/** « 12 po 3 pa » à partir d'une somme en pc. */
export function formatCp(cp) {
  const c = coinsFromCp(cp);
  const gp = c.pp * 10 + c.gp;
  const parts = [gp ? `${gp.toLocaleString('fr-FR')} po` : '', c.sp ? `${c.sp} pa` : '', c.cp ? `${c.cp} pc` : ''].filter(Boolean);
  return parts.join(' ') || '0 po';
}
/** Valeur de chaque objet possédé : [{ name, qty, cp | null }] (null : pas de prix connu). */
export function gearValues(ch) {
  const out = [];
  for (const g of ch.gear || []) {
    const qty = g.qty || 1;
    const ref = (g.kind === 'weapon' ? WEAPONS : ARMORS).find((x) => x.id === g.ref);
    if (!ref) continue;
    const gp = g.kind === 'weapon' ? WEAPON_PRICES[g.ref] : ref.gp;
    out.push({ name: ref.fr, qty, cp: gp == null ? null : Math.round(gp * 100) * qty });
  }
  for (const line of String(ch.inventory || '').split('\n')) for (const p of findPacks(line)) out.push({ name: p.fr, qty: 1, cp: p.gp * 100 });
  return out;
}
/** Valeur de l'équipement connu, en pc. */
export function gearValueCp(ch) { return gearValues(ch).reduce((t, x) => t + (x.cp || 0), 0); }
