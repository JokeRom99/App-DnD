// Petits outils d'interface : création de HTML, fenêtres, messages.

/** Échappe le texte pour l'insérer sans risque dans du HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** Transforme un texte de règles (tableau de paragraphes) en HTML lisible. */
export function paragraphs(list) {
  if (!list) return '';
  if (typeof list === 'string') list = [list];
  let html = '';
  let inList = false;
  let table = [];
  const flushTable = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^\|\s*-/.test(r));
    html += '<table class="rules-table">' + rows.map((r, i) => {
      const cells = r.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
      const tag = i === 0 ? 'th' : 'td';
      return `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
    }).join('') + '</table>';
    table = [];
  };
  for (const raw of list) {
    for (const line of String(raw).split('\n')) {
      if (line.trim().startsWith('|')) {
        // Une ligne |---| après des lignes de données : la ligne précédente est l'en-tête d'une nouvelle table.
        if (/^\|\s*-/.test(line.trim()) && table.length > 2) { const head = table.pop(); flushTable(); table.push(head); }
        table.push(line.trim());
        continue;
      }
      flushTable();
      if (!line.trim()) continue;
      if (line.startsWith('- ') || line.startsWith('* ')) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${inline(line.slice(2))}</li>`;
        continue;
      }
      if (inList) { html += '</ul>'; inList = false; }
      if (line.startsWith('#')) { html += `<h4>${inline(line.replace(/^#+\s*/, ''))}</h4>`; continue; }
      html += `<p>${inline(line)}</p>`;
    }
  }
  flushTable();
  if (inList) html += '</ul>';
  return html;
}

function inline(text) {
  return esc(text).replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
}

export function signed(n) {
  return (n >= 0 ? '+' : '') + n;
}

export function $(selector, root = document) { return root.querySelector(selector); }
export function $$(selector, root = document) { return [...root.querySelectorAll(selector)]; }

let toastTimer;
export function toast(message) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/**
 * Ouvre une fenêtre. `body` est du HTML. `buttons` : [{label, value, primary, danger}].
 * Renvoie une promesse avec la valeur du bouton choisi (null si fermée).
 * `value` peut être une fonction qui reçoit la fenêtre (pour lire un champ).
 */
export function modal({ title, body, buttons = [{ label: 'Fermer', value: null }], onOpen }) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.innerHTML = `
      <form method="dialog">
        <header><h3>${esc(title)}</h3></header>
        <div class="modal-body">${body}</div>
        <footer>${buttons.map((b, i) => `<button type="submit" value="${i}"
          class="${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}">${esc(b.label)}</button>`).join('')}</footer>
      </form>`;
    // une fenêtre où l'on tape au clavier s'ouvre en haut de l'écran, pour ne pas être cachée par le clavier
    if (dlg.querySelector('.modal-body input:not([type=checkbox]):not([type=radio]):not([type=file]), .modal-body textarea')) dlg.classList.add('with-input');
    document.body.append(dlg);
    let result = null;
    dlg.querySelector('form').addEventListener('submit', (e) => {
      const b = buttons[Number(e.submitter?.value)];
      result = b ? (typeof b.value === 'function' ? b.value(dlg) : b.value) : null;
    });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    if (onOpen) onOpen(dlg);
    dlg.showModal();
  });
}

export async function confirmBox(title, text, okLabel = 'Confirmer', danger = false) {
  const r = await modal({
    title, body: `<p>${esc(text)}</p>`,
    buttons: [{ label: 'Annuler', value: false }, { label: okLabel, value: true, primary: !danger, danger }],
  });
  return r === true;
}

/** Demande un nombre. Renvoie null si annulé. */
export async function askNumber(title, text, initial = '') {
  const r = await modal({
    title,
    body: `<p>${esc(text)}</p><input type="number" inputmode="numeric" name="n" value="${esc(initial)}" class="big-input">`,
    buttons: [{ label: 'Annuler', value: null },
      { label: 'Valider', primary: true, value: (d) => d.querySelector('[name=n]').value }],
    onOpen: (d) => setTimeout(() => d.querySelector('[name=n]').select(), 50),
  });
  if (r === null || r === '') return null;
  const n = parseInt(r, 10);
  return Number.isNaN(n) ? null : n;
}

/** Télécharge un fichier (export). */
export function download(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
