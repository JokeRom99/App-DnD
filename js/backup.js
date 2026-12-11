// Sauvegarde des personnages hors du téléphone : envoi du fichier (menu de partage), rappels, restauration avec aperçu.
import { allCharacters, getCharacter, saveCharacter, snapshot, exportPayload, settings, saveSettings } from './store.js';
import { DB, nm } from './data.js';
import { race, subrace } from './rules.js';
import { esc, modal, download, toast } from './ui.js';

const DAY = 24 * 3600 * 1000;
export const ALERT_DAYS = 7;

const dateFr = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const timeFr = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const subtitle = (ch) => `${nm(subrace(ch) || race(ch)) || ''} · ${nm(DB.classById[ch.classId]) || ''} niv. ${ch.level}`;

/** Date de la dernière sauvegarde complète (tous les personnages), ou null. */
export function lastBackup() { return settings().lastBackupAt || null; }

/** Nombre de jours depuis la dernière sauvegarde (null : jamais). */
export function daysSinceBackup() {
  const last = lastBackup();
  return last ? Math.floor((Date.now() - new Date(last).getTime()) / DAY) : null;
}

/** Faut-il afficher le rappel sur l'accueil ? */
export function backupAlert() {
  if (!allCharacters().length) return null;
  const d = daysSinceBackup();
  if (d === null) return 'Tes personnages n\'ont <b>jamais été sauvegardés</b> hors de ce téléphone.';
  if (d >= ALERT_DAYS) return `Pas de sauvegarde depuis <b>${d} jours</b>.`;
  if (settings().backupNudge) return 'Un personnage a changé de niveau depuis ta dernière sauvegarde.';
  return null;
}

/** Ligne d'état pour la carte « Sauvegarde ». */
export function backupStatus() {
  const last = lastBackup();
  if (!last) return { ok: false, html: 'Aucune sauvegarde pour l\'instant' };
  const d = daysSinceBackup();
  const when = d === 0 ? `<b>aujourd'hui à ${timeFr(last)}</b>` : d === 1 ? '<b>hier</b>' : `<b>${dateFr(last)}</b> (il y a ${d} jours)`;
  return { ok: d < ALERT_DAYS && !settings().backupNudge, html: `Dernière sauvegarde : ${when}` };
}

function markBackedUp(ids) {
  const all = allCharacters().map((c) => c.id);
  const s = settings();
  if (all.every((id) => ids.includes(id))) { s.lastBackupAt = new Date().toISOString(); delete s.backupNudge; }
  else if (s.backupNudge && ids.includes(s.backupNudge.id)) delete s.backupNudge;
  saveSettings(s);
  if (!s.backupNudge) document.querySelector('.bk-bar')?.remove();
  // l'accueil affiche la date de la dernière sauvegarde : on le redessine
  if (['', '#', '#/'].includes(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Rappel après une montée de niveau ou une création (barre en bas de la fiche). */
export function nudgeBackup(ch, why) {
  saveSettings({ ...settings(), backupNudge: { id: ch.id, why } });
}
export function clearNudge() { const s = settings(); delete s.backupNudge; saveSettings(s); }

function fileName(chars) {
  const day = new Date().toISOString().slice(0, 10);
  if (chars.length === 1) {
    const safe = chars[0].name.normalize('NFD').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
    return `${safe || 'personnage'}-niv${chars[0].level}-${day}`;
  }
  return `personnages-${day}`;
}

const canShareFiles = () => !!(navigator.share && navigator.canShare);
const isAndroid = () => /Android/i.test(navigator.userAgent);

function saveToDownloads(chars, text, base, why) {
  download(`${base}.json`, text);
  markBackedUp(chars.map((c) => c.id));
  toast(why || 'Fichier enregistré dans Téléchargements');
}

/** Ouvre le menu de partage du téléphone avec le fichier. `attempt` : variante de fichier à essayer (.json ou .txt). */
async function sendFile(chars, mode, attempt = 0) {
  const text = exportPayload(chars);
  const base = fileName(chars);
  if (mode !== 'share' || !canShareFiles()) { saveToDownloads(chars, text, base); return; }
  // Android n'accepte souvent de partager que des fichiers texte : on commence par .txt ; ailleurs par .json
  const kinds = [{ ext: 'json', type: 'application/json' }, { ext: 'txt', type: 'text/plain' }];
  if (isAndroid()) kinds.reverse();
  const files = kinds.map((k) => new File([text], `${base}.${k.ext}`, { type: k.type }))
    .filter((f) => { try { return navigator.canShare({ files: [f] }); } catch { return false; } });
  const file = files[attempt];
  if (!file) { refused(chars, text, base, 'ce navigateur ne permet pas d\'envoyer ce fichier', false); return; }
  try {
    await navigator.share({ files: [file], title: 'Sauvegarde D&D' });
    markBackedUp(chars.map((c) => c.id));
    toast('Sauvegarde envoyée');
  } catch (e) {
    if (e?.name === 'AbortError') return; // le joueur a fermé le menu de partage
    refused(chars, text, base, e?.message || e?.name || 'erreur inconnue', attempt + 1 < files.length, attempt + 1);
  }
}

/** Le téléphone a refusé l'envoi : on propose de réessayer avec l'autre format, ou d'enregistrer le fichier. */
function refused(chars, text, base, reason, retry, next) {
  modal({
    title: 'Envoi impossible',
    body: `<p>Le téléphone n'a pas ouvert le menu de partage (${esc(String(reason))}).</p>
      ${retry ? '<p>Touche <b>Réessayer</b> : l\'appli essaie avec un autre format de fichier.</p>' : ''}
      <p class="hint">Sinon, enregistre le fichier dans Téléchargements, puis envoie-le toi-même depuis l'application Fichiers (Drive, mail, WhatsApp…).</p>`,
    buttons: [
      ...(retry ? [{ label: '📤 Réessayer', primary: true, value: () => { sendFile(chars, 'share', next); return 1; } }] : []),
      { label: '💾 Enregistrer dans Téléchargements', primary: !retry, value: () => { saveToDownloads(chars, text, base); return 1; } },
      { label: 'Annuler', value: null },
    ],
  });
}

/** Fenêtre « Sauvegarder ailleurs ». `only` : identifiants cochés au départ (tous par défaut). */
export async function backupDialog(only) {
  const chars = [...allCharacters()].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  if (!chars.length) { toast('Aucun personnage à sauvegarder'); return; }
  const picked = (d) => chars.filter((c) => d.querySelector(`[data-bk="${c.id}"]`)?.checked);
  const go = (mode) => (d) => {
    const list = picked(d);
    if (!list.length) { toast('Coche au moins un personnage'); return null; }
    sendFile(list, mode); // appelé pendant le geste de l'utilisateur, pour que le menu de partage puisse s'ouvrir
    return mode;
  };
  const share = canShareFiles();
  await modal({
    title: 'Sauvegarder ailleurs',
    body: `<p>${share ? 'Choisis les personnages, puis envoie le fichier où tu veux : <b>WhatsApp, mail, Google Drive, iCloud…</b> Garde-le précieusement.'
      : 'Choisis les personnages. Ce navigateur ne sait pas ouvrir le menu de partage : le fichier va dans <b>Téléchargements</b>. Range-le ensuite sur ton Drive, ou envoie-le-toi par mail.'}</p>
      <ul class="bk-list">${chars.map((c) => `<li><label><input type="checkbox" data-bk="${c.id}" ${!only || only.includes(c.id) ? 'checked' : ''}>
        <span><b>${esc(c.name)}</b><small>${esc(subtitle(c))}</small></span></label></li>`).join('')}</ul>
      <p class="hint">L'historique des versions de chaque personnage est inclus. Pour récupérer tes personnages, utilise « Restaurer depuis un fichier » sur l'accueil.</p>`,
    buttons: share ? [
      { label: '📤 Envoyer le fichier', primary: true, value: go('share') },
      { label: '💾 Enregistrer dans Téléchargements', value: go('download') },
      { label: 'Annuler', value: null },
    ] : [
      { label: '💾 Enregistrer le fichier', primary: true, value: go('download') },
      { label: 'Annuler', value: null },
    ],
  });
}

/** Lit un fichier de sauvegarde et propose la restauration, personnage par personnage. Renvoie le nombre restauré. */
export async function restoreFromText(text) {
  let data;
  try { data = JSON.parse(text); } catch { toast('Fichier illisible : ce n\'est pas une sauvegarde de l\'application'); return 0; }
  const chars = (Array.isArray(data) ? data : data?.characters || []).filter((c) => c && c.classId && c.name && DB.classById[c.classId]);
  if (!chars.length) { toast(data?.kind === 'library' ? 'C\'est un fichier de bibliothèque : importe-le dans Bibliothèque' : 'Aucun personnage dans ce fichier'); return 0; }
  const rows = chars.map((c, i) => {
    const here = c.id && getCharacter(c.id);
    let tag = 'nouveau', cls = 'new', note = 'Absent de ce téléphone', on = true;
    if (here) {
      const a = c.updatedAt || '', b = here.updatedAt || '';
      if (a === b) { tag = 'identique'; cls = 'same'; note = 'Déjà sur ce téléphone, sans changement'; on = false; }
      else if (a > b) { tag = 'mise à jour'; cls = ''; note = `Sur ce téléphone : niv. ${here.level}, ${b ? dateFr(b) : 'date inconnue'}. Remplacé par la version du fichier`; }
      else { tag = 'plus ancien'; cls = 'old'; note = `La version du téléphone est plus récente (niv. ${here.level}, ${dateFr(b)})`; on = false; }
    }
    return `<li><label><input type="checkbox" data-rs="${i}" ${on ? 'checked' : ''}>
      <span><b>${esc(c.name)}</b> niv. ${c.level}<small>${esc(note)}</small></span><span class="bk-tag ${cls}">${tag}</span></label></li>`;
  });
  const when = data.exportedAt ? `du <b>${dateFr(data.exportedAt)} à ${timeFr(data.exportedAt)}</b>` : '';
  const picked = await modal({
    title: 'Restaurer',
    body: `<p>Fichier ${when} : ${chars.length} personnage${chars.length > 1 ? 's' : ''}.</p><ul class="bk-list">${rows.join('')}</ul>
      <p class="hint">Avant de remplacer un personnage, sa version actuelle est gardée dans son Historique : rien n'est perdu.</p>`,
    buttons: [
      { label: 'Annuler', value: null },
      { label: 'Restaurer', primary: true, value: (d) => [...d.querySelectorAll('[data-rs]:checked')].map((x) => Number(x.dataset.rs)) },
    ],
  });
  if (!picked?.length) return 0;
  for (const i of picked) {
    const c = structuredClone(chars[i]);
    const here = c.id && getCharacter(c.id);
    if (here) {
      snapshot(here, 'Avant restauration d\'une sauvegarde');
      c.history = [...(c.history || []), ...here.history.filter((h) => !(c.history || []).some((x) => x.id === h.id))]
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    }
    if (!c.id) c.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    saveCharacter(c);
  }
  toast(`${picked.length} personnage${picked.length > 1 ? 's' : ''} restauré${picked.length > 1 ? 's' : ''}`);
  return picked.length;
}

/** iPhone / iPad dans Safari, appli pas installée sur l'écran d'accueil. */
export function iosNotInstalled() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  return ios && !standalone;
}

export function iosHelp() {
  modal({
    title: 'Installer sur iPhone',
    body: `<ol class="ios-steps">
      <li>Ouvre cette page dans <b>Safari</b>.</li>
      <li>Touche le bouton <b>Partager</b> (le carré avec une flèche vers le haut), en bas ou en haut de l'écran.</li>
      <li>Fais défiler et choisis <b>« Sur l'écran d'accueil »</b>.</li>
      <li>Touche <b>Ajouter</b>. L'appli apparaît avec les autres applis.</li>
    </ol>
    <p>Ouvre ensuite toujours l'appli depuis cette icône : tes personnages y sont gardés durablement.</p>
    <p class="hint">Si tu avais déjà des personnages dans Safari, sauvegarde-les d'abord (« Sauvegarder ailleurs »), puis restaure le fichier dans l'appli installée : Safari et l'appli installée ne partagent pas leur mémoire.</p>`,
  });
}
