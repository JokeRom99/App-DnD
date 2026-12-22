// Lecture des QR codes des joueurs avec l'appareil photo (plusieurs à la suite), ou depuis une image.
import { esc, toast } from '../../../js/ui.js';
import { decodeCard } from '../../../js/mjcard.js';
import { upsertPlayer } from '../store.js';
import { screen } from '../nav.js';

let jsqr = null;
function loadJsQR() {
  jsqr ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../lib/jsQR.js', import.meta.url);
    s.onload = () => resolve(window.jsQR);
    s.onerror = () => { jsqr = null; reject(new Error('lecteur de QR code introuvable')); };
    document.head.append(s);
  });
  return jsqr;
}

/** Lecteur du téléphone s'il existe (rapide), sinon jsQR (Safari…). Renvoie une fonction canvas → texte ou null. */
async function makeReader() {
  try {
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
      const det = new BarcodeDetector({ formats: ['qr_code'] });
      return async (cv) => (await det.detect(cv))[0]?.rawValue || null;
    }
  } catch { /* on passe à jsQR */ }
  const read = await loadJsQR();
  return async (cv) => {
    const im = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height);
    return read(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' })?.data || null;
  };
}

function paint(cv, src, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h));
  cv.width = Math.round(w * k);
  cv.height = Math.round(h * k);
  cv.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, cv.width, cv.height);
}

export function renderScan(app) {
  const main = screen(app, { tab: 'groupe', title: 'Scanner les joueurs', back: '#/groupe' });
  main.innerHTML = `<section class="card">
      <div class="scan-box"><video playsinline muted></video><p class="scan-msg">Ouverture de l'appareil photo…</p></div>
      <p>Sur la fiche du joueur : menu <b>⋮</b>, puis <b>Montrer au MJ</b>. Tu peux scanner tous les joueurs à la suite.</p>
      <ul class="scan-done"></ul>
      <a class="button primary block" href="#/groupe">Terminé</a>
      <label class="button block">Lire une photo du code<input type="file" accept="image/*" hidden></label>
    </section>`;
  const video = main.querySelector('video');
  const msg = main.querySelector('.scan-msg');
  const canvas = document.createElement('canvas');
  const seen = new Set();
  let stream = null;
  let alive = true;
  window.addEventListener('hashchange', () => { alive = false; stream?.getTracks().forEach((t) => t.stop()); }, { once: true });

  const found = (text) => {
    if (seen.has(text)) return;
    seen.add(text);
    const card = decodeCard(text);
    if (!card) { toast('Ce QR code n\'est pas une fiche de personnage'); return; }
    const updated = upsertPlayer(card);
    navigator.vibrate?.(80);
    toast(`${card.name} ${updated ? 'mis à jour' : 'ajouté au groupe'}`);
    main.querySelector('.scan-done').insertAdjacentHTML('beforeend', `<li>✓ <b>${esc(card.name)}</b> <small>${esc(card.cls)} niv. ${card.level}${updated ? ' · mis à jour' : ''}</small></li>`);
  };

  (async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('indisponible');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
      video.srcObject = stream;
      await video.play();
      const read = await makeReader();
      msg.textContent = 'Vise le QR code';
      while (alive) {
        if (video.videoWidth) {
          paint(canvas, video, video.videoWidth, video.videoHeight, 900);
          const text = await read(canvas).catch(() => null);
          if (text && alive) found(text);
        }
        await new Promise((r) => { setTimeout(r, 180); });
      }
    } catch (err) {
      if (!alive) return;
      msg.textContent = err.name === 'NotAllowedError' ? 'Accès à l\'appareil photo refusé. Autorise-le dans les réglages du site, ou utilise une photo du code.'
        : 'Appareil photo indisponible. Utilise une photo du code, ou importe le fichier du personnage.';
    }
  })();

  main.querySelector('input[type=file]').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const im = await createImageBitmap(f);
      const read = await makeReader();
      for (const size of [1600, 900, 500]) {
        paint(canvas, im, im.width, im.height, size);
        const text = await read(canvas);
        if (text) { seen.delete(text); found(text); return; }
      }
      toast('Aucun QR code trouvé sur cette image');
    } catch { toast('Image illisible'); }
  });
}
