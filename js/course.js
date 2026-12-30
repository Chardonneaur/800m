// La course : piste de 400 m, plan d'allure et position en fonction du temps.
export const DUREE = 120, DIST = 800, VMOY = DIST / DUREE;
export const DROITE = 84.39, R0 = 36.8; // ligne de mesure du couloir 1 (norme World Athletics)

// Temps de passage visés [mètres, secondes] : 28,6 / 30,4 / 30,8 / 30,2 par 200 m.
const PASSAGES = [[0, 0], [3.2, 1], [9.4, 2], [22.6, 3.9], [100, 14.6], [200, 28.6], [300, 43.7], [400, 59], [500, 74.3], [600, 89.8], [700, 105], [800, 120]];
export const splits = [200, 400, 600, 800].map((d) => [d, PASSAGES.find((p) => p[0] === d)[1]]);

// Interpolation cubique monotone (Fritsch-Carlson) : la vitesse ne fait pas de saut.
const n = PASSAGES.length, X = PASSAGES.map((p) => p[1]), Y = PASSAGES.map((p) => p[0]);
const D = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i]));
const M = X.map((_, i) => {
  if (i === 0) return 1.2;
  if (i === n - 1) return D[n - 2];
  const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], a = 2 * h1 + h0, b = h1 + 2 * h0;
  return (a + b) / (a / D[i - 1] + b / D[i]);
});
function seg(t) { let i = 0; while (i < n - 2 && t > X[i + 1]) i++; const h = X[i + 1] - X[i]; return [i, h, (t - X[i]) / h]; }
export function distance(t) {
  t = Math.min(Math.max(t, 0), DUREE); const [i, h, u] = seg(t), v = 1 - u;
  return Y[i] * (1 + 2 * u) * v * v + h * M[i] * u * v * v + Y[i + 1] * u * u * (3 - 2 * u) - h * M[i + 1] * u * u * v;
}
export function vitesse(t) {
  t = Math.min(Math.max(t, 0), DUREE); const [i, , u] = seg(t);
  return 6 * u * (1 - u) * D[i] + M[i] * (1 - u) * (1 - 3 * u) + M[i + 1] * u * (3 * u - 2);
}

// Longueur d'un pas : 2,00 m à 24 km/h. La vitesse se partage entre amplitude et fréquence.
export const longueurPas = (v) => 2.0 * Math.sqrt(Math.max(v, .6) / VMOY);
const DT = 0.02, PH = [0];
for (let i = 1; i <= DUREE / DT; i++) { const v = vitesse((i - .5) * DT); PH.push(PH[i - 1] + DT * v / longueurPas(v)); }
export function pas(t) { const x = Math.min(Math.max(t, 0), DUREE) / DT, i = Math.min(Math.floor(x), PH.length - 2); return PH[i] + (PH[i + 1] - PH[i]) * (x - i); }

// Position sur l'anneau : départ sur la ligne d'arrivée, virage à gauche.
export function anneau(s, r = R0) {
  const arc = Math.PI * R0; s = ((s % 400) + 400) % 400; const L = DROITE / 2;
  if (s < arc) { const a = s / R0; return { x: -r * Math.cos(a), z: L + r * Math.sin(a), cap: a, virage: 1 }; }
  if (s < arc + DROITE) return { x: r, z: L - (s - arc), cap: Math.PI, virage: 0 };
  if (s < 2 * arc + DROITE) { const a = (s - arc - DROITE) / R0; return { x: r * Math.cos(a), z: -L - r * Math.sin(a), cap: Math.PI + a, virage: 1 }; }
  return { x: -r, z: -L + (s - 2 * arc - DROITE), cap: 2 * Math.PI, virage: 0 };
}
