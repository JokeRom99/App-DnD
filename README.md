# Compagnon D&D

Application web installable (PWA) pour jouer à Donjons & Dragons 5e (règles 2014), en français, utilisable **hors connexion** sur téléphone.

## Fonctions (version 1)

- **Création de personnage** pas à pas : race, historique, classe, caractéristiques (tableau standard, achat de points ou dés).
- **Fiche de personnage** :
  - points de vie, PV temporaires, jets contre la mort, dés de vie ;
  - CA, initiative, vitesse, perception passive ;
  - états et épuisement ;
  - compétences avec maîtrise et expertise ;
  - sorts, avec emplacements et préparation.
- **Compteurs** : emplacements de sorts, capacités de classe (rage, ki, conduit divin…) et compteurs personnalisés.
- **Repos court et repos long** : les bons compteurs se rechargent automatiquement.
- **Montée de niveau** : PV, amélioration de caractéristiques, sous-classe, nouvelles capacités.
- **Historique des versions** de chaque personnage, avec restauration.
- **Export et import** des personnages (fichier JSON), pour sauvegarder ou changer de téléphone.

Les données restent sur l'appareil de chaque joueur : il n'y a ni serveur ni compte.

## App du MJ (dossier `mj/`)

Deuxième application, à l'adresse du site suivie de `/mj/`, installable à part :

- **Combat** : initiative, tours et rounds, PV, états avec durée, concentration, annulation, journal et statistiques du combat, dégâts et soins multiples ;
- **Rencontres préparées**, à lancer en séance ; choix des monstres en plein écran (quantités, favoris, récents) ; initiative des monstres lancée par l'app ou saisie, au choix, celle des joueurs toujours saisie ; PV avec − et + dans la liste ; monstres personnalisés, créés de zéro ou à partir d'un monstre existant, avec un choix filtrable parmi toutes les capacités du bestiaire ;
- **Groupe** : fiches des joueurs par QR code (app joueur : menu ⋮ → « Montrer au MJ »), par fichier ou à la main ;
- **Bestiaire** : les 317 profils du SRD 5.1 en français, plus des fiches courtes (chiffres et lien AideDD, sans le texte des capacités) ; import d'une fiche AideDD par copier-coller ou partage, gardée sur l'appareil ; création, « Mes monstres » et favoris en haut, puis filtres en boutons (FP, type, milieu, plan…) et liste des résultats sur sa propre page ;
- **Écran du MJ** : états et règles à retrouver vite.

Elle partage `js/`, `css/`, `data/` et `fonts/` avec l'app joueur, mais a son propre cache.
**Après une modification d'un fichier commun, augmenter la version des deux applis** : `sw.js` + `js/version.js`, et `mj/sw.js` + `mj/js/version.js`.

## Utiliser l'application

Ouvre le lien GitHub Pages du dépôt dans Chrome sur Android. Ensuite : menu ⋮ → **Ajouter à l'écran d'accueil**.

## Structure

| Dossier / fichier | Rôle |
|---|---|
| `index.html`, `css/`, `js/` | l'application (HTML, CSS et JavaScript, sans étape de compilation) |
| `data/srd-2014.json` | les règles (SRD 5.1), générées par `tools/build_data.py` |
| `mj/` | l'app du MJ |
| `data/monsters.json` | le bestiaire, généré par `tools/build_monsters.py` depuis le SRD officiel en français |
| `sw.js` | mise en cache pour l'usage hors connexion. **Augmenter `VERSION` à chaque mise à jour.** |
| `tools/` | scripts de préparation des données, noms français (`fr_names.py`) |

Pour tester en local : `python3 -m http.server`, puis ouvrir http://localhost:8000.

## Sources et licence du contenu

Cette application contient du contenu du **System Reference Document 5.1** de Wizards of the Coast LLC, publié sous licence [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/legalcode). Le document est disponible sur <https://dnd.wizards.com/resources/systems-reference-document>.

Les données structurées proviennent du projet [5e-bits/5e-database](https://github.com/5e-bits/5e-database) (licence MIT).

Application non officielle, sans lien avec Wizards of the Coast.
