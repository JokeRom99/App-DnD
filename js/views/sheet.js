// Fiche de personnage : combat, caractéristiques, sorts, capacités et notes.
import { DB, nm, ABILITIES, abbr, abilityName, spellLink, spellById, spellList } from '../data.js';
import { mountFilters } from '../filters.js';
import * as A from '../actions.js';
import { syncGranted, spellNumbers, wizardCantrips, HIGH_ELF_KEY } from '../granted.js';
import { WEAPONS, ARMORS, DMG_TYPES, WEAPON_CATS, ARMOR_TYPES, wornArmor, armorBase, armorProficient, COIN_CP, COIN_LABEL, purseCp, coinsFromCp, formatCp, gearValues } from '../gear.js';
import { library } from '../library.js';
import { CATEGORIES, RARITY_LABELS, MAX_ATTUNED, rarityRank, canAttune, itemLabel, itemActive, effectText, itemBonuses } from '../items.js';
import * as R from '../rules.js';
import { getCharacter, saveCharacter, deleteCharacter, snapshot, newId, settings } from '../store.js';
import { showToGM } from '../mjcard.js';
import { backupDialog, clearNudge } from '../backup.js';
import { esc, paragraphs, signed, toast, modal, confirmBox, askNumber } from '../ui.js';
import { icon, heart, plate, crest, hitDie, deathMark, flameSep } from '../art.js';
import { wildShapeLine, wildShapeBox, wildShapeRule, filterWildShape } from '../wildshape.js';
import { subclassPickerHtml, subclassFields, currentValue, subclassDetailHtml } from '../subclassPicker.js';

const TABS = [
  ['combat', 'Combat'], ['capacites', 'Capacités'], ['sorts', 'Sorts'], ['carac', 'Caracs'], ['sac', 'Sac'], ['notes', 'Notes'],
];
const LEVEL_NAMES = ['Tours de magie', 'Niveau 1', 'Niveau 2', 'Niveau 3', 'Niveau 4', 'Niveau 5', 'Niveau 6', 'Niveau 7', 'Niveau 8', 'Niveau 9'];

/** Ajoute ou retire les sorts accordés ; note les ajouts dans le suivi. Renvoie vrai si la fiche a changé. */
function applyGranted(ch) {
  const { added, changed } = syncGranted(ch);
  if (added.length) {
    R.log(ch, `Sort${added.length > 1 ? 's' : ''} accordé${added.length > 1 ? 's' : ''} ajouté${added.length > 1 ? 's' : ''} : ${added.join(', ')}.`, 'level');
    setTimeout(() => toast(`Sorts ajoutés : ${added.join(', ')}`), 300);
  }
  return changed;
}

export function renderSheet(app, id, tab = 'combat') {
  const ch = getCharacter(id);
  if (!ch) { app.innerHTML = '<div class="page"><p>Personnage introuvable.</p><a class="button" href="#/">Retour</a></div>'; return; }
  migrate(ch);
  // sorts accordés par la race ou la sous-classe (création, montée de niveau, changement de sous-classe…)
  if (applyGranted(ch)) saveCharacter(ch);
  const tabs = TABS;
  // le Suivi s'ouvre depuis le menu ⋮ : il n'a pas d'onglet
  if (tab !== 'suivi' && !tabs.some(([t]) => t === tab)) tab = 'combat';
  const c = R.cls(ch);

  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="#/" aria-label="Retour à la liste">‹</a>
      <div class="title"><h1>${esc(ch.name)}</h1>
        <small>${esc(nm(R.subrace(ch)) || nm(R.race(ch)))} · ${esc(nm(c))} niv. ${ch.level}${R.subclass(ch) ? ` · ${esc(nm(R.subclass(ch)))}` : ''}</small></div>
      ${ch.level < 20 ? `<a class="icon-btn level-btn" href="#/perso/${ch.id}/niveau" aria-label="Monter au niveau ${ch.level + 1}" title="Monter au niveau ${ch.level + 1}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 21 11h-5.5L12 7.5 8.5 11H3z"/><path d="M12 11l9 9h-5.5L12 16.5 8.5 20H3z"/></svg></a>` : ''}
      <button class="icon-btn" id="menu" aria-label="Menu">⋮</button>
    </header>
    <nav class="tabs">${tabs.map(([t, l]) => `<a href="#/perso/${ch.id}/${t}" class="${t === tab ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <main class="page sheet" id="tab"></main>
    ${settings().backupNudge?.id === ch.id ? `<div class="bk-bar" role="status"><span class="ico">🎉</span>
      <span class="t"><b>${settings().backupNudge.why === 'create' ? 'Personnage créé !' : `Niveau ${ch.level} !`}</b> Envoie-toi une copie de ${esc(ch.name)}.</span>
      <button class="primary" id="bk-bar-send">📤 Sauvegarder</button><button class="x" id="bk-bar-close" aria-label="Plus tard">✕</button></div>` : ''}`;
  app.querySelector('#bk-bar-send')?.addEventListener('click', () => backupDialog());
  app.querySelector('#bk-bar-close')?.addEventListener('click', () => { clearNudge(); app.querySelector('.bk-bar')?.remove(); });

  const main = app.querySelector('#tab');
  const views = { combat: tabCombat, carac: tabAbilities, sorts: tabSpells, capacites: tabFeatures, sac: tabBag, notes: tabNotes, suivi: tabLog };

  const draw = () => {
    const y = window.scrollY;
    main.innerHTML = views[tab](ch);
    window.scrollTo(0, y);
  };
  const update = (fn) => { fn(ch); applyGranted(ch); saveCharacter(ch); draw(); };

  draw();
  main.addEventListener('click', (e) => onClick(e, ch, update, draw));
  main.addEventListener('change', (e) => onChange(e, ch, update));
  main.addEventListener('input', (e) => onInput(e, ch));
  app.querySelector('#menu').addEventListener('click', () => openMenu(ch));
  swipeTabs(main, ch, tabs, tab);
}

/** Glisser le doigt vers la gauche ou la droite sur la fiche : onglet suivant ou précédent. */
function swipeTabs(main, ch, tabs, tab) {
  let start = null;
  main.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    // pas de changement d'onglet depuis un champ de saisie ou une zone qui défile de côté
    const skip = e.touches.length > 1 || e.target.closest('input, textarea, select, [contenteditable], .scroll, pre, table');
    start = skip ? null : { x: t.clientX, y: t.clientY, at: Date.now() };
  }, { passive: true });
  main.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const quick = Date.now() - start.at < 600;
    start = null;
    if (!quick || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const cur = tabs.findIndex(([x]) => x === tab);
    if (cur < 0) return;
    const i = cur + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= tabs.length) return;
    location.hash = `#/perso/${ch.id}/${tabs[i][0]}`;
  }, { passive: true });
}

/** Complète les anciennes fiches si de nouveaux champs apparaissent. */
function migrate(ch) {
  ch.used ||= {};
  ch.counters ||= [];
  ch.conditions ||= [];
  ch.spells ||= { known: [], prepared: [] };
  ch.slotsUsed ||= [0, 0, 0, 0, 0, 0, 0, 0, 0];
  ch.deathSaves ||= { success: 0, fail: 0 };
  ch.money ||= { pp: 0, gp: 0, sp: 0, cp: 0 };
  ch.log ||= [];
  ch.items ||= [];
}

// --- Composants ---------------------------------------------------------------------------

/** Cases à cocher représentant des utilisations (cochée = utilisée). */
function pips(kind, key, max, used) {
  if (max > 12) {
    return `<span class="stepper"><button data-act="use" data-kind="${kind}" data-key="${key}" aria-label="utiliser">−</button>
      <b>${max - used}</b><small>/${max}</small>
      <button data-act="restore" data-kind="${kind}" data-key="${key}" aria-label="récupérer">+</button></span>`;
  }
  let html = '<span class="pips">';
  for (let i = 0; i < max; i++) {
    html += `<button class="pip ${i < used ? 'used' : ''}" data-act="pip" data-kind="${kind}" data-key="${key}" data-i="${i}"
      aria-label="${i < used ? 'utilisé' : 'disponible'}"></button>`;
  }
  return html + '</span>';
}

function rule(title, desc, extra = '') {
  return `<details class="rule"><summary>${title}</summary>${paragraphs(desc)}${extra}</details>`;
}

// --- Onglet Combat ------------------------------------------------------------------------

function tabCombat(ch) {
  const max = R.maxHP(ch);
  const c = R.cls(ch);
  const hdLeft = ch.level - (ch.hitDiceUsed || 0);
  const down = ch.hp.current === 0;
  return `
    ${ch.pendingLevel > ch.level ? `<section class="card pending">
      <h3>Création en cours</h3>
      <p>${esc(ch.name)} est au niveau ${ch.level} sur ${ch.pendingLevel} visés.</p>
      <div class="row two"><a class="button primary" href="#/perso/${ch.id}/niveau">Continuer (niveau ${ch.level + 1})</a>
        <button data-act="stop-pending">Arrêter ici</button></div></section>` : ''}
    <section class="card hp-card ${down ? 'down' : ''}">
      <div class="hp-main">
        ${heart(ch.hp.current / max, (ch.hp.temp || 0) / max)}
        <div class="hp-text"><span class="label">Points de vie</span>
          <span class="hp-value"><b>${ch.hp.current}</b> / ${max}</span>
          ${ch.hp.temp ? `<span class="temp">+${ch.hp.temp} temporaires</span>` : ''}
          <div class="hp-quick"><button data-act="hp" data-d="-1" aria-label="moins 1">−1</button><button data-act="hp" data-d="1" aria-label="plus 1">+1</button></div></div>
      </div>
      <div class="row three hp-btns">
        <button class="danger" data-act="damage">${icon('i-blood')}Dégâts</button>
        <button class="good" data-act="heal">${icon('i-heal')}Soins</button>
        <button data-act="temp">${icon('i-shield')}PV temp.</button>
      </div>
    </section>
    <section class="emblems">
      <button class="tile ca" data-act="ac">${crest()}<span><span class="label">Classe d'armure</span><b>${R.armorClass(ch)}</b><small>${itemBonuses(ch).ac ? `dont ${signed(itemBonuses(ch).ac)} objets` : ch.ac == null ? acSource(ch) : 'saisie à la main'}</small></span></button>
      <div class="tile">${plate(11)}${icon('i-hourglass', 'wm br')}<span class="label">Initiative</span><b>${signed(R.initiative(ch))}</b></div>
      <div class="tile">${plate(23)}${icon('i-wing', 'wm br')}<span class="label">Vitesse</span><b>${R.speed(ch)}</b><small>pieds · ${Math.round(R.speed(ch) * 0.3)} m</small></div>
      <div class="tile">${plate(37)}${icon('i-laurel', 'wm br')}<span class="label">Maîtrise</span><b>${signed(R.profBonus(ch))}</b></div>
      <div class="tile">${plate(41)}${icon('i-eye', 'wm br')}<span class="label">Perception</span><b>${R.passivePerception(ch)}</b><small>passive</small></div>
      <button class="tile dv" data-act="hitdie" ${hdLeft <= 0 ? 'disabled' : ''} aria-label="Utiliser un dé de vie">${plate(59)}
        <span class="dv-head"><span class="label">Dés de vie</span><small>touche pour utiliser</small></span>
        <span class="dice ${ch.level > 10 ? 'many' : ''}">${Array.from({ length: ch.level }, (_, i) => hitDie(c.hitDie, i, i >= hdLeft)).join('')}</span></button>
      <div class="tile ds ${down ? 'live' : ''}">${plate(67)}
        <span class="dv-head"><span class="label">Jets contre la mort</span><small>${down ? 'à terre : lance 1d20' : 'à 0 PV'}</small></span>
        <span class="ds-rows">${[['success', 'Réussites', true], ['fail', 'Échecs', false]].map(([key, lab, ok]) => `<span class="ds-row"><span>${lab}</span>
          ${[0, 1, 2].map((i) => `<button class="ds-mark" data-act="pip" data-kind="death" data-key="${key}" data-i="${i}" aria-label="${lab} ${i + 1}">${deathMark(ok, i < ch.deathSaves[key])}</button>`).join('')}</span>`).join('')}</span></div>
    </section>
    <section class="row">
      <button data-act="concentration">${icon('i-flame')}Test de concentration</button>
    </section>
    ${flameSep()}
    <section class="card">
      <h3>États</h3>
      <div class="chips">${DB.conditions.filter((x) => x.id !== 'exhaustion').map((x) => `<button class="chip ${ch.conditions.includes(x.id) ? 'on' : ''}"
        data-act="cond" data-id="${x.id}">${esc(nm(x))}</button>`).join('')}</div>
      <div class="exhaustion">Épuisement : <span class="stepper"><button data-act="exh" data-d="-1" aria-label="moins">−</button>
        <b>${ch.exhaustion || 0}</b><button data-act="exh" data-d="1" aria-label="plus">+</button></span></div>
      ${[...ch.conditions, ...(ch.exhaustion ? ['exhaustion'] : [])].map((id) => {
        const x = DB.conditionById[id];
        return rule(esc(nm(x)), x.desc);
      }).join('')}
    </section>
    ${resourceSection(ch, true)}
    <section class="row two rests">
      <button data-act="short">${icon('i-fire')}Repos court</button>
      <button data-act="long" class="primary">${icon('i-moon')}Repos long</button>
    </section>`;
}

function resourceSection(ch, compact) {
  const res = R.resources(ch);
  const slots = R.isCaster(ch) ? R.spellSlots(ch) : [];
  const hasSlots = slots.some((n) => n > 0);
  if (!res.length && !ch.counters.length && !(compact && hasSlots)) return '';
  return `<section class="card">
    <h3>Ressources</h3>
    ${compact && hasSlots ? `<div class="slots-compact">${slots.map((n, i) => n ? `<div class="res"><span>Emplacements niv. ${i + 1}</span>
      ${pips('slot', i, n, ch.slotsUsed[i] || 0)}</div>` : '').join('')}</div>` : ''}
    ${res.map((r) => {
      const info = resourceInfo(ch, r.id);
      const open = openRes.has(r.id);
      return `<div class="res"><span class="res-name">${info ? `<button class="eq-plus res-plus ${open ? 'open' : ''}" data-act="res-info" data-id="${r.id}"
        aria-expanded="${open}" aria-label="détails de ${esc(r.name)}"></button>` : ''}<span>${esc(r.name)} <small>${r.reset === 'short' ? 'repos court' : 'repos long'}</small>
      ${r.note ? `<small class="note">${esc(r.note)}</small>` : ''}</span></span>${pips('res', r.id, r.max, ch.used[r.id] || 0)}</div>
      ${info ? `<div class="res-info" data-res="${r.id}" ${open ? '' : 'hidden'}>${info}</div>` : ''}`;
    }).join('')}
    ${ch.counters.map((k) => `<div class="res"><span>${esc(k.name)} <small>${{ short: 'repos court', long: 'repos long', none: 'manuel' }[k.reset]}</small>
      ${compact ? '' : `<button class="link" data-act="del-counter" data-id="${k.id}">supprimer</button>`}</span>${pips('counter', k.id, k.max, k.used || 0)}</div>`).join('')}
    ${compact ? '' : '<button data-act="add-counter" class="block">＋ Ajouter un compteur personnalisé</button>'}
  </section>`;
}

// Détails d'une ressource : textes des capacités de classe ou de race qui la donnent.
const openRes = new Set();
const RES_KEYS = {
  rage: ['rage'], 'bardic-inspiration': ['bardic-inspiration'], 'channel-divinity': ['channel-divinity'],
  'wild-shape': ['wild-shape'], 'second-wind': ['second-wind'], 'action-surge': ['action-surge'], indomitable: ['indomitable'],
  ki: ['ki'], 'lay-on-hands': ['lay-on-hands'], 'divine-sense': ['divine-sense'],
  'sorcery-points': ['font-of-magic', 'flexible-casting'], 'arcane-recovery': ['arcane-recovery'],
};
const RES_TRAITS = { 'breath-weapon': 'breath-weapon', 'relentless-endurance': 'relentless-endurance' };
const RES_LIB = { 'channel-divinity': /^conduit divin/i };
function resourceInfo(ch, id) {
  if (RES_TRAITS[id]) { const t = DB.traits[RES_TRAITS[id]]; return t ? `<div class="res-feat"><b>${esc(t.en)}</b>${paragraphs(t.desc)}</div>` : ''; }
  const pref = RES_KEYS[id];
  if (!pref) return '';
  const match = (k) => pref.some((p) => k === p || (p !== 'ki' && k.startsWith(`${p}-`)));
  const srdSub = ch.subclassId !== 'custom';
  const keys = R.cls(ch).levels.filter((lv) => lv.level <= ch.level)
    .flatMap((lv) => [...lv.features, ...(srdSub ? lv.subFeatures || [] : [])]).filter((k) => match(k) && DB.features[k]);
  // Capacités à paliers (Forme sauvage FP 1/4 → 1/2 → 1, Inspiration d6 → d8…) : seul le dernier palier atteint
  const family = (k) => k.replace(/-(d\d+|\d+-uses?|\d+-rest|cr-.*)$/, '');
  const last = new Map();
  for (const k of keys) last.set(family(k), k);
  const feats = [...new Set(last.values())].map((k) => ({ name: DB.features[k].en, desc: DB.features[k].desc }));
  if (!srdSub && RES_LIB[id]) {
    for (const f of ch.customSubclass?.features || []) if (f.level <= ch.level && RES_LIB[id].test(f.name)) feats.push(f);
  }
  if (id === 'wild-shape') feats.unshift({ name: 'Formes autorisées', html: `<p>${wildShapeRule(ch)}</p>` });
  return feats.map((f) => `<div class="res-feat"><b>${esc(f.name)}</b>${f.html || paragraphs(f.desc)}</div>`).join('');
}

// --- Objets magiques ----------------------------------------------------------------------

function itemsSection(ch) {
  const attuned = ch.items.filter((it) => it.attuned).length;
  const tog = (act, uid, on, label) => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" data-id="${uid}">${on ? '✓ ' : ''}${label}</button>`;
  return `<section class="card items-card">
    <h3>Objets magiques ${ch.items.some((it) => it.attunement) ? `<small>Lien ${attuned}/${MAX_ATTUNED}</small>` : ''}</h3>
    ${ch.items.map((it) => {
      const fx = effectText(it);
      const sub = [CATEGORIES[it.category] || it.category, it.rarity].filter(Boolean).join(' · ');
      const charges = it.effects?.charges;
      return `<div class="mi ${itemActive(it) ? '' : 'inactive'}">
        <div class="mi-head">
          ${rule(`${esc(itemLabel(it))}<br><small>${esc(sub)}${fx ? ` · <span class="fx">${esc(fx)}</span>` : ''}</small>`, it.desc,
            `${it.attunement ? `<p class="hint">Harmonisation${it.attunementBy ? ` ${esc(it.attunementBy)}` : ''}.</p>` : ''}
            <div class="row two">${it.link ? `<a class="button" href="${esc(it.link)}" target="_blank" rel="noopener">Plus d'infos (AideDD)</a>` : ''}
            <button class="danger" data-act="del-item" data-id="${it.uid}">Retirer</button></div>`)}
          <span class="mi-tog">${tog('item-equip', it.uid, it.equipped, 'Équipé')}${it.attunement ? tog('item-attune', it.uid, it.attuned, 'Lien') : ''}</span>
        </div>
        ${charges ? `<div class="res"><span>Charges${it.effects.recharge ? ` <small>recharge ${esc(it.effects.recharge)}</small>` : ''}</span>
          ${pips('item', it.uid, charges, it.used || 0)}</div>` : ''}
      </div>`;
    }).join('') || '<p class="empty">Aucun objet magique.</p>'}
    ${ch.items.length ? '<p class="hint">Touche un objet pour lire sa description. Ses effets comptent quand il est équipé (et lié s\'il demande une harmonisation).</p>' : ''}
    <button class="block primary" data-act="add-items">＋ Ajouter un objet magique</button>
  </section>`;
}

async function addItems(ch, update) {
  const items = library().items;
  if (!items.length) {
    await modal({ title: 'Objets magiques', body: `<p>Ta bibliothèque ne contient pas encore d'objet magique.</p>
      <p class="hint">Importe le fichier de bibliothèque (ou connecte la bibliothèque partagée), ou crée un objet dans Bibliothèque → Objets magiques.</p>` });
    return;
  }
  let ctl;
  const opt = (pairs) => pairs.map(([v, label]) => ({ v, label }));
  const chosen = await modal({
    title: 'Ajouter un objet magique', body: '<div class="filtered"></div>',
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: () => ctl.picked() }],
    onOpen: (d) => {
      ctl = mountFilters(d.querySelector('.filtered'), {
        key: 'items', items, noun: ['objet', 'objets'], placeholder: 'Rechercher un objet…',
        text: (it) => it.name,
        row: (it) => `<span>${esc(it.name)}${it.attunement ? ' <span class="tag">Harmo.</span>' : ''}${it.effects?.charges ? ` <span class="tag">${it.effects.charges} ch.</span>` : ''}</span>
          <small>${esc(CATEGORIES[it.category] || it.category || '')} · ${esc(it.rarity || '')}${it.srd ? ' · SRD' : ''}</small>`,
        detail: (it) => {
          const fx = effectText(it);
          return `<dl class="meta"><dt>Type</dt><dd>${esc(CATEGORIES[it.category] || it.category || '')}${it.subtype ? ` (${esc(it.subtype)})` : ''}</dd>
            <dt>Rareté</dt><dd>${esc(it.rarity || '')}</dd>
            <dt>Harmonisation</dt><dd>${it.attunement ? `oui${it.attunementBy ? ` (${esc(it.attunementBy)})` : ''}` : 'non'}</dd>
            ${it.effects?.charges ? `<dt>Charges</dt><dd>${it.effects.charges}${it.effects.recharge ? `, recharge ${esc(it.effects.recharge)}` : ''}</dd>` : ''}
            ${fx ? `<dt>Sur la fiche</dt><dd>${esc(fx)}</dd>` : ''}</dl>
            ${paragraphs(it.desc)}${it.link ? `<a class="more" href="${esc(it.link)}" target="_blank" rel="noopener">Plus d'infos (AideDD) ↗</a>` : ''}`;
        },
        sorts: {
          name: (a, b) => a.name.localeCompare(b.name, 'fr'),
          rarity: (a, b) => rarityRank(a) - rarityRank(b) || a.name.localeCompare(b.name, 'fr'),
          type: (a, b) => String(CATEGORIES[a.category]).localeCompare(String(CATEGORIES[b.category]), 'fr') || a.name.localeCompare(b.name, 'fr'),
        },
        defaults: { sort: ['name'] },
        groups: [
          { id: 'sort', label: 'Trier par', one: true, options: opt([['name', 'Nom'], ['rarity', 'Rareté'], ['type', 'Type']]) },
          { id: 'cat', label: 'Type', test: (it, v) => v.includes(it.category), options: opt(Object.entries(CATEGORIES)) },
          { id: 'rarity', label: 'Rareté', test: (it, v) => v.includes(String(rarityRank(it))), options: RARITY_LABELS.map((l, i) => ({ v: String(i), label: l })) },
          { id: 'attune', label: 'Harmonisation',
            test: (it, v) => (v.includes('yes') && it.attunement) || (v.includes('no') && !it.attunement) || (v.includes('mine') && canAttune(ch, it)),
            options: [{ v: 'yes', label: 'Nécessaire', short: 'harmonisation' }, { v: 'no', label: 'Pas nécessaire', short: 'sans harmonisation' },
              { v: 'mine', label: 'Possible pour ma classe', short: 'harmonisable' }] },
          { id: 'charges', label: 'Charges', test: (it, v) => v.includes(it.effects?.charges ? 'yes' : 'no'),
            options: [{ v: 'yes', label: 'Avec charges' }, { v: 'no', label: 'Sans charges' }] },
          { id: 'src', label: 'Source', test: (it, v) => v.includes(it.srd ? 'srd' : 'lib'), options: opt([['srd', 'SRD'], ['lib', 'Ma bibliothèque']]) },
        ],
      });
    },
  });
  if (!chosen?.length) return;
  const added = [];
  for (const id of chosen) {
    const src = items.find((x) => x.id === id);
    if (!src) continue;
    // copie dans la fiche : l'objet reste même si la bibliothèque change
    const it = { ...structuredClone(src), uid: newId(), equipped: true, attuned: false, used: 0 };
    if (src.effects?.bonusChoice) {
      const r = await modal({
        title: src.name,
        body: `<label class="field">Bonus <select name="b">${src.effects.bonusChoice.map((b) => `<option value="${b}">+${b}</option>`).join('')}</select></label>
          <label class="field">Objet précis (facultatif) <input name="l" placeholder="${src.category === 'armor' ? 'Ex. : Cotte de mailles' : 'Ex. : Épée longue'}"></label>`,
        buttons: [{ label: 'Valider', primary: true, value: (d) => ({ b: Number(d.querySelector('[name=b]').value), l: d.querySelector('[name=l]').value.trim() }) }],
      });
      it.bonus = r?.b || src.effects.bonusChoice[0];
      if (r?.l) it.label = r.l;
    }
    added.push(it);
  }
  if (added.length) update(() => {
    ch.items.push(...added);
    R.log(ch, `Objet${added.length > 1 ? 's' : ''} magique${added.length > 1 ? 's' : ''} ajouté${added.length > 1 ? 's' : ''} : ${added.map(itemLabel).join(', ')}.`);
  });
}

// --- Onglet Caractéristiques --------------------------------------------------------------

function tabAbilities(ch) {
  const c = R.cls(ch);
  return `
    <section class="ability-grid">${ABILITIES.map((a) => `
      <div class="ability">
        <span class="label">${abilityName(a)}</span>
        <b class="mod">${signed(R.abilityMod(ch, a))}</b>
        <span class="score">${R.score(ch, a)}</span>
        <span class="save ${c.saves.includes(a) ? 'prof' : ''}">Sauv. ${signed(R.saveBonus(ch, a))}</span>
      </div>`).join('')}
    </section>
    <section class="card">
      <h3>Compétences</h3>
      <p class="hint">Touche une compétence pour changer sa maîtrise : aucune → maîtrise ● → expertise ◆.</p>
      <ul class="skills">${DB.skills.map((s) => {
        const rank = R.skillRank(ch, s.id);
        return `<li><button data-act="skill" data-id="${s.id}" class="skill r${rank}">
          <span class="mark">${['○', '●', '◆'][rank]}</span><span class="name">${esc(nm(s))} <small>${abbr(s.ability)}</small></span>
          <b>${signed(R.skillBonus(ch, s.id))}</b></button></li>`;
      }).join('')}</ul>
    </section>
    <section class="card">
      <h3>Valeurs de base</h3>
      <p class="hint">Corrige ici une erreur de saisie (valeur avant bonus raciaux et améliorations).</p>
      <div class="base-grid">${ABILITIES.map((a) => `<label>${abbr(a)}
        <input type="number" inputmode="numeric" min="1" max="30" data-base="${a}" value="${ch.baseAbilities[a]}"></label>`).join('')}</div>
    </section>`;
}

// --- Onglet Sorts -------------------------------------------------------------------------

function tabSpells(ch) {
  if (!R.isCaster(ch)) {
    const known = ch.spells.known.map((id) => spellById(id, ch)).filter(Boolean).sort((a, b) => a.level - b.level || nm(a).localeCompare(nm(b), 'fr'));
    return `
    <section class="card">
      <h3>Sorts</h3>
      <p class="hint">Ta classe ne lance pas de sorts, mais tu peux consulter la liste complète, par exemple pour connaître les sorts de tes alliés ou de tes ennemis.</p>
      ${known.length ? `<h4>Mes sorts</h4><ul class="spells">${known.map((s) => spellItem(ch, s, false)).join('')}</ul>` : ''}
      <button class="block primary" data-act="view-spells">${icon('i-book')}Consulter les sorts</button>
    </section>${highElfCard(ch)}`;
  }
  const slots = R.spellSlots(ch);
  const prepares = R.PREPARES.includes(ch.classId);
  const entry = R.levelEntry(ch);
  const known = ch.spells.known.map((id) => spellById(id, ch)).filter(Boolean);
  const gr = ch.spells.granted || {};
  // les sorts accordés (race, domaine, serment, cercle) ne comptent pas dans les limites
  const cantrips = known.filter((s) => s.level === 0 && !gr[s.id]).length;
  const leveled = known.filter((s) => s.level > 0 && !gr[s.id]).length;
  const prepared = ch.spells.prepared.filter((id) => spellById(id, ch)?.level > 0 && !gr[id]).length;
  const groups = {};
  for (const s of known) (groups[s.level] ||= []).push(s);

  return `${highElfCard(ch)}
    <section class="emblems spell-emblems">
      <div class="tile">${plate(71)}${icon('i-quill', 'wm br')}<span class="label">Caractéristique</span><b>${abbr(R.spellAbility(ch))}</b></div>
      <div class="tile">${plate(83)}${icon('i-shield', 'wm br')}<span class="label">DD des sorts</span><b>${R.spellDC(ch)}</b></div>
      <div class="tile">${plate(97)}${icon('i-fire', 'wm br')}<span class="label">Attaque</span><b>${signed(R.spellAttack(ch))}</b></div>
    </section>
    <section class="card">
      <h3>Emplacements de sorts</h3>
      ${ch.classId === 'warlock' ? '<p class="hint">Magie de pacte : emplacements récupérés après un repos court ou long.</p>' : ''}
      ${slots.map((n, i) => n ? `<div class="res"><span>${LEVEL_NAMES[i + 1]}</span>${pips('slot', i, n, ch.slotsUsed[i] || 0)}</div>` : '').join('')
        || '<p class="hint">Pas encore d\'emplacement à ce niveau.</p>'}
    </section>
    <section class="card">
      <h3>Mes sorts</h3>
      <p class="hint">
        ${entry.cantrips ? `Tours de magie : ${cantrips}/${entry.cantrips}. ` : ''}
        ${entry.known ? `Sorts connus : ${leveled}/${entry.known}. ` : ''}
        ${prepares ? `Sorts préparés : ${prepared}/${R.preparedMax(ch)} (touche ☆ pour préparer).` : ''}
        ${ch.classId === 'wizard' ? 'Ajoute ici les sorts de ton grimoire.' : ''}
      </p>
      ${Object.keys(groups).sort((a, b) => a - b).map((lv) => `<h4>${LEVEL_NAMES[lv]}</h4>
        <ul class="spells">${groups[lv].map((s) => spellItem(ch, s, prepares)).join('')}</ul>`).join('')
        || '<p class="empty">Aucun sort pour l\'instant.</p>'}
      <button class="block primary" data-act="add-spells">＋ Ajouter des sorts</button>
      <button class="block" data-act="view-spells">${icon('i-book')}Consulter les sorts</button>
    </section>`;
}

function spellItem(ch, s, prepares) {
  const g = ch.spells.granted?.[s.id];
  const isPrepared = ch.spells.prepared.includes(s.id);
  const tags = [s.conc ? '<span class="tag">C</span>' : '', s.ritual ? '<span class="tag">R</span>' : ''].join('');
  // sort de race : pas besoin de le préparer ; sort de domaine, serment ou cercle : toujours préparé
  const star = prepares && s.level > 0 && !(g && !g.always) ? (g?.always ? '<span class="star on fixed" title="toujours préparé">★</span>'
    : `<button class="star ${isPrepared ? 'on' : ''}" data-act="prepare" data-id="${s.id}" aria-label="préparer">${isPrepared ? '★' : '☆'}</button>`) : '';
  const sub = g ? ` <small class="origin granted">${esc(g.src)}${g.always && prepares && s.level > 0 ? ' · toujours préparé' : ''}${g.note ? ` · ${esc(g.note)}` : ''}</small>` : '';
  return `<li>
    ${star}
    ${rule(`${esc(nm(s))} ${tags}${sub}`, s.desc, spellMeta(s) + `<div class="row two"><a class="button" href="${spellLink(s)}" target="_blank" rel="noopener">Plus d'infos (AideDD)</a>
      ${g ? '<p class="hint">Accordé automatiquement : ne compte pas dans tes limites de sorts.</p>' : `<button class="danger" data-act="forget" data-id="${s.id}">Retirer</button>`}</div>`)}
  </li>`;
}

/** Haut-elfe : choix du tour de magie de magicien s'il n'a pas encore été fait. */
function highElfCard(ch) {
  if (ch.subraceId !== 'high-elf' || ch.raceChoices?.[HIGH_ELF_KEY]) return '';
  return `<section class="card"><h3>Tour de magie de haut-elfe</h3>
    <p class="hint">Ta race te donne un tour de magie de magicien au choix (Intelligence).</p>
    <label class="field"><select data-act-change="he-cantrip"><option value="">— choisir —</option>
      ${wizardCantrips().map((sp) => `<option value="${sp.id}">${esc(nm(sp))}</option>`).join('')}</select></label></section>`;
}

function spellMeta(s, desc = '') {
  return `<dl class="meta">
    <dt>École</dt><dd>${esc(DB.schools[s.school] || s.school)}</dd>
    <dt>Incantation</dt><dd>${esc(s.time)}</dd><dt>Portée</dt><dd>${esc(s.range)}</dd>
    <dt>Composantes</dt><dd>${esc(s.comp)}${s.material ? ` (${esc(s.material)})` : ''}</dd>
    <dt>Durée</dt><dd>${s.conc ? `Concentration, ${esc(s.duration.charAt(0).toLowerCase() + s.duration.slice(1))}` : esc(s.duration)}</dd>
    ${desc ? `<dt>Classes</dt><dd>${esc(s.classes.map((c) => nm(DB.classById[c])).join(', '))}</dd>` : ''}</dl>${desc}
    ${s.higher.length ? `<p><b>Aux niveaux supérieurs.</b> ${esc(s.higher.join(' '))}</p>` : ''}
    ${s.src ? `<p class="hint">Source : ${esc(s.src)}</p>` : ''}`;
}

const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const castKind = (s) => {
  const t = fold(s.time);
  if (t.includes('bonus')) return 'bonus';
  if (t.includes('reaction')) return 'reaction';
  if (/^1 action/.test(t)) return 'action';
  return 'long';
};
const hasComp = (s, c) => new RegExp(`(^|[^A-Z])${c}([^A-Z]|$)`).test(s.comp || '');
const costly = (s) => /\d[\d\s.,]*\s*(po|gp)\b/i.test(s.material || '');

// Consulter tous les sorts (même sans être lanceur de sorts) : mêmes filtres, rien n'est ajouté.
function viewSpells(ch) {
  return modal({
    title: 'Consulter les sorts', body: '<div class="filtered"></div>',
    buttons: [{ label: 'Fermer', primary: true, value: null }],
    onOpen: (d) => spellFilters(d, ch, { view: true }),
  });
}

function spellFilters(d, ch, { view = false } = {}) {
  const maxLv = view ? 9 : Math.max(R.maxSpellLevel(ch), 0);
  const known = ch.spells.known;
  const items = spellList().filter((s) => s.level <= maxLv);
  return mountFilters(d.querySelector('.filtered'), {
        selectAll: !view, readOnly: view,
        key: view ? 'spellsView' : 'spells', items, noun: ['sort', 'sorts'], placeholder: 'Rechercher un sort (FR ou EN)…',
        text: (s) => `${s.fr || ''} ${s.en}`,
        row: (s) => `<span>${esc(nm(s))}${s.conc ? ' <span class="tag">C</span>' : ''}${s.ritual ? ' <span class="tag">R</span>' : ''}</span>
          <small>${s.level ? `niv. ${s.level}` : 'tour'} · ${esc(DB.schools[s.school] || '')}${s.lib ? ' · bibliothèque' : ''}</small>`,
        detail: (s) => `${spellMeta(s, paragraphs(s.desc))}<a class="more" href="${spellLink(s)}" target="_blank" rel="noopener">Plus d'infos (AideDD) ↗</a>`,
        sorts: { level: (a, b) => a.level - b.level || nm(a).localeCompare(nm(b), 'fr'), name: (a, b) => nm(a).localeCompare(nm(b), 'fr') },
        defaults: { sort: ['level'], level: [], cls: R.isCaster(ch) ? [ch.classId] : [], other: view ? [] : ['hide'] },
        groups: [
          { id: 'sort', label: 'Trier par', one: true, options: [{ v: 'level', label: 'Niveau puis nom' }, { v: 'name', label: 'Nom' }] },
          { id: 'level', label: 'Niveau', test: (s, v) => v.includes(String(s.level)),
            options: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => ({ v: String(l), label: l ? String(l) : 'Tours', short: l ? `niv. ${l}` : 'tours', off: l > maxLv })) },
          { id: 'cls', label: 'Classe', keep: true, test: (s, v) => v.some((c) => s.classes.includes(c)),
            options: DB.classes.filter((c) => c.spellAbility).sort((a, b) => nm(a).localeCompare(nm(b), 'fr')).map((c) => ({ v: c.id, label: nm(c) })) },
          { id: 'school', label: 'École', test: (s, v) => v.includes(s.school),
            options: Object.entries(DB.schools).sort((a, b) => a[1].localeCompare(b[1], 'fr')).map(([k, l]) => ({ v: k, label: l })) },
          { id: 'conc', label: 'Concentration', test: (s, v) => v.includes(s.conc ? 'yes' : 'no'),
            options: [{ v: 'yes', label: 'Oui', short: 'concentration' }, { v: 'no', label: 'Non', short: 'sans concentration' }] },
          { id: 'ritual', label: 'Rituel', test: (s, v) => v.includes(s.ritual ? 'yes' : 'no'),
            options: [{ v: 'yes', label: 'Oui', short: 'rituel' }, { v: 'no', label: 'Non', short: 'pas rituel' }] },
          { id: 'time', label: 'Temps d\'incantation', test: (s, v) => v.includes(castKind(s)),
            options: [{ v: 'action', label: 'Action' }, { v: 'bonus', label: 'Action bonus' }, { v: 'reaction', label: 'Réaction' }, { v: 'long', label: '1 minute ou plus' }] },
          { id: 'comp', label: 'Composantes',
            test: (s, v) => (!v.includes('noV') || !hasComp(s, 'V')) && (!v.includes('noM') || !hasComp(s, 'M')) && (!v.includes('cost') || costly(s)),
            options: [{ v: 'noV', label: 'Sans composante verbale' }, { v: 'noM', label: 'Sans composante matérielle' }, { v: 'cost', label: 'Composante matérielle coûteuse' }] },
          { id: 'src', label: 'Source', test: (s, v) => v.includes(s.lib ? 'lib' : 'srd'),
            options: [{ v: 'srd', label: 'SRD' }, { v: 'lib', label: 'Ma bibliothèque' }] },
          { id: 'other', label: 'Autres', test: (s) => !known.includes(s.id), options: [{ v: 'hide', label: 'Masquer les sorts déjà connus', short: 'non connus' }] },
        ],
      });
}

async function addSpells(ch, update) {
  const known = ch.spells.known;
  let ctl;
  const chosen = await modal({
    title: 'Ajouter des sorts', body: '<div class="filtered"></div>',
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: () => ctl.picked() }],
    onOpen: (d) => { ctl = spellFilters(d, ch); },
  });
  // un sort déjà connu (filtre « masquer » éteint) n'est pas ajouté deux fois
  if (chosen) chosen.splice(0, chosen.length, ...chosen.filter((id) => !known.includes(id)));
  if (chosen?.length) {
    update(() => {
      ch.spells.known.push(...chosen);
      // un sort de la bibliothèque est copié dans la fiche : il reste même si la bibliothèque change
      for (const id of chosen) {
        const sp = spellById(id, ch);
        if (sp?.lib) (ch.spells.lib ||= {})[id] = sp;
      }
      R.log(ch, `Sort${chosen.length > 1 ? 's' : ''} ajouté${chosen.length > 1 ? 's' : ''} : ${chosen.map((id) => nm(spellById(id, ch))).join(', ')}.`);
    });
  }
}

// --- Onglet Capacités ---------------------------------------------------------------------

function tabFeatures(ch) {
  const c = R.cls(ch);
  const bg = R.background(ch);
  const groups = { action: [], bonus: [], reaction: [], passive: [] };
  const push = (kind, sub, html) => groups[kind].push({ sub, html });
  const origin = (t) => `<small class="origin">${t}</small>`;

  // Attaques : armes magiques équipées, armes repérées dans l'équipement, mains nues
  const magic = A.magicWeapons(ch);
  for (const m of magic) {
    if (m.w) {
      const a = A.weaponAttack(ch, m.w, m.bonus);
      push('action', 'Attaques', rule(`${esc(m.name)} ${origin('objet magique')} <span class="atk">${signed(a.hit)} · ${esc(a.dmg)}</span>`,
        [`${m.w.ranged ? 'Arme à distance' : 'Arme de corps à corps'}${m.w.props ? ` · ${m.w.props}` : ''}.`, ...(m.it.desc || [])]));
    } else {
      push('action', 'Attaques', rule(`${esc(m.name)} ${origin('objet magique')}${m.bonus ? ` <span class="atk">+${m.bonus} att. et dégâts</span>` : ''}`,
        [...(m.it.desc || []), m.bonus ? '*Précise l\'arme (ex. : « Épée longue ») sur la fiche pour que l\'appli calcule l\'attaque.*' : ''].filter(Boolean)));
    }
  }
  const magicIds = new Set(magic.filter((m) => m.w).map((m) => m.w.id));
  for (const w of A.weaponsOf(ch)) {
    if (magicIds.has(w.id)) continue;
    const a = A.weaponAttack(ch, w);
    push('action', 'Attaques', rule(`${esc(w.fr)} <span class="atk">${signed(a.hit)} · ${esc(a.dmg)}</span>`,
      [`${w.ranged ? 'Arme à distance' : 'Arme de corps à corps'}${w.props ? ` · ${w.props}` : ''}.`,
        a.prof ? '' : '*Tu ne maîtrises pas cette arme : ton bonus de maîtrise n\'est pas ajouté.*'].filter(Boolean)));
  }
  const unarmed = R.abilityMod(ch, 'str') + R.profBonus(ch);
  push('action', 'Attaques', rule(`Attaque à mains nues <span class="atk">${signed(unarmed)} · ${Math.max(1, 1 + R.abilityMod(ch, 'str'))} contondant</span>`,
    ['Un coup de poing, de pied ou de tête.']));

  // Sorts (bibliothèque comprise : noms et textes en français)
  for (const { s: sp, unprepared } of A.usableSpells(ch)) {
    const g = ch.spells.granted?.[sp.id];
    const num = g?.ability ? spellNumbers(ch, sp.id) : R.isCaster(ch) ? { attack: R.spellAttack(ch), dc: R.spellDC(ch) } : null;
    const stat = num ? A.spellStat(sp, num.attack, num.dc) : '';
    const tags = `${sp.conc ? ' <span class="tag">C</span>' : ''}${sp.ritual ? ' <span class="tag">R</span>' : ''}`;
    const html = rule(`${esc(nm(sp))}${tags} ${origin(`${sp.level ? `sort niv. ${sp.level}` : 'tour de magie'}${g ? ` · ${esc(g.src)}` : ''}${g?.note ? ` · ${esc(g.note)}` : ''}${unprepared ? ' · non préparé' : ''}`)}${stat ? ` <span class="atk">${stat}</span>` : ''}`,
      sp.desc, (unprepared ? '<p class="hint">Ce sort n\'est pas préparé : prépare-le (☆) dans l\'onglet Sorts pour pouvoir le lancer.</p>' : '') + spellMeta(sp));
    push(A.spellKind(sp), 'Sorts', unprepared ? html.replace('<details class="rule">', '<details class="rule unprep">') : html);
  }

  // Objets magiques équipés (hors armes) : selon la façon de les utiliser
  for (const it of ch.items || []) {
    if (!it.equipped || it.category === 'weapon') continue;
    const fx = effectText(it);
    const off = it.attunement && !it.attuned;
    const charges = it.effects?.charges;
    const left = charges ? charges - (it.used || 0) : 0;
    const kind = A.itemKind(it);
    push(kind, 'Objets magiques', rule(`${esc(itemLabel(it))} ${origin(off ? 'non lié : sans effet' : 'objet magique')}${charges ? ` <span class="atk">${left}/${charges} ch.</span>` : fx && kind === 'passive' ? ` <span class="atk">${esc(fx)}</span>` : ''}`,
      it.desc, charges ? `<div class="res"><span>Charges${it.effects.recharge ? ` <small>recharge ${esc(it.effects.recharge)}</small>` : ''}</span>${pips('item', it.uid, charges, it.used || 0)}</div>` : ''));
  }

  // Capacités de classe (la Forme sauvage n'apparaît qu'une fois, avec les formes possibles)
  const feats = R.currentFeatures(ch);
  const lastWild = feats.filter((f) => f.id.startsWith('wild-shape')).at(-1);
  for (const f of feats) {
    if (f.id.startsWith('wild-shape') && f !== lastWild) continue;
    if (f === lastWild) {
      push('action', 'Capacités', `<details class="rule ws-rule-card"><summary>${esc(f.name)} ${origin(`${esc(nm(c))} · niv. ${f.level}`)}${wildShapeLine(ch)}</summary>
        ${wildShapeBox(ch)}<p class="hint">La règle de la Forme sauvage est dans Ressources (touche le « + »).</p></details>`);
      continue;
    }
    const opts = [ch.featureChoices?.[f.id]].flat().filter((o) => o && DB.features[o]);
    const extra = opts.map((o) => `<div class="chosen"><b>Choix : ${esc(DB.features[o].en)}</b>${paragraphs(DB.features[o].desc)}</div>`).join('');
    const kind = A.kindOf([...(f.desc || []), ...opts.flatMap((o) => DB.features[o].desc)], f.id);
    push(kind, 'Capacités', rule(`${esc(f.name)} ${origin(`${f.sub ? esc(nm(R.subclass(ch))) : esc(nm(c))} · niv. ${f.level}`)}`, f.desc, extra));
  }
  // Traits raciaux
  for (const t of R.raceTraits(ch)) {
    const extra = t.choice ? `<label class="field">Changer
        <select name="rchoice" data-key="${esc(t.choice.name)}"><option value="">— choisir —</option>
          ${t.choice.options.map((o) => `<option value="${esc(o.name)}" ${o.name === t.picked ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>` : '';
    push(A.kindOf(t.desc, t.id), 'Capacités', rule(`${esc(t.en)} ${origin('race')}`, t.desc, extra));
  }
  if (bg) push('passive', 'Capacités', rule(`${esc(bg.feature.name)} ${origin(`historique · ${esc(nm(bg))}`)}`, bg.feature.desc));

  push('reaction', 'Pour tous', rule('Attaque d\'opportunité', ['Quand une créature hostile que tu vois sort de ton allonge, tu peux utiliser ta réaction pour lui porter une attaque au corps à corps.']));

  const SECTIONS = [
    ['action', 'Actions', 'i-sword', 'Une par tour'],
    ['bonus', 'Actions bonus', 'i-flame', 'Une par tour, si une capacité ou un sort le permet'],
    ['reaction', 'Réactions', 'i-shield', 'Une par round, en réponse à un événement'],
    ['passive', 'Passif et hors combat', 'i-eye', 'Toujours actif, ou utilisé hors du rythme des actions'],
  ];
  const ORDER = ['Attaques', 'Sorts', 'Objets magiques', 'Capacités', 'Pour tous'];
  const section = ([kind, title, ic, hint]) => {
    const items = groups[kind];
    const subs = ORDER.filter((sub) => items.some((i) => i.sub === sub));
    const basics = kind === 'action' ? rule('Actions de base <small class="origin">pour tous</small>',
      A.BASIC_ACTIONS.map(([n, d]) => `**${n}.** ${d}`)) : '';
    return `<section class="card act-card act-${kind}">
      <h3>${icon(ic)} ${title}</h3><p class="hint">${hint}</p>
      ${subs.map((sub) => `<h4 class="act-sub">${sub}</h4>${items.filter((i) => i.sub === sub).map((i) => i.html).join('')}`).join('')
        || '<p class="empty">Rien pour l\'instant.</p>'}
      ${basics}
    </section>`;
  };
  return `
    ${resourceSection(ch, false) || `<section class="card"><h3>Ressources</h3>
      <button data-act="add-counter" class="block">＋ Ajouter un compteur personnalisé</button></section>`}
    ${SECTIONS.map(section).join('')}
    ${ch.level >= c.subclassLevel ? '<button class="block" data-act="change-subclass">Changer de sous-classe</button>' : ''}
    <p class="hint">Classement automatique d'après le texte des règles.</p>`;
}

// --- Équipement non magique : armes et armures du SRD -----------------------------------------

const NM = '<small class="nonmagic">non magique</small>';
const kg = (n) => `${String(n).replace('.', ',')} kg`;
function weaponMeta(ch, w) {
  const a = A.weaponAttack(ch, w);
  return `<dl class="meta"><dt>Type</dt><dd>${WEAPON_CATS[w.cat]}, ${w.ranged ? 'à distance' : 'corps à corps'}</dd>
    <dt>Dégâts</dt><dd>${esc(w.dmg)} ${DMG_TYPES[w.type]}</dd>
    ${w.props ? `<dt>Propriétés</dt><dd>${esc(w.props)}</dd>` : ''}
    <dt>Pour toi</dt><dd>attaque ${signed(a.hit)} · dégâts ${esc(a.dmg)}</dd></dl>
    ${a.prof ? '' : '<p class="hint">Tu ne maîtrises pas cette arme : ton bonus de maîtrise ne s\'ajoute pas à l\'attaque.</p>'}`;
}
function armorWarnings(ch, a) {
  const w = [];
  if (!armorProficient(R.cls(ch).proficiencies, ch.otherProfs, a)) w.push(a.type === 's' ? 'Tu ne maîtrises pas les boucliers.' : 'Tu ne maîtrises pas ce type d\'armure : désavantage aux tests, jets de sauvegarde et attaques de Force ou de Dextérité, et pas de sorts.');
  if (a.str && R.score(ch, 'str') < a.str) w.push(`Force ${a.str} requise : sinon ta vitesse baisse de 3 m.`);
  if (a.stealth) w.push('Désavantage aux tests de Dextérité (Discrétion).');
  return w;
}
function armorMeta(ch, a) {
  const dex = R.abilityMod(ch, 'dex');
  const ca = a.type === 's' ? '+2' : `${a.ac}${a.type === 'l' ? ' + Dex' : a.type === 'm' ? ' + Dex (max 2)' : ''}`;
  return `<dl class="meta"><dt>Type</dt><dd>${ARMOR_TYPES[a.type]}</dd><dt>CA</dt><dd>${ca}${a.type === 's' || armorBase(a, dex) === a.ac ? '' : ` → ${armorBase(a, dex)} pour toi`}</dd>
    ${a.str ? `<dt>Force</dt><dd>${a.str} minimum</dd>` : ''}<dt>Poids</dt><dd>${kg(a.kg)}</dd><dt>Prix</dt><dd>${a.gp} po</dd></dl>
    ${armorWarnings(ch, a).map((t) => `<p class="hint">${t}</p>`).join('')}`;
}

function acSource(ch) {
  const { armor, shield } = wornArmor(ch);
  return [armor ? armor.fr.replace(/^Armure (de |d')/, '').replace(/^./, (c) => c.toUpperCase()) : 'sans armure', shield ? 'bouclier' : ''].filter(Boolean).join(' + ');
}

function gearSection(ch) {
  const gear = ch.gear || [];
  const weapons = gear.filter((g) => g.kind === 'weapon').map((g) => ({ g, w: WEAPONS.find((x) => x.id === g.ref) })).filter((x) => x.w);
  const armors = gear.filter((g) => g.kind === 'armor').map((g) => ({ g, a: ARMORS.find((x) => x.id === g.ref) })).filter((x) => x.a);
  const del = (g) => `<button class="danger" data-act="del-gear" data-id="${g.uid}">Retirer</button>`;
  return `<section class="card gear-card">
    <h3>Équipement</h3>
    <h4 class="act-sub">Armes</h4>
    ${weapons.map(({ g, w }) => {
      const a = A.weaponAttack(ch, w);
      return rule(`${esc(w.fr)}${g.qty > 1 ? ` ×${g.qty}` : ''} ${NM} <span class="atk">${signed(a.hit)} · ${esc(a.dmg)}</span>`, null, weaponMeta(ch, w) + del(g));
    }).join('') || '<p class="empty">Aucune arme.</p>'}
    <button class="block" data-act="add-weapons">＋ Ajouter une arme ${NM}</button>
    <h4 class="act-sub">Armures</h4>
    ${armors.map(({ g, a }) => `<div class="mi-head">${rule(`${esc(a.fr)}${g.qty > 1 ? ` ×${g.qty}` : ''} ${NM}${armorWarnings(ch, a).length ? ' <span class="tag">!</span>' : ''}`, null, armorMeta(ch, a) + del(g))}
      <span class="mi-tog"><button class="chip ${g.equipped ? 'on' : ''}" data-act="gear-wear" data-id="${g.uid}">${g.equipped ? '✓ ' : ''}Portée</button></span></div>`).join('')
      || '<p class="empty">Aucune armure.</p>'}
    ${armors.length ? `<p class="hint">L'armure et le bouclier portés comptent dans la CA${ch.ac != null ? ', sauf si tu as saisi ta CA à la main' : ''}.</p>` : ''}
    <button class="block" data-act="add-armors">＋ Ajouter une armure ${NM}</button>
    <h4 class="act-sub">Autre équipement</h4>
    <label class="field"><textarea data-note="inventory" rows="6" aria-label="Autre équipement">${esc(ch.inventory || '')}</textarea></label>
  </section>`;
}

async function pickGear(ch, kind) {
  const weapon = kind === 'weapon';
  const opt = (pairs) => pairs.map(([v, label]) => ({ v, label }));
  const PROPS = ['finesse', 'légère', 'lourde', 'lancer', 'allonge', 'à deux mains', 'polyvalente', 'munitions', 'chargement'];
  let ctl;
  const chosen = await modal({
    title: weapon ? 'Ajouter une arme' : 'Ajouter une armure', body: `<p class="hint">${weapon ? 'Armes ordinaires, non magiques.' : 'Armures et bouclier ordinaires, non magiques.'} Pour une arme ou une armure magique, utilise « Objets magiques », plus bas dans le Sac. <span class="noprof">En rouge</span> : tu ne la maîtrises pas (ajout possible quand même).</p><div class="filtered"></div>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: () => ctl.picked() }],
    onOpen: (d) => {
      ctl = mountFilters(d.querySelector('.filtered'), weapon ? {
        key: 'weapons', items: WEAPONS, noun: ['arme', 'armes'], placeholder: 'Rechercher une arme (FR ou EN)…',
        text: (w) => `${w.fr} ${w.en}`,
        row: (w) => `<span class="${A.proficient(ch, w) ? '' : 'noprof'}">${esc(w.fr)}</span><small>${esc(w.dmg)} ${DMG_TYPES[w.type]} · ${w.cat === 's' ? 'courante' : 'de guerre'}${w.ranged ? ' · distance' : ''}</small>`,
        detail: (w) => weaponMeta(ch, w),
        sorts: { name: (a, b) => a.fr.localeCompare(b.fr, 'fr'), cat: (a, b) => a.cat.localeCompare(b.cat) * -1 || a.fr.localeCompare(b.fr, 'fr') },
        defaults: { sort: ['cat'] },
        groups: [
          { id: 'sort', label: 'Trier par', one: true, options: opt([['cat', 'Catégorie puis nom'], ['name', 'Nom']]) },
          { id: 'cat', label: 'Catégorie', test: (w, v) => v.includes(w.cat), options: opt([['s', 'Courante'], ['m', 'De guerre']]) },
          { id: 'range', label: 'Portée', test: (w, v) => v.includes(w.ranged ? 'r' : 'm'), options: opt([['m', 'Corps à corps'], ['r', 'À distance']]) },
          { id: 'dmg', label: 'Dégâts', test: (w, v) => v.includes(w.type), options: opt([['t', 'Tranchant'], ['p', 'Perforant'], ['c', 'Contondant']]) },
          { id: 'props', label: 'Propriétés', test: (w, v) => v.every((p) => w.props.includes(p)), options: PROPS.map((p) => ({ v: p, label: p.charAt(0).toUpperCase() + p.slice(1) })) },
          { id: 'prof', label: 'Maîtrise', test: (w) => A.proficient(ch, w), options: [{ v: 'yes', label: 'Seulement les armes que je maîtrise', short: 'maîtrisées' }] },
        ],
      } : {
        key: 'armors', items: ARMORS, noun: ['armure', 'armures'], placeholder: 'Rechercher une armure (FR ou EN)…',
        text: (a) => `${a.fr} ${a.en}`,
        row: (a) => `<span class="${armorProficient(R.cls(ch).proficiencies, ch.otherProfs, a) ? '' : 'noprof'}">${esc(a.fr)}</span><small>${a.type === 's' ? 'CA +2' : `CA ${a.ac}${a.type === 'l' ? ' + Dex' : a.type === 'm' ? ' + Dex (max 2)' : ''}`} · ${ARMOR_TYPES[a.type].replace('Armure ', '').toLowerCase()}</small>`,
        detail: (a) => armorMeta(ch, a),
        sorts: { type: () => 0, name: (a, b) => a.fr.localeCompare(b.fr, 'fr') },
        defaults: { sort: ['type'] },
        groups: [
          { id: 'sort', label: 'Trier par', one: true, options: opt([['type', 'Type puis CA'], ['name', 'Nom']]) },
          { id: 'type', label: 'Type', test: (a, v) => v.includes(a.type), options: Object.entries(ARMOR_TYPES).map(([v, label]) => ({ v, label })) },
          { id: 'stealth', label: 'Discrétion', test: (a) => !a.stealth, options: [{ v: 'ok', label: 'Sans désavantage en Discrétion', short: 'discrète' }] },
          { id: 'prof', label: 'Maîtrise', test: (a) => armorProficient(R.cls(ch).proficiencies, ch.otherProfs, a), options: [{ v: 'yes', label: 'Seulement celles que je maîtrise', short: 'maîtrisées' }] },
        ],
      });
    },
  });
  return chosen?.length ? chosen : null;
}

async function addGear(ch, update, kind) {
  const chosen = await pickGear(ch, kind);
  if (!chosen) return;
  const table = kind === 'weapon' ? WEAPONS : ARMORS;
  const before = R.armorClass(ch);
  update(() => {
    ch.gear ||= [];
    for (const ref of chosen) {
      const entry = { uid: newId(), kind, ref };
      if (kind === 'armor') {
        const a = ARMORS.find((x) => x.id === ref);
        // portée d'office si rien d'équivalent n'est déjà porté (une armure, un bouclier)
        const { armor, shield } = wornArmor(ch);
        entry.equipped = a.type === 's' ? !shield : !armor;
      }
      ch.gear.push(entry);
    }
    R.log(ch, `${kind === 'weapon' ? 'Arme' : 'Armure'}${chosen.length > 1 ? 's' : ''} ajoutée${chosen.length > 1 ? 's' : ''} : ${chosen.map((id) => table.find((x) => x.id === id).fr).join(', ')}.`);
  });
  if (kind === 'armor' && ch.ac != null && R.defaultAC(ch) !== ch.ac
    && await confirmBox('Classe d\'armure', `Ta CA est saisie à la main (${ch.ac}). Utiliser la CA calculée avec ton armure (${R.defaultAC(ch)}) ?`, 'Utiliser')) {
    update(() => { ch.ac = null; R.log(ch, `Classe d'armure calculée : ${R.armorClass(ch)}.`); });
  } else if (kind === 'armor' && R.armorClass(ch) !== before) toast(`Classe d'armure : ${R.armorClass(ch)}`);
}

// --- Onglet Notes -------------------------------------------------------------------------

// --- Onglet Sac : pièces et équipement -----------------------------------------------------

/** Valeur totale (pièces + objets au prix connu), avec le détail objet par objet derrière un « + ». */
function bagTotal(ch, open = false) {
  const coins = purseCp(ch.money);
  const items = gearValues(ch);
  const magic = (ch.items || []).map((it) => ({ name: itemLabel(it), qty: 1, cp: null }));
  const all = [...items, ...magic];
  const total = coins + items.reduce((t, x) => t + (x.cp || 0), 0);
  const unknown = all.filter((x) => x.cp == null).length;
  return `<details class="eq-det bag-total" ${open ? 'open' : ''}><summary><span class="eq-plus" aria-hidden="true"></span>
      Valeur totale : <b>${formatCp(total)}</b>
      <small>pièces ${formatCp(coins)} · objets ${formatCp(total - coins)}${unknown ? ` · ${unknown} sans prix` : ''}</small></summary>
    <ul class="bag-list">
      <li><span>Pièces</span><b>${formatCp(coins)}</b></li>
      ${all.map((x) => `<li><span>${esc(x.name)}${x.qty > 1 ? ` ×${x.qty}` : ''}</span><b>${x.cp == null ? '<i>sans prix</i>' : formatCp(x.cp)}</b></li>`).join('')}
    </ul>
    ${magic.length ? '<p class="hint">Les objets magiques n\'ont pas de prix dans les règles de base : ils ne sont pas comptés.</p>' : ''}
    <p class="hint">Seuls les armes, armures et sacs connus sont comptés ; le reste du texte libre n'a pas de prix.</p>
  </details>`;
}

function tabBag(ch) {
  return `
    <section class="card purse">
      <h3>Pièces</h3>
      <div class="money">${[['pp', 'pp'], ['gp', 'po'], ['sp', 'pa'], ['cp', 'pc']].map(([k, l]) => `<label>${l}
        <input type="number" inputmode="numeric" min="0" data-money="${k}" value="${ch.money[k] || 0}"></label>`).join('')}</div>
      <p class="hint">1 pp = 10 po · 1 po = 10 pa · 1 pa = 10 pc</p>
      <div class="row two"><button data-act="coins-pay">➖ Payer</button><button class="good" data-act="coins-gain">➕ Gagner</button></div>
      <button class="block" data-act="coins-group">⇄ Convertir (regrouper les pièces)</button>
      <div id="bag-total">${bagTotal(ch)}</div>
    </section>
    ${gearSection(ch)}
    ${itemsSection(ch)}`;
}

// --- Onglet Notes : maîtrises, histoire et notes ------------------------------------------

function tabNotes(ch) {
  const field = (key, label, rows = 4, hint = '') => `<label class="field">${label}
    <textarea data-note="${key}" rows="${rows}" ${hint ? `placeholder="${esc(hint)}"` : ''}>${esc(ch[key] || '')}</textarea></label>`;
  return `
    <section class="card">
      <h3>Maîtrises</h3>
      <p><b>De classe :</b> ${esc(R.cls(ch).proficiencies.join(', '))}</p>
      ${field('otherProfs', 'Autres maîtrises (armes, armures, outils)', 3)}
      ${field('languages', 'Langues', 2)}
    </section>
    <section class="card">
      <h3>Personnage</h3>
      <p class="hint"><b>Alignement :</b> ${esc(ch.alignment || '—')} · <b>Joueur :</b> ${esc(ch.player || '—')}</p>
      ${field('personality', 'Personnalité, idéaux, liens, défauts', 4)}
      ${field('backstory', 'Histoire', 8, 'D\'où vient ton personnage, sa famille, ce qui l\'a poussé à l\'aventure…')}
    </section>
    <section class="card">
      <h3>Notes</h3>
      ${field('notes', 'Notes de campagne', 8)}
    </section>`;
}

// --- Sous-classe ----------------------------------------------------------------------------

async function changeSubclass(ch, update) {
  const value = await modal({
    title: 'Sous-classe',
    body: `${subclassPickerHtml(ch.classId, currentValue(ch), 'sc')}<div id="sc-detail"></div>
      <p class="hint">Les capacités affichées sur la fiche suivront la sous-classe choisie.</p>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', primary: true, value: (d) => d.querySelector('[name=sc]:checked')?.value }],
    onOpen: (d) => {
      const show = () => { d.querySelector('#sc-detail').innerHTML = subclassDetailHtml(ch.classId, d.querySelector('[name=sc]:checked')?.value); };
      d.addEventListener('change', show);
      show();
    },
  });
  if (!value || value === currentValue(ch)) return;
  update(() => {
    Object.assign(ch, subclassFields(ch.classId, value));
    R.log(ch, `Sous-classe : ${nm(R.subclass(ch))}.`, 'level');
  });
  window.dispatchEvent(new HashChangeEvent('hashchange')); // met aussi à jour l'en-tête
}

// --- Dés de vie : on touche les dés à utiliser, la case propose la moyenne -----------------

async function hitDiceDialog(ch) {
  const c = R.cls(ch);
  const con = R.abilityMod(ch, 'con');
  const left = ch.level - (ch.hitDiceUsed || 0);
  const perDie = R.averageHitDie(c.hitDie) + con;
  let n = 1;
  const text = () => `Lance ${n}d${c.hitDie} et ajoute ${n > 1 ? `${n} fois ` : ''}ton modificateur de Constitution (${signed(con)}). PV récupérés :`;
  return modal({
    title: 'Dés de vie',
    body: `<p class="hd-text">${text()}</p>
      <input type="number" inputmode="numeric" name="n" value="${Math.max(0, perDie)}" class="big-input">
      <div class="hd-pick" role="group" aria-label="Dés de vie à utiliser">
        ${Array.from({ length: left }, (_, i) => `<button type="button" class="hd-die ${i < n ? 'on' : ''}" data-i="${i}"
          aria-pressed="${i < n}" aria-label="Dé ${i + 1}">${hitDie(c.hitDie, i, false)}</button>`).join('')}
      </div>
      <p class="hint hd-count"></p>`,
    buttons: [{ label: 'Annuler', value: null }, {
      label: 'Valider', primary: true,
      value: (d) => ({ dice: n, hp: Math.max(0, parseInt(d.querySelector('[name=n]').value, 10) || 0) }),
    }],
    onOpen: (d) => {
      const input = d.querySelector('[name=n]');
      const sync = () => {
        d.querySelectorAll('.hd-die').forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-pressed', i < n); });
        d.querySelector('.hd-text').textContent = text();
        d.querySelector('.hd-count').textContent = `${n} dé${n > 1 ? 's' : ''} sur ${left} · moyenne ${perDie} PV par dé`;
        input.value = Math.max(0, n * perDie);
      };
      d.querySelector('.hd-pick').addEventListener('click', (e) => {
        const b = e.target.closest('.hd-die');
        if (!b) return;
        const i = Number(b.dataset.i);
        n = (i + 1 === n && n > 1) ? n - 1 : i + 1; // toucher le dernier dé choisi le retire
        sync();
      });
      sync();
    },
  });
}

// --- Repos court --------------------------------------------------------------------------

async function shortRestDialog(ch, update) {
  const c = R.cls(ch);
  const con = R.abilityMod(ch, 'con');
  const left = ch.level - (ch.hitDiceUsed || 0);
  const perDie = R.averageHitDie(c.hitDie) + con;
  const missing = R.maxHP(ch) - ch.hp.current;
  const r = await modal({
    title: 'Repos court',
    body: `<p>Les capacités qui se rechargent après un repos court sont récupérées.</p>
      <h4>Dés de vie</h4>
      <p>Il te reste <b>${left} d${c.hitDie}</b>. PV manquants : <b>${missing}</b>.
        Pour chaque dé, lance 1d${c.hitDie} et ajoute ta Constitution (${signed(con)}).</p>
      <div class="row two">
        <label class="field">Dés utilisés
          <input type="number" inputmode="numeric" name="dice" min="0" max="${left}" value="0" ${left ? '' : 'disabled'}></label>
        <label class="field">PV récupérés
          <input type="number" inputmode="numeric" name="hp" min="0" value="0" ${left ? '' : 'disabled'}></label>
      </div>
      <p class="hint">Les PV récupérés sont proposés selon la moyenne (${perDie} par dé) : remplace-les par le total de tes jets.</p>`,
    buttons: [{ label: 'Annuler', value: null }, {
      label: 'Se reposer', primary: true,
      value: (d) => ({ dice: parseInt(d.querySelector('[name=dice]').value, 10) || 0, hp: parseInt(d.querySelector('[name=hp]').value, 10) || 0 }),
    }],
    onOpen: (d) => {
      const dice = d.querySelector('[name=dice]');
      const hp = d.querySelector('[name=hp]');
      dice.addEventListener('input', () => {
        const n = Math.max(0, Math.min(left, parseInt(dice.value, 10) || 0));
        hp.value = Math.max(0, n * perDie);
      });
    },
  });
  if (!r) return;
  const dice = Math.max(0, Math.min(left, r.dice));
  update(() => {
    R.shortRest(ch);
    if (dice > 0) {
      ch.hitDiceUsed = (ch.hitDiceUsed || 0) + dice;
      R.heal(ch, Math.max(0, r.hp));
    }
    R.log(ch, `Repos court${dice ? ` : ${dice} dé${dice > 1 ? 's' : ''} de vie, +${Math.max(0, r.hp)} PV` : ''}.`, 'rest');
  });
  toast('Repos court terminé');
}

// --- Onglet Suivi -------------------------------------------------------------------------

let showRests = false;

function tabLog(ch) {
  const entries = ch.log.filter((e) => showRests || e.kind !== 'rest');
  const byLevel = {};
  for (const e of entries) (byLevel[e.level] ||= []).push(e);
  const fmt = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  const levels = Object.keys(byLevel).map(Number).sort((a, b) => b - a);
  return `
    <div class="log-head"><h2>📜 Suivi</h2><a class="button" href="#/perso/${ch.id}/combat">‹ Retour à la fiche</a></div>
    <p class="hint">Le suivi garde la trace des choix faits à chaque niveau et des modifications de la fiche. Il s'ouvre depuis le menu ⋮.</p>
    <label class="chip"><input type="checkbox" data-act="toggle-rests" ${showRests ? 'checked' : ''}> Afficher aussi les repos</label>
    ${levels.map((lv) => `<section class="card log">
      <h3>Niveau ${lv}</h3>
      <ul>${byLevel[lv].map((e) => `<li class="${e.kind}"><small>${fmt(e.date)}</small> ${esc(e.text)}</li>`).join('')}</ul>
    </section>`).join('') || '<p class="empty">Rien à afficher pour l\'instant.</p>'}
    <section class="card">
      <h3>Ajouter une note au suivi</h3>
      <textarea data-lognote rows="2" placeholder="Ex. : Objet magique trouvé, changement d'armure…"></textarea>
      <button class="block" data-act="add-log">Ajouter</button>
    </section>`;
}

// --- Événements ---------------------------------------------------------------------------

function changeUse(ch, kind, key, value) {
  if (kind === 'slot') {
    const max = R.spellSlots(ch)[key];
    ch.slotsUsed[key] = Math.max(0, Math.min(max, value));
  } else if (kind === 'res') {
    const r = R.resources(ch).find((x) => x.id === key);
    ch.used[key] = Math.max(0, Math.min(r.max, value));
  } else if (kind === 'counter') {
    const k = ch.counters.find((x) => x.id === key);
    k.used = Math.max(0, Math.min(k.max, value));
  } else if (kind === 'death') {
    ch.deathSaves[key] = Math.max(0, Math.min(3, value));
  } else if (kind === 'item') {
    const it = ch.items.find((x) => x.uid === key);
    if (it) it.used = Math.max(0, Math.min(it.effects?.charges || 0, value));
  }
}

function currentUse(ch, kind, key) {
  if (kind === 'slot') return ch.slotsUsed[key] || 0;
  if (kind === 'res') return ch.used[key] || 0;
  if (kind === 'counter') return ch.counters.find((x) => x.id === key)?.used || 0;
  if (kind === 'death') return ch.deathSaves[key];
  if (kind === 'item') return ch.items.find((x) => x.uid === key)?.used || 0;
  return 0;
}

async function onClick(e, ch, update) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  const kind = b.dataset.kind;
  const key = kind === 'slot' ? Number(b.dataset.key) : b.dataset.key;

  switch (act) {
    case 'pip': {
      const i = Number(b.dataset.i);
      const used = currentUse(ch, kind, key);
      update(() => changeUse(ch, kind, key, i < used ? i : i + 1));
      break;
    }
    case 'use': update(() => changeUse(ch, kind, key, currentUse(ch, kind, key) + 1)); break;
    case 'restore': update(() => changeUse(ch, kind, key, currentUse(ch, kind, key) - 1)); break;
    case 'hp': update(() => (Number(b.dataset.d) < 0 ? R.damage(ch, 1) : R.heal(ch, 1))); break;
    case 'damage': {
      const n = await askNumber('Dégâts subis', 'Nombre de points de dégâts :');
      if (n > 0) {
        update(() => R.damage(ch, n));
        if (ch.hp.current === 0) toast('À 0 PV : jets contre la mort !');
      }
      break;
    }
    case 'heal': {
      const n = await askNumber('Soins', 'Nombre de points de vie récupérés :');
      if (n > 0) update(() => R.heal(ch, n));
      break;
    }
    case 'temp': {
      const n = await askNumber('Points de vie temporaires', 'Les PV temporaires ne se cumulent pas : on garde la valeur la plus haute.', ch.hp.temp || '');
      if (n !== null) update(() => { ch.hp.temp = Math.max(0, n); });
      break;
    }
    case 'ac': {
      const r = await modal({
        title: 'Classe d\'armure',
        body: `<p>Saisis ta CA à la main, ou laisse vide pour la CA calculée (${R.defaultAC(ch)} : ${acSource(ch)}). Ajoute ton armure et ton bouclier dans Sac → Équipement pour qu'ils comptent tout seuls.</p>
          ${itemBonuses(ch).ac ? `<p class="hint">Sans les objets magiques : leur bonus (${signed(itemBonuses(ch).ac)}) s'ajoute tout seul.</p>` : ''}
          <input type="number" inputmode="numeric" name="ac" class="big-input" value="${ch.ac ?? ''}">`,
        buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', primary: true, value: (d) => ({ v: d.querySelector('[name=ac]').value }) }],
      });
      if (r) update(() => {
        const v = parseInt(r.v, 10);
        ch.ac = Number.isNaN(v) ? null : v;
        R.log(ch, `Classe d'armure : ${ch.ac ?? `${R.defaultAC(ch)} (${acSource(ch)})`}.`);
      });
      break;
    }
    case 'stop-pending': {
      update((c) => { delete c.pendingLevel; R.log(c, `Création arrêtée au niveau ${c.level}.`, 'level'); });
      break;
    }
    case 'hitdie': {
      const r = await hitDiceDialog(ch);
      if (r) {
        update(() => {
          ch.hitDiceUsed = (ch.hitDiceUsed || 0) + r.dice;
          R.heal(ch, r.hp);
          R.log(ch, `${r.dice} dé${r.dice > 1 ? 's' : ''} de vie : +${r.hp} PV.`, 'rest');
        });
      }
      break;
    }
    case 'concentration': {
      const n = await askNumber('Test de concentration', 'Dégâts subis :');
      if (n > 0) {
        const dc = Math.max(10, Math.floor(n / 2));
        await modal({ title: 'Test de concentration', body: `<p>Jet de sauvegarde de <b>Constitution</b> (${signed(R.saveBonus(ch, 'con'))}) contre un <b>DD ${dc}</b>.</p>` });
      }
      break;
    }
    case 'cond': update(() => {
      const i = ch.conditions.indexOf(b.dataset.id);
      if (i >= 0) ch.conditions.splice(i, 1); else ch.conditions.push(b.dataset.id);
    }); break;
    case 'exh': update(() => { ch.exhaustion = Math.max(0, Math.min(6, (ch.exhaustion || 0) + Number(b.dataset.d))); }); break;
    case 'short': shortRestDialog(ch, update); break;
    case 'long':
      if (await confirmBox('Repos long', 'Récupérer tous les PV, emplacements de sorts et capacités, et la moitié des dés de vie ?', 'Se reposer')) {
        update(() => { R.longRest(ch); R.log(ch, 'Repos long.', 'rest'); });
        toast('Repos long terminé');
      }
      break;
    case 'skill': update(() => {
      const id = b.dataset.id;
      const rank = R.skillRank(ch, id);
      ch.skillProfs = ch.skillProfs.filter((s) => s !== id);
      ch.expertise = (ch.expertise || []).filter((s) => s !== id);
      if (rank === 0) ch.skillProfs.push(id);
      if (rank === 1) { ch.skillProfs.push(id); ch.expertise.push(id); }
      R.log(ch, `${nm(DB.skillById[id])} : ${['maîtrise', 'expertise', 'aucune maîtrise'][rank]}.`);
    }); break;
    case 'add-spells': addSpells(ch, update); break;
    case 'view-spells': viewSpells(ch); break;
    case 'add-items': addItems(ch, update); break;
    case 'add-weapons': addGear(ch, update, 'weapon'); break;
    case 'coins-pay': case 'coins-gain': {
      const pay = act === 'coins-pay';
      const r = await modal({
        title: pay ? 'Payer' : 'Gagner des pièces',
        body: `<div class="row two"><input type="number" inputmode="numeric" min="0" name="n" class="big-input" placeholder="0">
          <select name="c">${Object.keys(COIN_CP).map((k) => `<option value="${k}" ${k === 'gp' ? 'selected' : ''}>${COIN_LABEL[k]}</option>`).join('')}</select></div>
          <p class="hint">Tu as ${formatCp(purseCp(ch.money))}. ${pay ? 'La monnaie est rendue tout seule.' : ''} Les pièces sont ensuite regroupées (10 pc → 1 pa, 10 pa → 1 po, 10 po → 1 pp).</p>`,
        buttons: [{ label: 'Annuler', value: null }, { label: pay ? 'Payer' : 'Gagner', primary: true,
          value: (d) => ({ n: Math.max(0, parseInt(d.querySelector('[name=n]').value, 10) || 0), c: d.querySelector('[name=c]').value }) }],
      });
      if (!r || !r.n) break;
      const cost = r.n * COIN_CP[r.c];
      const have = purseCp(ch.money);
      if (pay && cost > have) { toast(`Pas assez : il te manque ${formatCp(cost - have)}.`); break; }
      update(() => {
        ch.money = coinsFromCp(have + (pay ? -cost : cost));
        R.log(ch, `${pay ? 'Payé' : 'Gagné'} ${r.n} ${COIN_LABEL[r.c]} (reste ${formatCp(purseCp(ch.money))}).`);
      });
      break;
    }
    case 'coins-group': update(() => { ch.money = coinsFromCp(purseCp(ch.money)); R.log(ch, `Pièces regroupées : ${formatCp(purseCp(ch.money))}.`); }); break;
    case 'add-armors': addGear(ch, update, 'armor'); break;
    case 'gear-wear': update(() => {
      const g = ch.gear.find((x) => x.uid === b.dataset.id);
      const a = ARMORS.find((x) => x.id === g.ref);
      g.equipped = !g.equipped;
      // une seule armure (et un seul bouclier) portée à la fois
      if (g.equipped) for (const o of ch.gear) if (o !== g && o.kind === 'armor' && (ARMORS.find((x) => x.id === o.ref)?.type === 's') === (a.type === 's')) o.equipped = false;
      R.log(ch, `${a.fr} : ${g.equipped ? 'portée' : 'retirée'} (CA ${R.armorClass(ch)}).`);
    }); break;
    case 'del-gear': {
      const g = ch.gear.find((x) => x.uid === b.dataset.id);
      const ref = (g.kind === 'weapon' ? WEAPONS : ARMORS).find((x) => x.id === g.ref);
      if (await confirmBox('Retirer', `Retirer « ${ref.fr} » de l'équipement ?`, 'Retirer', true)) {
        update(() => { ch.gear = ch.gear.filter((x) => x !== g); R.log(ch, `${g.kind === 'weapon' ? 'Arme' : 'Armure'} retirée : ${ref.fr}.`); });
      }
      break;
    }
    case 'item-equip': update(() => {
      const it = ch.items.find((x) => x.uid === b.dataset.id);
      it.equipped = !it.equipped;
      R.log(ch, `${itemLabel(it)} : ${it.equipped ? 'équipé' : 'retiré'}.`);
    }); break;
    case 'item-attune': {
      const it = ch.items.find((x) => x.uid === b.dataset.id);
      if (!it.attuned && ch.items.filter((x) => x.attuned).length >= MAX_ATTUNED) { toast(`${MAX_ATTUNED} objets liés au maximum : retire d'abord un lien.`); break; }
      if (!it.attuned && !canAttune(ch, it)) toast(`Harmonisation ${it.attunementBy} : vérifie avec ton MJ.`);
      update(() => { it.attuned = !it.attuned; R.log(ch, `${itemLabel(it)} : ${it.attuned ? 'harmonisé' : 'harmonisation rompue'}.`); });
      break;
    }
    case 'del-item': {
      const it = ch.items.find((x) => x.uid === b.dataset.id);
      if (it && await confirmBox('Retirer l\'objet', `Retirer « ${itemLabel(it)} » de la fiche ?`, 'Retirer', true)) {
        update(() => { ch.items = ch.items.filter((x) => x !== it); R.log(ch, `Objet magique retiré : ${itemLabel(it)}.`); });
      }
      break;
    }
    case 'change-subclass': changeSubclass(ch, update); break;
    case 'toggle-rests': showRests = b.checked; update(() => {}); break;
    case 'add-log': {
      const box = b.parentElement.querySelector('[data-lognote]');
      const text = box.value.trim();
      if (text) update(() => R.log(ch, text, 'note'));
      break;
    }
    case 'prepare': update(() => {
      const i = ch.spells.prepared.indexOf(b.dataset.id);
      if (i >= 0) ch.spells.prepared.splice(i, 1); else ch.spells.prepared.push(b.dataset.id);
    }); break;
    case 'forget': update(() => {
      R.log(ch, `Sort retiré : ${nm(spellById(b.dataset.id, ch))}.`);
      ch.spells.known = ch.spells.known.filter((s) => s !== b.dataset.id);
      ch.spells.prepared = ch.spells.prepared.filter((s) => s !== b.dataset.id);
    }); break;
    case 'add-counter': {
      const r = await modal({
        title: 'Nouveau compteur',
        body: `<label class="field">Nom <input name="name" placeholder="Ex. : Potion de soins, Munitions…"></label>
          <label class="field">Nombre maximum <input name="max" type="number" inputmode="numeric" value="1" min="1"></label>
          <label class="field">Se recharge
            <select name="reset"><option value="long">après un repos long</option><option value="short">après un repos court ou long</option>
              <option value="none">jamais (manuel)</option></select></label>`,
        buttons: [{ label: 'Annuler', value: null }, {
          label: 'Ajouter', primary: true,
          value: (d) => ({ name: d.querySelector('[name=name]').value.trim(), max: parseInt(d.querySelector('[name=max]').value, 10), reset: d.querySelector('[name=reset]').value }),
        }],
      });
      if (r && r.name && r.max > 0) update(() => {
        ch.counters.push({ id: newId(), name: r.name, max: Math.min(r.max, 999), reset: r.reset, used: 0 });
        R.log(ch, `Compteur ajouté : ${r.name} (${r.max}).`);
      });
      break;
    }
    case 'ws-cr': {
      const on = !b.classList.contains('on');
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      filterWildShape(b.closest('.ws-box'));
      break;
    }
    case 'ws-move': {
      const box = b.closest('.ws-box');
      for (const x of box.querySelectorAll('[data-act=ws-move]')) x.classList.toggle('on', x === b);
      filterWildShape(box);
      break;
    }
    case 'res-info': {
      const id = b.dataset.id;
      const open = !openRes.has(id);
      if (open) openRes.add(id); else openRes.delete(id);
      for (const x of document.querySelectorAll(`[data-act="res-info"][data-id="${id}"]`)) { x.classList.toggle('open', open); x.setAttribute('aria-expanded', open); }
      for (const d of document.querySelectorAll(`.res-info[data-res="${id}"]`)) d.hidden = !open;
      break;
    }
    case 'del-counter':
      if (await confirmBox('Supprimer le compteur', 'Supprimer ce compteur ?', 'Supprimer', true)) {
        update(() => {
          R.log(ch, `Compteur supprimé : ${ch.counters.find((k) => k.id === b.dataset.id)?.name}.`);
          ch.counters = ch.counters.filter((k) => k.id !== b.dataset.id);
        });
      }
      break;
    default:
  }
}

function onChange(e, ch, update) {
  const t = e.target;
  if (t.dataset.actChange === 'he-cantrip' && t.value) {
    update(() => {
      ch.raceChoices = { ...(ch.raceChoices || {}), [HIGH_ELF_KEY]: t.value };
      R.log(ch, `Tour de magie de haut-elfe : ${nm(spellById(t.value, ch))}.`);
    });
    return;
  }
  if (t.name === 'rchoice' && t.value) {
    update(() => {
      ch.raceChoices = { ...(ch.raceChoices || {}), [t.dataset.key]: t.value };
      R.log(ch, `${t.dataset.key} : ${t.value}.`);
    });
    return;
  }
  if (t.dataset.base) {
    const v = parseInt(t.value, 10);
    const a = t.dataset.base;
    if (v >= 1 && v <= 30 && v !== ch.baseAbilities[a]) {
      update(() => {
        R.log(ch, `${abilityName(a)} de base : ${ch.baseAbilities[a]} → ${v}.`);
        ch.baseAbilities[a] = v;
        ch.hp.current = Math.min(ch.hp.current, R.maxHP(ch));
      });
    }
  }
}

let noteTimer;
function onInput(e, ch) {
  const t = e.target;
  if (t.classList.contains('ws-search')) { filterWildShape(t.closest('.ws-box')); return; }
  if (t.dataset.note) ch[t.dataset.note] = t.value;
  else if (t.dataset.money) {
    ch.money[t.dataset.money] = Math.max(0, parseInt(t.value, 10) || 0);
    const box = document.getElementById('bag-total');
    if (box) box.innerHTML = bagTotal(ch, !!box.querySelector('details[open]'));
  } else return;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => saveCharacter(ch), 400);
}

// --- Menu ---------------------------------------------------------------------------------

async function openMenu(ch) {
  const choice = await modal({
    title: ch.name,
    body: '<p class="hint">Que veux-tu faire ?</p>',
    buttons: [
      { label: ch.level < 20 ? `⬆ Monter au niveau ${ch.level + 1}` : 'Niveau maximum atteint', value: 'levelup' },
      { label: '🎲 Montrer au MJ (QR code)', value: 'mj' },
      { label: '📜 Suivi', value: 'log' },
      { label: '🕘 Historique des versions', value: 'history' },
      { label: '💾 Sauvegarder une version', value: 'snapshot' },
      { label: '📤 Sauvegarder ailleurs', value: 'export' },
      { label: '🗑 Supprimer', value: 'delete', danger: true },
      { label: 'Fermer', value: null },
    ],
  });
  if (choice === 'levelup' && ch.level < 20) location.hash = `#/perso/${ch.id}/niveau`;
  if (choice === 'mj') showToGM(ch);
  if (choice === 'log') location.hash = `#/perso/${ch.id}/suivi`;
  if (choice === 'history') location.hash = `#/perso/${ch.id}/historique`;
  if (choice === 'snapshot') {
    const label = await modal({
      title: 'Sauvegarder une version',
      body: '<label class="field">Nom de la version <input name="l" placeholder="Ex. : Avant le donjon"></label>',
      buttons: [{ label: 'Annuler', value: null }, { label: 'Sauvegarder', primary: true, value: (d) => d.querySelector('[name=l]').value.trim() || 'Sauvegarde manuelle' }],
    });
    if (label) { snapshot(ch, label); R.log(ch, `Version sauvegardée : « ${label} ».`, 'note'); saveCharacter(ch); toast('Version sauvegardée'); }
  }
  if (choice === 'export') backupDialog([ch.id]);
  if (choice === 'delete' && await confirmBox('Supprimer', `Supprimer définitivement ${ch.name} et tout son historique ? Pense à l'exporter avant.`, 'Supprimer', true)) {
    deleteCharacter(ch.id);
    toast('Personnage supprimé');
    location.hash = '#/';
  }
}
