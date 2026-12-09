// Point d'entrée : chargement des données et navigation entre les écrans.
import { loadData } from './data.js';
import { renderList } from './views/list.js';
import { renderCreate } from './views/create.js';
import { renderSheet } from './views/sheet.js';
import { renderLevelUp } from './views/levelup.js';
import { renderHistory } from './views/history.js';
import { renderAbout } from './views/about.js';
import { renderLibrary } from './views/library.js';
import { installSprite } from './art.js';
import { sharedState, setSharedUrl, refreshShared, takeInvite } from './library.js';
import { toast } from './ui.js';

const app = document.getElementById('app');
installSprite();

async function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/').filter(Boolean);
  window.scrollTo(0, 0);
  try {
    if (parts[0] === 'nouveau') return renderCreate(app);
    if (parts[0] === 'perso' && parts[1]) {
      if (parts[2] === 'niveau') return renderLevelUp(app, parts[1]);
      if (parts[2] === 'historique') return renderHistory(app, parts[1], parts[3]);
      return renderSheet(app, parts[1], parts[2]);
    }
    if (parts[0] === 'infos') return renderAbout(app);
    if (parts[0] === 'biblio') return renderLibrary(app, parts);
    return renderList(app);
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="page"><p class="error">Une erreur est survenue : ${String(err.message)}</p>
      <a class="button" href="#/">Retour à l'accueil</a></div>`;
  }
}

/** Bibliothèque partagée : invitation (?bib=…) puis mise à jour à chaque ouverture, sans bloquer l'affichage. */
async function syncShared() {
  const invite = takeInvite();
  let r;
  try {
    if (invite) r = await setSharedUrl(invite);
    else if (sharedState().url) r = await refreshShared();
  } catch (err) { r = { ok: false, error: err.message }; }
  if (!r) return;
  if (invite) toast(r.ok ? `Bibliothèque partagée ajoutée : ${r.count} élément(s)` : `Invitation : ${r.error}`);
  // Redessine seulement les écrans sans saisie en cours.
  const screen = location.hash.replace(/^#\/?/, '').split('/')[0];
  if ((invite || r.changed) && (screen === '' || screen === 'biblio') && !location.hash.match(/biblio\/[a-z]+\/./)) route();
}

async function start() {
  try {
    await loadData();
  } catch (err) {
    app.innerHTML = '<div class="page"><p class="error">Impossible de charger les données. Vérifie ta connexion puis recharge la page.</p></div>';
    return;
  }
  window.addEventListener('hashchange', route);
  route();
  syncShared();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

if ('serviceWorker' in navigator) {
  // Nouvelle version installée : on recharge une fois pour l'afficher tout de suite.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  });
}

start();
