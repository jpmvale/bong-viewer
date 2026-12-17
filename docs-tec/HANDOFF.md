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

## Próximos passos

- Métricas de acesso (pulso): o site ainda não tem a tag do Umami.
- Sonda externa: não criada, pela cota do Synthetic Monitoring (mesma situação do `tokens`).

## Como verificar

```bash
curl -s https://bong-viewer.imp-software.cloud/api/health   # {"status":"ok","version":"<sha>"}
```
