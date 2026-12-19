#!/bin/sh
# Kaycopi site l3amm l app/www — bla law7at admin, bla supabase SQL.
set -e
cd "$(dirname "$0")"
SRC=".."
DST="www"
rm -rf "$DST"
mkdir -p "$DST/images" "$DST/sounds"
for f in index.html app.js i18n.js common.js config.js styles.css \
         logo.svg logo.png favicon.svg mascot.webp mascot.png \
         icon-192.png icon-512.png icon-maskable-512.png manifest.webmanifest; do
  cp "$SRC/$f" "$DST/$f"
done
cp "$SRC"/images/story-*.webp "$SRC"/images/story-*.jpg "$DST/images/"
cp "$SRC"/sounds/*.mp3 "$DST/sounds/"
# 7ayyed lien admin mn footer dyal l'application
python3 - <<'PY'
import pathlib, re
p = pathlib.Path("www/index.html")
s = p.read_text()
s = re.sub(r'<a[^>]*href="admin\.html"[^>]*>.*?</a>', '', s, flags=re.S)
p.write_text(s)
PY
echo "www synced: $(find "$DST" -type f | wc -l) files"
