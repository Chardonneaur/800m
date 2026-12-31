import * as T from 'three';
import { OrbitControls } from 'three';
import { creerCourse, longueurPas, anneau } from './course.js';
import { charger, SEMELLE, RAYON_BARRE } from './coureur.js';
import { stade, ciel, barre, plateau, haltere, rouleau } from './decor.js';
import { EXERCICES } from './exercices.js';
import { GROUPES, SOURCES } from './donnees.js';
import { ALIMENTS, MENUS, JOURS, DUREES, bilan } from './repas.js';

const $ = (id) => document.getElementById(id), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const fr = (x, d = 1) => x.toFixed(d).replace('.', ',');
const mmss = (t) => { const d = Math.round(t * 10), m = Math.floor(d / 600); return `${m}:${String(Math.floor((d % 600) / 10)).padStart(2, '0')},${d % 10}`; };
const etat = { mode: 'course', qui: 'duo', t: 0, rythme: 1, lecture: !calme, vue: 'profil', ruban: null, exo: 'squat' };

// Les deux coureurs, dans l'ordre d'affichage (gauche, droite).
const COUREURS = [
  { id: 'actuel', nom: 'Actuel', classe: 'actuel', fichier: 'actuel', fiche: '73 kg, 2:23', course: creerCourse(143), style: { contact: .16, maillot: 0xe07b16, dossard: '2:23' } },
  { id: 'cible', nom: 'Cible', classe: 'cible-c', fichier: 'body', fiche: '66 kg, 2:00', course: creerCourse(120), style: { contact: .135, maillot: 0x1f4fa3, dossard: '2:00' } },
];
const visibles = () => ['exercice', 'sante'].includes(etat.mode) ? [COUREURS[0]] : COUREURS.filter((c) => etat.qui === 'duo' || etat.qui === c.id), duree = () => Math.max(...visibles().map((c) => c.course.duree));
const pose = () => etat.mode === 'mesures' || etat.mode === 'sante'; // debout, sans commandes de lecture
const aerien = () => etat.qui === 'duo' && etat.mode === 'course' && etat.vue === 'stade';

// ------------------------------------------------------------------ contenu
const PREUVE = { mesure: 'Mesuré', calcul: 'Calculé', estime: 'Estimé', donne: 'Connu' };
const preuve = (p) => el('span', { className: `p ${p || 'vide'}`, textContent: p ? PREUVE[p] : '' });
for (const g of GROUPES) {
  $('tables').append(el('h3', { textContent: g.titre }), el('div', { className: 'tete colonnes' }, el('span'), el('span', { textContent: 'Actuel' }), el('span', { textContent: 'Cible' })));
  for (const l of g.lignes) {
    const tete = el(l.ruban ? 'button' : 'div', { className: 'tete' }, el('span', { className: 'nom', textContent: l.nom }), el('span', { className: 'act', textContent: l.actuel }), el('span', { className: 'cible', textContent: l.cible }),
      el('span', { className: 'plage', textContent: l.plage && `cible : ${l.plage}` }), preuve(l.preuveA), preuve(l.preuve));
    if (l.ruban) { tete.type = 'button'; tete.dataset.ruban = l.ruban; tete.setAttribute('aria-pressed', 'false'); tete.onclick = () => montrer(etat.ruban === l.ruban ? null : l.ruban); }
    $('tables').append(el('div', { className: 'ligne' }, tete, el('p', { textContent: l.note })));
  }
}
const valeur = {}; GROUPES.flatMap((g) => g.lignes).forEach((l) => { if (l.ruban) valeur[l.ruban] = { nom: l.nom, actuel: l.actuel, cible: l.cible }; });
const [ACT, CIB] = COUREURS.map((c) => c.course);
ACT.splits.forEach(([d, t], i) => { const u = CIB.splits[i][1]; $('plan').append(el('tr', {}, ...[`${d} m`, mmss(t), mmss(u), `${fr(t - u)} s`].map((x) => el('td', { textContent: x })))); });
for (const [t, href] of Object.values(SOURCES)) $('sources').append(el('li', {}, el('a', { href, textContent: t })));
// Veille hebdomadaire (tools/veille.mjs). Absente ou illisible, la page s'affiche sans elle.
fetch('assets/veille.json', { cache: 'no-cache' }).then((r) => r.json()).then(({ verifie, etudes }) => {
  const date = (d) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  if (!etudes.length) return; $('veille-date').textContent = date(verifie);
  for (const e of etudes) $('veille-liste').append(el('li', {}, el('a', { href: `https://doi.org/${encodeURI(e.doi)}`, textContent: e.titre, lang: 'en' }), el('span', { textContent: `${e.type}, ${date(e.date)}` })));
  $('veille').hidden = false;
}).catch(() => {});
// Éléments propres aux coureurs affichés : lignes du chrono, noms, étiquettes, passages sur le curseur.
const etiquettes = $('scene').appendChild(el('div', { id: 'etiquettes' }));
for (const c of COUREURS) {
  c.cases = [0, 1, 2].map(() => el('td')); c.tr = el('tr', {}, el('td', { className: c.classe, textContent: c.nom }), ...c.cases); $('direct').tBodies[0].append(c.tr);
  c.etiq = el('p', { hidden: true }); etiquettes.append(c.etiq); c.tag = el('span', { className: c.classe }); $('noms').append(c.tag);
}
function coureursAffiches() {
  const T0 = duree(); $('curseur').max = T0; $('reperes').replaceChildren(); etat.t = Math.min(etat.t, T0);
  for (const c of COUREURS) {
    const on = visibles().includes(c); c.tr.hidden = c.tag.hidden = !on; if (!on) { c.etiq.hidden = true; continue; }
    const barre = el('i'), b = el('div', { className: c.id }, barre); barre.style.width = `${c.course.duree / T0 * 100}%`;
    for (const [m, t] of c.course.splits) { const s = el('span', {}, el('b', { textContent: `${m} m` }), mmss(t)); s.style.left = `${t / T0 * 100}%`; b.append(s); }
    $('reperes').append(b);
  }
}

// ------------------------------------------------------------------ scène
const canvas = $('vue'), scene = new T.Scene(); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('charge').textContent = 'La 3D n’est pas disponible sur cet appareil. Les critères restent lisibles sur la page.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const brume = scene.fog = new T.Fog(0xcbdde8, 70, 330);
const voute = ciel(); scene.add(voute, new T.HemisphereLight(0xdfeefc, 0xa87a66, 2.1));
const soleil = new T.DirectionalLight(0xfff0d8, 3.4); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 40 }); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .012;
scene.add(soleil, soleil.target);
const camera = new T.PerspectiveCamera(32, 1, .1, 1800);
// La caméra virtuelle vit dans le repère du coureur ; la vraie la suit sur la piste.
const bras = new T.PerspectiveCamera(32, 1, .1, 900), orbite = new OrbitControls(bras, canvas);
Object.assign(orbite, { enableDamping: true, enablePan: false, enableZoom: true, minDistance: 1.2, maxDistance: 60, maxPolarAngle: 1.56, zoomSpeed: .7 });
orbite.mouseButtons.RIGHT = null; orbite.touches.ONE = T.TOUCH.ROTATE;
canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true, passive: true }); // la molette fait défiler la page
const VUES = { profil: [[-5.4, 1.25, .9], [0, .98, 0]], face: [[-.9, 1.35, 5.2], [0, .98, 0]], dos: [[.9, 1.5, -5.2], [0, .98, 0]], stade: [[16, 9, -13], [0, 1, 0]] };
for (const c of COUREURS) { c.suiveur = new T.Group(); c.penche = new T.Group(); c.suiveur.add(c.penche); scene.add(c.suiveur); c.corps = null; }
let vol = null;
// Exercices : le coureur actuel fait la série en boucle, avec le matériel utile.
const ATELIER = { t: 0, etat: null, barre: barre(RAYON_BARRE), sol: plateau(), mains: { L: haltere(), R: haltere() }, rouleau: null };
ATELIER.fil = new T.Mesh(new T.CylinderGeometry(.004, .004, 1, 6), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true })); ATELIER.fil.renderOrder = 9;
ATELIER.objets = [ATELIER.barre, ATELIER.sol, ATELIER.fil, ...Object.values(ATELIER.mains)]; COUREURS[0].suiveur.add(...ATELIER.objets);
const HAUTEUR = new T.Vector3(0, 1, 0), AXE = new T.Vector3(1, 0, 0);
function exercer(t) {
  const x = EXERCICES[etat.exo], c = COUREURS[0].corps, m = x.cycle(t), e = ATELIER.etat = x.pose(c, m); c.ecrire();
  ATELIER.barre.visible = !!x.barre; if (x.barre) ATELIER.barre.position.copy(e.barre);
  ATELIER.sol.scale.set(x.tapis[0], 1, x.tapis[1]);
  const [a, b] = e.fil, d = b.clone().sub(a); ATELIER.fil.position.copy(a).add(b).multiplyScalar(.5); ATELIER.fil.scale.set(1, d.length(), 1); ATELIER.fil.quaternion.setFromUnitVectors(HAUTEUR, d.normalize());
  ATELIER.fil.material.depthTest = !!x.barre; // hors squat, le trait passe par les articulations : il se dessine par-dessus le corps
  for (const s of 'LR') {
    const h = ATELIER.mains[s], w = c.id[`wrist_${s}`], p = c.main[s]; h.visible = !!e.halteres; if (!h.visible) continue;
    h.position.copy(p.f).multiplyScalar(.075).addScaledVector(p.n, .026).applyQuaternion(c.Q[w]).add(c.W[w]); h.quaternion.setFromUnitVectors(AXE, p.pli.clone().applyQuaternion(c.Q[w]));
  }
  if (e.rouleau && !ATELIER.rouleau) { ATELIER.rouleau = rouleau(e.rouleau[0] + SEMELLE); COUREURS[0].suiveur.add(ATELIER.rouleau); ATELIER.objets.push(ATELIER.rouleau); }
  if (ATELIER.rouleau) { ATELIER.rouleau.visible = !!e.rouleau; if (e.rouleau) ATELIER.rouleau.position.set(0, ...e.rouleau); }
  $('rep').textContent = m.rep; $('consigne').textContent = m.consigne;
}
for (const [id, x] of Object.entries(EXERCICES)) { const b = el('button', { type: 'button', textContent: x.court }); b.dataset.v = id; $('exo').append(b); }
function exercice(id) {
  const x = EXERCICES[id]; etat.exo = id; ATELIER.t = 0; etat.lecture = !calme; $('geste-nom').textContent = x.nom; $('evite').textContent = `À éviter : ${x.evite}.`;
  if (etat.mode !== 'exercice') mode('exercice'); else vue(x.vue || 'profil');
}

// Repas : quantités choisies, bilan affiché sur la scène et dans la page.
const REPAS = { q: { ...MENUS.complet.q }, menu: 'complet', jour: 'piste', duree: 'semaines', lignes: {}, bilan: null, forme: 1, t: 0 };
function servir(id, d) { REPAS.q[id] = Math.min(9, Math.max(0, (REPAS.q[id] || 0) + d)); REPAS.menu = null; nourrir(); }
function nourrir(montre = true) {
  const b = REPAS.bilan = bilan(REPAS.q, REPAS.jour, REPAS.duree);
  for (const [id, l] of Object.entries(REPAS.lignes)) { const n = REPAS.q[id] || 0; l.n.textContent = n; l.n.classList.toggle('pris', n > 0); l.moins.disabled = !n; }
  $('sante-etat').textContent = b.etat; $('sante-duree').textContent = REPAS.duree === 'jour' ? 'après 1 jour' : `après ${DUREES[REPAS.duree]} à ce régime`;
  $('jauges').replaceChildren(...b.jauges.map((j) => { const i = el('i'); i.style.width = `${Math.round(j.r * 100)}%`; return el('div', { className: j.niveau }, el('span', { textContent: j.nom }), el('em', { textContent: j.mot }), el('u', {}, i)); }));
  $('bilan-titre').textContent = `${b.etat} : ${Math.round(b.total.kcal).toLocaleString('fr-FR')} kcal dans la journée`; $('bilan-effets').replaceChildren(...b.effets.map((x) => el('li', { textContent: x })));
  if (montre && etat.mode !== 'sante') mode('sante'); else presse();
}

const cases = () => (visibles().length === 2 && !aerien() ? 2 : 1), large = () => canvas.clientWidth / cases() / canvas.clientHeight;
const facteur = () => Math.max(1, .68 / large()) * (!pose() && canvas.clientWidth < 700 ? (etat.qui === 'duo' ? 1 : 1.4) : etat.mode === 'course' && etat.qui === 'duo' ? Math.min(1.6, Math.max(1, (860 / canvas.clientHeight) ** 1.6)) : 1);
function allerA(pos, cible, net, k = facteur()) {
  const c = new T.Vector3(...cible), p = new T.Vector3(...pos);
  p.sub(c).multiplyScalar(k).add(c);
  if (net || calme) { bras.position.copy(p); orbite.target.copy(c); vol = null; } else vol = { p0: bras.position.clone(), c0: orbite.target.clone(), p, c, u: 0 };
}
orbite.addEventListener('start', () => { vol = null; if (!pose()) { etat.vue = null; presse(); } });
function presse() {
  const f = (id, v) => $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  f('ralenti', etat.rythme); f('vues', etat.vue); f('mode', etat.mode); f('qui', etat.qui); f('exo', etat.exo); f('jour', REPAS.jour); f('duree', REPAS.duree); f('menus', REPAS.menu); if (etat.mode === 'exercice') { $('lire').textContent = etat.lecture ? 'Pause' : 'Lire'; return; } $('lire').textContent = etat.lecture ? 'Pause' : etat.t >= duree() ? 'Recourir' : 'Courir';
  document.querySelectorAll('[data-ruban]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ruban === etat.ruban)));
}
function qui(q) { etat.qui = q; coureursAffiches(); rubans(); if (etat.mode === 'course') vue(etat.vue || 'profil', true); else montrer(etat.ruban); presse(); }
// Petit écran : le geste est centré dans la zone laissée libre entre la fiche et les commandes.
const serre = () => canvas.clientWidth < 700 || canvas.clientHeight < 600, marges = () => ({ bas: $('commandes').offsetHeight + 20, sommet: $('geste').offsetTop + $('geste').offsetHeight });
function cadrer(net) {
  const x = etat.mode === 'exercice' && EXERCICES[etat.exo], [p, c] = (x && x.vues?.[etat.vue]) || VUES[etat.vue]; if (!x) return allerA(p, c, net);
  const cible = [c[0], x.y, c[2]], [w, h] = x.cadre || [1.3, 2.1], H = canvas.clientHeight, { bas, sommet } = marges();
  const d = Math.max(w * H / canvas.clientWidth, serre() ? h * H / Math.max(120, H - bas - sommet) : h) / (2 * Math.tan(16 * Math.PI / 180)), d0 = Math.hypot(...p.map((v, i) => v - c[i])) * x.zoom;
  allerA(p.map((v, i) => cible[i] + (v - c[i]) * x.zoom), cible, net, Math.max(1, d / d0));
}
function vue(v, net) { etat.vue = v; cadrer(net); presse(); }
function mode(m) {
  if (m === etat.mode) return; etat.mode = m; document.body.dataset.mode = m; etat.ruban = null; rubans(); coureursAffiches(); COUREURS[0].corps?.teint(0);
  if (m === 'exercice') exercice(etat.exo); else if (m === 'sante') allerA([-2.6, 1.25, 4.8], [0, .9, 0]); else if (m === 'mesures') { COUREURS.forEach((c) => c.corps?.debout()); allerA([-1.5, 1.2, 5.2], [0, .9, 0]); } else vue('profil'); presse();
}
const HAUT = { poitrine: 1.3, taille: 1.1, hanches: .92, cuisse: .75, genou: .55, mollet: .4, cheville: .15, bras: 1.3, avantbras: 1.15 };
function rubans() { for (const c of COUREURS) { if (c.corps) for (const [z, m] of Object.entries(c.corps.rubans)) m.visible = z === etat.ruban; if (!etat.ruban) c.etiq.hidden = true; } }
function montrer(z) {
  if (etat.mode !== 'mesures') mode('mesures'); etat.ruban = z; rubans(); presse();
  if (z) { const x = ['bras', 'avantbras'].includes(z) ? .3 : ['cuisse', 'genou', 'mollet', 'cheville'].includes(z) ? .12 : 0; allerA([x + 1.1, HAUT[z] + .35, 2.7], [x, HAUT[z], 0]); } else allerA([-1.5, 1.2, 5.2], [0, .9, 0]);
}
$('ralenti').onclick = (e) => { if (e.target.dataset.v) { etat.rythme = +e.target.dataset.v; presse(); } };
$('vues').onclick = (e) => { if (e.target.dataset.v) vue(e.target.dataset.v); };
$('mode').onclick = (e) => { const v = e.target.dataset.v; if (!v) return; mode(v); if (v === 'sante') $('repas').scrollIntoView({ behavior: calme ? 'auto' : 'smooth' }); };
for (const [id, l] of [['jour', JOURS], ['duree', DUREES], ['menus', MENUS]]) for (const [k, x] of Object.entries(l)) { const b = el('button', { type: 'button', textContent: x.nom || x }); b.dataset.v = k; $(id).append(b); }
for (const [groupe, liste] of ALIMENTS) {
  $('aliments').append(el('h3', { textContent: groupe }));
  for (const a of liste) {
    const n = el('output', { textContent: '0' }), b = (d, signe, mot) => { const x = el('button', { type: 'button', textContent: signe, onclick: () => servir(a.id, d) }); x.setAttribute('aria-label', `${mot} : ${a.nom}`); return x; };
    const moins = b(-1, '−', 'Retirer'); REPAS.lignes[a.id] = { n, moins };
    $('aliments').append(el('div', { className: 'aliment' }, el('span', {}, el('b', { textContent: a.nom }), ` ${a.part}`), moins, n, b(1, '+', 'Ajouter')));
  }
}
$('jour').onclick = (e) => { if (e.target.dataset.v) { REPAS.jour = e.target.dataset.v; nourrir(); } };
$('duree').onclick = (e) => { if (e.target.dataset.v) { REPAS.duree = e.target.dataset.v; nourrir(); } };
$('menus').onclick = (e) => { const v = e.target.dataset.v; if (v) { REPAS.menu = v; REPAS.q = { ...MENUS[v].q }; nourrir(); } };
$('qui').onclick = (e) => { if (e.target.dataset.v) qui(e.target.dataset.v); };
$('exo').onclick = (e) => { if (e.target.dataset.v) exercice(e.target.dataset.v); };
document.querySelectorAll('[data-exo]').forEach((b) => { b.onclick = () => { exercice(b.dataset.exo); if (matchMedia('(max-width: 1080px)').matches) scrollTo({ top: 0, behavior: calme ? 'auto' : 'smooth' }); }; });
$('lire').onclick = () => { if (etat.mode === 'course' && etat.t >= duree()) etat.t = 0; etat.lecture = !etat.lecture; presse(); };
$('curseur').oninput = (e) => { etat.t = +e.target.value; if (etat.t >= duree()) etat.lecture = false; presse(); };

// Caméra aérienne : toute la piste, dans la zone laissée libre par les commandes (`libre`, en pixels).
function cadreAerien(L, H, libre) {
  const tv = Math.tan(16 * Math.PI / 180), portrait = L < libre * .9, larg = portrait ? 56 : 98, prof = portrait ? 94 : 56;
  const d = Math.max(larg / (tv * L / H), prof / (tv * libre / H)) * 1.04; camera.position.set(portrait ? 0 : d * .42, d * .9, portrait ? d * .42 : 0); camera.scale.set(1, 1, 1); camera.updateMatrix(); camera.updateMatrixWorld(true); camera.lookAt(0, 0, 0); camera.updateMatrix(); camera.updateMatrixWorld(true);
}
function placer(c) {
  const s = etat.mode === 'course' ? c.course.distance(etat.t) : ['exercice', 'sante'].includes(etat.mode) ? 340 : CIB.distance(etat.t), v = c.course.vitesse(etat.t), a = anneau(s);
  c.s = s; c.v = v; c.cap = a.cap; c.suiveur.position.set(a.x, SEMELLE, a.z); c.suiveur.rotation.y = a.cap; c.penche.rotation.z = 0;
  if (c.corps && etat.mode === 'course') {
    if (v < .7 && etat.t > c.course.duree) c.corps.debout();
    else {
      c.corps.courir(c.course.pas(etat.t), v, longueurPas(v));
      // Inclinaison dans le virage : tan(angle) = v² / (g r), adoucie à l'entrée et à la sortie.
      let i = 0; for (let k = -3; k <= 3; k++) i += anneau(s + k).virage / 7; c.penche.rotation.z = -i * Math.atan(v * v / (9.81 * 36.8));
    }
  }
  c.suiveur.updateMatrixWorld(true);
}
let format = '';
function image(dt) {
  const L = canvas.clientWidth, H = canvas.clientHeight, vis = visibles(), n = cases(), l = L / n, haut = aerien();
  if (format !== `${L}/${H}/${renderer.getPixelRatio()}`) { const premier = !format; format = `${L}/${H}/${renderer.getPixelRatio()}`; renderer.setSize(L, H, false); if (!premier && etat.vue && !pose()) cadrer(true); }
  if (etat.mode === 'course' && etat.lecture) { etat.t = Math.min(duree(), etat.t + dt * etat.rythme); if (etat.t >= duree()) { etat.lecture = false; presse(); } }
  const force = etat.mode === 'exercice'; for (const o of ATELIER.objets) o.visible = force;
  if (force && COUREURS[0].corps) { if (etat.lecture) ATELIER.t += dt * etat.rythme; exercer(ATELIER.t); }
  if (etat.mode === 'sante' && COUREURS[0].corps) { if (!calme) REPAS.t += dt; REPAS.forme += (REPAS.bilan.forme - REPAS.forme) * (calme ? 1 : Math.min(1, dt * 3)); COUREURS[0].corps.attitude(REPAS.forme, REPAS.t); }
  COUREURS.forEach(placer); if (force) { COUREURS[0].suiveur.position.y += .02; ATELIER.sol.position.y = -SEMELLE; COUREURS[0].suiveur.updateMatrixWorld(true); }
  if (vol) { vol.u = Math.min(1, vol.u + dt / .7); const u = 1 - (1 - vol.u) ** 3; bras.position.lerpVectors(vol.p0, vol.p, u); orbite.target.lerpVectors(vol.c0, vol.c, u); if (vol.u >= 1) vol = null; }
  orbite.update(); bras.updateMatrixWorld();
  // On décale l'image pour que les commandes ne cachent pas la foulée.
  const petit = L < 700, bas = !pose() ? $('commandes').offsetHeight : 0, sommet = pose() ? 0 : $(force ? 'geste' : 'chrono').offsetHeight + 24,
    dec = force && serre() ? Math.round((marges().bas - marges().sommet) / 2) : haut ? Math.round((bas - sommet) / 2) : bas ? Math.round(petit ? (bas - $('choix').offsetHeight * .75) / 2 : bas * .28 - (n === 2 ? Math.max(0, sommet + 8 - .27 * H) : 0)) : petit ? -Math.round($('choix').offsetHeight * .4) : 0;
  camera.aspect = l / H; camera.near = haut ? 60 : .1; camera.setViewOffset(l, H, etat.mode === 'sante' ? -Math.round(l * (petit ? .25 : .08)) : 0, dec, l, H); camera.matrixAutoUpdate = false;
  $('scene').toggleAttribute('data-double', n === 2); renderer.setScissorTest(true);
  const fenetres = haut ? [null] : vis;
  fenetres.forEach((c, i) => {
    COUREURS.forEach((o) => { o.suiveur.visible = haut || o === c; });
    if (haut) cadreAerien(L, H, H - bas - sommet - 24); else { camera.matrix.multiplyMatrices(c.suiveur.matrixWorld, bras.matrixWorld); camera.matrix.decompose(camera.position, camera.quaternion, camera.scale); camera.updateMatrixWorld(true); }
    brume.near = haut ? 700 : 70; brume.far = haut ? 1500 : 330; voute.scale.setScalar(haut ? 2.5 : 1);
    soleil.castShadow = !haut; soleil.position.set(-7, 13, 6); soleil.target.position.set(0, .9, 0);
    if (c) { if (etat.mode !== 'course') soleil.position.set(-6, 9, 11).applyAxisAngle(new T.Vector3(0, 1, 0), c.cap); soleil.target.position.add(c.suiveur.position); soleil.position.add(soleil.target.position); }
    soleil.target.updateMatrixWorld(); renderer.setViewport(i * l, 0, l, H); renderer.setScissor(i * l, 0, l, H); renderer.render(scene, camera);
    // Textes posés sur l'image.
    const ecran = (p) => { p.project(camera); return [i * l + (p.x + 1) / 2 * l, (1 - p.y) / 2 * H]; };
    if (haut) for (const o of vis) { const [x, y] = ecran(o.suiveur.position.clone()); o.tag.textContent = o.nom; o.tag.style.left = `${Math.min(Math.max(x, 45), L - 45)}px`; o.tag.style.top = `${y - 36 + (o.id === 'actuel' && Math.abs(COUREURS[1].s - o.s) < 45 ? 42 : 0)}px`; }
    else { c.tag.textContent = petit ? c.fiche : `${c.nom} : ${c.fiche}`; c.tag.style.left = `${(i + .5) * l}px`; c.tag.style.top = `${H - (bas ? bas + (petit ? 50 : 66) : 56)}px`; }
    if (force && c.corps) {
      const { etiquette, os, dessous = 0 } = ATELIER.etat, e = c.etiq, [x, y] = ecran(c.suiveur.localToWorld(c.corps.os(os || 'root').clone())); e.hidden = !etiquette; e.textContent = etiquette || '';
      e.style.transform = `translate(${Math.min(x + Math.max(34, H * .06), l - e.offsetWidth - 10)}px, ${y - 17 + dessous}px)`;
    }
    if (c && c.corps && etat.ruban) {
      const m = c.corps.rubans[etat.ruban].userData, k = c.corps, p = m.centre.clone().sub(k.H[m.os]).applyQuaternion(k.Q[m.os]).add(k.W[m.os]), [x, y] = ecran(c.suiveur.localToWorld(p)), e = c.etiq, r = valeur[etat.ruban];
      e.hidden = false; e.textContent = petit && n === 2 ? r[c.id] : `${r.nom} : ${r[c.id]}`; e.style.transform = `translate(${Math.min(x + Math.min(150, l * .16), (i + 1) * l - e.offsetWidth - 10)}px, ${y - 17 + (l < 300 ? 34 : 0)}px)`;
    }
  });
  $('temps').textContent = mmss(etat.t); $('curseur').value = etat.t;
  for (const c of vis) { const fini = etat.t >= c.course.duree; [`${Math.min(800, Math.round(c.s))} m`, fini ? 'arrivé' : `${fr(c.v * 3.6)} km/h`, Math.round(c.course.pas(Math.min(etat.t, c.course.duree)))].forEach((x, j) => { c.cases[j].textContent = x; }); }
  $('ecart').hidden = vis.length < 2; $('ecart').textContent = `Écart : ${Math.round(Math.min(800, COUREURS[1].s) - Math.min(800, COUREURS[0].s))} m`;
}
let avant = 0;
function boucle(t) { const dt = Math.min(.1, (t - avant) / 1000); avant = t; if (!document.hidden) image(dt); if (!window.__fige) requestAnimationFrame(boucle); }

nourrir(false); coureursAffiches(); vue('profil', true);
document.fonts.load('800 20px Archivo').catch(() => {}).then(async () => {
  scene.add(stade());
  try { await Promise.all(COUREURS.map(async (c) => { c.corps = await charger(c.fichier, c.style); c.penche.add(c.corps.group); })); } catch (e) { $('charge').textContent = 'Les coureurs n’ont pas pu être chargés. Rechargez la page.'; throw e; }
  $('charge').hidden = true; window.__app = { REPAS, nourrir, ATELIER, EXERCICES, exercice, etat, COUREURS, image, vue, mode, qui, montrer, orbite, bras }; avant = performance.now(); requestAnimationFrame(boucle);
});
