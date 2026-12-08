#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=0.20.3
url="https://cdn.sheetjs.com/xlsx-$version/xlsx-$version.tgz"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl --fail --location --silent --show-error --proto '=https' --proto-redir '=https' --connect-timeout 15 --max-time 120 "$url" -o "$tmp/sheetjs.tgz"
sha="$(sha256sum "$tmp/sheetjs.tgz" | awk '{print $1}')"
expected="8dc73fc3b00203e72d176e85b50938627c7b086e607c682e8d3c22c02bb99fe8"
if [[ "$sha" != "$expected" ]]; then
  echo "SheetJS archive SHA-256 mismatch" >&2; exit 1
fi
tar -xOzf "$tmp/sheetjs.tgz" package/package.json > "$tmp/package.json"
tar -xOzf "$tmp/sheetjs.tgz" package/dist/xlsx.full.min.js > "$tmp/xlsx.full.min.js"
tar -xOzf "$tmp/sheetjs.tgz" package/LICENSE > "$tmp/LICENSE"
tar -tzf "$tmp/sheetjs.tgz" > "$tmp/members.txt"
if grep -Fxq 'package/NOTICE' "$tmp/members.txt"; then
  tar -xOzf "$tmp/sheetjs.tgz" package/NOTICE > "$tmp/NOTICE"
fi
node -e 'const p=require(process.argv[1]);if(p.version!=="0.20.3")throw Error("Unexpected SheetJS version");' "$tmp/package.json"
test -s "$tmp/xlsx.full.min.js"
test -s "$tmp/LICENSE"
node -e 'const x=require(process.argv[1]);if(x.version!=="0.20.3")throw Error("Unexpected standalone version");const w=x.utils.book_new();x.utils.book_append_sheet(w,x.utils.aoa_to_sheet([["氏名"],["架空児童"]]),"名簿");const back=x.read(x.write(w,{bookType:"xlsx",type:"buffer"}),{type:"buffer"});if(x.utils.sheet_to_json(back.Sheets["名簿"],{header:1})[1][0]!=="架空児童")throw Error("Excel roundtrip");' "$tmp/xlsx.full.min.js"
mkdir -p vendor
cp "$tmp/xlsx.full.min.js" vendor/xlsx.full.min.js
cp "$tmp/LICENSE" vendor/SHEETJS-LICENSE.txt
if [[ -f "$tmp/NOTICE" ]]; then cp "$tmp/NOTICE" vendor/SHEETJS-NOTICE.txt; fi
printf 'SheetJS CE %s\nSource: %s\nArchive SHA-256: %s\n' "$version" "$url" "$sha" > vendor/SHEETJS-SOURCE.txt
(cd vendor && sha256sum xlsx.full.min.js SHEETJS-LICENSE.txt SHEETJS-SOURCE.txt $(test ! -f SHEETJS-NOTICE.txt || echo SHEETJS-NOTICE.txt) > SHEETJS-SHA256.txt)
echo "Prepared local SheetJS CE $version; archive SHA-256: $sha"
echo "Pinned archive SHA-256 matched. No deployment performed."
