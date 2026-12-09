// Réglages, licence et sources.
import { settings, saveSettings } from '../store.js';
import { toast } from '../ui.js';
import { APP_VERSION } from '../version.js';

export function renderAbout(app) {
  const s = settings();
  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="#/" aria-label="Retour">‹</a>
      <h1>Réglages et infos</h1>
    </header>
    <main class="page">
      <section class="card">
        <h3>Langue du contenu de jeu</h3>
        <p>L'interface est en français. Pour les noms de classes, races, compétences, etc. :</p>
        <div class="segmented" role="radiogroup">
          <label><input type="radio" name="lang" value="fr" ${s.lang !== 'en' ? 'checked' : ''}> Français</label>
          <label><input type="radio" name="lang" value="en" ${s.lang === 'en' ? 'checked' : ''}> English</label>
        </div>
        <p class="hint">Les descriptions des capacités sont encore en anglais. Celles des sorts sont en français
          si ta bibliothèque contient leur traduction.</p>
      </section>
      <section class="card">
        <h3>Sorts</h3>
        <label class="radio inline"><input type="checkbox" name="tasha" ${s.tasha !== false ? 'checked' : ''}>
          Classes optionnelles du Tasha</label>
        <p class="hint">Ajoute aux listes de sorts des classes les sorts que le Chaudron de Tasha leur ouvre
          (s'ils sont dans ta bibliothèque).</p>
      </section>
      <section class="card">
        <h3>Installer l'application</h3>
        <p>Dans Chrome sur Android : menu <b>⋮</b> → <b>Ajouter à l'écran d'accueil</b> (ou <b>Installer l'application</b>).
          Elle fonctionnera ensuite sans connexion internet.</p>
      </section>
      <section class="card">
        <h3>Sources et licence</h3>
        <p>Cette application contient du contenu du <b>System Reference Document 5.1</b> (« SRD 5.1 »)
          de Wizards of the Coast LLC, disponible à l'adresse
          <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">dnd.wizards.com</a>.
          Le SRD 5.1 est publié sous licence
          <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">Creative Commons Attribution 4.0 International</a>.</p>
        <p>Données structurées issues du projet
          <a href="https://github.com/5e-bits/5e-database" target="_blank" rel="noopener">5e-bits/5e-database</a> (licence MIT).</p>
        <p>Les liens « Plus d'infos » renvoient vers <a href="https://www.aidedd.org/" target="_blank" rel="noopener">AideDD</a>,
          un site indépendant ; son contenu n'est pas copié dans l'application.</p>
        <p class="hint">Application non officielle, sans lien avec Wizards of the Coast.
          Dungeons &amp; Dragons est une marque de Wizards of the Coast.</p>
      </section>
      <p class="app-version">Version ${APP_VERSION}</p>
    </main>`;
  app.querySelectorAll('input[name=lang]').forEach((input) => input.addEventListener('change', () => {
    saveSettings({ ...settings(), lang: input.value });
    toast('Langue enregistrée');
  }));
  app.querySelector('input[name=tasha]').addEventListener('change', (e) => {
    saveSettings({ ...settings(), tasha: e.target.checked });
    toast(e.target.checked ? 'Classes du Tasha activées' : 'Classes du Tasha désactivées');
  });
}
