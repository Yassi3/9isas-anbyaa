#!/bin/sh
# Kaycopi site l3amm l app/www — bla law7at admin, bla supabase SQL.
# Ila na9sin tsawer f repo, kaytelechargihom mn site live.
set -e
cd "$(dirname "$0")"
SRC=".."
DST="www"
BASE="https://9isas-anbyaa.brahim-tobika16.workers.dev"
rm -rf "$DST"
mkdir -p "$DST/images" "$DST/sounds"
get() {
  if [ -f "$SRC/$1" ]; then cp "$SRC/$1" "$DST/$1";
  else curl -fsSL "$BASE/$1" -o "$DST/$1" || echo "skip $1"; fi
}
for f in index.html app.js i18n.js common.js config.js styles.css \
         logo.svg logo.png favicon.svg mascot.webp mascot.png \
         icon-192.png icon-512.png icon-maskable-512.png manifest.webmanifest; do
  get "$f"
done
for n in adam nouh ibrahim youssef moussa ayyoub souleymane younes issa mohamed; do
  get "images/story-$n.webp" || true
  get "images/story-$n.jpg" || true
done
ls "$SRC"/images/story-*.webp >/dev/null 2>&1 && cp "$SRC"/images/story-*.webp "$DST/images/" || true
ls "$SRC"/images/story-*.jpg >/dev/null 2>&1 && cp "$SRC"/images/story-*.jpg "$DST/images/" || true
ls "$SRC"/sounds/*.mp3 >/dev/null 2>&1 && cp "$SRC"/sounds/*.mp3 "$DST/sounds/" || true
for s in click success error; do get "sounds/$s.mp3" || true; done
python3 - <<'PYEOF'
import pathlib, re
p = pathlib.Path("www/index.html")
s = p.read_text()
s = re.sub(r'<a[^>]*href="admin\.html"[^>]*>.*?</a>', '', s, flags=re.S)
p.write_text(s)
PYEOF
echo "www synced: $(find "$DST" -type f | wc -l) files"
