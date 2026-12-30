// Le stade : piste de 400 m à huit couloirs, repères et arrière-plan.
import * as T from 'three';
import { DROITE, anneau } from './course.js';

const COULOIR = 1.22, R_INT = 36.5, L = DROITE / 2;
// Bande en forme d'anneau entre deux rayons.
function bande(r0, r1, y, mat, n = 260) {
  const P = [], I = [], pts = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([-Math.cos(a), Math.sin(a), L]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([Math.cos(a), -Math.sin(a), -L]); }
  pts.push(pts[0]);
  pts.forEach(([x, z, c], i) => { P.push(x * r0, y, c + z * r0, x * r1, y, c + z * r1); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
}
function grain(c1, c2, taille) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = c1; x.fillRect(0, 0, 256, 256);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; x.fillStyle = c2;
  for (let i = 0; i < 5200; i++) { x.globalAlpha = .1 + .3 * rnd(); x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.userData = { taille }; return t;
}
// Texture plaquée d'après la position au sol, sans coordonnées UV.
function sol(tex) {
  const m = new T.MeshStandardMaterial({ roughness: .95, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = { value: tex };
    s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = 'uniform sampler2D uT; varying vec3 vP;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(texture2D(uT, vP.xz / ${tex.userData.taille.toFixed(1)}).rgb, texture2D(uT, vP.zx / ${(tex.userData.taille * 7.3).toFixed(1)}).rgb, 0.4);`);
  };
  m.customProgramCacheKey = () => 'sol' + tex.id; return m;
}
function texte(t, l, h, color = '#fff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / l); const x = c.getContext('2d');
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${c.height * .8}px Archivo, sans-serif`; x.fillText(t, 256, c.height / 2, 500);
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8;
  return new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ map: m, transparent: true, depthWrite: false }));
}

// Feuillage : sphère bosselée.
function houppe() {
  const g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const b = Math.sin(v.x * 7 + 1) * Math.sin(v.y * 8 + 2) * Math.sin(v.z * 7) + .5 * Math.sin(v.x * 17) * Math.sin(v.y * 15 + 1) * Math.sin(v.z * 19 + 2); v.multiplyScalar(1 + .16 * b); p.setXYZ(i, v.x, v.y, v.z); }
  // Normales dérivées de la position : pas de facettes visibles.
  const n = g.attributes.normal, e = .01; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.length(); v.normalize(); v.y += (l - 1) * 2 + e; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

export function stade() {
  const g = new T.Group(), blanc = new T.MeshStandardMaterial({ color: 0xf3f1ec, roughness: .8, side: T.DoubleSide });
  const herbe = new T.Mesh(new T.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), sol(grain('#6f8f5a', '#4e7040', 5))); herbe.position.y = -.03; herbe.receiveShadow = true; g.add(herbe);
  const R_EXT = R_INT + 8 * COULOIR;
  g.add(bande(R_INT - .9, R_EXT + 1.2, 0, sol(grain('#b1492f', '#7d2f1e', 1.6))));
  for (let i = 0; i <= 8; i++) { const r = R_INT + i * COULOIR; g.add(bande(r - .025, r + .025, .004, blanc)); }
  // Lisse intérieure.
  const lisse = bande(R_INT - .07, R_INT - .02, .05, blanc); lisse.castShadow = true; g.add(lisse);
  // Lignes tous les 100 m et numéros de couloir.
  for (let k = 0; k < 4; k++) {
    const m = new T.Mesh(new T.PlaneGeometry(8 * COULOIR, k ? .05 : .1).rotateX(-Math.PI / 2), blanc), a = anneau(k * 100, R_INT + 4 * COULOIR);
    m.position.set(a.x, .006, a.z); m.rotation.y = a.cap; g.add(m);
    const p = anneau(k * 100, R_INT - 1.7), n = new T.Group(), t = texte(k ? `${k * 100} m` : 'Arrivée', 2.2, .62, '#14202f');
    const f = new T.Mesh(new T.BoxGeometry(2.3, .7, .06), new T.MeshStandardMaterial({ color: 0xffd23f, roughness: .7 })); f.castShadow = true; f.position.y = .5; t.position.set(0, .5, .035); t.rotation.y = 0;
    const t2 = t.clone(); t2.position.z = -.035; t2.rotation.y = Math.PI; n.add(f, t, t2); n.position.set(p.x, 0, p.z); n.rotation.y = p.cap + Math.PI / 2; g.add(n);
  }
  for (let i = 0; i < 8; i++) { const a = anneau(398.9, R_INT + (i + .5) * COULOIR), t = texte(`${i + 1}`, .62, .8), h = new T.Group(); t.rotation.set(-Math.PI / 2, 0, Math.PI); h.add(t); h.position.set(a.x, .008, a.z); h.rotation.y = a.cap; g.add(h); }

  // Main courante et panneaux : ils défilent et donnent la sensation de vitesse.
  const N = 96, R = R_EXT + 3.2, LONG = 400 / N, d = new T.Object3D();
  const pan = new T.InstancedMesh(new T.BoxGeometry(.06, .85, 1), new T.MeshStandardMaterial({ roughness: .75 }), N), c = new T.Color();
  const teintes = [0x1f4fa3, 0xf3f1ec, 0x1f4fa3, 0x14202f];
  for (let i = 0; i < N; i++) {
    const a = anneau(i * LONG, R); d.position.set(a.x, .45, a.z); d.rotation.set(0, a.cap, 0); d.scale.set(1, 1, LONG * (a.virage ? R / 36.8 : 1) * .985); d.updateMatrix();
    pan.setMatrixAt(i, d.matrix); pan.setColorAt(i, c.setHex(teintes[i % 4]));
  }
  pan.castShadow = pan.receiveShadow = true; g.add(pan);

  // Tribune le long de la ligne d'arrivée.
  const beton = new T.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .9 }), sieges = new T.InstancedMesh(new T.BoxGeometry(.42, .4, .4), new T.MeshStandardMaterial({ roughness: .7 }), 8 * 110); let q = 0;
  for (let r = 0; r < 8; r++) {
    const m = new T.Mesh(new T.BoxGeometry(.9, .45 * (r + 1) + .6, 70), beton); m.position.set(-(R + 4 + r * .9), (.45 * (r + 1) + .6) / 2, 5); m.receiveShadow = true; g.add(m);
    for (let i = 0; i < 110; i++) { d.position.set(m.position.x - .12, .45 * (r + 1) + .8, -29 + i * .62 + 5 - 4.5); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); sieges.setMatrixAt(q, d.matrix); sieges.setColorAt(q++, c.setHex((i * 7 + r * 13) % 11 < 2 ? 0xffd23f : 0x3d6cc0)); }
  }
  g.add(sieges);
  const toit = new T.Mesh(new T.BoxGeometry(10, .18, 72), new T.MeshStandardMaterial({ color: 0xf3f1ec, roughness: .6 })); toit.position.set(-(R + 9), 7.6, 5); toit.rotation.z = .1; g.add(toit);
  for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.CylinderGeometry(.1, .1, 8, 8), blanc); m.position.set(-(R + 12), 3.8, -28 + i * 11); g.add(m); }

  // Arbres.
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, NA = 190;
  const feu = new T.InstancedMesh(houppe(), new T.MeshStandardMaterial({ roughness: 1 }), NA * 2), tr = new T.InstancedMesh(new T.CylinderGeometry(.16, .24, 3, 6), new T.MeshStandardMaterial({ color: 0x5b4636 }), NA);
  for (let i = 0; i < NA; i++) {
    const a = anneau(i * 400 / NA + rnd() * 2, R + 34 + rnd() * 30), h = 3 + rnd() * 3.6;
    d.rotation.set(0, rnd() * 6, 0); d.scale.set(1, 1, 1); d.position.set(a.x, 1.5, a.z); d.updateMatrix(); tr.setMatrixAt(i, d.matrix);
    for (let j = 0; j < 2; j++) { d.position.set(a.x + (rnd() - .5) * 2, 2.4 + h * (.4 + .45 * j), a.z + (rnd() - .5) * 2); d.scale.set(h * (.55 - .14 * j), h * .55, h * (.55 - .14 * j)); d.updateMatrix(); feu.setMatrixAt(i * 2 + j, d.matrix); feu.setColorAt(i * 2 + j, c.setHSL(.25 + rnd() * .06, .3, .17 + rnd() * .08)); }
  }
  g.add(tr, feu);
  // Mâts d'éclairage.
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const m = new T.Mesh(new T.CylinderGeometry(.18, .3, 24, 8), blanc), t = new T.Mesh(new T.BoxGeometry(.4, 2.4, 4), blanc); m.position.set(x * (R + 19), 12, z * 62); t.position.set(x * (R + 18.6), 24, z * 62); g.add(m, t);
  }
  return g;
}

export function ciel() {
  return new T.Mesh(new T.SphereGeometry(420, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying float h; void main(){ vec3 c = mix(vec3(.80,.87,.92), vec3(.36,.57,.78), smoothstep(0., .55, h)); gl_FragColor = vec4(c, 1.); }` }));
}

// Barre olympique (2,20 m, disques de 45 cm), tapis et repère vertical du milieu du pied.
export function barre(rayon) {
  const g = new T.Group(), acier = new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: .32, metalness: .75 });
  const cyl = (r, l, x, mat) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, l, 40).rotateZ(Math.PI / 2), mat); m.position.x = x; m.castShadow = true; g.add(m); };
  cyl(rayon, 1.32, 0, acier);
  for (const s of [1, -1]) {
    cyl(.025, .43, s * .885, acier); cyl(.036, .02, s * .665, acier);
    cyl(.225, .055, s * .71, new T.MeshStandardMaterial({ color: 0x1f4fa3, roughness: .7 })); cyl(.07, .06, s * .71, acier);
    cyl(.16, .035, s * .76, new T.MeshStandardMaterial({ color: 0xffd23f, roughness: .7 })); cyl(.04, .04, s * .8, acier);
  }
  return g;
}
export function plateau() {
  const g = new T.Group(), m = new T.Mesh(new T.BoxGeometry(2.7, .02, 1.7), new T.MeshStandardMaterial({ color: 0x3a4048, roughness: .95 }));
  m.position.y = -.01; m.receiveShadow = true; g.add(m); return g;
}
// Haltère court, axe selon x.
export function haltere() {
  const g = new T.Group(), acier = new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: .32, metalness: .75 }), fonte = new T.MeshStandardMaterial({ color: 0x1f4fa3, roughness: .7 });
  const cyl = (r, l, x, mat) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, l, 32).rotateZ(Math.PI / 2), mat); m.position.x = x; m.castShadow = true; g.add(m); };
  cyl(.014, .3, 0, acier); for (const s of [1, -1]) { cyl(.085, .055, s * .1, fonte); cyl(.065, .03, s * .1425, fonte); } return g;
}
// Rouleau qui bloque les chevilles, posé à la hauteur h.
export function rouleau(h) {
  const g = new T.Group(), mousse = new T.MeshStandardMaterial({ color: 0xb1492f, roughness: .9 }), acier = new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: .4, metalness: .6 });
  const pose = (geo, mat, x, y) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; g.add(m); };
  pose(new T.CylinderGeometry(.038, .038, .5, 24).rotateZ(Math.PI / 2), mousse, 0, 0); pose(new T.CylinderGeometry(.012, .012, .72, 12).rotateZ(Math.PI / 2), acier, 0, 0);
  for (const s of [1, -1]) { pose(new T.CylinderGeometry(.014, .014, h, 12), acier, s * .34, -h / 2); pose(new T.BoxGeometry(.07, .012, .34), acier, s * .34, -h + .006); } return g;
}
