# 800 m en 2:00

Un coureur modélisé en 3D (homme, 41 ans, 177 cm) court le 800 m en 2 minutes, avec les critères physiques à viser : masse, tours de mesure, moteur, foulée et plan de course.

**Voir la page : <https://chardonneaur.github.io/800m/>**

![Aperçu](assets/apercu.jpg)

## Ce qui est modélisé

- **Le corps** : maillage humain mis à 177 cm, dont chaque tour est mesuré puis ajusté sur sa cible. Son volume correspond à 66,4 kg.
- **La foulée** : 2,00 m par pas, 200 pas par minute, avant-pied immobile au sol pendant l'appui, inclinaison dans les virages.
- **La course** : piste de 400 m aux cotes officielles, passages à 28,6 / 59,0 / 1:29,8 / 2:00,0.

## Limites

Les études utilisées portent sur de jeunes coureurs d'élite et, pour la foulée, sur des femmes d'élite. L'adaptation à un homme de 41 ans est une extrapolation, signalée ligne par ligne sur la page. Ce n'est ni un avis médical, ni une garantie de chrono.

## Lancer en local

    python3 -m http.server 8000

## Fichiers

| Fichier | Contenu |
| --- | --- |
| `js/donnees.js` | cibles, plages et sources |
| `js/course.js` | plan d'allure et piste |
| `js/coureur.js` | squelette et foulée |
| `js/decor.js` | stade |
| `tools/build_body.py` | régénère le corps depuis MakeHuman |
| `tools/controle.mjs` | contrôles et captures (paquet `playwright`) |

## Licences

Code : MIT. Corps : dérivé de [MakeHuman](https://github.com/makehumancommunity/makehuman), CC0. [three.js](https://threejs.org) : MIT. Police Archivo : SIL OFL 1.1.
