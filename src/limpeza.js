/* ============================================================
   LIMPEZA — álcool isopropílico e sal grosso, sacudindo.
   Referência e números: docs-tec/limpeza.md.

   Cada ponto do caminho da fumaça tem uma facilidade E (0 a 1), montada em resina.js junto com o
   campo de depósito: parede aberta da câmara perto de 0,9; canto do fundo, pinças de gelo e
   câmara abaixo de um divisor bem menos; bowl e downstem removível ~0,9 (saem e ficam de molho);
   braço lateral, percs e braços de tree entre 0,1 e 0,3, porque o sal grosso não entra em tubo
   estreito nem em fenda e o álcool quase não circula lá dentro.

   Uma rodada (~1 min sacudindo com álcool e sal, depois enxágue) tira a fração 1 − exp(−K·E)
   da resina que está ali: com K = 3, a parede da câmara perde ~93% numa rodada e um braço de
   tree perde ~20%. A sujeira fica em camadas { n tragadas, r rodadas }: o que sobra é
   n·exp(−K·r·E), e cada camada tem a sua idade de limpeza.

   A nota (0 a 10) sai da resina que sobra depois de 2 rodadas, somada sobre as películas e
   pesada pela área de vidro e pela resina que cada ponto recebe por tragada. Ver notaLimpeza().
   ============================================================ */
import * as THREE from 'three';
import { K_LIMPEZA } from './resina.js';
import { linhasExtras } from './ficha.js';

export const RODADAS_PADRAO = 2;
export const MAX_CAMADAS = 4;
const resto = (E, r) => Math.exp(-K_LIMPEZA * r * E);

/* ---------- amostras: um ponto por triângulo das películas, com peso = área × resina/tragada ---------- */
function amostras(resina) {
 const C = resina.prepara();
 const { dado, facil, parte, nx, ny, nz, min, cel } = C;
 const w = [], E = [], P = [];
 const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
 resina.filmes().forEach(([g, peso]) => {
  const pos = g.attributes.position, nor = g.attributes.normal;
  if (!pos) return;
  for (let t = 0; t + 2 < pos.count; t += 3) {
   a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); c.fromBufferAttribute(pos, t + 2);
   const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
   if (area <= 0) continue;
   n.fromBufferAttribute(nor, t).add(c.fromBufferAttribute(nor, t + 1)).add(b.fromBufferAttribute(nor, t + 2)).normalize();
   a.add(b.fromBufferAttribute(pos, t + 1)).add(c.fromBufferAttribute(pos, t + 2)).multiplyScalar(1 / 3).addScaledVector(n, cel * 1.1);
   const i = Math.floor((a.x - min.x) / cel), j = Math.floor((a.y - min.y) / cel), k = Math.floor((a.z - min.z) / cel);
   if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
   const id = i + nx * (j + ny * k), o = id * 4;
   if (dado[o + 3] < 128 || !dado[o]) continue;
   w.push(area * peso * dado[o] / 255); E.push(facil[id] / 255); P.push(parte[id]);
  }
 });
 return { w: Float64Array.from(w), E: Float32Array.from(E), P: Uint8Array.from(P), nomes: C.nomes };
}

/* resina que sobra (em "tragadas equivalentes" por ponto, somada) e por parte */
function somaResto(A, camadas) {
 const porParte = new Float64Array(A.nomes.length), totParte = new Float64Array(A.nomes.length);
 let total = 0, sobra = 0;
 for (let i = 0; i < A.w.length; i++) {
  let s = 0, t = 0;
  camadas.forEach(c => { t += c.n; s += c.n * resto(A.E[i], c.r); });
  total += A.w[i] * t; sobra += A.w[i] * s; porParte[A.P[i]] += A.w[i] * s; totParte[A.P[i]] += A.w[i] * t;
 }
 return { total, sobra, porParte, totParte };
}
/* onde a resina fica: partes que guardam pelo menos 12% da própria resina e somam pelo menos
   `corte` do que sobrou no bong (as que mais seguram primeiro) */
const ondeFica = (A, S, corte = 0.1) => [...S.porParte].map((v, i) => [A.nomes[i], v / Math.max(S.sobra, 1e-9), v / Math.max(S.totParte[i], 1e-9)])
 .filter(([, f, g]) => f >= corte && g >= 0.12).sort((x, y) => y[1] * y[2] - x[1] * x[2]).map(([nome]) => nome);

/* ---------- nota de facilidade de limpar ----------
   Campo público para a ficha comparativa: bong.limpeza (ou notaLimpeza(bong)) =
   { nota: 0–10, rotulo, saiPrimeira: fração que sai na 1ª rodada, saiPadrao: fração que sai em 2,
     rodadas95: rodadas até tirar 95% (13 = mais de 12), presa: [partes onde a resina fica] } */
const cache = new Map();
export function notaLimpeza(bong) {
 if (bong.limpeza) return bong.limpeza;
 const chave = JSON.stringify(bong.spec);
 if (cache.has(chave)) return (bong.limpeza = cache.get(chave));
 const A = bong.amostrasLimpeza || (bong.amostrasLimpeza = amostras(bong.parts.resina));
 const sai = r => { const s = somaResto(A, [{ n: 1, r }]); return 1 - s.sobra / Math.max(s.total, 1e-9); };
 let rodadas95 = 13;
 for (let r = 1; r <= 12; r++) if (sai(r) >= 0.95) { rodadas95 = r; break; }
 const s2 = somaResto(A, [{ n: 1, r: RODADAS_PADRAO }]), saiPadrao = 1 - s2.sobra / s2.total;
 // 10 = sai tudo em 2 rodadas; perde 1 ponto a cada ~4,5% que fica, e um pouco mais quando
 // precisa de muitas rodadas (resina presa em lugar que nem o sal nem o álcool alcançam)
 const nota = Math.round(THREE.MathUtils.clamp(10 - (1 - saiPadrao) * 22 - Math.max(0, rodadas95 - 3) * 0.25, 0, 10) * 10) / 10;
 const rotulo = nota >= 8.5 ? 'muito fácil' : nota >= 7 ? 'fácil' : nota >= 5.5 ? 'média' : nota >= 4 ? 'difícil' : 'muito difícil';
 const r = { nota, rotulo, saiPrimeira: sai(1), saiPadrao, rodadas95, presa: ondeFica(A, s2) };
 cache.set(chave, r);
 return (bong.limpeza = r);
}

export const notaEmCache = spec => cache.get(JSON.stringify(spec)) || null;
const nf = v => v.toFixed(1).replace('.', ',');
// linha na ficha do bong e coluna na tabela comparativa (ficha.js); o main chama renderFicha()
// de novo quando a nota termina de ser calculada
linhasExtras.push({
 chave: 'limpeza', nome: 'Facilidade de limpar', melhor: 'maior', sub: 'álcool isopropílico e sal grosso',
 valor: (id, spec) => { const L = notaEmCache(spec); return L ? `${nf(L.nota)}/10 · ${L.rotulo}` : 'calculando…'; },
 num: (id, spec) => { const L = notaEmCache(spec); return L ? L.nota : null; }
});

/* estado depois de uma limpeza: quanto saiu (fração) e onde a resina ficou */
export function balanco(bong, camadas) {
 const A = bong.amostrasLimpeza || (bong.amostrasLimpeza = amostras(bong.parts.resina));
 const s = somaResto(A, camadas);
 return { sai: s.total > 0 ? 1 - s.sobra / s.total : 1, sobra: s.sobra, total: s.total, presa: ondeFica(A, s, 0.15) };
}

/* ---------- camadas de sujeira ---------- */
export const novaSujeira = (n = 0) => ({ camadas: n ? [{ n, r: 0 }] : [], agua: n });
export function somaTragada(S, max) {
 const ult = S.camadas[S.camadas.length - 1];
 if (ult && ult.r === 0) ult.n += 1; else S.camadas.push({ n: 1, r: 0 });
 if (S.camadas.length > MAX_CAMADAS) { // junta as duas mais antigas (média das rodadas, pesada)
  const [a, b] = S.camadas.splice(0, 2);
  S.camadas.unshift({ n: a.n + b.n, r: (a.n * a.r + b.n * b.r) / (a.n + b.n) });
 }
 const tot = S.camadas.reduce((x, c) => x + c.n, 0);
 if (tot > max) S.camadas[0].n = Math.max(0, S.camadas[0].n - (tot - max));
 S.agua = Math.min(max, S.agua + 1);
}
export function somaRodada(S) {
 S.camadas.forEach(c => { c.r += 1; });
 // o que já sumiu até nos cantos mais difíceis (E ≈ 0,03) sai da conta
 S.camadas = S.camadas.filter(c => c.n * resto(0.03, c.r) > 0.05);
 S.agua = 0;
}
export const comRodada = (S, dr) => S.camadas.map(c => ({ n: c.n, r: c.r + dr }));

/* ---------- sal grosso sacudindo dentro da câmara ---------- */
const VERT_SAL = /* glsl */`
 uniform float uH, uTempo, uA;
 attribute vec3 aOutro; attribute vec4 aSorte;
 varying float vA;
 void main() {
  // cada grão pula entre dois pontos da câmara; parado, fica no fundo
  float f = 0.5 + 0.5 * sin(uTempo * (9.0 + 7.0 * aSorte.x) + aSorte.y * 40.0);
  vec3 p = mix(position, mix(aOutro, position, f), uA);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.5, (0.09 + 0.08 * aSorte.z) * uH * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z));
  vA = smoothstep(0.0, 0.15, uA);
 }`;
const FRAG_SAL = /* glsl */`
 varying float vA;
 void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  if (max(abs(q.x), abs(q.y)) > 0.8 || vA <= 0.0) discard; // grão cúbico
  gl_FragColor = vec4(vec3(0.92, 0.93, 0.95), 0.85 * vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
 }`;
export function makeSal(fx, uH) {
 const C = fx.camara, N = 260;
 const pos = new Float32Array(N * 3), outro = new Float32Array(N * 3), sorte = new Float32Array(N * 4);
 const topo = Math.min(C.y1 - 0.5, C.y0 + Math.max(4, (C.y1 - C.y0) * 0.7));
 const ponto = (y, arr, i) => {
  const r = Math.max(0.05, C.r(y) * 0.85 - 0.2), a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
  arr.set([Math.cos(a) * rr, y, Math.sin(a) * rr], i * 3);
 };
 for (let i = 0; i < N; i++) {
  const y = C.y0 + 0.3 + Math.random() * (topo - C.y0 - 0.3);
  ponto(y, pos, i);
  ponto(THREE.MathUtils.clamp(y + (Math.random() - 0.5) * 3, C.y0 + 0.2, topo), outro, i);
  sorte.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
 }
 const g = new THREE.BufferGeometry();
 g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
 g.setAttribute('aOutro', new THREE.BufferAttribute(outro, 3));
 g.setAttribute('aSorte', new THREE.BufferAttribute(sorte, 4));
 const U = { uH, uTempo: { value: 0 }, uA: { value: 0 } };
 const obj = new THREE.Points(g, new THREE.ShaderMaterial({
  uniforms: U, vertexShader: VERT_SAL, fragmentShader: FRAG_SAL,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  transparent: false, depthWrite: false
 }));
 obj.renderOrder = 3.25; obj.frustumCulled = false; obj.visible = false;
 return {
  obj,
  update(a, tempo) { U.uA.value = a; U.uTempo.value = tempo; obj.visible = a > 0.01; },
  dispose() { g.dispose(); obj.material.dispose(); }
 };
}

/* ---------- textos ---------- */
const pctTxt = f => f > 0.995 ? 'quase toda' : `${Math.round(f * 100)}%`;
const lista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
export function textoNota(L) {
 const rod = L.rodadas95 > 12 ? 'Nem 12 rodadas tiram 95%: precisa de molho longo e escova' : `${L.rodadas95} ${L.rodadas95 > 1 ? 'rodadas' : 'rodada'} para tirar 95%`;
 return { rod, presa: L.presa.length ? `Fica presa: ${lista(L.presa.slice(0, 3))}` : 'Sai por igual: não tem canto que prenda' };
}
export function textoBalanco(B, rodadas) {
 const r = rodadas === 1 ? '1 rodada' : `${rodadas} rodadas`;
 if (B.total <= 0) return `Depois de ${r}: vidro limpo.`;
 if (B.sai > 0.985) return `Depois de ${r}: saiu ${pctTxt(B.sai)} da resina, vidro praticamente limpo.`;
 return `Depois de ${r}: saiu ${pctTxt(B.sai)} da resina.${B.presa.length ? ` Ainda tem resina presa: ${lista(B.presa.slice(0, 3))}.` : ''}`;
}
