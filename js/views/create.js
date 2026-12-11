// Assistant de création de personnage (niveau 1), étape par étape.
import { DB, nm, ABILITIES, abbr, abilityName, spellById } from '../data.js';
import { buildCharacter, mod, customRaceObject, log, splitTraits } from '../rules.js';
import { newId, saveCharacter, snapshot } from '../store.js';
import { esc, paragraphs, signed, toast, modal } from '../ui.js';
import { library, subracesFor, getItem } from '../library.js';
import { subclassPickerHtml, subclassDetailHtml, subclassFields } from '../subclassPicker.js';
import { wizardCantrips, HIGH_ELF_KEY } from '../granted.js';
import { nudgeBackup } from '../backup.js';
import { WEAPONS, ARMORS, DMG_TYPES, WEAPON_CATS, ARMOR_TYPES, PACKS, findGear, findPacks, genericSlots, splitGear } from '../gear.js';

const STEPS = ['Identité', 'Race', 'Historique', 'Classe', 'Caractéristiques', 'Résumé'];
const STANDARD = [15, 14, 13, 12, 10, 8];
const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const ALIGNMENTS = ['Loyal bon', 'Neutre bon', 'Chaotique bon', 'Loyal neutre', 'Neutre',
  'Chaotique neutre', 'Loyal mauvais', 'Neutre mauvais', 'Chaotique mauvais'];

let st;
let drawnStep = -1;

function fresh() {
  return {
    step: 0, name: '', player: '', alignment: '', startLevel: 1,
    raceId: null, subraceId: null, racialChoice: [], raceChoices: {}, flex: { mode: '21', two: '', one: '', three: [] },
    customRace: { name: '', desc: '', speed: 30, size: 'Medium', bonuses: {}, languages: '' },
    customSubrace: { name: '', desc: '', bonuses: {} },
    backgroundId: null, customBg: { name: '', skills: [], desc: '' },
    classId: null, subclass: null, classSkills: [], extraSkills: [], featureChoices: {}, otherProfs: '', equip: {}, equipPick: {},
    method: 'standard',
    standard: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
    points: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
    manual: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  };
}

export function renderCreate(app) {
  if (!st) st = fresh();
  drawnStep = -1;
  draw(app);
}

function draw(app) {
  const sameStep = drawnStep === st.step;
  const y = window.scrollY;
  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="#/" aria-label="Annuler">✕</a>
      <h1>Nouveau personnage</h1>
    </header>
    <nav class="steps">${STEPS.map((s, i) => `<span class="${i === st.step ? 'on' : i < st.step ? 'done' : ''}">${i + 1}. ${s}</span>`).join('')}</nav>
    <main class="page" id="step">${[stepIdentity, stepRace, stepBackground, stepClass, stepAbilities, stepSummary][st.step]()}</main>
    <footer class="wizard-nav">
      <button id="prev" ${st.step === 0 ? 'disabled' : ''}>‹ Précédent</button>
      ${st.step < STEPS.length - 1 ? '<button id="next" class="primary">Suivant ›</button>'
        : '<button id="finish" class="primary">Créer le personnage</button>'}
    </footer>`;
  bind(app);
  const steps = app.querySelector('.steps');
  const on = steps.querySelector('.on');
  steps.scrollLeft = on.offsetLeft - (steps.clientWidth - on.offsetWidth) / 2;
  // Même étape : on reste au même endroit de la page. Nouvelle étape : retour en haut.
  window.scrollTo(0, sameStep ? y : 0);
  drawnStep = st.step;
}

// --- Aides de données ----------------------------------------------------------------------

function raceObj() {
  if (st.raceId === 'custom') return customRaceObject(st.customRace);
  return DB.raceById[st.raceId] || null;
}

function subObj() {
  if (st.subraceId === 'custom') return { custom: true, bonuses: st.customSubrace.bonuses, traits: [], choices: st.customSubrace.choices || [], speed: st.customSubrace.speed || null };
  return raceObj()?.subraces.find((s) => s.id === st.subraceId) || null;
}

/** Découpe « (a) ... or (b) ... » en options. */
export function parseEquipment(desc) {
  const parts = desc.split(/\(([a-z])\)\s*/);
  if (parts.length < 3) return null;
  const opts = [];
  for (let i = 1; i < parts.length; i += 2) {
    opts.push({ key: parts[i], text: parts[i + 1].replace(/,?\s*(or|and|ou|et)?\s*$/i, '').trim() });
  }
  return opts;
}

function bonusInputs(name, bonuses) {
  return `<div class="base-grid">${ABILITIES.map((a) => `<label>${abbr(a)}
    <input type="number" inputmode="numeric" min="-4" max="4" name="${name}" data-ab="${a}" value="${bonuses[a] || 0}"></label>`).join('')}</div>`;
}

// --- Étapes ------------------------------------------------------------------------------

function stepIdentity() {
  return `
    <label class="field">Nom du personnage
      <input name="name" value="${esc(st.name)}" placeholder="Ex. : Thorin Briselame" autocomplete="off"></label>
    <label class="field">Nom du joueur (facultatif)
      <input name="player" value="${esc(st.player)}" autocomplete="off"></label>
    <label class="field">Alignement
      <select name="alignment"><option value="">—</option>
        ${ALIGNMENTS.map((a) => `<option ${a === st.alignment ? 'selected' : ''}>${a}</option>`).join('')}
      </select></label>
    <label class="field">Niveau de départ
      <select name="startLevel">${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${i + 1 === st.startLevel ? 'selected' : ''}>Niveau ${i + 1}</option>`).join('')}</select></label>
    <p class="hint">Règles : D&amp;D 5e (2014), contenu du SRD 5.1.
      ${st.startLevel > 1 ? `Le personnage est d'abord créé au niveau 1, puis l'application enchaîne les montées de niveau
        jusqu'au niveau ${st.startLevel} : à chaque niveau tu choisis les PV, les améliorations, la sous-classe et les options.`
        : 'Tu pourras ensuite le faire monter de niveau depuis sa fiche.'}</p>`;
}

/** Paragraphes d'un texte d'ambiance (liste, ou texte libre de la bibliothèque séparé par des lignes vides). */
function ambianceParas(a) {
  if (!a) return [];
  return (Array.isArray(a) ? a : String(a).split(/\n\s*\n/)).map((p) => String(p).trim()).filter(Boolean);
}
/** Bouton de choix, avec un « i » qui ouvre le texte d'ambiance quand il y en a un. */
function withInfo(button, kind, id, ambiance) {
  if (ambiance !== true && !ambianceParas(ambiance).length) return button;
  return `<div class="pick-cell">${button}<button type="button" class="pick-info" data-info="${kind}" data-id="${esc(id)}" aria-label="Présentation">i</button></div>`;
}
/** Ce qu'apporte un historique : [[libellé, texte]]. */
function backgroundGains(kind, x) {
  const skills = (ids) => ids.map((s) => nm(DB.skillById[s]) || s).join(', ');
  if (kind === 'bg') {
    return [['Compétences', skills(x.skills)], ['Langues', `${x.languages} au choix`], ['Équipement', x.equipment.join(', ')],
      ['Aptitude', `${x.feature.name}${x.featureGist ? ` : ${x.featureGist}` : ''}`]];
  }
  const desc = Array.isArray(x.desc) ? x.desc.join('\n') : String(x.desc || '');
  const field = (re) => desc.match(new RegExp(`\\*\\*${re}\\.?\\*\\*\\.?\\s*([^\\n]+)`, 'i'))?.[1].trim();
  const from = x.skillChoice?.from;
  return [
    ['Compétences', from ? `${x.skillChoice.choose || 2} au choix parmi ${skills(from)}` : skills(x.skills || [])],
    ['Outils', field('Outils maîtrisés')], ['Langues', field('Langues')], ['Équipement', field('Équipement')],
    ['Aptitude', x.feature],
  ].filter(([, v]) => v);
}
function showAmbiance(kind, id) {
  const x = kind === 'class' ? DB.classById[id] : kind === 'race' ? DB.raceById[id] : kind === 'bg' ? DB.backgroundById[id]
    : getItem(kind === 'libbg' ? 'backgrounds' : 'races', id);
  if (!x) return;
  const title = kind.startsWith('lib') ? x.name : nm(x);
  const sub = kind === 'class' ? `<p class="amb-hd"><span class="hd">d${x.hitDie}</span> dé de vie</p>` : '';
  const amb = ambianceParas(x.ambiance);
  const gains = kind === 'bg' || kind === 'libbg' ? backgroundGains(kind, x) : [];
  modal({
    title,
    body: `${sub}${amb.length ? `<div class="ambiance">${amb.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
      ${gains.length ? `<h4 class="prog-title">Ce que l'historique apporte</h4><ul class="sub-prog bg-gains">${gains.map(([k, v]) => `<li><span class="lv">${esc(k)}</span><div><p>${esc(v).replace(/(\d) (po|pa|pc)\b/g, '$1&nbsp;$2')}</p></div></li>`).join('')}</ul>` : ''}`,
  });
}

function stepRace() {
  const grid = `<p>Choisis la race de ton personnage :</p>
    <div class="pick-grid">${DB.races.map((x) => withInfo(`<button class="pick ${x.id === st.raceId ? 'on' : ''}" data-race="${x.id}">${esc(nm(x))}</button>`, 'race', x.id, x.ambiance)).join('')}
      ${library().races.map((x) => withInfo(`<button class="pick ${st.raceId === 'custom' && st.customRace.libId === x.id ? 'on' : ''}" data-librace="${x.id}">${esc(x.name)}<small>bibliothèque</small></button>`, 'librace', x.id, x.ambiance)).join('')}
      <button class="pick ${st.raceId === 'custom' && !st.customRace.libId ? 'on' : ''}" data-race="custom">Personnalisée…</button></div>`;
  if (st.raceId === 'custom' && st.customRace.libId) {
    // Race de la bibliothèque : présentée comme une race du SRD (pas de formulaire à remplir)
    const cr = st.customRace;
    const r = raceObj();
    const sub = subObj();
    const bonus = { ...cr.bonuses };
    if (sub) for (const [a, v] of Object.entries(sub.bonuses || {})) bonus[a] = (bonus[a] || 0) + Number(v || 0);
    const bonusText = Object.entries(bonus).filter(([, v]) => v).map(([a, v]) => `${abbr(a)} ${signed(v)}`).join(', ');
    const choice = r.bonusChoice?.flex ? '+2 et +1 (ou trois +1) au choix'
      : r.bonusChoice ? `+${r.bonusChoice.amount} à ${r.bonusChoice.choose} caractéristiques au choix` : '';
    const spd = sub?.speed || cr.speed;
    return `${grid}<div class="card detail">
      <h3>${esc(cr.name)}</h3>
      <p><b>Caractéristiques :</b> ${[bonusText, choice].filter(Boolean).join(' + ') || '—'}</p>
      <p><b>Vitesse :</b> ${spd} pieds (${Math.round(spd * 0.3)} m) · <b>Taille :</b> ${cr.size === 'Small' ? 'Petite' : 'Moyenne'}</p>
      ${cr.languages ? `<p><b>Langues :</b> ${esc(cr.languages)}</p>` : ''}
      ${libSubraceSelect(cr.libId, false)}
      ${extrasHtml(r, sub)}
      <h4>Traits raciaux</h4>
      ${splitTraits(cr.desc, cr.name).filter((t) => !/^sous-races?$/i.test(t.en)).map((t) => details(t.en, t.desc)).join('') || '<p class="empty">Aucun trait décrit.</p>'}
      ${st.subraceId === 'custom' && st.customSubrace.desc ? splitTraits(st.customSubrace.desc, st.customSubrace.name).map((t) => details(t.en, t.desc)).join('') : ''}
    </div>`;
  }
  if (st.raceId === 'custom') {
    const cr = st.customRace;
    return `${grid}<div class="card detail">
      <h3>Race personnalisée</h3>
      <p class="hint">Pour une race de tes livres ou de ton univers.</p>
      <label class="field">Nom de la race <input name="cr-name" value="${esc(cr.name)}" placeholder="Ex. : Goliath"></label>
      <fieldset><legend>Bonus de caractéristiques</legend>${bonusInputs('crb', cr.bonuses)}</fieldset>
      <div class="row two">
        <label class="field">Vitesse (pieds) <input type="number" inputmode="numeric" name="cr-speed" value="${cr.speed}"></label>
        <label class="field">Taille <select name="cr-size">
          <option value="Medium" ${cr.size === 'Medium' ? 'selected' : ''}>Moyenne</option>
          <option value="Small" ${cr.size === 'Small' ? 'selected' : ''}>Petite</option></select></label>
      </div>
      <label class="field">Langues <input name="cr-lang" value="${esc(cr.languages)}" placeholder="Ex. : commun, géant"></label>
      <label class="field">Description et traits raciaux
        <textarea name="cr-desc" rows="6" placeholder="Ex. : Vision dans le noir (18 m). Endurance de la pierre : …">${esc(cr.desc)}</textarea></label>
      ${libSubraceSelect(cr.libId)}
      ${extrasHtml(raceObj(), subObj())}
    </div>`;
  }
  const r = raceObj();
  if (!r) return grid;
  const sub = subObj();
  const bonus = { ...r.bonuses };
  if (sub) for (const [a, v] of Object.entries(sub.bonuses)) bonus[a] = (bonus[a] || 0) + Number(v || 0);
  const spd = sub?.speed || r.speed;
  const libSub = st.subraceId === 'custom' && st.customSubrace.libId ? st.customSubrace : null;
  const bonusText = Object.entries(bonus).filter(([, v]) => v).map(([a, v]) => `${abbr(a)} ${signed(v)}`).join(', ') || '—';
  return `${grid}<div class="card detail">
      <h3>${esc(nm(r))}</h3>
      <p><b>Caractéristiques :</b> ${bonusText}
        ${r.bonusChoice ? ` + ${r.bonusChoice.amount} à ${r.bonusChoice.choose} caractéristiques au choix` : ''}</p>
      <p><b>Vitesse :</b> ${spd} pieds (${Math.round(spd * 0.3)} m) · <b>Taille :</b> ${r.size === 'Small' ? 'Petite' : 'Moyenne'}</p>
      <p><b>Langues :</b> ${esc(r.languages.join(', '))}</p>
      <label class="field">Sous-race
        <select name="subrace">
          ${r.subraces.length ? '' : `<option value="" ${!st.subraceId ? 'selected' : ''}>Aucune</option>`}
          ${r.subraces.map((s) => `<option value="${s.id}" ${s.id === st.subraceId ? 'selected' : ''}>${esc(nm(s))}</option>`).join('')}
          ${subracesFor(st.raceId).map((x) => `<option value="lib:${x.id}" ${st.subraceId === 'custom' && st.customSubrace.libId === x.id ? 'selected' : ''}>${esc(x.name)} (bibliothèque)</option>`).join('')}
          <option value="custom" ${st.subraceId === 'custom' && !st.customSubrace.libId ? 'selected' : ''}>Personnalisée…</option>
        </select></label>
      ${st.subraceId === 'custom' && !libSub ? `<div class="sub-custom">
        <p class="hint">Le SRD ne contient qu'une sous-race par race. Saisis ici celle de tes livres
          (ex. : nain des montagnes, gnome des forêts, elfe des bois…).</p>
        <label class="field">Nom de la sous-race <input name="cs-name" value="${esc(st.customSubrace.name)}" placeholder="Ex. : Nain des montagnes"></label>
        <fieldset><legend>Bonus de la sous-race (en plus de ceux de la race)</legend>${bonusInputs('csb', st.customSubrace.bonuses)}</fieldset>
        <label class="field">Description et traits
          <textarea name="cs-desc" rows="5">${esc(st.customSubrace.desc)}</textarea></label>
      </div>` : ''}
      ${extrasHtml(r, sub)}
      <h4>Traits raciaux</h4>
      ${[...r.traits, ...(sub?.traits || [])].map((t) => details(DB.traits[t].en, DB.traits[t].desc)).join('')}
      ${libSub ? splitTraits(libSub.desc, libSub.name).map((t) => details(t.en, t.desc)).join('') : ''}
      ${details('Âge, alignement, taille', [r.info.age, r.info.alignment, r.info.size_description])}
    </div>`;
}

/** Sous-races de la bibliothèque rattachées à une race de la bibliothèque. */
function libSubraceSelect(libId, withTraits = true) {
  const subs = libId ? library().subraces.filter((x) => x.raceId === libId) : [];
  if (!subs.length) return '';
  return `<label class="field">Sous-race
    <select name="subrace"><option value="">— choisir —</option>
      ${subs.map((x) => `<option value="lib:${x.id}" ${st.subraceId === 'custom' && st.customSubrace.libId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
    </select></label>
    ${withTraits && st.subraceId === 'custom' && st.customSubrace.desc ? splitTraits(st.customSubrace.desc, st.customSubrace.name).map((t) => details(t.en, t.desc)).join('') : ''}`;
}

/** Bonus raciaux au choix et choix propres à la race (type de dragon, outils…). */
function extrasHtml(r, sub) {
  const bc = r.bonusChoice;
  let html = '';
  if (bc?.flex) {
    const opts = (sel) => ABILITIES.map((a) => `<option value="${a}" ${a === sel ? 'selected' : ''}>${abilityName(a)}</option>`).join('');
    html += `<fieldset><legend>Augmentation de caractéristiques</legend>
      <div class="segmented">
        <label><input type="radio" name="flexmode" value="21" ${st.flex.mode === '21' ? 'checked' : ''}> +2 et +1</label>
        <label><input type="radio" name="flexmode" value="111" ${st.flex.mode === '111' ? 'checked' : ''}> +1 à trois</label></div>
      ${st.flex.mode === '21' ? `<div class="row two">
        <label class="field">+2 <select name="flex2"><option value="">—</option>${opts(st.flex.two)}</select></label>
        <label class="field">+1 <select name="flex1"><option value="">—</option>${opts(st.flex.one)}</select></label></div>`
      : `<div class="chips">${ABILITIES.map((a) => `<label class="chip"><input type="checkbox" name="flex3" value="${a}"
          ${st.flex.three.includes(a) ? 'checked' : ''}> ${abilityName(a)}</label>`).join('')}</div>`}
    </fieldset>`;
  } else if (bc) {
    html += `<fieldset><legend>Choisis ${bc.choose} caractéristique${bc.choose > 1 ? 's' : ''} (+${bc.amount || 1})</legend>
      <div class="chips">${bc.from.map((a) => `<label class="chip"><input type="checkbox" name="racial" value="${a}"
        ${st.racialChoice.includes(a) ? 'checked' : ''}> ${abilityName(a)}</label>`).join('')}</div></fieldset>`;
  }
  for (const c of [...(r.choices || []), ...(sub?.choices || [])]) {
    const picked = c.options.find((o) => o.name === st.raceChoices[c.name]);
    html += `<label class="field">${esc(c.name)}
      <select name="rchoice" data-key="${esc(c.name)}"><option value="">— choisir —</option>
        ${c.options.map((o) => `<option value="${esc(o.name)}" ${picked === o ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
      ${picked?.desc ? `<p class="chosen">${esc(picked.desc)}</p>` : ''}`;
  }
  if (st.subraceId === 'high-elf') {
    const v = st.raceChoices[HIGH_ELF_KEY] || '';
    const sp = wizardCantrips().find((x) => x.id === v);
    html += `<label class="field">Tour de magie de haut-elfe (magicien, Intelligence)
      <select name="rchoice" data-key="${HIGH_ELF_KEY}"><option value="">— choisir —</option>
        ${wizardCantrips().map((x) => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(nm(x))}</option>`).join('')}</select></label>
      ${sp ? `<p class="chosen">${esc((sp.desc || [])[0] || '')}</p>` : ''}
      <p class="hint">Il sera ajouté tout seul à ta liste de sorts.</p>`;
  }
  return html;
}

/** Bonus raciaux choisis par le joueur, sous forme { car: valeur }. */
function racialChoiceMap() {
  const bc = raceObj()?.bonusChoice;
  if (bc?.flex) {
    const f = st.flex;
    if (f.mode === '21') return Object.fromEntries([[f.two, 2], [f.one, 1]].filter(([a]) => a));
    return Object.fromEntries(f.three.map((a) => [a, 1]));
  }
  return Object.fromEntries(st.racialChoice.map((a) => [a, bc?.amount || 1]));
}

function stepBackground() {
  const b = DB.backgroundById[st.backgroundId];
  let detail = '';
  if (b) {
    detail = `<div class="card detail">
      <h3>${esc(nm(b))}</h3>
      <p><b>Compétences :</b> ${b.skills.map((s) => nm(DB.skillById[s])).join(', ')}</p>
      <p><b>Langues :</b> ${b.languages} au choix</p>
      <p><b>Équipement :</b> ${esc(b.equipment.join(', '))}</p>
      ${details(`Aptitude : ${b.feature.name}`, b.feature.desc)}
    </div>`;
  } else if (st.backgroundId === 'custom') {
    const cb = st.customBg;
    detail = cb.libId ? `<div class="card detail">
      <h3>${esc(cb.name)}</h3>
      <fieldset><legend>${cb.skillFrom ? '2 compétences au choix' : 'Compétences'}</legend>
        ${skillChips('bgskill', cb.skills, cb.skillFrom || DB.skills.map((s) => s.id))}</fieldset>
      ${details(cb.featureName ? `Description et capacité : ${cb.featureName}` : 'Description', cb.desc.split('\n'))}
    </div>` : `<div class="card detail">
      <h3>Historique personnalisé</h3>
      <p class="hint">Le SRD ne contient qu'un historique (Acolyte). Pour un autre historique de tes livres,
        indique son nom, ses deux compétences et sa description.</p>
      <label class="field">Nom de l'historique <input name="bgname" value="${esc(cb.name)}" placeholder="Ex. : Soldat"></label>
      <fieldset><legend>2 compétences</legend>${skillChips('bgskill', cb.skills, DB.skills.map((s) => s.id))}</fieldset>
      <label class="field">Description, aptitude, équipement
        <textarea name="bgdesc" rows="6" placeholder="Ex. : Grade militaire : …">${esc(cb.desc)}</textarea></label>
    </div>`;
  }
  return `<p>Choisis l'historique (le passé) de ton personnage :</p>
    <div class="pick-grid">
      ${DB.backgrounds.map((x) => withInfo(`<button class="pick ${x.id === st.backgroundId ? 'on' : ''}" data-bg="${x.id}">${esc(nm(x))}</button>`, 'bg', x.id, true)).join('')}
      ${library().backgrounds.map((x) => withInfo(`<button class="pick ${st.backgroundId === 'custom' && st.customBg.libId === x.id ? 'on' : ''}" data-libbg="${x.id}">${esc(x.name)}<small>bibliothèque</small></button>`, 'libbg', x.id, true)).join('')}
      <button class="pick ${st.backgroundId === 'custom' && !st.customBg.libId ? 'on' : ''}" data-bg="custom">Personnalisé…</button>
    </div>${detail}`;
}

function bgSkills() {
  if (st.backgroundId === 'custom') return st.customBg.skills;
  return DB.backgroundById[st.backgroundId]?.skills || [];
}

function equipmentChoices(c) {
  return c.equipmentOptions.map((desc, i) => ({ i, desc, opts: parseEquipment(desc) }));
}

function stepClass() {
  const c = DB.classById[st.classId];
  let detail = '';
  if (c) {
    const lv1 = c.levels[0];
    const taken = bgSkills();
    const r = raceObj();
    const optionFeatures = lv1.features.filter((f) => DB.features[f]?.options);
    detail = `<div class="card detail">
      <h3>${esc(nm(c))}</h3>
      <p><b>Dé de vie :</b> d${c.hitDie} · <b>PV au niveau 1 :</b> ${c.hitDie} + mod. de Constitution</p>
      <p><b>Jets de sauvegarde :</b> ${c.saves.map(abilityName).join(', ')}</p>
      <p><b>Maîtrises :</b> ${esc(c.proficiencies.join(', '))}</p>
      ${c.spellAbility ? `<p><b>Incantation :</b> ${abilityName(c.spellAbility)}</p>` : ''}
      <fieldset><legend>Compétences : choisis-en ${c.skillChoice.choose}</legend>
        ${taken.length ? `<p class="hint">Déjà apportées par l'historique : ${taken.map((s) => nm(DB.skillById[s])).join(', ')}</p>` : ''}
        ${skillChips('classskill', st.classSkills, c.skillChoice.from, taken)}</fieldset>
      ${r?.extraSkills ? `<fieldset><legend>Polyvalence (${esc(nm(r))}) : ${r.extraSkills} compétences au choix</legend>
        ${skillChips('extraskill', st.extraSkills, DB.skills.map((s) => s.id), [...taken, ...st.classSkills])}</fieldset>` : ''}
      ${optionFeatures.map((f) => `<label class="field">${esc(DB.features[f].en)}
        <select name="fopt" data-feature="${f}"><option value="">— choisir —</option>
          ${DB.features[f].options.map((o) => `<option value="${o}" ${st.featureChoices[f] === o ? 'selected' : ''}>${esc(DB.features[o]?.en || o)}</option>`).join('')}
        </select></label>`).join('')}
      ${c.otherChoices.length ? `<label class="field">${esc(c.otherChoices.join(' ; '))}
        <input name="otherprofs" value="${esc(st.otherProfs)}" placeholder="À noter librement"></label>` : ''}
      <fieldset><legend>Équipement de départ</legend>
        ${c.equipment.length ? `<p class="hint">Tu reçois : ${esc(c.equipment.join(', '))}</p>${gearDetails(c.equipment.join('\n'))}` : ''}
        ${equipmentChoices(c).map(({ i, desc, opts }) => (opts ? `<div class="equip-choice">
          ${opts.map((o) => {
            const on = (st.equip[i] || 'a') === o.key;
            return `<label class="radio"><input type="radio" name="equip-${i}" data-equip="${i}" value="${o.key}"
            ${on ? 'checked' : ''}> <b>(${o.key})</b> ${esc(o.text)}</label>${on ? gearChooser(o.text, `${c.id}-${i}-${o.key}`)
              : findPacks(o.text).length ? `<div class="eq-sub"><div class="eq-list">${findPacks(o.text).map(packDetail).join('')}</div></div>` : ''}`;
          }).join('')}
        </div>` : `<div class="equip-choice"><p class="hint">${esc(desc)}</p>${gearChooser(desc, `${c.id}-${i}`)}</div>`)).join('')}
        <p class="hint">Touche « + » pour voir le détail d'une arme, d'une armure ou le contenu d'un sac. Armes et armures seront rangées dans Sac → Équipement.</p>
      </fieldset>
      <h4>Capacités de niveau 1</h4>
      ${lv1.features.map((f) => details(DB.features[f].en, DB.features[f].desc)).join('')}
      ${c.subclassLevel <= 1 ? `${subclassPickerHtml(c.id, st.subclass || c.subclass.id, 'subclass')}
        <div class="sub-custom">${subclassDetailHtml(c.id, st.subclass || c.subclass.id)}</div>` : ''}
    </div>`;
  }
  return `<p>Choisis la classe de ton personnage :</p>
    <div class="pick-grid">${DB.classes.map((x) => withInfo(`<button class="pick ${x.id === st.classId ? 'on' : ''}" data-class="${x.id}">${esc(nm(x))}<small><span class="hd">d${x.hitDie}</span></small></button>`, 'class', x.id, x.ambiance)).join('')}</div>
    ${detail}`;
}

function racialFor(a) {
  const r = raceObj();
  const sub = subObj();
  return Number(r?.bonuses[a] || 0) + Number(sub?.bonuses[a] || 0) + (racialChoiceMap()[a] || 0);
}

function baseScores() {
  if (st.method === 'standard') return Object.fromEntries(ABILITIES.map((a) => [a, st.standard[a] ?? 8]));
  if (st.method === 'points') return { ...st.points };
  return { ...st.manual };
}

function pointsSpent() {
  return ABILITIES.reduce((sum, a) => sum + POINT_COST[st.points[a]], 0);
}

function stepAbilities() {
  const c = DB.classById[st.classId];
  const rows = ABILITIES.map((a) => {
    let input;
    if (st.method === 'standard') {
      const used = Object.entries(st.standard).filter(([k, v]) => k !== a && v !== null).map(([, v]) => v);
      input = `<select name="std" data-ab="${a}"><option value="">—</option>
        ${STANDARD.map((v) => `<option value="${v}" ${st.standard[a] === v ? 'selected' : ''} ${used.includes(v) && st.standard[a] !== v ? 'disabled' : ''}>${v}</option>`).join('')}</select>`;
    } else if (st.method === 'points') {
      input = `<span class="stepper"><button data-pt="${a}" data-d="-1" aria-label="moins">−</button><b>${st.points[a]}</b><button data-pt="${a}" data-d="1" aria-label="plus">+</button></span>`;
    } else {
      input = `<input type="number" inputmode="numeric" min="1" max="30" name="man" data-ab="${a}" value="${st.manual[a]}">`;
    }
    const base = baseScores()[a];
    const total = base + racialFor(a);
    const key = c && (c.saves.includes(a) || c.spellAbility === a);
    return `<tr class="${key ? 'key' : ''}"><th>${abilityName(a)}${key ? ' ★' : ''}</th><td>${input}</td>
      <td>${racialFor(a) ? signed(racialFor(a)) : ''}</td><td><b>${total}</b></td><td>${signed(mod(total))}</td></tr>`;
  }).join('');
  return `
    <div class="segmented">
      ${[['standard', 'Tableau standard'], ['points', 'Achat de points'], ['manual', 'Saisie (dés)']].map(([v, l]) =>
        `<label><input type="radio" name="method" value="${v}" ${st.method === v ? 'checked' : ''}> ${l}</label>`).join('')}
    </div>
    <p class="hint">${{
      standard: 'Répartis les valeurs 15, 14, 13, 12, 10 et 8 entre les caractéristiques.',
      points: `27 points à dépenser (valeurs de 8 à 15). Points dépensés : <b>${pointsSpent()}/27</b>`,
      manual: 'Lance 4d6 et garde les 3 meilleurs, six fois, puis saisis les résultats (ou toute autre méthode de ta table).',
    }[st.method]}</p>
    <table class="ability-table"><thead><tr><th></th><th>Base</th><th>Race</th><th>Total</th><th>Mod.</th></tr></thead>
      <tbody>${rows}</tbody></table>
    ${c ? '<p class="hint">★ : caractéristiques importantes pour ta classe (sauvegardes et incantation).</p>' : ''}`;
}

function stepSummary() {
  const ch = draft();
  const c = DB.classById[ch.classId];
  const conMod = mod(ch.baseAbilities.con + racialFor('con'));
  const hp = c.hitDie + conMod + (ch.subraceId === 'hill-dwarf' ? 1 : 0) + (ch.subclassId === 'draconic' ? 1 : 0);
  const skills = ch.skillProfs.map((s) => nm(DB.skillById[s])).sort().join(', ');
  return `<div class="card">
      <h3>${esc(ch.name)}</h3>
      <p>${esc(raceLabel())} · ${esc(nm(c))} niveau 1 · ${esc(bgName())}</p>
      ${st.startLevel > 1 ? `<p class="hint">Niveau visé : ${st.startLevel}. Après « Créer le personnage », tu passeras par
        ${st.startLevel - 1} écran${st.startLevel > 2 ? 's' : ''} de montée de niveau.</p>` : ''}
      <p><b>Points de vie :</b> ${hp}</p>
      <p><b>Caractéristiques :</b> ${ABILITIES.map((a) => `${abbr(a)} ${ch.baseAbilities[a] + racialFor(a)}`).join(' · ')}</p>
      <p><b>Compétences maîtrisées :</b> ${esc(skills)}</p>
    </div>
    <label class="field">Équipement de départ (modifiable)
      <textarea name="inventory" rows="8">${esc(st.inventory ?? defaultInventory())}</textarea></label>
    <p class="hint">Les armes et armures reconnues seront rangées dans Sac → Équipement (armure et bouclier portés, CA calculée).</p>`;
}

// --- Aides ---------------------------------------------------------------------------

function details(title, desc) {
  return `<details class="rule"><summary>${esc(title)}</summary>${paragraphs(desc)}</details>`;
}

function skillChips(name, selected, from, disabled = []) {
  return `<div class="chips">${from.map((id) => {
    const s = DB.skillById[id];
    const off = disabled.includes(id);
    return `<label class="chip ${off ? 'off' : ''}"><input type="checkbox" name="${name}" value="${id}"
      ${selected.includes(id) ? 'checked' : ''} ${off ? 'disabled' : ''}> ${esc(nm(s))} <small>${abbr(s.ability)}</small></label>`;
  }).join('')}</div>`;
}

function raceLabel() {
  const r = raceObj();
  if (st.subraceId === 'custom') return `${nm(r)} (${st.customSubrace.name})`;
  const sub = subObj();
  return sub ? nm(sub) : nm(r);
}

function bgName() {
  if (st.backgroundId === 'custom') return st.customBg.name || 'Historique personnalisé';
  return nm(DB.backgroundById[st.backgroundId]);
}

function chosenEquipment() {
  const c = DB.classById[st.classId];
  const out = [];
  for (const { i, desc, opts } of equipmentChoices(c)) {
    if (!opts) { out.push(resolveGeneric(desc, `${c.id}-${i}`)); continue; }
    const key = st.equip[i] || 'a';
    const o = opts.find((x) => x.key === key) || opts[0];
    out.push(resolveGeneric(o.text, `${c.id}-${i}-${o.key}`));
  }
  return out;
}

// --- Armes et armures de l'équipement de départ ------------------------------------------

const gname = (x) => x.fr;
function weaponLine(w) {
  return `${esc(w.dmg)} ${DMG_TYPES[w.type]}${w.props ? ` · ${esc(w.props)}` : ''}`;
}
function armorLine(a) {
  return a.type === 's' ? 'CA +2' : `CA ${a.ac}${a.type === 'l' ? ' + Dex' : a.type === 'm' ? ' + Dex (max 2)' : ''}${a.str ? ` · Force ${a.str}` : ''}${a.stealth ? ' · désavantage en Discrétion' : ''}`;
}
/** Petit bloc « + » dépliable pour une arme ou une armure. */
function gearDetail(kind, ref, qty = 1) {
  const x = (kind === 'weapon' ? WEAPONS : ARMORS).find((y) => y.id === ref);
  if (!x) return '';
  const body = kind === 'weapon'
    ? `<dl class="meta"><dt>Type</dt><dd>${WEAPON_CATS[x.cat]}, ${x.ranged ? 'à distance' : 'corps à corps'}</dd>
        <dt>Dégâts</dt><dd>${esc(x.dmg)} ${DMG_TYPES[x.type]}</dd>${x.props ? `<dt>Propriétés</dt><dd>${esc(x.props)}</dd>` : ''}</dl>`
    : `<dl class="meta"><dt>Type</dt><dd>${ARMOR_TYPES[x.type]}</dd><dt>CA</dt><dd>${armorLine(x)}</dd>
        <dt>Poids</dt><dd>${String(x.kg).replace('.', ',')} kg</dd></dl>`;
  return `<details class="eq-det"><summary><span class="eq-plus" aria-hidden="true"></span>${esc(gname(x))}${qty > 1 ? ` ×${qty}` : ''}
    <small>${kind === 'weapon' ? weaponLine(x) : armorLine(x)}</small></summary>${body}</details>`;
}
/** Détail « + » d'un sac d'équipement : son contenu. */
function packDetail(p) {
  return `<details class="eq-det"><summary><span class="eq-plus" aria-hidden="true"></span>${esc(p.fr)}
    <small>${p.items.length} objets · ${p.gp} po</small></summary>
    <ul class="eq-items">${p.items.map((x) => `<li>${esc(x.charAt(0).toUpperCase() + x.slice(1))}</li>`).join('')}</ul></details>`;
}
/** Détails des armes, armures et sacs nommés dans un texte. */
function gearDetails(text) {
  const found = findGear(text);
  const packs = findPacks(text);
  return found.length || packs.length ? `<div class="eq-list">${found.map((f) => gearDetail(f.kind, f.ref, f.qty)).join('')}${packs.map(packDetail).join('')}</div>` : '';
}
/** Détails des armes nommées + un menu par arme « au choix ». */
function gearChooser(text, prefix) {
  const slots = genericSlots(text);
  let n = 0;
  const menus = slots.map((sl) => {
    const list = WEAPONS.filter((w) => w.cat === sl.cat && (!sl.melee || !w.ranged));
    return Array.from({ length: sl.count }, () => {
      const key = `${prefix}-${n++}`;
      const v = st.equipPick[key] || '';
      return `<div class="eq-pick"><select data-pick="${key}" aria-label="Choisir une arme">
          <option value="">— ${sl.cat === 'm' ? 'arme de guerre' : 'arme courante'}${sl.melee ? ' de corps à corps' : ''} au choix —</option>
          ${list.map((w) => `<option value="${w.id}" ${v === w.id ? 'selected' : ''}>${esc(w.fr)} (${esc(w.dmg)} ${DMG_TYPES[w.type]})</option>`).join('')}
        </select>${v ? gearDetail('weapon', v) : ''}</div>`;
    }).join('');
  }).join('');
  const named = gearDetails(text);
  return named || menus ? `<div class="eq-sub">${named}${menus}</div>` : '';
}
/** Remplace « n'importe quelle arme… » par les armes choisies dans les menus. */
function resolveGeneric(text, prefix) {
  const slots = genericSlots(text);
  if (!slots.length) return text.charAt(0).toUpperCase() + text.slice(1);
  let n = 0;
  let out = '';
  let pos = 0;
  for (const sl of slots) {
    const picks = Array.from({ length: sl.count }, () => st.equipPick[`${prefix}-${n++}`]).map((id) => WEAPONS.find((w) => w.id === id));
    out += text.slice(pos, sl.from);
    out += picks.every(Boolean) ? (picks.length === 2 && picks[0] === picks[1] ? `deux ${picks[0].fr}` : picks.map((w) => w.fr).join(' et ')) : text.slice(sl.from, sl.to);
    pos = sl.to;
  }
  out += text.slice(pos);
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function defaultInventory() {
  const c = DB.classById[st.classId];
  const b = DB.backgroundById[st.backgroundId];
  return [...c.equipment, ...chosenEquipment(), ...(b ? b.equipment : [])].join('\n');
}

function draft() {
  const bg = DB.backgroundById[st.backgroundId];
  const racialChoice = racialChoiceMap();
  const r = raceObj();
  const clean = (o) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, Number(v) || 0]).filter(([, v]) => v));
  const ch = buildCharacter({
    id: newId(), name: st.name.trim(), player: st.player.trim(), alignment: st.alignment,
    raceId: st.raceId, subraceId: st.subraceId, classId: st.classId,
    customRace: st.raceId === 'custom' ? { ...st.customRace, name: st.customRace.name.trim(), bonuses: clean(st.customRace.bonuses) } : null,
    customSubrace: st.subraceId === 'custom' ? { ...st.customSubrace, name: st.customSubrace.name.trim(), bonuses: clean(st.customSubrace.bonuses) } : null,
    backgroundId: st.backgroundId,
    customBackground: st.backgroundId === 'custom' ? { ...st.customBg, name: st.customBg.name.trim() } : null,
    ...subclassFields(st.classId, st.subclass || DB.classById[st.classId].subclass.id),
    abilities: baseScores(), racialChoice,
    skills: [...bgSkills(), ...st.classSkills, ...st.extraSkills],
    featureChoices: { ...st.featureChoices },
    inventory: st.inventory ?? defaultInventory(),
    gold: bg ? 15 : 0,
    languages: r.languages.join(', ') + (bg?.languages ? ` (+${bg.languages} au choix)` : ''),
    otherProfs: st.otherProfs,
  });
  ch.raceChoices = { ...st.raceChoices };
  // armes et armures reconnues → Sac → Équipement (armure et bouclier portés d'office)
  const { gear, rest } = splitGear(ch.inventory);
  let body = false;
  let shield = false;
  ch.gear = gear.map((g) => {
    const e = { uid: newId(), kind: g.kind, ref: g.ref, ...(g.qty > 1 ? { qty: g.qty } : {}) };
    if (g.kind === 'armor') {
      const isShield = g.ref === 'shield';
      e.equipped = isShield ? !shield : !body;
      if (isShield) shield = true; else body = true;
    }
    return e;
  });
  // le contenu des sacs est écrit à côté de leur nom, pour s'en souvenir en jeu
  ch.inventory = rest.split('\n').map((line) => {
    const [p] = findPacks(line);
    return p && !line.includes(':') ? `${line} : ${p.items.join(', ')}` : line;
  }).join('\n');
  return ch;
}

/** Vérifie l'étape courante ; renvoie un message d'erreur ou null. */
function validate() {
  const c = DB.classById[st.classId];
  switch (st.step) {
    case 0: return st.name.trim() ? null : 'Donne un nom à ton personnage.';
    case 1: {
      const r = raceObj();
      if (!r) return 'Choisis une race.';
      if (st.raceId === 'custom' && !st.customRace.name.trim()) return 'Donne un nom à ta race personnalisée.';
      if (st.subraceId === 'custom' && !st.customSubrace.name.trim()) return 'Donne un nom à ta sous-race.';
      if (r.bonusChoice?.flex) {
        const f = st.flex;
        if (f.mode === '21' ? (!f.two || !f.one || f.two === f.one) : f.three.length !== 3) return 'Choisis tes augmentations de caractéristiques.';
      } else if (r.bonusChoice && st.racialChoice.length !== r.bonusChoice.choose) return `Choisis ${r.bonusChoice.choose} caractéristiques.`;
      const missingChoice = [...(r.choices || []), ...(subObj()?.choices || [])].find((c) => !st.raceChoices[c.name]);
      if (missingChoice) return `Fais un choix pour « ${missingChoice.name} ».`;
      if (st.subraceId === 'high-elf' && !st.raceChoices[HIGH_ELF_KEY]) return 'Choisis ton tour de magie de haut-elfe.';
      return null;
    }
    case 2:
      if (!st.backgroundId) return 'Choisis un historique.';
      if (st.backgroundId === 'custom' && !st.customBg.name.trim()) return 'Donne un nom à ton historique.';
      if (st.backgroundId === 'custom' && st.customBg.skills.length !== 2) return 'Choisis 2 compétences pour l\'historique.';
      return null;
    case 3: {
      if (!c) return 'Choisis une classe.';
      if (st.classSkills.length !== c.skillChoice.choose) return `Choisis ${c.skillChoice.choose} compétences de classe.`;
      const r = raceObj();
      if (r.extraSkills && st.extraSkills.length !== r.extraSkills) return `Choisis ${r.extraSkills} compétences (Polyvalence).`;
      const missing = c.levels[0].features.find((f) => DB.features[f]?.options && !st.featureChoices[f]);
      if (missing) return `Choisis une option pour « ${DB.features[missing].en} ».`;
      return null;
    }
    case 4:
      if (st.method === 'standard' && Object.values(st.standard).some((v) => v === null)) return 'Attribue une valeur à chaque caractéristique.';
      if (st.method === 'points' && pointsSpent() > 27) return 'Tu as dépensé plus de 27 points.';
      if (st.method === 'manual' && Object.values(st.manual).some((v) => !(v >= 1 && v <= 30))) return 'Chaque valeur doit être entre 1 et 30.';
      return null;
    default: return null;
  }
}

/** Journal : résumé des choix faits à la création. */
function logCreation(ch) {
  const c = DB.classById[ch.classId];
  const lines = [
    `Création : ${raceLabel()}, ${nm(c)} niveau 1, historique ${bgName()}.`,
    `Caractéristiques de base (${{ standard: 'tableau standard', points: 'achat de points', manual: 'saisie' }[st.method]}) : `
      + ABILITIES.map((a) => `${abbr(a)} ${ch.baseAbilities[a]}`).join(', ')
      + ` ; bonus raciaux : ${ABILITIES.filter((a) => racialFor(a)).map((a) => `${abbr(a)} ${signed(racialFor(a))}`).join(', ') || 'aucun'}.`,
    `Compétences : ${ch.skillProfs.map((s) => nm(DB.skillById[s])).join(', ')}.`,
  ];
  for (const [k, v] of Object.entries(ch.raceChoices || {})) {
    // le tour de magie du haut-elfe est rangé sous une clé technique : on écrit son nom
    if (k === HIGH_ELF_KEY) lines.push(`Tour de magie de haut-elfe : ${nm(spellById(v)) || v}.`);
    else lines.push(`${k} : ${v}.`);
  }
  for (const [f, o] of Object.entries(ch.featureChoices)) lines.push(`${DB.features[f]?.en} : ${DB.features[o]?.en || o}.`);
  if (c.subclassLevel <= 1) lines.push(`${c.subclass.flavor} : ${ch.customSubclass?.name || nm(c.subclass)}.`);
  lines.push(`Équipement choisi : ${chosenEquipment().join(' ; ') || '—'}.`);
  lines.push(`Points de vie : ${ch.hp.current}.`);
  for (const l of lines) log(ch, l, 'level');
}

function bind(app) {
  const redraw = () => draw(app);
  const step = app.querySelector('#step');

  step.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'name') st.name = t.value;
    if (t.name === 'player') st.player = t.value;
    if (t.name === 'bgname') st.customBg.name = t.value;
    if (t.name === 'bgdesc') st.customBg.desc = t.value;
    if (t.name === 'otherprofs') st.otherProfs = t.value;
    if (t.name === 'inventory') st.inventory = t.value;
    if (t.name === 'man') { st.manual[t.dataset.ab] = parseInt(t.value, 10) || 0; }
    if (t.name === 'cr-name') st.customRace.name = t.value;
    if (t.name === 'cr-desc') st.customRace.desc = t.value;
    if (t.name === 'cr-lang') st.customRace.languages = t.value;
    if (t.name === 'cr-speed') st.customRace.speed = parseInt(t.value, 10) || 30;
    if (t.name === 'cs-name') st.customSubrace.name = t.value;
    if (t.name === 'cs-desc') st.customSubrace.desc = t.value;
    if (t.name === 'crb') st.customRace.bonuses[t.dataset.ab] = parseInt(t.value, 10) || 0;
    if (t.name === 'csb') st.customSubrace.bonuses[t.dataset.ab] = parseInt(t.value, 10) || 0;
  });

  step.addEventListener('change', (e) => {
    const t = e.target;
    const toggle = (list, max) => {
      const i = list.indexOf(t.value);
      if (t.checked && i < 0) {
        if (list.length >= max) { t.checked = false; toast(`Maximum : ${max}`); return false; }
        list.push(t.value);
      }
      if (!t.checked && i >= 0) list.splice(i, 1);
      return true;
    };
    if (t.name === 'alignment') st.alignment = t.value;
    if (t.name === 'startLevel') { st.startLevel = Number(t.value); redraw(); }
    else if (t.name === 'subrace') {
      if (t.value.startsWith('lib:')) {
        const item = getItem('subraces', t.value.slice(4));
        st.subraceId = 'custom';
        st.customSubrace = { libId: item.id, name: item.name, desc: item.desc || '', bonuses: { ...(item.bonuses || {}) }, choices: item.choices || [], speed: item.speed || null };
      } else {
        st.subraceId = t.value || null;
        if (t.value === 'custom') st.customSubrace = { name: '', desc: '', bonuses: {} };
      }
      redraw();
    }
    else if (t.name === 'subclass') { st.subclass = t.value; redraw(); }
    else if (t.name === 'cr-size') st.customRace.size = t.value;
    else if (t.name === 'crb' || t.name === 'csb') redraw();
    else if (t.name === 'racial') { toggle(st.racialChoice, raceObj().bonusChoice.choose); redraw(); }
    else if (t.name === 'rchoice') { st.raceChoices[t.dataset.key] = t.value; redraw(); }
    else if (t.name === 'flexmode') { st.flex.mode = t.value; redraw(); }
    else if (t.name === 'flex2') st.flex.two = t.value;
    else if (t.name === 'flex1') st.flex.one = t.value;
    else if (t.name === 'flex3') toggle(st.flex.three, 3);
    else if (t.name === 'bgskill') toggle(st.customBg.skills, 2);
    else if (t.name === 'classskill') { if (toggle(st.classSkills, DB.classById[st.classId].skillChoice.choose)) redraw(); }
    else if (t.name === 'extraskill') toggle(st.extraSkills, raceObj().extraSkills);
    else if (t.name === 'fopt') st.featureChoices[t.dataset.feature] = t.value;
    else if (t.dataset.equip) { st.equip[t.dataset.equip] = t.value; st.inventory = undefined; redraw(); }
    else if (t.dataset.pick) { st.equipPick[t.dataset.pick] = t.value; st.inventory = undefined; redraw(); }
    else if (t.name === 'method') { st.method = t.value; redraw(); }
    else if (t.name === 'std') { st.standard[t.dataset.ab] = t.value ? Number(t.value) : null; redraw(); }
    else if (t.name === 'man') redraw();
  });

  step.addEventListener('click', (e) => {
    const info = e.target.closest('[data-info]');
    if (info) { showAmbiance(info.dataset.info, info.dataset.id); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.librace) {
      const item = getItem('races', b.dataset.librace);
      st.raceId = 'custom';
      st.subraceId = null;
      st.racialChoice = [];
      st.extraSkills = [];
      st.customRace = { libId: item.id, name: item.name, desc: item.desc || '', speed: item.speed || 30, size: item.size || 'Medium',
        bonuses: { ...(item.bonuses || {}) }, languages: item.languages || '',
        bonusChoice: item.bonusChoice || null, extraSkills: item.extraSkills || 0, choices: item.choices || [] };
      st.raceChoices = {};
      st.flex = { mode: '21', two: '', one: '', three: [] };
      redraw();
    } else if (b.dataset.race) {
      if (st.raceId !== b.dataset.race || st.customRace.libId) {
        st.raceId = b.dataset.race;
        st.subraceId = st.raceId === 'custom' ? null : DB.raceById[st.raceId].subraces[0]?.id || null;
        if (st.raceId === 'custom') st.customRace = { name: '', desc: '', speed: 30, size: 'Medium', bonuses: {}, languages: '' };
        st.racialChoice = [];
        st.extraSkills = [];
        st.raceChoices = {};
        st.flex = { mode: '21', two: '', one: '', three: [] };
      }
      redraw();
    } else if (b.dataset.libbg) {
      const item = getItem('backgrounds', b.dataset.libbg);
      st.backgroundId = 'custom';
      st.customBg = { libId: item.id, name: item.name, skills: [...(item.skills || [])], desc: item.desc || '',
        skillFrom: item.skillChoice?.from || null, featureName: item.feature || '' };
      st.classSkills = st.classSkills.filter((s) => !bgSkills().includes(s));
      st.inventory = undefined;
      redraw();
    } else if (b.dataset.bg) {
      if (b.dataset.bg === 'custom' && st.customBg.libId) st.customBg = { name: '', skills: [], desc: '' };
      st.backgroundId = b.dataset.bg;
      st.classSkills = st.classSkills.filter((s) => !bgSkills().includes(s));
      st.inventory = undefined;
      redraw();
    } else if (b.dataset.class) {
      if (st.classId !== b.dataset.class) {
        st.classId = b.dataset.class;
        st.classSkills = [];
        st.subclass = null;
        st.featureChoices = {};
        st.otherProfs = '';
        st.equip = {};
        st.inventory = undefined;
      }
      redraw();
    } else if (b.dataset.pt) {
      const a = b.dataset.pt;
      const v = st.points[a] + Number(b.dataset.d);
      if (v < 8 || v > 15) return;
      const before = st.points[a];
      st.points[a] = v;
      if (pointsSpent() > 27) { st.points[a] = before; toast('Plus assez de points'); return; }
      redraw();
    }
  });

  app.querySelector('#prev').addEventListener('click', () => { st.step--; redraw(); });
  app.querySelector('#next')?.addEventListener('click', () => {
    const err = validate();
    if (err) { toast(err); return; }
    st.step++;
    redraw();
  });
  app.querySelector('#finish')?.addEventListener('click', () => {
    const ch = draft();
    logCreation(ch);
    snapshot(ch, 'Création (niveau 1)');
    const target = st.startLevel;
    if (target > 1) {
      ch.pendingLevel = target;
      log(ch, `Création au niveau ${target} : montées de niveau successives depuis le niveau 1.`, 'level');
    }
    saveCharacter(ch);
    if (target <= 1) nudgeBackup(ch, 'create');
    st = null;
    toast(target > 1 ? `Personnage créé : passons au niveau 2 (objectif ${target})` : 'Personnage créé !');
    location.hash = target > 1 ? `#/perso/${ch.id}/niveau` : `#/perso/${ch.id}`;
  });
}
