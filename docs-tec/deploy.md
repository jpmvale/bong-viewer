# Deploy

Topologia: `bong-viewer.imp-software.cloud` → Caddy compartilhado da VPS (rede `edge`,
`import csp_em_vigor`) → container `bong-viewer-web:8080` (imagem
`ghcr.io/jpmvale/bong-viewer-web:<sha>`). Esteira igual à do `guia-imovel`: CI verde em `main`
→ `deploy.yml` publica a imagem e chama o forced command `~/bin/deploy.sh bong-viewer <sha>`.

## Pré-requisitos (guia da VPS, §9)

- DNS: registro A `bong-viewer` → `187.77.242.128` no painel da Hostinger.
- VPS: `git clone https://github.com/jpmvale/bong-viewer.git ~/apps/bong-viewer`; ramo
  `bong-viewer` no `bin/deploy.sh`; bloco no `caddy/Caddyfile`; sonda interna no crontab;
  linha em `bin/checkup-apps.conf`.
- Secrets do repositório: `VPS_HOST`, `VPS_DEPLOY_KEY` (chave dedicada
  `~/.ssh/id_bong-viewer_deploy`, com `command="/home/deploy/bin/deploy.sh"` no
  `authorized_keys`) e `VPS_HOST_KEY` (linha do `known_hosts`, conferida contra a impressão
  digital do servidor).
- Variable `DEPLOY_ENABLED=true` depois do primeiro deploy manual (Actions → deploy → Run workflow).

Sem `.env`, sem banco e sem backup (ADR-B01).
