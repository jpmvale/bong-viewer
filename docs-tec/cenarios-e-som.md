# Cenários e som

## Cenários (`src/cenarios.js`)

Estúdio (o fundo de sempre), sala, luz do dia e neon, escolhidos no painel. Ficam no `localStorage`
(`cenario`) e no link (`e=sala`; o link vale mais que a preferência guardada).

- Cada cenário é uma salinha de primitivas em cm, fotografada **uma vez** num cubemap HDR de 512 px.
  O cubemap vira o fundo desfocado e o reflexo do vidro (PMREM). Nada é baixado.
- O cubemap é tirado de um ponto alto (`olho`), porque a câmera padrão olha uns 16° para baixo: tirado
  da altura da mesa, só o chão ficaria atrás do bong. Peças de destaque ficam no canto −x, −z.
- O tampo é y = 0 e cresce com a fila do Comparar. No teste de queda a mesa some e entra o chão.
- `vidro` escurece cada parede de vidro (0,86 a 0,9) nos fundos claros; sem isso o vidro some.
- Sombra em tempo real só fora do estúdio e só com mouse; no celular fica a mancha de contato.
- `refaz()` fotografa tudo de novo se o celular derrubar o contexto WebGL.
- Cenário novo: uma função `monta…` e uma entrada em `CENARIOS`, mais um `i` no CSS para a bolinha.

## Som (`src/som.js`)

Tudo sintetizado, sem arquivo. Ligado por padrão, toca só em resposta a uma ação, e o botão de
alto-falante silencia (`localStorage` `som`).

- **Bolhas:** soma de bolhas na frequência de Minnaert (326 / raio em cm = Hz), em golfadas, com a
  ressonância da coluna de ar (c / 4L). Percolador dá bolhas menores e mais agudas. Se o bong tiver
  `parts.agua.borbulho` (0 a 1) e `parts.agua.estouros` (raios em cm), o som segue a imagem.
- **Vidro:** estalo, baque do piso e cacos com modos inarmônicos; muda com espessura, altura e piso.
  É calculado ao abrir o teste de queda (`prepara`), porque no impacto travaria a imagem.
- As funções `sintetiza*` não dependem do navegador: rodam no Node para conferir o espectro.

## Armadilha de profundidade no chão

O chão recua com `polygonOffset` positivo e grade, piso e poça não têm deslocamento. Antes era o
contrário (camadas puxadas para a frente), e o piso da queda tampava os cacos deitados nele.
