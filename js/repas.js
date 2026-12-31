// Ce que mange le coureur actuel et l'état qui en découle. Aucun rendu ici : seulement des données et un calcul.
// Seuils publiés : énergie disponible (30 et 45 kcal par kg de masse maigre), glucides et protéines par kg, boissons, fruits et légumes.
// La note de forme et ses pondérations sont un choix de ce modèle, pas une mesure.
export const POIDS = 73, MAIGRE = 60.5; // kg, masse maigre estimée (voir donnees.js)

// kcal, g : glucides (g), p : protéines (g), eau (litres), fl : portions de fruits ou légumes. Valeurs arrondies.
export const ALIMENTS = [
  ['Féculents', [
    { id: 'avoine', nom: 'Flocons d’avoine', part: '80 g', kcal: 300, g: 48, p: 10 }, { id: 'pain', nom: 'Pain complet', part: '2 tranches', kcal: 200, g: 36, p: 8 },
    { id: 'pates', nom: 'Pâtes', part: '250 g cuites', kcal: 390, g: 75, p: 13 }, { id: 'riz', nom: 'Riz', part: '250 g cuits', kcal: 360, g: 78, p: 7 }, { id: 'patates', nom: 'Pommes de terre', part: '300 g', kcal: 240, g: 50, p: 6 }]],
  ['Fruits et légumes', [
    { id: 'banane', nom: 'Banane', part: '1', kcal: 105, g: 24, p: 1, fl: 1 }, { id: 'pomme', nom: 'Pomme', part: '1', kcal: 80, g: 18, p: 0, fl: 1 }, { id: 'legumes', nom: 'Légumes', part: '200 g', kcal: 60, g: 8, p: 3, fl: 2 }]],
  ['Protéines', [
    { id: 'poulet', nom: 'Poulet', part: '150 g', kcal: 240, g: 0, p: 45 }, { id: 'saumon', nom: 'Saumon', part: '130 g', kcal: 260, g: 0, p: 27 }, { id: 'oeufs', nom: 'Œufs', part: '2', kcal: 145, g: 1, p: 13 },
    { id: 'lentilles', nom: 'Lentilles', part: '200 g cuites', kcal: 230, g: 33, p: 18 }, { id: 'skyr', nom: 'Skyr', part: '150 g', kcal: 95, g: 6, p: 16 }]],
  ['Matières grasses et plaisirs', [
    { id: 'amandes', nom: 'Amandes', part: '30 g', kcal: 185, g: 2, p: 6 }, { id: 'huile', nom: 'Huile d’olive', part: '1 cuillère', kcal: 90, g: 0, p: 0 }, { id: 'biscuits', nom: 'Biscuits', part: '50 g', kcal: 245, g: 32, p: 3 }, { id: 'burger', nom: 'Burger-frites', part: '1 menu', kcal: 1000, g: 105, p: 35 }]],
  ['Boissons', [
    { id: 'eau', nom: 'Eau', part: '50 cl', kcal: 0, g: 0, p: 0, eau: .5 }, { id: 'soda', nom: 'Soda', part: '33 cl', kcal: 140, g: 35, p: 0, eau: .33 }, { id: 'biere', nom: 'Bière', part: '25 cl', kcal: 110, g: 8, p: 1, alcool: 1 }]],
];
export const MENUS = {
  complet: { nom: 'Journée complète', q: { avoine: 1, pain: 2, pates: 1, riz: 1, banane: 2, pomme: 1, legumes: 2, poulet: 1, oeufs: 1, skyr: 1, amandes: 2, huile: 3, biscuits: 2, eau: 5 } },
  leger: { nom: 'Trop léger', q: { pomme: 1, legumes: 2, poulet: 1, skyr: 1, pain: 1, eau: 3 } },
  fastfood: { nom: 'Fast-food', q: { burger: 2, soda: 3, biscuits: 2, biere: 2 } },
  vide: { nom: 'Rien', q: {} },
};
// kcal : dépense de la séance, environ 1 kcal par kg et par km ; g : glucides visés par kg ; eau : boissons visées (litres).
export const JOURS = { repos: { nom: 'Repos', kcal: 0, g: 3, eau: 2 }, footing: { nom: 'Footing 5 km', kcal: 365, g: 4, eau: 2.5 }, piste: { nom: 'Piste, 8 km', kcal: 585, g: 5, eau: 2.5 } };
export const DUREES = { jour: '1 jour', semaines: '2 semaines', mois: '3 mois' };
const PART = { // poids de chaque besoin dans la forme, selon la durée
  jour: { energie: .25, glucides: .4, proteines: 0, eau: .35, fruits: 0 }, semaines: { energie: .35, glucides: .25, proteines: .2, eau: .1, fruits: .1 }, mois: { energie: .4, glucides: .15, proteines: .2, eau: .1, fruits: .15 },
};
const borne = (x) => Math.min(1, Math.max(0, x)), niveau = (r) => r >= .9 ? 'bon' : r >= .6 ? 'moyen' : 'bas';

export function bilan(q, jour, duree) {
  const J = JOURS[jour], T = { kcal: 0, g: 0, p: 0, eau: 0, fl: 0, alcool: 0 };
  for (const a of ALIMENTS.flatMap(([, l]) => l)) for (const k in T) T[k] += (a[k] || 0) * (q[a.id] || 0);
  const dispo = (T.kcal - J.kcal) / MAIGRE, gkg = T.g / POIDS, pkg = T.p / POIDS, exces = dispo > 60;
  // Énergie : 1 à 45 kcal/kg et plus, 0,6 à 30, puis chute rapide.
  const r = { energie: dispo >= 30 ? borne(.6 + (dispo - 30) / 15 * .4) : borne(dispo / 30 * .6), glucides: borne(gkg / J.g), proteines: borne(pkg / 1.6), eau: borne(T.eau / J.eau), fruits: borne(T.fl / 5) };
  let forme = Object.entries(PART[duree]).reduce((s, [k, w]) => s + w * r[k], 0);
  if (duree !== 'jour') { if (dispo < 30) forme = Math.min(forme, duree === 'mois' ? .35 : .5); if (exces) forme -= .1; }
  if (r.eau < .5) forme = Math.min(forme, .25 + r.eau * .6);
  forme = borne(forme - Math.max(0, T.alcool - 1) * .05);
  const etat = forme >= .85 ? 'En pleine forme' : forme >= .65 ? 'Ça va' : forme >= .45 ? 'Fatigué' : forme >= .25 ? 'Affaibli' : 'À bout';
  const f = (x, d = 1) => x.toFixed(d).replace('.', ',');
  const jauges = [
    { nom: 'Énergie', r: r.energie, niveau: exces ? 'moyen' : dispo >= 45 ? 'bon' : dispo >= 30 ? 'moyen' : 'bas', mot: exces ? 'en excès' : dispo >= 45 ? 'suffisante' : dispo >= 30 ? 'en déficit' : 'trop basse' },
    { nom: 'Glucides', r: r.glucides, niveau: niveau(r.glucides), mot: `${f(gkg)} sur ${J.g} g/kg` }, { nom: 'Protéines', r: r.proteines, niveau: pkg >= 1.2 ? 'bon' : pkg >= .8 ? 'moyen' : 'bas', mot: `${f(pkg)} sur 1,6 g/kg` },
    { nom: 'Boissons', r: r.eau, niveau: niveau(r.eau), mot: `${f(T.eau)} sur ${f(J.eau)} l` }, { nom: 'Fruits, légumes', r: r.fruits, niveau: niveau(r.fruits), mot: `${T.fl} sur 5` },
  ];
  const e = [], long = duree === 'mois', court = duree === 'jour';
  if (r.eau < .6) e.push('Il manque d’eau : l’effort paraît plus dur et le cœur bat plus vite. À corriger en premier.');
  if (dispo < 15 && !court) e.push('Danger : manger aussi peu dans la durée met la santé en jeu. Arrêter l’entraînement, remanger et consulter un médecin sans attendre.');
  else if (dispo < 30) e.push(court ? 'Il mange trop peu pour sa dépense. Sur un seul jour, cela se rattrape en mangeant davantage le lendemain.' : long ? 'Déficit trop fort depuis trop longtemps : hormones, os, défenses et humeur peuvent être touchés. Il faut remanger davantage et consulter un médecin du sport.' : 'Déficit trop fort : il récupère mal et progresse moins. Mieux vaut remanger davantage dès maintenant.');
  else if (dispo < 45) e.push(long ? 'Déficit modéré, mais 3 mois sans pause, c’est long : prévoir des semaines à l’équilibre et surveiller la fatigue.' : 'Déficit modéré : compatible avec une perte de gras lente, si le sommeil et les séances restent bons.');
  else if (exces) e.push(court ? 'Grosse journée : sans conséquence si elle reste isolée.' : 'Il mange plus qu’il ne dépense : il prend du poids.');
  else e.push('L’énergie couvre l’entraînement et le fonctionnement du corps.');
  if (r.glucides < .75) e.push(jour === 'piste' ? 'Trop peu de glucides pour une séance de piste : les derniers 200 m seront pénibles.' : 'Réserves de glucides incomplètes : à remplir avant la prochaine séance rapide.');
  if (pkg < 1.2) e.push(court ? 'Peu de protéines aujourd’hui : la réparation des muscles sera moins bonne.' : 'Trop peu de protéines : il risque de perdre du muscle, surtout en maigrissant.');
  if (r.fruits < .6 && !court) e.push('Peu de fruits et légumes : il manque de fibres et de vitamines.');
  if (T.alcool > 1) e.push('L’alcool gêne la récupération et le sommeil.');
  return { total: T, dispo, forme, etat, jauges, effets: e };
}
