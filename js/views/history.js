// Historique des versions d'un personnage : consulter et restaurer.
import { DB, nm, ABILITIES, abbr, spellById } from '../data.js';
import * as R from '../rules.js';
import { getCharacter, saveCharacter, snapshot } from '../store.js';
import { esc, confirmBox, toast } from '../ui.js';

const fmt = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export function renderHistory(app, id, versionId) {
  const ch = getCharacter(id);
  if (!ch) { location.hash = '#/'; return; }
  const versions = [...(ch.history || [])].reverse();
  const v = versionId && versions.find((x) => x.id === versionId);

  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="${v ? `#/perso/${id}/historique` : `#/perso/${id}`}" aria-label="Retour">‹</a>
      <h1>${v ? esc(v.label) : 'Historique des versions'}</h1>
    </header>
    <main class="page">${v ? versionDetail(v) : versionList(ch, versions)}</main>`;

  app.querySelector('[data-restore]')?.addEventListener('click', async () => {
    if (!await confirmBox('Restaurer cette version',
      `${ch.name} reviendra à l'état « ${v.label} » (niveau ${v.level}). La version actuelle sera d'abord sauvegardée dans l'historique.`,
      'Restaurer')) return;
    snapshot(ch, `Avant restauration (niveau ${ch.level})`);
    const history = ch.history;
    const restored = { ...structuredClone(v.data), id: ch.id, history, log: ch.log || [] };
    R.log(restored, `Version restaurée : « ${v.label} » (niveau ${v.level}).`, 'level');
    saveCharacter(restored);
    toast('Version restaurée');
    location.hash = `#/perso/${id}`;
  });
}

function versionList(ch, versions) {
  if (!versions.length) return '<p class="empty">Aucune version enregistrée.</p>';
  return `<p class="hint">Une version est enregistrée à la création, avant chaque montée de niveau, et quand tu le demandes
      (menu ⋮ → Sauvegarder une version).</p>
    <ul class="char-list">${versions.map((x) => `<li><a class="char-card" href="#/perso/${ch.id}/historique/${x.id}">
      <span class="char-name">${esc(x.label)}</span>
      <span class="char-sub">Niveau ${x.level} · ${fmt(x.date)}</span></a></li>`).join('')}</ul>`;
}

function versionDetail(v) {
  const ch = v.data;
  // Valeurs par défaut pour une ancienne version incomplète.
  ch.counters ||= []; ch.used ||= {}; ch.spells ||= { known: [], prepared: [] };
  const c = R.cls(ch);
  return `
    <section class="card">
      <h3>${esc(ch.name)}</h3>
      <p>${esc(nm(R.race(ch)))} · ${esc(nm(c))} niveau ${ch.level}${R.subclass(ch) ? ` · ${esc(nm(R.subclass(ch)))}` : ''}</p>
      <p class="hint">Enregistrée le ${fmt(v.date)}</p>
      <p><b>PV max :</b> ${R.maxHP(ch)} · <b>CA :</b> ${R.armorClass(ch)} · <b>Maîtrise :</b> +${R.profBonus(ch)}</p>
      <p><b>Caractéristiques :</b> ${ABILITIES.map((a) => `${abbr(a)} ${R.score(ch, a)}`).join(' · ')}</p>
      <p><b>Compétences :</b> ${esc(ch.skillProfs.map((s) => nm(DB.skillById[s])).join(', '))}</p>
      ${ch.spells.known.length ? `<p><b>Sorts :</b> ${esc(ch.spells.known.map((s) => nm(spellById(s, ch)) || s).join(', '))}</p>` : ''}
      <p><b>Capacités :</b> ${esc(R.currentFeatures(ch).map((f) => f.name).join(', '))}</p>
    </section>
    <button class="primary block" data-restore>Restaurer cette version</button>`;
}
