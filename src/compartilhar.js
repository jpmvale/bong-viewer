/* ============================================================
   LINK COMPARTILHÁVEL — o estado da cena mora no hash, depois de um "?":

     #<id>?c=px,py,pz,tx,ty,tz&n=40&x=agmi
     #comparar?s=id1,id2,id3&c=...
     #queda/<id>?p=madeira&a=90

   c  câmera (posição e alvo, em cm, 1 casa)    n  tragadas desde a última limpeza
   x  o que está ligado no painel (letras de EXIBIR abaixo; ausente = padrão do modelo)
   s  modelos no Comparar                       p  piso do teste de queda   a  ângulo ao soltar
   e  cenário (estudio, sala, dia, neon)
   ar=1  pede para destacar o botão de AR (link aberto pelo QR code no celular)

   A parte antes do "?" continua sendo a rota de sempre, então links antigos seguem valendo.
   ============================================================ */

export const EXIBIR = { a: 't-water', g: 't-ice', m: 't-dims', i: 't-ref', h: 't-mao', r: 't-spin' };

/* separa a rota (#id, #comparar, #queda/id) dos parâmetros do estado */
export function lerHash(hash = location.hash) {
 const bruto = hash.replace(/^#/, '');
 const q = bruto.indexOf('?');
 const rota = decodeURIComponent(q < 0 ? bruto : bruto.slice(0, q));
 const params = q < 0 ? null : Object.fromEntries(new URLSearchParams(bruto.slice(q + 1)));
 return { rota, params };
}

const num = v => String(Math.round(v * 10) / 10);

/* estado → URL completa */
export function montarLink({ rota, camera, alvo, tragadas, ligados, selecionados, piso, angulo, cenario, ar }) {
 const p = new URLSearchParams();
 if (selecionados && selecionados.length) p.set('s', selecionados.join(','));
 if (camera && alvo) p.set('c', [camera.x, camera.y, camera.z, alvo.x, alvo.y, alvo.z].map(num).join(','));
 if (tragadas) p.set('n', String(tragadas));
 if (ligados) p.set('x', Object.entries(EXIBIR).filter(([, id]) => ligados[id]).map(([k]) => k).join('') || '-');
 if (cenario) p.set('e', cenario);
 if (piso) p.set('p', piso);
 if (angulo) p.set('a', String(angulo));
 if (ar) p.set('ar', '1');
 const u = new URL(location.href);
 u.hash = encodeURIComponent(rota).replace(/%2F/g, '/') + '?' + p.toString().replace(/%2C/g, ',');
 return u.toString();
}

/* parâmetros → valores prontos para aplicar (só o que veio e é válido) */
export function interpretar(params) {
 if (!params) return {};
 const out = {};
 if (params.c) {
  const v = params.c.split(',').map(Number);
  if (v.length === 6 && v.every(Number.isFinite)) out.camera = { p: v.slice(0, 3), t: v.slice(3) };
 }
 if (params.n != null) { const n = parseInt(params.n, 10); if (Number.isFinite(n) && n >= 0) out.tragadas = n; }
 if (params.x != null) out.ligados = Object.fromEntries(Object.entries(EXIBIR).map(([k, id]) => [id, params.x.includes(k)]));
 if (params.s) out.selecionados = params.s.split(',').filter(Boolean);
 if (params.e) out.cenario = params.e;
 if (params.p) out.piso = params.p;
 if (params.a != null) { const a = parseInt(params.a, 10); if (Number.isFinite(a)) out.angulo = Math.max(0, Math.min(180, a)); }
 if (params.ar) out.ar = true;
 return out;
}

/* entrega o link: menu de compartilhar do celular, senão área de transferência */
export async function entregarLink(url, titulo) {
 const toque = matchMedia('(pointer: coarse)').matches;
 if (toque && navigator.share) {
  try { await navigator.share({ title: titulo, url }); return 'compartilhado'; }
  catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
 }
 try { await navigator.clipboard.writeText(url); return 'copiado'; }
 catch { return 'falhou'; }
}
