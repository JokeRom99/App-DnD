"""Diffusion webcam : diaporama d'images et de textes envoyé comme une webcam."""

import copy
import time
import tkinter as tk
from pathlib import Path
from tkinter import colorchooser, filedialog, messagebox, ttk

from PIL import Image, ImageDraw, ImageTk

from diffusion import Diffuseur
from ecrans import (CADRAGES, HAUTEUR, HORIZONTAL, LARGEUR, POLICES, VERTICAL, Ecran,
                    Sauvegarde, dessiner, ecrans_de_depart, mise_en_page)

TAILLES = (30, 40, 50, 60, 70, 80, 100, 120, 150, 200, 300)
EXTENSION = ".diapo"
TYPES_PROJET = [("Projet de diaporama", "*" + EXTENSION)]
AIDE = "Clique sur l'image pour écrire dessus."
AIDE_EDITION = "Tape ton texte directement sur l'image. Échap pour terminer."


class Application(tk.Tk):
    def __init__(self, sauvegarde=None):
        super().__init__()
        self.resizable(False, False)
        self.sauvegarde = sauvegarde or Sauvegarde()
        self.ecrans, reglages = self.sauvegarde.charger()
        self.index = 0
        self.diffuseur = Diffuseur()
        self.projet = reglages.get("projet") or None  # fichier du projet ouvert
        self.modifie = bool(reglages.get("modifie", False))  # depuis son dernier enregistrement
        self.nom_propose = "Mon diaporama"
        self._remplissage = False  # vrai pendant que le code remplit les champs
        self._minuteur_auto = None
        self._minuteur_sauvegarde = None
        self._debut_clignotement = 0.0
        self._edition = False  # vrai quand on écrit sur l'aperçu
        self._dernier_apercu = None
        self._dernier_etat = None

        self.v_fondu = tk.BooleanVar(value=bool(reglages.get("fondu", True)))
        self.v_auto = tk.BooleanVar(value=False)
        self.v_delai = tk.StringVar(value=str(reglages.get("delai", 10)))

        self._construire_menu()
        self._construire()
        self._actualiser_fenetre()
        self._remplir_liste()
        self.aller_a(0, fondu=False)
        self.liste.focus_set()

        self.bind("<Left>", lambda e: self._touche(e, -1))
        self.bind("<Right>", lambda e: self._touche(e, 1))
        # Touches des télécommandes de présentation : actives partout.
        self.bind("<Prior>", lambda e: self.decaler(-1))
        self.bind("<Next>", lambda e: self.decaler(1))
        self.bind("<Escape>", lambda e: self.liste.focus_set())
        self.protocol("WM_DELETE_WINDOW", self.quitter)
        self._rafraichir()

    # --- Fenêtre ---

    def _construire_menu(self):
        barre = tk.Menu(self)
        menu = tk.Menu(barre, tearoff=False)
        barre.add_cascade(label="Projet", menu=menu)
        self._raccourcis = (
            ("Nouveau", "Ctrl+N", "<Control-n>", self.nouveau_projet),
            ("Ouvrir…", "Ctrl+O", "<Control-o>", self.ouvrir_projet),
            ("Enregistrer", "Ctrl+S", "<Control-s>", self.enregistrer_projet),
            ("Enregistrer sous…", "Ctrl+Maj+S", "<Control-Shift-S>", self.enregistrer_projet_sous),
        )
        for titre, raccourci, touche, action in self._raccourcis:
            menu.add_command(label=titre, accelerator=raccourci, command=action)
            self.bind(touche, lambda e, a=action: a())
        menu.insert_separator(2)
        menu.insert_command(3, label="Importer un PDF (PowerPoint, Impress)…", command=self.importer_pdf)
        menu.insert_separator(4)
        self.config(menu=barre)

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
        self.liste.bind("<FocusIn>", lambda e: self._changer_edition(False))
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

        self._construire_outils(droite)
        self._construire_apercu(droite)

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

        bas = ttk.Frame(droite)
        bas.pack(fill="x", pady=(10, 0))
        self.b_diffuser = tk.Button(bas, width=24, font=("", 11, "bold"), command=self.basculer_diffusion)
        self.b_diffuser.pack(side="left")
        self.l_etat = ttk.Label(bas)
        self.l_etat.pack(side="left", padx=10)

    def _construire_outils(self, parent):
        self.v_police, self.v_taille = tk.StringVar(), tk.StringVar()
        self.v_horizontal, self.v_vertical = tk.StringVar(), tk.StringVar()
        self.v_cadrage, self.v_contour = tk.StringVar(), tk.BooleanVar()

        barre = ttk.Frame(parent)
        barre.pack(fill="x", pady=(0, 8))
        police = ttk.Combobox(barre, textvariable=self.v_police, values=list(POLICES),
                              width=16, state="readonly")
        police.pack(side="left")
        ttk.Label(barre, text="Taille").pack(side="left", padx=(8, 4))
        taille = ttk.Combobox(barre, textvariable=self.v_taille, values=TAILLES, width=4)
        taille.pack(side="left")
        for liste in (police, taille):
            liste.bind("<<ComboboxSelected>>", lambda e: self._rendre_focus())
        taille.bind("<Return>", lambda e: self._rendre_focus())
        self.b_couleur = tk.Button(barre, text="Couleur", width=8,
                                   command=lambda: self._choisir_couleur("couleur"))
        self.b_couleur.pack(side="left", padx=8)
        self.b_image = ttk.Button(barre, width=18, command=self.choisir_image)
        self.b_image.pack(side="left")
        self.b_retirer = ttk.Button(barre, text="Retirer l'image", command=self.retirer_image)
        self.b_retirer.pack(side="left", padx=4)

        plus = ttk.Menubutton(barre, text="Plus d'options")
        plus.pack(side="right")
        menu = tk.Menu(plus, tearoff=False)
        plus.config(menu=menu)
        menu.add_command(label="Couleur du fond…", command=lambda: self._choisir_couleur("fond"))
        menu.add_checkbutton(label="Contour autour du texte", variable=self.v_contour)
        for titre, variable, valeurs in (
            ("Position horizontale", self.v_horizontal, HORIZONTAL),
            ("Position verticale", self.v_vertical, VERTICAL),
            ("Cadrage de l'image", self.v_cadrage, CADRAGES),
        ):
            sous_menu = tk.Menu(menu, tearoff=False)
            for valeur in valeurs:
                sous_menu.add_radiobutton(label=valeur, variable=variable, value=valeur)
            menu.add_cascade(label=titre, menu=sous_menu)

        for variable in (self.v_police, self.v_taille, self.v_horizontal,
                         self.v_vertical, self.v_cadrage, self.v_contour):
            variable.trace_add("write", self._option_modifiee)

    def _construire_apercu(self, parent):
        # Aperçu agrandi sur les écrans haute définition, réduit sur les petits.
        zoom = min(self.winfo_fpixels("1i") / 96, (self.winfo_screenwidth() - 330) / 800,
                   (self.winfo_screenheight() - 300) / 450)
        largeur = int(800 * max(0.7, zoom))
        self.taille_apercu = (largeur, largeur * HAUTEUR // LARGEUR)

        cadre = tk.Frame(parent)
        cadre.pack()
        # Zone de texte cachée sous l'aperçu : elle reçoit le clavier et gère les accents,
        # le copier-coller et l'annulation. Le curseur et la sélection sont dessinés sur l'aperçu.
        self.texte = tk.Text(cadre, undo=True, wrap="none")
        self.texte.place(x=4, y=4, width=20, height=20)
        self.apercu = tk.Label(cadre, bd=0, cursor="xterm", highlightthickness=3)
        self.apercu.pack()
        self.apercu.lift()
        self.l_aide = ttk.Label(parent, text=AIDE)
        self.l_aide.pack(anchor="w", pady=(4, 0))

        self.texte.bind("<<Modified>>", self._texte_modifie)
        self.texte.bind("<FocusIn>", lambda e: self._changer_edition(True))
        self.texte.bind("<Tab>", lambda e: "break")
        self.texte.bind("<Control-a>", lambda e: self._tout_selectionner())
        # Sans « break », Ctrl+O et Ctrl+N modifieraient aussi le texte.
        for _, _, touche, action in self._raccourcis:
            self.texte.bind(touche, lambda e, a=action: (a(), "break")[1])
        for touche, action in (("Up", lambda: self._vers_ligne(-1)), ("Down", lambda: self._vers_ligne(1)),
                               ("Home", lambda: self._bord_de_ligne(0)), ("End", lambda: self._bord_de_ligne(1))):
            self.texte.bind(f"<{touche}>", lambda e, a=action: self._placer_curseur(a()))
            self.texte.bind(f"<Shift-{touche}>", lambda e, a=action: self._placer_curseur(a(), True))
        self.apercu.bind("<Button-1>", self._clic)
        self.apercu.bind("<Shift-Button-1>", lambda e: self._clic(e, True))
        self.apercu.bind("<B1-Motion>", lambda e: self._placer_curseur(self._position_souris(e), True))
        self.apercu.bind("<Double-Button-1>", self._double_clic)

    # --- Écriture sur l'aperçu ---

    def _changer_edition(self, active):
        self._edition = active
        self.l_aide.config(text=AIDE_EDITION if active else AIDE)
        couleur = "#2f7de1" if active else "#888888"
        self.apercu.config(highlightbackground=couleur, highlightcolor=couleur)

    def _rendre_focus(self):
        """Après un réglage, on reprend l'écriture là où on en était."""
        (self.texte if self._edition else self.liste).focus_set()

    def _ecriture_en_cours(self):
        try:
            return self.focus_get() is self.texte
        except KeyError:  # une liste déroulante ouverte est inconnue de tkinter
            return False

    def _position_curseur(self, marque="insert"):
        return len(self.texte.get("1.0", marque))

    def _placer_curseur(self, position, selection=False):
        # Procédures de Tk lui-même, pour rester cohérent avec Maj + flèches.
        procedure = "tk::TextKeySelect" if selection else "tk::TextSetCursor"
        self.tk.call(procedure, self.texte, f"1.0+{position}c")
        self._reveil_curseur()
        return "break"

    def _reveil_curseur(self):
        self._debut_clignotement = time.monotonic()

    def _tout_selectionner(self):
        self.texte.tag_add("sel", "1.0", "end-1c")
        self.texte.mark_set("insert", "end-1c")
        return "break"

    def _vers_ligne(self, pas):
        page, position = mise_en_page(self.ecran), self._position_curseur()
        n = page.ligne_de(position) + pas
        if not 0 <= n < len(page.lignes):
            return 0 if n < 0 else len(page.texte)
        return page.position_dans_ligne(n, page.curseur(position)[0])

    def _bord_de_ligne(self, bord):
        page = mise_en_page(self.ecran)
        n = page.ligne_de(self._position_curseur())
        return page.position_dans_ligne(n, LARGEUR if bord else 0)

    def _position_souris(self, evenement):
        bord = int(self.apercu["highlightthickness"])
        zoom = LARGEUR / self.taille_apercu[0]
        return mise_en_page(self.ecran).position_a((evenement.x - bord) * zoom, (evenement.y - bord) * zoom)

    def _clic(self, evenement, selection=False):
        self.texte.focus_set()
        return self._placer_curseur(self._position_souris(evenement), selection)

    def _double_clic(self, _):
        self.texte.tag_remove("sel", "1.0", "end")
        self.texte.tag_add("sel", "insert wordstart", "insert wordend")
        self.texte.mark_set("insert", "insert wordend")
        return "break"

    def _dessiner_apercu(self, image):
        """Affiche l'image diffusée, avec le curseur et la sélection visibles ici seulement."""
        ecriture = self._ecriture_en_cours()
        curseur = selection = None
        if ecriture:
            if self.texte.tag_ranges("sel"):
                selection = self._position_curseur("sel.first"), self._position_curseur("sel.last")
            elif (time.monotonic() - self._debut_clignotement) % 1 < 0.6:
                curseur = self._position_curseur()
        vide = not self.ecran.texte and not ecriture and not self.ecran.image
        cle = (id(image), curseur, selection, vide)
        if self._dernier_apercu and self._dernier_apercu[0] == cle:
            return
        vue = Image.fromarray(image).resize(self.taille_apercu)
        zoom = self.taille_apercu[0] / LARGEUR
        page = mise_en_page(self.ecran)
        if selection:
            voile = Image.new("RGB", vue.size, "#3390ff")
            masque = Image.new("L", vue.size, 0)
            for rectangle in page.surlignage(*selection):
                ImageDraw.Draw(masque).rectangle([c * zoom for c in rectangle], fill=130)
            vue.paste(voile, mask=masque)
        if curseur is not None:
            x, haut, bas = (c * zoom for c in page.curseur(curseur))
            dessin = ImageDraw.Draw(vue)
            dessin.rectangle([x - 2, haut, x + 1, bas], fill="black")
            dessin.rectangle([x - 1, haut + 1, x, bas - 1], fill="white")
        self._photo = ImageTk.PhotoImage(vue)
        self.apercu.config(image=self._photo, text="Clique ici pour écrire" if vide else "",
                           compound="center", fg="#999999", font=("", 16))
        self._dernier_apercu = (cle, image)  # garder l'image évite qu'un id soit réutilisé

    # --- Navigation ---

    @property
    def ecran(self):
        return self.ecrans[self.index]

    def aller_a(self, index, fondu=None):
        self.index = index % len(self.ecrans)
        if self._edition:
            self.liste.focus_set()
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
        if isinstance(evenement.widget, (tk.Text, ttk.Entry)):
            return None
        return self.decaler(pas)

    def _choix_liste(self, _):
        choix = self.liste.curselection()
        if choix and choix[0] != self.index:
            self.aller_a(choix[0])

    def _relancer_auto(self):
        """Repart de zéro à chaque action. Le défilement attend la fin de l'écriture."""
        if self._minuteur_auto:
            self.after_cancel(self._minuteur_auto)
            self._minuteur_auto = None
        if self.v_auto.get():
            self._minuteur_auto = self.after(self._delai() * 1000, self._defiler)

    def _defiler(self):
        if self._ecriture_en_cours():
            self._relancer_auto()
        else:
            self.decaler(1)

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
        self._inserer(Ecran())
        self.texte.focus_set()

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
        couleur = self.ecran.couleur
        r, v, b = (c // 256 for c in self.winfo_rgb(couleur))
        lisible = "black" if 0.299 * r + 0.587 * v + 0.114 * b > 128 else "white"
        self.b_couleur.config(bg=couleur, fg=lisible, activebackground=couleur, activeforeground=lisible)
        self.b_image.config(text="Changer l'image…" if self.ecran.image else "Ajouter une image…")
        self.b_retirer.state(["!disabled" if self.ecran.image else "disabled"])

    def _texte_modifie(self, _=None):
        if not self.texte.edit_modified():
            return
        self.texte.edit_modified(False)
        contenu = self.texte.get("1.0", "end-1c")
        if not self._remplissage and contenu != self.ecran.texte:
            self.ecran.texte = contenu
            self._reveil_curseur()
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
        self._rendre_focus()

    def choisir_image(self):
        ecran = self.ecran
        chemin = filedialog.askopenfilename(
            parent=self, title="Choisir une image",
            filetypes=[("Images", "*.png *.jpg *.jpeg *.webp *.bmp *.gif"), ("Tous les fichiers", "*.*")])
        if not chemin:
            return
        try:
            ecran.image, ecran.nom = self.sauvegarde.importer_image(chemin), ""
        except Exception as erreur:
            messagebox.showerror("Image", f"Impossible d'ouvrir cette image.\n\n{erreur}")
            return
        self._apres_modification()
        self._rendre_focus()

    def retirer_image(self):
        self.ecran.image = self.ecran.nom = ""
        self._apres_modification()

    def _apres_modification(self):
        self._actualiser_titre()
        self._actualiser_boutons()
        self._montrer(False)
        self._relancer_auto()
        self._programmer_sauvegarde()

    def _montrer(self, fondu):
        self.diffuseur.montrer(dessiner(self.ecran, self.sauvegarde.images), fondu)

    # --- Projets ---

    def _actualiser_fenetre(self):
        nom = Path(self.projet).stem if self.projet else "Sans titre"
        self.title(f"{'*' if self.modifie else ''}{nom} – Diffusion webcam")

    def _reglages(self):
        return {"fondu": self.v_fondu.get(), "delai": self._delai()}

    def enregistrer_projet(self):
        """Renvoie vrai si le projet a bien été enregistré."""
        return self._ecrire_projet(self.projet) if self.projet else self.enregistrer_projet_sous()

    def enregistrer_projet_sous(self):
        chemin = filedialog.asksaveasfilename(
            parent=self, title="Enregistrer le projet", defaultextension=EXTENSION,
            filetypes=TYPES_PROJET, initialfile=Path(self.projet).name if self.projet else self.nom_propose)
        return bool(chemin) and self._ecrire_projet(chemin)

    def _ecrire_projet(self, chemin):
        self._texte_modifie()  # prend en compte la toute dernière frappe
        try:
            manquantes = self.sauvegarde.exporter_projet(chemin, self.ecrans, self._reglages())
        except OSError as erreur:
            messagebox.showerror("Projet", f"Le projet n'a pas pu être enregistré.\n\n{erreur}")
            return False
        self._projet_a_jour(chemin)
        if manquantes:
            messagebox.showwarning("Projet", f"Projet enregistré, mais {manquantes} image(s) introuvable(s).")
        return True

    def _projet_a_jour(self, chemin):
        self.projet, self.modifie = chemin, False
        self._actualiser_fenetre()
        self._enregistrer()

    def _peut_quitter_projet(self):
        """Propose d'enregistrer les modifications. Renvoie faux si l'utilisateur annule."""
        self._texte_modifie()
        if not self.modifie:
            return True
        reponse = messagebox.askyesnocancel(
            "Projet", "Enregistrer les modifications du projet en cours ?", parent=self)
        return reponse is False or (reponse is True and self.enregistrer_projet())

    def nouveau_projet(self):
        if self._peut_quitter_projet():
            self._remplacer_projet(ecrans_de_depart(), {}, None)

    def ouvrir_projet(self):
        if not self._peut_quitter_projet():
            return
        chemin = filedialog.askopenfilename(
            parent=self, title="Ouvrir un projet", filetypes=TYPES_PROJET)
        if not chemin:
            return
        try:
            ecrans, reglages, manquantes = self.sauvegarde.importer_projet(chemin)
        except (OSError, ValueError) as erreur:
            messagebox.showerror("Projet", f"Impossible d'ouvrir ce projet.\n\n{erreur}")
            return
        self._remplacer_projet(ecrans, reglages, chemin)
        if manquantes:
            messagebox.showwarning("Projet", f"{manquantes} image(s) de ce projet n'ont pas pu être lues.")

    def importer_pdf(self):
        """Crée un nouveau projet avec un écran par page du PDF."""
        if not self._peut_quitter_projet():
            return
        chemin = filedialog.askopenfilename(
            parent=self, title="Importer une présentation PDF", filetypes=[("Présentation PDF", "*.pdf")])
        if not chemin:
            return

        def progression(page, total):
            self.l_aide.config(text=f"Import de la diapo {page} sur {total}…")
            self.update_idletasks()

        try:
            ecrans = self.sauvegarde.importer_pdf(chemin, progression)
        except (OSError, ValueError) as erreur:
            messagebox.showerror(
                "Import", f"Impossible d'importer ce fichier.\n\n{erreur}\n\n"
                "Dans PowerPoint ou Impress, enregistre d'abord ta présentation au format PDF.")
            return
        finally:
            self._changer_edition(self._edition)  # remet le texte d'aide habituel
        self._remplacer_projet(ecrans, {}, None)
        self.nom_propose = Path(chemin).stem
        self._programmer_sauvegarde()  # le projet reste à enregistrer

    def _remplacer_projet(self, ecrans, reglages, chemin):
        self.ecrans = ecrans
        self.v_auto.set(False)
        self.v_fondu.set(bool(reglages.get("fondu", True)))
        self.v_delai.set(str(reglages.get("delai", 10)))
        self._remplir_liste()
        self.aller_a(0)
        self.nom_propose = "Mon diaporama"
        self._projet_a_jour(chemin)

    # --- Sauvegarde automatique ---

    def _programmer_sauvegarde(self):
        self.modifie = True
        self._actualiser_fenetre()
        if self._minuteur_sauvegarde:
            self.after_cancel(self._minuteur_sauvegarde)
        self._minuteur_sauvegarde = self.after(500, self._enregistrer)

    def _enregistrer(self):
        if self._minuteur_sauvegarde:
            self.after_cancel(self._minuteur_sauvegarde)
            self._minuteur_sauvegarde = None
        try:
            self.sauvegarde.enregistrer(
                self.ecrans, self._reglages() | {"projet": self.projet, "modifie": self.modifie})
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
        self._dessiner_apercu(self.diffuseur.image_actuelle())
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
        self._texte_modifie()
        self._enregistrer()
        self.diffuseur.arreter()
        self.destroy()


if __name__ == "__main__":
    Application().mainloop()
