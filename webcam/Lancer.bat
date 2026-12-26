@echo off
setlocal
cd /d "%~dp0"
set "ENVDIR=%LOCALAPPDATA%\DiffusionWebcam\python"
set "PRET=%ENVDIR%\pret.txt"

if exist "%PRET%" goto lancer

set "PY="
py -3 -c "import tkinter" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import tkinter" >nul 2>nul && set "PY=python"
if not defined PY goto sans_python

echo Premiere utilisation : installation en cours, une connexion internet est necessaire...
%PY% -m venv --clear "%ENVDIR%" || goto echec
"%ENVDIR%\Scripts\python.exe" -m pip install --disable-pip-version-check --only-binary=:all: -r requirements.txt || goto echec
echo ok> "%PRET%"

:lancer
start "" "%ENVDIR%\Scripts\pythonw.exe" app.py
exit /b 0

:sans_python
echo.
echo Python n'est pas installe sur ce PC.
echo Installe-le depuis https://www.python.org/downloads/ puis relance ce fichier.
pause
exit /b 1

:echec
echo.
echo L'installation a echoue. Le message ci-dessus indique la raison.
pause
exit /b 1
