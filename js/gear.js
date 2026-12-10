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
