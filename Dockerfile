# Site estático (família C do guia da VPS). Molde: guia-imovel/Dockerfile.
#   docker build --build-arg VERSAO=$(git rev-parse --short=7 HEAD) -t bong-viewer-web .
FROM node:22-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /repo
# Dependências antes do código: esta camada só se refaz quando o lockfile muda.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# O sha curto do commit vai no /api/health (contrato C1).
ARG VERSAO=dev
RUN VERSAO="$VERSAO" pnpm build && VERSAO="$VERSAO" pnpm conferir

FROM caddy:2-alpine AS runtime
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/dist /srv
# Não roda como root. A 8080 não é porta privilegiada, e o Caddy só grava em /data e /config.
RUN adduser -D -H -u 10001 bong && chown -R bong /data /config
USER bong
EXPOSE 8080
