// Contrôle de la foulée (glissement, extension, sol) et captures d'écran.
// Usage : PLAYWRIGHT_DIR=… node tools/controle.mjs URL DOSSIER foulee|cycle|vues|mesures|texte|squat|squat-mobile|bas|mobile|lecture|gros|apercu (à lancer en parallèle)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ? process.env.PLAYWRIGHT_DIR + '/' : import.meta.url)('playwright');
const [url, out, quoi = 'foulee'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const mob = quoi === 'mobile', p = await b.newPage({ viewport: mob ? { width: 390, height: 844 } : { width: 1440, height: 860 }, reducedMotion: 'reduce' });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 600)); });
p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.addInitScript(() => { window.__fige = true; }); await p.goto(url); await p.waitForFunction(() => window.__app, null, { timeout: 40000 });
const img = async (n, f, a, clip) => { await p.evaluate(f, a); await p.evaluate(() => { __app.image(.001); }); await p.screenshot({ path: `${out}/${n}.png`, clip }); };
if (quoi === 'foulee') {
  console.log(await p.evaluate(() => __app.COUREURS.map(({ id, corps: c, course }) => {
    const V = 800 / course.duree, L = 2 * Math.sqrt(V / (800 / 120)), r = { id, glisse: 0, extension: 0, solMin: 9 }, n = 200; let av = null;
    for (let i = 0; i <= n; i++) {
      c.courir(100 + 2 * i / n, V, L); const b = c.W[c.id['toe2-1_L']], q = c.info.pied.L, x = b.z + 2 * L * i / n;
      r.extension = Math.max(r.extension, c.info.trop); r.solMin = Math.min(r.solMin, b.y);
      if (q.appui && i < n) { av ??= x; r.glisse = Math.max(r.glisse, Math.abs(x - av)); }
    }
    r.passages = course.splits.map(([d, t]) => `${d}:${t.toFixed(1)}/${course.distance(t).toFixed(1)}`).join(' '); r.pas = Math.round(course.pas(course.duree)); return JSON.stringify(r);
  }).join('\n')));
} else if (quoi === 'cycle') {
  const clip = { x: 0, y: 200, width: 896, height: 500 };
  for (let i = 0; i < 4; i++) await img(`cycle-${i}`, (t) => { __app.etat.t = t; }, 45 + i * 0.1, clip);
} else if (quoi === 'vues') {
  await p.evaluate(() => { __app.etat.t = 45.5; }); await img('face', () => __app.vue('face', true)); await img('stade', () => __app.vue('stade', true));
  await img('seul', () => { __app.vue('profil', true); __app.qui('actuel'); }); await img('fini', () => { __app.qui('duo'); __app.etat.t = 130; });
} else if (quoi === 'texte') {
  await p.setViewportSize({ width: 1440, height: 1150 }); await p.waitForSelector('#veille:not([hidden])'); for (const [n, e] of [['a', '#priorite'], ['b', '.top li:nth-child(4)'], ['c', '#veille']]) { await p.evaluate((q) => scrollTo(0, document.querySelector(q).getBoundingClientRect().top + scrollY - 20), e); await p.screenshot({ path: `${out}/texte-${n}.png`, clip: { x: 896, y: 0, width: 544, height: 1150 } }); }
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => scrollTo(0, document.querySelector('.top').offsetTop - 560)); await p.screenshot({ path: `${out}/texte-m.png` });
  console.log('débordement', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
} else if (quoi === 'squat') {
  await p.evaluate(() => __app.mode('squat'));
  console.log(await p.evaluate(() => {
    const c = __app.COUREURS[0].corps, r = { pied: 0, barre: 0, main: 0, genouBas: 0 }, f0 = c.W[c.id.foot_L].clone(); let f = null; const v = f0.clone();
    for (let i = 0; i <= 50; i++) {
      const e = c.squat(i / 50), w = c.W[c.id.foot_L]; f ??= w.clone(); r.pied = Math.max(r.pied, w.distanceTo(f)); r.barre = Math.max(r.barre, Math.abs(e.barre.z - e.milieu)); r.genouBas = e.genou;
      for (const s of 'LR') { v.copy(c.H[c.id['finger3-1_' + s]]).sub(c.H[c.id['wrist_' + s]]).multiplyScalar(.8).applyQuaternion(c.Q[c.id['wrist_' + s]]).add(c.W[c.id['wrist_' + s]]); r.main = Math.max(r.main, Math.hypot(v.y - e.barre.y, v.z - e.barre.z)); }
    }
    return JSON.stringify(r);
  }));
  await img('squat-haut', () => { __app.HALTERE.t = .5; }); await img('squat-bas', () => { __app.HALTERE.t = 3.4; });
  await img('squat-face', () => __app.vue('face', true)); await img('squat-dos', () => __app.vue('dos', true));
} else if (quoi === 'squat-mobile') {
  await p.setViewportSize({ width: 390, height: 844 }); await img('sm-course', () => { __app.etat.t = 45; }); await img('sm-bas', () => { document.getElementById('geste3d').click(); __app.HALTERE.t = 3.4; }); await img('sm-mesures', () => __app.montrer('cuisse'));
  await img('sm-retour', () => __app.mode('course')); console.log('débordement', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
} else if (quoi === 'bas') {
  await p.setViewportSize({ width: 1366, height: 660 }); await img('bas', () => { __app.etat.t = 45.5; __app.vue('profil', true); });
} else if (quoi === 'mesures') {
  await img('taille', () => __app.montrer('taille')); await img('debout', () => __app.montrer(null));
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
    r.push(document.getElementById('temps').textContent, document.getElementById('direct').tBodies[0].innerText.replace(/\s+/g, ' '), document.getElementById('ecart').textContent, document.getElementById('lire').textContent); document.getElementById('lire').click(); r.push(a.etat.t, a.etat.lecture); return r.join(' | '); }));
} else if (quoi === 'apercu') {
  await p.setViewportSize({ width: 1200, height: 630 }); await p.addStyleTag({ content: '#scene{position:fixed;inset:0;height:100vh}article,#commandes,#chrono,#choix{display:none!important}' });
  await img('apercu', () => { __app.etat.t = 100.02; __app.vue('profil', true); __app.bras.position.set(-4.4, 1.3, 2.4); });
} else {
  await img('m-course', () => { __app.etat.t = 45.1; }); await img('m-stade', () => __app.vue('stade', true)); await img('m-mesure', () => __app.montrer('mollet'));
  await p.evaluate(() => scrollTo(0, 1500)); await p.screenshot({ path: `${out}/m-bas.png` });
  console.log('débordement', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
}
await b.close();
