# Ficha do bong: volume de fumaça e resfriamento

Código em `src/ficha.js` (contas) e `src/ficha-ui.js` (painel, tabela do `#comparar` e filtros).
Tudo sai da geometria que `makeBong` monta (`fx`), então um bong novo do catálogo já ganha ficha.

## Fumaça que cabe

Volume de ar da câmara (`fx.camara`, raio interno em cada altura) do fundo até o bocal, menos toda a
água (`fx.aguas`: água da base e dos percoladores), mais o pescoço curvo, menos as hastes fechadas
(matrix barrel, ovni). Fatias de 1 mm; no coração a seção é uma elipse com a meia profundidade
da placa. Resultado em cm³ = ml.

## Resfriamento

Quanto do calor que a fumaça traz **acima da temperatura ambiente** ela perde até o bocal, numa
tragada média, com a água em temperatura ambiente e **sem gelo**. Não depende da temperatura de
partida (o modelo é linear no excesso de temperatura), por isso a ficha mostra só a porcentagem.

Hipóteses (`AR` em `ficha.js`): vazão 0,3 L/s, ambiente 25 °C, ar com k = 0,03 W/m·K e
α = 2,6e-5 m²/s.

Cada etapa deixa sobrar uma fração `exp(-x)` do excesso:

1. **Tubo até a água** (downstem ou braço lateral): convecção laminar, Nu ≈ 5.
   NTU = Nu·k·π·L / (ṁ·cp). Não depende do diâmetro; só do comprimento.
2. **Água**, uma vez por estágio (saída do downstem, saída do braço, cada percolador):
   - vazão por orifício q = Q / n (n = 1 na ponta aberta ou anel de borracha, 6 fendas no
     downstem, 28 no matrix, 1 por braço no tree, 18 no ovni, furos do honeycomb pela área);
   - tamanho da bolha por Davidson–Schüler, V = 1,378·q^1,2·g^-0,6, limitado a 80% da largura do
     vidro naquele ponto (vira um "tampão" no tubo);
   - tempo dentro da água = meio tempo de formação + profundidade / velocidade de subida
     (0,2 m/s nas pequenas, 0,71·√(g·d) nas grandes);
   - constante de tempo da bolha τ = r² / (π²·α·2,5), condução numa esfera acelerada pela
     circulação interna (fator de Kronig–Brink).
   É aqui que percolador ganha: muitos orifícios → bolhas pequenas → τ minúsculo.
3. **Câmara e pescoço**: parede de vidro a ambiente, h ≈ 8 W/m²·K (convecção + radiação) na área
   de vidro acima da água. Câmara maior, mais vidro, mais resfriamento.

A ficha mostra a parte de cada etapa ("Como chegamos no resfriamento").

### Limites conhecidos

- Não há medição de referência: os números ordenam bem os modelos (micro de ponta aberta ≈ 20%,
  beaker sem perc ≈ 80%, matrix e duplo perc 95–99%+), mas o valor absoluto é estimativa.
- O gelo é uma conta à parte (`gelo-e-puxada.md`). Não modela água aquecendo com várias tragadas, nem o vidro esquentando.
- Bolhas que coalescem ou se quebram na superfície são ignoradas.
- Para recalibrar: `AR.Q` (tragada mais forte = bolhas maiores = menos resfriamento), `AR.kCirc`
  e `AR.hCam`.

## Preço

`src/precos.json`: preço à vista de cada anúncio, lido pelo Chrome do dono em 17/12/2026.
Anúncio indisponível mantém o último preço conhecido e aparece como indisponível. A atualização
diária automática ainda depende de como ler o preço (ver HANDOFF).

## Linhas extras

Outra simulação soma linhas à ficha e à tabela com `linhasExtras.push({ nome, valor(id, spec),
num(id, spec), melhor: 'maior' | 'menor', sub })` de `src/ficha.js`.
