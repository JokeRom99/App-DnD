// Écran d'accueil : liste des personnages.
import { allCharacters } from '../store.js';
import { DB, nm } from '../data.js';
import { maxHP, race, subrace } from '../rules.js';
import { esc } from '../ui.js';
import { backupAlert, backupStatus, backupDialog, restoreFromText, iosNotInstalled, iosHelp } from '../backup.js';
import { heart, icon } from '../art.js';

export function renderList(app) {
  const chars = [...allCharacters()].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  const alert = backupAlert();
  const status = backupStatus();
  app.innerHTML = `
    <header class="topbar">
      <h1>Compagnon D&amp;D</h1>
      <a class="icon-btn" href="#/infos" aria-label="Réglages et informations">⚙︎</a>
    </header>
    <main class="page">
      ${iosNotInstalled() ? `<div class="ios-alert"><span class="ico">📱</span><span class="t"><b>Sur iPhone, installe l'appli</b> sur l'écran d'accueil.
        Sinon, Safari peut effacer tes personnages après 7 jours sans visite. <a href="#" id="ios-help">Comment faire ?</a></span></div>` : ''}
      ${alert ? `<div class="bk-alert"><span class="ico">⚠️</span><span class="t">${alert}</span><button id="bk-alert">Sauvegarder</button></div>` : ''}
      <section>
        <h2>Mes personnages</h2>
        ${chars.length ? `<ul class="char-list">${chars.map(card).join('')}</ul>`
          : '<p class="empty">Aucun personnage pour l\'instant. Crée ton premier héros !</p>'}
        <a class="button primary block" href="#/nouveau">＋ Créer un personnage</a>
        <a class="button block" href="#/biblio">${icon('i-book')}Bibliothèque (races, sous-races, sous-classes perso)</a>
      </section>
      <section class="card bk-card">
        <h3>Sauvegarde</h3>
        ${chars.length ? `<p class="bk-status ${status.ok ? 'ok' : ''}"><span class="dot"></span><span>${status.html}</span></p>` : ''}
        <p>Tes personnages sont rangés sur ce téléphone. Envoie-toi une copie de temps en temps : si le téléphone est perdu ou vidé,
          tu pourras tout récupérer.</p>
        <button class="primary block" id="bk-send" ${chars.length ? '' : 'disabled'}>📤 Sauvegarder ailleurs</button>
        <label class="button block">📥 Restaurer depuis un fichier<input type="file" id="import" accept=".json,.txt,application/json,text/plain" hidden></label>
      </section>
    </main>`;

  const again = () => renderList(app);
  app.querySelector('#ios-help')?.addEventListener('click', (e) => { e.preventDefault(); iosHelp(); });
  for (const sel of ['#bk-alert', '#bk-send']) app.querySelector(sel)?.addEventListener('click', () => backupDialog());
  app.querySelector('#import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    if (await restoreFromText(await file.text())) again();
  });
}

function card(ch) {
  const c = DB.classById[ch.classId];
  const r = subrace(ch) || race(ch);
  const max = maxHP(ch);
  return `<li><a class="char-card" href="#/perso/${ch.id}">
    <span class="char-name">${esc(ch.name)}</span>
    <span class="char-sub">${esc(nm(r))} · ${esc(nm(c))} niv. ${ch.level}</span>
    <span class="char-hp">${heart(ch.hp.current / max, (ch.hp.temp || 0) / max)}${ch.hp.current}/${max}</span>
  </a></li>`;
}
