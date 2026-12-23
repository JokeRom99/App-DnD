// Onglet Combat : rencontres préparées, lancement, puis suivi du combat en cours.
import { mountFilters } from '../../../js/filters.js';
import { icon } from '../../../js/art.js';
import { esc, signed, toast, modal, confirmBox, askNumber } from '../../../js/ui.js';
import { db, getEncounter, saveEncounter, removeEncounter, newId } from '../store.js';
import * as F from '../fight.js';
import { monster, monsterFilters, statBlock, defenses } from '../monsters.js';
import { screen, gear } from '../nav.js';
import { condChips, condDialog } from './creature.js';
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
  main.innerHTML = `<form>
    <section class="card"><h3>Initiative des joueurs</h3>
      ${players.map((p) => `<div class="init-row"><label><input type="checkbox" name="on" value="${esc(p.id)}" checked><span>${esc(p.name)} <small>bonus ${signed(p.init)}</small></span></label>
        <input type="number" inputmode="numeric" name="i-${esc(p.id)}" placeholder="Jet" aria-label="Initiative de ${esc(p.name)}"></div>`).join('')
        || '<p class="empty">Aucun joueur dans le groupe : tu pourras en ajouter depuis l\'onglet Groupe.</p>'}
      ${players.length ? '<p class="hint">Note le total annoncé par chaque joueur, bonus compris. Une case vide est tirée au sort par l\'app.</p>' : ''}
    </section>
    <section class="card"><h3>Monstres</h3>
      <p>${enc ? esc(encounterText(enc)) || 'Aucun.' : 'Tu les ajouteras pendant le combat avec le bouton ＋.'}</p>
      <label class="radio"><input type="checkbox" name="shared" checked><span>Même initiative pour les monstres identiques</span></label>
      <label class="radio"><input type="checkbox" name="rollhp"><span>Tirer les PV aux dés <small>(sinon la moyenne)</small></span></label>
      ${enc?.notes ? `<p class="chosen">${esc(enc.notes).replace(/\n/g, '<br>')}</p>` : ''}
    </section>
    <button class="primary block">${icon('i-sword')}Lancer le combat</button></form>`;
  main.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const on = fd.getAll('on');
    const list = players.filter((p) => on.includes(p.id)).map((p) => {
      const v = parseInt(fd.get(`i-${p.id}`), 10);
      return F.fromPlayer(p, Number.isNaN(v) ? F.d20() + p.init : v);
    });
    for (const x of enc?.monsters || []) list.push(...F.fromMonster(x.id, x.n, { rollHp: fd.has('rollhp'), shared: fd.has('shared') }));
    F.startFight(enc?.name || 'Combat', list);
    location.hash = '#/combat';
  });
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
const onCombat = () => F.fight() && /^#?\/?(combat.*)?$/.test(location.hash);
document.addEventListener('visibilitychange', () => { if (onCombat()) keepAwake(); });
window.addEventListener('hashchange', () => { if (!onCombat()) { wake?.release(); wake = null; } });

let showSheet = false;

function renderFight(app) {
  const main = screen(app, {
    tab: 'combat', title: F.fight().name, sub: ' ',
    actions: '<button class="icon-btn" id="add" aria-label="Ajouter au combat">＋</button><button class="icon-btn" id="menu" aria-label="Menu du combat">⋮</button>',
    bar: `<div class="turn-bar"><button id="undo" aria-label="Annuler la dernière action">↶ Annuler</button><button id="next" class="primary">Suivant ▶</button></div>`,
  });
  keepAwake();
  const draw = () => {
    const f = F.fight();
    const cur = F.creature(f.turn);
    app.querySelector('.topbar h1').textContent = f.name;
    app.querySelector('#sub').innerHTML = `Round <b>${f.round}</b>${cur ? ` · au tour de <b>${esc(cur.name)}</b>` : ''}`;
    app.querySelector('#undo').disabled = !F.canUndo();
    app.querySelector('#next').disabled = !f.list.length;
    main.innerHTML = f.list.length ? `<ul class="fight">${f.list.map((c) => row(c, c.uid === f.turn)).join('')}</ul>`
      : '<p class="empty">Personne pour l\'instant. Ajoute des créatures avec le bouton ＋ en haut.</p>';
  };
  draw();
  app.querySelector('#next').addEventListener('click', () => {
    const ended = F.change(F.nextTurn);
    draw();
    if (ended.length) toast(`Fin : ${ended.join(' ; ')}`);
    main.querySelector('.fighter.turn')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  app.querySelector('#undo').addEventListener('click', () => { if (F.undo()) { draw(); toast('Dernière action annulée'); } });
  app.querySelector('#add').addEventListener('click', async () => { if (await addDialog()) draw(); });
  app.querySelector('#menu').addEventListener('click', () => fightMenu(app));
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const c = F.creature(b.closest('[data-uid]').dataset.uid);
    if (b.dataset.act === 'hp') { if (await hpDialog(c)) draw(); }
    if (b.dataset.act === 'cond') { if (await condDialog(c)) draw(); }
  });
  main.addEventListener('toggle', (e) => { if (e.target.matches('.cur-sheet')) showSheet = e.target.open; }, true);
}

function row(c, turn) {
  const m = c.kind === 'm' && monster(c.ref);
  const pct = Math.max(0, Math.min(100, (c.hp / c.max) * 100));
  const out = F.isOut(c);
  return `<li class="fighter ${c.kind} ${turn ? 'turn' : ''} ${out ? 'out' : ''}" data-uid="${c.uid}">
    <div class="f-main">
      <span class="f-init" aria-label="Initiative ${c.init}">${c.init}</span>
      <a class="f-name" href="#/combat/${c.uid}"><b>${esc(c.name)}</b><small>CA ${c.ac}${c.note ? ` · ${esc(c.note)}` : ''}</small></a>
      <button class="f-cond" data-act="cond" aria-label="Ajouter un état à ${esc(c.name)}">＋ état</button>
      <button class="f-hp" data-act="hp" aria-label="PV de ${esc(c.name)} : ${c.hp} sur ${c.max}">${out ? '<b>Vaincu</b>' : c.hp <= 0 ? '<b class="down">À terre</b>'
    : `<span><b>${c.hp}</b>/${c.max}</span>`}${c.temp ? `<small class="temp">+${c.temp}</small>` : ''}<i class="f-bar"><i style="width:${pct}%" class="${pct <= 25 ? 'low' : pct <= 50 ? 'mid' : ''}"></i></i></button>
    </div>
    ${condChips(c)}
    ${turn && (m || c.kind === 'pc') ? `<details class="cur-sheet" ${showSheet ? 'open' : ''}><summary>${m ? 'Actions et fiche' : 'Fiche du joueur'}</summary>${m ? statBlock(m) : playerSheet(c.ref)}</details>` : ''}
  </li>`;
}

/** Pavé numérique : dégâts, soins, PV temporaires. */
export async function hpDialog(c) {
  const m = c.kind === 'm' && monster(c.ref);
  const def = m ? defenses(m) : '';
  let n = '';
  const val = () => Number(n) || 0;
  const act = (kind) => () => (val() ? { kind, n: val() } : null);
  const r = await modal({
    title: c.name,
    body: `<p class="pad-state">${c.hp} / ${c.max} PV${c.temp ? ` <span class="temp-in">+${c.temp} temp.</span>` : ''}</p>
      <output class="pad-out">0</output>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}
        <button type="button" data-k="half" aria-label="Diviser par deux">½</button><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Effacer">⌫</button></div>
      ${def ? `<p class="hint pad-def">${def}</p>` : ''}`,
    buttons: [{ label: 'Dégâts', danger: true, value: act('damage') }, { label: 'Soins', value: act('heal') }, { label: 'PV temporaires', value: act('temp') }, { label: 'Annuler', value: null }],
    onOpen: (d) => {
      d.classList.add('pad-dlg');
      const key = (k) => {
        if (k === 'del') n = n.slice(0, -1);
        else if (k === 'half') n = String(Math.floor(val() / 2));
        else if (n.length < 4) n = String(Number(n + k));
        d.querySelector('.pad-out').textContent = val();
      };
      d.querySelector('.pad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) key(b.dataset.k); });
      d.addEventListener('keydown', (e) => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); });
    },
  });
  if (!r) return false;
  const conc = F.change(() => {
    if (r.kind === 'damage') return F.damage(c, r.n);
    if (r.kind === 'heal') F.heal(c, r.n);
    else c.temp = Math.max(c.temp, r.n); // les PV temporaires ne se cumulent pas
    return null;
  });
  if (conc === 'lost') toast(`${c.name} perd sa concentration`);
  else if (conc) await concentrationDialog(c, conc);
  return true;
}

/** Rappel du jet de concentration. Pour un monstre, l'app lance le dé. */
async function concentrationDialog(c, dc) {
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
  if (r === 'end') {
    const xp = F.fight().list.filter((c) => c.kind === 'm' && F.isOut(c)).reduce((n, c) => n + (monster(c.ref)?.xp || 0), 0);
    if (await confirmBox('Terminer le combat', `Le suivi sera effacé et les PV des joueurs reportés dans le groupe.${xp ? ` Monstres vaincus : ${xp.toLocaleString('fr-FR')} PX.` : ''}`, 'Terminer', true)) {
      F.endFight();
      renderCombat(app);
    }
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
    const ids = await pickMonsters('Ajouter');
    if (!ids?.length) return false;
    const list = [];
    for (const id of ids) {
      const n = ids.length > 1 ? 1 : await askNumber(monster(id).fr, 'Combien en ajouter ?', 1);
      if (n > 0) list.push([id, Math.min(n, 50)]);
    }
    if (!list.length) return false;
    F.change((f) => { for (const [id, n] of list) F.addCreatures(f, F.fromMonster(id, n, {}, f.list)); });
    return true;
  }
  if (r === 'x') {
    const v = await modal({
      title: 'Créature libre',
      body: `<label class="field">Nom <input name="name" placeholder="Ex. : Garde du village"></label>
        <div class="base-grid"><label>CA<input type="number" inputmode="numeric" name="ac" value="10"></label><label>PV<input type="number" inputmode="numeric" name="hp" value="10"></label>
        <label>Initiative<input type="number" inputmode="numeric" name="init" placeholder="dé"></label></div>`,
      buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => Object.fromEntries(new FormData(d.querySelector('form'))) }],
    });
    if (!v) return false;
    const n = (x, def) => { const i = parseInt(x, 10); return Number.isNaN(i) ? def : i; };
    F.change((f) => F.addCreatures(f, [F.fromCustom({ name: v.name.trim() || 'Créature', ac: n(v.ac, 10), hp: Math.max(1, n(v.hp, 10)), init: n(v.init, F.d20()) })]));
    return true;
  }
  const init = await askNumber(r.name, `Initiative (total, bonus ${signed(r.init)} compris) :`);
  if (init === null) return false;
  F.change((f) => F.addCreatures(f, [F.fromPlayer(r, init)]));
  return true;
}

/** Choix de monstres dans le bestiaire filtrable. Renvoie leurs identifiants. */
export function pickMonsters(label) {
  let ctl;
  return modal({
    title: 'Monstres', body: '<div class="filtered"></div>',
    buttons: [{ label: 'Annuler', value: null }, { label, primary: true, value: () => ctl.picked() }],
    onOpen: (d) => { ctl = mountFilters(d.querySelector('.filtered'), monsterFilters()); },
  });
}
