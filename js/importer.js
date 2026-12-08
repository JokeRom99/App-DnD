// Lecture de textes copiés-collés (page web, PDF) pour créer des contenus personnalisés.
// Aucune dépendance au navigateur : ce module fonctionne aussi hors de la page.

const ABILITY_WORDS = {
  force: 'str', dextérité: 'dex', constitution: 'con', intelligence: 'int', sagesse: 'wis', charisme: 'cha',
};

export const CLASS_WORDS = {
  barbare: 'barbarian', barde: 'bard', clerc: 'cleric', druide: 'druid', guerrier: 'fighter', moine: 'monk',
  paladin: 'paladin', rôdeur: 'ranger', roublard: 'rogue', ensorceleur: 'sorcerer', occultiste: 'warlock', magicien: 'wizard',
};

/**
 * Répare les ligatures « fi » et « fl » perdues lors d'un copier depuis un PDF
 * (elles apparaissent comme le caractère �).
 */
export function fixLigatures(text) {
  return text.replace(/([\p{L}'’]*)�([\p{L}]*)/gu, (_, pre, rest) => {
    const p = pre.toLowerCase();
    const r = rest.toLowerCase();
    let fl = false;
    if (/^(èch|èt|ê|amm|amb|amm|ag|ash|anc|ux|uen|uid|ott|ou[^r]|ou$|eur|ex|éch|étr|éau|eu|umph|et$|et[^t])/.test(r)) fl = true;
    if (/^ig/.test(r)) fl = true; // infliger, affliger
    if (r === 'e' || r === 'es' || r === 'ent' || r === 'er') fl = /(f|n|u)$/.test(p) && !/(modi|signi|véri|gra|ti|di|cati|cri)$/.test(p); // souffle, gonfle
    if (/^an/.test(r)) fl = /(uf|gon|sif)$/.test(p);
    if (/^l/.test(r)) fl = false; // filet, filtrer, filou
    return pre + (fl ? 'fl' : 'fi') + rest;
  });
}

/** Retire les en-têtes et pieds de page d'une page imprimée, répare les ligatures. */
export function cleanLines(text) {
  return fixLigatures(text.replace(/\r/g, ''))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => !/^\d{2}\/\d{2}\/\d{4},? \d{1,2}:\d{2}$/.test(l)
      && !/» Donjons & Dragons/.test(l)
      && !/^\d+ sur \d+$/.test(l)
      && !/^https?:\/\//.test(l));
}

/** Regroupe des lignes en paragraphes (les retours à la ligne d'un PDF ne sont pas des paragraphes). */
export function toParagraphs(lines) {
  const out = [];
  for (const line of lines) {
    if (!line) continue;
    const prev = out[out.length - 1];
    const startsNew = !prev || /[.!?:»)]$/.test(prev) && (/^[\p{Lu}•\d«(-]/u.test(line))
      || /^[•\-–]/.test(line);
    if (startsNew) out.push(line); else out[out.length - 1] = `${prev} ${line}`;
  }
  return out.map((p) => p.replace(/^[•–]\s*/, '- '));
}

function levelIn(text) {
  const head = text.slice(0, 220);
  if (/prérequis/i.test(head.slice(0, 40))) return null;
  const m = head.match(/niveau (\d{1,2})/i);
  return m ? Number(m[1]) : null;
}

function isTitleLike(line) {
  // « Conduit divin : charme des animaux et des plantes » : titre composé, un peu plus long.
  const compound = / : /.test(line);
  if (!line || line.length > (compound ? 62 : 55) || line.length < 3) return false;
  if (!/^[\p{Lu}]/u.test(line)) return false;
  if (/[.,;:]$/.test(line)) return false;
  if (/^\d/.test(line)) return false;
  if (line.split(' ').length > (compound ? 10 : 8)) return false;
  if (/(^|\s)\p{L}( \p{L}){2,}/u.test(line)) return false; // en-tête de tableau aux lettres espacées
  if (/de niveau \d+$/i.test(line)) return false;
  return true;
}

/** Devine la classe à partir du texte (en-tête « Guerrier » Donjons… » ou nom de classe). */
export function guessClass(text) {
  const head = text.slice(0, 400).toLowerCase();
  const m = head.match(/^\s*([\p{L}]+) » donjons/mu);
  if (m && CLASS_WORDS[m[1]]) return CLASS_WORDS[m[1]];
  let best = null;
  let count = 0;
  for (const [word, id] of Object.entries(CLASS_WORDS)) {
    const n = (text.toLowerCase().match(new RegExp(`\\b${word}`, 'g')) || []).length;
    if (n > count) { best = id; count = n; }
  }
  return best;
}

/**
 * Découpe un texte en sous-classes. Chaque section commence par « ➥ » (pages AideDD) ;
 * sans ce repère, tout le texte est lu comme une seule sous-classe dont la première ligne est le nom.
 * Renvoie [{ name, desc: [paragraphes], features: [{ level, name, desc: [paragraphes] }] }].
 */
export function parseSubclasses(text, defaultLevel = 3) {
  const lines = cleanLines(text);
  let sections = [];
  if (lines.some((l) => l.startsWith('➥'))) {
    let cur = null;
    for (const l of lines) {
      if (l.startsWith('➥')) { cur = { name: l.replace(/^➥\s*/, ''), lines: [] }; sections.push(cur); } else if (cur) cur.lines.push(l);
    }
  } else {
    const first = lines.findIndex((l) => l);
    sections = [{ name: lines[first] || 'Sous-classe', lines: lines.slice(first + 1) }];
  }
  const result = [];
  for (const s of sections) {
    const parsed = parseSection(s.lines, defaultLevel);
    if (parsed.features.some((f) => f.explicit)) {
      result.push({ name: s.name, desc: parsed.desc, features: parsed.features.map(({ explicit, ...f }) => f) });
    }
  }
  return result;
}

function parseSection(lines, defaultLevel) {
  const blocks = [{ title: null, lines: [] }];
  const meaningful = lines.filter(Boolean);
  for (let i = 0; i < meaningful.length; i++) {
    const l = meaningful[i];
    const prev = meaningful[i - 1] || '';
    const next = meaningful.slice(i + 1, i + 4).join(' ');
    const afterSentence = !prev || /[.!?»)]$/.test(prev);
    const nextLooksLikeText = /^[\p{Lu}«]/u.test(meaningful[i + 1] || '');
    const announcesLevel = levelIn(next) !== null && /^(à partir|au niveau|dès|quand|lorsque|lorsqu|une fois|vous|capacité)/i.test(meaningful[i + 1] || '');
    if (isTitleLike(l) && ((afterSentence && nextLooksLikeText) || announcesLevel)) {
      blocks.push({ title: l, lines: [] });
    } else {
      blocks[blocks.length - 1].lines.push(l);
    }
  }
  const desc = toParagraphs(blocks[0].lines);
  const features = [];
  let lastLevel = null;
  for (const b of blocks.slice(1)) {
    const paras = toParagraphs(b.lines);
    const lv = levelIn(paras.join(' '));
    const level = lv ?? lastLevel ?? defaultLevel;
    if (lv) lastLevel = lv;
    let title = b.title;
    if (title === title.toUpperCase()) title = title.charAt(0) + title.slice(1).toLowerCase();
    features.push({ level, name: title, desc: paras, explicit: lv !== null });
  }
  // Une capacité sans niveau placée avant la première capacité datée prend le niveau de celle-ci.
  const firstIndex = features.findIndex((f) => f.explicit);
  if (firstIndex > 0) for (const f of features.slice(0, firstIndex)) f.level = features[firstIndex].level;
  return { desc, features };
}

/** Lit une race ou une sous-race : nom, bonus, vitesse, taille, langues, description. */
export function parseRace(text) {
  const lines = cleanLines(text).filter(Boolean);
  const name = (lines[0] || '').replace(/^➥\s*/, '');
  const paras = toParagraphs(lines.slice(1));
  const all = paras.join(' ');
  const bonuses = {};
  const abil = '(force|dextérité|constitution|intelligence|sagesse|charisme)';
  for (const m of all.matchAll(new RegExp(`valeurs? de ${abil}((?:,? (?:et )?(?:de |d')?${abil})*) augmente(?:nt)? (?:toutes )?de (\\d)`, 'gi'))) {
    const n = Number(m[m.length - 1]);
    const names = [m[1], ...(m[2] || '').split(/,| et /)].map((x) => x.replace(/^\s*(de |d')/, '').trim().toLowerCase()).filter(Boolean);
    for (const w of names) if (ABILITY_WORDS[w]) bonuses[ABILITY_WORDS[w]] = (bonuses[ABILITY_WORDS[w]] || 0) + n;
  }
  const out = { name, bonuses, desc: paras.join('\n') };
  const sp = all.match(/vitesse (?:de base )?(?:au sol )?(?:est )?de (\d+(?:,\d+)?) m/i);
  if (sp) out.speed = Math.round(parseFloat(sp[1].replace(',', '.')) / 0.3 / 5) * 5;
  if (/taille (?:est )?(?:de catégorie )?(petite|P\b)/i.test(all)) out.size = 'Small';
  else if (/taille (?:est )?(?:de catégorie )?(moyenne|M\b)/i.test(all)) out.size = 'Medium';
  const lang = paras.find((p) => /^langues?\b/i.test(p));
  if (lang) out.languages = lang.replace(/^langues?\.?\s*/i, '');
  return out;
}
