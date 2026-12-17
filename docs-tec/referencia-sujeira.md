# Referência visual da sujeira (resina e água)

Base da simulação de uso em `src/resina.js`: o botão **Simular tragada** deixa resina no caminho da
fumaça, o **Limpar** volta o bong ao estado de fábrica e o controle **Tragadas desde a última
limpeza** (painel, seção Resina) mostra qualquer ponto entre 0 e 150 tragadas.

## De onde veio

Duas pesquisas em texto (17/12/2026) sobre como a resina aparece em cada peça, como a água muda de
cor e em que ritmo. O ambiente de nuvem não abre imagens dos buscadores, então as referências são
descrições de quem fuma, guias de limpeza e lojas, não fotos. Vale conferir com fotos reais quando
houver um navegador com acesso a imagens.

## O que suja mais (taxa por tragada no campo de depósito, canal R)

| Peça | Taxa | Por quê |
|---|---|---|
| Bowl | 1,0 | Fogo direto: carvão fosco preto com cinza clara por cima já na 1ª tragada |
| Downstem (por dentro) e fendas | 0,7 a 1,0 | Fumaça quente e concentrada; vira piche marrom-escuro; fendas ganham crosta |
| Braço lateral (L) | 0,6 a 0,9 | Mais na curva, onde a fumaça bate |
| Percoladores (matrix, tree, honeycomb, ovni) | 0,55 a 0,95 | Fumaça borbulhando pela água; mais nos furos e fendas |
| Pescoço curvo | 0,03 a 0,1 | Fumaça já fria e diluída |
| Anel dentro do bocal | +0,07 | Contato com a boca |
| Pinças de gelo | +0,08 | Frio condensa resina |
| Câmara logo acima da água | 0,11 | Véu, mas o grosso vem dos respingos (ver abaixo) |
| Cano de cima | 0,025 | Véu bege claro com pintinhas cor de mel esparsas |
| Face de fora das peças internas | metade da câmara | A fumaça passa por dentro delas |

## Foto de referência do dono (17/12/2026)

Beaker com meses de uso: o bowl e tudo até a água sujam muito mais que o cano de cima. Logo acima
da água, até a altura da junta, o vidro fica coberto de manchas marrom-escuras quase pretas (bolhas
estourando), coladas umas nas outras perto da água e rareando para cima. O cano de cima fica com um
véu bege-amarelado e pintinhas pequenas, mais claras que as manchas de baixo; uma faixa âmbar logo
acima das pinças de gelo, resina acumulada nas pinças e um anel marrom na boca. A água fica
laranja-amarronzada e ainda translúcida.

## Como a película aparece

Resina é um verniz âmbar quase transparente, com índice de refração parecido com o do vidro:

- **Cor pela espessura**: palha → mel → âmbar → chá → café → piche. Na tela é absorção por canal
  (o azul some primeiro), por isso amarela antes de escurecer.
- **Espalha pouca luz**: tinge o que está atrás em vez de cobrir. Vista por trás (parede da frente,
  metade de trás de um tubo) quase só tinge.
- **O vidro perde o brilho onde a resina cobre a face**: sem reflexo nessa interface. A face limpa de
  fora continua brilhando.
- **Detalhes**: escorridos verticais em cachos, respingos com borda mais escura ("anel de café") acima
  da água, anel e segunda linha de maré na linha d'água, halo de calcário, sedimento no fundo e
  brilho molhado onde a camada é grossa.

## Água

| Tragadas | Aparência |
|---|---|
| 0 | Clara, levemente ciano |
| 1–2 | Ainda parece limpa; bowl já queimado |
| 3–7 | Cor de palha |
| 8–14 | Amarela, primeiro anel na linha d'água |
| 15–29 | Cor de chá, respingos marrons acima |
| 30–59 | Marrom-âmbar, escorridos na câmara |
| 60–99 | Turva, sedimento no fundo |
| 100+ | Marrom quase opaca |

O modelo de cor é Beer–Lambert por canal, com a curva achatando quando cinza e piche dominam. Volumes
menores sujam mais rápido (fator `fV`). Num fundo escuro, água tingida só escurece; o amarelo vem da
luz espalhada pela resina em suspensão (emissivo palha → âmbar → marrom). A água não tem parte
difusa, que acendia branca sob a luz com muito uso.

## Limpeza

O Limpar desce uma frente lavando o vidro de cima para baixo em 1,6 s; ao mesmo tempo, a água clareia.
A legenda cita o método comum: álcool isopropílico, sal grosso e água quente.
