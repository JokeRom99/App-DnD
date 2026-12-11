// Choix de la sous-classe : celle du SRD ou une sous-classe de la bibliothèque.
import { DB, nm } from './data.js';
import { subclassesFor } from './library.js';
import { esc, paragraphs, modal } from './ui.js';

const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Vrai si la sous-classe de la bibliothèque porte le nom de celle du SRD : même sous-classe, en double. */
export function duplicatesSrd(classId, s) {
  const sc = DB.classById[classId]?.subclass;
  return !!sc && [sc.en, sc.fr].some((n) => fold(n) === fold(s.name));
}

/** Options disponibles pour une classe : [{ value, name, desc, features? }].
 *  Les doublons du SRD sont masqués, sauf celui déjà choisi (`keep`). */
export function subclassOptions(classId, keep) {
  const c = DB.classById[classId];
  return [
    { value: c.subclass.id, name: nm(c.subclass), desc: c.subclass.desc, srd: true },
    ...subclassesFor(classId).filter((s) => `lib:${s.id}` === keep || !duplicatesSrd(classId, s))
      .map((s) => ({ value: `lib:${s.id}`, name: s.name, desc: s.desc, features: s.features, ambiance: s.ambiance })),
  ];
}

/** HTML d'un choix par boutons radio. `selected` : valeur choisie. */
export function subclassPickerHtml(classId, selected, name = 'subclass') {
  const c = DB.classById[classId];
  const opts = subclassOptions(classId, selected);
  return `<fieldset class="subclass-pick"><legend>${esc(c.subclass.flavor || 'Sous-classe')}</legend>
    ${opts.map((o) => `<div class="sub-opt"><label class="radio"><input type="radio" name="${name}" value="${esc(o.value)}" ${o.value === selected ? 'checked' : ''}>
      <span><b>${esc(o.name)}</b> <small>${o.srd ? 'SRD' : 'bibliothèque'}</small></span></label>
      <button type="button" class="pick-info" data-subinfo="${esc(o.value)}" data-subclass-of="${classId}" aria-label="Présentation de ${esc(o.name)}">i</button></div>`).join('')}
    ${opts.length === 1 ? `<p class="hint">Pour une autre ${esc((c.subclass.flavor || 'sous-classe').toLowerCase())}, ajoute-la dans la
      <a href="#/biblio">Bibliothèque</a> (copier-coller depuis ta source).</p>` : ''}
  </fieldset>`;
}

const asList = (a) => (Array.isArray(a) ? a : String(a || '').split(/\n\s*\n/)).map((p) => String(p).trim()).filter(Boolean);

/** Résumé d'une capacité de la bibliothèque : sa première phrase, sans « À partir du niveau N, ».
 *  Un tableau de sorts (sorts de domaine, de serment…) devient la liste des sorts. */
function gist(desc) {
  const lines = (Array.isArray(desc) ? desc.join('\n') : String(desc || '')).split('\n').map((l) => String(l).trim()).filter(Boolean);
  const rows = lines.filter((l) => /^\|/.test(l) && !/^\|[\s:|-]+\|$/.test(l)).map((l) => l.split('|').map((c) => c.trim()).filter(Boolean));
  if (rows.length > 1 && lines[0].startsWith('|')) {
    const spells = rows.slice(1).map((r) => r[r.length - 1]).join(', ');
    return `Sorts ajoutés : ${spells.length > 140 ? `${spells.slice(0, 137).replace(/,?\s+\S*$/, '')}…` : spells}`;
  }
  const text = lines.filter((l) => !l.startsWith('|')).join(' ').replace(/\s+/g, ' ').trim();
  let first = text.replace(/^capacité d[eu']\s?.*?de niveau \d+\s+/i, '');
  first = (first.match(/^.+?[.!?](?=\s|$)/) || [first])[0];
  first = first.replace(/^(?:également au|à partir du|au|dès le|toujours au) niveau \d+(?: également)?\s*,\s*/i, '').replace(/[.:]$/, '');
  if (first.length > 140) first = `${first.slice(0, 137).replace(/\s+\S*$/, '')}…`;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** Capacités gagnées au fil des niveaux : [{ level, name, gist }]. */
export function subclassProgression(classId, value) {
  const c = DB.classById[classId];
  const o = subclassOptions(classId, value).find((x) => x.value === value);
  if (!o) return [];
  if (o.srd) {
    return c.levels.flatMap((l) => (l.subFeatures || []).map((f) => ({ level: l.level, name: DB.features[f]?.en || f, gist: c.subclass.summary?.[f] || '' })));
  }
  return (o.features || []).map((f) => ({ level: Number(f.level) || 0, name: f.name, gist: f.summary || gist(f.desc) }))
    .sort((a, b) => a.level - b.level);
}

/** Fenêtre « i » : texte d'ambiance court et résumé des gains par niveau. */
export function showSubclassInfo(classId, value) {
  const o = subclassOptions(classId, value).find((x) => x.value === value);
  if (!o) return;
  const amb = asList(o.srd ? DB.classById[classId].subclass.ambiance : o.ambiance);
  const prog = subclassProgression(classId, value);
  const byLevel = [];
  for (const p of prog) {
    const last = byLevel[byLevel.length - 1];
    if (last && last.level === p.level) last.items.push(p); else byLevel.push({ level: p.level, items: [p] });
  }
  modal({
    title: o.name,
    body: `${amb.length ? `<div class="ambiance">${amb.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
      ${byLevel.length ? `<h4 class="prog-title">Au fil des niveaux</h4><ul class="sub-prog">${byLevel.map((l) => `<li><span class="lv">Niv. ${l.level}</span>
        <div>${l.items.map((p) => `<p><b>${esc(p.name)}</b>${p.gist ? ` : ${esc(p.gist)}` : ''}</p>`).join('')}</div></li>`).join('')}</ul>` : ''}`,
  });
}

// Un seul écouteur pour tous les écrans qui affichent le choix de sous-classe.
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-subinfo]');
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  showSubclassInfo(b.dataset.subclassOf, b.dataset.subinfo);
}, true);

/** Détails de l'option choisie, à afficher sous le choix. */
export function subclassDetailHtml(classId, value) {
  const o = subclassOptions(classId, value).find((x) => x.value === value);
  if (!o) return '';
  const feats = o.features ? `<h4>Capacités</h4>${o.features.map((f) => `<details class="rule"><summary>${esc(f.name)} <small>niv. ${f.level}</small></summary>${paragraphs(f.desc)}</details>`).join('')}` : '';
  return `${paragraphs(o.desc)}${feats}`;
}

/** Transforme la valeur choisie en champs du personnage. */
export function subclassFields(classId, value) {
  if (!value || !value.startsWith('lib:')) return { subclassId: value || DB.classById[classId].subclass.id, customSubclass: null };
  const item = subclassesFor(classId).find((s) => `lib:${s.id}` === value);
  return {
    subclassId: 'custom',
    customSubclass: { libId: item.id, name: item.name, desc: item.desc, features: structuredClone(item.features) },
  };
}

/** Valeur correspondant au choix actuel d'un personnage. */
export function currentValue(ch) {
  if (ch.subclassId === 'custom') return ch.customSubclass?.libId ? `lib:${ch.customSubclass.libId}` : 'custom';
  return ch.subclassId;
}
