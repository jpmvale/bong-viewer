# HANDOFF

## Estado

Site estático do visualizador 3D, migrado do artefato do Claude para a VPS em 16/12/2026.
Quatro modelos no catálogo (Gosesh Prime GS301, Micro Nano, Matrix Barrel GS03, Duplo Tree
GS273) e o modo `#comparar`.

Botão **Simular tragada** (`src/fumaca.js`): partículas de fumaça e bolhas que seguem um roteiro
montado da geometria de cada modelo (bowl → downstem ou braço lateral → água/percoladores →
câmara → gelo → bocal), escura na entrada e clara na saída. Funciona nos 4 modelos e no
`#comparar`. As partículas usam material não `transparent` com alfa pré-multiplicado, para
entrarem na textura de transmissão e aparecerem por trás do vidro.

## Próximos passos

- Métricas de acesso (pulso): o site ainda não tem a tag do Umami.
- Sonda externa: não criada, pela cota do Synthetic Monitoring (mesma situação do `tokens`).

## Como verificar

```bash
curl -s https://bong-viewer.imp-software.cloud/api/health   # {"status":"ok","version":"<sha>"}
```
