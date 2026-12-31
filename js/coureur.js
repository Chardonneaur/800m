// Le coureur : maillage articulé et foulée calculée.
// Repère local : mètres, y vers le haut, il regarde +z, sa gauche est du côté +x.
import * as T from 'three';

const RAD = Math.PI / 180, TAU = Math.PI * 2, G = 9.81;
const X = new T.Vector3(1, 0, 0), Yv = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const V = (a) => new T.Vector3(...a);
export const rot = (axis, deg) => new T.Quaternion().setFromAxisAngle(axis, deg * RAD);
export const bend = (f, t, s) => new T.Quaternion().setFromEuler(new T.Euler(f * RAD, t * RAD, -s * RAD, 'YXZ')); // flexion avant, rotation à gauche, inclinaison à gauche
const frac = (x) => x - Math.floor(x);
export const clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, u) => a + (b - a) * u;
export const SEMELLE = 0.012, RAYON_BARRE = 0.014;

function frame(main, second) {
  const a = main.clone().normalize(), b = second.clone(); b.addScaledVector(a, -b.dot(a)).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a, b, a.clone().cross(b)));
}
export const align = (m0, s0, m1, s1) => frame(m1, s1).multiply(frame(m0, s0).invert());

// Spline d'Hermite : points [phase, valeur], pentes imposées aux deux bouts.
function hermite(k, d0, d1, x) {
  let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++;
  const m = (j) => j === 0 ? d0 : j === k.length - 1 ? d1 : (k[j + 1][1] - k[j - 1][1]) / (k[j + 1][0] - k[j - 1][0]);
  const h = k[i + 1][0] - k[i][0], u = clamp((x - k[i][0]) / h, 0, 1), v = 1 - u;
  return k[i][1] * (1 + 2 * u) * v * v + h * m(i) * u * v * v + k[i + 1][1] * u * u * (3 - 2 * u) - h * m(i + 1) * u * u * v;
}

// style : { contact (s, à l'allure de course), maillot (couleur), dossard (texte) }
export async function charger(nom, style) {
  const [meta, buf] = await Promise.all([fetch(`assets/${nom}.json`).then((r) => r.json()), fetch(`assets/${nom}.bin`).then((r) => r.arrayBuffer())]);
  return new Coureur(meta, buf, style);
}

class Coureur {
  constructor(meta, buf, style) {
    this.style = style;
    this.meta = meta; this.id = {}; meta.bones.forEach((b, i) => { this.id[b.name] = i; });
    this.parent = meta.bones.map((b) => b.parent);
    this.H = meta.bones.map((b) => V(b.head)); this.Tl = meta.bones.map((b) => V(b.tail));
    this.Q = meta.bones.map(() => new T.Quaternion()); this.W = this.H.map((h) => h.clone()); this.lq = this.Q.map((q) => q.clone());
    this.rootPos = this.H[0].clone();
    this.bones = meta.bones.map((b, i) => { const x = new T.Bone(); x.position.copy(this.H[i]); if (b.parent >= 0) x.position.sub(this.H[b.parent]); return x; });
    this.bones.forEach((b, i) => { if (this.parent[i] >= 0) this.bones[this.parent[i]].add(b); });
    this.group = new T.Group(); this.group.add(this.bones[0]); this.group.updateMatrixWorld(true);
    this.skel = new T.Skeleton(this.bones);
    for (const [name, m] of Object.entries(meta.meshes)) this.ajoute(name, m, buf);
    this.rubans = {};
    for (const [z, r] of Object.entries(meta.rubans)) this.rubans[z] = this.ruban(r);
    this.main = {};
    for (const s of 'LR') {
      const h = (b) => this.H[this.id[`${b}_${s}`]], w = h('wrist'), f = h('finger3-1').clone().sub(w).normalize();
      const n = f.clone().cross(h('finger2-1').clone().sub(h('finger5-1'))).normalize();
      if (n.dot(this.Tl[this.id[`finger3-3_${s}`]].clone().sub(h('finger3-1'))) < 0) n.negate();
      this.main[s] = { f, n, pli: f.clone().cross(n).normalize() };
    }
    const oeil = this.yeux.geometry.attributes.position, m = [0, 0, -9]; let y0 = 9, y1 = 0, x0 = 9, x1 = 0;
    for (let i = 0; i < oeil.count; i++) { const x = oeil.getX(i), y = oeil.getY(i); if (x < 0) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); m[2] = Math.max(m[2], oeil.getZ(i)); }
    this.yeux.material.userData.uniforms.uOeil.value.set((x0 + x1) / 2 + .001, (y0 + y1) / 2, m[2] - .01);
    this.jambe = this.mesureJambe(); this.debout();
  }

  ajoute(name, m, buf) {
    let o = m.o; const take = (C, len) => { const a = new C(buf, o, len); o += len * C.BYTES_PER_ELEMENT; return a; };
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(take(Float32Array, m.v * 3), 3));
    g.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, m.v * 4), 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(take(Uint8Array, m.v * 4), 4, true));
    const n4 = take(Int8Array, m.v * 4), n3 = new Float32Array(m.v * 3);
    for (let i = 0; i < m.v; i++) for (let k = 0; k < 3; k++) n3[i * 3 + k] = n4[i * 4 + k] / 127;
    g.setAttribute('normal', new T.BufferAttribute(n3, 3)); g.setIndex(new T.BufferAttribute(take(Uint16Array, m.t * 3), 1));
    const mesh = new T.SkinnedMesh(g, matiere(name, this.style));
    mesh.bind(this.skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh); this[name] = mesh;
  }

  // Mètre ruban posé sur la peau, qui suit le mouvement.
  ruban(r) {
    const N = r.p.length, K = 6, P = [], I = [], SI = [], SW = [], c = r.p.reduce((a, p) => a.add(V(p)), new T.Vector3()).divideScalar(N);
    const pts = r.p.map(V), ax = pts[0].clone().sub(c).cross(pts[Math.floor(N / 4)].clone().sub(c)).normalize();
    pts.forEach((p, i) => {
      const out = p.clone().sub(c).normalize(), b = p.clone().addScaledVector(out, .007);
      for (let k = 0; k < K; k++) {
        const a = k / K * TAU, q = b.clone().addScaledVector(out, .0035 * Math.cos(a)).addScaledVector(ax, .006 * Math.sin(a));
        P.push(q.x, q.y, q.z); SI.push(...r.i[i]); SW.push(...r.w[i]);
        const j = (i + 1) % N, l = (k + 1) % K; I.push(i * K + k, j * K + k, i * K + l, j * K + k, j * K + l, i * K + l);
      }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
    g.setIndex(I); g.computeVertexNormals();
    const m = new T.SkinnedMesh(g, new T.MeshBasicMaterial({ color: 0xffd23f, side: T.DoubleSide }));
    m.bind(this.skel, new T.Matrix4()); m.frustumCulled = false; m.visible = false; m.userData.centre = c; m.userData.os = r.i[0][0]; this.group.add(m); return m;
  }

  // --- cinématique directe ---
  fk() {
    for (let i = 0; i < this.lq.length; i++) {
      const p = this.parent[i];
      if (p < 0) { this.Q[i].copy(this.lq[i]); this.W[i].copy(this.rootPos); continue; }
      this.Q[i].multiplyQuaternions(this.Q[p], this.lq[i]);
      this.W[i].copy(this.H[i]).sub(this.H[p]).applyQuaternion(this.Q[p]).add(this.W[p]);
    }
  }
  monde(nom, q) { const i = this.id[nom]; this.lq[i].copy(this.Q[this.parent[i]]).invert().multiply(q); this.fk(); }
  ecrire() { this.bones.forEach((b, i) => b.quaternion.copy(this.lq[i])); this.bones[0].position.copy(this.rootPos); }

  mesureJambe() {
    const h = (b) => this.H[this.id[b + '_L']], a = h('upperleg01'), b = h('lowerleg01'), c = h('foot'), d = h('toe2-1');
    return { l1: a.distanceTo(b), l2: b.distanceTo(c), hx: a.x, dz: d.z - c.z, dy: d.y - c.y, by: d.y };
  }

  // Cycle d'une jambe, dans le plan sagittal. p = 0 à la pose du pied, `duty` au décollage.
  // Rend l'angle de cuisse (avant > 0), la flexion du genou et le tangage du pied (talon levé > 0).
  cycle(p, duty, course, hy, hz) {
    const { l1, l2, dz, dy, by } = this.jambe, k = course.ampl;
    const appui = (u, y, z) => { // u : 0 à 1 pendant l'appui, avant-pied immobile au sol
      const tang = hermite([[0, 9], [.22, 3], [.5, 9], [.78, 32], [1, 60]], -40, 95, u) * mix(.75, 1, k);
      const t = tang * RAD, zb = course.avant - course.trajet * u;
      const za = zb - (dz * Math.cos(t) + dy * Math.sin(t)), ya = by + (dz * Math.sin(t) - dy * Math.cos(t));
      const dx = za - z, h = (y - ya) / Math.cos(course.beta * RAD), r = Math.hypot(dx, h), d = Math.min(r, (l1 + l2) * .9985);
      const dir = Math.atan2(dx, h), A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), K = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
      return { th: (dir + A) / RAD, ge: 180 - K / RAD, tg: tang, trop: r - d };
    };
    if (p < duty) return { ...appui(p / duty, hy, hz), appui: true };
    // Suspension : points de passage raccordés aux angles réels du décollage et de la pose.
    const e = .02, f = (u) => appui(u, course.hauteur(u * duty), 0);
    const A1 = f(1), A0 = f(1 - e), B0 = f(0), B1 = f(e), q = (p - duty) / (1 - duty), sc = (1 - duty) / duty / e;
    const cheville = (o) => o.tg - (o.ge - o.th), sl = (g) => [(g(A1) - g(A0)) * sc, (g(B1) - g(B0)) * sc];
    const run = (g, keys) => { const [d0, d1] = sl(g); return hermite([[0, g(A1)], ...keys, [1, g(B0)]], clamp(d0, -260, 260), clamp(d1, -260, 260), q); };
    const th = run((o) => o.th, [[.16, mix(-14, -24, k)], [.42, mix(14, 18, k)], [.66, mix(40, 59, k)], [.84, mix(38, 52, k)]]);
    const ge = run((o) => o.ge, [[.18, mix(40, 58, k)], [.42, mix(88, 118, k)], [.62, mix(78, 100, k)], [.82, mix(38, 46, k)]]);
    const ch = run(cheville, [[.2, 16], [.45, 6], [.75, 0], [.9, 4]]);
    return { th, ge, tg: ge - th + ch, trop: 0, appui: false };
  }

  jambePose(s, o, beta, orteil) {
    const sg = s === 'L' ? 1 : -1, n = (b) => `${b}_${s}`, h = (b) => this.H[this.id[n(b)]];
    const lat = rot(Z, -sg * beta), hinge = X.clone().applyQuaternion(lat);
    const dir = (a) => new T.Vector3(0, -Math.cos(a * RAD), Math.sin(a * RAD)).applyQuaternion(lat);
    const d1 = dir(o.th), d2 = dir(o.th - o.ge), A = h('upperleg01'), B = h('lowerleg01'), C = h('foot');
    const q1 = align(B.clone().sub(A), X, d1, hinge), q2 = align(C.clone().sub(B), X, d2, hinge);
    this.monde(n('upperleg01'), q1); this.monde(n('upperleg02'), q1); this.monde(n('lowerleg01'), q2); this.monde(n('lowerleg02'), q2);
    this.monde(n('foot'), rot(X, o.tg)); this.lq[this.id[n('toe2-1')]].copy(rot(X, -orteil)); this.fk();
  }

  // phi : épaule vers l'avant ; coude : flexion ; ecart : bras décollé du buste ; rentre : avant-bras vers l'intérieur.
  brasPose(s, phi, coude, ecart, rentre, poing, prona = 0) {
    const sg = s === 'L' ? 1 : -1, n = (b) => `${b}_${s}`, h = (b) => this.H[this.id[n(b)]], q0 = this.Q[this.id.spine01];
    this.lq[this.id[n('clavicle')]].copy(rot(Yv, -sg * phi * .16).multiply(rot(Z, -sg * 4))); this.fk();
    const abd = rot(Z, sg * ecart), d1 = new T.Vector3(0, -1, 0).applyQuaternion(rot(X, -phi)).applyQuaternion(abd);
    const lat = X.clone().applyQuaternion(abd).applyAxisAngle(d1, sg * rentre * RAD);
    const d2 = d1.clone().applyAxisAngle(lat, -coude * RAD), h1 = d1.clone().cross(d2).normalize();
    for (const v of [d1, d2, h1]) v.applyQuaternion(q0);
    const A = h('upperarm01'), B = h('lowerarm01'), C = h('wrist'), r1 = B.clone().sub(A), r2 = C.clone().sub(B), h0 = r1.clone().cross(r2).normalize();
    const q1 = align(r1, h0, d1, h1), q2 = align(r2, h0, d2, h1), pq = this.Q[this.parent[this.id[n('upperarm01')]]];
    const swing = new T.Quaternion().setFromUnitVectors(r1.clone().normalize().applyQuaternion(pq), d1).multiply(pq);
    this.monde(n('upperarm01'), swing.slerp(q1, .5)); this.monde(n('upperarm02'), q1); this.monde(n('lowerarm01'), q2);
    const tw = (k) => new T.Quaternion().setFromAxisAngle(d2, sg * prona * k * RAD).multiply(q2);
    this.monde(n('lowerarm02'), tw(.5)); this.monde(n('wrist'), tw(1));
    const pli = this.main[s].pli;
    for (let f = 2; f <= 5; f++) [.75, 1, .7].forEach((a, i) => this.lq[this.id[`finger${f}-${i + 1}_${s}`]].setFromAxisAngle(pli, poing * a * RAD));
    [.12, .3, .45].forEach((a, i) => this.lq[this.id[`finger1-${i + 1}_${s}`]].setFromAxisAngle(pli, poing * a * RAD));
    this.fk();
  }

  tronc(bassin, reins, buste, tete) {
    const id = this.id; this.lq.forEach((q) => q.identity());
    this.lq[0].copy(bend(...bassin));
    for (const b of ['spine05', 'spine04', 'spine03']) this.lq[id[b]].copy(bend(...reins.map((x) => x / 3)));
    for (const b of ['spine02', 'spine01']) this.lq[id[b]].copy(bend(...buste.map((x) => x / 2)));
    for (const b of ['neck01', 'neck02', 'neck03', 'head']) this.lq[id[b]].copy(bend(...tete.map((x) => x / 4)));
  }

  debout() {
    this.tronc([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]);
    const o = { th: 2, ge: 4, tg: 0 };
    this.rootPos.copy(this.H[0]); this.fk();
    for (const s of 'LR') { this.jambePose(s, o, -4, 0); this.brasPose(s, -3, 14, 20, 12, 22, 0); }
    // Pieds au sol.
    this.rootPos.y += this.H[this.id.foot_L].y - this.W[this.id.foot_L].y; this.fk(); this.ecrire();
  }

 // Debout, pieds fixes. forme : 1 redressé, 0 voûté et pâle ; la respiration s'accélère avec la fatigue.
  attitude(forme, t) {
    const u = 1 - forme, a = this.H[this.id.foot_L], hx = this.jambe.hx, souffle = Math.sin(t * mix(1.5, 3.2, u)) * mix(.8, 2, u);
    this.tronc([6 * u, 0, 0], [16 * u, 0, 0], [mix(-2, 16, u) - souffle, 0, 0], [mix(0, 22, u) + souffle * .6, 0, 0]); this.rootPos.copy(this.H[0]); this.fk();
    const m = this.os('upperleg01_L').clone().add(this.os('upperleg01_R')).multiplyScalar(.5), h = this.H[this.id.upperleg01_L];
    this.rootPos.add(new T.Vector3(0, h.y - mix(.004, .035, u), h.z - .05 * u).sub(m)); this.fk();
    for (const s of 'LR') {
      const sg = s === 'L' ? 1 : -1; this.jambeVers(s, new T.Vector3(sg * (hx + .03), a.y, a.z), new T.Vector3(sg * .12, 0, 1), rot(X, 0), 0);
      this.brasPose(s, mix(-3, 24, u), mix(14, 10, u), mix(20, 9, u), 12, mix(22, 12, u), 0);
    }
    this.ecrire(); this.teint(u);
  }
  teint(u) { this.peau.material.color.set(0xb98262).lerp(new T.Color(0xa9a08c), .6 * u); }

  // Point d'appui de la barre : creux des trapèzes, mesuré sur la peau au repos.
  appuiBarre() {
    if (!this.appui) {
      const p = this.peau.geometry.attributes.position; let z = 9;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < .1 && Math.abs(p.getY(i) - 1.45) < .02) z = Math.min(z, p.getZ(i));
      this.appui = new T.Vector3(0, 1.45, z - RAYON_BARRE - .006).sub(this.H[this.id.spine01]);
    }
    return this.appui.clone().applyQuaternion(this.Q[this.id.spine01]).add(this.W[this.id.spine01]);
  }

  // Demi-squat. u : 0 debout, 1 en bas (genou à 90°). Pieds fixes, barre à l'aplomb du milieu du pied.
  squat(u) {
    const { l1, l2 } = this.jambe, ge = mix(6, 90, u), th = mix(3, 58, u), an = this.H[this.id.foot_L], milieu = an.z + .05;
    const haut = l1 * Math.cos(th * RAD) + l2 * Math.cos((ge - th) * RAD), beta = -Math.asin(.085 / haut) / RAD;
    let a = -10, b = 75, barre;
    for (let k = 0; k < 14; k++) { // le buste s'incline juste assez pour équilibrer la charge
      const inc = (a + b) / 2;
      this.tronc([inc, 0, 0], [0, 0, 0], [0, 0, 0], [-inc * .62, 0, 0]); this.rootPos.copy(this.H[0]); this.fk();
      const hip = this.W[this.id.upperleg01_L], dz = an.z - (hip.z + l1 * Math.sin(th * RAD) - l2 * Math.sin((ge - th) * RAD));
      this.rootPos.y += an.y + haut * Math.cos(beta * RAD) - hip.y; this.rootPos.z += dz; this.fk();
      barre = this.appuiBarre(); if (barre.z > milieu) b = inc; else a = inc;
    }
    for (const s of 'LR') { this.jambePose(s, { th, ge, tg: 0 }, beta, 0); this.tenir(s, barre); }
    this.ecrire(); return { barre, genou: 180 - ge, milieu };
  }

  // Main posée sur la barre : épaule et coude résolus à deux segments, coude vers le bas.
  tenir(s, barre) {
    const sg = s === 'L' ? 1 : -1, n = (b) => `${b}_${s}`, m = this.main[s];
    this.lq[this.id[n('clavicle')]].copy(rot(Yv, sg * 9)); this.fk();
    // Paume vers l'avant, doigts par-dessus la barre.
    const q3 = align(m.f, m.n, new T.Vector3(sg * .12, .93, .12), Z), paume = m.f.clone().multiplyScalar(.075).addScaledVector(m.n, .012 + RAYON_BARRE).applyQuaternion(q3);
    const but = new T.Vector3(sg * .39, barre.y, barre.z).sub(paume), d = but.sub(this.W[this.id[n('upperarm01')]]);
    const [d1, d2] = this.coude(s, d, new T.Vector3(sg * .35, -1, -.25)); this.brasVers(s, d1, d2, q3, [62, 70, 45]);
  }
  os(nom) { return this.W[this.id[nom]]; }

  // Directions du bras et de l'avant-bras pour amener le poignet à `d` de l'épaule, coude du côté `pole`.
  coude(s, d, pole) {
    const h = (b) => this.H[this.id[`${b}_${s}`]], a = h('lowerarm01').distanceTo(h('upperarm01')), b = h('wrist').distanceTo(h('lowerarm01'));
    const l = clamp(d.length(), Math.abs(a - b) + .03, (a + b) * .998), u = d.clone().normalize(), c = (a * a + l * l - b * b) / (2 * a * l);
    const p = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), d1 = u.clone().multiplyScalar(a * c).addScaledVector(p, a * Math.sqrt(1 - c * c));
    return [d1, u.multiplyScalar(l).sub(d1)];
  }
  // Bras orienté selon d1, avant-bras selon d2, main selon q3 ; doigts : flexion des trois phalanges.
  brasVers(s, d1, d2, q3, doigts) {
    const n = (b) => `${b}_${s}`, h = (b) => this.H[this.id[n(b)]], r1 = h('lowerarm01').clone().sub(h('upperarm01')), r2 = h('wrist').clone().sub(h('lowerarm01'));
    const h0 = r1.clone().cross(r2).normalize(), h1 = d1.clone().cross(d2).normalize(), q1 = align(r1, h0, d1, h1), q2 = align(r2, h0, d2, h1);
    const pq = this.Q[this.parent[this.id[n('upperarm01')]]], sw = new T.Quaternion().setFromUnitVectors(r1.clone().normalize().applyQuaternion(pq), d1.clone().normalize()).multiply(pq);
    this.monde(n('upperarm01'), sw.slerp(q1, .5)); this.monde(n('upperarm02'), q1); this.monde(n('lowerarm01'), q2);
    const tw = new T.Quaternion().setFromUnitVectors(r2.clone().normalize().applyQuaternion(q3), d2.clone().normalize()).multiply(q3), k = doigts[0] / 62;
    this.monde(n('lowerarm02'), q2.clone().slerp(tw, .6)); this.monde(n('wrist'), q3);
    for (let f = 2; f <= 5; f++) doigts.forEach((x, i) => this.lq[this.id[`finger${f}-${i + 1}_${s}`]].setFromAxisAngle(this.main[s].pli, x * RAD));
    [10, 20, 25].forEach((x, i) => this.lq[this.id[`finger1-${i + 1}_${s}`]].setFromAxisAngle(this.main[s].pli, x * k * RAD));
    this.fk();
  }
  // Cheville amenée à la position `but`, genou du côté `pole`.
  jambeVers(s, but, pole, qPied, orteil) {
    const { l1, l2 } = this.jambe, n = (b) => `${b}_${s}`, h = (b) => this.H[this.id[n(b)]], A = h('upperleg01'), B = h('lowerleg01'), C = h('foot');
    const d = but.clone().sub(this.os(n('upperleg01'))), l = clamp(d.length(), .1, (l1 + l2) * .9995); d.normalize();
    const c = (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), axe = p.clone().cross(d);
    const d1 = d.clone().multiplyScalar(l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c)), d2 = d.multiplyScalar(l).sub(d1), q1 = align(B.clone().sub(A), X, d1, axe), q2 = align(C.clone().sub(B), X, d2, axe);
    this.monde(n('upperleg01'), q1); this.monde(n('upperleg02'), q1); this.monde(n('lowerleg01'), q2); this.monde(n('lowerleg02'), q2);
    this.monde(n('foot'), qPied); this.lq[this.id[n('toe2-1')]].copy(rot(X, -orteil)); this.fk();
  }

  // nbPas : nombre de pas depuis le départ (un cycle = deux pas), v : vitesse en m/s, L : longueur du pas.
  courir(nbPas, v, L) {
    const k = clamp((v - 1.2) / 5, 0, 1), Tpas = L / Math.max(v, .6), Tcyc = 2 * Tpas;
    // À faible vitesse (premiers mètres), le contact occupe une plus grande part du cycle.
    const trajet = Math.min(this.style.contact * Math.max(v, .6), .905, L * .8), duty = trajet / (2 * L), tc = duty * Tcyc, tf = Tpas - tc;
    const vz = clamp(G * tf / 2, 0, 1), creux = vz * tc / Math.PI, base = this.H[this.id.upperleg01_L].y - mix(.05, .036, k);
    const hauteur = (ph) => { const t = frac(ph * 2) / 2 * Tcyc; return base + (t < tc ? -creux * Math.sin(Math.PI * t / tc) : vz * (t - tc) * (1 - (t - tc) / tf)); };
    const course = { trajet, avant: trajet * .47 + .012, beta: 4.6, ampl: k, hauteur };
    const pL = frac(nbPas / 2), pR = frac(pL + .5), hy = hauteur(pL);
    const osc = Math.cos(TAU * (pL + .09)), lat = Math.sin(TAU * (pL + .02));
    const penche = mix(4, 6.5, k);
    this.tronc([penche + 3, -7 * k * osc, 2.5 * lat], [0, 6 * k * osc, -2 * lat], [penche * .15 - 1, 13 * k * osc, -1.5 * lat], [-penche * .85 - 1, -12 * k * osc, 1]);
    // Position du bassin : la moyenne des deux hanches suit la hauteur calculée.
    this.rootPos.copy(this.H[0]); this.fk();
    const mL = this.W[this.id.upperleg01_L], mR = this.W[this.id.upperleg01_R];
    this.rootPos.x -= (mL.x + mR.x) / 2; this.rootPos.y += hy - (mL.y + mR.y) / 2; this.rootPos.z -= (mL.z + mR.z) / 2; this.fk();
    const info = { trop: 0, pied: {} };
    for (const [s, p] of [['L', pL], ['R', pR]]) {
      const hip = this.W[this.id['upperleg01_' + s]], o = this.cycle(p, duty, course, hip.y, hip.z);
      const orteil = o.appui ? clamp(o.tg, 0, 62) : hermite([[0, clamp(o.tg, 0, 60)], [.18, 12], [1, 6]], -200, 0, (p - duty) / (1 - duty));
      this.jambePose(s, o, course.beta, Math.min(orteil, 60)); info.trop = Math.max(info.trop, o.trop); info.pied[s] = { ...o, p };
    }
    // Bras opposé à la jambe : la main gauche avance avec le genou droit.
    for (const [s, p] of [['L', pR], ['R', pL]]) {
      const c = Math.cos(TAU * (p - .74)), a = mix(16, 40, k);
      this.brasPose(s, -10 + a * c, mix(80, 92, k) + 14 * c, 13, 20 + 12 * c, 68, 0);
    }
    this.ecrire(); this.info = info;
  }
}

// --- matières ------------------------------------------------------------
function dossard(txt) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const x = c.getContext('2d');
  x.fillStyle = '#f6f6f2'; x.fillRect(0, 0, 512, 384); x.fillStyle = '#b8402a'; x.fillRect(0, 0, 512, 62);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 42px Archivo, sans-serif'; x.fillText('800 MÈTRES', 256, 46);
  x.fillStyle = '#14202f'; x.font = '800 230px Archivo, sans-serif'; x.fillText(txt, 256, 300, 470);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function matiere(name, style) {
  const base = { peau: [0xb98262, .58], yeux: [0xf2eee8, .25], short: [0x14202f, .72], maillot: [style.maillot, .78], chaussures: [0xe9ff4d, .5], cheveux: [0x2b211c, .95] }[name];
  const m = new T.MeshStandardMaterial({ color: base[0], roughness: base[1], side: ['short', 'maillot', 'chaussures'].includes(name) ? T.DoubleSide : T.FrontSide });
  const code = {
    peau: `float ax = abs(vR.x); if (vR.y < 0.052) discard; // le pied est dans la chaussure
      float av = smoothstep(0.06, 0.1, vR.z);
      // Cheveux ras fondus dans la peau, sourcils, barbe naissante, lèvres.
      float ligne = mix(1.738 - 5.0 * ax * ax, 1.6, smoothstep(0.08, 0.03, vR.z)); ligne = mix(ligne, 1.578, smoothstep(0.02, -0.03, vR.z));
      float ch = smoothstep(ligne - 0.006, ligne + 0.012, vR.y) * step(1.55, vR.y);
      float so = av * smoothstep(0.0055, 0.002, abs(vR.y - (1.6815 + 0.10 * (ax - 0.02) - 6.0 * (ax - 0.03) * (ax - 0.03)))) * smoothstep(0.010, 0.017, ax) * smoothstep(0.054, 0.044, ax);
      float ba = smoothstep(0.02, 0.06, vR.z) * smoothstep(1.632, 1.6, vR.y) * smoothstep(1.53, 1.555, vR.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.12, 0.09), 0.2 * ba);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.022, 0.016), max(0.8 * ch, 0.8 * so));`,
    yeux: `vec2 e = vec2(abs(vR.x) - uOeil.x, vR.y - uOeil.y); float d = length(e);
      if (vR.z > uOeil.z) { diffuseColor.rgb = mix(vec3(0.16, 0.1, 0.06), diffuseColor.rgb, smoothstep(0.0055, 0.0062, d)); diffuseColor.rgb = mix(vec3(0.01), diffuseColor.rgb, smoothstep(0.0022, 0.0028, d)); }`,
    short: `float bas = 0.735 + 0.03 * smoothstep(0.06, 0.2, abs(vR.x)); if (vR.y < bas || vR.y > 1.055) discard;
      float cote = smoothstep(0.012, 0.010, abs(vR.z + 0.005)) * step(0.1, abs(vR.x)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.9, 0.06), cote);
      if (vR.y < bas + 0.006) diffuseColor.rgb *= 0.6;`,
    maillot: `float ax = abs(vR.x), y = vR.y;
      float manche = mix(0.118, 0.19, smoothstep(1.42, 1.25, y)) ;
      float col = mix(1.468, 1.372, smoothstep(-0.03, 0.09, vR.z)) + 9.0 * ax * ax;
      if (y < 0.985 || y > col || (ax > manche && y > 1.225)) discard;
      float bord = min(min(col - y, y > 1.225 ? manche - ax : 1.0), y - 0.985); if (bord < 0.007) diffuseColor.rgb = vec3(0.9);
      vec2 u = vec2((vR.z > 0.0 ? vR.x : -vR.x) / 0.2 + 0.5, (y - 1.13) / 0.15); 
      if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) diffuseColor.rgb = texture2D(uDossard, u).rgb;`,
    chaussures: `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.08, 0.12), step(0.074, vR.y) * step(vR.z, 0.06));
      if (vR.y < 0.008) diffuseColor.rgb = vec3(0.92); if (vR.y < -0.0095) diffuseColor.rgb = vec3(0.6, 0.08, 0.04);
      float b = abs(fract((vR.z - vR.y * 0.9) * 24.0) - 0.5); float zone = step(0.02, vR.z) * step(vR.z, 0.105) * step(0.018, vR.y) * step(vR.y, 0.05);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.08, 0.12), zone * smoothstep(0.17, 0.13, b));`,
    cheveux: `float ax = abs(vR.x); float ligne = mix(1.742 - 5.0 * ax * ax, 1.606, smoothstep(0.08, 0.03, vR.z)); ligne = mix(ligne, 1.584, smoothstep(0.02, -0.03, vR.z));
      if (vR.y < ligne || (ax > 0.069 && vR.y < 1.676 && vR.z > -0.03)) discard;
      float gris = smoothstep(1.70, 1.63, vR.y) * smoothstep(0.05, 0.07, ax); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.08, 0.075), gris);`,
  }[name];
  const uniforms = { uDossard: { value: name === 'maillot' ? dossard(style.dossard) : null }, uOeil: { value: new T.Vector3() } };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;');
    s.fragmentShader = 'uniform sampler2D uDossard; uniform vec3 uOeil; varying vec3 vR;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${code}`);
  };
  m.customProgramCacheKey = () => name; return m;
}
