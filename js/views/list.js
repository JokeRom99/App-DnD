// Écran d'accueil : liste des personnages.
import { allCharacters, exportPayload, importPayload } from '../store.js';
import { DB, nm } from '../data.js';
import { maxHP, race, subrace } from '../rules.js';
import { esc, download, toast } from '../ui.js';
import { heart, icon } from '../art.js';

export function renderList(app) {
  const chars = [...allCharacters()].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  app.innerHTML = `
    <header class="topbar">
      <h1>Compagnon D&amp;D</h1>
      <a class="icon-btn" href="#/infos" aria-label="Réglages et informations">⚙︎</a>
    </header>
    <main class="page">
      <section>
        <h2>Mes personnages</h2>
        ${chars.length ? `<ul class="char-list">${chars.map(card).join('')}</ul>`
          : '<p class="empty">Aucun personnage pour l\'instant. Crée ton premier héros !</p>'}
        <a class="button primary block" href="#/nouveau">＋ Créer un personnage</a>
        <a class="button block" href="#/biblio">${icon('i-book')}Bibliothèque (races, sous-races, sous-classes perso)</a>
      </section>
      <section class="card muted">
        <h3>Sauvegarde</h3>
        <p>Tes personnages sont enregistrés sur ce téléphone uniquement. Exporte-les régulièrement pour en garder une copie
          (ou pour les transférer sur un autre appareil).</p>
        <div class="row">
          <button id="export-all" ${chars.length ? '' : 'disabled'}>Exporter tout</button>
          <label class="button">Importer<input type="file" id="import" accept=".json,application/json" hidden></label>
        </div>
      </section>
      <section class="card muted">
        <h3>Bientôt</h3>
        <p>Outils du MJ : créateur de monstres et suivi d'initiative arrivent dans une prochaine version.</p>
      </section>
    </main>`;

  app.querySelector('#export-all')?.addEventListener('click', () => {
    download(`personnages-${new Date().toISOString().slice(0, 10)}.json`, exportPayload(allCharacters()));
  });
  app.querySelector('#import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const n = importPayload(await file.text());
      toast(n ? `${n} personnage(s) importé(s)` : 'Aucun personnage trouvé dans ce fichier');
      renderList(app);
    } catch {
      toast('Fichier illisible : ce n\'est pas un export de l\'application');
    }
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
