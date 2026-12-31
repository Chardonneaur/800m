# De 2:23 à 2:00 sur 800 m

Deux coureurs en 3D (homme, 41 ans, 177 cm) courent côte à côte : l'actuel, 73 kg en 2:23, et la cible, 66 kg en 2:00. La page donne un top 5 d'exercices de renforcement et compare masse, tours de mesure, moteur, foulée et plan de course.

**Voir la page : <https://chardonneaur.github.io/800m/>**

![Aperçu](assets/apercu.jpg)

## Ce qui est modélisé

- **Les corps** : maillage humain mis à 177 cm, dont chaque tour est mesuré puis ajusté. Les volumes correspondent à 73,0 kg (actuel) et 66,4 kg (cible).
- **Trois affichages** : duo, actuel seul ou cible seule, en course ou en mensurations. 
- **Les exercices** : demi-squat, rebonds, extension de mollet, planche de face, planche de côté et nordic, animés avec consignes et erreurs à éviter. Appuis fixes au sol, barre du squat à l'aplomb du milieu du pied. En duo, la vue « Stade » montre l'écart sur la piste.
- **Les repas** : on compose la journée du coureur actuel, et son état (énergie, glucides, protéines, boissons, fruits et légumes) change sa posture et son teint, selon l'entraînement et la durée. Seuils publiés, note globale propre au modèle.
- **La foulée** : 2,00 m par pas et 200 pas par minute à 2:00, environ 1,83 m et 183 à 2:23, avant-pied immobile au sol pendant l'appui, inclinaison dans les virages.
- **La course** : piste de 400 m aux cotes officielles, passages à 28,6 / 59,0 / 1:29,8 / 2:00,0.

## Limites

Du profil actuel, seuls le poids et le chrono sont connus. Ses tours, sa masse grasse et son moteur sont estimés : remplacer les valeurs dans `js/donnees.js` et `tools/build_body.py` par de vraies mesures.

Les études utilisées portent sur de jeunes coureurs d'élite et, pour la foulée, sur des femmes d'élite. L'adaptation à un homme de 41 ans est une extrapolation, signalée ligne par ligne sur la page. Ce n'est ni un avis médical, ni une garantie de chrono.

## Veille scientifique

Chaque lundi, `.github/workflows/veille.yml` lance `tools/veille.mjs`, qui cherche les études récentes sur Europe PMC et met à jour `assets/veille.json`. Le classement des exercices ne change jamais tout seul : il faut lire les études, puis modifier `index.html`.

## Lancer en local

    python3 -m http.server 8000

## Fichiers

| Fichier | Contenu |
| --- | --- |
| `js/donnees.js` | cibles, plages et sources |
| `js/course.js` | plan d'allure et piste |
| `js/coureur.js` | squelette et foulée |
| `js/exercices.js` | postures, rythme et consignes des exercices |
| `js/repas.js` | aliments, seuils et calcul de l'état |
| `js/decor.js` | stade et matériel |
| `tools/build_body.py` | régénère un corps (`body` pour la cible, `actuel`) depuis MakeHuman |
| `tools/controle.mjs` | contrôles et captures (paquet `playwright`) |

## Licences

Code : MIT. Corps : dérivé de [MakeHuman](https://github.com/makehumancommunity/makehuman), CC0. [three.js](https://threejs.org) : MIT. Police Archivo : SIL OFL 1.1.
