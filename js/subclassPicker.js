// Choix de la sous-classe : celle du SRD ou une sous-classe de la bibliothèque.
import { DB, nm } from './data.js';
import { subclassesFor } from './library.js';
import { esc, paragraphs } from './ui.js';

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
      .map((s) => ({ value: `lib:${s.id}`, name: s.name, desc: s.desc, features: s.features })),
  ];
}

/** HTML d'un choix par boutons radio. `selected` : valeur choisie. */
export function subclassPickerHtml(classId, selected, name = 'subclass') {
  const c = DB.classById[classId];
  const opts = subclassOptions(classId, selected);
  return `<fieldset class="subclass-pick"><legend>${esc(c.subclass.flavor || 'Sous-classe')}</legend>
    ${opts.map((o) => `<label class="radio"><input type="radio" name="${name}" value="${esc(o.value)}" ${o.value === selected ? 'checked' : ''}>
      <span><b>${esc(o.name)}</b> <small>${o.srd ? 'SRD' : 'bibliothèque'}</small></span></label>`).join('')}
    ${opts.length === 1 ? `<p class="hint">Pour une autre ${esc((c.subclass.flavor || 'sous-classe').toLowerCase())}, ajoute-la dans la
      <a href="#/biblio">Bibliothèque</a> (copier-coller depuis ta source).</p>` : ''}
  </fieldset>`;
}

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
