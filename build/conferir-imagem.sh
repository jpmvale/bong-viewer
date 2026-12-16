#!/usr/bin/env bash
# Constrói a imagem de produção, sobe um container e confere o que o deploy.sh da VPS e o
# checklist de go-live cobram: a raiz, o /api/health com a versão pedida, 404
# de verdade fora das rotas e o usuário que não é root. É o mesmo passo do CI.
#
#   bash build/conferir-imagem.sh            # porta 8080
#   PORTA=8093 bash build/conferir-imagem.sh
set -euo pipefail
cd "$(dirname "$0")/.."

PORTA=${PORTA:-8080}
VERSAO=${VERSAO:-ci12345}
IMAGEM=bong-viewer-web:conferencia
NOME=bong-viewer-conferencia

docker build --quiet --build-arg VERSAO="$VERSAO" -t "$IMAGEM" . > /dev/null
# Só remove o container que este script criou.
trap 'docker rm -f "$NOME" > /dev/null 2>&1 || true' EXIT
docker run -d --name "$NOME" -p "127.0.0.1:${PORTA}:8080" "$IMAGEM" > /dev/null

BASE="http://localhost:${PORTA}"
for _ in $(seq 1 40); do curl -sf "$BASE/api/health" > /dev/null && break; sleep 0.5; done

falhas=0
igual() { # descrição, obtido, esperado
  if [ "$2" = "$3" ]; then
    echo "ok     $1"
  else
    echo "::error::$1: veio '$2', esperado '$3'"
    falhas=$((falhas + 1))
  fi
}
codigo() { curl -s -o /dev/null -w '%{http_code}' "$BASE$1"; }

igual "/ responde 200" "$(codigo /)" 200
igual "/favicon.svg responde 200" "$(codigo /favicon.svg)" 200
igual "/nao-existe responde 404" "$(codigo /nao-existe)" 404
igual "/api/docs-json responde 404" "$(codigo /api/docs-json)" 404
igual "/assets/nao-existe.js responde 404" "$(codigo /assets/nao-existe.js)" 404
igual "/api/health traz a versão do build" "$(curl -s "$BASE/api/health")" "{\"status\":\"ok\",\"version\":\"${VERSAO}\"}"
igual "/api/health é JSON" "$(curl -s -o /dev/null -w '%{content_type}' "$BASE/api/health")" "application/json"
igual "o HTML é sempre revalidado" "$(curl -sI "$BASE/" | tr -d '\r' | awk -F': ' 'tolower($1)=="cache-control"{print $2}')" "no-cache"
igual "o container não roda como root" "$(docker exec "$NOME" id -u)" 10001
igual "o healthcheck do compose responde" "$(docker exec "$NOME" wget -qO- http://127.0.0.1:8080/api/health)" "{\"status\":\"ok\",\"version\":\"${VERSAO}\"}"

if [ "$falhas" -gt 0 ]; then
  echo "imagem reprovada: $falhas falha(s)"
  exit 1
fi
echo "imagem conferida: 10 de 10"
