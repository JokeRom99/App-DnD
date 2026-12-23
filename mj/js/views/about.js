// Réglages, sauvegarde et sources de l'app MJ.
import { esc, download, toast, confirmBox } from '../../../js/ui.js';
import { db, exportAll, readBackup, restoreAll } from '../store.js';
import { refreshMonsters } from '../monsters.js';
import { clearUndo } from '../fight.js';
import { MJ_VERSION } from '../version.js';
import { screen } from '../nav.js';

export function renderAbout(app) {
  const main = screen(app, { tab: '', title: 'Réglages et infos', back: '#/combat' });
  const n = db();
  const ext = (href, t) => `<a href="${href}" target="_blank" rel="noopener">${t}</a>`;
  main.innerHTML = `
    <section class="card"><h3>Sauvegarde</h3>
      <p>Tes données sont rangées sur cet appareil : ${n.players.length} joueur${n.players.length > 1 ? 's' : ''}, ${n.encounters.length} rencontre${n.encounters.length > 1 ? 's' : ''}, ${n.custom.length} monstre${n.custom.length > 1 ? 's' : ''} personnalisé${n.custom.length > 1 ? 's' : ''}${n.fight ? ', un combat en cours' : ''}. Garde une copie ailleurs de temps en temps.</p>
      <button class="primary block" id="out">Sauvegarder dans un fichier</button>
      <label class="button block">Restaurer depuis un fichier<input type="file" id="in" accept=".json,.txt,application/json,text/plain" hidden></label></section>
    <section class="card"><h3>Installer l'application</h3>
      <p>Android (Chrome) : menu <b>⋮</b> → <b>Ajouter à l'écran d'accueil</b>. iPhone (Safari) : bouton Partager → <b>Sur l'écran d'accueil</b>. Elle fonctionne ensuite sans connexion.</p>
      <p class="hint">Sur iPhone, installe-la vraiment : sinon Safari peut effacer tes données après 7 jours sans visite.</p></section>
    <section class="card"><h3>Sources et licence</h3>
      <p>Ce travail comprend la documentation tirée du Document de Référence du Système 5.1 (« SRD 5.1 ») par Wizards of the Coast LLC et disponible à l'adresse
        ${ext('https://dnd.wizards.com/fr/resources/systems-reference-document', 'dnd.wizards.com')}. Le SRD 5.1 est distribué en vertu de la licence
        ${ext('https://creativecommons.org/licenses/by/4.0/legalcode.fr', 'Creative Commons Attribution 4.0 International')}.</p>
      <p>Les fiches de monstres reprennent le texte français du SRD 5.1, mis en forme pour l'application et corrigé de quelques coquilles ; les règles de l'écran du MJ en sont des résumés.
        Noms anglais et vérifications : ${ext('https://github.com/5e-bits/5e-database', '5e-bits/5e-database')} (licence MIT).</p>
      <p>Les fiches courtes ne donnent que des chiffres, relevés sur ${ext('https://www.aidedd.org/', 'AideDD')} ; leurs capacités se lisent là-bas.</p>
      <p>Lecture des QR codes : ${ext('https://github.com/cozmo/jsQR', 'jsQR')} (Apache-2.0).</p>
      <p class="hint">Application non officielle, sans lien avec Wizards of the Coast. Dungeons &amp; Dragons est une marque de Wizards of the Coast.</p></section>
    <p class="app-version">Version ${esc(MJ_VERSION)}</p>`;
  main.querySelector('#out').addEventListener('click', () => { download(`mj-${new Date().toISOString().slice(0, 10)}.json`, exportAll()); toast('Fichier enregistré dans Téléchargements'); });
  main.querySelector('#in').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let d;
    try { d = readBackup(await f.text()); } catch { toast('Ce fichier n\'est pas une sauvegarde de l\'app MJ'); return; }
    if (await confirmBox('Restaurer', `Remplacer toutes les données actuelles par cette sauvegarde (${d.players.length} joueur(s), ${d.encounters.length} rencontre(s), ${d.custom.length} monstre(s) personnalisé(s)) ?`, 'Remplacer', true)) {
      restoreAll(d);
      clearUndo();
      refreshMonsters();
      toast('Sauvegarde restaurée');
      renderAbout(app);
    }
  });
}
