// Assistant de création de personnage (niveau 1), étape par étape.
import { DB, nm, ABILITIES, abbr, abilityName } from '../data.js';
import { buildCharacter, mod } from '../rules.js';
import { newId, saveCharacter, snapshot } from '../store.js';
import { esc, paragraphs, signed, toast } from '../ui.js';

const STEPS = ['Identité', 'Race', 'Historique', 'Classe', 'Caractéristiques', 'Résumé'];
const STANDARD = [15, 14, 13, 12, 10, 8];
const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const ALIGNMENTS = ['Loyal bon', 'Neutre bon', 'Chaotique bon', 'Loyal neutre', 'Neutre',
  'Chaotique neutre', 'Loyal mauvais', 'Neutre mauvais', 'Chaotique mauvais'];

let st;

function fresh() {
  return {
    step: 0, name: '', player: '', alignment: '',
    raceId: null, subraceId: null, racialChoice: [],
    backgroundId: null, customBg: { name: '', skills: [] },
    classId: null, classSkills: [], extraSkills: [], featureChoices: {}, otherProfs: '',
    method: 'standard',
    standard: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
    points: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
    manual: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  };
}

export function renderCreate(app) {
  if (!st) st = fresh();
  draw(app);
}

function draw(app) {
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
  app.querySelector('.steps .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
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
    <p class="hint">Règles : D&amp;D 5e (2014), contenu du SRD 5.1. Le personnage commence au niveau 1 ;
      tu pourras ensuite le faire monter de niveau depuis sa fiche.</p>`;
}

function stepRace() {
  const r = DB.raceById[st.raceId];
  let detail = '';
  if (r) {
    const sub = r.subraces.find((s) => s.id === st.subraceId);
    const bonus = { ...r.bonuses };
    if (sub) for (const [a, v] of Object.entries(sub.bonuses)) bonus[a] = (bonus[a] || 0) + v;
    detail = `<div class="card detail">
      <h3>${esc(nm(r))}${sub ? ` — ${esc(nm(sub))}` : ''}</h3>
      <p><b>Caractéristiques :</b> ${Object.entries(bonus).map(([a, v]) => `${abbr(a)} ${signed(v)}`).join(', ')}
        ${r.bonusChoice ? ` + ${r.bonusChoice.amount} à ${r.bonusChoice.choose} caractéristiques au choix` : ''}</p>
      <p><b>Vitesse :</b> ${r.speed} pieds (${Math.round(r.speed * 0.3)} m) · <b>Taille :</b> ${r.size === 'Small' ? 'Petite' : 'Moyenne'}</p>
      <p><b>Langues :</b> ${esc(r.languages.join(', '))}</p>
      ${r.subraces.length ? `<label class="field">Sous-race
        <select name="subrace">${r.subraces.map((s) => `<option value="${s.id}" ${s.id === st.subraceId ? 'selected' : ''}>${esc(nm(s))}</option>`).join('')}</select></label>` : ''}
      ${r.bonusChoice ? `<fieldset><legend>Choisis ${r.bonusChoice.choose} caractéristiques (+1)</legend>
        <div class="chips">${r.bonusChoice.from.map((a) => `<label class="chip"><input type="checkbox" name="racial" value="${a}"
          ${st.racialChoice.includes(a) ? 'checked' : ''}> ${abilityName(a)}</label>`).join('')}</div></fieldset>` : ''}
      <h4>Traits raciaux</h4>
      ${[...r.traits, ...(sub?.traits || [])].map((t) => details(DB.traits[t].en, DB.traits[t].desc)).join('')}
      ${details('Âge, alignement, taille', [r.info.age, r.info.alignment, r.info.size_description])}
    </div>`;
  }
  return `<p>Choisis la race de ton personnage :</p>
    <div class="pick-grid">${DB.races.map((x) => `<button class="pick ${x.id === st.raceId ? 'on' : ''}" data-race="${x.id}">${esc(nm(x))}</button>`).join('')}</div>
    ${detail}`;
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
    detail = `<div class="card detail">
      <h3>Historique personnalisé</h3>
      <p class="hint">Le SRD ne contient qu'un historique (Acolyte). Pour un autre historique de tes livres,
        indique son nom et ses deux compétences.</p>
      <label class="field">Nom de l'historique <input name="bgname" value="${esc(st.customBg.name)}" placeholder="Ex. : Soldat"></label>
      <fieldset><legend>2 compétences</legend>${skillChips('bgskill', st.customBg.skills, DB.skills.map((s) => s.id))}</fieldset>
    </div>`;
  }
  return `<p>Choisis l'historique (le passé) de ton personnage :</p>
    <div class="pick-grid">
      ${DB.backgrounds.map((x) => `<button class="pick ${x.id === st.backgroundId ? 'on' : ''}" data-bg="${x.id}">${esc(nm(x))}</button>`).join('')}
      <button class="pick ${st.backgroundId === 'custom' ? 'on' : ''}" data-bg="custom">Personnalisé…</button>
    </div>${detail}`;
}

function bgSkills() {
  if (st.backgroundId === 'custom') return st.customBg.skills;
  return DB.backgroundById[st.backgroundId]?.skills || [];
}

function stepClass() {
  const c = DB.classById[st.classId];
  let detail = '';
  if (c) {
    const lv1 = c.levels[0];
    const taken = bgSkills();
    const r = DB.raceById[st.raceId];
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
      <h4>Capacités de niveau 1</h4>
      ${lv1.features.map((f) => details(DB.features[f].en, DB.features[f].desc)).join('')}
      ${c.subclassLevel <= 1 ? details(`${c.subclass.flavor} : ${nm(c.subclass)}`, c.subclass.desc) : ''}
    </div>`;
  }
  return `<p>Choisis la classe de ton personnage :</p>
    <div class="pick-grid">${DB.classes.map((x) => `<button class="pick ${x.id === st.classId ? 'on' : ''}" data-class="${x.id}">${esc(nm(x))}<small>d${x.hitDie}</small></button>`).join('')}</div>
    ${detail}`;
}

function racialFor(a) {
  const r = DB.raceById[st.raceId];
  const sub = r?.subraces.find((s) => s.id === st.subraceId);
  return (r?.bonuses[a] || 0) + (sub?.bonuses[a] || 0) + (st.racialChoice.includes(a) ? 1 : 0);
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
      <p>${esc(nm(DB.raceById[ch.raceId]))} · ${esc(nm(c))} niveau 1 · ${esc(bgName())}</p>
      <p><b>Points de vie :</b> ${hp}</p>
      <p><b>Caractéristiques :</b> ${ABILITIES.map((a) => `${abbr(a)} ${ch.baseAbilities[a] + racialFor(a)}`).join(' · ')}</p>
      <p><b>Compétences maîtrisées :</b> ${esc(skills)}</p>
    </div>
    <label class="field">Équipement de départ (modifiable)
      <textarea name="inventory" rows="6">${esc(st.inventory ?? defaultInventory())}</textarea></label>
    <p class="hint">Options d'équipement de la classe : ${esc(c.equipmentOptions.join(' ; ') || '—')}</p>`;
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

function bgName() {
  if (st.backgroundId === 'custom') return st.customBg.name || 'Historique personnalisé';
  return nm(DB.backgroundById[st.backgroundId]);
}

function defaultInventory() {
  const c = DB.classById[st.classId];
  const b = DB.backgroundById[st.backgroundId];
  return [...c.equipment, ...(b ? b.equipment : [])].join('\n');
}

function draft() {
  const c = DB.classById[st.classId];
  const bg = DB.backgroundById[st.backgroundId];
  const racialChoice = Object.fromEntries(st.racialChoice.map((a) => [a, 1]));
  const r = DB.raceById[st.raceId];
  const extraProfs = [st.otherProfs, st.backgroundId === 'custom' && st.customBg.name ? `Historique : ${st.customBg.name}` : '']
    .filter(Boolean).join('\n');
  return buildCharacter({
    id: newId(), name: st.name.trim(), player: st.player.trim(), alignment: st.alignment,
    raceId: st.raceId, subraceId: st.subraceId, classId: st.classId,
    backgroundId: st.backgroundId === 'custom' ? null : st.backgroundId,
    abilities: baseScores(), racialChoice,
    skills: [...bgSkills(), ...st.classSkills, ...st.extraSkills],
    featureChoices: { ...st.featureChoices },
    inventory: st.inventory ?? defaultInventory(),
    gold: bg ? 15 : 0,
    languages: r.languages.join(', ') + (bg?.languages ? ` (+${bg.languages} au choix)` : ''),
    otherProfs: extraProfs,
  });
}

/** Vérifie l'étape courante ; renvoie un message d'erreur ou null. */
function validate() {
  const c = DB.classById[st.classId];
  switch (st.step) {
    case 0: return st.name.trim() ? null : 'Donne un nom à ton personnage.';
    case 1: {
      const r = DB.raceById[st.raceId];
      if (!r) return 'Choisis une race.';
      if (r.bonusChoice && st.racialChoice.length !== r.bonusChoice.choose) return `Choisis ${r.bonusChoice.choose} caractéristiques.`;
      return null;
    }
    case 2:
      if (!st.backgroundId) return 'Choisis un historique.';
      if (st.backgroundId === 'custom' && st.customBg.skills.length !== 2) return 'Choisis 2 compétences pour l\'historique.';
      return null;
    case 3: {
      if (!c) return 'Choisis une classe.';
      if (st.classSkills.length !== c.skillChoice.choose) return `Choisis ${c.skillChoice.choose} compétences de classe.`;
      const r = DB.raceById[st.raceId];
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

function bind(app) {
  const redraw = () => draw(app);
  const step = app.querySelector('#step');

  step.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'name') st.name = t.value;
    if (t.name === 'player') st.player = t.value;
    if (t.name === 'bgname') st.customBg.name = t.value;
    if (t.name === 'otherprofs') st.otherProfs = t.value;
    if (t.name === 'inventory') st.inventory = t.value;
    if (t.name === 'man') { st.manual[t.dataset.ab] = parseInt(t.value, 10) || 0; }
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
    else if (t.name === 'subrace') { st.subraceId = t.value; redraw(); }
    else if (t.name === 'racial') toggle(st.racialChoice, DB.raceById[st.raceId].bonusChoice.choose);
    else if (t.name === 'bgskill') toggle(st.customBg.skills, 2);
    else if (t.name === 'classskill') { if (toggle(st.classSkills, DB.classById[st.classId].skillChoice.choose)) redraw(); }
    else if (t.name === 'extraskill') toggle(st.extraSkills, DB.raceById[st.raceId].extraSkills);
    else if (t.name === 'fopt') st.featureChoices[t.dataset.feature] = t.value;
    else if (t.name === 'method') { st.method = t.value; redraw(); }
    else if (t.name === 'std') { st.standard[t.dataset.ab] = t.value ? Number(t.value) : null; redraw(); }
    else if (t.name === 'man') redraw();
  });

  step.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.race) {
      if (st.raceId !== b.dataset.race) {
        st.raceId = b.dataset.race;
        st.subraceId = DB.raceById[st.raceId].subraces[0]?.id || null;
        st.racialChoice = [];
        st.extraSkills = [];
      }
      redraw();
    } else if (b.dataset.bg) {
      st.backgroundId = b.dataset.bg;
      st.classSkills = st.classSkills.filter((s) => !bgSkills().includes(s));
      redraw();
    } else if (b.dataset.class) {
      if (st.classId !== b.dataset.class) {
        st.classId = b.dataset.class;
        st.classSkills = [];
        st.featureChoices = {};
        st.otherProfs = '';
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
    snapshot(ch, 'Création (niveau 1)');
    saveCharacter(ch);
    st = null;
    toast('Personnage créé !');
    location.hash = `#/perso/${ch.id}`;
  });
}

