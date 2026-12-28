# Diffusion webcam

Logiciel pour Windows qui envoie un diaporama (images, fonds unis et textes modifiables) à la place de la webcam, dans Discord, Zoom, Teams, etc.

## Installation (une seule fois)

1. Installer [OBS Studio](https://obsproject.com), qui fournit la webcam virtuelle, puis redémarrer le PC. Il n'est pas nécessaire d'ouvrir OBS.
2. Extraire tout le fichier `DiffusionWebcam.zip`, puis double-cliquer sur `Lancer.bat` dans le dossier extrait.

Python n'a pas besoin d'être installé, le logiciel contient le sien, et il fonctionne hors connexion. Il faut un Windows 64 bits.

Le dépôt ne contient que le code : `./construire.sh dossier` (sous Linux, avec `uv` et `zip`) fabrique `DiffusionWebcam.zip`.

## Utilisation

1. Cliquer sur **Démarrer la diffusion**.
2. Dans Discord, Zoom ou Teams, choisir la caméra **OBS Virtual Camera**.

- **L'écran sélectionné est celui qui est diffusé.** Le texte change en direct pendant la frappe. Le curseur et la sélection ne sont visibles que dans le logiciel.
- **Écrire** : cliquer sur l'aperçu et taper directement sur l'image. Échap pour terminer.
- **Barre d'outils** : police, taille, couleur, image. Le reste (fond, contour, position, cadrage) est dans « Plus d'options ».
- Changer d'écran : boutons, clic dans la liste, flèches ← → (quand on n'est pas en train d'écrire) ou Page préc. / Page suiv., qui sont aussi les touches des télécommandes de présentation. La fenêtre du logiciel doit être au premier plan.
- **Défilement auto** : il attend tant qu'on est en train d'écrire.
- Un texte trop long pour l'écran est réduit automatiquement.
- **Projets** (menu « Projet ») : Nouveau, Ouvrir (Ctrl+O), Enregistrer (Ctrl+S), Enregistrer sous (Ctrl+Maj+S). Un projet est un seul fichier `.diapo`, images comprises. Une étoile `*` dans le titre signale des modifications pas encore enregistrées dans ce fichier.
- **Importer une présentation** : menu « Projet » → « Importer un PDF ». Chaque diapo devient un écran d'un nouveau projet.
  - PowerPoint : Fichier → Exporter → Créer un document PDF. Impress : Fichier → Exporter vers → Exporter au format PDF.
  - Les diapos deviennent des images : leur texte se corrige dans PowerPoint ou Impress, mais on peut écrire par-dessus dans le logiciel. Les animations et les vidéos ne sont pas conservées.
- Le travail en cours est aussi enregistré tout seul, et retrouvé au lancement suivant, dans `%APPDATA%\DiffusionWebcam`, avec une copie des images.

## Bon à savoir

- **Texte à l'envers ?** La plupart des logiciels de visio affichent sa propre caméra en miroir. Les autres voient le texte à l'endroit.
- **Caméra absente de la liste ?** Fermer et rouvrir le logiciel de visio après l'installation d'OBS.
- La caméra virtuelle d'OBS ne peut servir qu'à un logiciel à la fois : l'arrêter dans OBS s'il est ouvert.
