# bong-viewer — guia para o Claude Code

Visualizador 3D (three.js) de bongs de vidro para o comprador ter noção do tamanho real: gira,
dá zoom, compara modelos lado a lado na mesma escala (`#comparar`). Site estático da família C
do guia da VPS (`vps-infra/docs/guia-novo-projeto.md`), no ar em
`https://bong-viewer.imp-software.cloud`. Molde de infra: `guia-imovel`.

## Como trabalhar aqui

1. **Gerenciador de pacotes:** sempre `pnpm` direto.
2. **Idioma:** documentação, código, commits e conversa em pt-BR.
3. **Commits:** `tipo: frase` curta em português.
4. **Catálogo:** os modelos ficam no objeto `BONGS` de `src/main.js`, em centímetros.
5. **CSP estrita do domínio** (`script-src 'self'`, `connect-src 'self'`): nada de script
   embutido no HTML, CDN ou Google Fonts. O three.js e as fontes vêm do bundle. O
   `pnpm conferir` reprova o dist/ que quebrar isso.
6. **Antes de commitar:** `VERSAO=teste pnpm build && VERSAO=teste pnpm conferir`.
7. **Produção:** push em `main` com CI verde publica sozinho. Ver `docs-tec/deploy.md`.

## Estado atual

Leia [`docs-tec/HANDOFF.md`](docs-tec/HANDOFF.md).
