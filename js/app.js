import * as T from 'three';
import { OrbitControls } from 'three';
import { DUREE, splits, distance, vitesse, longueurPas, pas, anneau } from './course.js';
import { charger, SEMELLE } from './coureur.js';
import { stade, ciel } from './decor.js';
import { GROUPES, SOURCES } from './donnees.js';

const $ = (id) => document.getElementById(id), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const fr = (x, d = 1) => x.toFixed(d).replace('.', ',');
const mmss = (t) => { const d = Math.round(t * 10), m = Math.floor(d / 600); return `${m}:${String(Math.floor((d % 600) / 10)).padStart(2, '0')},${d % 10}`; };
const etat = { mode: 'course', t: 0, rythme: 1, lecture: !calme, vue: 'profil', ruban: null, vues: null };

// ------------------------------------------------------------------ contenu
const PREUVE = { mesure: 'Mesuré', calcul: 'Calculé', estime: 'Estimé' };
for (const g of GROUPES) {
  $('tables').append(el('h3', { textContent: g.titre }));
  for (const l of g.lignes) {
    const tete = el(l.ruban ? 'button' : 'div', { className: 'tete' }, el('span', { className: 'nom', textContent: l.nom }), el('span', { className: 'cible', textContent: l.cible }),
      el('span', { className: `p ${l.preuve}`, textContent: PREUVE[l.preuve] }), el('span', { className: 'plage', textContent: l.plage && `acceptable : ${l.plage}` }));
    if (l.ruban) { tete.type = 'button'; tete.dataset.ruban = l.ruban; tete.setAttribute('aria-pressed', 'false'); tete.onclick = () => montrer(etat.ruban === l.ruban ? null : l.ruban); }
    $('tables').append(el('div', { className: 'ligne' }, tete, el('p', { textContent: l.note })));
  }
}
const nomRuban = {}; GROUPES.flatMap((g) => g.lignes).forEach((l) => { if (l.ruban) nomRuban[l.ruban] = `${l.nom} : ${l.cible}`; });
splits.forEach(([d, t], i) => $('plan').append(el('tr', {}, el('td', { textContent: `${d} m` }), el('td', { textContent: mmss(t) }), el('td', { textContent: `${fr(t - (i ? splits[i - 1][1] : 0))} s` }))));
for (const [t, href] of Object.values(SOURCES)) $('sources').append(el('li', {}, el('a', { href, textContent: t })));
{ // profil de vitesse, tracé derrière le curseur
  let d = 'M0,60'; for (let i = 0; i <= 240; i++) d += ` L${i * 5},${(60 - Math.max(0, vitesse(i / 2)) * 3.6 / 27 * 44).toFixed(1)}`;
  $('courbe').innerHTML = `<path d="${d} L1200,60 Z" fill="#b1492f"/>`;
  splits.forEach(([m, t]) => { const s = el('span', {}, el('b', { textContent: `${m} m` }), mmss(t)); s.style.left = `${t / DUREE * 100}%`; $('reperes').append(s); });
}

// ------------------------------------------------------------------ scène
const canvas = $('vue'), scene = new T.Scene(); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('charge').textContent = 'La 3D n’est pas disponible sur cet appareil. Les critères restent lisibles sur la page.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
scene.fog = new T.Fog(0xcbdde8, 70, 330);
scene.add(ciel(), new T.HemisphereLight(0xdfeefc, 0xa87a66, 2.1));
const soleil = new T.DirectionalLight(0xfff0d8, 3.4); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 40 }); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .012;
scene.add(soleil, soleil.target);
const camera = new T.PerspectiveCamera(32, 1, .1, 900);
// La caméra virtuelle vit dans le repère du coureur ; la vraie la suit sur la piste.
const bras = new T.PerspectiveCamera(32, 1, .1, 900), orbite = new OrbitControls(bras, canvas);
Object.assign(orbite, { enableDamping: true, enablePan: false, enableZoom: true, minDistance: 1.2, maxDistance: 60, maxPolarAngle: 1.56, zoomSpeed: .7 });
orbite.mouseButtons.RIGHT = null; orbite.touches.ONE = T.TOUCH.ROTATE;
canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true, passive: true }); // la molette fait défiler la page
const VUES = { profil: [[-5.4, 1.25, .9], [0, .98, 0]], face: [[-.9, 1.35, 5.2], [0, .98, 0]], dos: [[.9, 1.5, -5.2], [0, .98, 0]], stade: [[16, 9, -13], [0, 1, 0]] };
const suiveur = new T.Group(), penche = new T.Group(); suiveur.add(penche); scene.add(suiveur);
let coureur = null, vol = null;

const large = () => canvas.clientWidth / canvas.clientHeight;
function allerA(pos, cible, net) {
  const c = new T.Vector3(...cible), p = new T.Vector3(...pos), k = Math.max(1, .95 / large()) * (etat.mode === 'course' && canvas.clientWidth < 700 ? 1.3 : 1);
  p.sub(c).multiplyScalar(k).add(c);
  if (net || calme) { bras.position.copy(p); orbite.target.copy(c); vol = null; } else vol = { p0: bras.position.clone(), c0: orbite.target.clone(), p, c, u: 0 };
}
orbite.addEventListener('start', () => { vol = null; if (etat.mode === 'course') { etat.vue = null; presse(); } });
function presse() {
  const f = (id, v) => $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  f('ralenti', etat.rythme); f('vues', etat.vue); f('mode', etat.mode); $('lire').textContent = etat.lecture ? 'Pause' : etat.t >= DUREE ? 'Recourir' : 'Courir';
  document.querySelectorAll('[data-ruban]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ruban === etat.ruban)));
}
function vue(v, net) { etat.vue = v; allerA(...VUES[v], net); presse(); }
function mode(m) {
  if (m === etat.mode) return; etat.mode = m; document.body.dataset.mode = m; etat.ruban = null; rubans();
  if (m === 'mesures') { coureur?.debout(); allerA([-1.5, 1.2, 5.2], [0, .9, 0]); } else vue('profil'); presse();
}
const HAUT = { poitrine: 1.3, taille: 1.1, hanches: .92, cuisse: .75, genou: .55, mollet: .4, cheville: .15, bras: 1.3, avantbras: 1.15 };
function rubans() { if (coureur) for (const [z, m] of Object.entries(coureur.rubans)) m.visible = z === etat.ruban; if (!etat.ruban) $('etiquette').hidden = true; }
function montrer(z) {
  if (etat.mode !== 'mesures') mode('mesures'); etat.ruban = z; rubans(); presse();
  if (z) { const x = ['bras', 'avantbras'].includes(z) ? .3 : ['cuisse', 'genou', 'mollet', 'cheville'].includes(z) ? .12 : 0; allerA([x + 1.1, HAUT[z] + .35, 2.7], [x, HAUT[z], 0]); } else allerA([-1.5, 1.2, 5.2], [0, .9, 0]);
}
$('ralenti').onclick = (e) => { if (e.target.dataset.v) { etat.rythme = +e.target.dataset.v; presse(); } };
$('vues').onclick = (e) => { if (e.target.dataset.v) vue(e.target.dataset.v); };
$('mode').onclick = (e) => { if (e.target.dataset.v) mode(e.target.dataset.v); };
$('lire').onclick = () => { if (etat.t >= DUREE) etat.t = 0; etat.lecture = !etat.lecture; presse(); };
$('curseur').oninput = (e) => { etat.t = +e.target.value; if (etat.t >= DUREE) etat.lecture = false; presse(); };

function image(dt) {
  const L = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.floor(L * renderer.getPixelRatio()) || canvas.height !== Math.floor(H * renderer.getPixelRatio())) { renderer.setSize(L, H, false); camera.aspect = bras.aspect = L / H; camera.updateProjectionMatrix(); }
  if (etat.mode === 'course' && etat.lecture) { etat.t = Math.min(DUREE, etat.t + dt * etat.rythme); if (etat.t >= DUREE) { etat.lecture = false; presse(); } }
  const s = distance(etat.t), v = vitesse(etat.t), a = anneau(s);
  suiveur.position.set(a.x, SEMELLE, a.z); suiveur.rotation.y = a.cap;
  if (coureur) {
    if (etat.mode === 'course') {
      coureur.courir(pas(etat.t), v, longueurPas(v));
      // Inclinaison dans le virage : tan(angle) = v² / (g r), adoucie à l'entrée et à la sortie.
      let i = 0; for (let k = -3; k <= 3; k++) i += anneau(s + k).virage / 7; penche.rotation.z = -i * Math.atan(v * v / (9.81 * 36.8));
    } else penche.rotation.z = 0;
  }
  // Petit écran : on remonte l'image pour que les commandes ne cachent pas la foulée.
  const dec = etat.mode === 'course' ? Math.round($('commandes').offsetHeight * (L < 700 ? .5 : .28)) : 0;
  if (camera.view?.offsetY !== dec || camera.view.fullHeight !== H || camera.view.fullWidth !== L) camera.setViewOffset(L, H, 0, dec, L, H);
  if (vol) { vol.u = Math.min(1, vol.u + dt / .7); const u = 1 - (1 - vol.u) ** 3; bras.position.lerpVectors(vol.p0, vol.p, u); orbite.target.lerpVectors(vol.c0, vol.c, u); if (vol.u >= 1) vol = null; }
  orbite.update(); bras.updateMatrixWorld(); suiveur.updateMatrixWorld(true);
  camera.matrixAutoUpdate = false; camera.matrix.multiplyMatrices(suiveur.matrixWorld, bras.matrixWorld); camera.matrix.decompose(camera.position, camera.quaternion, camera.scale); camera.updateMatrixWorld(true);
  soleil.target.position.copy(suiveur.position).y = .9; soleil.position.set(-7, 13, 6); if (etat.mode === 'mesures') soleil.position.set(-6, 9, 11).applyAxisAngle(new T.Vector3(0, 1, 0), a.cap); soleil.position.add(soleil.target.position); soleil.target.updateMatrixWorld();
  $('temps').textContent = mmss(etat.t); $('dist').textContent = `${Math.round(s)} m`; $('vit').textContent = `${fr(v * 3.6)} km/h`; $('npas').textContent = Math.floor(pas(etat.t)); $('curseur').value = etat.t;
  if (coureur && etat.ruban) {
    const m = coureur.rubans[etat.ruban], p = m.userData.centre.clone().sub(coureur.H[m.userData.os]).applyQuaternion(coureur.Q[m.userData.os]).add(coureur.W[m.userData.os]); suiveur.localToWorld(p).project(camera);
    const e = $('etiquette'); e.hidden = false; if (e.textContent !== nomRuban[etat.ruban]) e.textContent = nomRuban[etat.ruban];
    const x = (p.x + 1) / 2 * L + Math.min(150, L * .16), y = (1 - p.y) / 2 * H; e.style.transform = `translate(${Math.min(x, L - e.offsetWidth - 12)}px, ${y - 17}px)`;
  }
  renderer.render(scene, camera);
}
let avant = 0;
function boucle(t) { const dt = Math.min(.1, (t - avant) / 1000); avant = t; if (!document.hidden) image(dt); if (!window.__fige) requestAnimationFrame(boucle); }

vue('profil', true);
document.fonts.load('800 20px Archivo').catch(() => {}).then(async () => {
  scene.add(stade());
  try { coureur = await charger(); } catch (e) { $('charge').textContent = 'Le coureur n’a pas pu être chargé. Rechargez la page.'; throw e; }
  coureur.yeux.material.userData.uniforms.uOeil.value.set(.031, 1.6575, .134);
  $('masse3d').textContent = fr(coureur.meta.masse);
  penche.add(coureur.group); $('charge').hidden = true; window.__app = { etat, coureur, image, vue, mode, montrer, orbite, bras }; avant = performance.now(); requestAnimationFrame(boucle);
});
