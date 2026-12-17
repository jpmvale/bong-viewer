# HANDOFF

## Estado

Site estático do visualizador 3D, migrado do artefato do Claude para a VPS em 16/12/2026.
Catálogo com 14 modelos: 4 feitos à mão (`MANUAIS` em `src/main.js`) e os 10 bongs de vidro mais
vendidos do Mercado Livre (`src/importados.js`, ver `piloto-importacao.md`). A lista de modelos fica
dividida em Pequenos (até 18 cm), Médios (18 a 30 cm) e Grandes (30 cm ou mais), uma categoria aberta
por vez. Também há o modo `#comparar` e o botão Simular tragada.

## Próximos passos

- Métricas de acesso (pulso): o site ainda não tem a tag do Umami.
- Sonda externa: não criada, pela cota do Synthetic Monitoring (mesma situação do `tokens`).

## Como verificar

```bash
curl -s https://bong-viewer.imp-software.cloud/api/health   # {"status":"ok","version":"<sha>"}
```
