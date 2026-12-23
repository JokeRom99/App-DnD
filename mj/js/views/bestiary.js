// Onglet Bestiaire : tous les monstres (SRD et personnalisés), avec recherche et filtres.
import { mountFilters } from '../../../js/filters.js';
import { esc, modal, toast } from '../../../js/ui.js';
import { db, saveEncounter, newId, toggleFav, addRecent } from '../store.js';
import * as F from '../fight.js';
import { monster, monsterFilters, statBlock, favButton } from '../monsters.js';
import { matches } from '../picker.js';
import { screen, gear } from '../nav.js';
import { monsterInits } from './combat.js';
import { addMonster } from './encounter.js';

export function renderBestiary(app) {
  const main = screen(app, { tab: 'bestiaire', title: 'Bestiaire', actions: gear });
  main.innerHTML = '<a class="button block new-mon" href="#/monstre/nouveau">＋ Créer un monstre</a><section class="card bestiary"></section>';
  const host = main.lastElementChild;
  // la liste commune aux deux applis cherche la saisie telle quelle : on la lui rend quand tous ses mots sont trouvés
  const plain = monsterFilters().text;
  const text = (m) => { const q = host.querySelector('[name=q]').value; return matches(plain(m), q) ? q : ''; };
  mountFilters(host, monsterFilters({ text, readOnly: true, detail: (m) => `${favButton(m.id)}${statBlock(m)}<button type="button" class="block" data-use="${m.id}">＋ Ajouter à une rencontre</button>
    ${m.own ? `<a class="button block" href="#/monstre/${m.id}">Modifier ou supprimer</a>` : ''}<a class="button block" href="#/monstre/${m.id}/copie">Créer une variante</a>` }));
  host.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fav]');
    if (f) { toggleFav(f.dataset.fav); f.outerHTML = favButton(f.dataset.fav); return; }
    const b = e.target.closest('[data-use]');
    if (b) useMonster(b.dataset.use);
  });
}

export async function useMonster(id) {
  const m = monster(id);
  const live = F.fight();
  const r = await modal({
    title: m.fr,
    body: `<label class="field">Nombre <input type="number" inputmode="numeric" name="n" value="1" min="1" max="50"></label>
      <label class="field">Où l'ajouter ? <select name="to">${live ? `<option value="fight">Combat en cours : ${esc(live.name)}</option>` : ''}
        ${db().encounters.map((x) => `<option value="${x.id}">${esc(x.name || 'Sans nom')}</option>`).join('')}<option value="new">Nouvelle rencontre</option></select></label>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Ajouter', primary: true, value: (d) => ({ n: Number(d.querySelector('[name=n]').value), to: d.querySelector('[name=to]').value }) }],
  });
  if (!r) return;
  const n = Math.max(1, Math.min(50, Math.floor(r.n) || 1));
  if (r.to === 'fight') {
    const o = await monsterInits([[id, n]]);
    if (!o) return;
    F.change((f) => F.addCreatures(f, F.fromMonster(id, n, o(id, n), f.list)));
  } else {
    const enc = db().encounters.find((x) => x.id === r.to) || { id: newId(), name: '', monsters: [], notes: '' };
    addMonster(enc, id, n);
    saveEncounter(enc);
  }
  addRecent([id]);
  toast(`${n} × ${m.fr} ajouté${n > 1 ? 's' : ''}`);
}
