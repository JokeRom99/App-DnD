# Diffusion webcam

Logiciel pour Windows qui envoie un diaporama (images, fonds unis et textes modifiables) à la place de la webcam, dans Discord, Zoom, Teams, etc.

## Installation (une seule fois)

1. Installer [OBS Studio](https://obsproject.com), qui fournit la webcam virtuelle, puis redémarrer le PC. Il n'est pas nécessaire d'ouvrir OBS.
2. Installer [Python](https://www.python.org/downloads/) (3.10 ou plus récent, 64 bits).
3. Double-cliquer sur `Lancer.bat`. Le premier lancement télécharge les composants nécessaires ; les suivants sont immédiats et marchent hors connexion.

## Utilisation

1. Cliquer sur **Démarrer la diffusion**.
2. Dans Discord, Zoom ou Teams, choisir la caméra **OBS Virtual Camera**.

- **L'écran sélectionné est celui qui est diffusé.** Le texte change en direct pendant la frappe.
- Changer d'écran : boutons, clic dans la liste, flèches ← → (après la saisie d'un texte, appuyer d'abord sur Échap ou cliquer sur l'aperçu) ou Page préc. / Page suiv., qui sont aussi les touches des télécommandes de présentation. La fenêtre du logiciel doit être au premier plan.
- **Défilement auto** : le délai repart de zéro à chaque modification.
- Un texte trop long pour l'écran est réduit automatiquement.
- Les écrans sont enregistrés tout seuls dans `%APPDATA%\DiffusionWebcam`, avec une copie des images.

## Bon à savoir

- **Texte à l'envers ?** La plupart des logiciels de visio affichent sa propre caméra en miroir. Les autres voient le texte à l'endroit.
- **Caméra absente de la liste ?** Fermer et rouvrir le logiciel de visio après l'installation d'OBS.
- La caméra virtuelle d'OBS ne peut servir qu'à un logiciel à la fois : l'arrêter dans OBS s'il est ouvert.
