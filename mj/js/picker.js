// Choix des monstres en plein écran : recherche, filtres rapides, quantité par ligne et panier en bas.
import { esc, askNumber, confirmBox } from '../../js/ui.js';
import { db, isFav, toggleFav, addRecent } from './store.js';
import { MONSTERS, monster, monsterFilters, statBlock, favButton } from './monsters.js';

const MAX = 50;
/** Pour chercher : sans accents ni majuscules, apostrophes et œ ramenés à une seule forme. */
export const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘ʼ´`]/g, "'").replace(/œ/g, 'oe');
/** Vrai si tous les mots cherchés sont dans le texte, dans n'importe quel ordre. */
export const matches = (text, query) => { const t = fold(text); return fold(query).split(/\s+/).every((w) => t.includes(w)); };
// Tranches de FP : chacune allume plusieurs boutons du filtre détaillé
export const QUICK = [['FP 0 à 1', ['0', '1/8', '1/4', '1/2', '1']], ['FP 2 à 4', ['2', '3', '4']], ['FP 5 à 10', ['5', '6 à 10']], ['FP 11 et +', ['11 à 16', '17 et +']]];
export const QUICK_TYPES = ['humanoid', 'undead', 'beast', 'monstrosity', 'fiend', 'dragon', 'giant'];

/**
 * Ouvre l'écran de choix. here : identifiants déjà présents (dans le combat ou la rencontre), hereLabel : titre de ce groupe.
 * Renvoie [[identifiant, nombre], …], ou null si on ferme sans ajouter.
 */
export function pickMonsters({ here = [], hereLabel = 'Dans ce combat' } = {}) {
  const cfg = monsterFilters();
  const groups = Object.fromEntries(cfg.groups.map((g) => [g.id, g]));
  const sel = Object.fromEntries(cfg.groups.map((g) => [g.id, g.one ? [g.options[0].v] : []]));
  // les types les plus courants d'abord
  const types = [...groups.type.options].sort((a, b) => (QUICK_TYPES.indexOf(a.v) + 99) % 99 - (QUICK_TYPES.indexOf(b.v) + 99) % 99);
  const cart = new Map();
  const opened = new Set();
  let query = '';
  let panel = false;

  const dlg = document.createElement('dialog');
  dlg.className = 'picker';
  dlg.setAttribute('aria-label', 'Choisir des monstres');
  dlg.innerHTML = `
    <header class="topbar"><button type="button" class="icon-btn" data-p="close" aria-label="Fermer">‹</button>
      <input type="search" name="q" placeholder="Rechercher un monstre…" aria-label="Rechercher un monstre" autocomplete="off" enterkeyhint="search">
      <button type="button" class="icon-btn" data-p="panel" aria-label="Tous les filtres et le tri" aria-expanded="false">⚙︎</button></header>
    <div class="pk-quick" role="group" aria-label="Filtres rapides">
      ${db().custom.length ? '<button type="button" class="chip" data-g="leg" data-v="own">Mes monstres</button>' : ''}${QUICK.map(([l], i) => `<button type="button" class="chip" data-quick="${i}">${l}</button>`).join('')}<i></i>
      ${types.map((o) => `<button type="button" class="chip" data-g="type" data-v="${o.v}">${esc(o.label)}</button>`).join('')}</div>
    <div class="pk-scroll"><div class="pk-panel" hidden>
      ${cfg.groups.map((g) => `<h4>${esc(g.label)}</h4><div class="chips">${g.options.map((o) => `<button type="button" class="chip" data-g="${g.id}" data-v="${esc(o.v)}">${esc(o.label)}</button>`).join('')}</div>`).join('')}
      <div class="row two pk-panel-btns"><button type="button" data-p="reset">Réinitialiser</button><button type="button" class="primary" data-p="panel"></button></div></div>
      <div class="pk-list"></div></div>
    <footer><p class="pk-cart" aria-live="polite"></p><button type="button" class="primary" data-p="add"></button></footer>`;
  const $ = (s) => dlg.querySelector(s);

  const filtered = () => cfg.groups.some((g) => !g.one && sel[g.id].length);
  const results = () => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return MONSTERS.filter((m) => {
      const t = words.length ? fold(cfg.text(m)) : '';
      return words.every((w) => t.includes(w)) && cfg.groups.every((g) => g.one || !sel[g.id].length || g.test(m, sel[g.id]));
    }).sort(cfg.sorts[sel.sort[0]]);
  };
  const row = (m) => {
    const n = cart.get(m.id) || 0;
    const open = opened.has(m.id);
    return `<div class="pk-row ${n ? 'on' : ''}" data-id="${m.id}">
      <button type="button" class="pk-name" data-p="open" aria-expanded="${open}">${cfg.row(m).replace('</span>', `${isFav(m.id) ? ' <b class="fav" aria-label="favori">★</b>' : ''}</span>`)}</button>
      <span class="pk-qty"><button type="button" data-p="less" aria-label="Un ${esc(m.fr)} de moins">−</button><button type="button" class="pk-n" data-p="num" aria-label="Nombre de ${esc(m.fr)}">${n}</button><button type="button" data-p="more" aria-label="Un ${esc(m.fr)} de plus">+</button></span>
      <div class="pk-det" ${open ? '' : 'hidden'}>${open ? favButton(m.id) + statBlock(m) : ''}</div></div>`;
  };
  const section = (title, list) => (list.length ? `<h4 class="pk-sec">${esc(title)}</h4>${list.map(row).join('')}` : '');

  const drawList = () => {
    const list = results();
    const label = `${list.length} monstre${list.length > 1 ? 's' : ''}`;
    let html = '';
    if (!query.trim() && !filtered()) {
      // raccourcis : un monstre n'apparaît que dans le premier groupe qui le contient
      const seen = new Set();
      const take = (ids) => [...new Set(ids)].filter((id) => monster(id) && !seen.has(id) && seen.add(id)).map(monster);
      html = section(hereLabel, take(here)) + section('Favoris', take(db().favs).sort((a, b) => a.fr.localeCompare(b.fr, 'fr'))) + section('Récents', take(db().recent));
    }
    $('.pk-list').innerHTML = html + (list.length ? section(html ? `Tous (${label})` : label, list) : '<p class="empty">Aucun monstre ne correspond.</p>');
    $('.pk-list').hidden = panel;
    $('.pk-panel').hidden = !panel;
    $('.pk-panel [data-p=panel]').textContent = `Voir ${label}`;
    $('.topbar [data-p=panel]').setAttribute('aria-expanded', panel);
    $('.topbar [data-p=panel]').classList.toggle('on', panel || filtered());
    for (const b of dlg.querySelectorAll('[data-g]')) mark(b, sel[b.dataset.g].includes(b.dataset.v));
    for (const b of dlg.querySelectorAll('[data-quick]')) mark(b, QUICK[b.dataset.quick][1].every((v) => sel.cr.includes(v)));
  };
  const mark = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
  const drawCart = () => {
    const total = [...cart.values()].reduce((a, b) => a + b, 0);
    $('.pk-cart').innerHTML = total ? [...cart].map(([id, n]) => `<b>${n}</b> × ${esc(monster(id).fr)}`).join(', ') : '<span class="hint">Touche + pour choisir</span>';
    $('[data-p=add]').textContent = total ? `Ajouter (${total})` : 'Ajouter';
    $('[data-p=add]').disabled = !total;
  };
  const setQty = (id, n) => {
    const v = Math.max(0, Math.min(MAX, n));
    if (v) cart.set(id, v); else cart.delete(id);
    // le même monstre peut être dans un raccourci et dans la liste
    for (const r of dlg.querySelectorAll(`.pk-row[data-id="${id}"]`)) { r.classList.toggle('on', v > 0); r.querySelector('.pk-n').textContent = v; }
    drawCart();
  };

  return new Promise((resolve) => {
    let result = null;
    const quit = async () => {
      if (cart.size && !await confirmBox('Fermer sans ajouter', 'Les monstres choisis ne seront pas ajoutés.', 'Fermer', true)) return;
      dlg.close();
    };
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    dlg.addEventListener('cancel', (e) => { if (e.target === dlg && cart.size) { e.preventDefault(); quit(); } });
    $('[name=q]').addEventListener('input', (e) => { query = e.target.value; panel = false; drawList(); $('.pk-scroll').scrollTop = 0; });
    $('[name=q]').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); }); // referme le clavier
    dlg.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.g || b.dataset.quick) {
        if (b.dataset.quick) {
          const vals = QUICK[b.dataset.quick][1];
          const on = vals.every((v) => sel.cr.includes(v));
          sel.cr = on ? sel.cr.filter((v) => !vals.includes(v)) : [...new Set([...sel.cr, ...vals])];
        } else {
          const { g, v } = b.dataset;
          if (groups[g].one) sel[g] = [v];
          else sel[g] = sel[g].includes(v) ? sel[g].filter((x) => x !== v) : [...sel[g], v];
        }
        drawList();
        if (!panel) $('.pk-scroll').scrollTop = 0;
        return;
      }
      const r = b.closest('.pk-row');
      const id = r?.dataset.id;
      if (b.dataset.fav) {
        toggleFav(b.dataset.fav);
        const top = r.getBoundingClientRect().top;
        const before = [...dlg.querySelectorAll(`.pk-row[data-id="${id}"]`)];
        const inList = r === before[before.length - 1];
        drawList();
        // les groupes changent de taille : la fiche ouverte reste sous le doigt
        const same = dlg.querySelectorAll(`.pk-row[data-id="${id}"]`);
        const now = same[inList ? same.length - 1 : 0];
        $('.pk-scroll').scrollTop += now.getBoundingClientRect().top - top;
        return;
      }
      switch (b.dataset.p) {
        case 'more': setQty(id, (cart.get(id) || 0) + 1); break;
        case 'less': setQty(id, (cart.get(id) || 0) - 1); break;
        case 'num': { const n = await askNumber(monster(id).fr, `Combien ? (${MAX} au maximum)`, cart.get(id) || 1); if (n !== null) setQty(id, n); break; }
        case 'open': {
          const det = r.querySelector('.pk-det');
          det.hidden = !det.hidden;
          if (!det.hidden) { opened.add(id); det.innerHTML = favButton(id) + statBlock(monster(id)); } else opened.delete(id);
          b.setAttribute('aria-expanded', !det.hidden);
          break;
        }
        case 'panel': panel = !panel; drawList(); $('.pk-scroll').scrollTop = 0; break;
        case 'reset': for (const g of cfg.groups) sel[g.id] = g.one ? [g.options[0].v] : []; drawList(); break;
        case 'close': quit(); break;
        case 'add': result = [...cart]; addRecent([...cart.keys()]); dlg.close(); break;
        default:
      }
    });
    document.body.append(dlg);
    drawList();
    drawCart();
    dlg.showModal(); // le bouton « Fermer » prend le focus : le clavier reste fermé
  });
}
