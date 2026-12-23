// Lecture d'une fiche de monstre copiée depuis AideDD (règles 2014, en français). Rien n'est envoyé ni publié :
// le texte est lu sur l'appareil et le monstre rejoint « Mes monstres ».
import { DB, nm } from '../../js/data.js';
import { TYPES, SIZES, xpOf, profOf } from './monsters.js';
import { fold } from './picker.js';

// Début et fin d'un nom de capacité, quand la copie a gardé la mise en forme (gras et italique)
const A = '\u0001';
const B = '\u0002';
const BLOCKS = 'p,div,h1,h2,h3,h4,li,ul,ol,tr,table,section,article';

/** Texte d'une page ou d'un presse-papiers en HTML, une ligne par paragraphe, avec les noms de capacités marqués. */
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,svg,head,.trad,.col2,ol[itemscope]').forEach((x) => x.remove());
  const walk = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) walk.currentNode.data = walk.currentNode.data.replace(/\s+/g, ' ');
  doc.querySelectorAll('strong em, b i, strong i, b em, em strong, i b').forEach((x) => { x.textContent = A + x.textContent + B; });
  doc.querySelectorAll('br').forEach((x) => x.replaceWith('\n'));
  doc.querySelectorAll(BLOCKS).forEach((x) => { x.prepend('\n'); x.append('\n'); });
  return doc.body.textContent;
}

const TYPE_NAMES = { ...Object.fromEntries(Object.entries(TYPES).map(([k, l]) => [fold(l), k])), artificiel: 'construct', creature: 'construct', 'mort vivant': 'undead', nuee: 'swarm' };
const LABELS = [['ac', "Classe d'armure"], ['hp', 'Points de vie'], ['sp', 'Vitesse'], ['FOR', 'FOR'], ['DEX', 'DEX'], ['CON', 'CON'], ['INT', 'INT'], ['SAG', 'SAG'], ['CHA', 'CHA'],
  ['sv', 'Jets de sauvegarde'], ['sk', 'Compétences'], ['vul', 'Vulnérabilités aux dégâts'], ['res', 'Résistances aux dégâts'], ['imm', 'Immunités aux dégâts'], ['cit', 'Immunités aux états'],
  ['sens', 'Sens'], ['lang', 'Langues'], ['cr', 'Puissance'], ['prof', 'Bonus de maîtrise']];
// [titre, liste de l'app, précision ajoutée au nom]
const SECTIONS = { actions: ['act', ''], 'actions bonus': ['act', 'action bonus'], reactions: ['rea', ''], 'actions legendaires': ['leg', ''], 'actions mythiques': ['leg', 'mythique'] };
const BOOK = /^(Monster Manual|Monsters of the Multiverse|Glory of the Giants|Fizban|Rules \(|Adventures? \()/;
const END = /^Monstres D&D 5/;
// Élément d'une liste à l'intérieur d'une capacité : « 2- Rayon paralysant », « 3-4. », « • »
const ITEM = /^(•|\d+ ?[-–.)])/;

/** Tournures d'AideDD → celles des fiches du SRD, que l'app sait recalculer. */
export function wording(t) {
  return t.replace(/Attaque (au corps à corps(?: ou à distance)?|à distance) avec (une arme|un sort)/g, (_, how, what) => `Attaque ${what === 'une arme' ? "d'arme" : 'de sort'} ${how}`)
    .replace(/au toucher pour les attaques avec un sort/g, 'pour toucher avec les attaques de sort').replace(/([+−–-]) ?(\d+) au toucher/g, '$1$2 pour toucher')
    .replace(/jet de sauvegarde contre ses sorts DD/g, 'DD de sauvegarde');
}

/** Nom et texte d'une ligne qui commence une capacité ; null si elle continue la précédente. */
function opening(line, marked, colon) {
  if (ITEM.test(line.replace(/^[\u0001\u0002\s]+/, ''))) return null;
  if (line[0] === A) {
    const [n, d] = line.slice(1).split(B);
    return [n.replace(/[.:]\s*$/, '').trim(), (d || '').replace(/^\s*[.:]?\s*/, '')];
  }
  const k = /^((?:\([^)]*\)|[^.:!?()])+?)\s*\.(?:\s+(.*))?$/.exec(colon ? line.replace(' : ', '\u0003') : line);
  if (!k || !/^[A-ZÀ-ÖØ-ÞŒ]/.test(line)) return null;
  // copie mise en forme : seuls les noms sans texte (« Morsure. ») n'ont pas de gras
  if (marked && k[2]) return null;
  const words = k[1].replace(/\([^)]*\)/g, '').trim();
  if (words.length > 60 || words.split(/\s+/).length > 9 || /(^|\s)(est|sont|a|ont|peut|peuvent|doit|doivent|vivent|gagne|subit|regagne)(\s|$)/.test(words)) return null;
  const back = (t) => t.replace('\u0003', ' : ');
  return [back(k[1]).trim(), back(k[2] || '')];
}

/** « 1/4 » → 0,25 */
const crOf = (s) => { const k = /^(\d+)(?:\/(\d+))?/.exec(s || ''); return k ? Number(k[1]) / Number(k[2] || 1) : null; };
const number = (s) => { const k = /-?\d+/.exec(s || ''); return k ? Number(k[0]) : null; };
const FIX = { agrappe: 'agrippe', charme: 'charme' };

/**
 * text : texte brut, ou sortie de htmlToText. Renvoie { m, missing, bare } : le monstre, les chiffres introuvables
 * et les capacités dont la page ne donne que le nom. Renvoie null si ce n'est pas une fiche.
 */
export function readSheet(text) {
  const lines = String(text || '').replace(/\r/g, '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[’‘]/g, "'").replace(/[−–](?=\s?\d)/g, '-').split('\n')
    // un partage depuis Chrome ajoute des guillemets et l'adresse de la page
    .map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && !/^"?\s*https?:\/\/\S+$/.test(l)).map((l) => l.replace(/^["“«]\s*|\s*["”»]$/g, (q, at) => (at === 0 && /["“«]/.test(l.slice(1)) ? q : '')));
  const strip = (l) => l.replace(/[\u0001\u0002]/g, '').trim();
  let kind = null;
  const at = lines.findIndex((l) => {
    const k = /^([^\d(,]+?)(?: \(([^)]*)\))? de taille (TP|TG|Gig|[PMG])\b[^,]*(?:, (.*))?$/.exec(strip(l));
    const type = k && (TYPE_NAMES[fold(k[1])] || TYPE_NAMES[fold(k[1]).split(' ')[0]]);
    if (type) kind = { type, sub: k[2], size: k[3], align: k[4] };
    return Boolean(type);
  });
  if (!kind) return null;
  const f = {};
  let last = null;
  let i = at + 1;
  for (; i < lines.length; i++) {
    let l = strip(lines[i]);
    if (SECTIONS[fold(l)] || (f.cr && !/^Bonus de maîtrise/.test(l))) break;
    const lab = LABELS.find(([, t]) => l === t || l.startsWith(`${t} `));
    if (lab) { [last] = lab; l = l.slice(lab[1].length).trim(); f[last] = ''; }
    if (last) f[last] = `${f[last]} ${l}`.trim();
  }
  if (f.ac === undefined && f.hp === undefined) return null;
  const bonus = /Bonus de maîtrise \+?(\d+)/.exec(`${f.cr || ''} Bonus de maîtrise ${f.prof || ''}`);
  const cr = crOf(f.cr);
  const xp = /\(([\d ]+) (?:PX|XP)/.exec(f.cr || '');
  const missing = [];
  const need = (v, name, def) => { if (v === null || Number.isNaN(v)) { missing.push(name); return def; } return v; };
  const paren = (s) => /\((.*?)\)?$/.exec(s || '')?.[1] || '';
  const label = kind.type === 'swarm' ? strip(lines[at]).replace(/ de taille (?:TP|TG|Gig|[PMG])\b[^,]*,?.*$/, (x) => (/^Nuée de/.test(strip(lines[at])) ? '' : x)) : TYPES[kind.type];
  const dice = /(\d+) ?d ?(\d+)(?: ?([+-])? ?(\d+))?/.exec(paren(f.hp));
  const clean = (s) => (/^[-—–]?$/.test((s || '').trim()) ? '' : s.trim());
  const m = {
    fr: at > 0 ? strip(lines[at - 1]).slice(0, 60) : '', en: '',
    cr: need(cr, 'le FP', 1), xp: xp ? Number(xp[1].replace(/ /g, '')) : xpOf(cr ?? 1), prof: bonus ? Number(bonus[1]) : profOf(cr ?? 1),
    type: kind.type, size: SIZES.some(([s]) => s === kind.size) ? kind.size : 'M',
    kind: `${label}${kind.sub ? ` (${kind.sub})` : ''} de taille ${kind.size}, ${kind.align || 'sans alignement'}`,
    ac: need(number(f.ac), 'la CA', 10), acn: paren(f.ac).trim(), hp: need(number(f.hp), 'les PV', 1),
    hd: dice ? `${dice[1]}d${dice[2]}${dice[4] ? `${dice[3] || '+'}${dice[4]}` : ''}` : '',
    ab: ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'].map((k) => need(number(f[k]), k, 10)),
    sp: clean(f.sp), sv: [...(f.sv || '').matchAll(/(For|Dex|Con|Int|Sag|Cha)\w* ([+-]) ?(\d+)/gi)].map((k) => `${k[1][0].toUpperCase()}${k[1].slice(1).toLowerCase()} ${k[2]}${k[3]}`).filter((x, n, l) => l.findIndex((y) => y.slice(0, 3) === x.slice(0, 3)) === n).join(', '),
  };
  for (const k of ['sk', 'vul', 'res', 'imm', 'cit', 'sens', 'lang']) m[k] = clean(f[k]);
  const states = fold(m.cit).split(/,| et /).map((x) => FIX[x.trim()] || x.trim());
  m.ci = DB.conditions.filter((c) => states.includes(fold(nm(c)).replace(/e$/, '')) || states.includes(fold(nm(c)))).map((c) => c.id).sort();

  // Capacités
  const rest = lines.slice(i);
  const stop = rest.findIndex((l) => BOOK.test(strip(l)) || END.test(strip(l)));
  const body = stop < 0 ? rest : rest.slice(0, stop);
  const marked = body.some((l) => l.includes(A));
  const out = { tr: [], act: [], rea: [], leg: [] };
  const notes = [];
  let [list, tag] = ['tr', ''];
  // d'abord ce que commence chaque ligne : un titre, une capacité, ou rien (suite de la précédente)
  const parts = body.map((l) => {
    const plain = strip(l);
    const sec = SECTIONS[fold(plain)];
    if (sec) [list] = sec;
    return { plain, sec, open: sec ? null : opening(l, marked, list === 'leg') };
  });
  const end = parts.findLastIndex((x) => x.sec || x.open);
  let cur = null;
  list = 'tr';
  parts.forEach(({ plain, sec, open }, n) => {
    if (sec) { [list, tag] = sec; cur = null; return; }
    if (open) {
      cur = [`${open[0]}${tag ? ` (${tag})` : ''}`, wording(open[1].replace(/[\u0001\u0002]/g, ''))];
      out[list].push(cur);
    } else if (list === 'leg' && !cur) { /* « Le dragon peut effectuer 3 actions légendaires… » : déjà dit par l'app */
    } else if (cur && (n < end || ITEM.test(plain) || /:$/.test(cur[1]) || /\n[^\n]{1,60} : [^\n]*$/.test(cur[1]) && /^[^.]{1,60} : /.test(plain))) cur[1] += `${cur[1] ? '\n' : ''}${wording(plain)}`;
    // après la dernière capacité : texte de présentation du monstre
    else notes.push(plain);
  });
  Object.assign(m, out);
  if (notes.length) m.info = notes.join('\n');
  const bare = Object.values(out).flat().filter(([, d]) => !d).map(([n]) => n);
  for (const [k, v] of Object.entries(m)) if (k !== 'en' && k !== 'fr' && k !== 'hd' && (v === '' || (Array.isArray(v) && !v.length))) delete m[k];
  return { m, missing, bare };
}
