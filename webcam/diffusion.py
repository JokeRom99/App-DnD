"""Envoi de l'image vers la webcam virtuelle, avec fondu entre deux écrans."""

import threading
import time

import numpy as np

from ecrans import HAUTEUR, LARGEUR

IMAGES_PAR_SECONDE = 20
DUREE_FONDU = 0.6


class Diffuseur:
    def __init__(self):
        self._verrou = threading.Lock()
        self._cible = np.zeros((HAUTEUR, LARGEUR, 3), np.uint8)
        self._depart = None
        self._debut = 0.0
        self._arret = threading.Event()
        self._fil = None
        self.etat = "arret"  # arret, demarrage, direct, erreur
        self.message = ""

    # --- Image en cours ---

    def montrer(self, image, fondu=False):
        cible = np.asarray(image.convert("RGB"))
        with self._verrou:
            self._depart = self._calculer() if fondu else None
            self._debut = time.monotonic()
            self._cible = cible

    def image_actuelle(self):
        with self._verrou:
            return self._calculer()

    def _calculer(self):
        if self._depart is None:
            return self._cible
        part = int(256 * (time.monotonic() - self._debut) / DUREE_FONDU)
        if part >= 256:
            self._depart = None
            return self._cible
        melange = self._depart.astype(np.uint16) * (256 - part) + self._cible.astype(np.uint16) * part
        return (melange >> 8).astype(np.uint8)

    # --- Webcam ---

    @property
    def active(self):
        return self._fil is not None and self._fil.is_alive()

    def demarrer(self):
        if self.active:
            return
        self._arret.clear()
        self.etat, self.message = "demarrage", ""
        self._fil = threading.Thread(target=self._boucle, daemon=True)
        self._fil.start()

    def arreter(self):
        self._arret.set()
        if self._fil:
            self._fil.join(timeout=3)
        self.etat = "arret"

    def _boucle(self):
        try:
            import pyvirtualcam

            with pyvirtualcam.Camera(LARGEUR, HAUTEUR, IMAGES_PAR_SECONDE) as camera:
                self.message = camera.device
                self.etat = "direct"
                while not self._arret.is_set():
                    camera.send(np.ascontiguousarray(self.image_actuelle()))
                    camera.sleep_until_next_frame()
        except Exception as erreur:  # tout échec doit s'afficher dans la fenêtre
            self.message = str(erreur)
            self.etat = "erreur"
