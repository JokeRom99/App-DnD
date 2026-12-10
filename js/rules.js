// Calculs de règles D&D 5e (2014) à partir de la fiche d'un personnage.
import { DB, ABILITIES, spellList } from './data.js';
import { itemBonuses } from './items.js';
import { wornArmor, armorBase } from './gear.js';

export const mod = (score) => Math.floor((score - 10) / 2);

export function cls(ch) { return DB.classById[ch.classId]; }
/** Race du personnage (y compris une race personnalisée). */
export function race(ch) {
  if (ch.raceId === 'custom') return customRaceObject(ch.customRace || {});
  return DB.raceById[ch.raceId];
}

export function customRaceObject(cr) {
  const name = cr.name || 'Race personnalisée';
  return {
    id: 'custom', en: name, fr: name, custom: true,
    speed: cr.speed || 30, size: cr.size || 'Medium', bonuses: cr.bonuses || {},
    languages: cr.languages ? [cr.languages] : [], traits: [], subraces: [], desc: cr.desc || '',
    bonusChoice: cr.bonusChoice ? { amount: 1, from: ABILITIES, ...cr.bonusChoice } : null,
    extraSkills: cr.extraSkills || 0, choices: cr.choices || [],
  };
}

/** Sous-race (du SRD ou personnalisée). */
export function subrace(ch) {
  if (ch.subraceId === 'custom') {
    const cs = ch.customSubrace || {};
    const name = cs.name || 'Sous-race personnalisée';
    return { id: 'custom', en: name, fr: name, custom: true, bonuses: cs.bonuses || {}, traits: [], desc: cs.desc || '', choices: cs.choices || [], speed: cs.speed || null };
  }
  return race(ch)?.subraces.find((s) => s.id === ch.subraceId) || null;
}

/** Sous-classe choisie (du SRD ou personnalisée), ou null. */
export function subclass(ch) {
  const c = cls(ch);
  if (ch.subclassId === 'custom') {
    const cs = ch.customSubclass || {};
    const name = cs.name || 'Sous-classe personnalisée';
    return { id: 'custom', en: name, fr: name, custom: true, flavor: c.subclass.flavor, desc: cs.desc || [], features: cs.features || [] };
  }
  return ch.subclassId ? c.subclass : null;
}

/** Historique (du SRD ou personnalisé). */
export function background(ch) {
  if (ch.backgroundId === 'custom') {
    const cb = ch.customBackground || {};
    const name = cb.name || 'Historique personnalisé';
    return { id: 'custom', en: name, fr: name, custom: true, skills: cb.skills || [],
      feature: { name: cb.featureName ? `Description · ${cb.featureName}` : 'Description', desc: cb.desc ? cb.desc.split('\n') : [] } };
  }
  return DB.backgroundById[ch.backgroundId] || null;
}

/** Ajoute une ligne au journal de suivi du personnage. */
export function log(ch, text, kind = 'edit') {
  ch.log = ch.log || [];
  ch.log.push({ date: new Date().toISOString(), level: ch.level, kind, text });
}
export function levelEntry(ch, level = ch.level) { return cls(ch).levels[level - 1]; }

/** Bonus raciaux de caractéristiques (race + sous-race + choix du demi-elfe). */
export function racialBonuses(ch) {
  const out = Object.fromEntries(ABILITIES.map((a) => [a, 0]));
  const add = (obj) => { for (const [a, v] of Object.entries(obj || {})) out[a] += v; };
  add(race(ch)?.bonuses);
  add(subrace(ch)?.bonuses);
  add(ch.racialChoice);
  return out;
}

/** Bonus obtenus en montant de niveau (amélioration de caractéristiques). */
export function asiBonuses(ch) {
  const out = Object.fromEntries(ABILITIES.map((a) => [a, 0]));
  for (const step of ch.asi || []) {
    for (const [a, v] of Object.entries(step.changes || {})) out[a] += v;
  }
  return out;
}

/** Valeur sans objet magique (c'est elle qui compte pour la limite de 20). */
export function baseScore(ch, a) {
  return (ch.baseAbilities[a] || 10) + racialBonuses(ch)[a] + asiBonuses(ch)[a];
}

/** Valeur affichée : un objet qui impose une valeur (gantelets de puissance d'ogre…) l'emporte s'il fait mieux. */
export function score(ch, a) {
  return Math.max(baseScore(ch, a), itemBonuses(ch).set[a] || 0);
}

export function abilityMod(ch, a) { return mod(score(ch, a)); }

export function profBonus(ch) { return levelEntry(ch).prof; }

export function saveBonus(ch, a) {
  const proficient = cls(ch).saves.includes(a);
  return abilityMod(ch, a) + (proficient ? profBonus(ch) : 0) + itemBonuses(ch).saves;
}

export function hasFeature(ch, id) {
  return currentFeatures(ch).some((f) => f.id === id);
}

/** Niveau de maîtrise d'une compétence : 0 aucun, 1 maîtrise, 2 expertise. */
export function skillRank(ch, skillId) {
  if ((ch.expertise || []).includes(skillId)) return 2;
  if ((ch.skillProfs || []).includes(skillId)) return 1;
  return 0;
}

export function skillBonus(ch, skillId) {
  const skill = DB.skillById[skillId];
  const rank = skillRank(ch, skillId);
  let b = abilityMod(ch, skill.ability) + rank * profBonus(ch);
  // Touche-à-tout (barde niveau 2+) : moitié du bonus de maîtrise sur les compétences non maîtrisées.
  if (rank === 0 && ch.classId === 'bard' && ch.level >= 2) b += Math.floor(profBonus(ch) / 2);
  return b + itemBonuses(ch).checks;
}

export function passivePerception(ch) { return 10 + skillBonus(ch, 'perception'); }

export function initiative(ch) { const ib = itemBonuses(ch); return abilityMod(ch, 'dex') + (ch.initBonus || 0) + ib.init + ib.checks; }

/** Classe d'armure par défaut (sans armure), sauf si le joueur l'a saisie. */
export function defaultAC(ch) {
  const dex = abilityMod(ch, 'dex');
  const { armor, shield } = wornArmor(ch);
  const sh = shield ? 2 : 0;
  if (armor) return armorBase(armor, dex) + sh;
  if (ch.classId === 'barbarian') return 10 + dex + abilityMod(ch, 'con') + sh;
  if (ch.classId === 'monk' && !shield) return 10 + dex + abilityMod(ch, 'wis');
  if (ch.subclassId === 'draconic') return 13 + dex + sh;
  return 10 + dex + sh;
}

/** CA saisie (ou sans armure), plus les bonus des objets magiques équipés. */
export function armorClass(ch) { return (ch.ac ?? defaultAC(ch)) + itemBonuses(ch).ac; }

export function speed(ch) {
  let s = subrace(ch)?.speed || (race(ch)?.speed ?? 30);
  const cs = levelEntry(ch).cs || {};
  if (ch.classId === 'monk') s += cs.unarmored_movement || 0;
  if (ch.classId === 'barbarian' && ch.level >= 5) s += 10;
  return s + (ch.speedBonus || 0);
}

/** PV maximum, recalculé si la Constitution change. */
export function maxHP(ch) {
  const gains = (ch.hpGains || []).slice(0, ch.level).reduce((a, b) => a + b, 0);
  let hp = gains + abilityMod(ch, 'con') * ch.level;
  if (ch.subraceId === 'hill-dwarf') hp += ch.level; // Ténacité naine
  if (ch.subclassId === 'draconic') hp += ch.level; // Résistance draconique
  return Math.max(1, hp + (ch.hpBonus || 0));
}

export function averageHitDie(die) { return Math.floor(die / 2) + 1; }

// --- Sorts ------------------------------------------------------------------------------

export function spellSlots(ch) {
  return levelEntry(ch).slots || [0, 0, 0, 0, 0, 0, 0, 0, 0];
}

export function isCaster(ch) { return !!cls(ch).spellAbility; }

export function spellAbility(ch) { return cls(ch).spellAbility; }

export function spellDC(ch) { return 8 + profBonus(ch) + abilityMod(ch, spellAbility(ch)); }

export function spellAttack(ch) { return profBonus(ch) + abilityMod(ch, spellAbility(ch)) + itemBonuses(ch).spellAttack; }

export function maxSpellLevel(ch) {
  const s = spellSlots(ch);
  for (let i = 8; i >= 0; i--) if (s[i] > 0) return i + 1;
  return 0;
}

/** Classes qui préparent leurs sorts chaque jour. */
export const PREPARES = ['cleric', 'druid', 'paladin', 'wizard'];

export function preparedMax(ch) {
  const m = abilityMod(ch, spellAbility(ch));
  if (ch.classId === 'paladin') return Math.max(1, m + Math.floor(ch.level / 2));
  return Math.max(1, m + ch.level);
}

/** Sorts de la liste de la classe. */
export function classSpells(ch) {
  return spellList().filter((s) => s.classes.includes(ch.classId));
}

// --- Capacités et ressources ------------------------------------------------------------

/**
 * Capacités gagnées à un niveau précis : [{ id, level, sub, name, desc, options }].
 * `subclassId` / `custom` permettent de prévoir celles d'une sous-classe pas encore choisie.
 */
export function featuresAtLevel(ch, level, sc = subclass(ch)) {
  const c = cls(ch);
  const lv = c.levels[level - 1];
  const list = lv.features.filter((id) => DB.features[id]).map((id) => ({ id, level, sub: false }));
  if (sc && !sc.custom) list.push(...lv.subFeatures.filter((id) => DB.features[id]).map((id) => ({ id, level, sub: true })));
  const out = list.map((f) => ({ ...f, name: DB.features[f.id].en, desc: DB.features[f.id].desc, options: DB.features[f.id].options }));
  if (sc?.custom) {
    sc.features.forEach((f, i) => {
      if (Number(f.level) === level) out.push({ id: `custom-${i}`, level, sub: true, custom: true, name: f.name, desc: f.desc });
    });
  }
  // « Monastic Tradition feature », etc. : simple renvoi vers la sous-classe, inutile quand elle donne déjà sa capacité
  if (out.some((f) => f.sub)) return out.filter((f) => f.sub || !(/-improvement-\d+$/.test(f.id) && !/ability-score/.test(f.id)));
  return out;
}

/** Capacités de classe (et de sous-classe) acquises jusqu'au niveau actuel. */
export function currentFeatures(ch) {
  const list = [];
  for (let l = 1; l <= ch.level; l++) list.push(...featuresAtLevel(ch, l));
  return list;
}

/** Découpe une description de la bibliothèque en traits : chaque ligne « **Nom.** texte » devient un trait. */
export function splitTraits(desc, name) {
  const out = [];
  let intro = [];
  for (const line of String(desc || '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^\*\*(.+?)\.?\*\*\.?\s*(.*)$/);
    if (m) out.push({ en: m[1].replace(/\.$/, ''), desc: m[2] ? [m[2]] : [] });
    else if (out.length) out[out.length - 1].desc.push(line);
    else intro.push(line);
  }
  if (intro.length) out.unshift({ en: name, desc: intro });
  return out;
}

export function raceTraits(ch) {
  const ids = [...(race(ch)?.traits || []), ...(subrace(ch)?.traits || [])];
  const list = ids.filter((id) => DB.traits[id]).map((id) => ({ id, ...DB.traits[id] }));
  const r = race(ch);
  const sr = subrace(ch);
  if (r?.custom && r.desc) list.unshift(...splitTraits(r.desc, r.fr).filter((t) => !/^sous-races?$/i.test(t.en)).map((t, i) => ({ id: `custom-race-${i}`, ...t })));
  if (sr?.custom && sr.desc) list.push(...splitTraits(sr.desc, sr.fr).map((t, i) => ({ id: `custom-subrace-${i}`, ...t })));
  for (const c of raceChoices(ch)) {
    const picked = c.options.find((o) => o.name === ch.raceChoices?.[c.name]);
    list.push({ id: `choice:${c.name}`, choice: c, picked: picked?.name || '', en: `${c.name} : ${picked?.name || 'à choisir'}`, desc: picked?.desc ? [picked.desc] : [] });
  }
  return list;
}

/** Choix à faire pour la race et la sous-race (ex. : type de dragon de l'ascendance draconique). */
export function raceChoices(ch) {
  return [...(race(ch)?.choices || []), ...(subrace(ch)?.choices || [])];
}

/**
 * Ressources limitées de la classe et de la race, avec leur maximum et
 * le repos qui les recharge ('short' = repos court ou long, 'long' = repos long).
 */
export function resources(ch) {
  const L = ch.level;
  const cs = levelEntry(ch).cs || {};
  const cha = abilityMod(ch, 'cha');
  const r = [];
  const add = (id, name, max, reset, note) => { if (max > 0) r.push({ id, name, max, reset, note }); };
  switch (ch.classId) {
    case 'barbarian':
      if (cs.rage_count < 100) add('rage', 'Rage', cs.rage_count, 'long', `Bonus aux dégâts : +${cs.rage_damage_bonus}`);
      break;
    case 'bard':
      add('bardic-inspiration', 'Inspiration bardique', Math.max(1, cha), L >= 5 ? 'short' : 'long',
        `Dé : d${cs.bardic_inspiration_die}`);
      break;
    case 'cleric':
      add('channel-divinity', 'Conduit divin', cs.channel_divinity_charges || 0, 'short');
      break;
    case 'druid':
      if (L >= 2 && L < 20) {
        const w = wildShapeLimits(ch);
        add('wild-shape', 'Forme sauvage', 2, 'short', `FP max : ${crText(w.cr)}${w.noFly ? ' · pas de vol' : ''}${w.noSwim ? ' ni de nage' : ''}${w.moon ? ' · Cercle de la Lune' : ''}`);
      }
      break;
    case 'fighter':
      add('second-wind', 'Second souffle', 1, 'short', `Récupère 1d10 + ${L} PV`);
      add('action-surge', "Fougue", cs.action_surges || 0, 'short');
      add('indomitable', 'Inflexible', cs.indomitable_uses || 0, 'long');
      break;
    case 'monk':
      add('ki', 'Points de ki', cs.ki_points || 0, 'short',
        `Arts martiaux : ${cs.martial_arts?.dice_count}d${cs.martial_arts?.dice_value}`);
      break;
    case 'paladin':
      add('lay-on-hands', 'Imposition des mains (PV)', 5 * L, 'long');
      add('divine-sense', 'Sens divin', 1 + cha, 'long');
      if (L >= 3) add('channel-divinity', 'Conduit divin', 1, 'short');
      break;
    case 'sorcerer':
      add('sorcery-points', 'Points de sorcellerie', cs.sorcery_points || 0, 'long');
      break;
    case 'wizard':
      add('arcane-recovery', 'Restauration arcanique', 1, 'long',
        `Emplacements récupérés : niveaux cumulés ≤ ${cs.arcane_recovery_levels}`);
      break;
    default:
  }
  if (ch.raceId === 'dragonborn') add('breath-weapon', 'Souffle draconique', 1, 'short');
  if (ch.raceId === 'half-orc') add('relentless-endurance', 'Endurance implacable', 1, 'long');
  if (ch.raceId === 'halfling') { /* Chanceux : pas de compteur */ }
  return r;
}

// --- Forme sauvage ------------------------------------------------------------------------

/** FP écrit comme dans les règles : 1/8, 1/4, 1/2, 1, 2… */
export function crText(cr) { return { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[cr] || String(cr); }

/** Vrai pour le Cercle de la Lune (repéré par son nom : la sous-classe vient de la bibliothèque). */
export function isMoonCircle(ch) {
  if (ch.classId !== 'druid') return false;
  const sc = subclass(ch);
  const n = String(sc?.fr || sc?.en || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\blune\b|\bmoon\b/.test(n);
}

/**
 * Limites de la Forme sauvage au niveau du druide : FP maximum, vol et nage interdits,
 * élémentaires (Cercle de la Lune, niveau 10).
 */
export function wildShapeLimits(ch) {
  const L = ch.level;
  const moon = isMoonCircle(ch);
  let cr = L >= 8 ? 1 : L >= 4 ? 0.5 : 0.25;
  if (moon) cr = L >= 6 ? Math.floor(L / 3) : 1;
  return { cr, noFly: L < 8, noSwim: L < 4, moon, elementals: moon && L >= 10 };
}

/** Bêtes (et élémentaires) dont le druide peut prendre la forme. */
export function wildShapeForms(ch) {
  const w = wildShapeLimits(ch);
  const beasts = (DB.beasts || []).filter((b) => b.type === 'beast' && b.cr <= w.cr
    && !(w.noFly && b.speed.fly) && !(w.noSwim && b.speed.swim));
  const elementals = w.elementals ? (DB.beasts || []).filter((b) => b.type === 'elemental') : [];
  return { ...w, beasts, elementals };
}

export function slotsResetOnShortRest(ch) { return ch.classId === 'warlock'; }

/** Applique un repos court. */
export function shortRest(ch) {
  for (const res of resources(ch)) if (res.reset === 'short') ch.used[res.id] = 0;
  for (const c of ch.counters || []) if (c.reset === 'short') c.used = 0;
  if (slotsResetOnShortRest(ch)) ch.slotsUsed = [0, 0, 0, 0, 0, 0, 0, 0, 0];
}

/** Applique un repos long. */
export function longRest(ch) {
  ch.used = {};
  for (const c of ch.counters || []) if (c.reset !== 'none') c.used = 0;
  ch.slotsUsed = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  ch.hp.current = maxHP(ch);
  ch.hp.temp = 0;
  ch.deathSaves = { success: 0, fail: 0 };
  const regain = Math.max(1, Math.floor(ch.level / 2));
  ch.hitDiceUsed = Math.max(0, (ch.hitDiceUsed || 0) - regain);
  if (ch.exhaustion > 0) ch.exhaustion -= 1;
}

/** Inflige des dégâts (les PV temporaires sont perdus en premier). */
export function damage(ch, amount) {
  let left = amount;
  const fromTemp = Math.min(ch.hp.temp || 0, left);
  ch.hp.temp = (ch.hp.temp || 0) - fromTemp;
  left -= fromTemp;
  ch.hp.current = Math.max(0, ch.hp.current - left);
}

export function heal(ch, amount) {
  if (ch.hp.current === 0) ch.deathSaves = { success: 0, fail: 0 };
  ch.hp.current = Math.min(maxHP(ch), ch.hp.current + amount);
}

/** Crée un personnage de niveau 1 à partir des choix de l'assistant de création. */
export function buildCharacter(choices) {
  const c = DB.classById[choices.classId];
  const ch = {
    id: choices.id,
    ruleset: '2014',
    name: choices.name,
    player: choices.player || '',
    raceId: choices.raceId,
    subraceId: choices.subraceId || null,
    customRace: choices.customRace || null,
    customSubrace: choices.customSubrace || null,
    customBackground: choices.customBackground || null,
    classId: choices.classId,
    subclassId: c.subclassLevel <= 1 ? (choices.subclassId || c.subclass.id) : null,
    customSubclass: choices.customSubclass || null,
    backgroundId: choices.backgroundId,
    alignment: choices.alignment || '',
    level: 1,
    baseAbilities: choices.abilities,
    racialChoice: choices.racialChoice || {},
    asi: [],
    skillProfs: [...new Set(choices.skills)],
    expertise: [],
    featureChoices: choices.featureChoices || {},
    hpGains: [c.hitDie],
    hpBonus: 0,
    hp: { current: 0, temp: 0 },
    hitDiceUsed: 0,
    deathSaves: { success: 0, fail: 0 },
    slotsUsed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    used: {},
    counters: [],
    conditions: [],
    exhaustion: 0,
    spells: { known: [], prepared: [] },
    ac: null,
    inventory: choices.inventory || '',
    money: { pp: 0, gp: choices.gold || 0, sp: 0, cp: 0 },
    languages: choices.languages || '',
    otherProfs: choices.otherProfs || '',
    personality: choices.personality || '',
    notes: '',
    history: [],
    log: [],
    createdAt: new Date().toISOString(),
  };
  ch.hp.current = maxHP(ch);
  return ch;
}
