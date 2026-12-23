// Préparation d'une rencontre : nom, monstres et leur nombre, notes.
import { esc, toast } from '../../../js/ui.js';
import { crText } from '../../../js/rules.js';
import { getEncounter, saveEncounter } from '../store.js';
import { monster, statBlock } from '../monsters.js';
import { screen } from '../nav.js';
import { pickMonsters } from '../picker.js';

export function addMonster(enc, id, n = 1) {
  const x = enc.monsters.find((k) => k.id === id);
  if (x) x.n += n; else enc.monsters.push({ id, n });
}

export function renderEncounter(app, id) {
  const enc = getEncounter(id);
  if (!enc) { location.hash = '#/combat'; return; }
  const main = screen(app, { tab: 'combat', title: 'Préparer une rencontre', back: '#/combat' });
  const draw = () => {
    main.innerHTML = `
      <label class="field">Nom de la rencontre <input name="name" value="${esc(enc.name)}" placeholder="Ex. : Embuscade sur la route"></label>
      <section class="card"><h3>Monstres</h3>
        ${enc.monsters.map((x, i) => { const m = monster(x.id);
    return `<div class="enc-row"><details class="rule"><summary>${esc(m?.fr || x.id)}<br><small>${m ? `FP ${crText(m.cr)} · CA ${m.ac} · ${m.hp} PV` : 'inconnu'}</small></summary>${m ? statBlock(m) : ''}</details>
          <span class="stepper"><button data-i="${i}" data-d="-1" aria-label="Un de moins">−</button><b>${x.n}</b><button data-i="${i}" data-d="1" aria-label="Un de plus">+</button></span></div>`; }).join('')
      || '<p class="empty">Aucun monstre.</p>'}
        <button class="block" id="add">＋ Ajouter des monstres</button></section>
      <label class="field">Notes <textarea name="notes" rows="4" placeholder="Terrain, tactique, trésor…">${esc(enc.notes)}</textarea></label>
      <a class="button primary block" href="#/lancer/${enc.id}">Lancer le combat</a>
      <a class="button block" href="#/combat">Garder pour plus tard</a>`;
  };
  draw();
  main.addEventListener('input', (e) => { if (e.target.name in enc) { enc[e.target.name] = e.target.value; saveEncounter(enc); } });
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'add') {
      const list = await pickMonsters({ here: enc.monsters.map((x) => x.id), hereLabel: 'Dans cette rencontre' });
      if (!list) return;
      for (const [m, n] of list) addMonster(enc, m, n);
      const total = list.reduce((a, [, n]) => a + n, 0);
      toast(`${total} monstre${total > 1 ? 's' : ''} ajouté${total > 1 ? 's' : ''}`);
    } else if (b.dataset.d) {
      const x = enc.monsters[b.dataset.i];
      x.n = Math.min(50, x.n + Number(b.dataset.d));
      if (x.n <= 0) enc.monsters.splice(b.dataset.i, 1);
    } else return;
    saveEncounter(enc);
    draw();
  });
}
