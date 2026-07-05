#!/bin/bash
# app/scripts/stamp-sw-cache.sh
#
# Reemplaza CACHE_NAME en sw.js por 'komikan-<commit hash corto>', para que
# cada deploy invalide la caché del deploy anterior sin mantener un número de
# versión a mano. Pensado para correr como "build command" en un deploy
# estático (Cloudflare Pages / Netlify): no hay bundler, este script es todo
# el "build". Idempotente: usa una regex sobre el nombre de la constante, no
# un placeholder que se consuma, así que corre bien tanto en local (deja
# 'komikan-dev') como repetido en CI.
set -euo pipefail

cd "$(dirname "$0")/.."

HASH="$(git rev-parse --short HEAD)"
sed -i.bak "s/const CACHE_NAME = '.*'/const CACHE_NAME = 'komikan-${HASH}'/" sw.js
rm -f sw.js.bak

echo "sw.js: CACHE_NAME -> komikan-${HASH}"
