"""Diffusion webcam : diaporama d'images et de textes envoyé comme une webcam."""

import copy
import sys
import tkinter as tk
from tkinter import colorchooser, filedialog, messagebox, ttk

from PIL import Image, ImageTk

from diffusion import Diffuseur
from ecrans import CADRAGES, HORIZONTAL, POLICES, VERTICAL, Ecran, Sauvegarde, dessiner

APERCU = (640, 360)


class Application(tk.Tk):
    def __init__(self, sauvegarde=None):
        super().__init__()
        self.title("Diffusion webcam")
        self.resizable(False, False)
        self.sauvegarde = sauvegarde or Sauvegarde()
        self.ecrans, reglages = self.sauvegarde.charger()
        self.index = 0
        self.diffuseur = Diffuseur()
        self._remplissage = False  # vrai pendant que le code remplit les champs
        self._minuteur_auto = None
        self._minuteur_sauvegarde = None
        self._derniere_image = None
        self._dernier_etat = None

        self.v_fondu = tk.BooleanVar(value=bool(reglages.get("fondu", True)))
        self.v_auto = tk.BooleanVar(value=False)
        self.v_delai = tk.StringVar(value=str(reglages.get("delai", 10)))

        self._construire()
        self._remplir_liste()
        self.aller_a(0, fondu=False)

        self.bind("<Left>", lambda e: self._touche(e, -1))
        self.bind("<Right>", lambda e: self._touche(e, 1))
        # Touches des télécommandes de présentation : actives partout.
        self.bind("<Prior>", lambda e: self.decaler(-1))
        self.bind("<Next>", lambda e: self.decaler(1))
        # Quitter le champ de saisie, pour que les flèches changent à nouveau d'écran.
        self.bind("<Escape>", lambda e: self.liste.focus_set())
        self.apercu.bind("<Button-1>", lambda e: self.liste.focus_set())
        self.protocol("WM_DELETE_WINDOW", self.quitter)
        self._rafraichir()

    # --- Fenêtre ---

    def _construire(self):
        gauche = ttk.Frame(self, padding=10)
        gauche.grid(row=0, column=0, sticky="ns")
        droite = ttk.Frame(self, padding=(0, 10, 10, 10))
        droite.grid(row=0, column=1)

        ttk.Label(gauche, text="Écrans").pack(anchor="w")
        cadre = ttk.Frame(gauche)
        cadre.pack(fill="both", expand=True)
        barre = ttk.Scrollbar(cadre)
        barre.pack(side="right", fill="y")
        self.liste = tk.Listbox(cadre, width=28, exportselection=False,
                                activestyle="none", yscrollcommand=barre.set)
        self.liste.pack(side="left", fill="both", expand=True)
        barre.config(command=self.liste.yview)
        self.liste.bind("<<ListboxSelect>>", self._choix_liste)
        boutons = ttk.Frame(gauche)
        boutons.pack(fill="x", pady=(6, 0))
        for i, (texte, action) in enumerate((
            ("Ajouter", self.ajouter), ("Dupliquer", self.dupliquer),
            ("Monter", lambda: self.deplacer(-1)), ("Descendre", lambda: self.deplacer(1)),
            ("Supprimer", self.supprimer),
        )):
            ttk.Button(boutons, text=texte, command=action).grid(
                row=i // 2, column=i % 2, sticky="ew", padx=1, pady=1)
        boutons.columnconfigure((0, 1), weight=1)

        self.apercu = tk.Label(droite, bd=0, bg="black")
        self.apercu.pack()

        navigation = ttk.Frame(droite)
        navigation.pack(fill="x", pady=8)
        ttk.Button(navigation, text="◀ Précédent", command=lambda: self.decaler(-1)).pack(side="left")
        ttk.Button(navigation, text="Suivant ▶", command=lambda: self.decaler(1)).pack(side="left", padx=4)
        ttk.Checkbutton(navigation, text="Fondu", variable=self.v_fondu,
                        command=self._programmer_sauvegarde).pack(side="left", padx=8)
        ttk.Checkbutton(navigation, text="Défilement auto toutes les", variable=self.v_auto,
                        command=self._relancer_auto).pack(side="left")
        ttk.Spinbox(navigation, from_=1, to=3600, width=5, textvariable=self.v_delai).pack(side="left", padx=4)
        ttk.Label(navigation, text="s").pack(side="left")
        self.v_delai.trace_add("write", lambda *_: (self._relancer_auto(), self._programmer_sauvegarde()))

        edition = ttk.LabelFrame(droite, text="Écran sélectionné", padding=8)
        edition.pack(fill="x")
        self.texte = tk.Text(edition, height=4, width=60, wrap="word", undo=True)
        self.texte.pack(fill="x")
        self.texte.bind("<<Modified>>", self._texte_modifie)

        self.v_police, self.v_taille = tk.StringVar(), tk.StringVar()
        self.v_horizontal, self.v_vertical = tk.StringVar(), tk.StringVar()
        self.v_cadrage, self.v_contour = tk.StringVar(), tk.BooleanVar()

        ligne = ttk.Frame(edition)
        ligne.pack(fill="x", pady=(8, 0))
        self._choix(ligne, self.v_police, list(POLICES), 16)
        ttk.Label(ligne, text="Taille").pack(side="left")
        ttk.Spinbox(ligne, from_=10, to=400, increment=5, width=5,
                    textvariable=self.v_taille).pack(side="left", padx=(4, 8))
        self.b_couleur = tk.Button(ligne, text="Couleur", width=9,
                                   command=lambda: self._choisir_couleur("couleur"))
        self.b_couleur.pack(side="left", padx=(0, 8))
        ttk.Checkbutton(ligne, text="Contour", variable=self.v_contour).pack(side="left", padx=(0, 8))
        self._choix(ligne, self.v_horizontal, HORIZONTAL, 7)
        self._choix(ligne, self.v_vertical, VERTICAL, 7)

        ligne = ttk.Frame(edition)
        ligne.pack(fill="x", pady=(8, 0))
        ttk.Button(ligne, text="Choisir une image…", command=self.choisir_image).pack(side="left", padx=(0, 4))
        self.b_retirer = ttk.Button(ligne, text="Retirer l'image", command=self.retirer_image)
        self.b_retirer.pack(side="left", padx=(0, 8))
        self._choix(ligne, self.v_cadrage, CADRAGES, 13)
        self.b_fond = tk.Button(ligne, text="Fond", width=9,
                                command=lambda: self._choisir_couleur("fond"))
        self.b_fond.pack(side="left")

        for variable in (self.v_police, self.v_taille, self.v_horizontal,
                         self.v_vertical, self.v_cadrage, self.v_contour):
            variable.trace_add("write", self._option_modifiee)

        bas = ttk.Frame(droite)
        bas.pack(fill="x", pady=(10, 0))
        self.b_diffuser = tk.Button(bas, width=24, font=("", 11, "bold"), command=self.basculer_diffusion)
        self.b_diffuser.pack(side="left")
        self.l_etat = ttk.Label(bas)
        self.l_etat.pack(side="left", padx=10)

    @staticmethod
    def _choix(parent, variable, valeurs, largeur):
        ttk.Combobox(parent, textvariable=variable, values=valeurs, width=largeur,
                     state="readonly").pack(side="left", padx=(0, 8))

    # --- Navigation ---

    @property
    def ecran(self):
        return self.ecrans[self.index]

    def aller_a(self, index, fondu=None):
        self.index = index % len(self.ecrans)
        self.liste.selection_clear(0, "end")
        self.liste.selection_set(self.index)
        self.liste.activate(self.index)
        self.liste.see(self.index)
        self._remplir_champs()
        self._montrer(self.v_fondu.get() if fondu is None else fondu)
        self._relancer_auto()

    def decaler(self, pas):
        self.aller_a(self.index + pas)
        return "break"

    def _touche(self, evenement, pas):
        # Dans un champ de saisie, les flèches déplacent le curseur.
        if isinstance(evenement.widget, (tk.Text, ttk.Spinbox)):
            return None
        return self.decaler(pas)

    def _choix_liste(self, _):
        choix = self.liste.curselection()
        if choix and choix[0] != self.index:
            self.aller_a(choix[0])

    def _relancer_auto(self):
        """Repart de zéro à chaque action, pour ne pas changer d'écran en pleine frappe."""
        if self._minuteur_auto:
            self.after_cancel(self._minuteur_auto)
            self._minuteur_auto = None
        if self.v_auto.get():
            self._minuteur_auto = self.after(self._delai() * 1000, lambda: self.decaler(1))

    def _delai(self):
        try:
            return max(1, min(3600, int(self.v_delai.get())))
        except ValueError:
            return 10

    # --- Liste des écrans ---

    def _remplir_liste(self):
        self.liste.delete(0, "end")
        for i, ecran in enumerate(self.ecrans, 1):
            self.liste.insert("end", f"{i}. {ecran.titre}")

    def _actualiser_titre(self):
        titre = f"{self.index + 1}. {self.ecran.titre}"
        if self.liste.get(self.index) != titre:
            self.liste.delete(self.index)
            self.liste.insert(self.index, titre)
            self.liste.selection_set(self.index)

    def _inserer(self, ecran):
        self.ecrans.insert(self.index + 1, ecran)
        self._remplir_liste()
        self.aller_a(self.index + 1)
        self._programmer_sauvegarde()

    def ajouter(self):
        self._inserer(Ecran(texte="Nouveau texte"))

    def dupliquer(self):
        self._inserer(copy.copy(self.ecran))

    def supprimer(self):
        if len(self.ecrans) == 1:
            messagebox.showinfo("Suppression", "Il faut garder au moins un écran.")
            return
        if not messagebox.askyesno("Suppression", f"Supprimer l'écran « {self.ecran.titre} » ?"):
            return
        del self.ecrans[self.index]
        self._remplir_liste()
        self.aller_a(min(self.index, len(self.ecrans) - 1))
        self._programmer_sauvegarde()

    def deplacer(self, pas):
        autre = self.index + pas
        if 0 <= autre < len(self.ecrans):
            self.ecrans[self.index], self.ecrans[autre] = self.ecrans[autre], self.ecrans[self.index]
            self._remplir_liste()
            self.aller_a(autre, fondu=False)
            self._programmer_sauvegarde()

    # --- Édition ---

    def _remplir_champs(self):
        self._remplissage = True
        e = self.ecran
        self.texte.delete("1.0", "end")
        self.texte.insert("1.0", e.texte)
        self.texte.edit_reset()
        self.texte.edit_modified(False)
        self.v_police.set(e.police)
        self.v_taille.set(str(e.taille))
        self.v_horizontal.set(e.horizontal)
        self.v_vertical.set(e.vertical)
        self.v_cadrage.set(e.cadrage)
        self.v_contour.set(e.contour)
        self._remplissage = False
        self._actualiser_boutons()

    def _actualiser_boutons(self):
        for bouton, couleur in ((self.b_couleur, self.ecran.couleur), (self.b_fond, self.ecran.fond)):
            r, v, b = (c // 256 for c in self.winfo_rgb(couleur))
            lisible = "black" if 0.299 * r + 0.587 * v + 0.114 * b > 128 else "white"
            bouton.config(bg=couleur, fg=lisible, activebackground=couleur, activeforeground=lisible)
        self.b_retirer.state(["!disabled" if self.ecran.image else "disabled"])

    def _texte_modifie(self, _):
        if not self.texte.edit_modified():
            return
        self.texte.edit_modified(False)
        contenu = self.texte.get("1.0", "end-1c")
        if not self._remplissage and contenu != self.ecran.texte:
            self.ecran.texte = contenu
            self._apres_modification()

    def _option_modifiee(self, *_):
        if self._remplissage:
            return
        e = self.ecran
        try:
            taille = int(self.v_taille.get())
            if 10 <= taille <= 400:
                e.taille = taille
        except ValueError:
            pass  # saisie en cours
        e.police, e.cadrage = self.v_police.get(), self.v_cadrage.get()
        e.horizontal, e.vertical = self.v_horizontal.get(), self.v_vertical.get()
        e.contour = self.v_contour.get()
        self._apres_modification()

    def _choisir_couleur(self, champ):
        ecran = self.ecran  # le défilement auto peut changer d'écran pendant le choix
        couleur = colorchooser.askcolor(getattr(ecran, champ), parent=self)[1]
        if couleur:
            setattr(ecran, champ, couleur)
            self._apres_modification()

    def choisir_image(self):
        ecran = self.ecran
        chemin = filedialog.askopenfilename(
            parent=self, title="Choisir une image",
            filetypes=[("Images", "*.png *.jpg *.jpeg *.webp *.bmp *.gif"), ("Tous les fichiers", "*.*")])
        if not chemin:
            return
        try:
            ecran.image = self.sauvegarde.importer_image(chemin)
        except Exception as erreur:
            messagebox.showerror("Image", f"Impossible d'ouvrir cette image.\n\n{erreur}")
            return
        self._apres_modification()

    def retirer_image(self):
        self.ecran.image = ""
        self._apres_modification()

    def _apres_modification(self):
        self._actualiser_titre()
        self._actualiser_boutons()
        self._montrer(False)
        self._relancer_auto()
        self._programmer_sauvegarde()

    def _montrer(self, fondu):
        self.diffuseur.montrer(dessiner(self.ecran, self.sauvegarde.images), fondu)

    # --- Sauvegarde ---

    def _programmer_sauvegarde(self):
        if self._minuteur_sauvegarde:
            self.after_cancel(self._minuteur_sauvegarde)
        self._minuteur_sauvegarde = self.after(500, self._enregistrer)

    def _enregistrer(self):
        self._minuteur_sauvegarde = None
        try:
            self.sauvegarde.enregistrer(
                self.ecrans, {"fondu": self.v_fondu.get(), "delai": self._delai()})
        except OSError as erreur:
            messagebox.showerror("Sauvegarde", f"Les écrans n'ont pas pu être enregistrés.\n\n{erreur}")

    # --- Diffusion ---

    def basculer_diffusion(self):
        if self.diffuseur.active:
            self.diffuseur.arreter()
        else:
            self._dernier_etat = None  # réaffiche l'erreur si le nouvel essai échoue aussitôt
            self.diffuseur.demarrer()

    def _rafraichir(self):
        image = self.diffuseur.image_actuelle()
        if image is not self._derniere_image:
            self._derniere_image = image
            self._photo = ImageTk.PhotoImage(Image.fromarray(image).resize(APERCU))
            self.apercu.config(image=self._photo)
        etat = self.diffuseur.etat
        if etat != self._dernier_etat:
            self._dernier_etat = etat
            self._afficher_etat(etat)
        self.after(50, self._rafraichir)

    def _afficher_etat(self, etat):
        direct = etat in ("demarrage", "direct")
        couleur = "#b3261e" if direct else "#1b7f3b"
        self.b_diffuser.config(text="■ Arrêter la diffusion" if direct else "● Démarrer la diffusion",
                               bg=couleur, fg="white", activebackground=couleur, activeforeground="white")
        self.l_etat.config(text={
            "arret": "Webcam arrêtée",
            "demarrage": "Démarrage…",
            "direct": f"En direct sur « {self.diffuseur.message} »",
            "erreur": "La webcam n'a pas pu démarrer",
        }[etat])
        if etat == "erreur":
            # after : la boîte de dialogue ne doit pas bloquer le rafraîchissement.
            self.after(10, lambda: messagebox.showerror(
                "Webcam virtuelle",
                "La webcam virtuelle n'a pas pu démarrer.\n\n"
                "1. Vérifie qu'OBS Studio est installé (obsproject.com).\n"
                "2. Si OBS est ouvert, arrête sa caméra virtuelle.\n"
                "3. Après l'installation d'OBS, redémarre le PC.\n\n"
                f"Détail : {self.diffuseur.message}"))

    def quitter(self):
        self._enregistrer()
        self.diffuseur.arreter()
        self.destroy()


if __name__ == "__main__":
    if sys.platform == "win32":
        import ctypes

        ctypes.windll.shcore.SetProcessDpiAwareness(1)  # fenêtre nette sur écran haute définition
    Application().mainloop()
