#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/nginx/grok-manager-lab.conf"
DEST=/etc/nginx/sites-available/grok-manager-lab
DATA="$ROOT/lab-data"

install -d -m 2775 -o root -g www-data "$DATA"
if [[ ! -f "$DATA/todos.json" ]]; then
  printf '{ "todos": [] }\n' > "$DATA/todos.json"
fi
chgrp www-data "$DATA/todos.json"
chmod 666 "$DATA/todos.json"

install -m 644 "$SRC" "$DEST"
ln -sfn "$DEST" /etc/nginx/sites-enabled/grok-manager-lab
nginx -t
systemctl reload nginx
echo "Grok Manager lab nginx enabled"
echo "  http://192.168.178.218:3347/"
