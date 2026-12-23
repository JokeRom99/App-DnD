// Reprise d'une capacité d'un monstre par un autre : le nom d'origine disparaît du texte, et les bonus,
// dégâts et DD sont recalculés avec les caractéristiques et la maîtrise du nouveau monstre.
const mod = (s) => Math.floor((s - 10) / 2);
const signed = (n) => (n < 0 ? String(n) : `+${n}`);
const FOR = 0, DEX = 1, CON = 2, INT = 3, SAG = 4, CHA = 5;
const L = 'A-Za-zÀ-ÖØ-öø-ÿœŒ';

// Autres mots par lesquels les fiches désignent le monstre (« Jeune dragon blanc » : « le dragon »)
const HEADS = ['dragon', 'vampire', 'fiélon', 'zombi', 'cheval', 'squelette', 'drow', 'sphinx', 'sphinge', 'araignée', 'cervidé', 'requin', 'singe', 'prêtre'];
// Noms féminins derrière « l' » : l'article ne donne pas le genre
const FEMININE = /^(araignée|ombre|épée|âme|hydre|armure|apparition|érinye|horriflamme|autrache|hyène)/i;

/** « Le gobelin » → « Le monstre », « de la liche » → « de la créature » : l'accord du reste de la phrase reste juste. */
export function neutral(text, m) {
  const full = m.fr.replace(/ \(.*/, '').toLowerCase();
  const words = full.split(' ');
  const names = words.map((_, i) => words.slice(0, words.length - i).join(' '));
  for (const h of HEADS) if (!names.includes(h) && new RegExp(`(^|[^${L}])(le |la |l'|du )${h}(?![${L}-])`, 'i').test(text)) names.push(h);
  const alt = names.sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const re = new RegExp(`(^|[^${L}])(de l'|à l'|de la |à la |le |la |l'|du |au )(?:${alt})(?![${L}-])`, 'gi');
  return text.replace(re, (all, before, art) => {
    const a = art.toLowerCase().trim();
    const fem = a.endsWith('la') || (a.endsWith("l'") && FEMININE.test(all.slice(before.length + art.length)));
    const out = fem ? { la: 'la créature', "l'": 'la créature', 'de la': 'de la créature', "de l'": 'de la créature', 'à la': 'à la créature', "à l'": 'à la créature' }[a]
      : { le: 'le monstre', "l'": 'le monstre', du: 'du monstre', "de l'": 'du monstre', au: 'au monstre', "à l'": 'au monstre' }[a];
    return before + (art[0] !== art[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out);
  });
}

/** Caractéristique d'incantation nommée dans le texte (« … est l'Intelligence »), ou null. */
function castingAbility(text) {
  const k = /caractéristique d'incantation[^.]*? est (?:l'|la |le )(Intelligence|Sagesse|Charisme)/.exec(text);
  return k ? { Intelligence: INT, Sagesse: SAG, Charisme: CHA }[k[1]] : null;
}

/** Recalcule les valeurs. Ce qui ne correspond à aucune caractéristique du monstre d'origine n'est pas touché. */
export function rescale(name, text, from, to) {
  const a = from.ab.map(mod);
  const b = to.ab.map(mod);
  const cast = castingAbility(text);
  const find = (value, order) => { const i = order.find((x) => a[x] === value); return i === undefined ? null : i; };
  let used = null; // caractéristique de l'attaque chez l'un, puis chez l'autre
  let mine = null;
  let out = text.replace(/([+−-]\d+) pour toucher/g, (all, v) => {
    const order = cast !== null ? [cast] : /Attaque de sort/.test(text) ? [CHA, SAG, INT] : /^Attaque d'arme à distance/.test(text) ? [DEX, FOR] : [FOR, DEX];
    const i = find(Number(v.replace('−', '-')) - from.prof, order);
    if (i === null) return all;
    // au corps à corps avec la Dextérité (arme de finesse, petite bête) : la meilleure des deux
    const j = i === DEX && order[0] === FOR && b[FOR] > b[DEX] ? FOR : i;
    if (!/Attaque de sort/.test(text) && cast === null) { used = i; mine = j; }
    return `${signed(to.prof + b[j])} pour toucher`;
  });
  if (used !== null) {
    let first = true;
    out = out.replace(/(\d+) \((\d+)d(\d+)(?: ([+−-]) (\d+))?\)/g, (all, avg, n, d, s, k) => {
      const bonus = k ? Number(k) * (s === '+' ? 1 : -1) : 0;
      const main = first || bonus !== 0;
      first = false;
      if (!main || bonus !== a[used]) return all;
      const v = b[mine];
      return `${Math.max(1, Math.floor(n * (Number(d) + 1) / 2) + v)} (${n}d${d}${v ? ` ${v > 0 ? '+' : '−'} ${Math.abs(v)}` : ''})`;
    });
  }
  return out.replace(/DD (de sauvegarde )?(\d+)/g, (all, s, v, at) => {
    // un test de compétence a un DD fixe : il ne dépend pas du monstre
    if (/\btest d[^.]*$/.test(out.slice(Math.max(0, at - 60), at))) return all;
    const order = cast !== null ? [cast]
      : /sort|charm|effray|terrifi|regard|chant|domin/i.test(name + text) ? [CHA, SAG, INT, CON, FOR, DEX]
        : /charge|bond|à terre|piétin|agripp/i.test(name + text) ? [FOR, CON, DEX, CHA, SAG, INT] : [CON, FOR, CHA, SAG, INT, DEX];
    const i = find(Number(v) - 8 - from.prof, order);
    return i === null ? all : `DD ${s || ''}${8 + to.prof + b[i]}`;
  });
}

/** [nom, texte] d'un monstre, tel qu'il s'écrirait pour un autre. */
export const adapt = ([name, text], from, to) => [name, rescale(name, neutral(text, from), from, to)];
