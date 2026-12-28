"""Les écrans du diaporama : contenu, sauvegarde et dessin en image."""

import hashlib
import io
import json
import os
import sys
import zipfile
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
    nom: str = ""  # affiché dans la liste quand il n'y a pas de texte

    def __post_init__(self):
        """Remplace toute valeur invalide (fichier modifié à la main, police absente…)."""
        self.texte = str(self.texte)
        self.nom = str(self.nom)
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
        if lignes:
            return lignes[0][:40]
        return self.nom[:40] or ("(image)" if self.image else "(vide)")


# --- Sauvegarde ---------------------------------------------------------------

def dossier_donnees():
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA", Path.home()))
    else:
        base = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local/share"))
    return base / "DiffusionWebcam"


def _lire_contenu(texte):
    """Lit le JSON des écrans ; lève ValueError s'il est invalide."""
    try:
        contenu = json.loads(texte)
        connus = {f.name for f in fields(Ecran)}
        ecrans = [Ecran(**{k: v for k, v in e.items() if k in connus}) for e in contenu["ecrans"]]
        return ecrans, dict(contenu.get("reglages", {}))
    except (ValueError, KeyError, TypeError, AttributeError) as erreur:
        raise ValueError("contenu illisible") from erreur


def _ecrire_contenu(ecrans, reglages):
    contenu = {"ecrans": [asdict(e) for e in ecrans], "reglages": reglages}
    return json.dumps(contenu, ensure_ascii=False, indent=2)


def ecrans_de_depart():
    return [Ecran(texte="Bienvenue !"), Ecran(texte="De retour dans 5 minutes", fond="#5a1f1f")]


class Sauvegarde:
    """Le travail en cours, enregistré automatiquement, et les fichiers de projet."""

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
                ecrans, reglages = _lire_contenu(self.fichier.read_text(encoding="utf-8"))
            except ValueError:
                os.replace(self.fichier, self.fichier.with_suffix(".illisible.json"))
        return ecrans or ecrans_de_depart(), reglages

    def enregistrer(self, ecrans, reglages):
        temporaire = self.fichier.with_suffix(".tmp")
        temporaire.write_text(_ecrire_contenu(ecrans, reglages), encoding="utf-8")
        os.replace(temporaire, self.fichier)

    def importer_image(self, source):
        """Copie l'image dans le dossier de données : l'original peut ensuite être déplacé."""
        source = Path(source)
        return self._ajouter_image(source.read_bytes(), source.suffix)

    def _ajouter_image(self, octets, extension):
        with Image.open(io.BytesIO(octets)) as image:
            image.load()  # lève une erreur si ce n'est pas une image lisible
        nom = hashlib.sha256(octets).hexdigest()[:16] + extension.lower()
        if not (self.images / nom).exists():
            (self.images / nom).write_bytes(octets)
        return nom

    def importer_pdf(self, chemin, progression=lambda page, total: None):
        """Transforme chaque page d'un PDF en écran. Lève ValueError si le PDF est illisible."""
        import pypdfium2

        octets = Path(chemin).read_bytes()
        ecrans = []
        try:
            with pypdfium2.PdfDocument(octets) as pdf:
                for n in range(len(pdf)):
                    progression(n + 1, len(pdf))
                    page = pdf[n]
                    largeur, hauteur = page.get_size()
                    zoom = min(LARGEUR / largeur, HAUTEUR / hauteur)
                    tampon = io.BytesIO()
                    page.render(scale=zoom).to_pil().convert("RGB").save(tampon, "PNG")
                    lignes = page.get_textpage().get_text_bounded().split("\n")
                    titre = next((" ".join(l.split()) for l in lignes if l.strip()), "")
                    ecrans.append(Ecran(image=self._ajouter_image(tampon.getvalue(), ".png"),
                                        cadrage="Image entière", fond="#000000",
                                        nom=titre or f"Diapo {n + 1}"))
        except pypdfium2.PdfiumError as erreur:
            if "password" in str(erreur).lower():
                raise ValueError("Ce PDF est protégé par un mot de passe.") from erreur
            raise ValueError("Ce fichier n'est pas un PDF valide, ou il est abîmé.") from erreur
        if not ecrans:
            raise ValueError("Ce PDF ne contient aucune page.")
        return ecrans

    # Un projet est une archive ZIP : ecrans.json et les images utilisées.

    def exporter_projet(self, chemin, ecrans, reglages):
        """Écrit le projet, et renvoie le nombre d'images introuvables."""
        chemin = Path(chemin)
        temporaire = chemin.with_name(chemin.name + ".tmp")
        manquantes = 0
        try:
            with zipfile.ZipFile(temporaire, "w", zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("ecrans.json", _ecrire_contenu(ecrans, reglages))
                for nom in sorted({e.image for e in ecrans if e.image}):
                    if (self.images / nom).is_file():
                        archive.write(self.images / nom, "images/" + nom, zipfile.ZIP_STORED)
                    else:
                        manquantes += 1
            os.replace(temporaire, chemin)
        finally:
            temporaire.unlink(missing_ok=True)
        return manquantes

    def importer_projet(self, chemin):
        """Renvoie (écrans, réglages, nombre d'images illisibles)."""
        try:
            with zipfile.ZipFile(chemin) as archive:
                ecrans, reglages = _lire_contenu(archive.read("ecrans.json").decode("utf-8"))
                noms = {}
                for nom in {e.image for e in ecrans if e.image}:
                    try:
                        noms[nom] = self._ajouter_image(archive.read("images/" + nom), Path(nom).suffix)
                    except (KeyError, OSError, ValueError, Image.DecompressionBombError):
                        noms[nom] = ""
        except (zipfile.BadZipFile, KeyError, ValueError) as erreur:
            raise ValueError("Ce fichier n'est pas un projet valide, ou il est abîmé.") from erreur
        if not ecrans:
            raise ValueError("Ce projet ne contient aucun écran.")
        for ecran in ecrans:
            ecran.image = noms.get(ecran.image, "")
        return ecrans, reglages, list(noms.values()).count("")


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
    """Retour à la ligne automatique : renvoie les positions (début, fin) de chaque ligne."""
    lignes = []
    position = 0
    for paragraphe in texte.split("\n"):
        debut = fin = position
        premier = True
        for mot in paragraphe.split(" "):
            fin_mot = position + len(mot)
            if not premier and police.getlength(texte[debut:fin_mot]) > largeur:
                lignes.append((debut, fin))
                debut = position
            # Mot plus large que l'écran : on le coupe.
            while fin_mot - debut > 1 and police.getlength(texte[debut:fin_mot]) > largeur:
                coupe = fin_mot - 1
                while coupe - debut > 1 and police.getlength(texte[debut:coupe]) > largeur:
                    coupe -= 1
                lignes.append((debut, coupe))
                debut = coupe
            fin = fin_mot
            position = fin_mot + 1  # l'espace ou le retour à la ligne qui suit
            premier = False
        lignes.append((debut, fin))
    return lignes


class MiseEnPage:
    """Place le texte dans l'image, et fait le lien entre pixels et caractères."""

    def __init__(self, texte, nom_police, taille, contour, horizontal, vertical):
        # Remplacés un pour un : les positions restent celles du texte saisi.
        self.texte = texte.replace("\t", " ").replace("\r", " ")
        self._composer(nom_police, taille, contour)
        # Un texte trop long est réduit à la plus grande taille qui tient dans l'écran.
        if self.hauteur > HAUTEUR - 2 * MARGE:
            petite, grande = 10, taille
            while grande - petite > 1:
                milieu = (petite + grande) // 2
                self._composer(nom_police, milieu, contour)
                if self.hauteur <= HAUTEUR - 2 * MARGE:
                    petite = milieu
                else:
                    grande = milieu
            self._composer(nom_police, petite, contour)

        haut = {"Haut": MARGE, "Milieu": (HAUTEUR - self.hauteur) / 2,
                "Bas": HAUTEUR - MARGE - self.hauteur}[vertical]
        part = {"Gauche": 0, "Centre": 0.5, "Droite": 1}[horizontal]
        self.lignes = []  # (début, fin, x, y du haut de la ligne)
        for n, (debut, fin) in enumerate(self._coupes):
            libre = LARGEUR - 2 * MARGE - self.police.getlength(self.texte[debut:fin])
            self.lignes.append((debut, fin, MARGE + libre * part, haut + n * self.pas))

    def _composer(self, nom_police, taille, contour):
        self.police = _police(nom_police, taille)
        self.contour = max(2, taille // 20) if contour else 0
        self.ascendante, descendante = self.police.getmetrics()
        self.hauteur_ligne = self.ascendante + descendante
        self.pas = self.hauteur_ligne + taille // 10
        self._coupes = couper_lignes(self.texte, self.police, LARGEUR - 2 * MARGE)
        self.hauteur = self.pas * (len(self._coupes) - 1) + self.hauteur_ligne

    def ligne_de(self, position):
        """Numéro de la ligne affichée qui contient cette position du texte."""
        return max(n for n, ligne in enumerate(self.lignes) if n == 0 or ligne[0] <= position)

    def _x(self, n, position):
        debut, fin, x, _ = self.lignes[n]
        return x + self.police.getlength(self.texte[debut:max(debut, min(position, fin))])

    def curseur(self, position):
        """Coordonnées (x, haut, bas) du curseur placé à cette position."""
        n = self.ligne_de(position)
        y = self.lignes[n][3]
        return self._x(n, position), y, y + self.hauteur_ligne

    def position_dans_ligne(self, n, x):
        n = max(0, min(n, len(self.lignes) - 1))
        debut, fin, *_ = self.lignes[n]
        # Après un mot coupé, la fin de la ligne est aussi le début de la suivante.
        if n + 1 < len(self.lignes) and self.lignes[n + 1][0] == fin and fin > debut:
            fin -= 1
        return min(range(debut, fin + 1), key=lambda i: abs(self._x(n, i) - x))

    def position_a(self, x, y):
        """Position du texte la plus proche d'un point de l'image."""
        return self.position_dans_ligne(int((y - self.lignes[0][3]) // self.pas), x)

    def surlignage(self, debut, fin):
        """Rectangles couvrant le texte sélectionné."""
        for n, (d, f, _, y) in enumerate(self.lignes):
            if debut <= f and fin > d:
                gauche, droite = self._x(n, max(debut, d)), self._x(n, fin)
                yield gauche, y, max(droite, gauche + 8), y + self.hauteur_ligne


@lru_cache(maxsize=16)
def _mise_en_page(*reglages):
    return MiseEnPage(*reglages)


def mise_en_page(e):
    return _mise_en_page(e.texte, e.police, e.taille, e.contour, e.horizontal, e.vertical)


def dessiner(ecran, dossier_images):
    chemin = str(Path(dossier_images) / ecran.image) if ecran.image else ""
    image = _fond(chemin, ecran.cadrage, ecran.fond).copy()
    page = mise_en_page(ecran)
    dessin = ImageDraw.Draw(image)
    r, v, b = ImageColor.getrgb(ecran.couleur)[:3]
    contour = "black" if 0.299 * r + 0.587 * v + 0.114 * b > 128 else "white"
    for debut, fin, x, y in page.lignes:
        dessin.text((x, y + page.ascendante), page.texte[debut:fin], font=page.police, anchor="ls",
                    fill=ecran.couleur, stroke_width=page.contour, stroke_fill=contour)
    return image
