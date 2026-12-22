// Bestiaire : chargement, fiche complète d'un monstre et réglages de la liste filtrable.
import { DB, nm, dataUrl } from '../../js/data.js';
import { esc, signed } from '../../js/ui.js';
import { crText } from '../../js/rules.js';

export let MONSTERS = [];
let byId = {};
export async function loadMonsters() {
  MONSTERS = (await (await fetch(dataUrl('monsters.json'))).json()).monsters;
  byId = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
}
export const monster = (id) => byId[id] || null;

export const ABBR = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
const KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SIZES = [['TP', 'Très petite'], ['P', 'Petite'], ['M', 'Moyenne'], ['G', 'Grande'], ['TG', 'Très grande'], ['Gig', 'Gigantesque']];
const TYPES = { aberration: 'Aberration', beast: 'Bête', celestial: 'Céleste', construct: 'Créature artificielle', dragon: 'Dragon', elemental: 'Élémentaire',
  fey: 'Fée', fiend: 'Fiélon', giant: 'Géant', humanoid: 'Humanoïde', undead: 'Mort-vivant', monstrosity: 'Monstruosité', swarm: 'Nuée', plant: 'Plante', ooze: 'Vase' };
const mod = (s) => Math.floor((s - 10) / 2);
const num = (n) => Number(n).toLocaleString('fr-FR');

export function abilityRow(scores, saves) {
  return `<div class="mj-ab">${ABBR.map((l, i) => `<span><b>${l}</b>${scores[i]} <small>(${signed(mod(scores[i]))})</small>${saves ? `<em>${signed(saves[i])}</em>` : ''}</span>`).join('')}</div>`;
}

const entry = ([n, d]) => `<p><b>${esc(n)}.</b> ${esc(d).replace(/\n+/g, '<br>')}</p>`;
const block = (title, list, intro = '') => (list?.length ? `<h4>${title}</h4>${intro}${list.map(entry).join('')}` : '');

/** Résistances, immunités et vulnérabilités en une phrase (rappel dans la fenêtre des dégâts). */
export function defenses(m) {
  return [['Vulnérable', m.vul], ['Résiste', m.res], ['Immunisé', m.imm]].filter(([, l]) => l?.length)
    .map(([t, l]) => `<b>${t} :</b> ${esc(l.join(', '))}`).join('<br>');
}

/** Fiche complète. */
export function statBlock(m) {
  const line = (t, v) => (v ? `<dt>${t}</dt><dd>${v}</dd>` : '');
  const list = (l) => (l?.length ? esc(l.join(', ')) : '');
  return `<div class="stat-block">
    <p class="hint"><i>${esc(m.tfr)}${m.sub ? ` (${esc(m.sub)})` : ''} de taille ${m.size}, ${esc(m.align)}</i> · ${esc(m.en)}</p>
    <dl class="meta">
      ${line('CA', `<b>${m.ac}</b>${m.acn ? ` (${esc(m.acn)})` : ''}`)}
      ${line('PV', `<b>${m.hp}</b> (${esc(m.hd.replace(/([+-])/g, ' $1 '))})`)}
      ${line('Vitesse', esc(m.sp))}
      ${line('FP', `<b>${crText(m.cr)}</b> (${num(m.xp)} XP) · maîtrise ${signed(m.prof)}`)}
    </dl>
    ${abilityRow(m.ab)}
    <dl class="meta">
      ${line('Sauvegardes', KEYS.map((k, i) => (m.sv?.[k] != null ? `${ABBR[i]} ${signed(m.sv[k])}` : '')).filter(Boolean).join(', '))}
      ${line('Compétences', Object.entries(m.sk || {}).map(([k, v]) => `${esc(nm(DB.skillById[k]))} ${signed(v)}`).join(', '))}
      ${line('Vulnérabilités', list(m.vul))}${line('Résistances', list(m.res))}${line('Immunités', list(m.imm))}
      ${line('États', m.ci ? `immunisé : ${esc(m.ci.map((c) => nm(DB.conditionById[c]).toLowerCase()).join(', '))}` : '')}
      ${line('Sens', `${m.sens ? `${esc(m.sens)}, ` : ''}Perception passive ${m.pp}`)}
      ${line('Langues', esc(m.lang || '—'))}
    </dl>
    ${(m.tr || []).map(entry).join('')}
    ${block('Actions', m.act)}${block('Réactions', m.rea)}
    ${block('Actions légendaires', m.leg, '<p class="hint">3 par round, une seule à la fois, à la fin du tour d\'une autre créature. Récupérées au début de son tour.</p>')}
  </div>`;
}

const CR = [['0', (c) => c === 0], ['1/8', (c) => c === 0.125], ['1/4', (c) => c === 0.25], ['1/2', (c) => c === 0.5],
  ...[1, 2, 3, 4, 5].map((n) => [String(n), (c) => c === n]), ['6 à 10', (c) => c >= 6 && c <= 10], ['11 à 16', (c) => c >= 11 && c <= 16], ['17 et +', (c) => c >= 17]];

/** Réglages de mountFilters (js/filters.js) pour les monstres. */
export function monsterFilters(extra) {
  const byName = (a, b) => a.fr.localeCompare(b.fr, 'fr');
  return {
    key: 'mj-monsters', items: MONSTERS, noun: ['monstre', 'monstres'], placeholder: 'Rechercher un monstre (français ou anglais)…',
    text: (m) => `${m.fr} ${m.en}`,
    row: (m) => `<span>${esc(m.fr)}</span><small>FP ${crText(m.cr)} · ${esc(m.tfr)} ${m.size} · CA ${m.ac} · ${m.hp} PV</small>`,
    detail: statBlock,
    sorts: { name: byName, cr: (a, b) => a.cr - b.cr || byName(a, b), crd: (a, b) => b.cr - a.cr || byName(a, b) },
    defaults: { sort: ['name'] },
    groups: [
      { id: 'sort', label: 'Trier par', one: true, options: [{ v: 'name', label: 'Nom' }, { v: 'cr', label: 'FP croissant' }, { v: 'crd', label: 'FP décroissant' }] },
      { id: 'cr', label: 'Facteur de puissance (FP)', test: (m, v) => CR.some(([k, ok]) => v.includes(k) && ok(m.cr)), options: CR.map(([k]) => ({ v: k, label: k, short: `FP ${k}` })) },
      { id: 'type', label: 'Type', test: (m, v) => v.includes(m.type), options: Object.entries(TYPES).map(([v, label]) => ({ v, label })) },
      { id: 'size', label: 'Taille', test: (m, v) => v.includes(m.size), options: SIZES.map(([v, label]) => ({ v, label })) },
      { id: 'leg', label: 'Particularités', test: (m, v) => v.every((x) => (x === 'leg' ? m.leg : /\bvol\b/.test(m.sp))), options: [{ v: 'leg', label: 'Actions légendaires' }, { v: 'fly', label: 'Vole' }] },
    ],
    ...extra,
  };
}
