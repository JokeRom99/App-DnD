// Bibliothèque de contenus personnalisés (sous-classes, races, sous-races), enregistrée sur l'appareil.
import { newId } from './store.js';

const KEY = 'dndc.library.v1';
export const KINDS = ['subclasses', 'races', 'subraces', 'backgrounds'];

let cache = null;

export function library() {
  if (!cache) {
    try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cache = {}; }
    for (const k of KINDS) cache[k] ||= [];
  }
  return cache;
}

function persist() { localStorage.setItem(KEY, JSON.stringify(library())); }

export function getItem(kind, id) { return library()[kind].find((x) => x.id === id) || null; }

export function saveItem(kind, item) {
  const list = library()[kind];
  if (!item.id) item.id = newId();
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
  list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  persist();
  return item;
}

export function removeItem(kind, id) {
  library()[kind] = library()[kind].filter((x) => x.id !== id);
  persist();
}

export function subclassesFor(classId) { return library().subclasses.filter((s) => s.classId === classId); }
export function subracesFor(raceId) { return library().subraces.filter((s) => !s.raceId || s.raceId === raceId); }

export function libraryPayload(lib = library()) {
  return JSON.stringify({ app: 'dnd-companion', kind: 'library', version: 1, exportedAt: new Date().toISOString(), library: lib }, null, 2);
}

/** Importe un fichier de bibliothèque. Un élément de même identifiant est mis à jour. Renvoie le nombre d'éléments. */
export function importLibrary(text) {
  const data = JSON.parse(text);
  const lib = data.library || data;
  if (!KINDS.some((k) => Array.isArray(lib[k]))) throw new Error('Fichier non reconnu');
  let n = 0;
  for (const k of KINDS) {
    for (const item of lib[k] || []) {
      if (!item || !item.name) continue;
      saveItem(k, item);
      n++;
    }
  }
  return n;
}
