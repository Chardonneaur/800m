// Les exercices du top 5 : posture calculée à chaque instant, consignes et cadrage.
// Repère du corps : mètres, y vers le haut, il regarde +z. Le tapis est à y = -SEMELLE.
import * as T from 'three';
import { align, rot, bend, mix, clamp, SEMELLE } from './coureur.js';

const RAD = Math.PI / 180, G = 9.81, X = new T.Vector3(1, 0, 0), SOL = -SEMELLE;
const v3 = (x, y, z) => new T.Vector3(x, y, z), doux = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const POING = [62, 70, 45], OUVERTE = [6, 8, 6];

// Suite de phases [durée, consigne] : rend la phase en cours et son avancement.
function phase(ph, t) { let i = 0; while (i < ph.length - 1 && t >= ph[i][0]) t -= ph[i++][0]; return { i, k: clamp(t / ph[i][0], 0, 1), consigne: ph[i][1] }; }
const total = (ph) => ph.reduce((s, p) => s + p[0], 0);
function repetitions(ph, n, mot, u) {
  const d = total(ph);
  return (t) => { const { i, k, consigne } = phase(ph, t % d); return { u: u(i, k), consigne, rep: `${mot} ${Math.floor(t / d) % n + 1} sur ${n}` }; };
}
// Position tenue : mise en place, maintien chronométré avec des consignes qui tournent, retour.
function maintien(duree, entree, consignes, sortie) {
  const d = 5 + duree + 2;
  return (t) => {
    t %= d; const s = t - 5;
    if (s < 0) return { u: doux((t - 3) / 2), consigne: entree[t < 3 ? 0 : 1], rep: `Objectif : ${duree} s` };
    if (s < duree) return { u: 1, consigne: consignes[Math.floor(s / 5) % consignes.length], rep: `${Math.floor(s)} s sur ${duree}`, souffle: Math.sin(s * 1.6) };
    return { u: 1 - doux((s - duree) / 2), consigne: sortie, rep: `${duree} s : terminé` };
  };
}

// --- outils de posture ---
function bassin(c, q, y, z, souffle = 0, tete = 0) { // milieu des hanches en (0, y, z), tronc droit
  c.tronc([0, 0, 0], [0, 0, 0], [souffle * .5, 0, 0], [tete, 0, 0]); c.lq[0].copy(q); c.rootPos.copy(c.H[0]); c.fk();
  const m = c.os('upperleg01_L').clone().add(c.os('upperleg01_R')).multiplyScalar(.5); c.rootPos.add(v3(0, y, z).sub(m)); c.fk();
}
// Cheville [y, z] quand l'avant-pied est posé en zb et le pied incliné de `tg` degrés.
function cheville(c, tg, zb, haut = 0) {
  const { dz, dy, by } = c.jambe, t = tg * RAD;
  return [by + haut + dz * Math.sin(t) - dy * Math.cos(t), zb - dz * Math.cos(t) - dy * Math.sin(t)];
}
// Point à distance ra de A et rb de B, du côté haut. Points [y, z].
function croise([ay, az], ra, [by, bz], rb) {
  const dy = by - ay, dz = bz - az, d = clamp(Math.hypot(dy, dz), Math.abs(ra - rb) + 1e-4, ra + rb - 1e-4), a = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - a * a));
  const uy = dy / d, uz = dz / d, s = uz > 0 ? 1 : -1; return [ay + uy * a + s * uz * h, az + uz * a - s * uy * h];
}
const buste = (c) => { const h = c.H[c.id.upperleg01_L], e = c.H[c.id.upperarm01_L]; return { y: e.y - h.y, z: e.z - h.z, x: e.x, bras: e.distanceTo(c.H[c.id.lowerarm01_L]) }; };
const segment = (c, a, b) => [c.os(a).clone(), c.os(b).clone()];

// 1. Rebonds : contact bref, vol balistique, avant-pied fixe pendant l'appui.
const VOL = .2, APPUI = .16, BOND = VOL + APPUI, POSE = 27; // s, s, s, inclinaison du pied à la pose (degrés)
function rebonds(c, { x }) {
  const { l1, l2 } = c.jambe, vz = G * VOL / 2, p = x * BOND, zb = c.H[c.id['toe2-1_L']].z, sol = p < APPUI, k = sol ? p / APPUI : (p - APPUI) / VOL;
  const tg = sol ? mix(POSE, 6, Math.sin(Math.PI * k)) : POSE + 8 * Math.sin(Math.PI * k) * (1 - k);
  const jambe = (l1 + l2) * .99, base = cheville(c, POSE, zb)[0] + jambe, t = p - APPUI;
  const dy = sol ? -vz * APPUI / Math.PI * Math.sin(Math.PI * k) : vz * t - G * t * t / 2;
  bassin(c, bend(2, 0, 0), base + dy, zb - .035, 0, -2);
  const [ya, za] = cheville(c, tg, zb), monte = sol ? 0 : dy + cheville(c, POSE, zb)[0] - ya;
  for (const s of 'LR') {
    const sg = s === 'L' ? 1 : -1; c.jambeVers(s, v3(sg * .1, ya + monte, za), v3(sg * .1, 0, 1), rot(X, tg), sol ? tg : tg * .4);
    c.brasPose(s, -6 + 5 * dy / .06, 78, 12, 18, 55);
  }
  return { fil: segment(c, 'upperarm01_R', 'foot_R'), etiquette: sol ? 'Au sol' : 'En l’air', os: 'foot_R' };
}

// 2. Mollet : jambe tendue, le corps monte au-dessus de l'avant-pied.
function mollet(c, { u }) {
  const { l1, l2 } = c.jambe, tg = 38 * u, zb = c.H[c.id['toe2-1_L']].z, [ya, za] = cheville(c, tg, zb), z = mix(za + .045, zb - .01, Math.min(1, u * 1.6)), L = (l1 + l2) * .9975;
  bassin(c, bend(1, 0, 0), ya + Math.sqrt(L * L - (z - za) ** 2), z, 0, -1);
  for (const s of 'LR') { const sg = s === 'L' ? 1 : -1; c.jambeVers(s, v3(sg * .12, ya, za), v3(sg * .1, 0, 1), rot(X, tg), tg); c.brasPose(s, 0, 7, 13, 0, 78, 20); }
  return { fil: segment(c, 'upperleg01_R', 'foot_R'), etiquette: `Talon : ${Math.round((ya - cheville(c, 0, zb)[0]) * 100)} cm`, os: 'foot_R', halteres: true };
}

// 3. Planche de face : coudes et avant-pieds fixes, les genoux se décollent.
const COUDE = .067, GENOU = .062;
function planche(c, { u, souffle }) {
  const { l1, l2 } = c.jambe, b = buste(c), Lj = (l1 + l2) * .998, Lt = Math.hypot(b.y, b.z), zb = -.93, tg = 78, A = cheville(c, tg, zb, .006);
  const pente = Math.asin((SOL + COUDE + b.bras - A[0]) / (Lj + Lt)), haut = [A[0] + Lj * Math.sin(pente), A[1] + Lj * Math.cos(pente)], coudeZ = A[1] + (Lj + Lt) * Math.cos(pente);
  const yk = SOL + GENOU, K = [yk, A[1] + Math.sqrt(l2 * l2 - (A[0] - yk) ** 2)], bas = [K[0] + l1 * Math.sin(20 * RAD), K[1] + l1 * Math.cos(20 * RAD)];
  const h = [mix(bas[0], haut[0], u), mix(bas[1], haut[1], u)], S = croise(h, Lt, [SOL + COUDE, coudeZ], b.bras);
  bassin(c, rot(X, Math.atan2(S[1] - h[1], S[0] - h[0]) / RAD - Math.atan2(b.z, b.y) / RAD), h[0], h[1], souffle, 16);
  for (const s of 'LR') {
    const sg = s === 'L' ? 1 : -1; c.jambeVers(s, v3(sg * .12, ...A), v3(0, -1, 0), rot(X, tg), 60);
    const d1 = v3(sg * b.x, SOL + COUDE, coudeZ).sub(c.os(`upperarm01_${s}`)), d2 = v3(-sg * .28, 0, 1); c.brasVers(s, d1, d2, align(c.main[s].f, c.main[s].n, d2, v3(-sg, 0, 0)), POING);
  }
  return { fil: segment(c, 'upperarm01_R', 'foot_R') };
}

// 4. Planche de côté : appui sur l'avant-bras gauche, pieds superposés, poitrine vers -x.
function cote(c, { u, souffle }) {
  const { l1, l2 } = c.jambe, b = buste(c), Lj = (l1 + l2) * .994, Lt = Math.hypot(b.y, b.x), A = [SOL + .118, -.84];
  const q0 = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v3(0, -1, 0), v3(0, 0, 1), v3(-1, 0, 0))), incline = (a) => rot(X, -a / RAD).multiply(q0);
  let lo = 0, hi = .8; for (let i = 0; i < 24; i++) { const a = (lo + hi) / 2; if (A[0] + (Lj + b.y) * Math.sin(a) - b.x * Math.cos(a) > SOL + COUDE + b.bras) hi = a; else lo = a; }
  const coudeZ = A[1] + (Lj + b.y) * Math.cos(lo) + b.x * Math.sin(lo), a = mix(Math.asin((SOL + .18 - A[0]) / Lj), lo, u), h = [A[0] + Lj * Math.sin(a), A[1] + Lj * Math.cos(a)];
  const S = croise(h, Lt, [SOL + COUDE, coudeZ], b.bras); bassin(c, incline(Math.atan2(S[0] - h[0], S[1] - h[1]) + Math.atan2(b.x, b.y)), h[0], h[1], souffle);
  for (const s of 'LR') c.jambeVers(s, v3(0, A[0] + (s === 'L' ? -.048 : .048), A[1]), v3(-1, 0, 0), incline(a), 0);
  const e = c.os('upperarm01_L'), d2 = v3(-1, 0, .12); c.brasVers('L', v3(e.x, SOL + COUDE, coudeZ).sub(e), d2, align(c.main.L.f, c.main.L.n, d2, v3(0, 0, -1)), POING);
  c.brasPose('R', -2, 10, 9, 0, 25);
  const m = (p, q) => c.os(p).clone().add(c.os(q)).multiplyScalar(.5); return { fil: [m('upperarm01_L', 'upperarm01_R'), m('foot_L', 'foot_R')] };
}

// 5. Nordic : pivot au genou, corps droit ; les mains amortissent la fin. u = inclinaison en degrés.
const MAINS = 57, FOND = 77;
function nordic(c, { u }) {
  const { l1, l2 } = c.jambe, b = buste(c), yk = SOL + GENOU, zk = -.3, tg = 80, ya = cheville(c, tg, 0, .006)[0], za = zk - Math.sqrt(l2 * l2 - (ya - yk) ** 2), a = u * RAD;
  bassin(c, rot(X, u), yk + l1 * Math.cos(a), zk + l1 * Math.sin(a), 0, -u * .12);
  const f = FOND * RAD, zMain = zk + (l1 + b.y) * Math.sin(f) + .03, w = doux((u - 18) / (MAINS - 18)), Q = c.Q[c.id.spine01];
  for (const s of 'LR') {
    const sg = s === 'L' ? 1 : -1, n = `upperarm01_${s}`, h = c.os(`upperleg01_${s}`), pied = v3(sg * .115, ya, za);
    c.jambeVers(s, pied, v3(sg * .115, yk, zk).sub(h.clone().add(pied).multiplyScalar(.5)), rot(X, tg), 60);
    const e = c.os(n), pret = v3(sg * .045, -.13, .25).applyQuaternion(Q).add(e), but = pret.lerp(v3(sg * .27, SOL + .072, zMain), w);
    const d = but.clone().sub(e), pole = v3(sg * .6, -1, -.2).applyQuaternion(Q), [d1, d2] = c.coude(s, d, pole);
    c.brasVers(s, d1, d2, rot(X, mix(u, 90, w)).multiply(align(c.main[s].f, c.main[s].n, v3(0, 1, 0), v3(0, 0, 1))), OUVERTE);
  }
  return { fil: segment(c, 'upperarm01_R', 'lowerleg01_R'), etiquette: `Inclinaison : ${Math.round(u)}°`, os: 'lowerleg01_R', dessous: 34, rouleau: [ya + .075, za + .035] };
}

const SQUAT = [[1.3, 'Inspirer et gainer le ventre'], [2, 'Descendre lentement, talons au sol'], [.35, 'Genou à 90° : stop'], [.75, 'Remonter le plus vite possible']];
const MOLLET = [[.8, 'Pieds à plat, genoux tendus'], [1, 'Monter sur l’avant du pied'], [3, 'Tenir 3 s le plus haut possible'], [2, 'Redescendre lentement']];
const NORDIC = [[1.2, 'Chevilles bloquées, corps droit'], [4, 'Freiner la descente, hanches tendues'], [.6, 'Amortir avec les mains'], [.4, 'Poitrine près du sol'], [2.8, 'Repousser le sol pour remonter']];
const REBONDS = ['Avant du pied, talons sans toucher', 'Contact le plus bref possible', 'Genoux presque tendus', 'Corps droit, regard devant'];

// y : hauteur visée par la caméra ; zoom : distance relative ; cadre : largeur et hauteur à garder visibles (m) ; tapis : échelle en largeur et en longueur.
export const EXERCICES = {
  squat: { court: 'Squat', nom: 'Demi-squat', evite: 'genoux qui rentrent, talons qui décollent', y: .98, zoom: 1, tapis: [1, 1], barre: true, cycle: repetitions(SQUAT, 4, 'Répétition', (i, k) => [0, doux(k), 1, 1 - doux(k)][i]),
    pose: (c, { u }) => { const e = c.squat(u); return { ...e, fil: [v3(-.62, 0, e.milieu), v3(-.62, 1.745, e.milieu)], etiquette: `Genou : ${Math.round(e.genou)}°`, os: 'lowerleg01_R' }; } },
  rebonds: { court: 'Rebonds', nom: 'Rebonds sur place', evite: 'plier les genoux, s’écraser sur les talons', y: .98, zoom: 1, tapis: [.55, .8], pose: rebonds,
    cycle: (t) => { t %= 10; return { x: t / BOND % 1, consigne: REBONDS[Math.floor(t / 2.5)], rep: `${Math.floor(t)} s sur 10` }; } },
  mollet: { court: 'Mollet', nom: 'Extension de mollet', evite: 'plier les genoux, rebondir en bas', y: .98, zoom: 1, tapis: [.7, .8], pose: mollet, cycle: repetitions(MOLLET, 6, 'Répétition', (i, k) => [0, doux(k), 1, 1 - doux(k)][i]) },
  planche: { court: 'Planche', nom: 'Planche de face', evite: 'dos creusé, fesses trop hautes', y: .3, zoom: .72, cadre: [2.3, 1], tapis: [.5, 1.35], pose: planche,
    cycle: maintien(40, ['Coudes sous les épaules', 'Décoller les genoux'], ['Épaules, hanches, chevilles alignées', 'Serrer le ventre et les fessiers', 'Respirer sans relâcher', 'Regard vers le sol'], 'Reposer les genoux') },
  cote: { court: 'Côté', nom: 'Planche de côté', evite: 'bassin qui tombe ou qui part en arrière', y: .35, zoom: .72, cadre: [2.3, 1.2], tapis: [.6, 1.35], pose: cote, vue: 'face',
    vues: { face: [[-5.4, 1.25, .9], [0, .98, 0]], dos: [[5.4, 1.4, -.9], [0, .98, 0]], profil: [[-.9, 1.35, 5.2], [0, .98, 0]] },
    cycle: maintien(40, ['Coude sous l’épaule, pieds superposés', 'Décoller le bassin'], ['Tête, bassin, pieds alignés', 'Pousser le sol avec l’avant-bras', 'Respirer sans relâcher'], 'Reposer, puis changer de côté') },
  nordic: { court: 'Nordic', nom: 'Nordic', evite: 'plier les hanches, se laisser tomber', y: .6, zoom: .85, cadre: [2.1, 1.7], tapis: [.6, 1.4], pose: nordic,
    cycle: repetitions(NORDIC, 5, 'Répétition', (i, k) => [0, MAINS * (.75 * k + .25 * k * k), mix(MAINS, FOND, 1 - (1 - k) ** 2), FOND, FOND * (1 - doux(k))][i]) },
};
