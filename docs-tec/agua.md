# Água viva: superfície, bolhas e respingos

Código em `src/agua.js`, com as entradas de ar montadas em `route()` de `src/fumaca.js`.

## Por que a água antiga parecia parada

O corpo do bong é vidro com transmissão. O three.js mostra atrás dele só a lista opaca e as **faces
de trás** do que tem transmissão. O tampo da água visto de cima é face da frente, então nunca
aparecia: só se via o cilindro, sempre igual. Tudo o que se mexe agora fica na lista opaca (o truque
da fumaça: material não `transparent` com `CustomBlending` pré-multiplicado).

## Partes

- **Ondas** (`makeOndas`): campo de alturas 40 × 40 por corpo d'água (base e percoladores), equação da
  onda a 240 passos por segundo, borda que reflete. Uma textura só por bong, um ladrilho por corpo; o
  atributo `aAgua` diz a qual corpo o vértice pertence e quanto ele acompanha o tampo. Em repouso o
  campo dorme e `parts.agua.vivo` fica falso, para o desenho sob demanda parar.
- **Nível**: ar dentro da água ocupa lugar. A fração de ar sai da vazão pela área, e a água sobe.
- **Balanço**: a superfície procura ficar perpendicular à gravidade sentida pelo bong. Vale na
  limpeza (sacudindo) e no teste de queda (inclinado, a água continua na horizontal).
- **Superfície**: Fresnel, reflexo de `scene.environment`, menisco e reflexão total vista por baixo.
  O material do volume desliga a refração onde o olhar entra pela superfície; sem isso o tampo
  aparece uma segunda vez, encolhido.
- **Bolhas**: quadrados com a normal de um elipsoide por pixel. O tamanho é o da ficha
  (Davidson–Schüler, `diamBolha`), com teto de 1,5 cm, e a subida tem 55% da velocidade real. Viram
  cúpulas de espuma, empurram umas às outras, estouram, fazem onda e soltam gotas que escorrem no
  vidro. Água suja segura a espuma por mais tempo.
- **Fumaça**: some ao entrar na água (vai dentro da bolha, que fica leitosa) e volta na superfície.
- Bongs de braço lateral sem percolador ligado e percoladores acima de um downstem não borbulhavam;
  agora toda passagem pela água listada na ficha tem bolhas. No Recycler elas correm por `fx.inline`.

`parts.agua` expõe `borbulho` (0 a 1) e `estouros` (raios em cm das bolhas que estouraram no quadro),
para o som.

## Cuidados

- `aguaMat` é um por bong e pode vestir malha sem `aAgua` (o cilindro do Recycler): ela fica parada.
- No coração a seção é uma elipse: `uAchata` guarda a proporção entre os dois eixos.
- Malha nova na lista opaca precisa de `userData.semAR = true` para não ir para o AR.
