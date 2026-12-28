@echo off
cd /d "%~dp0"
if not exist "python\pythonw.exe" goto incomplet
start "" "python\pythonw.exe" demarrer.py
exit /b 0

:incomplet
echo Le dossier "python" est introuvable.
echo Fais un clic droit sur le fichier ZIP, choisis "Extraire tout",
echo puis lance Lancer.bat depuis le dossier extrait.
pause
exit /b 1
