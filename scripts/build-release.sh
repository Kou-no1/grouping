#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -s vendor/xlsx.full.min.js && test -s vendor/SHEETJS-LICENSE.txt && test -s vendor/SHEETJS-SHA256.txt || { echo 'Run bash scripts/prepare-vendor.sh first.' >&2; exit 1; }
(cd vendor && sha256sum -c SHEETJS-SHA256.txt)
node -e 'const x=require("./vendor/xlsx.full.min.js");if(x.version!=="0.20.3")throw Error("Unexpected Excel library version")'
mkdir -p dist/vendor
cp .nojekyll favicon.svg favicon.png favicon.ico apple-touch-icon.png dist/
cp index.html grouping-core.js seats-ui.js duties-ui.js cleaning-ui.js backup-core.js backup-ui.js dashboard.js reveal-effects.js seat-reveal.js tutorials.js dist/
mkdir -p dist/tutorials
cp tutorials/*.mp4 tutorials/manifest.json dist/tutorials/
cp vendor/xlsx.full.min.js vendor/SHEETJS-LICENSE.txt vendor/SHEETJS-SOURCE.txt vendor/SHEETJS-SHA256.txt dist/vendor/
if [[ -f vendor/SHEETJS-NOTICE.txt ]]; then cp vendor/SHEETJS-NOTICE.txt dist/vendor/; fi
echo "Built dist/ (no deployment)."
