// Forme sauvage du druide : liste des formes possibles (bêtes du SRD), avec filtres et fiche de chaque bête.
import { nm } from './data.js';
import * as R from './rules.js';
import { esc } from './ui.js';

const ATTACKS = { Bite: 'Morsure', Claw: 'Griffe', Claws: 'Griffes', Tusk: 'Défense', Hooves: 'Sabots', Ram: 'Coup de bélier',
  Sting: 'Dard', Tentacles: 'Tentacules', Beak: 'Bec', Fist: 'Poing', Rock: 'Rocher', Talons: 'Serres', Gore: 'Coup de corne',
  Constrict: 'Constriction', Slam: 'Coup', Stomp: 'Piétinement', Tail: 'Queue', Touch: 'Toucher', 'Blood Drain': 'Absorption de sang', Web: 'Toile' };
const DMG = { piercing: 'perforants', slashing: 'tranchants', bludgeoning: 'contondants', poison: 'de poison', fire: 'de feu', acid: "d'acide", cold: 'de froid' };
const SIZE = { Tiny: 'Très petite (TP)', Small: 'Petite (P)', Medium: 'Moyenne (M)', Large: 'Grande (G)', Huge: 'Très grande (TG)', Gargantuan: 'Gigantesque (Gig)' };
const MOVES = [['swim', 'Nage', 'nage'], ['climb', 'Escalade', 'escalade'], ['fly', 'Vol', 'vol'], ['burrow', 'Fouissement', 'fouissement']];
const ABIL = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];

const meters = (ft) => String(Math.round(ft * 0.3 * 10) / 10).replace('.', ',');
const mod = (s) => { const m = Math.floor((s - 10) / 2); return (m >= 0 ? '+' : '') + m; };
const fold = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function speedText(sp) {
  return [...(sp.walk ? [`${meters(sp.walk)} m`] : []), ...MOVES.filter(([k]) => sp[k]).map(([k, , fr]) => `${fr} ${meters(sp[k])} m`)].join(', ');
}

function attackText(b, a) {
  const name = ATTACKS[a.n] || a.n;
  const dmg = a.dmg.map((d) => `${d.d.replace(/([+-])/, ' $1 ')} ${DMG[d.t] || d.t}`).join(' + ');
  const reach = a.reach ? (a.r ? `portée ${a.reach.split('/').map(meters).join('/')} m` : `allonge ${meters(a.reach)} m`) : '';
  const extra = b.more?.atk?.[a.n];
  return `<li><b>${esc(name)}${a.rc ? ` (recharge ${a.rc})` : ''}</b> +${a.b} au toucher${reach ? `, ${reach}` : ''}${dmg ? ` · ${esc(dmg)}` : ''}${extra ? ` ; ${esc(extra)}` : ''}</li>`;
}

function beastCard(b, elemental) {
  const more = b.more || {};
  const moves = MOVES.filter(([k]) => b.speed[k]).map(([k]) => k).join(' ');
  return `<details class="eq-det ws-beast" data-moves="${moves}" data-name="${esc(fold(`${b.fr || ''} ${b.en}`))}">
    <summary><span class="eq-plus" aria-hidden="true"></span>${esc(nm(b))}
      <small>CA ${b.ac} · ${b.hp} PV · ${esc(speedText(b.speed))}</small></summary>
    <dl class="meta"><dt>Taille</dt><dd>${SIZE[b.size] || esc(b.size)}</dd><dt>PV</dt><dd>${b.hp} (${esc(b.hd)})</dd>
      <dt>Vitesse</dt><dd>${esc(speedText(b.speed))}</dd><dt>FP</dt><dd>${R.crText(b.cr)}</dd></dl>
    <div class="ws-ab">${ABIL.map((l, k) => `<span><b>${l}</b>${b.ab[k]} <small>(${mod(b.ab[k])})</small></span>`).join('')}</div>
    ${more.multi ? `<p><b>Attaques multiples :</b> ${esc(more.multi)}.</p>` : ''}
    ${b.atk.length ? `<ul class="ws-list">${b.atk.map((a) => attackText(b, a)).join('')}</ul>` : ''}
    ${(more.acts || []).map(([n, d]) => `<p><b>${esc(n)}.</b> ${esc(d)}</p>`).join('')}
    ${(more.traits || []).map(([n, d]) => `<p><b>${esc(n)}.</b> ${esc(d)}</p>`).join('')}
    <p class="hint">${elemental ? 'Coûte 2 utilisations de Forme sauvage. ' : ''}Tu gardes ton Int, ta Sag et ton Cha, tes maîtrises et tes capacités ;
      tu reprends ta forme quand la bête tombe à 0 PV, et les dégâts en trop passent sur tes PV.</p>
  </details>`;
}

/** Ligne résumée sous le titre de la capacité. */
export function wildShapeLine(ch) {
  const w = R.wildShapeForms(ch);
  const limits = [`FP ${R.crText(w.cr)} max`, w.noFly && w.noSwim ? 'ni vol ni nage' : w.noFly ? 'pas de vol' : ''].filter(Boolean).join(' · ');
  return `<span class="ws-line">🐾 ${w.beasts.length} formes possibles · ${limits}${w.elementals.length ? ' · + élémentaires' : ''}</span>`;
}

/** Règle de la Forme sauvage au niveau du druide (affichée dans les détails de la ressource). */
export function wildShapeRule(ch) {
  const w = R.wildShapeLimits(ch);
  return w.moon
    ? `<b>Niveau ${ch.level}, Cercle de la Lune :</b> bêtes de FP ${R.crText(w.cr)} maximum${w.noFly ? ', sans vitesse de vol' : ''}${w.noSwim ? ' ni de nage' : ''}.
      <span class="hint">(niv. 2 : FP 1 · niv. 6 : FP = niveau ÷ 3 · niv. 10 : élémentaires)</span>`
    : `<b>Niveau ${ch.level} :</b> bêtes de FP ${R.crText(w.cr)} maximum${w.noFly ? ', sans vitesse de vol' : ''}${w.noSwim ? ' ni de nage' : ''}.
      <span class="hint">(niv. 2 : FP 1/4, ni vol ni nage · niv. 4 : FP 1/2, pas de vol · niv. 8 : FP 1)</span>`;
}

/** Encadré des formes possibles : ce qui sert à choisir la forme (la règle est dans la ressource). */
export function wildShapeBox(ch) {
  const w = R.wildShapeForms(ch);
  const crs = [...new Set(w.beasts.map((b) => b.cr))].sort((a, b) => b - a);
  const groups = crs.map((cr, i) => {
    const list = w.beasts.filter((b) => b.cr === cr).sort((a, b) => nm(a).localeCompare(nm(b), 'fr'));
    return `<div class="ws-group" data-cr="${cr}" ${i ? 'hidden' : ''}><h4 class="act-sub">FP ${R.crText(cr)} <small>(${list.length})</small></h4>${list.map((b) => beastCard(b)).join('')}</div>`;
  }).join('');
  const elem = w.elementals.length ? `<div class="ws-group" data-cr="elem" hidden><h4 class="act-sub">Élémentaires <small>(2 utilisations)</small></h4>
    ${w.elementals.map((b) => beastCard(b, true)).join('')}</div>` : '';
  const moves = MOVES.filter(([k]) => w.beasts.some((b) => b.speed[k]));
  return `<div class="ws-box">
    <div class="chips ws-chips">
      ${crs.map((cr, i) => `<button class="chip ws-cr ${i ? '' : 'on'}" data-act="ws-cr" data-cr="${cr}" aria-pressed="${!i}">FP ${R.crText(cr)}</button>`).join('')}
      ${w.elementals.length ? '<button class="chip ws-cr" data-act="ws-cr" data-cr="elem" aria-pressed="false">Élémentaires</button>' : ''}
      ${moves.length ? `<button class="chip on" data-act="ws-move" data-move="">Toutes</button>
      ${moves.map(([k, label]) => `<button class="chip" data-act="ws-move" data-move="${k}">${label}</button>`).join('')}` : ''}
    </div>
    <input type="search" class="search ws-search" placeholder="Rechercher une bête…" aria-label="Rechercher une bête">
    ${groups}${elem}
    <p class="empty ws-none" hidden>Aucune bête ne correspond.</p>
  </div>`;
}

/** Applique les FP ouverts, le filtre de déplacement et la recherche (qui cherche dans tous les FP). */
export function filterWildShape(box) {
  const open = new Set([...box.querySelectorAll('[data-act=ws-cr].on')].map((b) => b.dataset.cr));
  const move = box.querySelector('[data-act=ws-move].on')?.dataset.move || '';
  const q = fold(box.querySelector('.ws-search')?.value.trim());
  let shown = 0;
  for (const g of box.querySelectorAll('.ws-group')) {
    let n = 0;
    for (const d of g.querySelectorAll('.ws-beast')) {
      const ok = (!move || d.dataset.moves.split(' ').includes(move)) && (!q || d.dataset.name.includes(q));
      d.hidden = !ok;
      if (ok) n++;
    }
    const visible = n > 0 && (!!q || open.has(g.dataset.cr));
    g.hidden = !visible;
    if (visible) shown += n;
  }
  const none = box.querySelector('.ws-none');
  none.hidden = shown > 0;
  none.textContent = !q && !open.size ? 'Choisis un FP ci-dessus pour voir les bêtes.' : 'Aucune bête ne correspond.';
}
