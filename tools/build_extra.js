// Fiches courtes de l'app MJ : écrit data/monsters-extra.json (chiffres seulement, aucun texte de capacité).
// Usage : node tools/build_extra.js <dossier des pages> <adresse locale de l'app MJ>   (demande Playwright)
// Le dossier contient une page AideDD par monstre absent du SRD : <identifiant>.html (monstres.php?vf=<identifiant>).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const [dir, url] = process.argv.slice(2);
  const pages = fs.readdirSync(dir).sort().map((f) => [f.replace('.html', ''), fs.readFileSync(path.join(dir, f), 'utf8')]);
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await page.goto(url);
  await page.waitForSelector('.mj-nav');
  const res = await page.evaluate(async (list) => {
    const { readSheet, htmlToText } = await import(new URL('js/import.js', location.href));
    return list.map(([slug, html]) => [slug, readSheet(htmlToText(html))]);
  }, pages);
  await browser.close();
  const places = JSON.parse(fs.readFileSync(path.join(__dirname, 'places.json'), 'utf8')); // milieux et plans, relus par le MJ
  const out = [];
  for (const [i, [slug, r]] of res.entries()) {
    const html = pages[i][1];
    // sans FP : compagnons et invocations, dont les chiffres dépendent du niveau du personnage ou du sort
    if (!r || r.missing.length) { console.log('écarté', slug, r ? r.missing.join() : 'illisible'); continue; }
    const { tr, act, rea, leg, info, ...m } = r.m;
    const book = (/class='source'>([^<]*)/.exec(html)?.[1] || '').replace(/\\'/g, "'").replace(/^(?:Rules|Adventures) \((.*)\)\s*$/, '$1').replace(/ \(BR\+?\)/, '').trim();
    out.push({ id: `x-${slug}`, ...m, en: (/class='trad[^>]*><a[^>]*>([^<]*)/.exec(html)?.[1] || '').replace(/\\'/g, "'"), book, brief: 1, ...(leg ? { hasLeg: 1 } : {}), aide: slug, env: places[`x-${slug}`]?.[0] || [], pla: places[`x-${slug}`]?.[1] || [] });
  }
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'monsters-extra.json'), JSON.stringify({ source: 'Chiffres relevés sur aidedd.org ; les capacités ne sont pas reprises', monsters: out }));
  console.log(out.length, 'fiches courtes');
})();
