// Contrôle de la foulée (glissement, extension, sol) et captures d'écran.
// Usage : PLAYWRIGHT_DIR=… node tools/controle.mjs URL DOSSIER foulee|captures|mobile
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ? process.env.PLAYWRIGHT_DIR + '/' : import.meta.url)('playwright');
const [url, out, quoi = 'foulee'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const mob = quoi === 'mobile', p = await b.newPage({ viewport: mob ? { width: 390, height: 844 } : { width: 1440, height: 860 }, reducedMotion: 'reduce' });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 600)); });
p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.addInitScript(() => { window.__fige = true; }); await p.goto(url); await p.waitForFunction(() => window.__app, null, { timeout: 40000 });
const img = async (n, f, a, clip) => { await p.evaluate(f, a); await p.evaluate(() => { for (let i = 0; i < 3; i++) __app.image(.001); }); await p.screenshot({ path: `${out}/${n}.png`, clip }); };
if (quoi === 'foulee') {
  console.log(await p.evaluate(() => {
    const c = __app.coureur, V = 800 / 120, r = { glisse: 0, extension: 0, solMin: 9, table: [] }; let av = null; const n = 200;
    for (let i = 0; i <= n; i++) {
      c.courir(100 + 2 * i / n, V, 2); const b = c.W[c.id['toe2-1_L']], a = c.W[c.id.foot_L], q = c.info.pied.L, x = b.z + 4 * i / n;
      r.extension = Math.max(r.extension, c.info.trop); r.solMin = Math.min(r.solMin, b.y);
      if (q.appui && i < n) { av ??= x; r.glisse = Math.max(r.glisse, Math.abs(x - av)); }
      if (i % 10 === 0) r.table.push([i / n, q.appui ? 'appui' : '', q.th, q.ge, q.tg, b.y, a.y, b.z].map((v) => typeof v === 'number' ? +v.toFixed(2) : v).join(' '));
    }
    return JSON.stringify(r, null, 1);
  }));
} else if (quoi === 'captures') {
  const clip = { x: 100, y: 120, width: 700, height: 600 };
  for (let i = 0; i < 6; i++) await img(`cycle-${i}`, (t) => { __app.vue('profil', true); __app.etat.t = t; }, 45 + i * 0.1, clip);
  await img('face', () => __app.vue('face', true)); await img('dos', () => __app.vue('dos', true)); await img('stade', () => __app.vue('stade', true));
  await img('mesures', () => __app.montrer('cuisse'));
  await img('debout', () => __app.montrer(null));
} else if (quoi === 'gros') {
  const vise = ([p, c]) => { __app.bras.position.set(...p); __app.orbite.target.set(...c); };
  await p.evaluate(() => { __app.etat.t = 75.32; });
  await img('visage', vise, [[-.7, 1.7, 1.3], [0, 1.6, 0]]); await img('buste', vise, [[1.4, 1.5, 1.8], [0, 1.3, 0]]);
  await img('epaule', vise, [[-1.2, 1.7, -1.6], [0, 1.3, 0]]);
  await p.evaluate(() => __app.mode('mesures')); await img('pieds', vise, [[.9, .5, .9], [.1, .08, .05]]); await img('entier', vise, [[-1.6, 1.2, 4.6], [0, .9, 0]]);
} else if (quoi === 'lecture') {
  // Lecture réelle : le chrono doit avancer et la course finir à 2:00,0 pour 800 m.
  await p.setViewportSize({ width: 480, height: 420 });
  console.log(await p.evaluate(() => { const r = [], a = __app; a.etat.t = 0; a.etat.lecture = true; let n = 0; while (a.etat.lecture && n < 5000) { a.etat.t += .9; a.image(.1); n++; }
    r.push(document.getElementById('temps').textContent, document.getElementById('dist').textContent, document.getElementById('npas').textContent, document.getElementById('lire').textContent); document.getElementById('lire').click(); r.push(a.etat.t, a.etat.lecture); return r.join(' | '); }));
} else if (quoi === 'apercu') {
  await p.setViewportSize({ width: 1200, height: 630 }); await p.addStyleTag({ content: '#scene{position:fixed;inset:0;height:100vh}article,#commandes,#mode{display:none!important}' });
  await img('apercu', () => { __app.etat.t = 100.02; __app.vue('profil', true); __app.bras.position.set(-3.9, 1.3, 2.6); });
} else {
  await img('m-course', () => { __app.etat.t = 45.1; }); await img('m-mesure', () => __app.montrer('mollet'));
  await p.evaluate(() => scrollTo(0, 900)); await p.screenshot({ path: `${out}/m-bas.png` });
  console.log('débordement', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
}
await b.close();
