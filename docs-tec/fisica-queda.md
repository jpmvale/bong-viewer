# Física da queda (src/queda.js)

Pedido de 17/12/2026: estimar a partir de quantos centímetros cada bong quebra e um playground
(`#queda/<id>`) onde se levanta o bong, solta, ele cai com a gravidade da Terra e quebra ou não.

## O que o modelo faz

1. **Massa, centro de massa e inércia** saem da própria malha 3D: peças fechadas (torno, toro,
   extrusão) pela soma de tetraedros com sinal; tubos abertos como casca com a espessura da parede.
   Vidro borossilicato 2,23 g/cm³. A água entra no peso quando o botão Água está ligado.
2. **Contatos**: só os vértices do fecho convexo tocam o chão. Cada um guarda a zona de vidro:
   espessura `t` (parede do anúncio; tubos e braços até 4 mm), raio local `R` e o eixo da peça.
3. **Impacto**: corpo rígido com impulsos sequenciais (restituição e atrito do piso). No contato
   novo, a energia que o vidro precisa absorver é `½ · m_ef · v²`, com a massa efetiva do ponto
   (`1/m + n·(I⁻¹(r×n))×r`). É por isso que bater a ponta do bocal de um bong comprido pesa menos
   que cair de base.
4. **Quanto o vidro aguenta** (casca sob carga concentrada):
   `U = C · σ² · t² · R / E · fator do piso · (1 + 2·cos²)`
   - σ = 45 MPa (vidro já manuseado, com riscos) × 1,6 (carga de impacto, milissegundos);
     E = 64 GPa. Fontes: [Schott Borofloat](https://www.schott.com/en-us/products/borofloat/technical-details),
     [Corning Pyrex 7740](https://www.corning.com/content/dam/corning/media/worldwide/csm/documents/Soda_Borosilicate_7740.pdf).
   - `cos` é o alinhamento entre a batida e o eixo da peça: bater de topo na borda põe a parede em
     compressão e aguenta até 3× a batida de lado.
   - Fator do piso: porcelanato 1, madeira 1,8, tapete 4,5 (quanto o piso cede e absorve).
   - **C = 16 é empírico**: a teoria pura (placa rígida sobre chão rígido) dá alturas de milímetros,
     porque ignora o piso que cede, a área de contato que cresce e a energia que vira vibração.
     C foi ajustado para 2–3 mm passarem de 50% de chance por volta de 10–15 cm e 5–6 mm por volta
     de 25–30 cm no porcelanato, no pior jeito de cair. Se aparecerem dados reais de queda, é aqui
     que se recalibra.
5. **Chance de quebrar**: Weibull na resistência (m = 7) e energia ∝ σ², então
   `P = 1 − exp(−ln2 · (E/U)^(m/2))`. O painel mostra a altura de 50% e a faixa de 10% a 90%
   (×0,58 a ×1,41). No playground cada impacto sorteia o resultado com essa chance.

## Painel "Resistência a quedas"

Para Em pé (±3°), Deitado (84°–96°) e Bocal primeiro (165°–180°), 12 giros em torno do eixo: em
cada giro vale a pior inclinação, e o número mostrado é a mediana dos giros (cair bem em cima do
bowl é possível, mas não é o caso típico). "Tombar parado" simula o bong caindo de pé, em 4
direções, e mostra a pior chance. O destaque é o menor dos três.

## Limitações conhecidas

- A água anda junto com o vidro (não escorre) e não amortece nada.
- Não há dano acumulado: cada impacto é sorteado do zero.
- Não modela vidro temperado nem bowls de outro material; o bowl conta como vidro do bong.
- Quebrar sempre estilhaça o bong inteiro (na vida real às vezes só lasca a boca ou solta o bowl).

## Playground

- Arrastar o bong (raycast no `core`): ele segue o ponteiro num plano vertical de frente para a
  câmera; "Ângulo ao soltar" inclina em torno do eixo da câmera. Soltar herda a velocidade do
  arrasto (até 3,5 m/s). Altura limitada a 4 m.
- Régua tracejada: altura do ponto mais baixo, azul / âmbar / vermelho conforme a chance, e o traço
  da altura de 50% para a pose atual.
- Estilhaços (`Estilhacos`): amostra a superfície das malhas de vidro, cacos em `InstancedMesh` por
  material (vidro de transmissão, espessura = parede), pó, gotas e poça proporcional ao volume de
  água. Consertar leva cada caco de volta à sua posição no bong em pé.
