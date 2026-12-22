# Piloto: importar bongs do Mercado Livre (16/12/2026)

Branch `claude/project-thread-hyye6e`. Fora do `main` de propósito: o `main` publica sozinho.

## O que foi importado

Ranking oficial "Mais vendidos" da categoria Bongs para Narguilés (`/mais-vendidos/MLB278284`),
só vidro, sem acessórios, sem acrílico e sem repetir produto:

| Posição | Modelo | Formato |
|---|---|---|
| 1º | RedFire 15 | bulbo, pinças, borracha |
| 2º | Goldie 30 | bulbo sobre pé em taça, pinças, borracha |
| 4º | Bongo 27 | bulbo sobre pé, anel no tubo, borracha |
| 5º | Sadhu Micro | micro bulbo, borracha (quase igual ao Micro Nano) |
| 6º | RedFire 29 curvo | câmara em pera sobre pé, pescoço curvo, junta 18 mm |
| 7º | RedFire 16 curvo | bulbo, pescoço curvo, pinças, borracha |
| 8º | Cubs 20 | bulbo, anel, pinças, borracha |
| 10º | Cônico 20 | beaker, pinças, junta 14 mm |
| 13º | Andurá 1103 | beaker, borda azul, pinças, junta 14 mm |
| 19º | Andurá Mini | bulbo, pescoço dobrado, braço soldado |

Ficaram de fora: 3º Micro Nano (já está no catálogo), 9º, 15º e 16º (acrílico), 11º, 12º, 14º e 18º
(acessórios) e 17º (mesmo produto do 7º).

## Processo

1. Ranking, título, atributos e descrição: lidos pelo Chrome do usuário (extensão Claude in Chrome),
   com `fetch` na própria origem do ML. Da nuvem o ML e o `mlstatic` respondem 403.
2. Fotos: abertas no mesmo Chrome e lidas pelo Claude (formato, peças, proporções).
3. Medidas: altura e espessura do anúncio; larguras por proporção contra a altura.
4. Ficha em `src/importados.js`, no mesmo formato do catálogo manual.

O gerador ganhou cinco recursos para cobrir esses formatos: pé em bulbo e beaker
(`base.pe`, formato `taca`), `base.achatado`, `tubo.aneis`, `tubo.raioCurvaCm` e `tubo.retaFinalCm`,
`junta.tipo: 'fixa'` e `colorir: ['bocal']`. Também foi corrigida a folga do downstem, que agora
conta a partir do fundo do corpo (antes era a partir do chão; só muda modelos com pé).

## Limites conhecidos

- Espessura do vidro não vem em 4 dos 10 anúncios (Goldie, Bongo, RedFire 29, e o 18 mm do RedFire 29 é só a junta).
- Larguras por proporção erram uns 10–15%.
- Formatos fora do gerador viram aproximação: a câmara em pera do RedFire 29 virou cone, o gancho do Andurá Mini virou uma curva de 80°.
- Pinças de gelo aparecem como um anel saliente, não como amassados.

## Rodada 2 (17/12/2026): mais vendidos acima de R$ 150

O ranking oficial da categoria quase não tem bong de vidro acima de R$ 150, então a fonte foi a busca
"bong vidro" na categoria Bongs para Narguilés com preço a partir de R$ 150, ordenada pelo selo de
vendidos (+1000, +100, +50, +25). Ficaram de fora: Andurá 1103, Gosesh Prime e Matrix Barrel (já no
catálogo), variações de cor do mesmo produto (Tree verde, Matrix verde), o "The Best" (mesmo produto do
Dupla Função 18) e um nail de quartzo.

| Modelo | Preço | Formato |
|---|---|---|
| Andurá 28 | R$ 155 | beaker, pinças, junta 18 mm |
| Andurá Carretel | R$ 178 | perfil em carretel, bocal curvo âmbar, braço lateral |
| Boss 32 | R$ 399 | câmara, honeycomb + tree 8 braços, vidro 6 mm |
| Matrix Azul 22 | R$ 225 | câmara, matrix no fundo, pescoço curvo |
| Tree Azul 28 | R$ 249 | beaker, tree 6 braços no tubo |
| Ovni 26 | R$ 259 | perfil beaker + câmara, percolador ovni, cúpula |
| Dupla Função 18 | R$ 199 | perfil em sino, matrix, pescoço curvo |
| Coração 21 | R$ 223 | coração extrudado sobre pé, rosa |
| Dupla Função 15 | R$ 199 | perfil em sino, pescoço curvo |
| Recycler 20 | R$ 159 | bulbo sobre pé, tubo inline (circuito simplificado) |

Recursos novos no gerador: `base.formato: 'perfil'` (contorno livre suavizado) e `'coracao'`
(extrusão; único formato que não é de revolução), `base.corteCorCm`, percs `honeycomb`, `ovni` e
`cupula`, `junta.ramal` e `junta.fendas`, `colorir` com `perc`, `corpo` e `fundo`.

Limites desta rodada (corrigidos na Rodada 3, salvo a profundidade do coração): o recycler perdeu o laço de retorno; as bolinhas decorativas do Dupla Função 15
ficaram de fora; a profundidade do coração é chute; no Carretel o anúncio dá base de 7 cm e a foto, 5,4 cm.

## Rodada 3 (22/12/2026): modelos refeitos

Dez modelos comparados de novo com todas as fotos dos anúncios e refeitos. Medidas por proporção na foto
principal, contra a altura do anúncio. Campos novos:

- `base.furoCm` (furo de frente a fundo no bulbo), `base.transicaoCm`, `base.raioCantoCm`.
- `base.pe`: formato `sino`, `discoCm` (espessura do disco), `hasteCm`, `ateCm` (altura onde a haste termina).
- `bocal.formato: 'disco'` e `bocal.anelCm`.
- `junta`: `suave` (braço curvo), `dobraCm`, `copo` (braço reto fechado embaixo), `inline`, `flanges`, `bolha`,
  `boca` (posição do encaixe), `encaixeCm`, `polida`. O campo `ramal` saiu.
- `bowl.tipo`: `funil` ou `xicara`; `bowl.corAlca`.
- percs: matrix com `grade` [fileiras, colunas] e `pesCm`; tree com `cupulaAlturaCm` e `hasteCm`; honeycomb com
  `espessuraCm` e `fundido`.
- `corOpaca`, `bolinhas` [x, y, z, raio] e `mandala` (desenho no fundo).

Continua fora: logotipos impressos e a profundidade real do Coração, que nenhuma foto mostra bem.
