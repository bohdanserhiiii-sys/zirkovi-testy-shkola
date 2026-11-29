#!/bin/bash
# Зібрати питання всіх класів і оновити веб-версію (GitHub Pages з кореня).
set -e
R=$(cd "$(dirname "$0")/.." && pwd)
python3 $R/src/build_data.py
python3 $R/src/build_schools.py
cp $R/src/app/index.html $R/index.html
touch $R/.nojekyll
echo "web updated: v$(grep -oP 'const APP_VERSION="\K[0-9.]+' $R/index.html | head -1)"
