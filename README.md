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

## Mini-aventure complète : les 8 fragments

- Démarrer sur la carte 119, trouver la grotte de l'épée.
- Explorer l'overworld et récupérer les **8 fragments de Triforce** (sur les cartes 119, 103, 118, 120, 102, 104, 117 et 121).
- Les fragments se récupèrent une fois l'épée obtenue.
- L'écran de victoire apparaît une fois les huit fragments réunis.
- Possibilité de reprendre une partie sauvegardée, mourir et recommencer.

## Tests de régression

Avec Node.js 22 ou plus : `node --test tests/smoke.cjs`.

Les tests valident notamment la syntaxe JavaScript, les dimensions des 130 cartes, les chemins des sons, le démarrage, les sauvegardes, les achats, l'IA des ennemis, les portails et la fin de la mini-aventure.

## État du projet / limites

Cette version boucle une **aventure courte** et stabilise le moteur JS, mais **ce n'est pas une recréation intégrale de The Legend of Zelda NES**. Les donjons NES complets, leurs boss, les objets additionnels, les secrets et la progression longue du jeu d'origine restent à réaliser. Les animations, collisions fines, sauvegardes et l'affichage sur appareils réels nécessitent une validation manuelle complémentaire.

Les fichiers d'origine et le chantier Android Secret of Evermore sont distincts. Les modifications Zelda JS restent dans leur branche dédiée jusqu'à validation de la pull request.

**Remarque :** ce dépôt est un projet de fans et n'est pas affilié à Nintendo.
