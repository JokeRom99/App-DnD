// Monstres personnalisés : fiche, création (vide ou à partir d'un monstre existant), modification et suppression.
import { DB, nm } from '../../../js/data.js';
import { esc, modal, toast, confirmBox } from '../../../js/ui.js';
import { crText } from '../../../js/rules.js';
import { db, newId, saveMonster, removeMonster, drafts, toggleFav } from '../store.js';
import * as F from '../fight.js';
import { ABBR, SIZES, TYPES, ENVS, PLANES, placesOf, CRS, xpOf, profOf, monster, refreshMonsters, statBlock, favButton } from '../monsters.js';
import { pickCaps } from '../caps.js';
import { rescale } from '../adapt.js';
import { isMulti, isAttack, compose, counts, simple, subjectOf, multiRows } from '../multi.js';
import { screen } from '../nav.js';
import { useMonster, bestiaryBack } from './bestiary.js';

const SAVES = ['For', 'Dex', 'Con', 'Int', 'Sag', 'Cha'];
const signed = (n) => (n < 0 ? String(n) : `+${n}`);
// Listes de la fiche : [champ, titre, bouton d'ajout]
const LISTS = [['tr', 'Traits', 'un trait'], ['act', 'Actions', 'une action'], ['rea', 'Réactions', 'une réaction'], ['leg', 'Actions légendaires', 'une action légendaire'], ['var', 'Variantes', '']];
const DAMAGE = [['tranchants', 'tranchants'], ['perforants', 'perforants'], ['contondants', 'contondants'], ['d\'acide', 'acide'], ['de feu', 'feu'], ['de force', 'force'], ['de foudre', 'foudre'],
  ['de froid', 'froid'], ['nécrotiques', 'nécrotiques'], ['de poison', 'poison'], ['psychiques', 'psychiques'], ['radiants', 'radiants'], ['de tonnerre', 'tonnerre']];

/** Moyenne d'une formule simple (« 2d6+2 »), arrondie comme dans les fiches ; null si elle n'est pas lisible. */
export function average(formula) {
  const k = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(formula).replace(/\s/g, '').toLowerCase().replace('−', '-'));
  return k ? Math.max(1, Math.floor(k[1] * (Number(k[2]) + 1) / 2) + Number(k[3] || 0)) : null;
}

/** Fiche d'un monstre, avec les boutons pour l'utiliser et le modifier. */
export function renderMonster(app, id) {
  const m = monster(id);
  if (!m) { location.hash = '#/bestiaire'; return; }
  const main = screen(app, { tab: 'bestiaire', title: m.fr, back: bestiaryBack() });
  main.innerHTML = `<section class="card bestiary">${favButton(id)}${statBlock(m)}</section>
    <button class="primary block" id="use">＋ Ajouter à une rencontre</button>
    ${m.own ? `<a class="button block" href="#/monstre/${id}/modifier">Modifier</a>` : ''}
    <a class="button block" href="#/monstre/${id}/copie">Créer une variante</a>
    ${m.own ? '<button class="danger block" id="del">Supprimer ce monstre</button>' : ''}`;
  main.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-fav]');
    if (f) { toggleFav(id); f.outerHTML = favButton(id); }
    if (e.target.id === 'use') useMonster(id);
    if (e.target.id === 'del') {
      if (F.fight()?.list.some((c) => c.ref === id)) { toast(`${m.fr} est dans le combat en cours : retire-le ou termine le combat d'abord`); return; }
      const used = db().encounters.filter((x) => x.monsters.some((k) => k.id === id)).length;
      if (!await confirmBox('Supprimer', `Supprimer ${m.fr} définitivement ?${used ? ` Il sera aussi retiré de ${used} rencontre${used > 1 ? 's' : ''} préparée${used > 1 ? 's' : ''}.` : ''}`, 'Supprimer', true)) return;
      removeMonster(id);
      refreshMonsters();
      location.hash = bestiaryBack();
    }
  });
}

const blank = () => ({ fr: '', en: '', cr: 1, xp: xpOf(1), prof: 2, type: 'humanoid', size: 'M', kind: 'Humanoïde de taille M, tout alignement', ac: 12, hp: 11, hd: '2d8+2', ab: [10, 10, 10, 10, 10, 10], sp: '9 m', sens: 'Perception passive 10', lang: 'commun' });

/** Formulaire. mode : 'nouveau', 'copie' (à partir de `id`) ou 'modifier'. */
export function renderMonsterEdit(app, mode, id) {
  const from = id ? monster(id) : null;
  if (id && (!from || (mode === 'modifier' && !from.own))) { location.hash = '#/bestiaire'; return; }
  const key = `${mode}:${id || ''}`;
  const start = () => {
    const m = structuredClone(from || blank());
    if (mode === 'copie') Object.assign(m, { fr: `${m.fr} (variante)`, base: from.fr });
    for (const k of ['brief', 'book', 'hasLeg']) delete m[k];
    return m;
  };
  const draft = drafts.get(key);
  let src = draft || start();
  const main = screen(app, { tab: 'bestiaire', title: mode === 'modifier' ? `Modifier ${from.fr}` : mode === 'copie' ? `Variante de ${from.fr}` : 'Nouveau monstre', back: id ? `#/monstre/${id}` : bestiaryBack() });
  const text = (l, n, v, ph = '', max = 200) => `<label class="field">${l} <input name="${n}" value="${esc(v || '')}" placeholder="${esc(ph)}" maxlength="${max}" autocomplete="off"></label>`;
  const num = (l, n, v, extra = '') => `<label>${l}<input type="number" inputmode="numeric" name="${n}" value="${v ?? ''}" ${extra}></label>`;
  const options = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  // calc : caractéristiques et maîtrise pour lesquelles les chiffres du texte sont justes
  const calcOf = (m) => JSON.stringify({ ab: m.ab, prof: m.prof });
  const nums = (t) => (t.match(/\d+/g) || []).join();
  const item = (k, [n, d], calc) => `<div class="cap" data-list="${k}" data-calc="${esc(calc)}" data-nums="${nums(d)}"><div class="cap-top"><input class="cap-n" value="${esc(n)}" placeholder="Nom" aria-label="Nom" autocomplete="off"><button type="button" data-e="rm" aria-label="Retirer">✕</button></div>
    <textarea class="cap-d" rows="3" placeholder="Description" aria-label="Description">${esc(d)}</textarea></div>`;
  // « Humanoïde (gobelin) de taille P, neutre mauvais » → précision et alignement
  const subOf = (m) => /\(([^)]*)\)/.exec(m.kind)?.[1] || '';
  const alignOf = (m) => /de taille [^,]*, (.*)$/.exec(m.kind)?.[1] || '';
  const saveOf = (m, i) => { const k = new RegExp(`${SAVES[i]} ([+−-])\\s?(\\d+)`).exec(m.sv || ''); return k ? Number(k[2]) * (k[1] === '+' ? 1 : -1) : ''; };

  const draw = () => {
    const m = src;
    const multi = m.act?.find(isMulti);
    main.innerHTML = `<form class="mon-form" autocomplete="off">
      ${m.imported ? `<div class="chosen">${m.imported.map((t) => `<p>${esc(t)}</p>`).join('')}<button type="button" class="link" data-e="discard">Abandonner cet import</button></div>` : drafts.get(key) ? '<p class="chosen">Brouillon repris là où tu l\'avais laissé. <button type="button" class="link" data-e="discard">Repartir de zéro</button></p>' : ''}
      ${mode === 'nouveau' && !m.imported ? '<p class="hint">Plus rapide : dans le Bestiaire, ouvre un monstre qui ressemble au tien et touche « Créer une variante ».</p><a class="button block bt-imp" href="#/monstre/importer">Importer une fiche AideDD</a>' : ''}
      <section class="card"><h3>Identité</h3>
        <label class="field">Nom <input name="fr" required maxlength="60" value="${esc(m.fr)}"></label>
        <div class="row two"><label class="field">Type <select name="type">${options(Object.entries(TYPES), m.type)}</select></label>
          <label class="field">Taille <select name="size">${options(SIZES, m.size)}</select></label></div>
        <div class="row two">${text('Précision', 'sub', subOf(m), 'Ex. : elfe', 40)}${text('Alignement', 'align', alignOf(m), 'Ex. : loyal mauvais', 60)}</div>
        <label class="field">Facteur de puissance (FP) <select name="cr">${options(CRS.map((c) => [c, crText(c)]), m.cr)}</select></label>
        <p class="hint" id="cr-info"></p></section>
      <section class="card"><details class="rule"><summary>Milieu et plan</summary><p class="hint">Où on le rencontre : sert aux filtres du Bestiaire.</p>
        ${[['env', 'Milieu', ENVS], ['pla', "Plan d'existence", PLANES]].map(([k, l, o]) => `<h4>${l}</h4><div class="chips">${Object.entries(o).map(([v, t]) => `<label class="chip"><input type="checkbox" name="${k}" value="${v}" ${placesOf(m, k).includes(v) ? 'checked' : ''}>${t}</label>`).join('')}</div>`).join('')}</details></section>
      <section class="card"><h3>Combat</h3>
        <div class="base-grid">${num('CA', 'ac', m.ac, 'required min="1" max="40"')}${num('PV', 'hp', m.hp, 'required min="1" max="9999"')}
          <label>Dés de vie<input name="hd" value="${esc(m.hd || '')}" placeholder="2d8+2" pattern="\\s*\\d+\\s*[dD]\\s*\\d+\\s*([+−\\-]\\s*\\d+)?\\s*" title="Par exemple 2d8+2" maxlength="14"></label></div>
        <p class="hint" id="hd-info"></p>
        ${text('Armure', 'acn', m.acn, 'Ex. : cuir, bouclier')}${text('Vitesse', 'sp', m.sp, 'Ex. : 9 m, vol 18 m')}
        <h4>Caractéristiques</h4><div class="base-grid">${ABBR.map((a, i) => num(a, `ab${i}`, m.ab[i], 'required min="1" max="30"')).join('')}</div>
        <p class="hint">Remplis-les, ainsi que le FP, avant de choisir des capacités : les bonus et les DD en dépendent. Si tu les changes ensuite, l'app te propose de recalculer.</p>
        <div id="recalc" class="chosen" hidden><p></p><button type="button" class="block" data-e="recalc">Recalculer</button></div></section>
      <section class="card"><details class="rule"><summary>Défenses, sens et compétences</summary>
        <h4>Jets de sauvegarde</h4><p class="hint">Seulement ceux qu'il maîtrise. Une case vide utilise le bonus de la caractéristique.</p>
        <div class="base-grid">${ABBR.map((a, i) => num(a, `sv${i}`, saveOf(m, i))).join('')}</div>
        <div class="mj-gap">${text('Compétences', 'sk', m.sk, 'Ex. : Discrétion +6')}${text('Sens', 'sens', m.sens, 'Ex. : vision dans le noir 18 m')}${text('Langues', 'lang', m.lang)}
        ${text('Vulnérabilités aux dégâts', 'vul', m.vul, 'Ex. : feu')}${text('Résistances aux dégâts', 'res', m.res)}${text('Immunités aux dégâts', 'imm', m.imm)}</div>
        <h4>Immunisé contre les états</h4>
        <div class="chips">${DB.conditions.map((x) => `<label class="chip"><input type="checkbox" name="ci" value="${x.id}" ${m.ci?.includes(x.id) ? 'checked' : ''}>${esc(nm(x))}</label>`).join('')}</div></details></section>
      ${LISTS.filter(([k, , add]) => add || m[k]?.length).map(([k, title, add]) => `<section class="card"><h3>${title}</h3>
        <div class="caps" data-caps="${k}">${(m[k] || []).filter((x) => x !== multi).map((x, i) => item(k, x, m.calc?.[k]?.[i] || calcOf(m))).join('')}</div>
        ${add ? `<button type="button" class="block cap-from" data-e="pick" data-k="${k}">Choisir parmi les monstres existants</button>` : ''}
        ${k === 'act' ? '<button type="button" class="block" data-e="attack">＋ Créer une attaque</button>' : ''}
        ${add ? `<button type="button" class="block" data-e="add" data-k="${k}">＋ Écrire ${add}</button>` : ''}</section>`).join('')}
      <section class="card"><h3>Attaques multiples</h3>
        <input type="hidden" name="multi-n" value="${esc(multi?.[0] || 'Attaques multiples')}">
        <p class="hint" id="mu-hint"></p><div id="mu-rows"></div>
        <label class="field" id="mu-text">Texte de l'action <textarea name="multi" rows="3" placeholder="Ex. : Le monstre effectue deux attaques : une de Morsure et une de Griffes.">${esc(multi?.[1] || '')}</textarea></label></section>
      <label class="field">Notes <textarea name="info" rows="3" placeholder="Tactique, histoire, butin…">${esc(m.info || '')}</textarea></label>
      <button class="primary block">Enregistrer</button></form>`;
    known = null;
    drawMulti();
    hints();
  };
  const form = () => main.querySelector('form');
  const int = (v, def) => { const i = parseInt(v, 10); return Number.isNaN(i) ? def : i; };

  // Attaques multiples : ce que le monstre fait à son tour, composé avec ses attaques
  let known = null; // [ligne de la capacité, nom, nombre], dans l'ordre du formulaire
  const attacks = () => [...form().querySelectorAll('[data-list="act"]')].map((el) => [el, el.querySelector('.cap-n').value.trim(), el.querySelector('.cap-d').value]).filter(([, n, d]) => isAttack([n, d]));
  const pairs = () => known.map(([, n, c]) => [n, c]);
  const drawMulti = () => {
    const box = form().elements.multi;
    const now = attacks();
    if (!known) { const c = counts(box.value, now.map(([, n]) => n)); known = now.map(([el, n], i) => [el, n, c[i]]); }
    else {
      const next = now.map(([el, n]) => [el, n, known.find(([x]) => x === el)?.[2] || 0]);
      const same = next.length === known.length && next.every(([el, n], i) => el === known[i][0] && n === known[i][1]);
      // une attaque renommée ou retirée se répercute dans la phrase, sauf si elle a été écrite à la main
      const redo = !same && box.value.trim() && simple(box.value, pairs());
      known = next;
      if (redo) box.value = compose(pairs(), subjectOf(box.value));
    }
    main.querySelector('#mu-hint').textContent = known.reduce((t, x) => t + x[2], 0) === 1 && !box.value.trim() ? 'Une seule attaque : rien à écrire. Ajoutes-en une deuxième.' : now.length ? 'Combien de fois frappe-t-il à son tour ? Laisse à 0 s\'il n\'a qu\'une attaque.' : 'Ajoute d\'abord au moins une attaque dans « Actions » : tu pourras ensuite dire ici combien de fois il frappe à son tour.';
    main.querySelector('#mu-rows').innerHTML = multiRows(now.map(([, n, d], i) => [n, d, known[i][2]]));
    main.querySelector('#mu-text').hidden = !now.length && !box.value.trim();
  };

  /** Lit le formulaire. Ce qui n'a pas été touché (PX, libellés du SRD) est gardé tel quel. */
  const collect = () => {
    const fd = new FormData(form());
    const s = (n) => String(fd.get(n) || '').trim();
    const cr = Number(s('cr'));
    const out = { ...src, fr: s('fr'), type: s('type'), size: s('size'), ac: int(s('ac'), 10), hp: int(s('hp'), 1), hd: s('hd').replace(/\s/g, '').replace('−', '-').toLowerCase(), ab: ABBR.map((_, i) => int(s(`ab${i}`), 10)) };
    if (cr !== src.cr) Object.assign(out, { cr, xp: xpOf(cr), prof: profOf(cr) });
    if (out.type !== src.type || out.size !== src.size || s('sub') !== subOf(src) || s('align') !== alignOf(src)) {
      out.kind = `${TYPES[out.type]}${s('sub') ? ` (${s('sub').replace(/[()]/g, '')})` : ''} de taille ${out.size}, ${s('align') || 'sans alignement'}`;
    }
    for (const k of ['acn', 'sp', 'sk', 'sens', 'lang', 'vul', 'res', 'imm', 'info']) out[k] = s(k);
    out.sv = SAVES.map((n, i) => (s(`sv${i}`) === '' ? '' : `${n} ${signed(int(s(`sv${i}`), 0))}`)).filter(Boolean).join(', ');
    for (const k of ['env', 'pla']) out[k] = fd.getAll(k);
    const ci = fd.getAll('ci');
    if ([...ci].sort().join() !== [...(src.ci || [])].sort().join()) {
      out.ci = ci;
      out.cit = ci.map((x) => nm(DB.conditionById[x]).toLowerCase()).sort((a, b) => a.localeCompare(b, 'fr')).join(', ');
    }
    for (const [k] of LISTS) {
      out[k] = [...form().querySelectorAll(`[data-list="${k}"]`)].map((d) => [d.querySelector('.cap-n').value.trim(), d.querySelector('.cap-d').value.trim()]).filter(([n, d]) => n || d);
    }
    if (s('multi')) out.act.unshift([s('multi-n'), s('multi')]);
    delete out.calc;
    delete out.imported;
    for (const [k, v] of Object.entries(out)) if (k !== 'en' && k !== 'fr' && k !== 'hd' && k !== 'env' && k !== 'pla' && (v === '' || (Array.isArray(v) && !v.length))) delete out[k];
    return out;
  };
  /** Brouillon : le formulaire, avec les caractéristiques qui ont servi à chaque capacité. */
  const keep = () => {
    const rows = [...form().querySelectorAll('.cap')].filter((d) => d.querySelector('.cap-n').value.trim() || d.querySelector('.cap-d').value.trim());
    drafts.set(key, { ...collect(), ...(src.imported ? { imported: src.imported } : {}), calc: Object.fromEntries(LISTS.map(([k]) => [k, rows.filter((d) => d.dataset.list === k).map((d) => d.dataset.calc)])) });
  };
  /** Capacités dont les chiffres ne vont plus avec les caractéristiques ou le FP : [[ligne, nouveau texte], …] */
  const stale = () => {
    const to = collect();
    return [...form().querySelectorAll('.cap')].flatMap((el) => {
      const from = JSON.parse(el.dataset.calc);
      if (el.dataset.calc === calcOf(to)) return [];
      const n = el.querySelector('.cap-n').value;
      const old = el.querySelector('.cap-d').value;
      const d = rescale(n, old, from, to);
      // même résultat sans changement de caractéristique : rien qui dépende de ce qui a changé
      return d === old || d === rescale(n, old, from, from) ? [] : [[el, d]];
    });
  };
  const recalc = (list) => {
    const calc = calcOf(collect());
    for (const [el, d] of list) { el.querySelector('.cap-d').value = d; el.dataset.nums = nums(d); }
    for (const el of form().querySelectorAll('.cap')) el.dataset.calc = calc;
    drawMulti();
    hints();
    keep();
  };
  const plural = (n) => `${n} capacité${n > 1 ? 's' : ''}`;
  const hints = () => {
    const old = stale();
    main.querySelector('#recalc').hidden = !old.length;
    main.querySelector('#recalc p').textContent = old.length ? `Les chiffres de ${plural(old.length)} ne correspondent plus : ${old.map(([el]) => el.querySelector('.cap-n').value.trim()).join(', ')}.` : '';
    const f = form().elements;
    const cr = Number(f.cr.value);
    const same = cr === src.cr;
    main.querySelector('#cr-info').textContent = `${(same ? src.xp : xpOf(cr)).toLocaleString('fr-FR')} PX · bonus de maîtrise ${signed(same ? src.prof : profOf(cr))}`;
    const avg = average(f.hd.value);
    main.querySelector('#hd-info').textContent = !f.hd.value.trim() ? 'Sans dés de vie, les PV sont toujours les mêmes.'
      : avg === null ? 'Dés de vie : écris par exemple 2d8+2.'
        : avg === Number(f.hp.value) ? `Moyenne des dés : ${avg} PV.` : `Moyenne des dés : ${avg} PV, différente des PV saisis. Les dés ne servent que si tu tires les PV au lancement.`;
  };

  draw();
  main.addEventListener('input', (e) => {
    // chiffres corrigés à la main : ils valent pour les caractéristiques actuelles
    const cap = e.target.matches('.cap-d') && e.target.closest('.cap');
    if (cap && nums(e.target.value) !== cap.dataset.nums) Object.assign(cap.dataset, { nums: nums(e.target.value), calc: calcOf(collect()) });
    // changer les dés met les PV à la moyenne ; les PV restent modifiables ensuite
    if (e.target.name === 'hd' && average(e.target.value)) form().elements.hp.value = average(e.target.value);
    hints();
    if (e.target.name === 'multi') known = null;
    if (e.target.name === 'multi' || e.target.closest('[data-list="act"]')) drawMulti();
    keep();
  });
  main.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
  // un champ à corriger peut être dans la partie repliée
  main.addEventListener('invalid', (e) => { const d = e.target.closest('details'); if (d) d.open = true; }, true);
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-e]');
    if (!b) return;
    const append = (k, x) => {
      const box = main.querySelector(`[data-caps="${k}"]`);
      box.insertAdjacentHTML('beforeend', item(k, x, calcOf(collect())));
      return box.lastElementChild;
    };
    if (b.dataset.e === 'recalc') {
      const list = stale();
      recalc(list);
      toast(`${plural(list.length)} recalculée${list.length > 1 ? 's' : ''}`);
      return;
    }
    if (b.dataset.e === 'mu') {
      const box = form().elements.multi;
      const i = Number(b.closest('.mu-row').dataset.i);
      if (!simple(box.value, pairs()) && !await confirmBox('Remplacer le texte', 'Le texte actuel dit autre chose que le nombre d\'attaques. Il sera remplacé par une phrase simple.', 'Remplacer')) return;
      known[i][2] = Math.min(9, Math.max(0, known[i][2] + Number(b.dataset.d)));
      box.value = compose(pairs(), subjectOf(box.value));
      drawMulti();
      main.querySelector(`.mu-row[data-i="${i}"] [data-d="${b.dataset.d}"]`)?.focus({ preventScroll: true });
    }
    if (b.dataset.e === 'add') { append(b.dataset.k, ['', '']).querySelector('input').focus(); return; }
    if (b.dataset.e === 'discard') {
      if (!await confirmBox('Repartir de zéro', 'Le brouillon sera effacé.', 'Effacer', true)) return;
      drafts.set(key, null);
      src = start();
      draw();
      window.scrollTo(0, 0);
      return;
    }
    if (b.dataset.e === 'rm') {
      const d = b.closest('.cap');
      const n = d.querySelector('.cap-n').value.trim();
      if ((n || d.querySelector('.cap-d').value.trim()) && !await confirmBox('Retirer', `Retirer ${n ? `« ${n} »` : 'cette capacité'} ?`, 'Retirer', true)) return;
      d.remove();
      drawMulti();
    }
    if (b.dataset.e === 'pick') {
      const { k } = b.dataset;
      const have = [...main.querySelectorAll(`[data-list="${k}"] .cap-n`)].map((x) => x.value.trim());
      const caps = await pickCaps({ list: k, title: LISTS.find(([x]) => x === k)[1], to: collect(), have });
      if (!caps) return;
      const added = caps.map((x) => append(k, x));
      drawMulti();
      added[0].scrollIntoView({ block: 'center' });
      toast(`${caps.length} ajout${caps.length > 1 ? 's' : ''} : relis le texte, il reste modifiable`);
    }
    if (b.dataset.e === 'attack') {
      const a = await attackDialog(collect());
      if (!a) return;
      const el = append('act', a);
      drawMulti();
      el.scrollIntoView({ block: 'center' });
    }
    keep();
  });
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!collect().fr) { toast('Donne un nom à ton monstre'); form().elements.fr.focus(); return; }
    const old = stale();
    if (old.length) {
      const r = await modal({ title: 'Recalculer avant d\'enregistrer ?', body: `<p>Tu as changé les caractéristiques ou le FP. Les bonus, dégâts et DD de ${plural(old.length)} ne correspondent plus :</p><p><b>${esc(old.map(([el]) => el.querySelector('.cap-n').value.trim()).join(', '))}</b></p>`,
        buttons: [{ label: 'Recalculer et enregistrer', value: 'yes', primary: true }, { label: 'Enregistrer tel quel', value: 'no' }, { label: 'Annuler', value: null }] });
      if (!r) return;
      if (r === 'yes') recalc(old);
    }
    const m = collect();
    if (mode !== 'modifier') Object.assign(m, { id: `perso-${newId()}`, own: true, en: '' });
    if (mode !== 'modifier') delete m.alt;
    saveMonster(m);
    refreshMonsters();
    drafts.set(key, null);
    const live = F.fight()?.list.some((c) => c.ref === m.id);
    toast(live ? `${m.fr} enregistré. Dans le combat en cours, sa CA et ses PV ne changent pas.` : `${m.fr} enregistré`);
    location.replace(`#/monstre/${m.id}`);
  });
}

/** Petit assistant : écrit une attaque dans la même forme que les fiches officielles. Renvoie [nom, texte] ou null. */
function attackDialog(m) {
  const bonus = (i) => F.mod(m.ab[i]);
  const dice = (die, i) => `${die}${bonus(i) ? signed(bonus(i)) : ''}`;
  return modal({
    title: 'Ajouter une attaque',
    body: `<label class="field">Nom <input name="n" required maxlength="60" placeholder="Ex. : Épée longue"></label>
      <div class="segmented"><label><input type="radio" name="mode" value="0" checked> Corps à corps</label><label><input type="radio" name="mode" value="1"> À distance</label></div>
      <div class="row two mj-gap"><label class="field">Pour toucher <input type="number" inputmode="numeric" name="hit" required value="${m.prof + bonus(0)}"></label>
        <label class="field"><span id="rl">Allonge</span> <input name="range" required maxlength="20" value="1,50 m"></label></div>
      <div class="row two"><label class="field">Dégâts <input name="dmg" required maxlength="14" value="${dice('1d8', 0)}" pattern="\\s*\\d+\\s*([dD]\\s*\\d+\\s*([+−\\-]\\s*\\d+)?)?\\s*" title="Par exemple 1d8+3"></label>
        <label class="field">Type <select name="type">${DAMAGE.map(([v, l]) => `<option value="${esc(v)}">${l}</option>`).join('')}</select></label></div>
      <label class="field">Effet en plus <textarea name="more" rows="2" placeholder="Facultatif. Ex. : la cible tombe à terre."></textarea></label>
      <p class="hint">Le bonus et les dégâts proposés viennent de la Force (ou de la Dextérité à distance) et de la maîtrise. Le texte reste modifiable ensuite.</p>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => {
      const f = Object.fromEntries(new FormData(d.querySelector('form')));
      const far = f.mode === '1';
      const dmg = f.dmg.replace(/\s/g, '').replace('−', '-').toLowerCase();
      const avg = average(dmg);
      const more = f.more.trim();
      return [f.n.trim() || 'Attaque', `Attaque d'arme ${far ? 'à distance' : 'au corps à corps'} : ${signed(int0(f.hit))} pour toucher, ${far ? 'portée' : 'allonge'} ${f.range.trim()}, une cible. Touché : ${avg === null ? dmg : `${avg} (${dmg.replace(/([+-])/, ' $1 ')})`} dégâts ${f.type}.${more ? ` ${more[0].toUpperCase()}${more.slice(1)}${/[.!?]$/.test(more) ? '' : '.'}` : ''}`];
    } }],
    onOpen: (d) => {
      d.querySelector('footer button').formNoValidate = true;
      // la touche « Entrée » du clavier validerait le premier bouton (Annuler)
      d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
      const f = d.querySelector('form').elements;
      d.addEventListener('change', (e) => {
        if (e.target.name !== 'mode') return;
        const far = e.target.value === '1';
        d.querySelector('#rl').textContent = far ? 'Portée' : 'Allonge';
        f.range.value = far ? '24/96 m' : '1,50 m';
        f.hit.value = m.prof + bonus(far ? 1 : 0);
        f.dmg.value = dice(far ? '1d6' : '1d8', far ? 1 : 0);
      });
    },
  });
}
const int0 = (v) => parseInt(v, 10) || 0;
