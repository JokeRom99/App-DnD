// Montée de niveau : PV, amélioration de caractéristiques, sous-classe, nouvelles capacités.
import { DB, nm, ABILITIES, abilityName } from '../data.js';
import * as R from '../rules.js';
import { getCharacter, saveCharacter, snapshot } from '../store.js';
import { esc, paragraphs, signed, toast } from '../ui.js';
import { subclassPickerHtml, subclassFields } from '../subclassPicker.js';
import { nudgeBackup } from '../backup.js';

/** Capacités où l'on choisit plusieurs options d'un coup. */
const MULTI = { 'eldritch-invocations': 2, 'metamagic-1': 2 };

export function renderLevelUp(app, id) {
  const ch = getCharacter(id);
  if (!ch) { location.hash = '#/'; return; }
  if (ch.level >= 20) { location.hash = `#/perso/${id}`; return; }
  const c = R.cls(ch);
  const N = ch.level + 1;
  const entry = c.levels[N - 1];
  const prev = c.levels[N - 2];
  // Création directe à un niveau élevé : on enchaîne les montées de niveau jusqu'à ch.pendingLevel.
  const target = ch.pendingLevel > ch.level ? Math.min(20, ch.pendingLevel) : 0;
  const getsSubclass = !ch.subclassId && N >= c.subclassLevel;
  let scValue = c.subclass.id;
  // Sous-classe prévue (actuelle, ou celle qui est en train d'être choisie).
  const plannedSubclass = () => {
    if (!getsSubclass) return R.subclass(ch);
    return R.subclass({ ...ch, ...subclassFields(ch.classId, scValue) });
  };
  let newFeatures = R.featuresAtLevel(ch, N, plannedSubclass());
  const con = R.abilityMod(ch, 'con');
  const avg = R.averageHitDie(c.hitDie);
  const st = { hpMode: 'avg', roll: '', asiMode: 'two', a1: '', a2: '', feat: '', choices: {} };

  const slotDiff = (entry.slots || []).map((n, i) => n - ((prev.slots || [])[i] || 0))
    .map((d, i) => (d > 0 ? `+${d} emplacement${d > 1 ? 's' : ''} de niveau ${i + 1}` : '')).filter(Boolean);
  const spellNotes = [
    ...slotDiff,
    entry.cantrips > (prev.cantrips || 0) ? `+${entry.cantrips - (prev.cantrips || 0)} tour(s) de magie à apprendre` : '',
    entry.known > (prev.known || 0) ? `+${entry.known - (prev.known || 0)} sort(s) connu(s) à apprendre` : '',
    ch.classId === 'wizard' ? '+2 sorts à ajouter à ton grimoire' : '',
  ].filter(Boolean);

  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="#/perso/${id}" aria-label="Annuler">✕</a>
      <div class="title"><h1>${esc(ch.name)} : niveau ${N}</h1>
        ${target ? `<small>Création · objectif niveau ${target}</small>` : ''}</div>
    </header>
    <main class="page">
      ${target ? `<p class="hint">Étape ${N - 1} sur ${target - 1}. Tu peux t'arrêter à tout moment avec ✕ :
        la fiche te proposera de reprendre.</p>` : ''}
      <section class="card">
        <h3>Points de vie</h3>
        <div class="segmented">
          <label><input type="radio" name="hp" value="avg" checked> Moyenne (${avg})</label>
          <label><input type="radio" name="hp" value="roll"> J'ai lancé le d${c.hitDie}</label>
        </div>
        <input type="number" inputmode="numeric" min="1" max="${c.hitDie}" name="roll" placeholder="Résultat du d${c.hitDie}" hidden>
        <p class="hint">+ modificateur de Constitution (${signed(con)}) ajouté automatiquement.</p>
      </section>
      ${entry.asi ? `<section class="card">
        <h3>Amélioration de caractéristiques</h3>
        <div class="segmented">
          <label><input type="radio" name="asi" value="two" checked> +1 à deux</label>
          <label><input type="radio" name="asi" value="one"> +2 à une</label>
          <label><input type="radio" name="asi" value="feat"> Un don</label>
        </div>
        <div id="asi-fields">${asiFields(ch, 'two')}</div>
        <p class="hint">Une caractéristique ne peut pas dépasser 20.</p>
      </section>` : ''}
      ${getsSubclass ? `<section class="card">
        <h3>Choix de la sous-classe</h3>
        ${subclassPickerHtml(ch.classId, scValue, 'sc')}
      </section>` : ''}
      <section class="card">
        <h3>Nouvelles capacités</h3>
        <div id="features">${featuresHtml()}</div>
        ${entry.prof > prev.prof ? `<p><b>Bonus de maîtrise :</b> ${signed(entry.prof)}</p>` : ''}
      </section>
      ${spellNotes.length ? `<section class="card"><h3>Magie</h3><ul>${spellNotes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <p class="hint">Ajoute tes nouveaux sorts dans l'onglet Sorts après la montée de niveau.</p></section>` : ''}
      ${target ? '' : `<p class="hint confirm-hint">La version actuelle du personnage (niveau ${ch.level}) sera conservée dans l'historique.</p>`}
      <button class="primary block" id="confirm">${target && N < target ? `Valider le niveau ${N} › niveau ${N + 1}` : `Passer au niveau ${N}`}</button>
    </main>`;

  function featuresHtml() {
    const sc = plannedSubclass();
    return newFeatures.map((f) => {
      const d = DB.features[f.id];
      const optsHtml = d?.options ? optionPicker(f.id, d) : '';
      return `<details class="rule" open><summary>${esc(f.name)}${f.sub && sc ? ` <small>${esc(nm(sc))}</small>` : ''}</summary>
        ${paragraphs(f.desc)}${optsHtml}</details>`;
    }).join('') || '<p class="empty">Pas de nouvelle capacité à ce niveau.</p>';
  }

  const asiBox = app.querySelector('#asi-fields');
  const main = app.querySelector('main');
  main.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'hp') { st.hpMode = t.value; app.querySelector('[name=roll]').hidden = t.value !== 'roll'; }
    if (t.name === 'asi') { st.asiMode = t.value; st.a1 = st.a2 = ''; asiBox.innerHTML = asiFields(ch, t.value); }
    if (t.name === 'sc') {
      scValue = t.value;
      newFeatures = R.featuresAtLevel(ch, N, plannedSubclass());
      st.choices = {};
      app.querySelector('#features').innerHTML = featuresHtml();
    }
    if (t.name === 'a1') st.a1 = t.value;
    if (t.name === 'a2') st.a2 = t.value;
    if (t.name === 'opt') st.choices[t.dataset.feature] = t.value;
    if (t.name === 'optm') {
      const f = t.dataset.feature;
      const list = st.choices[f] ||= [];
      if (t.checked) list.push(t.value); else list.splice(list.indexOf(t.value), 1);
    }
  });
  main.addEventListener('input', (e) => {
    if (e.target.name === 'roll') st.roll = e.target.value;
    if (e.target.name === 'feat') st.feat = e.target.value;
  });

  app.querySelector('#confirm').addEventListener('click', () => {
    let gain = avg;
    if (st.hpMode === 'roll') {
      gain = parseInt(st.roll, 10);
      if (!(gain >= 1 && gain <= c.hitDie)) { toast(`Saisis le résultat du d${c.hitDie} (1 à ${c.hitDie}).`); return; }
    }
    let changes = null;
    if (entry.asi) {
      if (st.asiMode === 'two') {
        if (!st.a1 || !st.a2 || st.a1 === st.a2) { toast('Choisis deux caractéristiques différentes.'); return; }
        changes = { [st.a1]: 1, [st.a2]: 1 };
      } else if (st.asiMode === 'one') {
        if (!st.a1) { toast('Choisis une caractéristique.'); return; }
        changes = { [st.a1]: 2 };
      } else if (!st.feat.trim()) { toast('Indique le nom du don.'); return; }
      if (changes && Object.entries(changes).some(([a, v]) => R.baseScore(ch, a) + v > 20)) { toast('Une caractéristique ne peut pas dépasser 20.'); return; }
    }
    const missing = newFeatures.find((f) => f.options && !MULTI[f.id] && !st.choices[f.id]);
    if (missing) { toast(`Fais un choix pour « ${missing.name} ».`); return; }

    if (!target) snapshot(ch, `Avant le passage au niveau ${N}`);
    const before = R.maxHP(ch);
    ch.level = N;
    ch.hpGains = ch.hpGains || [];
    ch.hpGains[N - 1] = gain;
    if (getsSubclass) Object.assign(ch, subclassFields(ch.classId, scValue));
    if (changes) ch.asi = [...(ch.asi || []), { level: N, changes }];
    if (entry.asi && st.asiMode === 'feat') {
      ch.asi = [...(ch.asi || []), { level: N, changes: {}, feat: st.feat.trim() }];
      ch.notes = `${ch.notes ? `${ch.notes}\n` : ''}Don (niveau ${N}) : ${st.feat.trim()}`;
    }
    ch.featureChoices = { ...(ch.featureChoices || {}), ...st.choices };
    R.log(ch, `Passage au niveau ${N} : +${gain + con} PV max (${st.hpMode === 'avg' ? 'moyenne' : `d${c.hitDie} = ${gain}`}, Con ${signed(con)}).`, 'level');
    if (changes) R.log(ch, `Amélioration de caractéristiques : ${Object.entries(changes).map(([a, v]) => `${abilityName(a)} +${v} (→ ${R.score(ch, a)})`).join(', ')}.`, 'level');
    if (entry.asi && st.asiMode === 'feat') R.log(ch, `Don : ${st.feat.trim()}.`, 'level');
    if (getsSubclass) R.log(ch, `${c.subclass.flavor || 'Sous-classe'} : ${nm(R.subclass(ch))}.`, 'level');
    if (newFeatures.length) R.log(ch, `Nouvelles capacités : ${newFeatures.map((f) => f.name).join(', ')}.`, 'level');
    for (const [f, o] of Object.entries(st.choices)) {
      R.log(ch, `${DB.features[f].en} : ${[o].flat().map((x) => DB.features[x]?.en || x).join(', ')}.`, 'level');
    }
    if (spellNotes.length) R.log(ch, `Magie : ${spellNotes.join(' ; ')}.`, 'level');
    ch.hp.current = Math.max(0, ch.hp.current + (R.maxHP(ch) - before));
    if (target && N >= target) {
      delete ch.pendingLevel;
      R.log(ch, `Création terminée au niveau ${N}.`, 'level');
      snapshot(ch, `Création (niveau ${N})`);
    }
    saveCharacter(ch);
    if (target && N < target) {
      toast(`Niveau ${N} validé`);
      window.scrollTo(0, 0);
      renderLevelUp(app, id);
      return;
    }
    nudgeBackup(ch, target ? 'create' : 'level');
    toast(target ? `Personnage prêt au niveau ${N} !` : `Niveau ${N} atteint !`);
    location.hash = `#/perso/${id}`;
  });
}

function asiFields(ch, mode) {
  const opts = ABILITIES.map((a) => `<option value="${a}">${abilityName(a)} (${R.baseScore(ch, a)})</option>`).join('');
  if (mode === 'two') {
    return `<label class="field">Première <select name="a1"><option value="">—</option>${opts}</select></label>
      <label class="field">Seconde <select name="a2"><option value="">—</option>${opts}</select></label>`;
  }
  if (mode === 'one') return `<label class="field">Caractéristique <select name="a1"><option value="">—</option>${opts}</select></label>`;
  return `<label class="field">Nom du don <input name="feat" placeholder="Ex. : Lutteur, Robuste…"></label>
    <p class="hint">Les effets du don ne sont pas calculés automatiquement : ajuste la fiche si besoin
      (compteur personnalisé, bonus de PV…).</p>`;
}

function optionPicker(featureId, d) {
  const n = MULTI[featureId];
  if (n) {
    return `<fieldset><legend>Choisis tes options (${n} au départ)</legend>
      ${d.options.map((o) => `<label class="chip"><input type="checkbox" name="optm" data-feature="${featureId}" value="${o}"> ${esc(DB.features[o]?.en || o)}</label>`).join('')}
    </fieldset>`;
  }
  return `<label class="field">Ton choix
    <select name="opt" data-feature="${featureId}"><option value="">— choisir —</option>
      ${d.options.map((o) => `<option value="${o}">${esc(DB.features[o]?.en || o)}</option>`).join('')}</select></label>`;
}
