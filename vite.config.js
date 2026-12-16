import { defineConfig } from "vite";

/**
 * Contrato C1 da VPS: `GET /api/health` com `{"status":"ok","version":"<sha>"}`. O site não tem
 * servidor de aplicação, então a resposta é um arquivo escrito no build com o sha do commit
 * (`VERSAO`, o mesmo valor da tag da imagem). Molde: guia-imovel.
 */
function saude() {
  return {
    name: "bong-saude",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "api/health",
        source: JSON.stringify({ status: "ok", version: process.env.VERSAO || "dev" }),
      });
    },
  };
}

export default defineConfig({
  plugins: [saude()],
  // O three.js inteiro passa de 500 KB sem gzip; é esperado neste site.
  build: { chunkSizeWarningLimit: 1200 },
  server: { port: 5190, strictPort: true },
  preview: { port: 5190, strictPort: true },
});
