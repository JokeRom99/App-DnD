// Choix de capacités (traits, actions, réactions, actions légendaires) parmi celles de tous les monstres.
import { esc, confirmBox } from '../../js/ui.js';
import { MONSTERS, TYPES, CR_TESTS } from './monsters.js';
import { QUICK, QUICK_TYPES, fold } from './picker.js';
import { adapt, neutral, effectKey } from './adapt.js';
import { compare, facts } from './facts.js';

// Genres de capacités, pour les filtres rapides. Chaque test reçoit (nom, texte).
const SAVE = ['Jet de sauvegarde', (n, t) => /jets? de sauvegarde[^.]* DD/.test(t)];
const KINDS = {
  tr: [['Sorts', (n, t) => /^(Sorts|Incantation)/.test(n)], ['Résistance', (n, t) => /résistan|immunis|régénér|avantagée? aux jets de sauvegarde|reconstitution/i.test(n + t)],
    ['Attaque', (n, t) => /jets? d'attaque|dégâts/.test(t)], ['Déplacement', (n, t) => /se déplace|parcourir|saut|franchi|creus|vole/i.test(t)],
    ['Sens', (n, t) => /Perception|odorat|ouïe|vision/i.test(t)], ['Eau', (n, t) => /respirer|sous l'eau/.test(t)]],
  act: [['Corps à corps', (n, t) => /^Attaque[^:]*corps à corps/.test(t)], ['À distance', (n, t) => /^Attaque[^:]*à distance/.test(t)],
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
export function pickCaps({ list: key, title, to, have = [] }) {
  // « Attaques multiples » cite les attaques du monstre d'origine : elle se compose à la fin du formulaire
  const all = MONSTERS.flatMap((m) => (m[key] || []).filter(([n]) => !/^Attaques multiples/.test(n)).map((cap, i) => ({ key: `${m.id}/${i}`, m, cap, new: adapt(cap, m, to), plain: neutral(cap[1], m) })));
  const kinds = [...KINDS[key], ...(key === 'act' ? STATES.map(([l, re]) => [l, (n, t) => re.test(t)]) : [])];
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

  /** Réunit les capacités de même effet. Le texte montré est le plus répandu. */
  const merge = (items) => {
    const by = new Map();
    for (const x of items) {
      const k = effectKey(x.cap[0], fit ? x.new[1] : x.plain);
      if (by.has(k)) by.get(k).push(x); else by.set(k, [x]);
    }
    for (const g of by.values()) {
      const n = {};
      for (const x of g) n[x.new[1]] = (n[x.new[1]] || 0) + 1;
      g.sort((x, y) => n[y.new[1]] - n[x.new[1]]);
    }
    return [...by.values()];
  };
  // « Souffle de feu (recharge 5–6) » et « (recharge 6) » vont ensemble
  const base = (g) => g[0].cap[0].replace(/ ?\(.*$/, '');
  // force d'une version : dégâts moyens annoncés, puis FP du monstre le plus puissant qui l'a
  const force = (cap) => {
    const { main } = facts(...cap);
    return main ? main.split(' + ').reduce((t, x) => t + (parseInt(x.replace(/^\D+/, ''), 10) || 0), 0) : Number(/(\d+) \(\d+d\d+/.exec(cap[1])?.[1] || 0);
  };
  const power = (g) => { const [x] = g; const k = fit ? 'pNew' : 'pCap'; return (x[k] ??= force(shown(x))); };
  const cr = (g) => Math.max(...g.map((x) => x.m.cr));
  let groups = [];
  const picked = (g) => g.some((x) => chosen.has(x.key));
  const from = (g) => (g.length > 3 ? `${g.slice(0, 2).map((x) => x.m.fr).join(', ')} et ${g.length - 2} autres` : g.map((x) => x.m.fr).join(', '));
  /** diff : résumé des différences, pour une version parmi d'autres du même nom ; le texte n'apparaît alors qu'au toucher. */
  const row = (g, diff = null) => {
    const [n, t] = shown(g[0]);
    const on = picked(g);
    const open = opened.has(g[0].key);
    return `<div class="pk-row ${on ? 'on' : ''}" data-i="${groups.indexOf(g)}">
      <button type="button" class="pk-name" data-c="open" aria-expanded="${open}"><span>${diff ? `<em class="cap-dmg">${esc(diff.title)}</em>` : esc(n)}${have.includes(n) ? ' <em class="own">déjà sur la fiche</em>' : ''}</span>${diff?.tags.length ? `<span class="cap-tags">${diff.tags.map((x) => `<i>${esc(x)}</i>`).join('')}</span>` : ''}${diff?.note ? `<span class="cap-note">${esc(diff.note)}</span>` : ''}<small>${esc(from(g))}</small><span class="cap-txt ${diff ? 'ver' : ''} ${open ? '' : 'cut'}">${esc(t)}</span></button>
      <button type="button" class="cap-pick" data-c="pick" aria-pressed="${on}" aria-label="${on ? 'Retirer' : 'Choisir'} ${esc(n)}">${on ? '✓' : '+'}</button></div>`;
  };
  // noms dépliés ou repliés à la main ; sinon, dépliés quand il reste peu de versions
  const folds = new Map();
  const isOpen = (name, few) => folds.get(name) ?? few;
  const badge = (list) => { const n = list.filter(picked).length; return n ? ` · ${n} choisie${n > 1 ? 's' : ''}` : ''; };
  const versions = (list) => {
    const { common, rows } = compare(list.map((g) => (fit ? g[0].new : [g[0].cap[0], g[0].plain])));
    return [common.length ? `<p class="cap-common"><b>Sauf indication :</b> ${common.map(esc).join(' · ')}</p>` : '',
      `<div class="cap-vers"><p class="cap-hint">Touche une version pour lire son texte.</p>${list.map((g, i) => row(g, rows[i])).join('')}</div>`];
  };
  // une attaque seule de son nom : ses chiffres plutôt que le début de la phrase
  const alone = (g) => {
    const [n, t] = shown(g[0]);
    if (!/^Attaque[^:]*:.*pour toucher/.test(t)) return row(g);
    const f = facts(n, t);
    return row(g, { title: n, tags: [f.main, ...['hit', 'reach', 'save'].map((k) => f.slots[k]), ...f.tags].filter(Boolean), note: '' });
  };
  const family = ([name, list], few) => {
    if (list.length === 1) return alone(list[0]);
    const open = isOpen(name, few);
    const [common, rows] = open ? versions(list) : ['', ''];
    return `<div class="cap-fam ${open ? 'open' : ''}" data-fam="${esc(name)}"><div class="cap-stick"><button type="button" class="cap-head" data-c="fam" aria-expanded="${open}"><b>${esc(name)}</b><small>${list.length} versions<span class="fam-n">${badge(list)}</span></small><i>${open ? '▴' : '▾'}</i></button>${common}</div>
      ${rows}</div>`;
  };
  const draw = () => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const free = !words.length && !sel.kind.size && !sel.cr.size && !sel.type.size;
    groups = merge(all.filter((x) => {
      if (sel.type.size && !sel.type.has(x.m.type)) return false;
      if (sel.cr.size && ![...sel.cr].some((i) => QUICK[i][1].some((v) => CR_TESTS[v](x.m.cr)))) return false;
      if (sel.kind.size && ![...sel.kind].every((i) => kinds[i][1](...x.cap))) return false;
      const text = words.length ? fold(`${x.cap.join(' ')} ${x.m.fr} ${x.m.alt || ''}`) : '';
      return words.every((w) => text.includes(w));
    }));
    const fams = new Map();
    for (const g of groups) { const n = base(g); if (fams.has(n)) fams.get(n).push(g); else fams.set(n, [g]); }
    for (const l of fams.values()) l.sort((a, b) => power(b) - power(a) || cr(b) - cr(a)); // de la plus forte à la plus faible
    // ce qui est dans le nom passe avant ce qui n'est que dans le texte
    const far = ([n]) => (words.length && !words.some((w) => fold(n).includes(w)) ? 1 : 0);
    const list = [...fams].sort((a, b) => far(a) - far(b) || a[0].localeCompare(b[0], 'fr'));
    const few = groups.length <= 8 || list.length === 1;
    // raccourci pour les traits : partagés tels quels par beaucoup de monstres
    const common = free && key === 'tr' ? [...groups].sort((a, b) => b.length - a.length).slice(0, 8) : [];
    const count = `${list.length} nom${list.length > 1 ? 's' : ''}, ${groups.length} version${groups.length > 1 ? 's' : ''}`;
    $('.cap-list').innerHTML = (common.length ? `<h4 class="pk-sec">Les plus courants</h4>${common.map((g) => row(g)).join('')}` : '')
      + (groups.length ? `<h4 class="pk-sec">${common.length ? `Tous (${count})` : count}</h4>${list.map((f) => family(f, few)).join('')}` : '<p class="empty">Aucune capacité ne correspond.</p>');
    shownFams = fams;
    shownFew = few;
    for (const b of dlg.querySelectorAll('[data-g]')) { const on = sel[b.dataset.g].has(b.dataset.v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    cart();
  };
  let shownFams = new Map();
  let shownFew = false;
  const cart = () => {
    $('.pk-cart').innerHTML = chosen.size ? [...chosen.values()].map((x) => esc(x.cap[0])).join(', ') : '<span class="hint">Touche + pour choisir</span>';
    $('[data-c=add]').textContent = chosen.size ? `Ajouter (${chosen.size})` : 'Ajouter';
    $('[data-c=add]').disabled = !chosen.size;
  };

  return new Promise((resolve) => {
    let result = null;
    const quit = async () => {
      if (chosen.size && !await confirmBox('Fermer sans ajouter', 'Les capacités choisies ne seront pas ajoutées.', 'Fermer', true)) return;
      dlg.close();
    };
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    dlg.addEventListener('cancel', (e) => { if (e.target === dlg && chosen.size) { e.preventDefault(); quit(); } });
    $('[name=q]').addEventListener('input', (e) => { query = e.target.value; folds.clear(); draw(); $('.pk-scroll').scrollTop = 0; });
    $('[name=q]').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('[name=fit]').addEventListener('change', (e) => { fit = e.target.checked; draw(); });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.g) {
        const s = sel[b.dataset.g];
        if (!s.delete(b.dataset.v)) s.add(b.dataset.v);
        folds.clear();
        draw();
        $('.pk-scroll').scrollTop = 0;
        return;
      }
      const r = b.closest('.pk-row');
      const g = r && groups[r.dataset.i];
      switch (b.dataset.c) {
        case 'fam': {
          const box = b.closest('.cap-fam');
          const name = box.dataset.fam;
          folds.set(name, !isOpen(name, shownFew));
          // replié depuis le milieu de ses versions : on reste sur ce nom
          const hidden = box.getBoundingClientRect().top - $('.pk-scroll').getBoundingClientRect().top - 32;
          box.outerHTML = family([name, shownFams.get(name)], shownFew);
          if (hidden < 0) $('.pk-scroll').scrollTop += hidden;
          break;
        }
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
          for (const h of dlg.querySelectorAll('.cap-fam')) h.querySelector('.fam-n').textContent = badge(shownFams.get(h.dataset.fam));
          cart();
          break;
        }
        case 'add': result = [...chosen.values()].map(shown); dlg.close(); break;
        case 'close': quit(); break;
        default:
      }
    });
    document.body.append(dlg);
    draw();
    dlg.showModal();
  });
}
