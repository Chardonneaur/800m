// Cibles physiques. preuve : « mesure » (étude), « calcul » (dérivé d'une mesure), « estime » (extrapolation).
export const SOURCES = {
  sanchez: ['Sánchez Muñoz et al., 2020 : mensurations de 90 jeunes coureurs masculins d’élite', 'https://doi.org/10.3390/ijerph17020674'],
  hanley: ['Hanley et al., 2022 : foulée en finale mondiale du 800 m féminin 2017', 'https://doi.org/10.3389/fspor.2022.834813'],
  sandford: ['Sandford et al., 2019 : réserve de vitesse de coureurs de 800 m d’élite', 'https://doi.org/10.1123/ijspp.2018-0163'],
  duffield: ['Duffield et al., 2005 : part aérobie et anaérobie sur 400 et 800 m', 'https://pubmed.ncbi.nlm.nih.gov/15966348/'],
  hayes: ['Hayes et Caplan, 2012 : appuis et temps de contact en course de 800 et 1 500 m', 'https://doi.org/10.1080/02640414.2012.707326'],
  age: ['Économie de course et âge chez 51 coureurs, 2011', 'https://pubmed.ncbi.nlm.nih.gov/21982960/'],
  korhonen: ['Korhonen, université de Jyväskylä : âge et sprint', 'https://jyx.jyu.fi/bitstream/123456789/20350/4/9789513936136.pdf'],
  storen: ['Støren et al., 2008 : demi-squat lourd et économie de course', 'https://doi.org/10.1249/mss.0b013e318168da2f'],
  synthese1: ['Synthèse 2024 : renforcement et économie de course selon la vitesse', 'https://doi.org/10.1007/s40279-023-01978-y'],
  synthese2: ['Synthèse 2024 : méthodes de renforcement et performance en demi-fond et fond', 'https://doi.org/10.1007/s40279-024-02018-z'],
  record: ['Progression du record du monde M40 du 800 m', 'https://en.wikipedia.org/wiki/Masters_M40_800_metres_world_record_progression'],
};
export const GROUPES = [
  { titre: 'Gabarit', lignes: [
    { nom: 'Masse', actuel: '73 kg', preuveA: 'donne', cible: '66 kg', plage: '63 à 69', preuve: 'estime', note: 'Les jeunes demi-fondeurs d’élite pèsent 62,4 kg pour 175 cm. Ramené à 177 cm avec un peu plus de muscle, on arrive à 66 kg.' },
    { nom: 'IMC', actuel: '23,3', preuveA: 'calcul', cible: '21,1', plage: '20,1 à 22,0', preuve: 'calcul', note: 'Demi-fondeurs d’élite : 20,3 ± 1,5.' },
    { nom: 'Masse grasse', actuel: '≈ 17 %', preuveA: 'estime', cible: '9 %', plage: '7 à 12', preuve: 'mesure', note: 'Dans l’étude, 6,7 à 11 % pour les mêmes coureurs selon la formule. Comparez toujours avec la même méthode.' },
    { nom: 'Masse maigre', actuel: '≈ 60,5 kg', preuveA: 'estime', cible: '60 kg', plage: '58 à 62', preuve: 'calcul', note: '66 kg moins 9 % de masse grasse.' },
    { nom: 'Somme de 6 plis', actuel: 'à mesurer', cible: '45 mm', plage: '35 à 55', preuve: 'estime', note: 'Triceps, sous-scapulaire, supraspinal, abdomen, cuisse, mollet. Les médianes de l’élite jeune totalisent 39 mm.' },
    { nom: 'Somatotype', actuel: 'à mesurer', cible: '2 – 4 – 3,5', plage: '', preuve: 'mesure', note: 'Peu de gras, muscle modéré, silhouette élancée. Moyenne de l’étude : 1,7 – 3,8 – 3,8.' },
  ] },
  { titre: 'Tours au mètre ruban', lignes: [
    { nom: 'Poitrine', actuel: '≈ 96 cm', preuveA: 'estime', cible: '92 cm', plage: '89 à 95', preuve: 'estime', ruban: 'poitrine', note: 'Buste étroit : tout muscle ajouté en haut se transporte pendant 800 m.' },
    { nom: 'Taille', actuel: '≈ 84 cm', preuveA: 'estime', cible: '75 cm', plage: '72 à 79', preuve: 'estime', ruban: 'taille', note: 'Le repère le plus simple à suivre après 40 ans.' },
    { nom: 'Hanches', actuel: '≈ 96 cm', preuveA: 'estime', cible: '90 cm', plage: '87 à 94', preuve: 'estime', ruban: 'hanches', note: 'Les fessiers produisent la poussée : à garder fermes, pas à réduire.' },
    { nom: 'Cuisse', actuel: '≈ 54 cm', preuveA: 'estime', cible: '51 cm', plage: '49 à 53,5', preuve: 'mesure', ruban: 'cuisse', note: 'Élite jeune : médiane 49 cm, quart supérieur au-delà de 51,2 cm.' },
    { nom: 'Genou', actuel: '≈ 37,5 cm', preuveA: 'estime', cible: '36 cm', plage: '34 à 38', preuve: 'estime', ruban: 'genou', note: 'Dépend surtout de l’ossature.' },
    { nom: 'Mollet', actuel: '≈ 37 cm', preuveA: 'estime', cible: '36,5 cm', plage: '35 à 38', preuve: 'mesure', ruban: 'mollet', note: 'Élite jeune : médiane 35,7 cm, quart supérieur au-delà de 37,1 cm.' },
    { nom: 'Cheville', actuel: '≈ 22 cm', preuveA: 'estime', cible: '21,5 cm', plage: '20,5 à 22,5', preuve: 'estime', ruban: 'cheville', note: 'Fine, car le poids en bout de jambe coûte cher à chaque pas.' },
    { nom: 'Bras relâché', actuel: '≈ 28 cm', preuveA: 'estime', cible: '26,5 cm', plage: '25 à 28', preuve: 'mesure', ruban: 'bras', note: 'Élite jeune : médiane 25,5 cm, quart supérieur au-delà de 26,7 cm.' },
    { nom: 'Avant-bras', actuel: '≈ 26,5 cm', preuveA: 'estime', cible: '26 cm', plage: '25 à 27', preuve: 'estime', ruban: 'avantbras', note: 'Sans effet sur le chrono, donné pour l’équilibre du corps.' },
  ] },
  { titre: 'Moteur', lignes: [
    { nom: 'VMA', actuel: '≈ 16,5 km/h', preuveA: 'estime', cible: '19,5 km/h', plage: '18,5 à 20,5', preuve: 'estime', note: 'À 24 km/h, 2:00 se court alors à 123 % de la VMA.' },
    { nom: 'VO₂max', actuel: '≈ 54 ml/kg/min', preuveA: 'estime', cible: '64 ml/kg/min', plage: '60 à 68', preuve: 'estime', note: 'Des coureurs de 40 à 59 ans de bon niveau régional ont été mesurés à 57 : il faut nettement plus.' },
    { nom: 'Vitesse maximale', actuel: '≈ 25 km/h', preuveA: 'estime', cible: '30 km/h', plage: '28,5 à 31', preuve: 'calcul', note: 'Soit 1,54 fois la VMA. Les purs coureurs de 800 m se situent entre 1,48 et 1,57.' },
    { nom: '400 m', actuel: '≈ 64 s', preuveA: 'estime', cible: '53,5 s', plage: '52 à 55', preuve: 'estime', note: 'Pour passer en 59 s au premier tour en gardant de la marge.' },
  ] },
];
