// Dégâts multiples : un montant, plusieurs cibles, chacune avec son jet de sauvegarde et ses résistances.
import { esc, toast, modal } from '../../../js/ui.js';
import * as F from '../fight.js';
import { monster } from '../monsters.js';
import { fold } from '../picker.js';
import { concentrationDialog } from './combat.js';

const TYPES = [['acid', 'Acide'], ['contondant', 'Contondants'], ['feu', 'Feu'], ['force', 'Force'], ['foudre', 'Foudre'], ['froid', 'Froid'], ['necroti', 'Nécrotiques'], ['perforant', 'Perforants'], ['poison', 'Poison'], ['psychi', 'Psychiques'], ['radiant', 'Radiants'], ['tonnerre', 'Tonnerre'], ['tranchant', 'Tranchants']];
/** « Feu », « Nécrotiques »… */
export const typeName = (t) => TYPES.find((x) => x[0] === t)?.[1] || '';
/** Pour une phrase : « dégâts de feu », « dégât nécrotique », « dégâts d'acide ». */
export function typeWords(t, n) {
  const l = typeName(t).toLowerCase();
  if (!l) return '';
  if (/s$/.test(l)) return ` ${n > 1 ? l : l.slice(0, -1)}`;
  return /^[aeiou]/.test(l) ? ` d'${l}` : ` de ${l}`;
}
export const typeOptions = (chosen = '', none = 'Non précisé') => `<option value="">${none}</option>${TYPES.map(([v, l]) => `<option value="${v}" ${v === chosen ? 'selected' : ''}>${l}</option>`).join('')}`;
const MODS = [['', 'Normal', 1], ['res', 'Résistant ½', 0.5], ['vul', 'Vulnérable ×2', 2], ['imm', 'Immunisé ×0', 0]];
const WORD = { res: 'résistance', vul: 'vulnérabilité', imm: 'immunité' };

/** Ce que la fiche dit de ce type de dégâts : { mod, maybe } ; maybe : le texte pose une condition (armes non magiques, sorts…), au MJ de juger. */
export function reaction(m, type) {
  if (!m || !type) return { mod: '' };
  const hit = (k, sure) => String(m[k] || '').split(';').some((part) => new RegExp(`\\b${type}`).test(fold(part)) && /magi|argent|adamant|sauf|sort|lumiere|tenebr|attaque|arme|\(/.test(fold(part)) !== sure);
  for (const k of ['imm', 'res', 'vul']) if (hit(k, true)) return { mod: k };
  return { mod: '', maybe: ['imm', 'res', 'vul'].some((k) => hit(k, false)) };
}

/** Dégâts d'une cible. On arrondit à l'inférieur à chaque moitié, le jet d'abord. */
export function zoneAmount(n, saved, onSave, mod) {
  const v = saved ? (onSave === 'none' ? 0 : Math.floor(n / 2)) : n;
  return Math.floor(v * MODS.find((x) => x[0] === mod)[2]);
}

/** Liste « infligé par ». */
export function byOptions(f, chosen) {
  return `<option value="">Non précisé</option>${f.list.map((c) => `<option value="${c.uid}" ${c.uid === chosen ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}`;
}

/** Ouvre la saisie. opts : { by, to } proposés (sinon : la créature dont c'est le tour, aucune cible). Renvoie vrai si des dégâts ont été appliqués. */
export async function zoneDialog({ by = F.fight().turn, to = [] } = {}) {
  const f = F.fight();
  const list = f.list.filter((c) => !F.isOut(c));
  const line = (c) => {
    const m = c.kind === 'm' && monster(c.ref);
    const def = m ? [['Vulnérable', m.vul], ['Résiste', m.res], ['Immunisé', m.imm]].filter((x) => x[1]).map(([t, x]) => `<b>${t} :</b> ${esc(x)}`).join('<br>') : '';
    return `<li class="zn" data-uid="${c.uid}"><label class="zn-name"><input type="checkbox" name="to" value="${c.uid}" ${to.includes(c.uid) ? 'checked' : ''}><span>${esc(c.name)} <small>${c.hp} PV</small></span><output></output></label>
      <div class="zn-opts"><label class="chip"><input type="checkbox" name="s-${c.uid}" value="1">Jet réussi</label>
      <select name="m-${c.uid}" aria-label="Résistance de ${esc(c.name)}">${MODS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      ${def ? `<p class="hint">${def}</p>` : ''}</div></li>`;
  };
  const read = (d) => {
    const fd = new FormData(d.querySelector('form'));
    const n = Math.min(9999, Math.max(0, parseInt(fd.get('n'), 10) || 0));
    return { by: fd.get('by') || null, type: fd.get('type'), n, hits: fd.getAll('to').map((uid) => {
      const saved = fd.get(`s-${uid}`) === '1';
      const mod = fd.get(`m-${uid}`);
      return { uid, n: zoneAmount(n, saved, fd.get('half'), mod), why: [saved && 'jet réussi', WORD[mod]].filter(Boolean).join(', ') };
    }) };
  };
  const r = await modal({
    title: 'Dégâts multiples',
    body: `<label class="field">Infligés par <select name="by">${byOptions(f, by)}</select></label>
      <div class="row two zn-top"><label class="field">Dégâts <input type="number" inputmode="numeric" name="n" min="0" max="9999" placeholder="Total" enterkeyhint="done"></label>
      <label class="field">Type <select name="type">${typeOptions()}</select></label></div>
      <p class="zn-q">Si le jet de sauvegarde est réussi :</p>
      <div class="segmented"><label><input type="radio" name="half" value="half" checked> Moitié</label><label><input type="radio" name="half" value="none"> Aucun dégât</label></div>
      <h4>Cibles</h4>
      <div class="chips"><button type="button" class="chip" data-all="foe">Tous les monstres</button><button type="button" class="chip" data-all="pc">Tous les joueurs</button><button type="button" class="chip" data-all="">Aucune</button></div>
      <ul class="zn-list">${list.map(line).join('')}</ul>`,
    buttons: [{ label: 'Annuler', value: null }, { label: 'Appliquer', primary: true, value: read }],
    onOpen: (d) => {
      d.classList.add('zone-dlg');
      const ok = d.querySelector('footer .primary');
      const draw = () => {
        const v = read(d);
        for (const li of d.querySelectorAll('.zn')) {
          const h = v.hits.find((x) => x.uid === li.dataset.uid);
          li.classList.toggle('on', !!h);
          li.querySelector('.zn-opts').hidden = !h;
          li.querySelector('output').textContent = h && v.n ? `−${h.n}` : '';
        }
        ok.disabled = !v.n || !v.hits.length;
        ok.textContent = v.hits.length ? `Appliquer (${v.hits.length})` : 'Appliquer';
      };
      // le type choisi règle les résistances d'après les fiches, sauf celles réglées à la main
      const guess = () => {
        const type = d.querySelector('[name=type]').value;
        for (const c of list) {
          const s = d.querySelector(`[name="m-${c.uid}"]`);
          const x = reaction(c.kind === 'm' && monster(c.ref), type);
          if (!s.dataset.hand) s.value = x.mod;
          s.closest('.zn').classList.toggle('maybe', !!x.maybe);
        }
      };
      draw();
      d.addEventListener('input', (e) => {
        if (e.target.name === 'type') guess();
        if (e.target.name.startsWith('m-')) e.target.dataset.hand = '1';
        draw();
      });
      d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
      d.addEventListener('click', (e) => {
        const b = e.target.closest('[data-all]');
        if (!b) return;
        const k = b.dataset.all;
        for (const c of list) {
          const box = d.querySelector(`[name=to][value="${c.uid}"]`);
          if (!k) box.checked = false; else if ((c.kind === 'pc') === (k === 'pc')) box.checked = true;
        }
        d.setAttribute('data-dirty', '');
        draw();
      });
    },
  });
  if (!r?.n || !r.hits.length) return false;
  const conc = [];
  F.change(() => {
    for (const h of r.hits) {
      const c = F.creature(h.uid);
      const dc = F.damage(c, h.n, { by: r.by, why: h.why, type: r.type });
      if (dc) conc.push([c, dc]);
    }
  });
  const lost = conc.filter((x) => x[1] === 'lost').map(([c]) => c.name);
  toast(lost.length ? `Concentration perdue : ${lost.join(', ')}` : `Dégâts appliqués à ${r.hits.length} cible${r.hits.length > 1 ? 's' : ''}`);
  for (const [c, dc] of conc) if (dc !== 'lost') await concentrationDialog(c, dc);
  return true;
}
