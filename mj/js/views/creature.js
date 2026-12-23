// Une créature du combat : PV, états, concentration, initiative et fiche complète.
import { DB, nm } from '../../../js/data.js';
import { esc, paragraphs, toast, modal, askNumber, confirmBox } from '../../../js/ui.js';
import { icon } from '../../../js/art.js';
import * as F from '../fight.js';
import { monster, statBlock } from '../monsters.js';
import { screen } from '../nav.js';
import { hpDialog, editInit } from './combat.js';
import { playerSheet } from './group.js';

/** États en cours, en petites étiquettes. */
export function condChips(c) {
  if (!c.conds.length && !c.conc) return '';
  return `<div class="f-conds">${c.conc ? '<span class="ctag conc">Concentration</span>' : ''}${c.conds.map((k) => `<span class="ctag">${esc(k.name)}${k.rounds ? ` · ${k.rounds} rd` : ''}</span>`).join('')}</div>`;
}

const ROUNDS = [[0, 'Sans durée'], [1, '1 round'], [2, '2 rounds'], [3, '3 rounds'], [4, '4 rounds'], [5, '5 rounds'], [10, '10 rounds (1 min)']];

/** États que le monstre ne peut pas subir. */
const immunities = (c) => (c.kind === 'm' && monster(c.ref)?.ci) || [];

/** Pose ou retire des états. Renvoie vrai si quelque chose a changé. */
export async function condDialog(c) {
  const immune = immunities(c);
  const r = await modal({
    title: `États de ${c.name}`,
    body: `<div class="chips">
        <label class="chip"><input type="checkbox" name="conc" ${c.conc ? 'checked' : ''}>Concentration</label>
        ${DB.conditions.map((x) => { const on = c.conds.find((k) => k.id === x.id);
    return `<label class="chip ${immune.includes(x.id) ? 'off' : ''}"><input type="checkbox" name="c" value="${x.id}" ${on ? 'checked' : immune.includes(x.id) ? 'disabled' : ''}>${esc(nm(x))}${immune.includes(x.id) ? ' <small>immunisé</small>' : ''}</label>`; }).join('')}
        ${c.conds.map((k, i) => (k.id ? '' : `<label class="chip"><input type="checkbox" name="o" value="${i}" checked>${esc(k.name)}</label>`)).join('')}</div>
      ${immune.length ? `<p class="hint">En gris : ${esc(c.name)} y est immunisé.</p>` : ''}
      <label class="field cond-other">Autre effet <input name="other" placeholder="Ex. : béni, ralenti, marqué…"></label>
      <h4>Durée</h4><div class="cond-durs"></div>
      <p class="hint">Le décompte se fait à la fin du tour de ${esc(c.name)}.</p>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', primary: true, value: (d) => {
      const fd = new FormData(d.querySelector('form'));
      const rounds = Object.fromEntries([...d.querySelectorAll('.cond-durs select')].map((s) => [s.name, Number(s.value)]));
      return { ids: fd.getAll('c'), own: fd.getAll('o').map(Number), conc: fd.has('conc'), other: fd.get('other').trim(), rounds };
    } }],
    onOpen: (d) => {
      d.classList.remove('with-input');
      // une durée par état allumé ; ce qui est déjà choisi est gardé quand la liste change
      const box = d.querySelector('.cond-durs');
      const picked = {};
      const line = (key, name, now) => {
        const v = picked[key] ?? now ?? 0;
        const list = ROUNDS.some(([r]) => r === v) ? ROUNDS : [...ROUNDS, [v, `encore ${v} rounds`]].sort((a, b) => a[0] - b[0]);
        return `<label class="cond-dur"><span>${esc(name)}</span><select name="${key}">${list.map(([r, l]) => `<option value="${r}" ${r === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
      };
      const draw = () => {
        for (const s of box.querySelectorAll('select')) picked[s.name] = Number(s.value);
        const other = d.querySelector('[name=other]').value.trim();
        box.innerHTML = [...d.querySelectorAll('[name=c]:checked')].map((x) => line(x.value, nm(DB.conditionById[x.value]), c.conds.find((k) => k.id === x.value)?.rounds)).join('')
          + [...d.querySelectorAll('[name=o]:checked')].map((x) => line(`o${x.value}`, c.conds[x.value].name, c.conds[x.value].rounds)).join('')
          + (other ? line('other', other) : '') || '<p class="hint">Choisis un état pour régler sa durée.</p>';
      };
      draw();
      d.addEventListener('input', (e) => { if (['c', 'o', 'other'].includes(e.target.name)) draw(); });
    },
  });
  if (!r) return false;
  const lost = F.change((f) => {
    let broken = null;
    c.conc = r.conc;
    c.conds = c.conds.filter((k, i) => {
      const n = r.rounds[k.id || `o${i}`];
      if (!(k.id ? r.ids.includes(k.id) : r.own.includes(i))) return false;
      if (n !== (k.rounds || 0)) F.setRounds(f, c, k, n);
      return true;
    });
    for (const id of r.ids) {
      if (c.conds.some((k) => k.id === id)) continue;
      broken = F.addCond(f, c, { id, name: nm(DB.conditionById[id]), rounds: r.rounds[id] }) || broken;
    }
    if (r.other) F.addCond(f, c, { name: r.other, rounds: r.rounds.other });
    return broken;
  });
  if (lost) toast(`${c.name} perd sa concentration`);
  return true;
}

export function renderCreature(app, uid) {
  const c = F.creature(uid);
  if (!c) { location.hash = '#/combat'; return; }
  const main = screen(app, { tab: 'combat', title: c.name, back: '#/combat' });
  const m = c.kind === 'm' && monster(c.ref);
  const draw = () => {
    main.innerHTML = `
      <section class="card">
        <p class="hp-value"><b>${c.hp}</b> / ${c.max} PV${c.temp ? ` <span class="temp-in">+${c.temp} temp.</span>` : ''} · CA ${c.ac}</p>
        <div class="row two"><button data-act="hp" class="primary">Dégâts / soins</button><button data-act="init">Initiative : ${c.init ?? 'à compléter'}</button></div>
      </section>
      <section class="card"><h3>États</h3>
        ${c.conc ? '<p><b>Concentration</b> <button class="link" data-act="unconc">retirer</button></p>' : ''}
        ${c.conds.map((k, i) => `<details class="rule"><summary>${esc(k.name)}${k.rounds ? ` <small>encore ${k.rounds} round${k.rounds > 1 ? 's' : ''}</small>` : ''}</summary>
          ${k.id ? paragraphs(DB.conditionById[k.id].desc) : ''}<button data-act="uncond" data-i="${i}">Retirer</button></details>`).join('')}
        ${c.conds.length || c.conc ? '' : '<p class="hint">Aucun état.</p>'}
        ${immunities(c).length ? `<div class="immune"><b>Immunisé :</b> ${immunities(c).map((k) => DB.conditionById[k]).filter(Boolean).map((x) => `<span class="ctag">${esc(nm(x))}</span>`).join(' ')}</div>` : ''}
        <button class="block" data-act="cond">${icon('i-flame')}Changer les états</button></section>
      <section class="card"><label class="field">Note <input name="note" value="${esc(c.note)}" placeholder="Ex. : porte la clé, vise le mage…" maxlength="80"></label>
        <div class="row"><button data-act="rename">Renommer</button><button data-act="max">PV max</button><button data-act="ac">CA</button><button class="danger" data-act="del">Retirer</button></div></section>
      ${m ? `<section class="card"><h3>${esc(m.fr)}</h3>${statBlock(m)}</section>` : c.kind === 'pc' ? `<section class="card">${playerSheet(c.ref)}</section>` : ''}`;
  };
  draw();
  main.addEventListener('change', (e) => { if (e.target.name === 'note') F.change(() => { c.note = e.target.value.trim(); }); });
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'hp') await hpDialog(c);
    if (act === 'cond') await condDialog(c);
    if (act === 'unconc') F.change(() => { c.conc = false; });
    if (act === 'uncond') F.change(() => { c.conds.splice(Number(b.dataset.i), 1); });
    if (act === 'init') await editInit([c]);
    if (act === 'ac') { const n = await askNumber(c.name, "Classe d'armure :", c.ac); if (n !== null) F.change(() => { c.ac = n; }); }
    if (act === 'max') { const n = await askNumber(c.name, 'PV maximum :', c.max); if (n > 0) F.change(() => { c.max = n; c.hp = Math.min(c.hp, n); }); }
    if (act === 'rename') {
      const n = await modal({ title: 'Renommer', body: `<label class="field">Nom <input name="n" value="${esc(c.name)}"></label>`,
        buttons: [{ label: 'Annuler', value: null }, { label: 'Valider', primary: true, value: (d) => d.querySelector('input').value.trim() }] });
      if (n) { F.change(() => { c.name = n; }); app.querySelector('.topbar h1').textContent = n; }
    }
    if (act === 'del') {
      if (await confirmBox('Retirer', `Retirer ${c.name} du combat ?`, 'Retirer', true)) { F.change((f) => F.removeCreature(f, uid)); location.hash = '#/combat'; }
      return;
    }
    draw();
  });
}
