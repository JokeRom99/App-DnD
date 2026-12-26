"""Les écrans du diaporama : contenu, sauvegarde et dessin en image."""

import hashlib
import json
import os
import shutil
import sys
from dataclasses import asdict, dataclass, fields
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont, ImageOps

LARGEUR, HAUTEUR = 1280, 720
MARGE = 50

HORIZONTAL = ("Gauche", "Centre", "Droite")
VERTICAL = ("Haut", "Milieu", "Bas")
CADRAGES = ("Remplir", "Image entière")

_POLICES_WINDOWS = {
    "Arial": "arial.ttf",
    "Arial gras": "arialbd.ttf",
    "Calibri": "calibri.ttf",
    "Comic Sans": "comic.ttf",
    "Courier": "cour.ttf",
    "Georgia": "georgia.ttf",
    "Impact": "impact.ttf",
    "Segoe UI": "segoeui.ttf",
    "Times New Roman": "times.ttf",
    "Verdana": "verdana.ttf",
}
POLICE_SECOURS = "Standard"


def _polices_disponibles():
    dossier = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
    trouvees = {n: str(dossier / f) for n, f in _POLICES_WINDOWS.items() if (dossier / f).is_file()}
    return trouvees or {POLICE_SECOURS: None}


POLICES = _polices_disponibles()


@dataclass
class Ecran:
    texte: str = ""
    police: str = ""
    taille: int = 80
    couleur: str = "#ffffff"
    contour: bool = True
    horizontal: str = "Centre"
    vertical: str = "Milieu"
    fond: str = "#1e2a44"
    image: str = ""  # nom du fichier copié dans le dossier de données
    cadrage: str = "Remplir"

    def __post_init__(self):
        """Remplace toute valeur invalide (fichier modifié à la main, police absente…)."""
        self.texte = str(self.texte)
        # .name : une image vient toujours du dossier de données, jamais d'ailleurs.
        self.image = Path(str(self.image or "")).name
        self.contour = bool(self.contour)
        if self.police not in POLICES:
            self.police = next(iter(POLICES))
        try:
            self.taille = max(10, min(400, int(self.taille)))
        except (TypeError, ValueError):
            self.taille = 80
        for nom, defaut in (("couleur", "#ffffff"), ("fond", "#1e2a44")):
            try:
                ImageColor.getrgb(getattr(self, nom))
            except (ValueError, AttributeError, TypeError):
                setattr(self, nom, defaut)
        if self.horizontal not in HORIZONTAL:
            self.horizontal = "Centre"
        if self.vertical not in VERTICAL:
            self.vertical = "Milieu"
        if self.cadrage not in CADRAGES:
            self.cadrage = "Remplir"

    @property
    def titre(self):
        lignes = self.texte.strip().splitlines()
        return lignes[0][:40] if lignes else ("(image)" if self.image else "(vide)")


# --- Sauvegarde ---------------------------------------------------------------

def dossier_donnees():
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA", Path.home()))
    else:
        base = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local/share"))
    return base / "DiffusionWebcam"


class Sauvegarde:
    def __init__(self, dossier=None):
        self.dossier = Path(dossier or dossier_donnees())
        self.images = self.dossier / "images"
        self.fichier = self.dossier / "ecrans.json"
        self.images.mkdir(parents=True, exist_ok=True)

    def charger(self):
        """Renvoie (écrans, réglages). Un fichier illisible est mis de côté, pas effacé."""
        ecrans, reglages = [], {}
        if self.fichier.exists():
            try:
                contenu = json.loads(self.fichier.read_text(encoding="utf-8"))
                connus = {f.name for f in fields(Ecran)}
                ecrans = [Ecran(**{k: v for k, v in e.items() if k in connus})
                          for e in contenu["ecrans"]]
                reglages = dict(contenu.get("reglages", {}))
            except (ValueError, KeyError, TypeError, AttributeError):
                ecrans, reglages = [], {}
                os.replace(self.fichier, self.fichier.with_suffix(".illisible.json"))
        if not ecrans:
            ecrans = [
                Ecran(texte="Bienvenue !"),
                Ecran(texte="De retour dans 5 minutes", fond="#5a1f1f"),
            ]
        return ecrans, reglages

    def enregistrer(self, ecrans, reglages):
        contenu = {"ecrans": [asdict(e) for e in ecrans], "reglages": reglages}
        temporaire = self.fichier.with_suffix(".tmp")
        temporaire.write_text(json.dumps(contenu, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(temporaire, self.fichier)

    def importer_image(self, source):
        """Copie l'image dans le dossier de données : l'original peut ensuite être déplacé."""
        source = Path(source)
        with Image.open(source) as image:
            image.load()  # lève une erreur si le fichier n'est pas une image lisible
        empreinte = hashlib.sha256(source.read_bytes()).hexdigest()[:16]
        nom = empreinte + source.suffix.lower()
        if not (self.images / nom).exists():
            shutil.copyfile(source, self.images / nom)
        return nom


# --- Dessin -------------------------------------------------------------------

@lru_cache(maxsize=8)
def _fond(chemin, cadrage, couleur):
    fond = Image.new("RGB", (LARGEUR, HAUTEUR), couleur)
    if not chemin:
        return fond
    try:
        with Image.open(chemin) as brute:
            image = ImageOps.exif_transpose(brute).convert("RGBA")
    except (OSError, ValueError, Image.DecompressionBombError):
        return fond
    if cadrage == "Remplir":
        image = ImageOps.fit(image, (LARGEUR, HAUTEUR))
    else:
        image = ImageOps.contain(image, (LARGEUR, HAUTEUR))
    fond.paste(image, ((LARGEUR - image.width) // 2, (HAUTEUR - image.height) // 2), image)
    return fond


@lru_cache(maxsize=32)
def _police(nom, taille):
    chemin = POLICES.get(nom)
    if chemin:
        try:
            return ImageFont.truetype(chemin, taille)
        except OSError:
            pass
    return ImageFont.load_default(taille)


def couper_lignes(texte, police, largeur):
    """Retour à la ligne automatique, en gardant ceux de l'utilisateur."""
    lignes = []
    for paragraphe in texte.split("\n"):
        ligne = ""
        for mot in paragraphe.split(" "):
            essai = f"{ligne} {mot}" if ligne else mot
            if police.getlength(essai) <= largeur:
                ligne = essai
                continue
            if ligne:
                lignes.append(ligne)
            # Mot plus large que l'écran : on le coupe.
            while len(mot) > 1 and police.getlength(mot) > largeur:
                n = len(mot) - 1
                while n > 1 and police.getlength(mot[:n]) > largeur:
                    n -= 1
                lignes.append(mot[:n])
                mot = mot[n:]
            ligne = mot
        lignes.append(ligne)
    return lignes


def dessiner(ecran, dossier_images):
    chemin = str(Path(dossier_images) / ecran.image) if ecran.image else ""
    image = _fond(chemin, ecran.cadrage, ecran.fond).copy()
    texte = ecran.texte.strip("\n")
    if not texte.strip():
        return image

    dessin = ImageDraw.Draw(image)
    alignement = {"Gauche": "left", "Centre": "center", "Droite": "right"}[ecran.horizontal]

    def composer(taille):
        police = _police(ecran.police, taille)
        contour = max(2, taille // 20) if ecran.contour else 0
        lignes = "\n".join(couper_lignes(texte, police, LARGEUR - 2 * MARGE - 2 * contour))
        options = dict(font=police, align=alignement, stroke_width=contour, spacing=taille // 6)
        return lignes, options, dessin.multiline_textbbox((0, 0), lignes, **options)

    # Un texte trop long est réduit à la plus grande taille qui tient dans l'écran.
    lignes, options, (g, h, d, b) = composer(ecran.taille)
    if b - h > HAUTEUR - 2 * MARGE:
        petite, grande = 10, ecran.taille
        while grande - petite > 1:
            milieu = (petite + grande) // 2
            _, _, (_, h, _, b) = composer(milieu)
            if b - h <= HAUTEUR - 2 * MARGE:
                petite = milieu
            else:
                grande = milieu
        lignes, options, (g, h, d, b) = composer(petite)

    x = {"Gauche": MARGE, "Centre": (LARGEUR - (d - g)) / 2, "Droite": LARGEUR - MARGE - (d - g)}
    y = {"Haut": MARGE, "Milieu": (HAUTEUR - (b - h)) / 2, "Bas": HAUTEUR - MARGE - (b - h)}
    r, v, bl = ImageColor.getrgb(ecran.couleur)[:3]
    clair = 0.299 * r + 0.587 * v + 0.114 * bl > 128
    dessin.multiline_text((x[ecran.horizontal] - g, y[ecran.vertical] - h), lignes,
                          fill=ecran.couleur, stroke_fill="black" if clair else "white", **options)
    return image
