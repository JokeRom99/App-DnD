// Bibliothèque : sous-classes, races, sous-races, historiques, sorts et objets magiques personnalisés (saisie, copier-coller, partage).
import { DB, nm, ABILITIES, abbr } from '../data.js';
import { library, getItem, saveItem, removeItem, libraryPayload, importLibrary, isShared, overridesShared,
  sharedState, sharedCount, setSharedUrl, refreshShared, inviteLink, sharedGistId, publishToGist, savedToken, forgetToken } from '../library.js';
import { parseSubclasses, parseRace, guessClass } from '../importer.js';
import { esc, toast, confirmBox, download, modal } from '../ui.js';
import { CATEGORIES, RARITIES, RARITY_LABELS } from '../items.js';

const LABELS = { subclasses: 'Sous-classes', races: 'Races', subraces: 'Sous-races', backgrounds: 'Historiques', spells: 'Sorts', items: 'Objets magiques' };
// le copier-coller ne gère pas les sorts
const PASTE = ['subclasses', 'races', 'subraces', 'backgrounds'];
const ONE = { subclasses: 'Nouvelle sous-classe', races: 'Nouvelle race', subraces: 'Nouvelle sous-race', backgrounds: 'Nouvel historique', spells: 'Nouveau sort', items: 'Nouvel objet magique' };
// listes longues : cachées tant qu'on ne cherche pas
const BIG = ['spells', 'items'];
const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LV = (l) => (Number(l) ? `niv. ${l}` : 'tour de magie');

export function renderLibrary(app, parts) {
  const [, a, b] = parts;
  if (a === 'coller') return renderPaste(app);
  if (a && b) return renderEditor(app, a, b);
  return renderList(app);
}

function topbar(title, back) {
  return `<header class="topbar"><a class="icon-btn" href="${back}" aria-label="Retour">‹</a><h1>${esc(title)}</h1></header>`;
}

// --- Liste -------------------------------------------------------------------------------

function renderList(app) {
  const lib = library();
  const sub = (kind, item) => {
    if (kind === 'subclasses') return `${nm(DB.classById[item.classId])} · ${item.features.length} capacité(s)`;
    if (kind === 'backgrounds') return (item.skillChoice ? `2 parmi ${item.skillChoice.from.length} compétences` : (item.skills || []).map((s) => nm(DB.skillById[s])).join(', ')) || '—';
    if (kind === 'spells') return `${item.srd ? 'traduction · ' : ''}${LV(item.level)} · ${DB.schools[item.school] || item.school || '?'} · ${(item.classes || []).map((c) => nm(DB.classById[c])).join(', ')}`;
    if (kind === 'items') return [CATEGORIES[item.category] || item.category, item.rarity, item.attunement ? 'harmonisation' : '', item.effects?.charges ? `${item.effects.charges} charges` : ''].filter(Boolean).join(' · ');
    if (kind === 'subraces') return item.raceId ? (nm(DB.raceById[item.raceId]) || getItem('races', item.raceId)?.name || '?') : 'toutes races';
    return Object.entries(item.bonuses || {}).filter(([, v]) => v).map(([k, v]) => `${abbr(k)} ${v > 0 ? '+' : ''}${v}`).join(', ') || '—';
  };
  app.innerHTML = `${topbar('Bibliothèque', '#/')}
    <main class="page">
      <p class="hint">Tes contenus personnalisés (tirés de tes livres ou inventés), proposés ensuite à la création
        et à la montée de niveau.</p>
      ${sharedCard()}
      <a class="button primary block lib-paste" href="#/biblio/coller">📋 Coller un texte (page web, PDF…)</a>
      ${Object.keys(LABELS).map((kind) => `<section class="card">
        <h3>${LABELS[kind]}${BIG.includes(kind) && lib[kind].length ? ` <small>(${lib[kind].length})</small>` : ''}</h3>
        ${kind === 'spells' && lib.spells.length ? `<p class="hint">Les sorts qui portent le nom d'un sort du SRD le traduisent
          (et ajoutent les classes du Tasha) ; les autres s'ajoutent aux listes de sorts des classes.</p>` : ''}
        ${kind === 'items' ? '<p class="hint">Les objets magiques s\'ajoutent aux personnages depuis l\'onglet Combat de leur fiche.</p>' : ''}
        ${BIG.includes(kind) && lib[kind].length ? `<input type="search" class="search lib-q" data-kind="${kind}" placeholder="${kind === 'spells' ? 'Rechercher un sort…' : 'Rechercher un objet…'}">` : ''}
        ${lib[kind].length ? `<ul class="char-list${BIG.includes(kind) ? ` lib-big lib-${kind}` : ''}">${lib[kind].map((x) => `<li data-name="${esc(fold(x.name))}"${BIG.includes(kind) ? ' hidden' : ''}><a class="char-card" href="#/biblio/${kind}/${x.id}">
          <span class="char-name">${esc(x.name)}${isShared(kind, x.id) ? ' <small class="lib-tag">partagée</small>' : overridesShared(kind, x.id) ? ' <small class="lib-tag mod">modifiée ici</small>' : ''}</span><span class="char-sub">${esc(sub(kind, x))}</span></a></li>`).join('')}</ul>`
          : `<p class="empty">${BIG.includes(kind) ? 'Aucun' : 'Aucune'} pour l'instant.</p>`}
        ${BIG.includes(kind) && lib[kind].length ? `<p class="hint lib-hint" data-kind="${kind}">Tape quelques lettres pour afficher la liste.</p>` : ''}
        <a class="button block" href="#/biblio/${kind}/nouveau">＋ ${ONE[kind]}</a>
      </section>`).join('')}
      <section class="card muted">
        <h3>Partager</h3>
        <div class="row">
          <button id="lib-export">Exporter la bibliothèque</button>
          <label class="button">Importer un fichier<input type="file" id="lib-import" accept=".json,application/json" hidden></label>
        </div>
      </section>
    </main>`;
  bindShared(app, () => renderList(app));
  app.querySelectorAll('.lib-q').forEach((input) => input.addEventListener('input', (e) => {
    const kind = e.target.dataset.kind;
    const q = fold(e.target.value.trim());
    let n = 0;
    app.querySelectorAll(`.lib-${kind} li`).forEach((li) => { li.hidden = !q || !li.dataset.name.includes(q) || ++n > 60; });
    app.querySelector(`.lib-hint[data-kind=${kind}]`).textContent = !q ? 'Tape quelques lettres pour afficher la liste.'
      : n > 60 ? 'Beaucoup de résultats : précise ta recherche.' : n ? '' : 'Rien trouvé.';
  }));
  app.querySelector('#lib-export').addEventListener('click', () => {
    download(`bibliotheque-dnd-${new Date().toISOString().slice(0, 10)}.json`, libraryPayload());
  });
  app.querySelector('#lib-import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const n = importLibrary(await file.text());
      toast(`${n} élément(s) importé(s)`);
      renderList(app);
    } catch {
      toast('Fichier illisible : ce n\'est pas un export de bibliothèque');
    }
  });
}

// --- Bibliothèque partagée ----------------------------------------------------------------

function sharedCard() {
  const st = sharedState();
  if (!st.url) {
    return `<section class="card shared-card">
      <h3>Bibliothèque partagée</h3>
      <p class="hint">Le MJ dépose l'export de sa bibliothèque en ligne (par exemple dans un Gist secret de GitHub).
        Colle son adresse ici : l'appli la relit à chaque ouverture et se met à jour toute seule.</p>
      <label class="field">Adresse du fichier <input name="shared-url" type="url" inputmode="url" placeholder="https://gist.github.com/…"></label>
      <button class="block" id="shared-connect">Se connecter</button>
    </section>`;
  }
  const when = st.fetchedAt ? new Date(st.fetchedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'jamais';
  return `<section class="card shared-card">
      <h3>Bibliothèque partagée</h3>
      <p><b>${sharedCount()}</b> élément(s) · mise à jour : ${esc(when)}</p>
      ${st.error ? `<p class="error">Dernière mise à jour impossible : ${esc(st.error)}. La copie précédente reste utilisée.</p>` : ''}
      <p class="hint shared-url">${esc(st.url)}</p>
      <div class="row two">
        <button id="shared-refresh">Mettre à jour</button>
        <button id="shared-invite">Lien d'invitation</button>
      </div>
      ${sharedGistId() ? `<button class="block" id="shared-publish">⬆ Envoyer ma bibliothèque vers ce Gist</button>
        <p class="hint">Pour le MJ : remplace le fichier du Gist par tout ce que contient la bibliothèque de ce téléphone
          (utile quand le fichier est trop gros pour être collé à la main).</p>` : ''}
      <button class="link" id="shared-off">Se déconnecter de cette bibliothèque</button>
    </section>`;
}

function bindShared(app, redraw) {
  const run = async (promise, okText) => {
    const r = await promise;
    toast(r.ok ? okText(r) : r.error);
    redraw();
  };
  app.querySelector('#shared-connect')?.addEventListener('click', async () => {
    const v = app.querySelector('[name=shared-url]').value;
    try {
      await run(setSharedUrl(v), (r) => `Bibliothèque partagée : ${r.count} élément(s)`);
    } catch (err) { toast(err.message); }
  });
  app.querySelector('#shared-refresh')?.addEventListener('click', () =>
    run(refreshShared(), (r) => (r.changed ? `Mise à jour : ${r.count} élément(s)` : 'Déjà à jour')));
  app.querySelector('#shared-invite')?.addEventListener('click', async () => {
    const link = inviteLink();
    try {
      if (navigator.share) await navigator.share({ title: 'Compagnon D&D', text: 'Notre bibliothèque de jeu', url: link });
      else { await navigator.clipboard.writeText(link); toast('Lien copié : envoie-le à tes joueurs'); }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      prompt('Copie ce lien et envoie-le à tes joueurs :', link);
    }
  });
  app.querySelector('#shared-publish')?.addEventListener('click', async () => {
    const n = Object.values(library()).reduce((t, l) => t + l.length, 0);
    const known = savedToken();
    const r = await modal({
      title: 'Envoyer vers le Gist',
      body: `<p>Le fichier de ton Gist sera <b>remplacé</b> par la bibliothèque de ce téléphone : <b>${n} éléments</b>.
          Tes joueurs la recevront à leur prochaine ouverture de l'appli.</p>
        ${known ? '<p class="hint">Clé d\'accès GitHub déjà enregistrée sur ce téléphone.</p>'
          : `<label class="field">Clé d'accès GitHub <input name="tok" type="password" autocomplete="off" placeholder="github_pat_…"></label>
        <label class="radio inline"><input type="checkbox" name="keep" checked> Retenir la clé sur ce téléphone</label>
        <p class="hint">La clé n'est envoyée qu'à GitHub. Elle se crée sur github.com → Settings → Developer settings →
          Fine-grained tokens, avec le seul droit « Gists : Read and write ».</p>`}`,
      buttons: [{ label: 'Annuler', value: null },
        { label: 'Envoyer', primary: true, value: (d) => ({ tok: known || d.querySelector('[name=tok]').value, keep: known ? true : d.querySelector('[name=keep]').checked }) }],
    });
    if (!r) return;
    toast('Envoi en cours…');
    const res = await publishToGist(r.tok, r.keep);
    toast(res.ok ? `Gist mis à jour : ${res.count} éléments` : res.error);
    if (!res.ok && known && /Clé refusée|Accès refusé/.test(res.error)) forgetToken();
    renderList(app);
  });
  app.querySelector('#shared-off')?.addEventListener('click', async () => {
    if (await confirmBox('Se déconnecter', 'Les éléments de la bibliothèque partagée disparaîtront de cet appareil. Les personnages déjà créés gardent leur copie.', 'Se déconnecter', true)) {
      await setSharedUrl('');
      redraw();
    }
  });
}

// --- Copier-coller -----------------------------------------------------------------------

function classOptions(selected) {
  return DB.classes.map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(nm(c))}</option>`).join('');
}

function raceOptions(selected, withAll) {
  return `${withAll ? `<option value="" ${!selected ? 'selected' : ''}>Toutes les races</option>` : ''}
    ${DB.races.map((r) => `<option value="${r.id}" ${r.id === selected ? 'selected' : ''}>${esc(nm(r))}</option>`).join('')}
    ${library().races.map((r) => `<option value="${r.id}" ${r.id === selected ? 'selected' : ''}>${esc(r.name)} (bibliothèque)</option>`).join('')}`;
}

function renderPaste(app) {
  const st = { kind: 'subclasses', classId: '', raceId: '', found: [] };
  app.innerHTML = `${topbar('Coller un texte', '#/biblio')}
    <main class="page">
      <p class="hint">Copie le texte depuis ta source (page web, PDF, document) et colle-le ci-dessous.
        L'application repère les éléments ; tu pourras tout vérifier et corriger avant de les utiliser.</p>
      <div class="segmented">
        ${PASTE.map((k) => `<label><input type="radio" name="kind" value="${k}" ${k === st.kind ? 'checked' : ''}> ${LABELS[k]}</label>`).join('')}
      </div>
      <label class="field" id="f-class">Classe <select name="classId"><option value="">Détecter automatiquement</option>${classOptions('')}</select></label>
      <label class="field" id="f-race" hidden>Race de base <select name="raceId">${raceOptions('', true)}</select></label>
      <label class="field">Texte
        <textarea name="text" rows="10" placeholder="Colle ici le texte copié…"></textarea></label>
      <p class="hint" id="kind-hint">Une page de classe entière peut être collée : chaque sous-classe sera détectée.</p>
      <button class="primary block" id="analyse">Analyser le texte</button>
      <div id="result"></div>
    </main>`;
  const $ = (s) => app.querySelector(s);
  app.querySelector('main').addEventListener('change', (e) => {
    if (e.target.name === 'kind') {
      st.kind = e.target.value;
      $('#f-class').hidden = st.kind !== 'subclasses';
      $('#f-race').hidden = st.kind !== 'subraces';
      $('#kind-hint').textContent = st.kind === 'subclasses'
        ? 'Une page de classe entière peut être collée : chaque sous-classe sera détectée.'
        : `Colle le texte d'une seule ${ONE[st.kind]} : la première ligne doit être son nom.`;
      $('#result').innerHTML = '';
    }
  });

  $('#analyse').addEventListener('click', () => {
    const text = $('[name=text]').value;
    if (!text.trim()) { toast('Colle d\'abord un texte.'); return; }
    if (st.kind !== 'subclasses') {
      const item = parseRace(text);
      if (!item.name) { toast('Texte non reconnu'); return; }
      if (st.kind === 'subraces') item.raceId = $('[name=raceId]').value || null;
      saveItem(st.kind, item);
      toast(`${ONE[st.kind][0].toUpperCase()}${ONE[st.kind].slice(1)} créée : vérifie les champs`);
      location.hash = `#/biblio/${st.kind}/${item.id}`;
      return;
    }
    const classId = $('[name=classId]').value || guessClass(text);
    const c = DB.classById[classId];
    st.found = parseSubclasses(text, c?.subclassLevel || 3);
    st.classId = classId;
    if (!st.found.length) {
      $('#result').innerHTML = `<p class="error">Aucune sous-classe reconnue. Vérifie que le texte contient des capacités
        du type « À partir du niveau 3, … », ou crée la sous-classe à la main.</p>`;
      return;
    }
    $('#result').innerHTML = `<section class="card">
      <h3>${st.found.length} sous-classe(s) trouvée(s)</h3>
      <label class="field">Classe <select name="classFound">${classOptions(classId)}</select></label>
      ${st.found.map((s, i) => `<details class="rule"><summary><label class="radio inline"><input type="checkbox" name="pick" value="${i}" checked>
        ${esc(s.name)}</label> <small>${s.features.length} capacités</small></summary>
        <ul>${s.features.map((f) => `<li>niv. ${f.level} : ${esc(f.name)}</li>`).join('')}</ul></details>`).join('')}
      <button class="primary block" id="save-found">Ajouter à la bibliothèque</button>
    </section>`;
    $('#save-found').addEventListener('click', () => {
      const cid = $('[name=classFound]').value;
      const picks = [...app.querySelectorAll('[name=pick]:checked')].map((x) => st.found[Number(x.value)]);
      if (!picks.length) { toast('Coche au moins une sous-classe.'); return; }
      for (const s of picks) saveItem('subclasses', { name: s.name, classId: cid, desc: s.desc, features: s.features });
      toast(`${picks.length} sous-classe(s) ajoutée(s)`);
      location.hash = '#/biblio';
    });
  });
}

// --- Éditeurs ----------------------------------------------------------------------------

const toLines = (arr) => (Array.isArray(arr) ? arr.join('\n') : arr || '');
const fromLines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);

function bonusFields(bonuses) {
  return `<div class="base-grid">${ABILITIES.map((a) => `<label>${abbr(a)}
    <input type="number" inputmode="numeric" min="-4" max="4" data-bonus="${a}" value="${bonuses?.[a] || 0}"></label>`).join('')}</div>`;
}

function readBonuses(root) {
  const out = {};
  root.querySelectorAll('[data-bonus]').forEach((i) => { const v = parseInt(i.value, 10) || 0; if (v) out[i.dataset.bonus] = v; });
  return out;
}

function renderEditor(app, kind, id) {
  if (!LABELS[kind]) { location.hash = '#/biblio'; return; }
  const isNew = id === 'nouveau';
  const item = isNew ? (kind === 'spells' ? { name: '', level: 1, school: 'evocation', classes: [], desc: [], higher: [] }
    : kind === 'items' ? { name: '', category: 'wondrous', rarity: 'peu commun', attunement: false, attunementBy: '', desc: [], effects: {} }
    : { name: '', desc: kind === 'subclasses' ? [] : '', features: [], bonuses: {} }) : structuredClone(getItem(kind, id));
  if (!item) { location.hash = '#/biblio'; return; }

  const featureRow = (f, i) => `<div class="feature-edit" data-i="${i}">
    <div class="row two">
      <label class="field">Niveau <input type="number" inputmode="numeric" min="1" max="20" data-f="level" value="${f.level}"></label>
      <label class="field">Nom <input data-f="name" value="${esc(f.name)}"></label>
    </div>
    <label class="field">Description <textarea data-f="desc" rows="5">${esc(toLines(f.desc))}</textarea></label>
    <button class="link" data-del="${i}">Supprimer cette capacité</button>
  </div>`;

  let fields = '';
  if (kind === 'spells') {
    const chk = (name, list) => DB.classes.filter((c) => c.spellAbility).map((c) => `<label class="chip"><input type="checkbox" name="${name}" value="${c.id}"
      ${(list || []).includes(c.id) ? 'checked' : ''}> ${esc(nm(c))}</label>`).join('');
    fields = `${item.srd ? `<p class="hint">Traduction du sort du SRD « ${esc(DB.spellById[item.id]?.en || item.id)} » :
        ses règles (niveau, école, classes) restent celles de l'appli ; le nom, les textes et les classes du Tasha s'y ajoutent.</p>` : ''}
      <div class="row two">
        <label class="field">Niveau <select name="level" ${item.srd ? 'disabled' : ''}>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => `<option value="${l}" ${Number(item.level) === l ? 'selected' : ''}>${l ? l : 'Tour de magie'}</option>`).join('')}</select></label>
        <label class="field">École <select name="school" ${item.srd ? 'disabled' : ''}>${Object.entries(DB.schools).map(([k, v]) => `<option value="${k}" ${item.school === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      </div>
      <fieldset ${item.srd ? 'disabled' : ''}><legend>Classes</legend><div class="chips">${chk('cls', item.classes)}</div></fieldset>
      <fieldset><legend>Classes en option (Tasha)</legend><div class="chips">${chk('tasha', item.tasha)}</div></fieldset>
      <div class="row two">
        <label class="radio inline"><input type="checkbox" name="conc" ${item.conc ? 'checked' : ''} ${item.srd ? 'disabled' : ''}> Concentration</label>
        <label class="radio inline"><input type="checkbox" name="ritual" ${item.ritual ? 'checked' : ''} ${item.srd ? 'disabled' : ''}> Rituel</label>
      </div>
      <label class="field">Temps d'incantation <input name="time" value="${esc(item.time || '')}" placeholder="1 action"></label>
      <label class="field">Portée <input name="range" value="${esc(item.range || '')}" placeholder="18 mètres"></label>
      <div class="row two">
        <label class="field">Composantes <input name="comp" value="${esc(item.comp || '')}" placeholder="V, S, M"></label>
        <label class="field">Durée <input name="duration" value="${esc(item.duration || '')}" placeholder="Instantanée"></label>
      </div>
      <label class="field">Matériel (composante M) <input name="material" value="${esc(item.material || '')}"></label>
      <label class="field">Description <textarea name="desc" rows="10">${esc(toLines(item.desc))}</textarea></label>
      <label class="field">Aux niveaux supérieurs <textarea name="higher" rows="3">${esc(toLines(item.higher))}</textarea></label>
      ${item.src ? `<p class="hint">Source : ${esc(item.src)}</p>` : ''}`;
  } else if (kind === 'items') {
    const e = item.effects || {};
    const num = (name, label, v) => `<label class="field">${label} <input type="number" inputmode="numeric" name="${name}" value="${v ?? ''}"></label>`;
    fields = `<div class="row two">
        <label class="field">Type <select name="category">${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}" ${item.category === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <label class="field">Rareté <select name="rarity">${RARITIES.map((r, i) => `<option value="${r}" ${item.rarity === r ? 'selected' : ''}>${RARITY_LABELS[i]}</option>`).join('')}
          ${item.rarity && !RARITIES.includes(item.rarity) ? `<option selected>${esc(item.rarity)}</option>` : ''}</select></label>
      </div>
      <label class="field">Précision du type (facultatif) <input name="subtype" value="${esc(item.subtype || '')}" placeholder="épée longue, harnois…"></label>
      <label class="radio inline"><input type="checkbox" name="attunement" ${item.attunement ? 'checked' : ''}> Harmonisation nécessaire</label>
      <label class="field">Harmonisation réservée (facultatif) <input name="attunementBy" value="${esc(item.attunementBy || '')}" placeholder="par un magicien"></label>
      <fieldset><legend>Effets calculés sur la fiche (facultatif)</legend>
        <div class="row two">${num('ac', 'Bonus de CA', e.ac)}${num('saves', 'Bonus aux sauvegardes', e.saves)}</div>
        <div class="row two">${num('charges', 'Charges', e.charges)}<label class="field">Recharge <input name="recharge" value="${esc(e.recharge || '')}" placeholder="1d6 + 1"></label></div>
      </fieldset>
      <label class="field">Description <textarea name="desc" rows="10">${esc(toLines(item.desc))}</textarea></label>
      ${item.src ? `<p class="hint">Source : ${esc(item.src)}</p>` : ''}`;
  } else if (kind === 'backgrounds') {
    const from = item.skillChoice?.from;
    fields = `<fieldset><legend>${from ? 'Compétences proposées (le joueur en choisit 2)' : '2 compétences maîtrisées'}</legend>
        <div class="chips">${DB.skills.map((s) => `<label class="chip"><input type="checkbox" name="bgskill" value="${s.id}"
          ${(from || item.skills || []).includes(s.id) ? 'checked' : ''}> ${esc(nm(s))}</label>`).join('')}</div></fieldset>
      <label class="field">Nom de la capacité <input name="feature" value="${esc(item.feature || '')}"></label>
      <label class="field">Description, équipement, capacité, personnalité
        <textarea name="desc" rows="12">${esc(toLines(item.desc))}</textarea></label>
      <p class="hint">Coche exactement 2 compétences, ou davantage si le joueur doit choisir parmi une liste.</p>`;
  } else if (kind === 'subclasses') {
    fields = `<label class="field">Classe <select name="classId">${classOptions(item.classId)}</select></label>
      <label class="field">Présentation <textarea name="desc" rows="4">${esc(toLines(item.desc))}</textarea></label>
      <h3>Capacités</h3>
      <div id="features">${item.features.map(featureRow).join('')}</div>
      <button class="block" id="add-feature">＋ Ajouter une capacité</button>`;
  } else {
    fields = `${kind === 'subraces' ? `<label class="field">Race de base <select name="raceId">${raceOptions(item.raceId, true)}</select></label>` : ''}
      <fieldset><legend>Bonus de caractéristiques</legend>${bonusFields(item.bonuses)}</fieldset>
      ${kind === 'races' ? `<div class="row two">
        <label class="field">Vitesse (pieds) <input type="number" inputmode="numeric" name="speed" value="${item.speed || 30}"></label>
        <label class="field">Taille <select name="size"><option value="Medium">Moyenne</option>
          <option value="Small" ${item.size === 'Small' ? 'selected' : ''}>Petite</option></select></label></div>
        <label class="field">Langues <input name="languages" value="${esc(item.languages || '')}"></label>` : ''}
      ${kind === 'subraces' ? `<label class="field">Vitesse si elle change (pieds, facultatif)
        <input type="number" inputmode="numeric" name="speed" value="${item.speed || ''}"></label>` : ''}
      <label class="field">Description et traits <textarea name="desc" rows="10">${esc(toLines(item.desc))}</textarea></label>
      <label class="field">Choix à faire à la création (facultatif)
        <textarea name="choices" rows="6" placeholder="# Ascendance draconique&#10;- Rouge : feu, souffle en cône&#10;- Bleu : foudre, souffle en ligne">${esc(choicesToText(item.choices))}</textarea></label>
      <p class="hint">Une ligne « # Nom du choix », puis une ligne « - Option : description » par option.</p>
      ${item.bonusChoice ? `<p class="hint">Bonus de caractéristiques au choix : ${item.bonusChoice.flex ? '+2/+1 ou +1/+1/+1'
        : `+${item.bonusChoice.amount || 1} à ${item.bonusChoice.choose}`} (conservé).</p>` : ''}`;
  }

  app.innerHTML = `${topbar(isNew ? ONE[kind] : item.name, '#/biblio')}
    <main class="page">
      <label class="field">Nom <input name="name" value="${esc(item.name)}"></label>
      ${fields}
      <button class="primary block" id="save">Enregistrer</button>
      ${isNew || isShared(kind, id) ? '' : `<button class="danger block" id="delete">${overridesShared(kind, id) ? 'Revenir à la version partagée' : 'Supprimer'}</button>`}
      ${isShared(kind, id) ? '<p class="hint">Élément de la bibliothèque partagée : si tu le modifies, ta version ne vaut que sur cet appareil.</p>' : ''}
      <p class="hint">Un personnage qui utilise déjà cet élément garde sa propre copie : modifier ou supprimer
        ici ne change pas les fiches existantes.</p>
    </main>`;

  const main = app.querySelector('main');
  const collectFeatures = () => [...main.querySelectorAll('.feature-edit')].map((row) => ({
    level: Math.max(1, Math.min(20, parseInt(row.querySelector('[data-f=level]').value, 10) || 1)),
    name: row.querySelector('[data-f=name]').value.trim() || 'Capacité',
    desc: fromLines(row.querySelector('[data-f=desc]').value),
  }));

  main.addEventListener('click', (e) => {
    if (e.target.id === 'add-feature') {
      item.features = collectFeatures();
      const lastLevel = item.features[item.features.length - 1]?.level || DB.classById[main.querySelector('[name=classId]').value].subclassLevel;
      item.features.push({ level: lastLevel, name: '', desc: [] });
      main.querySelector('#features').innerHTML = item.features.map(featureRow).join('');
    }
    if (e.target.dataset.del !== undefined) {
      item.features = collectFeatures();
      item.features.splice(Number(e.target.dataset.del), 1);
      main.querySelector('#features').innerHTML = item.features.map(featureRow).join('');
    }
  });

  main.querySelector('#save').addEventListener('click', () => {
    const name = main.querySelector('[name=name]').value.trim();
    if (!name) { toast('Donne un nom.'); return; }
    const out = { ...item, name };
    if (kind === 'spells') {
      const vals = (n) => [...main.querySelectorAll(`[name=${n}]:checked`)].map((i) => i.value);
      if (!item.srd) {
        out.level = Number(main.querySelector('[name=level]').value);
        out.school = main.querySelector('[name=school]').value;
        out.classes = vals('cls');
        if (!out.classes.length && !vals('tasha').length) { toast('Coche au moins une classe.'); return; }
        out.conc = main.querySelector('[name=conc]').checked;
        out.ritual = main.querySelector('[name=ritual]').checked;
      }
      out.tasha = vals('tasha');
      for (const k of ['time', 'range', 'comp', 'duration']) out[k] = main.querySelector(`[name=${k}]`).value.trim();
      out.material = main.querySelector('[name=material]').value.trim() || null;
      out.desc = fromLines(main.querySelector('[name=desc]').value);
      out.higher = fromLines(main.querySelector('[name=higher]').value);
      delete out.features;
      delete out.bonuses;
    } else if (kind === 'items') {
      const val = (n) => main.querySelector(`[name=${n}]`).value.trim();
      const int = (n) => parseInt(val(n), 10) || 0;
      out.category = val('category');
      out.rarity = val('rarity');
      out.subtype = val('subtype');
      out.attunement = main.querySelector('[name=attunement]').checked;
      out.attunementBy = out.attunement ? val('attunementBy') : '';
      const eff = { ...(item.effects || {}) };
      for (const k of ['ac', 'saves', 'charges']) { if (int(k)) eff[k] = int(k); else delete eff[k]; }
      if (val('recharge')) eff.recharge = val('recharge'); else delete eff.recharge;
      out.effects = eff;
      out.desc = fromLines(main.querySelector('[name=desc]').value);
      delete out.features;
      delete out.bonuses;
    } else if (kind === 'backgrounds') {
      const picked = [...main.querySelectorAll('[name=bgskill]:checked')].map((i) => i.value);
      if (picked.length < 2) { toast('Coche au moins 2 compétences.'); return; }
      if (picked.length === 2) { out.skills = picked; delete out.skillChoice; } else { out.skills = []; out.skillChoice = { choose: 2, from: picked }; }
      out.feature = main.querySelector('[name=feature]').value.trim();
      out.desc = main.querySelector('[name=desc]').value.trim();
      delete out.features;
      delete out.bonuses;
    } else if (kind === 'subclasses') {
      out.classId = main.querySelector('[name=classId]').value;
      out.desc = fromLines(main.querySelector('[name=desc]').value);
      out.features = collectFeatures().sort((a, b) => a.level - b.level);
    } else {
      out.bonuses = readBonuses(main);
      out.desc = main.querySelector('[name=desc]').value.trim();
      if (kind === 'subraces') {
        out.raceId = main.querySelector('[name=raceId]').value || null;
        out.speed = parseInt(main.querySelector('[name=speed]').value, 10) || null;
      }
      out.choices = textToChoices(main.querySelector('[name=choices]').value);
      if (kind === 'races') {
        out.speed = parseInt(main.querySelector('[name=speed]').value, 10) || 30;
        out.size = main.querySelector('[name=size]').value;
        out.languages = main.querySelector('[name=languages]').value.trim();
      }
      delete out.features;
    }
    saveItem(kind, out);
    toast('Enregistré');
    location.hash = '#/biblio';
  });

  main.querySelector('#delete')?.addEventListener('click', async () => {
    const back = overridesShared(kind, item.id);
    if (await confirmBox(back ? 'Version partagée' : 'Supprimer', back ? `Oublier tes modifications de « ${item.name} » ?` : `Supprimer « ${item.name} » de la bibliothèque ?`, back ? 'Oublier' : 'Supprimer', true)) {
      removeItem(kind, item.id);
      location.hash = '#/biblio';
    }
  });
}

/** Choix raciaux <-> texte éditable (« # Choix » puis « - Option : description »). */
function choicesToText(choices = []) {
  return (choices || []).map((c) => [`# ${c.name}`, ...c.options.map((o) => `- ${o.name}${o.desc ? ` : ${o.desc}` : ''}`)].join('\n')).join('\n\n');
}

function textToChoices(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('#')) out.push({ name: line.replace(/^#+\s*/, ''), options: [] });
    else if (line.startsWith('-') && out.length) {
      const [name, ...rest] = line.replace(/^-\s*/, '').split(' : ');
      out[out.length - 1].options.push({ name: name.trim(), desc: rest.join(' : ').trim() });
    }
  }
  return out.filter((c) => c.name && c.options.length);
}
