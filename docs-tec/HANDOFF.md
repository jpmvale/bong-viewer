# HANDOFF

## Estado

Site estático do visualizador 3D, migrado do artefato do Claude para a VPS em 16/12/2026.
Catálogo com 14 modelos: 4 feitos à mão (`MANUAIS` em `src/main.js`) e os 10 bongs de vidro mais
vendidos do Mercado Livre (`src/importados.js`, ver `piloto-importacao.md`). A lista de modelos fica
dividida em Pequenos (até 18 cm), Médios (18 a 30 cm) e Grandes (30 cm ou mais), uma categoria aberta
por vez. Também há o modo `#comparar` e o botão Simular tragada.

Sujeira de uso (`src/resina.js`, 17/12/2026): cada tragada deixa resina no caminho da fumaça (bowl,
downstem, percs, braço, pescoço, bocal) e amarela a água; o botão Limpar volta ao estado original e o
painel tem o controle de tragadas desde a última limpeza. Referência e números em
`referencia-sujeira.md`. Pontos não óbvios:

- A película fica na lista opaca (entra na textura de transmissão) e é desenhada em duas passadas por
  camada: multiplica pela transmitância e soma a luz espalhada.
- Cada bong usa cópias dos materiais de vidro (`vidroSujo`) que perdem o reflexo onde a resina cobre
  a face. Sem isso o reflexo do ambiente cobre o downstem escuro com um véu cinza.
- Teste headless da animação: `page.clock.install()` e, com um gancho de debug temporário expondo o
  renderer, trocar `renderer.render` por função vazia entre
  as capturas, senão o swiftshader leva minutos para avançar alguns segundos.

Quedas (`src/queda.js`, 17/12/2026): o painel mostra a resistência a quedas de cada bong (altura de
50% de chance de quebrar em pé, deitado e de bocal, tombar parado, por tipo de piso) e `#queda/<id>`
é o playground: arrastar, soltar, gravidade, estilhaços e Consertar. Modelo e calibração em
`fisica-queda.md`; a constante C é empírica e é onde se recalibra.

Escala humana, AR e links (17/12/2026):

- **Mão para escala** (`src/escala.js`): mão adulta de 19 cm feita de primitivas, deitada à frente e
  à esquerda do bong, ligada no painel ao lado do isqueiro.
- **Link compartilhável** (`src/compartilhar.js`): o botão Compartilhar põe o estado no hash depois de
  um `?` (`#id?c=câmera&n=tragadas&x=toggles`, `#comparar?s=ids`, `#queda/id?p=piso&a=ângulo`) e copia
  o link (no celular abre o menu de compartilhar). A parte antes do `?` é a rota antiga, então links
  velhos seguem valendo. Medidas ajustadas à mão não entram no link.
- **Ver na mesa** (`src/ar.js`, carregado só no clique): iPhone exporta USDZ no navegador e abre o
  Quick Look com `allowsContentScaling=0` (tamanho travado no real); Android usa WebXR `immersive-ar`
  com hit-test; computador mostra um QR code com o link do estado e `ar=1`. O vidro vira material
  translúcido simples no AR (USDZ não tem transmissão); fumaça e resina ficam de fora. A CSP e o
  Permissions-Policy da VPS não bloqueiam (`xr-spatial-tracking` não é negado; o Quick Look usa um link
  `blob:`, que é navegação). Sem teste em aparelho real ainda: o USDZ foi conferido no headless
  (escala em metros), o WebXR não tem como rodar sem celular.

Ficha do bong (`src/ficha.js`, `src/ficha-ui.js`, 17/12/2026): no painel, preço do Mercado Livre com
botão para o anúncio, fumaça que cabe (ml), resfriamento estimado sem gelo, peso e altura de quebra.
No `#comparar`, botão Ficha comparativa abre a tabela lado a lado com o melhor de cada linha em
destaque. Botão Filtros (preço, altura, espessura, percolador, só à venda) filtra a lista e manda os
filtrados para o Comparar. Modelo físico em `fisica-resfriamento.md`. Preços em `src/precos.json`.

Limpeza (`src/limpeza.js`, 17/12/2026): o botão Limpar faz uma rodada de álcool isopropílico e sal
grosso, sacudindo; a resina sai depressa da câmara e do bowl e fica presa em percs, braços de tree,
braço lateral e cantos. Cada modelo tem uma nota de 0 a 10 de facilidade de limpar, no painel, na
ficha e na tabela comparativa. Modelo e números em `limpeza.md`.

Celular (`src/celular.js`, 22/12/2026):

- **Desenho sob demanda**: o loop de `src/main.js` só desenha quando algo muda. Toque, clique e ajuste
  acordam sozinhos; código que muda a cena por conta própria chama `acorda(ms)`, e animação que roda em
  repouso registra uma condição em `vivos`. Sem isso a animação nova parece congelada.
- **Qualidade adaptativa** (só em tela de toque): a passada de transmissão do vidro roda em resolução
  menor, usando `camera.viewport`, e o pixel ratio desce um degrau quando a média passa de 27 ms.
- **Enquadre**: a cena ocupa a tela toda, mas o centro óptico vai para a área livre entre cabeçalho, dock
  e folhas abertas (`setViewOffset` + `zoom`). `--dock` e `--topo` no CSS vêm dessa medida.
- **Memória**: `rebuild()` descarta as geometrias do modelo anterior, e o Comparar reaproveita os
  modelos que continuam selecionados.
- Medido no Chromium emulando celular, sem GPU: falta conferir quadros por segundo num aparelho real.

Modelos refeitos pelas fotos (22/12/2026): Recycler, Boss, Matrix Azul, Tree Azul, Ovni, Coração, Carretel,
RedFire 29 e os dois Dupla Função. As geometrias novas ficam em `src/pecas.js` e os campos novos da ficha estão
em `piloto-importacao.md` (Rodada 3). Pontos não óbvios:

- As pinças de gelo são amassados na malha do tubo (`amassar`), e a película de resina passa pela mesma função.
- Peça interna de vidro usa `percGlass`, com `userData.aresta` (contorno claro em `vidroSujo`); sem isso ela
  some dentro do corpo no fundo escuro. `corOpaca: true` é vidro leitoso ou preto.
- `slitMat` (fendas) usa CustomBlending na lista opaca, como a fumaça, para aparecer através do vidro.
- O Recycler do anúncio não tem laço de retorno, apesar do nome: é um tubo inline com bulbo furado.

Rodada 4 de importação (22/12/2026): mais 10 mais vendidos de vidro, de qualquer preço (34 modelos no site).
Lista, exclusões e campos novos (`iridescente`, `bowl.tipo: 'oleo'`, `tubo.lateral`, `junta.espiral`,
`base.lados` facetado de verdade) em `piloto-importacao.md` (Rodada 4).

Cenários e som (`src/cenarios.js`, `src/som.js`, 22/12/2026): estúdio, sala, luz do dia e neon, com
bolhas e vidro quebrando sintetizados no navegador. Ver `cenarios-e-som.md`.

Água, gelo e puxada (22/12/2026): a água ganhou superfície que ondula, bolhas, espuma e respingos
(`src/agua.js`, `agua.md`); o gelo esfria a fumaça e derrete a cada tragada, com o botão Repor o gelo
(`src/gelo.js`); e a ficha e a tabela têm a força da puxada, de 0 a 10 (`src/puxada.js`). Contas em
`gelo-e-puxada.md`.

## Próximos passos

- Preço diário automático: a página do ML bloqueia robôs e a API oficial pede um app do dono no
  developers.mercadolivre.com.br. Hoje o JSON foi preenchido pelo Chrome do dono.

- Métricas de acesso (pulso): o site ainda não tem a tag do Umami.
- Sonda externa: não criada, pela cota do Synthetic Monitoring (mesma situação do `tokens`).

## Como verificar

```bash
curl -s https://bong-viewer.imp-software.cloud/api/health   # {"status":"ok","version":"<sha>"}
```
