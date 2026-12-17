# Limpeza com álcool e sal e nota de facilidade de limpar

Código: `src/limpeza.js` (nota, camadas de sujeira, sal, textos) e o campo de facilidade em
`src/resina.js` (`campo()`), alimentado pelas opções `E` e `nome` das cadeias em `makeBong`.

## Modelo

- Cada ponto do caminho da fumaça tem uma facilidade **E** (0 a 1): quanto da resina dali sai numa
  rodada de ~1 min sacudindo com álcool isopropílico e sal grosso, com a boca e a junta tampadas,
  seguida de enxágue. Uma rodada tira `1 − exp(−K·E)`, com `K = 3` (`K_LIMPEZA` em resina.js).
- Valores de E (antes do fator de tubo estreito):

| Parte | E | Por quê |
|---|---|---|
| Parede aberta da câmara | 0,88 | o sal bate livre |
| Canto do fundo | ×0,45 | o sal não esfrega bem a quina |
| Faixa das pinças de gelo | ×0,5 | sombra das pinças |
| Câmara abaixo de um divisor | ×0,6 | o sal só entra pela junta |
| Câmara estreita (raio < 2 cm) | até ×0,55 | pouco espaço para o sal correr |
| Bowl | 0,95 | sai e fica de molho |
| Downstem removível / de borracha | 0,8 | sai e fica de molho |
| Downstem fixo | 0,4 | preso, só o álcool que passa |
| Pescoço curvo | 0,7 | |
| Braço lateral (recycler: 0,3) | 0,4 | tubo longo e curvo, fixo |
| Tubo do matrix | 0,4 | |
| Matrix, honeycomb, ovni, cúpula e haste do tree | 0,3–0,35 | fendas e furos |
| Braços do tree | 0,3 | e o fator de tubo estreito leva a ~0,1 |

- Tubo estreito: `E × (0,3 + 0,7·suave(0,12; 0,8; raio))`, o sal grosso não entra e o álcool quase
  não circula.
- A sujeira fica em até 4 camadas `{ n tragadas, r rodadas }`; o que sobra em cada ponto é
  `Σ n·exp(−K·r·E)`. Tragada nova depois de uma limpeza abre outra camada. O shader do filme e o
  `vidroSujo` leem isso pela textura `uFac` e os uniformes `uCam`/`uRod`.

## Nota (0 a 10)

Amostra um ponto por triângulo das películas, com peso = área × resina por tragada (face de fora
das peças internas vale metade). Com `saiPadrao` = fração que sai em 2 rodadas e `rodadas95` =
rodadas até tirar 95%:

`nota = 10 − 22·(1 − saiPadrao) − 0,25·max(0, rodadas95 − 3)`

Faixas: 8,5+ muito fácil, 7+ fácil, 5,5+ média, 4+ difícil, abaixo disso muito difícil.
Resultado em 17/12/2026: de 3,1 (Duplo Tree) a 9,5 (Andurá 28). Beakers com downstem removível
ficam acima de 8,5; tree, honeycomb e downstem fixo pequeno ficam abaixo de 5,5.

`presa` lista as partes que guardam pelo menos 12% da própria resina depois de 2 rodadas e somam
pelo menos 10% do que sobrou.

## Onde a nota aparece

- Painel, seção "Facilidade de limpar" (um modelo: nota, % na 1ª rodada, rodadas para 95%, onde
  fica presa; comparar: lista ordenada).
- Ficha do bong e tabela comparativa: `linhasExtras` de `ficha.js`, registrada em `limpeza.js`.
- Para outro código: `notaLimpeza(bong)` ou `bong.limpeza` =
  `{ nota, rotulo, saiPrimeira, saiPadrao, rodadas95, presa }`; `notaEmCache(spec)` sem o bong.
  Custa ~1 s por modelo (monta o campo de depósito), por isso o main calcula com atraso.

## Botões

- **Limpar**: uma rodada animada (~4 s): a água suja sai, entra álcool com sal, o bong balança, o
  álcool escurece com a resina dissolvida e o enxágue deixa água nova. Cada clique é mais uma rodada.
- **Lavar até ficar novo** (painel): molho longo e escova, zera tudo.
- O controle de tragadas zera as camadas e começa de novo com n tragadas.
