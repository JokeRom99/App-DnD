// Import d'une fiche AideDD : collée ici, ou reçue par le menu Partager du téléphone.
import { esc, toast, confirmBox } from '../../../js/ui.js';
import { drafts } from '../store.js';
import { monster, MONSTERS } from '../monsters.js';
import { fold } from '../picker.js';
import { readSheet, htmlToText } from '../import.js';
import { screen } from '../nav.js';

/** Texte déposé par le service worker après un partage ; il n'est lu qu'une fois. */
async function shared() {
  try {
    const cache = await caches.open('mj-partage');
    const hit = await cache.match('partage');
    if (!hit) return null;
    await cache.delete('partage');
    return await hit.json();
  } catch { return null; }
}

export async function renderImport(app, id) {
  const from = id ? monster(id) : null;
  const main = screen(app, { tab: 'bestiaire', title: 'Importer une fiche', back: from ? `#/monstre/${id}` : '#/monstre/nouveau' });
  const page = from?.aide ? `https://www.aidedd.org/dnd/monstres.php?vf=${encodeURIComponent(from.aide)}` : 'https://www.aidedd.org/regles/liste-monstres/';
  main.innerHTML = `
    <section class="card"><h3>${from ? esc(from.fr) : 'Depuis AideDD'}</h3>
      <ol class="imp-steps"><li><a href="${page}" target="_blank" rel="noopener">${from?.aide ? 'Ouvre sa fiche AideDD ↗' : 'Ouvre la fiche du monstre sur AideDD ↗'}</a></li>
        <li>Appuie longuement sur le texte, puis <b>Tout sélectionner</b> et <b>Copier</b>.</li>
        <li>Reviens ici et touche <b>Coller la fiche</b>.</li></ol>
      <button type="button" class="primary block" id="paste">Coller la fiche</button>
      <p class="error" id="bad" role="alert" hidden></p>
      <label class="field mj-gap">Ou colle le texte ici <textarea id="txt" rows="6" autocomplete="off"></textarea></label>
      <button type="button" class="block" id="read">Lire ce texte</button></section>
    <p class="hint">Sur Android, tu peux aussi sélectionner tout le texte de la fiche puis choisir <b>Partager → Compagnon MJ</b>.</p>
    <p class="hint">L'import lit les fiches en français des règles 2014. Le monstre reste sur cet appareil, dans « Mes monstres » et dans tes sauvegardes : garde-les pour toi.</p>`;
  const $ = (s) => main.querySelector(s);
  const bad = (t) => { $('#bad').textContent = t; $('#bad').hidden = false; };

  const use = async (text, html) => {
    // la copie mise en forme distingue mieux les noms des capacités ; à défaut, le texte brut
    const r = (html && readSheet(htmlToText(html))) || readSheet(text);
    if (!r) {
      if (text && !$('#txt').value) $('#txt').value = text;
      bad(!text?.trim() && !html ? 'Rien à coller : copie d\'abord le texte de la fiche.' : /^\s*https?:\/\/\S+\s*$/.test(text || '') ? 'Seule l\'adresse de la page est arrivée. Sélectionne d\'abord tout le texte de la fiche.'
        : 'Je ne reconnais pas une fiche. Il faut tout le texte de la page AideDD en français (règles 2014), du nom du monstre jusqu\'à la fin.');
      return;
    }
    if (drafts.get('nouveau:') && !await confirmBox('Remplacer le brouillon', 'Tu as déjà un monstre en cours de création, pas encore enregistré. La fiche importée le remplacera.', 'Remplacer', true)) return;
    const { m, missing, bare } = r;
    const name = fold(m.fr).replace(',', '');
    const src = from && (!m.fr || fold(from.fr).replace(',', '') === name) ? from : MONSTERS.find((x) => !x.own && fold(x.fr).replace(',', '') === name);
    if (src) Object.assign(m, { fr: m.fr || src.fr, base: src.fr, aide: src.aide, env: src.env, pla: src.pla });
    const n = ['tr', 'act', 'rea', 'leg'].reduce((t, k) => t + (m[k]?.length || 0), 0);
    const list = (l) => (l.length > 6 ? `${l.slice(0, 6).join(', ')}…` : l.join(', '));
    m.imported = [`Fiche lue : ${n} capacité${n > 1 ? 's' : ''}. Relis-la, puis enregistre en bas de page.`,
      missing.length ? `Introuvable, à remplir : ${missing.join(', ')}.` : '',
      bare.length ? `AideDD ne donne que le nom de : ${list(bare)}. Complète ${bare.length > 1 ? 'leur texte' : 'son texte'} si tu en as besoin.` : ''].filter(Boolean);
    drafts.set('nouveau:', m);
    location.replace('#/monstre/nouveau');
  };

  $('#paste').addEventListener('click', async () => {
    try {
      const [item] = await navigator.clipboard.read();
      const get = async (t) => (item?.types.includes(t) ? (await item.getType(t)).text() : '');
      await use(await get('text/plain'), await get('text/html'));
    } catch {
      $('#txt').focus();
      toast('Le téléphone ne donne pas accès à la copie : colle-la dans la case');
    }
  });
  $('#txt').addEventListener('paste', (e) => {
    const html = e.clipboardData?.getData('text/html');
    const text = e.clipboardData?.getData('text/plain');
    if (!readSheet(text) && !(html && readSheet(htmlToText(html)))) return; // extrait : on laisse coller normalement
    e.preventDefault();
    use(text, html);
  });
  $('#read').addEventListener('click', () => use($('#txt').value));

  const s = await shared();
  if (s && main.isConnected) use([s.text, s.url].filter(Boolean).join('\n') || s.title || '');
}
