// Onglet Groupe : les personnages des joueurs (QR code, fichier ou saisie à la main).
import { DB, nm } from '../../../js/data.js';
import { esc, signed, toast, confirmBox } from '../../../js/ui.js';
import { SKILL_ORDER, summary } from '../../../js/mjcard.js';
import { db, save, getPlayer, upsertPlayer, removePlayer, newId } from '../store.js';
import { ABBR, abilityRow } from '../monsters.js';
import * as F from '../fight.js';
import { screen, gear } from '../nav.js';

export const passive = (p, skill = 'perception') => (p.skills ? 10 + p.skills[SKILL_ORDER.indexOf(skill)] : p.pp ?? 10);
/** PV à jour : ceux du combat en cours si le personnage y est. */
const hpOf = (p) => { const c = F.inFight(p); return c ? [c.hp, c.max] : [p.hp ?? p.max, p.max]; };
const meters = (ft) => String(Math.round(ft * 3) / 10).replace('.', ',');

export function renderGroup(app) {
  const main = screen(app, { tab: 'groupe', title: 'Groupe', actions: gear });
  const list = db().players;
  const langs = [...new Set(list.flatMap((p) => String(p.lang || '').split(/[,;]| et /)).map((l) => l.trim()).filter(Boolean).map((l) => l[0].toUpperCase() + l.slice(1)))].sort((a, b) => a.localeCompare(b, 'fr'));
  main.innerHTML = `
    <section class="card"><h3>Joueurs</h3>
      ${list.length ? `<table class="party"><thead><tr><th>Nom</th><th>CA</th><th>PV</th><th>Init.</th><th>Perc.</th><th>DD</th></tr></thead><tbody>
        ${list.map((p) => `<tr data-id="${esc(p.id)}"><th><a href="#/groupe/${encodeURIComponent(p.id)}">${esc(p.name)}</a><small>${esc(p.cls || '')} ${p.level || ''}</small></th>
          <td>${p.ac}</td><td>${hpOf(p)[0]}<small>/${hpOf(p)[1]}</small></td><td>${signed(p.init)}</td><td>${passive(p)}</td><td>${p.dc ?? '—'}</td></tr>`).join('')}</tbody></table>
        <p class="hint">Perc. : Perception passive. DD : jet de sauvegarde contre les sorts. Touche un nom pour la fiche complète.</p>
        ${langs.length ? `<p><b>Langues du groupe :</b> ${esc(langs.join(', '))}</p>` : ''}`
    : '<p class="empty">Aucun joueur. Demande à chacun d\'ouvrir sa fiche, menu ⋮, « Montrer au MJ », puis scanne son code.</p>'}
    </section>
    <a class="button primary block" href="#/groupe/scan">Scanner un QR code</a>
    <label class="button block">Importer un fichier de personnage<input type="file" id="file" accept=".json,.txt,application/json,text/plain" hidden></label>
    <a class="button block" href="#/groupe/nouveau">Saisir à la main</a>
    ${list.length ? '<button class="block" id="rest">Repos long : PV au maximum</button>' : ''}`;
  main.querySelector('#file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f && importFile(await f.text())) renderGroup(app);
  });
  main.querySelector('#rest')?.addEventListener('click', () => { for (const p of db().players) p.hp = p.max;
    if (db().players.some(F.inFight)) F.change((f) => { for (const c of f.list) if (c.kind === 'pc') Object.assign(c, { hp: c.max, temp: 0 }); });
    save(); renderGroup(app); toast('PV de tout le groupe au maximum'); });
}

/** Fichier exporté par l'app joueur (un ou plusieurs personnages). */
export function importFile(text) {
  let chars;
  try { const d = JSON.parse(text); chars = Array.isArray(d) ? d : d.characters; } catch { /* message plus bas */ }
  if (!Array.isArray(chars)) { toast('Ce fichier n\'est pas un export de personnages'); return false; }
  const ok = [];
  for (const ch of chars) {
    try { const card = summary(ch); upsertPlayer(card); ok.push(card.name); } catch (err) { console.warn('Personnage ignoré', err); }
  }
  toast(ok.length ? `Ajouté : ${ok.join(', ')}` : 'Aucun personnage lisible dans ce fichier');
  return ok.length > 0;
}

/** Fiche en lecture (aussi affichée pendant le combat). */
export function playerSheet(id) {
  const p = getPlayer(id);
  if (!p) return '<p class="hint">Ce joueur n\'est plus dans le groupe.</p>';
  const line = (t, v) => (v || v === 0 ? `<dt>${t}</dt><dd>${v}</dd>` : '');
  return `<div class="stat-block"><p class="hint"><i>${esc([p.race, p.cls].filter(Boolean).join(' · '))}${p.level ? ` niv. ${p.level}` : ''}</i>${p.player ? ` · joué par ${esc(p.player)}` : ''}</p>
    <dl class="meta">${line('CA', `<b>${p.ac}</b>`)}${line('PV', `<b>${hpOf(p)[0]}</b> / ${hpOf(p)[1]}`)}${line('Initiative', signed(p.init))}${line('Vitesse', p.speed ? `${meters(p.speed)} m` : '')}
      ${line('Perception passive', passive(p))}${p.skills ? line('Passives', `Investigation ${passive(p, 'investigation')}, Perspicacité ${passive(p, 'insight')}`) : ''}
      ${line('Sorts', p.dc ? `DD ${p.dc}${p.atk != null ? `, attaque ${signed(p.atk)}` : ''}` : '')}${line('Langues', esc(p.lang || ''))}</dl>
    ${p.ab ? `${abilityRow(p.ab, p.saves)}${p.saves ? '<p class="hint">Dernière ligne : jets de sauvegarde.</p>' : ''}` : ''}
    ${p.skills ? `<div class="mj-skills">${SKILL_ORDER.map((s, i) => [nm(DB.skillById[s]), p.skills[i]]).sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([n, v]) => `<span>${esc(n)} <b>${signed(v)}</b></span>`).join('')}</div>` : ''}
    ${p.notes ? `<p class="chosen">${esc(p.notes).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
}

export function renderPlayer(app, rawId) {
  const id = decodeURIComponent(rawId);
  const p = getPlayer(id);
  if (!p) { location.hash = '#/groupe'; return; }
  const main = screen(app, { tab: 'groupe', title: p.name, back: '#/groupe' });
  main.innerHTML = `<section class="card">${playerSheet(id)}</section>
    <label class="field">Notes du MJ <textarea name="notes" rows="4" placeholder="Secrets, objectifs, objets importants…">${esc(p.notes || '')}</textarea></label>
    <p class="hint">Fiche reçue ou modifiée le ${new Date(p.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}. Rescanner le code du joueur la met à jour et garde tes notes.</p>
    <div class="row two"><a class="button" href="#/groupe/${rawId}/modifier">Modifier</a><button class="danger" id="del">Retirer du groupe</button></div>`;
  main.querySelector('textarea').addEventListener('input', (e) => { p.notes = e.target.value; save(); });
  main.querySelector('#del').addEventListener('click', async () => {
    if (await confirmBox('Retirer', `Retirer ${p.name} du groupe ? Tes notes sur ce personnage seront perdues.`, 'Retirer', true)) { removePlayer(id); location.hash = '#/groupe'; }
  });
}

export function renderPlayerEdit(app, rawId) {
  const p = rawId ? getPlayer(decodeURIComponent(rawId)) : null;
  if (rawId && !p) { location.hash = '#/groupe'; return; }
  const v = p || { level: 1, ac: 10, max: 10, init: 0, speed: 30, ab: [10, 10, 10, 10, 10, 10] };
  const back = p ? `#/groupe/${rawId}` : '#/groupe';
  const main = screen(app, { tab: 'groupe', title: p ? `Modifier ${p.name}` : 'Nouveau joueur', back });
  const [hpNow, maxNow] = p ? hpOf(p) : [null, v.max];
  const num = (l, n, x, req = true) => `<label>${l}<input type="number" inputmode="numeric" name="${n}" value="${x ?? ''}" ${req ? 'required' : ''}></label>`;
  main.innerHTML = `<form>
    <label class="field">Nom du personnage <input name="name" required maxlength="40" value="${esc(v.name || '')}"></label>
    <div class="row two"><label class="field">Joueur <input name="player" maxlength="30" value="${esc(v.player || '')}"></label><label class="field">Race <input name="race" maxlength="40" value="${esc(v.race || '')}"></label></div>
    <label class="field">Classe <input name="cls" maxlength="60" value="${esc(v.cls || '')}"></label>
    <div class="base-grid">${num('Niveau', 'level', v.level)}${num('CA', 'ac', v.ac)}${num('PV actuels', 'hp', hpNow, false)}${num('PV max', 'max', maxNow)}${num('Initiative', 'init', v.init)}
      <label>Vitesse (m)<input name="speed" inputmode="decimal" pattern="\\s*\\d+([.,]\\d+)?\\s*" title="Par exemple 9 ou 7,5" maxlength="5" value="${v.speed ? meters(v.speed) : ''}"></label>
      ${num('Perc. passive', 'pp', passive(v))}${num('DD des sorts', 'dc', v.dc, false)}</div>
    <p class="hint">PV actuels vide : PV au maximum.</p>
    <h3>Caractéristiques</h3><div class="base-grid">${ABBR.map((a, i) => num(a, `ab${i}`, v.ab[i])).join('')}</div>
    <label class="field mj-gap">Langues <input name="lang" maxlength="120" value="${esc(v.lang || '')}"></label>
    ${p?.skills ? '<p class="hint">Les sauvegardes et compétences viennent du QR code : rescanne la fiche pour les mettre à jour.</p>' : ''}
    <button class="primary block">Enregistrer</button></form>`;
  main.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const n = (k, def) => { const i = parseInt(f[k], 10); return Number.isNaN(i) ? def : i; };
    const card = { ...v, id: p?.id || newId(), name: f.name.trim() || 'Sans nom', player: f.player.trim(), race: f.race.trim(), cls: f.cls.trim(), lang: f.lang.trim(),
      level: n('level', 1), ac: n('ac', 10), max: Math.max(1, n('max', 1)), init: n('init', 0), pp: n('pp', 10), dc: n('dc', null), ab: ABBR.map((_, i) => n(`ab${i}`, 10)) };
    card.hp = Math.max(0, Math.min(n('hp', card.max), card.max));
    const speed = f.speed.trim().replace(',', '.');
    if (speed !== (v.speed ? meters(v.speed).replace(',', '.') : '')) card.speed = Math.round(Number(speed) / 0.3);
    // dans le combat en cours aussi, pour ce qui vient d'être changé
    const c = p && F.inFight(p);
    if (c && (card.hp !== c.hp || card.max !== c.max || card.ac !== p.ac)) F.change(() => { Object.assign(c, { hp: card.hp, max: card.max }, card.ac !== p.ac && { ac: card.ac }); });
    if (card.skills) { card.skills = [...card.skills]; card.skills[SKILL_ORDER.indexOf('perception')] = card.pp - 10; }
    upsertPlayer(card);
    location.hash = `#/groupe/${encodeURIComponent(card.id)}`;
  });
}
