// Confere o dist/ depois do build: o que a VPS e a CSP do domínio exigem e que nenhum teste de
// unidade enxerga. Roda no CI (`pnpm conferir`) e sai com erro na primeira lista de problemas.
//
//   VERSAO=abc1234 pnpm build && VERSAO=abc1234 pnpm conferir
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const problemas = [];
const ler = (arquivo) => readFileSync(join(dist, arquivo), "utf8");

if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/index.html não existe: rode `pnpm build` antes.");
  process.exit(1);
}

// 1. Contrato C1: o deploy.sh, o checkup e a sonda leem este JSON.
try {
  const saude = JSON.parse(ler("api/health"));
  if (saude.status !== "ok") problemas.push(`api/health: status é "${saude.status}", e não "ok"`);
  if (!saude.version) problemas.push("api/health: sem version");
  const esperada = process.env.VERSAO;
  if (esperada && saude.version !== esperada) {
    problemas.push(`api/health: version é "${saude.version}", e o build pediu "${esperada}"`);
  }
} catch (erro) {
  problemas.push(`api/health: ${erro.message}`);
}

// 2. Nada embutido no HTML: a CSP do domínio é `script-src 'self'`, e script sem `src` ou
//    `onclick=` simplesmente não rodam em produção, sem erro no servidor.
const html = ler("index.html");
const scripts = html.match(/<script\b[^>]*>/g) ?? [];
if (scripts.length === 0) problemas.push("index.html: nenhum <script> (o build mudou de formato?)");
for (const tag of scripts) {
  if (!/\ssrc=/.test(tag)) problemas.push(`index.html: script embutido: ${tag}`);
}
const manipulador = html.match(/<[^>]+\son[a-z]+\s*=/i);
if (manipulador) problemas.push(`index.html: manipulador embutido: ${manipulador[0]}`);

// 3. Nada de terceiros: script, folha de estilo e ícone saem da própria origem.
for (const [, endereco] of html.matchAll(/<(?:script|link)\b[^>]*\s(?:src|href)="([^"]+)"/g)) {
  if (!endereco.startsWith("/") || endereco.startsWith("//")) {
    problemas.push(`index.html: recurso fora da própria origem: ${endereco}`);
  }
}
for (const arquivo of readdirSync(join(dist, "assets")).filter((nome) => nome.endsWith(".css"))) {
  const externo = ler(`assets/${arquivo}`).match(/url\(\s*["']?(https?:)?\/\/[^)]+\)/);
  if (externo) problemas.push(`assets/${arquivo}: recurso externo: ${externo[0]}`);
}

// 4. Arquivo de nome fixo que o HTML e o Caddyfile da imagem citam.
for (const arquivo of ["favicon.svg"]) {
  if (!existsSync(join(dist, arquivo))) problemas.push(`${arquivo}: não está no dist/`);
}

// 5. O three.js vem do bundle, não de CDN: a CSP é `connect-src 'self'`.
for (const arquivo of readdirSync(join(dist, "assets")).filter((nome) => nome.endsWith(".js"))) {
  const cdn = ler(`assets/${arquivo}`).match(/https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com)[^"'\s]*/);
  if (cdn) problemas.push(`assets/${arquivo}: recurso de terceiros: ${cdn[0]}`);
}

if (problemas.length) {
  console.error(`dist/ reprovado (${problemas.length}):`);
  for (const problema of problemas) console.error(`  - ${problema}`);
  process.exit(1);
}
console.log(`dist/ conferido: api/health, ${scripts.length} scripts com src, nada embutido nem de terceiros.`);
