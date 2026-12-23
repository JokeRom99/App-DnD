// Choix de capacités (traits, actions, réactions, actions légendaires) parmi celles de tous les monstres.
import { esc } from '../../js/ui.js';
import { MONSTERS, TYPES, CR_TESTS } from './monsters.js';
import { QUICK, QUICK_TYPES, fold } from './picker.js';
import { adapt } from './adapt.js';

// Genres de capacités, pour les filtres rapides. Chaque test reçoit (nom, texte).
const SAVE = ['Jet de sauvegarde', (n, t) => /jets? de sauvegarde[^.]* DD/.test(t)];
const KINDS = {
  tr: [['Sorts', (n, t) => /^Sorts/.test(n)], ['Résistance', (n, t) => /résistan|immunis|régénér|avantagée? aux jets de sauvegarde|reconstitution/i.test(n + t)],
    ['Attaque', (n, t) => /jets? d'attaque|dégâts/.test(t)], ['Déplacement', (n, t) => /se déplace|parcourir|saut|franchi|creus|vole/i.test(t)],
    ['Sens', (n, t) => /Perception|odorat|ouïe|vision/i.test(t)], ['Eau', (n, t) => /respirer|sous l'eau/.test(t)]],
  act: [['Corps à corps', (n, t) => /^Attaque[^:]*corps à corps/.test(t)], ['À distance', (n, t) => /^Attaque[^:]*à distance/.test(t)], ['Attaques multiples', (n) => /^Attaques multiples/.test(n)],
    SAVE, ['Souffle', (n) => /souffle/i.test(n)], ['Recharge', (n) => /recharge|\/jour/i.test(n)]],
  rea: [],
  leg: [['Attaque', (n, t) => /attaque|dégâts/i.test(n + t)], SAVE, ['Déplacement', (n, t) => /déplace|téléport|vole/i.test(n + t)]],
};
// États infligés, repérés dans le texte
const STATES = [['À terre', /à terre/], ['Agrippé', /agrippée?/], ['Empoisonné', /empoisonnée?/], ['Paralysé', /paralysée?/], ['Effrayé', /effrayée?/], ['Charmé', /charmée?/], ['Entravé', /entravée?/]];

/**
 * list : 'tr', 'act', 'rea' ou 'leg' ; title : titre de la catégorie ; to : le monstre en cours de création ; have : noms déjà sur sa fiche.
 * Renvoie [[nom, texte], …], ou null si on ferme sans rien choisir.
 */
export function pickCaps({ list, title, to, have = [] }) {
  const all = MONSTERS.flatMap((m) => (m[list] || []).map((cap, i) => ({ key: `${m.id}/${i}`, m, cap, new: adapt(cap, m, to) })));
  const kinds = [...KINDS[list], ...(list === 'act' ? STATES.map(([l, re]) => [l, (n, t) => re.test(t)]) : [])];
  const types = Object.entries(TYPES).filter(([v]) => all.some((x) => x.m.type === v)).sort(([a], [b]) => (QUICK_TYPES.indexOf(a) + 99) % 99 - (QUICK_TYPES.indexOf(b) + 99) % 99);
  const sel = { kind: new Set(), cr: new Set(), type: new Set() };
  const chosen = new Map(); // première capacité du groupe → groupe
  const opened = new Set();
  let query = '';
  let fit = true;

  const dlg = document.createElement('dialog');
  dlg.className = 'picker caps-dlg';
  dlg.setAttribute('aria-label', `Choisir : ${title}`);
  const chips = (g, l) => l.map(([v, label]) => `<button type="button" class="chip" data-g="${g}" data-v="${v}" aria-pressed="false">${esc(label)}</button>`).join('');
  dlg.innerHTML = `
    <header class="topbar"><button type="button" class="icon-btn" data-c="close" aria-label="Fermer">‹</button>
      <input type="search" name="q" placeholder="${esc(title)} : nom, effet, monstre…" aria-label="Rechercher une capacité" autocomplete="off" enterkeyhint="search"></header>
    ${kinds.length ? `<div class="pk-quick" role="group" aria-label="Genre de capacité">${chips('kind', kinds.map(([l], i) => [i, l]))}</div>` : ''}
    <div class="pk-quick" role="group" aria-label="Monstre d'origine">${chips('cr', QUICK.map(([l], i) => [i, l]))}<i></i>${chips('type', types)}</div>
    <div class="pk-scroll"><div class="pk-list">
      <label class="radio cap-fit"><input type="checkbox" name="fit" checked><span>Adapter à mon monstre <small>nom, bonus pour toucher, dégâts et DD, selon ses caractéristiques et son FP</small></span></label>
      <div class="cap-list"></div></div></div>
    <footer><p class="pk-cart" aria-live="polite"></p><button type="button" class="primary" data-c="add"></button></footer>`;
  const $ = (s) => dlg.querySelector(s);
  const shown = (x) => (fit ? x.new : x.cap);

  /** Regroupe les capacités identiques de plusieurs monstres. */
  const group = (items) => {
    const by = new Map();
    for (const x of items) {
      const k = shown(x).join('\n');
      if (by.has(k)) by.get(k).push(x); else by.set(k, [x]);
    }
    return [...by.values()];
  };
  const byName = (a, b) => a[0].cap[0].localeCompare(b[0].cap[0], 'fr') || a[0].m.fr.localeCompare(b[0].m.fr, 'fr');
  let groups = [];
  const picked = (g) => g.some((x) => chosen.has(x.key));
  const from = (g) => (g.length > 3 ? `${g.slice(0, 2).map((x) => x.m.fr).join(', ')} et ${g.length - 2} autres` : g.map((x) => x.m.fr).join(', '));
  const row = (g) => {
    const [n, t] = shown(g[0]);
    const on = picked(g);
    const open = opened.has(g[0].key);
    return `<div class="pk-row ${on ? 'on' : ''}" data-i="${groups.indexOf(g)}">
      <button type="button" class="pk-name" data-c="open" aria-expanded="${open}"><span>${esc(n)}${have.includes(n) ? ' <em class="own">déjà sur la fiche</em>' : ''}</span><small>${esc(from(g))}</small><span class="cap-txt ${open ? '' : 'cut'}">${esc(t)}</span></button>
      <button type="button" class="cap-pick" data-c="pick" aria-pressed="${on}" aria-label="${on ? 'Retirer' : 'Choisir'} ${esc(n)}">${on ? '✓' : '+'}</button></div>`;
  };
  const draw = () => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const free = !words.length && !sel.kind.size && !sel.cr.size && !sel.type.size;
    groups = group(all.filter((x) => {
      if (sel.type.size && !sel.type.has(x.m.type)) return false;
      if (sel.cr.size && ![...sel.cr].some((i) => QUICK[i][1].some((v) => CR_TESTS[v](x.m.cr)))) return false;
      if (sel.kind.size && ![...sel.kind].every((i) => kinds[i][1](...x.cap))) return false;
      const text = words.length ? fold(`${x.cap.join(' ')} ${x.m.fr} ${x.m.alt || ''}`) : '';
      return words.every((w) => text.includes(w));
    })).sort(byName);
    // ce qui est dans le nom passe avant ce qui n'est que dans le texte
    if (words.length) groups = [...groups.filter((g) => words.every((w) => fold(g[0].cap[0]).includes(w))), ...groups.filter((g) => !words.every((w) => fold(g[0].cap[0]).includes(w)))];
    const common = free && groups.length > 30 ? [...groups].sort((a, b) => b.length - a.length).slice(0, 8).filter((g) => g.length > 2) : [];
    const count = `${groups.length} capacité${groups.length > 1 ? 's' : ''}`;
    $('.cap-list').innerHTML = (common.length ? `<h4 class="pk-sec">Les plus courantes</h4>${common.map(row).join('')}` : '')
      + (groups.length ? `<h4 class="pk-sec">${common.length ? `Toutes (${count})` : count}</h4>${groups.map(row).join('')}` : '<p class="empty">Aucune capacité ne correspond.</p>');
    for (const b of dlg.querySelectorAll('[data-g]')) { const on = sel[b.dataset.g].has(b.dataset.v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    cart();
  };
  const cart = () => {
    $('.pk-cart').innerHTML = chosen.size ? [...chosen.values()].map((x) => esc(x.cap[0])).join(', ') : '<span class="hint">Touche + pour choisir</span>';
    $('[data-c=add]').textContent = chosen.size ? `Ajouter (${chosen.size})` : 'Ajouter';
    $('[data-c=add]').disabled = !chosen.size;
  };

  return new Promise((resolve) => {
    let result = null;
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    $('[name=q]').addEventListener('input', (e) => { query = e.target.value; draw(); $('.pk-scroll').scrollTop = 0; });
    $('[name=q]').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('[name=fit]').addEventListener('change', (e) => { fit = e.target.checked; draw(); });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.g) {
        const s = sel[b.dataset.g];
        if (!s.delete(b.dataset.v)) s.add(b.dataset.v);
        draw();
        $('.pk-scroll').scrollTop = 0;
        return;
      }
      const r = b.closest('.pk-row');
      const g = r && groups[r.dataset.i];
      switch (b.dataset.c) {
        case 'open': {
          const open = r.querySelector('.cap-txt').classList.toggle('cut') === false;
          if (open) opened.add(g[0].key); else opened.delete(g[0].key);
          b.setAttribute('aria-expanded', open);
          break;
        }
        case 'pick': {
          if (picked(g)) for (const x of g) chosen.delete(x.key); else chosen.set(g[0].key, g[0]);
          const on = picked(g);
          // la même capacité peut être dans « Les plus courantes » et dans la liste
          for (const q of dlg.querySelectorAll(`.pk-row[data-i="${r.dataset.i}"]`)) {
            q.classList.toggle('on', on);
            const p = q.querySelector('.cap-pick');
            p.textContent = on ? '✓' : '+';
            p.setAttribute('aria-pressed', on);
            p.setAttribute('aria-label', `${on ? 'Retirer' : 'Choisir'} ${g[0].cap[0]}`);
          }
          cart();
          break;
        }
        case 'add': result = [...chosen.values()].map(shown); dlg.close(); break;
        case 'close': dlg.close(); break;
        default:
      }
    });
    document.body.append(dlg);
    draw();
    dlg.showModal();
  });
}
