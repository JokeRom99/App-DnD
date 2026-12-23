// Bestiaire : chargement, fiche complète d'un monstre et réglages de la liste filtrable.
import { dataUrl } from '../../js/data.js';
import { esc, signed } from '../../js/ui.js';
import { db, isFav } from './store.js';
import { crText } from '../../js/rules.js';

export let MONSTERS = [];
let srd = [];
let byId = {};
export async function loadMonsters() {
  const [full, brief] = await Promise.all(['monsters.json', 'monsters-extra.json'].map(async (f) => (await (await fetch(dataUrl(f))).json()).monsters));
  srd = [...full, ...brief];
  refreshMonsters();
}
/** Réunit les monstres du SRD, les fiches courtes (chiffres seulement) et ceux du MJ. À appeler après chaque changement de ces derniers. */
export function refreshMonsters() {
  MONSTERS = [...srd, ...db().custom.filter(readable)];
  byId = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
}
/** Une sauvegarde abîmée ou modifiée à la main ne doit pas bloquer tout le bestiaire. */
const readable = (m) => /^perso-\w+$/.test(m?.id) && typeof m.fr === 'string' && typeof m.kind === 'string' && TYPES[m.type] && SIZES.some(([s]) => s === m.size)
  && [m.cr, m.xp, m.prof, m.ac, m.hp].every(Number.isFinite) && Array.isArray(m.ab) && m.ab.length === 6 && m.ab.every(Number.isFinite);
export const monster = (id) => byId[id] || null;

export const ABBR = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
export const SIZES = [['TP', 'Très petite'], ['P', 'Petite'], ['M', 'Moyenne'], ['G', 'Grande'], ['TG', 'Très grande'], ['Gig', 'Gigantesque']];
export const TYPES = { aberration: 'Aberration', beast: 'Bête', celestial: 'Céleste', construct: 'Créature artificielle', dragon: 'Dragon', elemental: 'Élémentaire',
  fey: 'Fée', fiend: 'Fiélon', giant: 'Géant', humanoid: 'Humanoïde', undead: 'Mort-vivant', monstrosity: 'Monstruosité', swarm: 'Nuée', plant: 'Plante', ooze: 'Vase' };
// Où on le rencontre : milieux du monde matériel, et plans d'existence d'où il vient ou où il vit
export const ENVS = { arctic: 'Arctique', mountain: 'Montagne', hill: 'Colline', forest: 'Forêt', plain: 'Plaine', desert: 'Désert', swamp: 'Marais', coast: 'Côte', water: "Sous l'eau", under: 'Souterrains', city: 'Ville', any: 'Partout' };
export const PLANES = { fey: 'Féerie', shadow: 'Gisombre', elem: 'Plans élémentaires', abyss: 'Abysses', hells: 'Neuf Enfers', lower: 'Autres plans inférieurs', upper: 'Plans supérieurs', astral: 'Plan Astral', other: 'Autres plans' };
/** Milieux ('env') ou plans ('pla') d'un monstre ; une variante sans choix garde ceux du monstre d'origine. */
export function placesOf(m, k) {
  const l = m[k] || (m.base && srd.find((x) => x.fr === m.base)?.[k]);
  return Array.isArray(l) ? l : [];
}
// FP possibles et PX correspondants (table du SRD)
const XP = { 0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000,
  16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
export const CRS = Object.keys(XP).map(Number).sort((a, b) => a - b);
export const xpOf = (cr) => XP[cr] ?? 0;
export const profOf = (cr) => Math.max(2, Math.ceil(cr / 4) + 1);
const mod = (s) => Math.floor((s - 10) / 2);
const num = (n) => Number(n).toLocaleString('fr-FR');

export function abilityRow(scores, saves) {
  return `<div class="mj-ab">${ABBR.map((l, i) => `<span><b>${l}</b>${scores[i]} <small>(${signed(mod(scores[i]))})</small>${saves ? `<em>${signed(saves[i])}</em>` : ''}</span>`).join('')}</div>`;
}

const entry = ([n, d]) => `<p><b>${esc(n)}.</b> ${esc(d).replace(/\n+/g, '<br>')}</p>`;
const block = (title, list, intro = '') => (list?.length ? `<h4>${title}</h4>${intro}${list.map(entry).join('')}` : '');

/** Résistances, immunités et vulnérabilités en une phrase (rappel dans la fenêtre des dégâts). */
export function defenses(m) {
  return [['vul', 'Vulnérable', '×2'], ['res', 'Résiste', '½'], ['imm', 'Immunisé', '×0']].filter(([k]) => m[k])
    .map(([k, t, x]) => `<p class="def-${k}"><b>${t} <i>${x}</i></b> ${esc(m[k])}</p>`).join('');
}

/** Bouton « favori » d'une fiche. */
export const favButton = (id) => `<button type="button" class="block fav-btn ${isFav(id) ? 'on' : ''}" data-fav="${id}" aria-pressed="${isFav(id)}">${isFav(id) ? '★ Favori' : '☆ Ajouter aux favoris'}</button>`;

/** Lien vers la fiche AideDD (règles 2014) ; pour une variante, celle du monstre d'origine. */
function aideLink(m) {
  const slug = m.aide || (m.base && srd.find((x) => x.fr === m.base)?.aide);
  return slug ? `<a class="aide" href="https://www.aidedd.org/dnd/monstres.php?vf=${encodeURIComponent(slug)}" target="_blank" rel="noopener">${m.brief ? 'Lire ses capacités sur AideDD' : `Fiche AideDD${m.own ? " du monstre d'origine" : ''}`} ↗</a>` : '';
}

/** Fiche complète. */
export function statBlock(m) {
  const line = (t, v) => (v ? `<dt>${t}</dt><dd>${v}</dd>` : '');
  const text = (t, v) => line(t, v && esc(v));
  return `<div class="stat-block">
    <p class="hint"><i>${esc(m.kind)}</i> · ${m.own ? `créé par toi${m.base ? `, d'après ${esc(m.base)}` : ''}` : esc(m.en)}</p>
    <dl class="meta">
      ${line('CA', `<b>${m.ac}</b>${m.acn ? ` ${esc(m.acn.includes('(') ? m.acn : `(${m.acn})`)}` : ''}`)}
      ${line('PV', `<b>${m.hp}</b>${m.hd ? ` (${esc(m.hd.replace(/([+-])/g, ' $1 '))})` : ''}`)}
      ${text('Vitesse', m.sp)}
      ${line('FP', `<b>${crText(m.cr)}</b> (${num(m.xp)} PX) · maîtrise ${signed(m.prof)}`)}
    </dl>
    ${abilityRow(m.ab)}
    <dl class="meta">
      ${text('Sauvegardes', m.sv)}${text('Compétences', m.sk)}
      ${text('Vulnérabilités', m.vul)}${text('Résistances', m.res)}${text('Immunités', m.imm)}${line('États', m.cit && `immunisé : ${esc(m.cit)}`)}
      ${text('Sens', m.sens)}${text('Langues', m.lang)}
      ${text('Milieu', placesOf(m, 'env').map((x) => ENVS[x]).filter(Boolean).join(', '))}${text('Plan', placesOf(m, 'pla').map((x) => PLANES[x]).filter(Boolean).join(', '))}
    </dl>
    ${(m.tr || []).map(entry).join('')}
    ${block('Actions', m.act)}${block('Réactions', m.rea)}
    ${block('Actions légendaires', m.leg, '<p class="hint">3 par round, une seule à la fois, à la fin du tour d\'une autre créature. Récupérées au début de son tour.</p>')}
    ${m.var ? `<div class="variant">${m.var.map(entry).join('')}</div>` : ''}
    ${m.info ? `<p class="hint">${esc(m.info).replace(/\n+/g, '<br>')}</p>` : ''}
    ${m.brief ? `<p class="chosen">Fiche courte${m.book ? `, d'après <i>${esc(m.book)}</i>` : ''} : les chiffres sont là, mais pas ses capacités.${m.hasLeg ? ' Il a des actions légendaires.' : ''}</p>` : ''}
    ${aideLink(m)}
    ${m.brief ? `<a class="button block" href="#/monstre/importer/${m.id}">Importer ses capacités</a>` : ''}
  </div>`;
}

/** Bonus au jet de sauvegarde de Constitution. */
export function conSaveOf(m) {
  const k = /Con ([+−-])\s?(\d+)/.exec(m.sv || '');
  return k ? (k[1] === '+' ? 1 : -1) * Number(k[2]) : mod(m.ab[2]);
}

const CR = [['0', (c) => c === 0], ['1/8', (c) => c === 0.125], ['1/4', (c) => c === 0.25], ['1/2', (c) => c === 0.5],
  ...[1, 2, 3, 4, 5].map((n) => [String(n), (c) => c === n]), ['6 à 10', (c) => c >= 6 && c <= 10], ['11 à 16', (c) => c >= 11 && c <= 16], ['17 et +', (c) => c >= 17]];

export const CR_TESTS = Object.fromEntries(CR);

const ALPHA = new Intl.Collator('fr'); // bien plus rapide que localeCompare sur toute la liste
/** Filtres, tris et ligne de liste des monstres, pour le bestiaire et l'écran de choix. */
export function monsterFilters() {
  const byName = (a, b) => ALPHA.compare(a.fr, b.fr);
  return {
    text: (m) => `${m.fr} ${m.en || ''} ${m.alt || ''} ${m.base || ''}`,
    row: (m) => `<span>${esc(m.fr)}${m.own ? ' <em class="own">perso</em>' : m.brief ? ' <em class="own brief">courte</em>' : ''}</span><small>FP ${crText(m.cr)} · ${TYPES[m.type]} ${m.size} · CA ${m.ac} · ${m.hp} PV</small>`,
    sorts: { name: byName, cr: (a, b) => a.cr - b.cr || byName(a, b), crd: (a, b) => b.cr - a.cr || byName(a, b) },
    groups: [
      { id: 'sort', label: 'Trier par', one: true, options: [{ v: 'name', label: 'Nom' }, { v: 'cr', label: 'FP croissant' }, { v: 'crd', label: 'FP décroissant' }] },
      ...[['env', 'Milieu', ENVS], ['pla', "Plan d'existence", PLANES]].map(([id, label, o]) => ({ id, label, test: (m, v) => placesOf(m, id).some((x) => v.includes(x)), options: Object.entries(o).map(([v, l]) => ({ v, label: l })) })),
      { id: 'cr', label: 'Facteur de puissance (FP)', test: (m, v) => CR.some(([k, ok]) => v.includes(k) && ok(m.cr)), options: CR.map(([k]) => ({ v: k, label: k, short: `FP ${k}` })) },
      { id: 'type', label: 'Type', test: (m, v) => v.includes(m.type), options: Object.entries(TYPES).map(([v, label]) => ({ v, label })) },
      { id: 'size', label: 'Taille', test: (m, v) => v.includes(m.size), options: SIZES.map(([v, label]) => ({ v, label })) },
      { id: 'leg', label: 'Particularités', test: (m, v) => v.every((x) => (x === 'leg' ? m.leg || m.hasLeg : x === 'full' ? !m.brief : x === 'fav' ? isFav(m.id) : x === 'own' ? m.own : /\bvol\b/.test(m.sp))), options: [...(MONSTERS.some((m) => m.own) ? [{ v: 'own', label: 'Mes monstres' }] : []), { v: 'fav', label: '★ Favoris' }, { v: 'full', label: 'Fiches complètes' }, { v: 'leg', label: 'Actions légendaires' }, { v: 'fly', label: 'Vole' }] },
    ],
  };
}
