# Zelda JS — Zelda NES revisité en JavaScript

Cette version modernise le prototype de 2021 en une **mini-aventure jouable avec un début, un objectif et une fin**, dans le navigateur. Le code original, les graphismes et les cartes sont conservés.

## Lancer le jeu

1. Télécharger le dépôt et ouvrir un terminal à sa racine.
2. Démarrer un petit serveur local avec `python3 -m http.server 8000`.
3. Ouvrir `http://localhost:8000/` dans Chrome, Firefox ou un autre navigateur récent.

Le jeu fonctionne aussi sur écran tactile et avec une manette reconnue par le navigateur (USB ou Bluetooth, configuration standard). Le lancement de la musique peut nécessiter une interaction utilisateur.

## Commandes

| Action | Clavier | Mobile / manette |
| --- | --- | --- |
| Se déplacer | Flèches ou ZQSD/WASD | Croix virtuelle / croix ou stick |
| Attaquer, sélectionner | Espace ou J | A / bouton principal |
| Utiliser l'objet équipé | B ou K | B / bouton secondaire |
| Démarrer, inventaire | Entrée | START |
| Sauvegarder | F6 | SAUVER |
| Charger | F9 | Reprendre au démarrage ou F9 |
| Recommencer | N à l'écran titre ou Entrée après défaite | NOUVEAU au titre / START après défaite |

La progression est conservée **dans le stockage local du navigateur**. Aucun compte n'est requis. Effacer les données du site efface les sauvegardes.

## Donjons et profils de sauvegarde

La version de travail ajoute **neuf donjons explorables** à la carte existante.
Chaque donjon a six salles avec des combats, une clé, une porte verrouillée,
un interrupteur, un trésor et un boss. Les huit premiers donnent chacun
un fragment de Triforce après la victoire contre le boss ; le neuvième,
avec Ganon, s'ouvre seulement après avoir obtenu les huit fragments.
Les donjons actuels sont une **adaptation compacte originale** :
ils ne reproduisent pas encore toutes les salles et connexions des plans
du jeu NES. Référence de conception :
https://www.palaiszelda.com/legendofzelda/plans.php

Deux profils sont séparés :

- **Normal** : début classique, exploration et équipement à acquérir.
- **LYLINK** : le personnage possède dès le départ 14 coeurs, l'épée,
  les 13 emplacements d'équipement remplis, des clés, des bombes et des rubis.
  **Aucun donjon terminé, aucun boss vaincu et zéro fragment de Triforce.**
  Sur l'écran titre, appuyer sur **L** ou sur le bouton **PROFIL LYLINK**.
  Le profil garde sa propre sauvegarde dans le navigateur.

Un joystick virtuel à huit directions remplace la croix tactile.
Le clavier et les manettes USB/Bluetooth sont conservés.
Seules les fonctions d'équipement effectivement programmées dans le
prototype sont actives : les emplacements préremplis ne garantissent pas
que tous les objets du jeu NES aient déjà leur mécanique complète.

## Tests de régression

Avec Node.js 22 ou plus : `node --test tests/smoke.cjs`.

Les tests valident notamment la syntaxe JavaScript, les dimensions des 130 cartes, les chemins des sons, le démarrage, les sauvegardes, les achats, l'IA des ennemis, les portails et la fin de la mini-aventure.

## État du projet / limites

Les neuf parcours de donjons existent et leurs mécanismes sont couverts
par des tests automatisés. **Le projet reste une adaptation en cours** :
les plans du Palais de Zelda serviront à agrandir et différencier
les salles, énigmes et boss. La fidélité à chacun des neuf donjons
NES, la jouabilité sur navigateur mobile réel et l'équilibrage
nécessitent encore des validations.

Ce dépôt reste réservé à Zelda JS : aucun jeu SNES ni Secret of Evermore
ne fait partie de la branche de travail.
