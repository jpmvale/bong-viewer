# Decisões técnicas

## ADR-B01 — Site estático em `caddy:2-alpine` (família C)

Não há servidor de aplicação nem dado do usuário: o catálogo é código. Segue o `guia-imovel`:
Vite empacota, um Caddy dentro da imagem serve o `dist/`, e o Caddy compartilhado da VPS põe TLS,
CSP e cabeçalhos. Sem banco, sem volume e **sem backup**: o repositório é a fonte de tudo.

## ADR-B02 — three.js e fontes no bundle, não em CDN

A primeira versão (artefato) carregava o three.js do jsdelivr por import map e as fontes do
Google Fonts. A CSP do domínio (`script-src 'self'`, `font-src 'self'`) recusa as duas coisas, e
o import map é script embutido. O three.js entra pelo npm (versão fixada em 0.170.0, a mesma do
artefato) e as fontes por `@fontsource/sora` e `@fontsource/inter`.

## ADR-B03 — Uma página só; o modelo e a comparação vivem no hash

`#<modelo>` e `#comparar` não chegam ao servidor, então o Caddy da imagem não precisa de
`try_files`: só a raiz é página, e o resto é arquivo de verdade ou 404 de verdade.
