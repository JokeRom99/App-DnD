# Diffusion webcam

Logiciel pour Windows qui envoie un diaporama (images, fonds unis et textes modifiables) à la place de la webcam, dans Discord, Zoom, Teams, etc.

## Installation (une seule fois)

1. Installer [OBS Studio](https://obsproject.com), qui fournit la webcam virtuelle, puis redémarrer le PC. Il n'est pas nécessaire d'ouvrir OBS.
2. Installer [Python](https://www.python.org/downloads/) (3.10 ou plus récent, 64 bits).
3. Double-cliquer sur `Lancer.bat`. Le premier lancement télécharge les composants nécessaires ; les suivants sont immédiats et marchent hors connexion.

## Utilisation

1. Cliquer sur **Démarrer la diffusion**.
2. Dans Discord, Zoom ou Teams, choisir la caméra **OBS Virtual Camera**.

- **L'écran sélectionné est celui qui est diffusé.** Le texte change en direct pendant la frappe. Le curseur et la sélection ne sont visibles que dans le logiciel.
- **Écrire** : cliquer sur l'aperçu et taper directement sur l'image. Échap pour terminer.
- **Barre d'outils** : police, taille, couleur, image. Le reste (fond, contour, position, cadrage) est dans « Plus d'options ».
- Changer d'écran : boutons, clic dans la liste, flèches ← → (quand on n'est pas en train d'écrire) ou Page préc. / Page suiv., qui sont aussi les touches des télécommandes de présentation. La fenêtre du logiciel doit être au premier plan.
- **Défilement auto** : il attend tant qu'on est en train d'écrire.
- Un texte trop long pour l'écran est réduit automatiquement.
- Les écrans sont enregistrés tout seuls dans `%APPDATA%\DiffusionWebcam`, avec une copie des images.

## Bon à savoir

- **Texte à l'envers ?** La plupart des logiciels de visio affichent sa propre caméra en miroir. Les autres voient le texte à l'endroit.
- **Caméra absente de la liste ?** Fermer et rouvrir le logiciel de visio après l'installation d'OBS.
- La caméra virtuelle d'OBS ne peut servir qu'à un logiciel à la fois : l'arrêter dans OBS s'il est ouvert.
