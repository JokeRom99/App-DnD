"""Lance l'application ; toute erreur de démarrage s'affiche dans une fenêtre."""

import ctypes
import traceback

try:
    import pyvirtualcam  # noqa: F401  (vérifie dès maintenant qu'il se charge)

    import app

    ctypes.windll.shcore.SetProcessDpiAwareness(1)  # fenêtre nette sur écran haute définition
    app.Application().mainloop()
except Exception:
    ctypes.windll.user32.MessageBoxW(
        None, "Le logiciel n'a pas pu démarrer.\n\n" + traceback.format_exc()[-1500:],
        "Diffusion webcam", 0x10)
