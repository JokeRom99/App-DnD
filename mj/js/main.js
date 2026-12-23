// Point d'entrée de l'app MJ : chargement des données et navigation entre les écrans.
import { loadData } from '../../js/data.js';
import { installSprite } from '../../js/art.js';
import { installSwipe } from './swipe.js';
import { loadMonsters } from './monsters.js';
import { renderCombat, renderLaunch } from './views/combat.js';
import { renderJournal } from './views/journal.js';
import { renderStats } from './views/stats.js';
import { renderCreature } from './views/creature.js';
import { renderEncounter } from './views/encounter.js';
import { renderGroup, renderPlayer, renderPlayerEdit } from './views/group.js';
import { renderScan } from './views/scan.js';
import { renderBestiary, renderResults } from './views/bestiary.js';
import { renderMonster, renderMonsterEdit } from './views/monster.js';
import { renderImport } from './views/import.js';
import { renderRules } from './views/rules.js';
import { renderAbout } from './views/about.js';

const app = document.getElementById('app');
installSprite();

function route() {
  const [a, b, c] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  try {
    if (a === 'groupe' && b === 'scan') return renderScan(app);
    if (a === 'groupe' && b === 'nouveau') return renderPlayerEdit(app, null);
    if (a === 'groupe' && b) return c === 'modifier' ? renderPlayerEdit(app, b) : renderPlayer(app, b);
    if (a === 'groupe') return renderGroup(app);
    if (a === 'bestiaire') return b === 'liste' ? renderResults(app) : renderBestiary(app);
    if (a === 'monstre' && b === 'importer') return renderImport(app, c);
    if (a === 'monstre' && b === 'nouveau') return renderMonsterEdit(app, 'nouveau');
    if (a === 'monstre' && b) return c === 'modifier' || c === 'copie' ? renderMonsterEdit(app, c, b) : renderMonster(app, b);
    if (a === 'regles') return renderRules(app);
    if (a === 'infos') return renderAbout(app);
    if (a === 'rencontre' && b) return renderEncounter(app, b);
    if (a === 'lancer') return renderLaunch(app, b);
    if (a === 'journal') return renderJournal(app, b);
    if (a === 'stats') return renderStats(app, b);
    if (a === 'combat' && b) return renderCreature(app, b);
    return renderCombat(app);
  } catch (err) {
    console.error(err);
    app.innerHTML = '<div class="page"><p class="error"></p><a class="button" href="#/combat">Retour</a></div>';
    app.querySelector('.error').textContent = `Une erreur est survenue : ${err.message}`;
  }
}

async function start() {
  try {
    await Promise.all([loadData(), loadMonsters()]);
  } catch {
    app.innerHTML = '<div class="page"><p class="error">Impossible de charger les données. Vérifie ta connexion puis recharge la page.</p></div>';
    return;
  }
  window.addEventListener('hashchange', route);
  route();
  installSwipe();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

if ('serviceWorker' in navigator) {
  const hadController = navigator.serviceWorker.controller?.scriptURL.endsWith('/mj/sw.js');
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); });
}

// Une fenêtre où l'on a commencé à saisir ne se ferme pas en touchant à côté : il faut choisir un bouton
document.addEventListener('input', (e) => { e.target.closest?.('dialog.modal')?.setAttribute('data-dirty', ''); });
document.addEventListener('click', (e) => { if (e.target.matches?.('dialog.modal[data-dirty]')) e.stopPropagation(); }, true);

start();
