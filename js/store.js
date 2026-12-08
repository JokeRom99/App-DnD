// Sauvegarde locale (sur le téléphone) des personnages et des réglages.
const KEY = 'dndc.characters.v1';
const SETTINGS_KEY = 'dndc.settings.v1';

let cache = null;

export function allCharacters() {
  if (!cache) {
    try { cache = JSON.parse(localStorage.getItem(KEY)) || []; } catch { cache = []; }
  }
  return cache;
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(cache));
}

export function getCharacter(id) {
  return allCharacters().find((c) => c.id === id) || null;
}

export function saveCharacter(ch) {
  const list = allCharacters();
  ch.updatedAt = new Date().toISOString();
  const i = list.findIndex((c) => c.id === ch.id);
  if (i >= 0) list[i] = ch; else list.push(ch);
  persist();
}

export function deleteCharacter(id) {
  cache = allCharacters().filter((c) => c.id !== id);
  persist();
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Enregistre une version (instantané) du personnage dans son historique. */
export function snapshot(ch, label) {
  const copy = structuredClone(ch);
  delete copy.history;
  delete copy.log;
  ch.history = ch.history || [];
  ch.history.push({ id: newId(), date: new Date().toISOString(), level: ch.level, label, data: copy });
}

export function exportPayload(chars) {
  return JSON.stringify({ app: 'dnd-companion', version: 1, exportedAt: new Date().toISOString(), characters: chars }, null, 2);
}

/** Importe des personnages depuis un fichier exporté. Renvoie le nombre importé. */
export function importPayload(text) {
  const data = JSON.parse(text);
  const chars = Array.isArray(data) ? data : data.characters;
  if (!Array.isArray(chars)) throw new Error('Fichier non reconnu');
  let n = 0;
  for (const ch of chars) {
    if (!ch || !ch.classId || !ch.name) continue;
    if (getCharacter(ch.id)) ch.id = newId(); // n'écrase jamais un personnage existant
    saveCharacter(ch);
    n++;
  }
  return n;
}

export function settings() {
  try { return { lang: 'fr', ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) }; } catch { return { lang: 'fr' }; }
}

export function saveSettings(s) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}
