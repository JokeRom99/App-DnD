// « Attaques multiples » : la phrase est composée à partir des attaques du monstre.
import { esc } from '../../js/ui.js';

const NUM = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
export const isMulti = ([n]) => /^Attaques multiples/.test(n);
export const isAttack = ([n, t]) => Boolean(n) && /pour toucher/.test(t) && !isMulti([n]);
const word = (n) => NUM[n] || String(n);
const label = (n) => n.replace(/ ?\(.*$/, '').trim();
const of = (n) => (/^[aeiouyàâéèêëîïôûœæ]/i.test(n) ? `d'${n}` : `de ${n}`);

/** counts : [[nom, nombre], …]. Une seule attaque ne fait pas des attaques multiples : renvoie ''. */
export function compose(counts, subject = 'Le monstre') {
  const by = new Map(); // deux attaques du même nom (deux formes d'un lycanthrope) comptent ensemble
  for (const [n, c] of counts) if (c) by.set(label(n), (by.get(label(n)) || 0) + c);
  const total = [...by.values()].reduce((a, b) => a + b, 0);
  if (total < 2) return '';
  if (by.size === 1) return `${subject} effectue ${word(total)} attaques ${of([...by.keys()][0])}.`;
  const parts = [...by].map(([n, c]) => `${word(c)} ${of(n)}`);
  return `${subject} effectue ${word(total)} attaques : ${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}.`;
}

/** Relit dans une phrase le nombre de chaque attaque. */
export function counts(text, names) {
  const seen = new Set();
  return names.map((full) => {
    const n = label(full);
    if (seen.has(n)) return 0;
    seen.add(n);
    const safe = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const k = new RegExp(`(?<![\\da-zà-ÿ])(${NUM.slice(1).join('|')}|\\d+) (?:attaques? )?(?:de |d')${safe}(?![a-zà-ÿ])`, 'i').exec(text);
    return k ? Math.max(NUM.indexOf(k[1].toLowerCase()), Number(k[1]) || 0) : 0;
  });
}

// l'ordre des attaques ne compte pas
const plain = (t) => t.replace(/^.*? effectue /, '').replace(' de corps à corps', '').trim().replace(/\.$/, '').split(/ : |, | et /).sort().join();
/** Vrai si la phrase dit seulement combien de fois frapper : on peut la récrire sans rien perdre. */
export const simple = (text, list) => !text.trim() || plain(text) === plain(compose(list));
export const subjectOf = (text) => /^(.+?) effectue /.exec(text)?.[1] || 'Le monstre';

/** Lignes − / + de la carte. rows : [[nom, texte, nombre], …] */
export const multiRows = (rows) => rows.map(([n, t, c], i) => `<div class="mu-row" data-i="${i}"><span>${esc(label(n))}<small>${esc(/Touché : (\d+(?: \([^)]*\))?)/.exec(t)?.[1] || '')}</small></span>
  <button type="button" data-e="mu" data-d="-1" aria-label="Une attaque de ${esc(label(n))} en moins" ${c ? '' : 'disabled'}>−</button><b aria-live="polite">${c}</b><button type="button" data-e="mu" data-d="1" aria-label="Une attaque de ${esc(label(n))} en plus">+</button></div>`).join('');
