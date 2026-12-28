#!/bin/bash
# Fabrique DiffusionWebcam.zip : le logiciel avec son propre Python pour Windows 64 bits.
# Nécessite uv et zip. Usage : ./construire.sh dossier_de_sortie
set -euo pipefail
PYTHON=3.13.14
source=$(cd "$(dirname "$0")" && pwd)
sortie=$(mkdir -p "$1" && cd "$1" && pwd)
travail=$(mktemp -d)
trap 'rm -rf "$travail"' EXIT

UV_PYTHON_INSTALL_DIR="$travail/uv" uv python install --no-bin "cpython-$PYTHON-windows-x86_64-none"
app="$travail/DiffusionWebcam"
mkdir "$app"
cp -r "$travail/uv/cpython-$PYTHON-windows-x86_64-none" "$app/python"
find "$app/python" -type l -delete  # raccourcis Linux ajoutés par uv
uv pip install --target "$app/python/Lib/site-packages" --python-platform x86_64-pc-windows-msvc \
    --python-version "${PYTHON%.*}" --only-binary :all: --link-mode copy -r "$source/requirements.txt"
# Bibliothèques Microsoft demandées par pyvirtualcam, absentes de certains PC.
# Les trois viennent du même paquet : des versions différentes ne s'entendent pas.
uv pip install --target "$travail/msvc" --python-platform x86_64-pc-windows-msvc \
    --python-version "${PYTHON%.*}" --only-binary :all: --no-deps msvc-runtime
for dll in msvcp140 vcruntime140 vcruntime140_1; do
    cp "$(find "$travail/msvc" -iname "$dll.dll" | head -1)" "$app/python/$dll.dll"
done
cp "$source"/{demarrer,app,diffusion,ecrans}.py "$source"/{Lancer.bat,LISEZMOI.md} "$app"
# Parties de Python inutiles au logiciel.
rm -rf "$app"/python/{include,libs} "$app"/python/Lib/{test,idlelib,ensurepip,turtledemo} \
    "$app"/python/Lib/site-packages/{pip,pip-*,bin}
find "$app" \( -name __pycache__ -o -name '*.pdb' \) -prune -exec rm -rf {} +
rm -f "$sortie/DiffusionWebcam.zip"
(cd "$travail" && zip -qr9 "$sortie/DiffusionWebcam.zip" DiffusionWebcam)
