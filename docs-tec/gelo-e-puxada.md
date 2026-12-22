# Gelo e força da puxada

Continuam o modelo de `fisica-resfriamento.md` (mesma tragada de 0,3 L/s). São estimativas físicas,
sem medição de referência: servem para comparar modelos.

## Gelo (`src/gelo.js`)

- **Quanto esfria**: a fumaça chega aos cubos com o calor que sobrou da água e da parte de baixo da
  câmara. Os cubos estão a 0 °C; a convecção forçada em volta deles é Nu = 2 + 0,53·√Re, com a
  velocidade no espaço que o cubo deixa no tubo. O número da ficha é a diferença na boca com e sem
  gelo, em °C. Quem já esfria bem na água ganha poucos graus; quem entrega fumaça quente ganha mais.
  Como a conta parte de 200 °C no bowl, os ganhos grandes (acima de 20 °C) são os menos certos.
- **Quanto derrete**: calor tirado da fumaça, mais 60% da umidade que condensa, mais um minuto de ar
  ambiente (17 W/m²·K) entre uma tragada e outra. O ambiente pesa mais que a fumaça.
- A área encolhe com o cubo, então o lado diminui quase o mesmo tanto por tragada: massa = m0·(1 − n/M)³.
  Com menos de 10% da massa os pedaços passam pelas pinças, e o gelo conta como acabado.
- A água derretida pinga e sobe o nível do corpo d'água logo abaixo.
- O estado (`gelo[id]`, tragadas desde que foi reposto) vive em `main.js` e não entra no link.

## Força da puxada (`src/puxada.js`)

Soma da perda de pressão de cada trecho, com o bowl vazio:

- **água**: 1 cm de coluna por cm de profundidade dos furos, em cada estágio (é o que mais pesa);
- **furos e fendas**: ½·ρ·v²·2,4; furo do bowl com 1,5;
- **tubos**: atrito de Blasius mais entrada, saída e 0,9 por curva de 90°.

O resultado em cm de água é literal: sugar água por um canudo até essa altura. Nota = 10·p/(p + 6),
em que 0 é respirar sem nada na frente. Nos micros quem manda é o furo do bowl, que o gerador estima
por proporção (25% do raio), então a nota deles é a menos certa.
