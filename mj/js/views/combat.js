// Onglet Combat : rencontres préparées, lancement, puis suivi du combat en cours.
import { icon } from '../../../js/art.js';
import { esc, signed, toast, modal, confirmBox } from '../../../js/ui.js';
import { db, getEncounter, saveEncounter, removeEncounter, newId } from '../store.js';
import * as F from '../fight.js';
import { monster, statBlock, defenses } from '../monsters.js';
import { pickMonsters } from '../picker.js';
import { screen, gear } from '../nav.js';
import { condChips, condDialog } from './creature.js';
import { capDialog } from './journal.js';
import { zoneDialog, byOptions, typeOptions } from './zone.js';
import { playerSheet } from './group.js';

export function renderCombat(app) {
  if (F.fight()) return renderFight(app);
  const main = screen(app, { tab: 'combat', title: 'Compagnon du MJ', actions: gear });
  // une rencontre ouverte puis laissée entièrement vide n'est pas gardée
  for (const x of db().encounters.filter((x) => !x.name.trim() && !x.monsters.length && !x.notes.trim())) removeEncounter(x.id);
  const list = db().encounters;
  main.innerHTML = `<section>
    <h2>Rencontres préparées</h2>
    ${list.length ? `<ul class="char-list">${list.map(card).join('')}</ul>` : '<p class="empty">Prépare tes rencontres avant la séance, puis lance le combat d\'un bouton.</p>'}
    <button class="primary block" id="new">＋ Préparer une rencontre</button>
    <a class="button block" href="#/lancer">${icon('i-sword')}Combat improvisé</a>
    ${db().logs.length ? `<details class="rule jr-old"><summary>Journaux des derniers combats</summary>${db().logs.map((x) => `<a class="button block" href="#/journal/${x.id}">${esc(x.name)} <small>${new Date(x.endedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</small></a>`).join('')}</details>` : ''}
    ${db().players.length ? '' : '<p class="hint confirm-hint">Pense à ajouter tes joueurs dans l\'onglet <a href="#/groupe">Groupe</a>.</p>'}
  </section>`;
  main.querySelector('#new').addEventListener('click', () => {
    const enc = { id: newId(), name: '', monsters: [], notes: '' };
    saveEncounter(enc);
    location.hash = `#/rencontre/${enc.id}`;
  });
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    const enc = getEncounter(b.dataset.del);
    if (await confirmBox('Supprimer', `Supprimer la rencontre « ${enc.name || 'Sans nom'} » ?`, 'Supprimer', true)) { removeEncounter(enc.id); renderCombat(app); }
  });
}

export const encounterText = (enc) => enc.monsters.map((x) => `${x.n} × ${monster(x.id)?.fr || x.id}`).join(', ');

function card(enc) {
  const total = enc.monsters.reduce((n, x) => n + x.n, 0);
  const xp = enc.monsters.reduce((n, x) => n + x.n * (monster(x.id)?.xp || 0), 0);
  return `<li class="card enc"><h3>${esc(enc.name || 'Sans nom')}</h3>
    <p>${esc(encounterText(enc)) || '<span class="hint">Aucun monstre pour l\'instant</span>'}</p>
    ${total ? `<p class="hint">${total} créature${total > 1 ? 's' : ''} · ${xp.toLocaleString('fr-FR')} PX</p>` : ''}
    <div class="row"><a class="button primary" href="#/lancer/${enc.id}">Lancer</a><a class="button" href="#/rencontre/${enc.id}">Modifier</a>
      <button class="danger small" data-del="${enc.id}" aria-label="Supprimer la rencontre">✕</button></div></li>`;
}

/** Préparation du combat : joueurs présents et leur initiative. */
export function renderLaunch(app, id) {
  if (F.fight()) { location.hash = '#/combat'; return; }
  const enc = id ? getEncounter(id) : null;
  const players = db().players;
  const main = screen(app, { tab: 'combat', title: enc ? enc.name || 'Sans nom' : 'Combat improvisé', back: '#/combat' });
  const groups = enc?.monsters || [];
  main.innerHTML = `<form>
    <section class="card"><h3>Initiative des joueurs</h3>
      ${players.map((p) => `<div class="init-row"><label><input type="checkbox" name="on" value="${esc(p.id)}" checked><span>${esc(p.name)} <small>bonus ${signed(p.init)}</small></span></label>
        <input type="number" inputmode="numeric" name="i-${esc(p.id)}" placeholder="Total" aria-label="Initiative de ${esc(p.name)}"></div>`).join('')
        || '<p class="empty">Aucun joueur dans le groupe : tu pourras en ajouter depuis l\'onglet Groupe.</p>'}
      ${players.length ? '<p class="hint">Chaque joueur lance son dé et annonce son total, bonus compris. Une case vide pourra être complétée pendant le combat.</p>' : ''}
    </section>
    <section class="card"><h3>Monstres</h3>
      <p>${enc ? esc(encounterText(enc)) || 'Aucun.' : 'Tu les ajouteras pendant le combat avec le bouton ＋.'}</p>
      ${groups.length ? `${ROLL_CHOICE}
      <label class="radio"><input type="checkbox" name="shared" checked><span>Même initiative pour les monstres identiques</span></label>
      <div id="m-inits" hidden></div>
      <label class="radio"><input type="checkbox" name="rollhp"><span>Tirer les PV aux dés <small>(sinon la moyenne)</small></span></label>` : ''}
      ${enc?.notes ? `<p class="chosen">${esc(enc.notes).replace(/\n/g, '<br>')}</p>` : ''}
    </section>
    <button class="primary block">${icon('i-sword')}Lancer le combat</button></form>`;
  const form = main.querySelector('form');
  form.addEventListener('change', (e) => {
    if (!['roll', 'shared'].includes(e.target.name)) return;
    const box = form.querySelector('#m-inits');
    drawInits(box, groups.map((x) => [x.id, x.n]), form.elements.shared.checked, form.elements.roll.value === 'no');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const on = fd.getAll('on');
    const list = players.filter((p) => on.includes(p.id)).map((p) => F.fromPlayer(p, number(fd.get(`i-${p.id}`))));
    for (const x of groups) list.push(...F.fromMonster(x.id, x.n, { rollHp: fd.has('rollhp'), ...initOptions(fd, x.id, x.n) }));
    F.startFight(enc?.name || 'Combat', list, enc?.notes.trim() || '');
    location.hash = '#/combat';
  });
}

/** Nombre saisi, ou null si la case est vide. */
const number = (v) => { const i = parseInt(v, 10); return Number.isNaN(i) ? null : i; };

// Question posée à chaque fois : rien n'est coché d'avance, et il faut répondre pour continuer
const ROLL_CHOICE = `<p class="roll-q"><b>Lancer l'initiative des monstres ?</b></p>
  <div class="segmented"><label><input type="radio" name="roll" value="yes" required> Oui, l'app lance</label><label><input type="radio" name="roll" value="no"> Non, je la saisis</label></div>`;

/** Cases d'initiative des monstres : une par espèce, ou une par créature. */
function initFields(list, shared) {
  return list.map(([id, n]) => {
    const m = monster(id);
    if (!m) return '';
    return Array.from({ length: shared ? 1 : n }, (_, i) => {
      const name = `${m.fr}${n > 1 ? (shared ? ` × ${n}` : ` (${i + 1})`) : ''}`;
      return `<div class="init-row"><label><span>${esc(name)} <small>bonus ${signed(F.mod(m.ab[1]))}</small></span></label>
        <input type="number" inputmode="numeric" name="m-${id}" placeholder="Total" aria-label="Initiative de ${esc(name)}"></div>`;
    }).join('');
  }).join('');
}

/** Affiche ou retire ces cases, sans perdre ce qui est déjà saisi. */
const typed = new WeakMap(); // cadre → { espèce : [valeurs] }
function drawInits(box, list, shared, show) {
  const old = typed.get(box) || {};
  for (const [id] of list) {
    const now = [...box.querySelectorAll(`[name="m-${id}"]`)].map((x) => x.value);
    if (!now.length) continue;
    // une valeur commune vaut pour toutes ; les valeurs séparées restent en mémoire si elle n'a pas changé
    if (box.dataset.shared !== '1') old[id] = now;
    else if (now[0] !== (old[id]?.find(Boolean) || '')) old[id] = [now[0]];
  }
  typed.set(box, old);
  box.dataset.shared = shared ? '1' : '';
  box.hidden = !show;
  box.innerHTML = show ? initFields(list, shared) : '';
  for (const [id] of list) {
    const v = old[id] || [];
    box.querySelectorAll(`[name="m-${id}"]`).forEach((x, i) => { x.value = (shared ? v.find(Boolean) : v.length === 1 ? v[0] : v[i]) || ''; });
  }
}

/** Réponses du formulaire → options de fromMonster. */
function initOptions(fd, id, n) {
  if (fd.get('roll') === 'yes') return { roll: true, shared: fd.has('shared') };
  const v = fd.getAll(`m-${id}`).map(number);
  return { inits: Array.from({ length: n }, (_, i) => (fd.has('shared') ? v[0] : v[i]) ?? null) };
}

/** Saisie des initiatives d'une ou plusieurs créatures. Renvoie la liste des valeurs (null : case vide), ou null si annulé. */
export function initDialog(list, title = 'Initiative') {
  return modal({
    title,
    body: `${list.map((c, i) => `<div class="init-row"><label><span>${esc(c.name)}${c.bonus != null ? ` <small>bonus ${signed(c.bonus)}</small>` : ''}</span></label>
      <input type="number" inputmode="numeric" name="v${i}" value="${c.init ?? ''}" placeholder="Total" aria-label="Initiative de ${esc(c.name)}"></div>`).join('')}
      <p class="hint">Total du dé, bonus compris.</p>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', primary: true, value: (d) => list.map((_, i) => number(d.querySelector(`[name=v${i}]`).value)) }],
  });
}
/** Bonus d'initiative connu d'une créature du combat. */
const initBonus = (c) => (c.kind === 'pc' ? db().players.find((p) => p.id === c.ref)?.init : c.kind === 'm' ? F.mod(c.dex) : null);

/** Modifie l'initiative de créatures du combat. Renvoie vrai si quelque chose a changé. */
export async function editInit(list) {
  const v = await initDialog(list.map((c) => ({ name: c.name, init: c.init, bonus: initBonus(c) })), list.length > 1 ? 'Initiatives à compléter' : 'Initiative');
  if (!v || list.every((c, i) => c.init === v[i])) return false;
  F.change((f) => list.forEach((c, i) => F.setInit(f, c, v[i])));
  return true;
}

// --- Combat en cours ----------------------------------------------------------------------

let wake = null;
/** Garde l'écran allumé tant que le combat est affiché (si le téléphone le permet). */
async function keepAwake() {
  if (wake || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try {
    wake = await navigator.wakeLock.request('screen');
    wake.addEventListener('release', () => { wake = null; });
  } catch { wake = null; }
}
const onCombat = () => F.fight() && /^#?\/?(combat.*|journal|stats)?$/.test(location.hash);
document.addEventListener('visibilitychange', () => { if (onCombat()) keepAwake(); });
window.addEventListener('hashchange', () => { if (!onCombat()) { wake?.release(); wake = null; } });

let showSheet = false;
let showNotes = false;
// Place dans la liste, retrouvée en revenant d'une fiche ou d'un autre onglet
let place = { fight: null, y: 0 };
window.addEventListener('scroll', () => { if (document.querySelector('.fight')) place = { fight: F.fight()?.id, y: window.scrollY }; }, { passive: true });

function renderFight(app) {
  const main = screen(app, {
    tab: 'combat', title: F.fight().name, sub: ' ',
    actions: '<button class="icon-btn" id="add" aria-label="Ajouter au combat">＋</button><button class="icon-btn" id="menu" aria-label="Menu du combat">⋮</button>',
    bar: `<div class="turn-bar fight-bar"><button id="end" class="danger" aria-label="Terminer le combat" title="Terminer le combat"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M6 21V4M6 4h12l-3 4 3 4H6"/></svg></button><button id="undo" aria-label="Annuler la dernière action" title="Annuler">↶</button><a class="button" id="journal" href="#/journal" aria-label="Journal du combat" title="Journal">${icon('i-quill')}</a><button id="next" class="primary">Suivant ▶</button></div>`,
  });
  keepAwake();
  const draw = () => {
    const f = F.fight();
    const cur = F.creature(f.turn);
    app.querySelector('.topbar h1').textContent = f.name;
    app.querySelector('#sub').innerHTML = `Round <b>${f.round}</b>${cur ? ` · au tour de <b>${esc(cur.name)}</b>` : ''}`;
    app.querySelector('#undo').disabled = !F.canUndo();
    app.querySelector('#next').disabled = !f.list.length;
    const missing = f.list.filter((c) => c.init === null);
    const notes = f.notes ? `<details class="fight-notes" ${showNotes ? 'open' : ''}><summary>Notes de la rencontre</summary><p>${esc(f.notes).replace(/\n/g, '<br>')}</p></details>` : '';
    main.innerHTML = notes + (f.list.length ? `${missing.length ? `<button class="block init-miss" data-act="inits">${missing.length > 1 ? `${missing.length} initiatives` : `Initiative de ${esc(missing[0].name)}`} à compléter</button>` : ''}<ul class="fight">${f.list.map((c) => row(c, c.uid === f.turn)).join('')}</ul>`
      : '<p class="empty">Personne pour l\'instant. Ajoute des créatures avec le bouton ＋ en haut.</p>');
  };
  draw();
  if (place.fight === F.fight().id) window.scrollTo(0, place.y);
  app.querySelector('#next').addEventListener('click', () => {
    const ended = F.change(F.nextTurn);
    draw();
    if (ended.length) toast(`Fin : ${ended.join(' ; ')}`);
    main.querySelector('.fighter.turn')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  app.querySelector('#undo').addEventListener('click', () => { if (F.undo()) { draw(); toast('Dernière action annulée'); } });
  app.querySelector('#add').addEventListener('click', async () => { if (await addDialog()) draw(); });
  app.querySelector('#end').addEventListener('click', () => endDialog(app));
  app.querySelector('#menu').addEventListener('click', () => fightMenu(app));
  // la ligne d'un vaincu rétrécit : un appui de trop sur « − » ne doit pas tomber sur la créature d'en dessous
  let quiet = 0;
  main.addEventListener('click', (e) => { if (Date.now() < quiet) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'inits') { if (await editInit(F.fight().list.filter((x) => x.init === null))) draw(); return; }
    const c = F.creature(b.closest('[data-uid]').dataset.uid);
    if (b.dataset.act === 'zone') { if (await zoneDialog({ by: c.uid })) draw(); return; }
    if (b.dataset.act === 'cap') { if (await capDialog(c.uid)) draw(); return; }
    if (b.dataset.act === 'init') { if (await editInit([c])) draw(); }
    if (b.dataset.act === 'less' || b.dataset.act === 'more') { step(c, b.dataset.act === 'less' ? -1 : 1); draw(); if (F.isOut(c)) quiet = Date.now() + 700; }
    if (b.dataset.act === 'hp') { if (await hpDialog(c)) draw(); }
  });
  main.addEventListener('toggle', (e) => { if (e.target.matches('.cur-sheet')) showSheet = e.target.open; if (e.target.matches('.fight-notes')) showNotes = e.target.open; }, true);
}

function row(c, turn) {
  const m = c.kind === 'm' && monster(c.ref);
  const pct = Math.max(0, Math.min(100, (c.hp / c.max) * 100));
  const out = F.isOut(c);
  // vaincu : une seule ligne ; toucher « Vaincu » ouvre le pavé, pour le soigner
  if (out) return `<li class="fighter ${c.kind} ${turn ? 'turn' : ''} out" data-uid="${c.uid}"><div class="f-main"><span class="f-init">${c.init ?? '–'}</span><a class="f-name" href="#/combat/${c.uid}"><b>${esc(c.name)}</b></a>
    <button class="f-dead" data-act="hp" aria-label="PV de ${esc(c.name)} : vaincu">Vaincu</button></div></li>`;
  return `<li class="fighter ${c.kind} ${turn ? 'turn' : ''}" data-uid="${c.uid}">
    <div class="f-main">
      <button class="f-init ${c.init === null ? 'miss' : ''}" data-act="init" aria-label="Initiative de ${esc(c.name)} : ${c.init ?? 'à compléter'}">${c.init ?? '?'}</button>
      <div class="f-id"><a class="f-name" href="#/combat/${c.uid}"><b>${esc(c.name)}</b></a>
      <div class="f-line"><span class="f-ac" role="img" aria-label="Classe d'armure ${c.ac}"><svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2l17 6c0 17-5 28-17 36C8 36 3 25 3 8z"/></svg><b>${c.ac}</b></span>
      <button class="f-step" data-act="less" aria-label="Retirer 1 PV à ${esc(c.name)}" ${c.hp <= 0 && !c.temp ? 'disabled' : ''}>−</button>
      <button class="f-hp" data-act="hp" aria-label="PV de ${esc(c.name)} : ${c.hp} sur ${c.max}">${c.hp <= 0 ? '<b class="down">À terre</b>'
    : `<span><b>${c.hp}</b>/${c.max}</span>`}${c.temp ? `<small class="temp">+${c.temp} temp.</small>` : ''}<i class="f-bar"><i style="width:${pct}%" class="${pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''}"></i></i></button>
      <button class="f-step" data-act="more" aria-label="Rendre 1 PV à ${esc(c.name)}" ${c.hp >= c.max ? 'disabled' : ''}>+</button></div></div>
    </div>
    ${c.note ? `<p class="f-note">${esc(c.note)}</p>` : ''}
    ${condChips(c)}
    ${turn ? '<div class="turn-acts"><button data-act="cap">＋ Sort / capacité</button><button data-act="zone" aria-label="Dégâts ou soins sur plusieurs cibles">Multiple</button></div>' : ''}
    ${turn && (m || c.kind === 'pc') ? `<details class="cur-sheet" ${showSheet ? 'open' : ''}><summary>${m ? 'Actions et fiche' : 'Fiche du joueur'}</summary>${m ? statBlock(m) : playerSheet(c.ref)}</details>` : ''}
  </li>`;
}

// Dégâts faits avec − sur une créature concentrée : un seul rappel, pour le total, quand on a fini d'appuyer
const taps = new Map();
/** Retire ou rend 1 PV depuis la liste. */
function step(c, d) {
  const conc = F.change(() => (d < 0 ? F.damage(c, 1, { tap: true }) : F.heal(c, 1, { tap: true })), `pv-${c.uid}`);
  const t = taps.get(c.uid);
  clearTimeout(t?.timer);
  if (conc === 'lost') { taps.delete(c.uid); toast(`${c.name} perd sa concentration`); return; }
  const n = Math.max(0, (t?.n || 0) - d);
  if (!n || !c.conc) { taps.delete(c.uid); return; }
  taps.set(c.uid, { n, timer: setTimeout(async () => {
    taps.delete(c.uid);
    const now = F.fight() && F.creature(c.uid); // le combat a pu changer entre-temps (annulation, fin)
    if (!now?.conc || document.querySelector('dialog[open]')) return;
    await concentrationDialog(now, Math.max(10, Math.floor(n / 2)));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, 1200) });
}

/** Pavé numérique : dégâts, soins, PV temporaires ; donne aussi accès aux états. */
export async function hpDialog(c) {
  const m = c.kind === 'm' && monster(c.ref);
  const def = m ? defenses(m) : '';
  const turn = F.fight().turn;
  const auto = turn || ''; // par défaut, celui dont c'est le tour
  let n = '';
  const val = () => Number(n) || 0;
  const act = (kind) => (d) => (val() ? { kind, n: val(), by: d.querySelector('[name=by]').value, type: d.querySelector('[name=type]').value } : null);
  const r = await modal({
    title: c.name,
    body: `<p class="pad-state">${c.hp} / ${c.max} PV${c.temp ? ` <span class="temp-in">+${c.temp} temp.</span>` : ''}</p>
      <output class="pad-out">0</output>
      ${def ? `<div class="pad-def">${def}</div>` : ''}
      <div class="pad-by"><label><span>Infligé par</span><select name="by">${byOptions(F.fight(), auto)}</select></label><label><span>Type de dégâts</span><select name="type">${typeOptions()}</select></label></div>
      <div class="pad"><button type="button" class="pad-x" data-k="twice" aria-label="Multiplier par deux">×2</button><button type="button" class="pad-x" data-k="half" aria-label="Diviser par deux">½</button>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}
        <button type="button" class="pad-0" data-k="0">0</button><button type="button" data-k="del" aria-label="Effacer">⌫</button></div>`,
    buttons: [{ label: 'Dégâts', danger: true, value: act('damage') }, { label: 'Soins', value: act('heal') }, { label: 'PV temp.', value: act('temp') }, { label: '＋ État', value: { kind: 'cond' } }, { label: 'Annuler', value: null }],
    onOpen: (d) => {
      d.classList.add('pad-dlg');
      const state = d.querySelector('footer button:nth-child(4)');
      const key = (k) => {
        if (k === 'del') n = n.slice(0, -1);
        else if (k === 'half') n = String(Math.floor(val() / 2));
        else if (k === 'twice') n = String(Math.min(9999, val() * 2));
        else if (n.length < 4) n = String(Number(n + k));
        d.querySelector('.pad-out').textContent = val();
        d.toggleAttribute('data-dirty', val() > 0);
        state.disabled = val() > 0; // un nombre tapé doit d'abord être appliqué : il ne se perd pas en route
      };
      d.querySelector('.pad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) key(b.dataset.k); });
      d.addEventListener('keydown', (e) => { if (e.target.matches('select')) return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); });
    },
  });
  if (!r) return false;
  if (r.kind === 'cond') return condDialog(c);
  const conc = F.change(() => {
    if (r.kind === 'damage') return F.damage(c, r.n, { by: r.by || null, type: r.type });
    if (r.kind === 'heal') F.heal(c, r.n, r.by !== auto ? { by: r.by || null } : undefined); // sans choix de ta part, l'app devine
    else c.temp = Math.max(c.temp, r.n); // les PV temporaires ne se cumulent pas
    return null;
  });
  if (conc === 'lost') toast(`${c.name} perd sa concentration`);
  else if (conc) await concentrationDialog(c, conc);
  return true;
}

/** Rappel du jet de concentration. Pour un monstre, l'app lance le dé. */
export async function concentrationDialog(c, dc) {
  const bonus = F.conSave(c);
  let body = `<p>${esc(c.name)} se concentre sur un sort : <b>jet de sauvegarde de Constitution DD ${dc}</b>${bonus != null ? ` (bonus ${signed(bonus)})` : ''}.</p>`;
  if (c.kind === 'm') {
    const d = F.d20();
    body += `<p class="chosen">Jet : ${d} ${signed(bonus)} = <b>${d + bonus}</b> → <b>${d + bonus >= dc ? 'réussi' : 'raté'}</b></p>`;
  }
  const kept = await modal({ title: 'Concentration', body, buttons: [{ label: 'Maintenue', value: true, primary: true }, { label: 'Perdue', value: false, danger: true }] });
  if (kept === false) { F.change(() => { c.conc = false; }); toast(`${c.name} perd sa concentration`); }
}

async function fightMenu(app) {
  const r = await modal({
    title: F.fight().name, body: '<p class="hint">Que veux-tu faire ?</p>',
    buttons: [{ label: 'Renommer le combat', value: 'name' }, { label: 'Retirer les monstres vaincus', value: 'clean' }, { label: 'Terminer le combat', value: 'end', danger: true }, { label: 'Fermer', value: null }],
  });
  if (r === 'name') {
    const n = await modal({ title: 'Renommer', body: `<label class="field">Nom du combat <input name="n" value="${esc(F.fight().name)}"></label>`,
      buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', primary: true, value: (d) => d.querySelector('input').value.trim() }] });
    if (n) { F.change((f) => { f.name = n; }); renderCombat(app); }
  }
  if (r === 'clean') {
    F.change((f) => { for (const c of f.list.filter(F.isOut)) F.removeCreature(f, c.uid); });
    renderCombat(app);
  }
  if (r === 'end') await endDialog(app);
}

/** Demande confirmation, puis termine le combat. */
async function endDialog(app) {
  const xp = F.wonXp(F.fight());
  if (await confirmBox('Terminer le combat', `Les PV des joueurs seront reportés dans le groupe. Le journal restera consultable dans l'onglet Combat.${xp ? ` Monstres vaincus : ${xp.toLocaleString('fr-FR')} PX.` : ''}`, 'Terminer', true)) {
    F.endFight();
    renderCombat(app);
  }
}

/** Ajoute des monstres, un joueur ou une créature libre au combat en cours. */
async function addDialog() {
  const here = new Set(F.fight().list.map((c) => c.ref));
  const away = db().players.filter((p) => !here.has(p.id));
  const r = await modal({
    title: 'Ajouter au combat', body: '<p class="hint">Les nouveaux venus prennent leur place dans l\'ordre d\'initiative.</p>',
    buttons: [{ label: 'Monstres du bestiaire', value: 'm', primary: true }, ...away.map((p) => ({ label: `${p.name} (joueur)`, value: p })), { label: 'Créature libre (PNJ, allié…)', value: 'x' }, { label: 'Annuler', value: null }],
  });
  if (!r) return false;
  if (r === 'm') {
    const list = await pickMonsters({ here: F.fight().list.filter((c) => c.kind === 'm').map((c) => c.ref) });
    if (!list) return false;
    const opts = await monsterInits(list);
    if (!opts) return false;
    F.change((f) => { for (const [id, n] of list) F.addCreatures(f, F.fromMonster(id, n, opts(id, n), f.list)); });
    return true;
  }
  if (r === 'x') {
    const v = await modal({
      title: 'Créature libre',
      body: `<label class="field">Nom <input name="name" placeholder="Ex. : Garde du village"></label>
        <div class="base-grid"><label>CA<input type="number" inputmode="numeric" name="ac" value="10"></label><label>PV<input type="number" inputmode="numeric" name="hp" value="10"></label>
        <label>Initiative<input type="number" inputmode="numeric" name="init" placeholder="?"></label></div>`,
      buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => Object.fromEntries(new FormData(d.querySelector('form'))) }],
    });
    if (!v) return false;
    const n = (x, def) => { const i = parseInt(x, 10); return Number.isNaN(i) ? def : i; };
    F.change((f) => F.addCreatures(f, [F.fromCustom({ name: v.name.trim() || 'Créature', ac: n(v.ac, 10), hp: Math.max(1, n(v.hp, 10)), init: number(v.init) })]));
    return true;
  }
  const v = await initDialog([{ name: r.name, init: null, bonus: r.init }]);
  if (!v) return false;
  F.change((f) => F.addCreatures(f, [F.fromPlayer(r, v[0])]));
  return true;
}

/** Demande l'initiative de monstres ajoutés en cours de combat. Renvoie (id, n) → options de fromMonster, ou null si annulé. */
export async function monsterInits(list) {
  const fd = await modal({
    title: 'Initiative des monstres',
    body: `${ROLL_CHOICE}${list.some(([, n]) => n > 1) ? '<label class="radio"><input type="checkbox" name="shared" checked><span>Même initiative pour les monstres identiques</span></label>' : '<input type="hidden" name="shared" value="1">'}
      <div id="m-inits" hidden></div>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => new FormData(d.querySelector('form')) }],
    onOpen: (d) => {
      const form = d.querySelector('form');
      const add = d.querySelector('footer .primary');
      d.querySelector('footer button:not(.primary)').formNoValidate = true;
      add.disabled = true;
      form.addEventListener('change', (e) => {
        if (!['roll', 'shared'].includes(e.target.name)) return;
        add.disabled = !form.elements.roll.value;
        const box = d.querySelector('#m-inits');
        const sh = form.elements.shared;
        drawInits(box, list, sh.type === 'hidden' || sh.checked, form.elements.roll.value === 'no');
      });
    },
  });
  return fd && ((id, n) => initOptions(fd, id, n));
}
