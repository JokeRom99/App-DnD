// Résumé d'une capacité : ce qui distingue les versions d'un même nom, sans relire tout le texte.

const EFFECTS = [['à terre', /à terre/], ['agrippe', /est agrippée?|agripper? la cible/], ['entrave', /entravée?/], ['empoisonne', /empoisonnée?/], ['paralyse', /paralysée?/], ['pétrifie', /pétrifi/], ['effraie', /effrayée?/],
  ['charme', /charmée?/], ['aveugle', /aveuglée?/], ['assourdit', /assourdie?/], ['étourdit', /étourdie?/], ['inconscient', /inconsciente?/], ['engloutit', /engloutie?/], ['repousse', /repoussée?|projetée?/], ['maladie', /contracte[^.]*(?:maladie|lycanthropie)|maladie[^.]*sous peine|sous peine[^.]*maladie/],
  ['malédiction', /(?:est|être|d'être) maudite?/], ['réduit les PV max', /maximum de points de vie[^.]* réduit/], ['réduit la Force', /valeur de Force/], ['soigne le monstre', /(?:monstre|il|elle|créature) (?:récupère|regagne)[^.]*points de vie/], ['ralentit', /vitesse[^.]*(?:réduite|diminue|moitié)/]];
const ABILITY = 'Force|Dextérité|Constitution|Intelligence|Sagesse|Charisme';
const DMG = /(?<![\dd])(\d+d\d+|\d+(?: \(\d+d\d+(?: [+−–-] \d+)?\))?) (?:points? de )?dégâts? (?:de |d')?(?!ou |au |en |inflig|subi)([a-zà-ÿ]+)/g;
const STOP = new Set('le la les un une des de du d l et ou à au aux en il elle qu que qui s se sa son ses ce cette dans par pour sur avec est sont si ne pas monstre créature cible'.split(' '));

/** Faits d'un texte : { main, slots: { emplacement: valeur }, tags: [effets] }. */
export function facts(name, text) {
  const attack = /pour toucher/.test(text) && /^Attaque/.test(text);
  const slots = {};
  const put = (k, v) => { if (v) slots[k] = v; };
  put('use', /\((.*)\)\s*$/.exec(name)?.[1]);
  const dmg = [...text.matchAll(DMG)].filter((x) => /\(/.test(x[1]) || attack || /subi|inflige/.test(text.slice(Math.max(0, x.index - 25), x.index)))
    .map((x, i) => {
      const before = text.slice(0, x.index);
      const v = `${x[1]} ${/^(supplémentaires|du|de)$/.test(x[2]) ? '' : x[2]}`.trim();
      // « ou 9 (1d10 + 4) à deux mains » : une autre valeur, pas un supplément
      if (i && /\bou $/.test(before)) return { alt: `ou ${v}${/^[^,.]*/.exec(text.slice(x.index + x[0].length))[0].replace(/ dans le cadre.*| si utilisée?/, '').replace('la moitié de son maximum de points de vie ou moins', 'la moitié de ses PV')}` };
      return { v, more: i > 0 && /(?:plus|et)(?: subit)? $/.test(before) && !before.slice(before.indexOf('Touché')).includes('. ') };
    });
  const heal = /récupère[^.]* (\d+ \(\d+d\d+(?: [+−–-] \d+)?\)) points? de vie/.exec(text);
  if (attack) {
    put('hit', `${/([+−–-]\d+) pour toucher/.exec(text)[1]} pour toucher`);
    put('reach', [/allonge [\d,]+ m/.exec(text)?.[0], /portée [\d,/]+ m/.exec(text)?.[0]].filter(Boolean).join(' ou '));
  } else {
    put('zone', [...new Set([...text.matchAll(/(?:(ligne|cône|cube|sphère|cylindre) (?:de|d'un rayon de)|(rayon) de) ([\d,]+ m)/g)].map((x) => `${x[1] || x[2]} ${x[3]}`))].slice(0, 2).join(' et '));
    if (!dmg.length) put('move', /d'au moins [\d,]+ m/.exec(text)?.[0].replace("d'au moins", 'élan de'));
  }
  put('save', [...new Set([...text.matchAll(new RegExp(`jets? de sauvegarde (?:de |d')(${ABILITY})[^.;]{0,12}? DD (\\d+)`, 'g'))].map((x) => `${x[1]} DD ${x[2]}`))].slice(0, 2).join(', '));
  const main = [dmg[0]?.v, ...dmg.filter((x) => x.more).slice(0, 2).map((x) => x.v)].filter(Boolean).join(' + ') || (heal ? `soigne ${heal[1]} PV` : '');
  const tags = EFFECTS.filter(([, re]) => re.test(text)).map(([l]) => l);
  const later = dmg.slice(1).find((x) => x.v && !x.more);
  if (later) tags.unshift(`puis ${later.v}`);
  for (const x of dmg) if (x.alt) tags.unshift(x.alt);
  return { main, slots, tags };
}

const short = (t) => (t.length > 110 ? `${t.slice(0, 110).replace(/\s+\S*$/, '')}…` : t);

/** Passages d'un texte dont les mots ne se retrouvent pas dans la plupart des autres. */
function unusual(texts) {
  const split = (t) => t.split(/\s+/).filter(Boolean);
  const bare = (w) => w.toLowerCase().replace(/^.*['’]/, '').replace(/[^a-zà-ÿœ\d/+]/g, '');
  const freq = new Map();
  for (const t of texts) for (const w of new Set(split(t).map(bare))) freq.set(w, (freq.get(w) || 0) + 1);
  return texts.map((t) => {
    const words = split(t);
    const rare = words.map((w) => { const b = bare(w); return b && !STOP.has(b) && freq.get(b) <= texts.length / 2; });
    const runs = [];
    for (let i = 0; i < words.length; i++) {
      if (!rare[i]) continue;
      let j = i;
      // on enjambe jusqu'à trois mots ordinaires pour garder un passage lisible
      for (let k = i + 1; k < words.length && k - j <= 4; k++) if (rare[k]) j = k;
      // un nombre ne va pas sans son unité
      if (/\d$/.test(words[j])) j += /^points$/.test(words[j + 1]) ? 3 : /^(m|km|cm|kg|minutes?|heures?|jours?|dégâts|ans)\b/.test(words[j + 1] || '') ? 1 : 0;
      const from = i && STOP.has(bare(words[i - 1])) ? i - 1 : i;
      runs.push(words.slice(from, j + 1).join(' ').replace(/^[^\wà-ÿÀ-ß+]+|[\s,;:.(]+$/g, ''));
      i = j;
    }
    return short(runs.slice(0, 3).join(' … '));
  });
}

/** Contenu d'une liste de sorts, sans la phrase d'introduction. */
function spells(text) {
  const intro = [/niveau (\d+)/.exec(text.split('\n')[0])?.[0], /sorts de (magicien|clerc|druide|barde|ensorceleur|sorcier|paladin|rôdeur)/.exec(text)?.[1], new RegExp(ABILITY).exec(text)?.[0]].filter(Boolean).join(', ');
  const rows = text.split('\n').slice(1).map((l) => l.replace(/\*.*$| ?\*(?=,)/, '').replace(/^[^:]*: ?/, ''));
  // les sorts les plus rares sont en bas de la liste
  return { intro, list: rows.reverse().filter(Boolean).join(', ') };
}

/**
 * Compare les versions d'un même nom. versions : [[nom, texte], …].
 * Renvoie { common: [ce qui vaut pour toutes sauf indication contraire], rows: [{ title, tags, note }] }.
 */
export function compare(versions) {
  const list = versions.map(([n, t]) => facts(n, t));
  const common = [];
  const hide = {};
  for (const k of ['use', 'hit', 'reach', 'zone', 'move', 'save']) {
    if (!list.every((f) => f.slots[k])) continue;
    const n = {};
    for (const f of list) n[f.slots[k]] = (n[f.slots[k]] || 0) + 1;
    const [v, c] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    if (c > list.length / 2) { hide[k] = v; common.push(v); }
  }
  const all = (list[0].tags || []).filter((t) => list.every((f) => f.tags.includes(t)));
  common.push(...all);
  const sameMain = list.every((f) => f.main === list[0].main);
  if (sameMain && list[0].main) common.push(list[0].main);
  const rows = list.map((f, i) => {
    const s = /^Sorts/.test(versions[i][0]) && spells(versions[i][1]);
    if (s && s.list) return { title: s.intro, tags: f.slots.use && f.slots.use !== hide.use ? [f.slots.use] : [], note: s.list };
    const tags = [...Object.entries(f.slots).filter(([k, v]) => hide[k] !== v).map(([, v]) => v), ...f.tags.filter((t) => !all.includes(t))];
    return { title: sameMain ? '' : f.main, tags, note: '' };
  });
  // versions que les étiquettes ne suffisent pas à distinguer : on cite les mots qui changent
  const by = new Map();
  rows.forEach((r, i) => { if (r.note) return; const k = `${r.title}|${r.tags.join('|')}`; by.set(k, [...(by.get(k) || []), i]); });
  const wide = unusual(versions.map(([, t]) => t));
  for (const ids of by.values()) {
    const near = ids.length > 1 ? unusual(ids.map((i) => versions[i][1])) : null;
    ids.forEach((i, j) => {
      if (near) rows[i].note = near[j] || (near.some(Boolean) ? 'version de base' : '');
      // effet que les étiquettes ne savent pas nommer
      else if (!rows[i].title && !rows[i].tags.length) rows[i].note = wide[i];
      else if (!list[i].tags.length && /Touché : [^.]*\. \S/.test(versions[i][1])) rows[i].note = short(versions[i][1].replace(/^.*?Touché : [^.]*\. /, ''));
    });
  }
  for (const r of rows) {
    if (r.title) continue;
    if (r.tags.length) r.title = r.tags.shift();
    else { r.title = r.note || 'version de base'; r.note = ''; }
  }
  return { common, rows };
}
