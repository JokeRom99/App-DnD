// Bibliothèque de contenus personnalisés (sous-classes, races, sous-races, historiques, sorts).
// Deux sources, fusionnées :
//  - la bibliothèque locale, saisie ou importée sur cet appareil ;
//  - la bibliothèque partagée, un fichier JSON en ligne (ex. : Gist secret du MJ) relu à chaque ouverture.
// Un élément local de même identifiant qu'un élément partagé le remplace sur cet appareil.
import { newId } from './store.js';

const KEY = 'dndc.library.v1';
const SHARED_KEY = 'dndc.sharedlib.v1';
export const KINDS = ['subclasses', 'races', 'subraces', 'backgrounds', 'spells', 'items'];

let local = null;
let shared = null;
let merged = null;

const emptyLib = () => Object.fromEntries(KINDS.map((k) => [k, []]));
const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'fr');

function localLib() {
  if (!local) {
    try { local = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { local = {}; }
    for (const k of KINDS) if (!Array.isArray(local[k])) local[k] = [];
  }
  return local;
}

/** État de la bibliothèque partagée : { url, lib, fetchedAt, error }. */
export function sharedState() {
  if (!shared) {
    try { shared = JSON.parse(localStorage.getItem(SHARED_KEY)) || {}; } catch { shared = {}; }
    shared.lib = cleanLib(shared.lib || {});
  }
  return shared;
}

function saveShared() {
  localStorage.setItem(SHARED_KEY, JSON.stringify(sharedState()));
  merged = null;
}

/** Contenu fusionné (partagé + local), trié par nom. */
export function library() {
  if (!merged) {
    const sh = sharedState().lib;
    const loc = localLib();
    merged = emptyLib();
    for (const k of KINDS) {
      const localIds = new Set(loc[k].map((x) => x.id));
      merged[k] = [...sh[k].filter((x) => !localIds.has(x.id)), ...loc[k]].sort(byName);
    }
  }
  return merged;
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(localLib()));
  merged = null;
}

export function getItem(kind, id) { return library()[kind].find((x) => x.id === id) || null; }

/** L'élément vient-il de la bibliothèque partagée (et n'est pas remplacé sur cet appareil) ? */
export function isShared(kind, id) {
  return sharedState().lib[kind].some((x) => x.id === id) && !localLib()[kind].some((x) => x.id === id);
}
/** L'élément local remplace-t-il un élément partagé ? */
export function overridesShared(kind, id) {
  return sharedState().lib[kind].some((x) => x.id === id) && localLib()[kind].some((x) => x.id === id);
}

export function saveItem(kind, item) {
  const list = localLib()[kind];
  if (!item.id) item.id = newId();
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
  list.sort(byName);
  persist();
  return item;
}

export function removeItem(kind, id) {
  localLib()[kind] = localLib()[kind].filter((x) => x.id !== id);
  persist();
}

export function subclassesFor(classId) { return library().subclasses.filter((s) => s.classId === classId); }
export function subracesFor(raceId) { return library().subraces.filter((s) => !s.raceId || s.raceId === raceId); }

export function libraryPayload(lib = library()) {
  return JSON.stringify({ app: 'dnd-companion', kind: 'library', version: 1, exportedAt: new Date().toISOString(), library: lib }, null, 2);
}

/** Ne garde que des éléments valides (objet avec un nom) dans chaque liste. */
function cleanLib(lib) {
  const out = emptyLib();
  for (const k of KINDS) {
    const seen = new Set();
    for (const item of Array.isArray(lib[k]) ? lib[k] : []) {
      if (!item || typeof item !== 'object' || !item.name) continue;
      if (!item.id) item.id = `${k}-${String(item.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      if (k === 'subclasses' && !Array.isArray(item.features)) item.features = [];
      if (k === 'spells' && !Array.isArray(item.classes)) item.classes = [];
      if (k === 'items') {
        if (!Array.isArray(item.desc)) item.desc = item.desc ? [String(item.desc)] : [];
        if (!item.effects || typeof item.effects !== 'object') item.effects = {};
      }
      out[k].push(item);
    }
  }
  return out;
}

function parseLibrary(text) {
  const data = JSON.parse(text);
  const lib = data && (data.library || data);
  if (!lib || !KINDS.some((k) => Array.isArray(lib[k]))) throw new Error('Fichier non reconnu');
  return cleanLib(lib);
}

/** Importe un fichier de bibliothèque dans la bibliothèque locale. Un élément de même identifiant est mis à jour. */
export function importLibrary(text) {
  const lib = parseLibrary(text);
  let n = 0;
  for (const k of KINDS) for (const item of lib[k]) { saveItem(k, item); n++; }
  return n;
}

// --- Bibliothèque partagée ----------------------------------------------------------------

/**
 * Adresse à lire. Une page de Gist (gist.github.com/…) devient son adresse « raw », sans numéro de
 * version, pour toujours lire la dernière version.
 */
export function normalizeSharedUrl(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  let u;
  try { u = new URL(s); } catch { throw new Error('Adresse invalide'); }
  if (u.protocol !== 'https:') throw new Error('L\'adresse doit commencer par https://');
  if (u.hostname === 'gist.github.com') {
    const [user, id] = u.pathname.split('/').filter(Boolean);
    if (!user || !id) throw new Error('Adresse de Gist incomplète');
    return `https://gist.githubusercontent.com/${user}/${id}/raw`;
  }
  if (u.hostname === 'gist.githubusercontent.com') {
    // …/raw/<version>/<fichier> → …/raw/<fichier> : toujours la dernière version
    u.pathname = u.pathname.replace(/\/raw\/[0-9a-f]{40}(\/|$)/, '/raw$1');
    u.search = '';
  }
  return u.toString();
}

export function sharedCount() {
  const lib = sharedState().lib;
  return KINDS.reduce((n, k) => n + lib[k].length, 0);
}

/**
 * Relit la bibliothèque partagée. En cas d'échec (hors connexion…), la dernière copie reçue est gardée.
 * Renvoie { ok, changed, count, error }.
 */
export async function refreshShared() {
  const st = sharedState();
  if (!st.url) return { ok: false, changed: false, count: 0, error: 'Aucune bibliothèque partagée' };
  try {
    const sep = st.url.includes('?') ? '&' : '?';
    const res = await fetch(`${st.url}${sep}t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status === 404 ? 'Fichier introuvable (404) : vérifie l\'adresse' : `Erreur ${res.status}`);
    const lib = parseLibrary(await res.text());
    const before = JSON.stringify(st.lib);
    st.lib = lib;
    st.fetchedAt = new Date().toISOString();
    st.error = '';
    saveShared();
    return { ok: true, changed: before !== JSON.stringify(lib), count: sharedCount(), error: '' };
  } catch (err) {
    st.error = err instanceof SyntaxError ? 'Le fichier en ligne n\'est pas un export de bibliothèque valide'
      : err.message === 'Fichier non reconnu' ? 'Le fichier en ligne n\'est pas un export de bibliothèque'
        : /fetch|network|load/i.test(err.message) ? 'Pas de connexion, ou adresse injoignable' : err.message;
    saveShared();
    return { ok: false, changed: false, count: sharedCount(), error: st.error };
  }
}

/** Branche l'appareil sur une bibliothèque partagée (adresse vide : débranche). */
export async function setSharedUrl(raw) {
  const url = normalizeSharedUrl(raw);
  const st = sharedState();
  if (!url) {
    shared = { lib: emptyLib() };
    saveShared();
    return { ok: true, changed: true, count: 0, error: '' };
  }
  if (url !== st.url) { st.url = url; st.lib = emptyLib(); st.fetchedAt = ''; }
  return refreshShared();
}

// --- Publication vers le Gist du MJ ----------------------------------------------------------
// Le fichier est trop gros pour être collé à la main sur un téléphone : l'appli l'envoie elle-même
// grâce à une clé d'accès GitHub (droit « Gists : lecture et écriture »), gardée sur cet appareil seulement.

const TOKEN_KEY = 'dndc.ghtoken.v1';
export function savedToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
export function forgetToken() { localStorage.removeItem(TOKEN_KEY); }

/** Identifiant du Gist de la bibliothèque partagée connectée, ou ''. */
export function sharedGistId() {
  const m = /^https:\/\/gist\.githubusercontent\.com\/[^/]+\/([0-9a-f]+)\//.exec(`${sharedState().url || ''}/`);
  return m ? m[1] : '';
}

/**
 * Remplace le contenu du Gist par la bibliothèque de cet appareil (partagée + locale), puis la relit.
 * Renvoie { ok, count, error }.
 */
export async function publishToGist(token, remember) {
  const id = sharedGistId();
  if (!id) return { ok: false, error: 'Connecte d\'abord la bibliothèque partagée avec l\'adresse de ton Gist.' };
  token = String(token || '').trim();
  if (!token) return { ok: false, error: 'Colle ta clé d\'accès GitHub.' };
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  const fail = (status) => ({
    ok: false,
    error: status === 401 ? 'Clé refusée par GitHub : vérifie-la ou crées-en une nouvelle.'
      : status === 403 || status === 404 ? 'Accès refusé : la clé doit avoir le droit « Gists : lecture et écriture » et appartenir au compte du Gist.'
        : `Erreur GitHub ${status}`,
  });
  try {
    const res = await fetch(`https://api.github.com/gists/${id}`, { headers, cache: 'no-store' });
    if (!res.ok) return fail(res.status);
    const files = Object.keys((await res.json()).files || {});
    const name = files.find((f) => f.endsWith('.json')) || files[0] || 'bibliotheque.json';
    const lib = library();
    const content = JSON.stringify({ app: 'dnd-companion', kind: 'library', version: 1, exportedAt: new Date().toISOString(), library: lib });
    const up = await fetch(`https://api.github.com/gists/${id}`, {
      method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ files: { [name]: { content } } }),
    });
    if (!up.ok) return fail(up.status);
    if (remember) localStorage.setItem(TOKEN_KEY, token); else forgetToken();
    const count = KINDS.reduce((n, k) => n + lib[k].length, 0);
    // la nouvelle version est relue tout de suite (GitHub peut mettre quelques minutes à la servir partout)
    await refreshShared();
    return { ok: true, count, error: '' };
  } catch {
    return { ok: false, error: 'Pas de connexion, ou GitHub injoignable.' };
  }
}

/** Lien d'invitation : l'appli avec l'adresse de la bibliothèque partagée. */
export function inviteLink() {
  const url = sharedState().url;
  if (!url) return '';
  return `${location.origin}${location.pathname}?bib=${encodeURIComponent(url)}`;
}

/** Au démarrage : lit une invitation (?bib=…) dans l'adresse de la page, puis l'efface de l'adresse. */
export function takeInvite() {
  const params = new URLSearchParams(location.search);
  const bib = params.get('bib');
  if (!bib) return null;
  params.delete('bib');
  const rest = params.toString();
  history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
  return bib;
}

/** Pour les tests : oublie les copies en mémoire. */
export function resetLibraryCache() { local = null; shared = null; merged = null; }
