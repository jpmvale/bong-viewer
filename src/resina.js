/* ============================================================
   RESINA — a sujeira que cada tragada deixa no vidro e na água.
   Referências visuais e números: docs-tec/referencia-sujeira.md.

   1. Campo de depósito: uma textura 3D em volta do bong (em cm), montada a partir da
      geometria (makeBong preenche fx.camara, fx.cadeias e fx.aguas). Quatro canais:
        R  quanto de resina gruda ali por tragada (bowl 1, downstem 0,8, perc 0,7, câmara 0,11 logo acima da água → 0,025 no topo)
        G  progresso no trajeto da fumaça (bowl 0 → bocal 1): quando a resina chega e, perto de 0, carvão
        B  altura em relação à água logo abaixo (±4 cm; 0,5 é a linha d'água)
        A  1 no caminho da fumaça, 0 fora. R e G vêm multiplicados por A, para a interpolação perto
           da parede não criar listras: o shader divide de volta.
      O caminho é a câmara (torno, raio interno por altura) mais "cadeias" de cápsulas:
      bowl, downstem ou braço lateral, percoladores e pescoço curvo.
   2. Película: cópia das superfícies do vidro, colada nelas, com um shader que lê o campo um
      pouco para dentro da cavidade (a face de fora nunca suja) e desenha o filme pela espessura
      (palha → mel → âmbar → chá → café → piche), escorridos, respingos com borda escura acima
      da água, anel e halo na linha d'água, carvão e cinza no bowl e sedimento no fundo.
      A resina é um verniz âmbar: absorve por canal e espalha pouca luz. Cada camada é desenhada
      em duas passadas, uma que multiplica o que está atrás pela transmitância e outra que soma a
      luz espalhada e o brilho molhado. Como a fumaça, fica na lista opaca: entra na textura de
      transmissão e é vista através do vidro. A mistura depende da ordem, então as camadas vão de
      trás para a frente: parede do fundo da câmara → face de fora das peças internas, metade de
      trás → face de dentro, trás → face de dentro, frente → face de fora, frente → fumaça →
      parede da frente da câmara.
   3. Vidro sujo (vidroSujo): a face coberta de resina perde o reflexo (resina e vidro têm quase o
      mesmo índice); sem isso o reflexo do ambiente cobre o downstem escuro com um véu cinza.
   Limpeza (álcool e sal, src/limpeza.js): o campo ganha uma segunda textura, a facilidade E
      (0 a 1) de cada ponto largar a resina numa rodada de sacudir. A sujeira vem em camadas
      { n tragadas, r rodadas de limpeza } e o que sobra em cada ponto é n·exp(−K·r·E).
   4. Água: absorção de Beer–Lambert por canal (o azul some primeiro, depois o verde), luz
      espalhada pela resina em suspensão (amarela, depois marrom) e turbidez no fim; cinza e carvão em suspensão e uma película com espuma na superfície.
   ============================================================ */
import * as THREE from 'three';
import { GLSL_ALTURA } from './agua.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const clamp = THREE.MathUtils.clamp;
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const FAIXA = 8;                  // cm acima e abaixo da linha d'água guardados no canal B
export const FIM_DEPOSITO = 7;    // s: a resina da tragada termina de assentar no bocal
export const MAX_TRAGADAS = 150;

/* ---------- campo de depósito ---------- */
function campo(fx, box) {
 const pad = 0.8;
 const min = box.min.clone().subScalar(pad);
 const ext = box.max.clone().addScalar(pad).sub(min);
 const cel = clamp(Math.max(ext.x, ext.y, ext.z) / 128, 0.05, 0.3);
 const nx = Math.ceil(ext.x / cel), ny = Math.ceil(ext.y / cel), nz = Math.ceil(ext.z / cel);
 const dado = new Uint8Array(nx * ny * nz * 4), dono = new Uint8Array(nx * ny * nz);
 // limpeza: facilidade (0–255) e de qual parte é cada ponto (índice em nomes)
 const facil = new Uint8Array(nx * ny * nz), parte = new Uint8Array(nx * ny * nz), nomes = ['câmara', 'canto do fundo', 'pinças de gelo', 'câmara de baixo'];
 const yDiv = fx.divisores && fx.divisores.length ? Math.min(...fx.divisores) : null;
 const C = fx.camara, mC = Math.min(cel, fx.w * 0.5);
 const aguas = fx.aguas.filter(a => a.y1 > a.y0 + 0.05).sort((a, b) => a.y0 - b.y0);
 const gy = fx.geloY;
 // resina seca na câmara (respingos e anel ficam por conta do shader). A fumaça sai da água quente
 // e carregada e vai esfriando e se diluindo: o grosso fica logo acima da água e a parte de cima
 // fica bem mais limpa (como num bong de verdade depois de muito uso)
 const yAgua = aguas.length ? aguas[0].y1 : C.y0, vao = Math.max(1, C.y1 - yAgua);
 const Rc = (y, h) => 0.025
  + 0.055 * (1 - clamp((y - yAgua) / vao, 0, 1)) ** 1.5                     // cai com a altura
  + (h != null ? 0.03 * Math.exp(-h / 2.5) : 0)                             // logo acima da água
  + (gy != null ? 0.08 * Math.exp(-(((y - gy) / 1.3) ** 2)) : 0)          // pinças de gelo: frio condensa
  + (fx.neck ? 0 : 0.07 * Math.exp(-(((y - (fx.H - 0.8)) / 0.45) ** 2)));  // anel dentro do bocal
 const uC = y => 0.3 + 0.62 * clamp((y - C.y0) / Math.max(1, C.y1 - C.y0), 0, 1);
 const at = (i, j, k) => i + nx * (j + ny * k);
 const b8 = v => Math.round(clamp(v, 0, 1) * 255);

 for (let j = 0; j < ny; j++) {
  const y = min.y + (j + 0.5) * cel;
  let h = null; // altura acima da água logo abaixo (negativa: submerso)
  for (const a of aguas) if (y >= a.y0 - 0.3) h = y - a.y1;
  const B = h == null || h > FAIXA ? 255 : b8(0.5 + h / (2 * FAIXA));
  const naCamara = y >= C.y0 - mC && y <= C.y1 + mC;
  const rI = C.r(clamp(y, C.y0, C.y1));
  const zMeia = C.zMeia && y < C.yCoracao ? C.zMeia : null;
  const R = b8(h != null && h < 0 ? 0 : Rc(y, h)), G = b8(uC(y));
  // câmara: o sal bate fácil na parede aberta; perde força no canto do fundo, entre as pinças de
  // gelo, abaixo de um divisor (só entra pela junta) e em câmara estreita
  const gelo = gy != null ? Math.exp(-(((y - gy) / 1.1) ** 2)) : 0, baixo = yDiv != null && y < yDiv;
  const eY = 0.88 * (1 - 0.5 * gelo) * (baixo ? 0.6 : 1) * (0.55 + 0.45 * suave(0.6, 2, rI)) * (zMeia != null ? 0.8 : 1);
  const fundo = Math.exp(-(((y - C.y0) / 1.2) ** 2));
  for (let k = 0; k < nz; k++) {
   const z = min.z + (k + 0.5) * cel;
   for (let i = 0; i < nx; i++) {
    const x = min.x + (i + 0.5) * cel;
    const d = zMeia != null ? Math.max(Math.abs(x) - rI, Math.abs(z) - zMeia) : Math.hypot(x, z) - rI;
    const id = at(i, j, k), o = id * 4;
    dado[o + 2] = d < 1.2 ? B : 255; // a água vale um pouco além da parede, para a interpolação
    if (naCamara && d < mC) {
     dado[o] = R; dado[o + 1] = G; dado[o + 3] = 255; dono[id] = 1;
     const canto = fundo * Math.exp(-((Math.max(0, -d) / 0.8) ** 2));
     facil[id] = b8(eY * (1 - 0.55 * canto));
     parte[id] = canto > 0.5 ? 1 : gelo > 0.5 ? 2 : baixo ? 3 : 0;
    }
   }
  }
 }

 // cadeias de cápsulas (as de exclusão por último: hastes fechadas, sem fumaça dentro)
 const ab = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Vector3();
 const cads = fx.cadeias.slice().sort((a, b) => (a.excl ? 1 : 0) - (b.excl ? 1 : 0));
 for (const c of cads) {
  let pc = nomes.indexOf(c.nome || 'câmara');
  if (pc < 0) pc = nomes.push(c.nome) - 1;
  const P = c.pts, m = Math.min(cel, (c.parede ?? 0.15) * 0.5), nseg = Math.max(1, P.length - 1);
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  P.forEach(n => { lo.min(tmp.copy(n.p).subScalar(n.r + m)); hi.max(tmp.copy(n.p).addScalar(n.r + m)); });
  const r0 = v => Math.max(0, Math.floor(v)), i0 = r0((lo.x - min.x) / cel), j0 = r0((lo.y - min.y) / cel), k0 = r0((lo.z - min.z) / cel);
  const i1 = Math.min(nx - 1, Math.ceil((hi.x - min.x) / cel)), j1 = Math.min(ny - 1, Math.ceil((hi.y - min.y) / cel)), k1 = Math.min(nz - 1, Math.ceil((hi.z - min.z) / cel));
  for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
   q.set(min.x + (i + 0.5) * cel, min.y + (j + 0.5) * cel, min.z + (k + 0.5) * cel);
   let best = Infinity, bs = 0, bt = 0;
   for (let s = 0; s < nseg; s++) {
    const A = P[s], B = P[Math.min(s + 1, P.length - 1)];
    ab.subVectors(B.p, A.p);
    const L2 = ab.lengthSq(), t = L2 > 1e-9 ? clamp(tmp.subVectors(q, A.p).dot(ab) / L2, 0, 1) : 0;
    const dd = tmp.copy(A.p).addScaledVector(ab, t).distanceTo(q) - (A.r + (B.r - A.r) * t);
    if (dd < best) { best = dd; bs = s; bt = t; }
   }
   if (best >= m) continue;
   const id = at(i, j, k), o = id * 4;
   if (c.excl) { dado[o] = dado[o + 1] = dado[o + 3] = 0; dono[id] = 3; continue; }
   const A = P[bs], B = P[Math.min(bs + 1, P.length - 1)], mix = (u, v) => u + (v - u) * bt;
   const R = b8(mix(A.R, B.R)), U = b8(mix(A.u, B.u));
   // tubo estreito: o sal grosso não entra e o álcool quase não circula
   const E = b8((c.E ?? 0.5) * (0.3 + 0.7 * suave(0.12, 0.8, mix(A.r, B.r))));
   if (dono[id] === 2) { dado[o] = Math.max(dado[o], R); dado[o + 1] = Math.min(dado[o + 1], U); if (E < facil[id]) { facil[id] = E; parte[id] = pc; } }
   else { dado[o] = R; dado[o + 1] = U; dado[o + 3] = 255; dono[id] = 2; facil[id] = E; parte[id] = pc; }
  }
 }

 const tex = new THREE.Data3DTexture(dado, nx, ny, nz);
 tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
 tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
 const texF = new THREE.Data3DTexture(facil, nx, ny, nz);
 texF.format = THREE.RedFormat; texF.type = THREE.UnsignedByteType;
 texF.minFilter = texF.magFilter = THREE.LinearFilter; texF.unpackAlignment = 1; texF.needsUpdate = true;
 return { tex, texF, min, tam: new THREE.Vector3(nx * cel, ny * cel, nz * cel), cel, nx, ny, nz, dado, facil, parte, nomes };
}

/* ---------- geometria da película ---------- */
function soPosNormal(g) {
 Object.keys(g.attributes).forEach(k => { if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); });
 g.morphAttributes = {};
 return g.index ? g.toNonIndexed() : g;
}
function inverte(g) { // normais e ordem dos triângulos viradas para o outro lado (geometria sem índice)
 const p = g.attributes.position.array, n = g.attributes.normal.array;
 for (let i = 0; i < n.length; i++) n[i] = -n[i];
 for (let t = 0; t < p.length; t += 9) for (const a of [p, n]) for (let c = 0; c < 3; c++) {
  const x = a[t + 3 + c]; a[t + 3 + c] = a[t + 6 + c]; a[t + 6 + c] = x;
 }
}
function desloca(g, d) { const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) p[i] += n[i] * d; }

/* película da parede interna do corpo (torno do perfil interno, normais para dentro) */
export function filmeTorno(pts, seg, rotY = 0) {
 const g = soPosNormal(new THREE.LatheGeometry(pts, seg));
 if (rotY) g.rotateY(rotY);
 inverte(g); desloca(g, 0.012);
 return g;
}

/* separa os triângulos de uma geometria sem índice conforme o teste (centro, normal) */
function separa(g, teste) {
 const p = g.attributes.position.array, n = g.attributes.normal.array, a = [], b = [];
 const c = new THREE.Vector3(), nn = new THREE.Vector3();
 for (let t = 0; t < p.length; t += 9) {
  c.set((p[t] + p[t + 3] + p[t + 6]) / 3, (p[t + 1] + p[t + 4] + p[t + 7]) / 3, (p[t + 2] + p[t + 5] + p[t + 8]) / 3);
  nn.set(n[t] + n[t + 3] + n[t + 6], n[t + 1] + n[t + 4] + n[t + 7], n[t + 2] + n[t + 5] + n[t + 8]).normalize();
  (teste(c, nn) ? a : b).push(t);
 }
 const copia = ts => {
  const pp = new Float32Array(ts.length * 9), np = new Float32Array(ts.length * 9);
  ts.forEach((t, i) => { pp.set(p.subarray(t, t + 9), i * 9); np.set(n.subarray(t, t + 9), i * 9); });
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pp, 3)); r.setAttribute('normal', new THREE.BufferAttribute(np, 3));
  return r;
 };
 return [copia(a), copia(b)];
}

/* películas das peças: [face de dentro (a fumaça passa ali), face de fora] */
function geometriaFilme(core, group) {
 group.updateMatrixWorld(true);
 const inv = group.matrixWorld.clone().invert(), m = new THREE.Matrix4(), dentro = [], fora = [];
 core.traverse(o => {
  if (!o.isMesh || !o.material.userData.vidro || o.userData.semFilme) return;
  let g = soPosNormal(o.geometry.clone());
  const prm = o.geometry.parameters || {};
  // tubo de uma face só (pescoço curvo, braço) e cúpula aberta: a película vai por dentro
  const fino = o.geometry.type === 'TubeGeometry' || (o.geometry.type === 'SphereGeometry' && prm.thetaLength < Math.PI - 0.01);
  let partes;
  if (fino || o.userData.paredeIn) { inverte(g); partes = [g, null]; }
  else if (o.geometry.type === 'LatheGeometry') // no torno, a face de dentro olha para o eixo da peça
   partes = separa(g, (c, n) => { const r = Math.hypot(c.x, c.z); return r > 1e-3 && (n.x * c.x + n.z * c.z) / r < -0.3; });
  else partes = [null, g];
  partes.forEach((q, i) => {
   if (!q || !q.attributes.position.count) return;
   q.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
   desloca(q, o.userData.paredeIn || 0.012);
   (i ? fora : dentro).push(q);
  });
 });
 const junta = l => l.length ? mergeGeometries(l) : new THREE.BufferGeometry();
 return [junta(dentro), junta(fora)];
}

/* ---------- shaders ---------- */
// sujeira em até 4 camadas { n tragadas, r rodadas de limpeza }: sobra n·exp(−K·r·E) (ver limpeza.js)
export const K_LIMPEZA = 3;
const CAMADAS = /* glsl */`
 uniform sampler3D uFac; uniform vec4 uCam; uniform vec4 uRod;
 float nEf(float E) { return dot(uCam, exp(-${K_LIMPEZA.toFixed(1)} * uRod * E)); }
`;
const RUIDO = /* glsl */`
 float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
 float vruido(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
 }
 float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vruido(p); p = p * 2.03 + 1.7; a *= 0.5; } return s / 0.9375; }
 void junta(inout vec3 c, inout float a, vec3 c2, float a2) { // c2 por cima de c
  float A = a2 + a * (1.0 - a2); c = (c2 * a2 + c * a * (1.0 - a2)) / max(A, 1e-4); a = A;
 }
 // camada opaca (carvão, cinza, sedimento) por cima da película: tapa o que está atrás
 void cobre(inout vec3 Tr, inout vec3 S, vec3 c, float a) { Tr *= 1.0 - a; S = S * (1.0 - a) + c * a; }
 const vec3 ABSORVE = vec3(1.25, 2.3, 4.4);
 // cores em RGB linear (paleta da referência: docs-tec/referencia-sujeira.md)
 const vec3 VEU = vec3(0.66, 0.54, 0.27), MEL = vec3(0.672, 0.445, 0.125), AMBAR = vec3(0.392, 0.162, 0.0137),
  CHA = vec3(0.156, 0.0545, 0.0097), CAFE = vec3(0.0423, 0.016, 0.0044), PICHE = vec3(0.0075, 0.0037, 0.0018),
  CARVAO = vec3(0.0116, 0.0097, 0.0075), CINZA = vec3(0.485, 0.462, 0.418), CINZA_E = vec3(0.156, 0.144, 0.127),
  SED = vec3(0.0953, 0.0685, 0.0423), CAL = vec3(0.79, 0.768, 0.70), ESPUMA = vec3(0.807, 0.716, 0.527);
`;

const VERT = /* glsl */`
 varying vec3 vP; varying vec3 vN; varying vec3 vW;
 void main() {
  vP = position; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
 }`;

/* a película da superfície acompanha as ondas (agua.js) */
const VERT_SUPERFICIE = /* glsl */`
 attribute vec4 aAgua; varying vec3 vP; varying vec3 vN; varying vec3 vW;
 ${GLSL_ALTURA}
 void main() {
  vP = position; vN = normal;
  vec4 w = modelMatrix * vec4(position + vec3(0.0, altura(position.xz, aAgua.w), 0.0), 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
 }`;

const FRAG_FILME = /* glsl */`
 uniform sampler3D uDep; uniform vec3 uMin; uniform vec3 uTam;
 uniform float uDelta, uN, uT, uLimpa, uPiso, uEsc;
 ${CAMADAS}
 varying vec3 vP; varying vec3 vN; varying vec3 vW;
 ${RUIDO}
 // respingo seco: disco com borda mais escura (efeito "anel de café"); dens = fração de gotas já caídas
 float gota(vec3 p, float dens) {
  vec3 c = floor(p); float g = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
   vec3 q = c + vec3(float(x), float(y), float(z));
   float sorte = hash(q + 3.7);
   if (sorte > dens) continue;
   vec3 o = q + 0.2 + 0.6 * vec3(hash(q), hash(q + 11.3), hash(q + 23.9));
   float d = length(p - o) / (0.2 + 0.3 * hash(q + 7.1));
   if (d < 1.0) g = max(g, 0.3 + 0.9 * smoothstep(0.55, 0.9, d) * (1.0 - smoothstep(0.9, 1.0, d)) + 0.35 * (1.0 - sorte / dens));
  }
  return g;
 }
 // pinta pequena, sem vizinhos: o centro fica longe da borda da célula
 float pinta(vec3 p, float dens) {
  vec3 c = floor(p);
  if (hash(c + 5.3) > dens) return 0.0;
  vec3 o = c + 0.32 + 0.36 * vec3(hash(c + 1.7), hash(c + 9.1), hash(c + 4.4));
  return 1.0 - smoothstep(0.55, 1.0, length(p - o) / (0.1 + 0.18 * hash(c + 2.2)));
 }
 void main() {
  vec3 n = normalize(vN);
  vec3 qd = (vP + n * uDelta - uMin) / uTam;
  vec4 d = texture(uDep, qd);
  float dentro = smoothstep(0.15, 0.6, d.a);
  if (dentro <= 0.0) discard;
  float R = d.r / d.a, u = d.g / d.a;
  // a resina desta tragada chega junto com a fumaça: bowl primeiro, bocal por último
  float chega = 0.2 + u * 4.0;
  float inc = uT < 0.0 ? 0.0 : smoothstep(chega, chega + 2.4, uT);
  // limpeza: uma frente que desce lavando o vidro
  float N = (nEf(texture(uFac, qd).r) + inc) * smoothstep(-1.0, 1.0, uLimpa - vP.y + (vruido(vP * 1.1) - 0.5) * 2.4);
  if (N < 0.003) discard;
  float hw = (d.b - 0.5) * ${(2 * FAIXA).toFixed(1)};
  bool agua = d.b < 0.995;
  vec3 P = vP / uEsc;
  float pat = fbm(P * 0.75 + 4.1);
  // filme de resina, irregular
  float T = R * N * 0.07 * mix(0.35, 1.65, pat);
  #ifdef FORA
   T *= 0.5; // face de fora das peças internas: a fumaça passa por dentro delas
  #endif
  // escorridos: listras verticais nas paredes em pé, depois de umas tragadas
  float empe = 1.0 - smoothstep(0.45, 0.85, abs(n.y));
  float lista = vruido(vec3(P.x * 7.0, P.y * 0.3, P.z * 7.0) + 9.0) * smoothstep(0.35, 0.75, vruido(P * 0.6 + 21.0));
  T += smoothstep(0.55, 0.8, lista) * empe * R * N * 0.045 * smoothstep(6.0, 35.0, N);
  // pintinhas esparsas em toda a câmara (o cano de cima também ganha algumas), cor de mel/âmbar
  float dF = clamp(N / 260.0, 0.0, 0.32) * step(0.005, R);
  if (dF > 0.002 && R < 0.5) T += pinta(vP / (0.3 * uEsc), dF) * (0.35 + 0.004 * N);
  if (agua) {
   // respingos das bolhas estourando: manchas escuras, grandes e coladas perto da água, menores e
   // mais raras subindo (na foto de referência, meses de uso: a faixa vai da água até a junta)
   if (hw > -0.1 && hw < 7.9) {
    float zona = exp(-max(hw, 0.0) / (3.2 * uEsc * uEsc)); // bong pequeno: a faixa encolhe junto
    float dG = clamp(zona * N / 30.0, 0.0, 0.8), dP = clamp(zona * N / 18.0, 0.0, 0.85);
    if (dG > 0.003) T += gota(vP / (0.55 * uEsc) + 17.0, dG) * (0.4 + 0.035 * N) * (0.3 + 0.7 * zona);
    if (dP > 0.003) T += gota(vP / (0.22 * uEsc), dP) * (0.25 + 0.025 * N) * (0.3 + 0.7 * zona);
   }
   // anel na linha d'água e, com muito uso, uma segunda "linha de maré"
   T += (exp(-pow((hw - 0.06) / 0.13, 2.0)) * mix(0.6, 1.4, pat)
     + 0.4 * exp(-pow((hw - 0.34) / 0.1, 2.0)) * smoothstep(20.0, 70.0, N) * pat) * N * 0.04;
   if (hw < 0.0) T += N * 0.006 * mix(0.4, 1.3, pat); // véu sob a água
  }
  // a película absorve por canal (Beer–Lambert: o azul some primeiro, por isso amarela e depois
  // escurece) e espalha pouca luz; o que está atrás aparece tingido, não coberto
  vec3 Tr = exp(-T * (0.25 + 0.75 * smoothstep(0.3, 1.5, T)) * ABSORVE); // véu fino é bege claro, quase não filtra
  float cob = 1.0 - dot(Tr, vec3(0.3, 0.45, 0.25));
  vec3 alb = mix(VEU, MEL, smoothstep(0.1, 0.38, T));
  alb = mix(alb, AMBAR, smoothstep(0.38, 0.85, T));
  alb = mix(alb, CHA, smoothstep(0.85, 1.45, T));
  alb = mix(alb, CAFE, smoothstep(1.45, 2.5, T));
  alb = mix(alb, PICHE, smoothstep(2.5, 4.2, T));
  vec3 S = alb * cob * mix(0.12, 0.3, smoothstep(0.3, 1.5, T)); // resina fina é verniz claro: tinge mais do que espalha
  float brilho = smoothstep(1.2, 3.2, T);
  float fogo = 1.0 - smoothstep(0.004, 0.03, u); // bowl: carvão fosco com cinza clara por cima
  if (fogo > 0.01) {
   cobre(Tr, S, CARVAO, fogo * smoothstep(0.0, 2.0, N) * mix(0.7, 1.0, pat) * 0.93);
   float cz = smoothstep(0.66, 0.8, vruido(P * 11.0 + 2.0)) * fogo * smoothstep(0.5, 5.0, N);
   cobre(Tr, S, mix(CINZA_E, CINZA, vruido(P * 26.0)), cz * 0.85);
   brilho *= 1.0 - fogo;
  }
  if (agua) {
   if (hw < 0.0 && n.y > 0.45 && vP.y < uPiso + 0.7) { // sedimento no fundo
    float sd = smoothstep(0.62, 0.8, vruido(P * 13.0)) * smoothstep(2.0, 45.0, N) + 0.35 * smoothstep(10.0, 80.0, N) * pat;
    cobre(Tr, S, SED, clamp(sd, 0.0, 0.85));
   }
   cobre(Tr, S, CAL, exp(-pow((hw - 0.52) / 0.16, 2.0)) * smoothstep(15.0, 80.0, N) * 0.28 * pat); // halo de calcário
  }
  Tr = mix(vec3(1.0), Tr, dentro); S *= dentro;
  #ifdef MULTIPLICA
   if (min(Tr.r, min(Tr.g, Tr.b)) > 0.997) discard;
   gl_FragColor = linearToOutputTexel(vec4(Tr, 1.0));
  #else
   // luz: a face da resina que dá para o ar espalha luz e brilha molhada; vista por trás, através
   // do vidro (parede da frente da câmara, metade de trás de um tubo), ela quase só tinge
   vec3 V = normalize(cameraPosition - vW), L = normalize(vec3(30.0, 50.0, 25.0));
   float deFrente = dot(n, V) > 0.0 ? 1.0 : 0.3;
   vec3 col = S * (0.46 + 0.6 * abs(dot(n, L))) * deFrente;
   col += vec3(0.9) * pow(max(dot(n, normalize(L + V)), 0.0), 80.0) * brilho * 0.3 * dentro;
   if (max(col.r, max(col.g, col.b)) < 0.002) discard;
   gl_FragColor = vec4(col, 1.0);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  #endif
 }`;

/* superfície da água: película oleosa, espuma encostada no vidro e pontos boiando */
const FRAG_SUPERFICIE = /* glsl */`
 uniform float uN, uEspuma, uTempo, uEsc, uR, uLimpo;
 varying vec3 vP; varying vec3 vN; varying vec3 vW;
 ${RUIDO}
 float bolhas(vec2 p, float dens) {
  vec2 c = floor(p); float b = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
   vec2 q = c + vec2(float(x), float(y));
   vec3 h = vec3(hash(vec3(q, 1.0)), hash(vec3(q, 7.0)), hash(vec3(q, 13.0)));
   if (h.z > dens) continue;
   vec2 o = q + 0.2 + 0.6 * h.xy;
   float r = 0.22 + 0.3 * hash(vec3(q, 21.0)), d = length(p - o) / r;
   if (d < 1.0) {
    vec2 s = (p - o) / r - vec2(-0.35, 0.35);
    b = max(b, 0.18 + 0.75 * smoothstep(0.65, 0.92, d) * (1.0 - smoothstep(0.92, 1.0, d)) + 0.8 * exp(-dot(s, s) * 30.0));
   }
  }
  return b;
 }
 void main() {
  vec2 q = vP.xz;
  float rr = length(q) / uR, N = uN * uLimpo;
  float m = fbm(vec3(q * 1.4 / uEsc, uTempo * 0.015));
  float a = smoothstep(1.0, 40.0, N) * 0.26 * smoothstep(0.3, 0.75, m);
  vec3 c = mix(vec3(0.254, 0.144, 0.036), vec3(0.55, 0.42, 0.2), m);
  float dens = clamp(uEspuma * (smoothstep(0.6, 1.0, rr) * 0.9 + 0.12), 0.0, 0.92);
  if (dens > 0.004) junta(c, a, ESPUMA, bolhas(q / (0.13 * uEsc), dens) * 0.8);
  junta(c, a, CARVAO, smoothstep(0.9, 0.95, vruido(vec3(q * 6.0 / uEsc, 3.0))) * smoothstep(2.0, 30.0, N) * 0.85);
  if (a < 0.003) discard;
  vec3 V = normalize(cameraPosition - vW), L = normalize(vec3(30.0, 50.0, 25.0));
  vec3 col = c * (0.5 + 0.55 * max(dot(L, vec3(0.0, 1.0, 0.0)), 0.0));
  col += vec3(0.6, 0.55, 0.4) * pow(max(dot(vec3(0.0, sign(V.y), 0.0), normalize(L + V)), 0.0), 40.0) * a * 0.5;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
 }`;

/* cinza, carvão e pedacinhos em suspensão; afundam e viram sedimento com o uso */
const VERT_PONTOS = /* glsl */`
 uniform float uH, uN, uTempo, uMexe, uLimpo;
 attribute vec4 aSorte; attribute vec2 aFaixa;
 varying float vA; varying float vTipo;
 void main() {
  vec3 p = position;
  float amp = 0.1 * (1.0 + uMexe * 3.0), t = uTempo;
  p += vec3(sin(t * (0.25 + aSorte.y * 0.5) + aSorte.z * 40.0), 0.6 * sin(t * (0.18 + aSorte.z * 0.3) + aSorte.y * 30.0),
            cos(t * (0.22 + aSorte.w * 0.4) + aSorte.x * 50.0)) * amp;
  float fundo = step(aSorte.y, clamp(uN / 90.0, 0.0, 0.65)) * (1.0 - uMexe * 0.6);
  float boia = step(0.88, aSorte.z) * (1.0 - fundo);
  p.y = mix(p.y, aFaixa.x + 0.04, fundo);
  p.y = mix(p.y, aFaixa.y - 0.03, boia);
  p.y = clamp(p.y, aFaixa.x + 0.03, aFaixa.y - 0.02);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.6, (0.05 + 0.1 * aSorte.w) * uH * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z));
  vA = step(aSorte.x, clamp(uN / 55.0, 0.0, 1.0)) * uLimpo; vTipo = aSorte.w;
 }`;
const FRAG_PONTOS = /* glsl */`
 varying float vA; varying float vTipo;
 void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d2 = dot(q, q);
  if (d2 > 1.0 || vA <= 0.0) discard;
  vec3 c = vTipo < 0.5 ? vec3(0.012, 0.01, 0.008) : vTipo < 0.8 ? vec3(0.16, 0.14, 0.12) : vec3(0.45, 0.42, 0.37);
  gl_FragColor = vec4(c, (1.0 - d2 * d2) * 0.9 * vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
 }`;

const MISTURA = { // alfa pré-multiplicado, fora da lista transparente (ver fumaca.js)
 blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
 blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
 blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
 transparent: false, depthWrite: false, depthTest: true
};
// película em duas passadas: multiplica o que está atrás pela transmitância e depois soma a luz espalhada
const MULTIPLICA = { ...MISTURA, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const SOMA = { ...MISTURA, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const pontosUH = { value: 800 }; // altura do canvas em pixels, atualizada no resize

/* cor da água (Beer–Lambert): o azul é absorvido ~3,8× mais rápido que o verde no começo,
   e a curva achata para ~2,5× quando a cinza e o piche coloidal dominam (continua laranja-
   amarronzada, como na foto de referência, em vez de virar cinza) */
// luz espalhada pela resina em suspensão: palha → âmbar → marrom (RGB linear)
const PALHA = new THREE.Color().setRGB(0.5, 0.4, 0.1), AMBAR = new THREE.Color().setRGB(0.42, 0.2, 0.03), MARROM = new THREE.Color().setRGB(0.22, 0.085, 0.015);
function corAgua(mat, limpa, n, D, fV) { // limpa: transmitância da água sem uso
 const tg = 0.025 * n * fV * (D / 6), k = suave(0.3, 2.5, tg);
 const base = limpa.clone().lerp(new THREE.Color(0.97, 0.98, 0.98), suave(0, 0.25, tg)); // some o tom ciano da água limpa
 mat.attenuationColor.setRGB(base.r * Math.exp(-tg * (0.44 + 0.14 * k)), base.g * Math.exp(-tg), base.b * Math.exp(-tg * (3.8 - 1.3 * k)));
 // num fundo escuro a água tingida só escurece; o que a deixa amarela é a luz que a resina espalha
 mat.emissive.copy(PALHA).lerp(AMBAR, suave(0.15, 1.2, tg)).lerp(MARROM, suave(1.2, 3.8, tg));
 mat.emissiveIntensity = 0.3 * suave(0, 0.35, tg);
 // turva: o fundo some (absorção) e a imagem borra; sem parte difusa, que acende branca sob a luz
 mat.roughness = 0.02 + 0.3 * suave(0.8, 4, tg);
}

/* ---------- vidro que perde o brilho por dentro ----------
   Resina e vidro têm quase o mesmo índice de refração: onde a resina cobre a face interna, o
   reflexo dela some, e o que resta do brilho deixa ver a sujeira (sem isso o reflexo do
   ambiente cobre tudo com um véu claro). Cada bong ganha cópias dos materiais de vidro que
   leem o mesmo campo de depósito. */
export function uniformesSujeira() {
 return {
  uDep: { value: null }, uMin: { value: new THREE.Vector3() }, uTam: { value: new THREE.Vector3(1, 1, 1) },
  uDelta: { value: 0.2 }, uN: { value: 0 }, uT: { value: -1 }, uLimpa: { value: 1e4 },
  uPiso: { value: 0 }, uEsc: { value: 1 }, uGrupoInv: { value: new THREE.Matrix4() },
  uFac: { value: null }, uCam: { value: new THREE.Vector4() }, uRod: { value: new THREE.Vector4() }
 };
}
const VIDRO_PARS = /* glsl */`
 uniform sampler3D uDep; uniform vec3 uMin; uniform vec3 uTam; uniform float uN, uT, uLimpa;
 ${CAMADAS}
 varying vec3 vGP; varying vec3 vGN;
 float tSujo(vec3 p) {
  vec3 q = (p - uMin) / uTam;
  vec4 d = texture(uDep, q);
  if (d.a < 0.3) return 0.0;
  float chega = 0.2 + d.g / d.a * 4.0;
  return d.r / d.a * (nEf(texture(uFac, q).r) + (uT < 0.0 ? 0.0 : smoothstep(chega, chega + 2.4, uT))) * step(p.y, uLimpa) * 0.07;
 }
 // quanto do reflexo sobra: a face coberta de resina não reflete; a face limpa de fora de uma peça
 // suja continua brilhando, só um pouco menos; vista por trás (metade de trás, através da peça), some
 float brilhoVidro() {
  if (uN <= 0.0 && uT < 0.0) return 1.0;
  vec3 n = normalize(vGN);
  float a = 1.0 - exp(-1.1 * max(tSujo(vGP + n * 0.25), tSujo(vGP + n * 0.5)));
  float b = 1.0 - exp(-1.1 * max(max(tSujo(vGP - n * 0.3), tSujo(vGP - n * 0.6)), tSujo(vGP - n * 0.9)));
  return gl_FrontFacing ? (1.0 - a) * (1.0 - 0.4 * b) : 1.0 - max(a, b);
 }
`;
export function vidroSujo(base, U) {
 const m = base.clone();
 if (base.userData.aresta) m.defines.ARESTA = base.userData.aresta.toFixed(2); // contorno claro nas peças finas
 m.onBeforeCompile = sh => {
  ['uDep', 'uMin', 'uTam', 'uN', 'uT', 'uLimpa', 'uGrupoInv', 'uFac', 'uCam', 'uRod'].forEach(k => { sh.uniforms[k] = U[k]; });
  sh.vertexShader = 'uniform mat4 uGrupoInv;\nvarying vec3 vGP; varying vec3 vGN;\n' + sh.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n vGP = (uGrupoInv * modelMatrix * vec4(transformed, 1.0)).xyz; vGN = mat3(uGrupoInv * modelMatrix) * objectNormal;');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', VIDRO_PARS + '\nvoid main() {')
   .replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;',
    'float kSujo = brilhoVidro();\n vec3 totalSpecular = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * kSujo;\n'
    + '#ifdef ARESTA\n totalSpecular += vec3(0.78, 0.92, 1.0) * ARESTA * pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0) * kSujo;\n#endif')
   .replace('( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;',
    '( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat * kSujo;');
 };
 m.customProgramCacheKey = () => 'vidro-sujo';
 return m;
}

/* ---------- sujeira de um bong ---------- */
export function makeResina({ s, fx, core, group, extras, box, aguaMat, fendaMat, ondas, U }) {
 const esc = Math.sqrt(clamp(s.alturaCm / 30, 0.45, 1));
 U.uPiso.value = fx.camara.y0; U.uEsc.value = esc;
 const [gDentro, gFora] = geometriaFilme(core, group), gCorpo = extras.length ? mergeGeometries(extras) : new THREE.BufferGeometry();
 const mats = [];
 const lado = (side, mult, fora) => {
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG_FILME, side, ...(mult ? MULTIPLICA : SOMA) });
  m.defines = {}; if (mult) m.defines.MULTIPLICA = ''; if (fora) m.defines.FORA = '';
  m.uniforms = U; mats.push(m); return m;
 };
 // cada película em duas passadas (multiplica, soma), de trás para a frente: parede do fundo da câmara,
 // metade de trás das peças internas (fora, dentro), metade da frente (dentro, fora), parede da frente
 const F = THREE.FrontSide, B = THREE.BackSide;
 const camadas = [[gCorpo, F, 0, 2], [gFora, B, 1, 3], [gDentro, F, 0, 3.1], [gDentro, B, 0, 3.3], [gFora, F, 1, 3.4], [gCorpo, B, 0, 6]]
  .flatMap(([g, side, fora, ordem]) => [[g, lado(side, 1, fora), ordem], [g, lado(side, 0, fora), ordem + 0.05]])
  .map(([g, mat, ordem]) => { const m = new THREE.Mesh(g, mat); m.renderOrder = ordem; m.visible = false; group.add(m); return m; });

 // água: volume, largura de referência, superfícies e partículas
 const aguas = fx.aguas.filter(a => a.y1 > a.y0 + 0.2);
 let V = 0;
 aguas.forEach(a => { for (let i = 0; i < 12; i++) { const y = a.y0 + (a.y1 - a.y0) * (i + 0.5) / 12, r = a.r(y); V += Math.PI * r * r * (a.y1 - a.y0) / 12; } });
 const principal = aguas[0];
 const D = principal ? 2 * principal.r((principal.y0 + principal.y1) / 2) : 4;
 const fV = clamp(Math.sqrt(200 / Math.max(V, 1)), 0.6, 2.5);
 const aguaLimpa = aguaMat.attenuationColor.clone(); // transmitância da água limpa no caminho de referência
 aguaLimpa.setRGB(...aguaLimpa.toArray().map(c => Math.pow(c, aguaMat.thickness / aguaMat.attenuationDistance)));
 aguaMat.attenuationDistance = aguaMat.thickness; // daqui em diante attenuationColor = transmitância final
 const fendaCor = fendaMat.color.clone(), fendaOp = fendaMat.opacity, CROSTA = new THREE.Color(0x1a0d04);

 const Usup = { uN: { value: 0 }, uEspuma: { value: 0 }, uTempo: { value: 0 }, uEsc: { value: esc }, uR: { value: 1 }, uLimpo: { value: 1 } };
 const agua = [];
 aguas.forEach(a => {
  const r = a.r(a.y1) - 0.03;
  if (r <= 0.1) return;
  const m = new THREE.ShaderMaterial({ uniforms: { ...Usup, ...ondas.U, uR: { value: r } }, vertexShader: VERT_SUPERFICIE, fragmentShader: FRAG_SUPERFICIE, side: THREE.DoubleSide, ...MISTURA });
  const d = new THREE.Mesh(ondas.tampo(fx.aguas.indexOf(a), 0.03), m);
  d.position.y = 0.006; d.renderOrder = 3.5; d.visible = false;
  agua.push(d);
 });
 const NP = aguas.length ? 170 : 0, pos = new Float32Array(NP * 3), sorte = new Float32Array(NP * 4), faixa = new Float32Array(NP * 2);
 const vols = aguas.map(a => (a.y1 - a.y0) * a.r((a.y0 + a.y1) / 2) ** 2), tot = vols.reduce((x, y) => x + y, 0);
 for (let i = 0; i < NP; i++) {
  let u = Math.random() * tot, a = aguas[0];
  for (let k = 0; k < aguas.length; k++) { if (u < vols[k]) { a = aguas[k]; break; } u -= vols[k]; }
  const y = a.y0 + 0.1 + Math.random() * Math.max(0.05, a.y1 - a.y0 - 0.2), ang = Math.random() * Math.PI * 2;
  const rr = Math.sqrt(Math.random()) * Math.max(0.05, a.r(y) * 0.82 - 0.25);
  pos.set([Math.cos(ang) * rr, y, Math.sin(ang) * rr], i * 3);
  sorte.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  faixa.set([a.y0, a.y1], i * 2);
 }
 const pg = new THREE.BufferGeometry();
 pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
 pg.setAttribute('aSorte', new THREE.BufferAttribute(sorte, 4));
 pg.setAttribute('aFaixa', new THREE.BufferAttribute(faixa, 2));
 const Upt = { uH: pontosUH, uN: { value: 0 }, uTempo: { value: 0 }, uMexe: { value: 0 }, uLimpo: { value: 1 } };
 const pontos = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: Upt, vertexShader: VERT_PONTOS, fragmentShader: FRAG_PONTOS, ...MISTURA }));
 pontos.renderOrder = 3.2; pontos.frustumCulled = false; pontos.visible = false;
 if (NP) agua.push(pontos);

 let tex = null, C = null, mexe = 0, espuma = 0, ultimo = null;
 function prepara() {
  if (tex) return C;
  C = campo(fx, box);
  tex = C.tex; U.uDep.value = tex; U.uFac.value = C.texF; U.uMin.value.copy(C.min); U.uTam.value.copy(C.tam); U.uDelta.value = C.cel * 1.1;
  return C;
 }
 /* camadas: sujeira no vidro [{ n tragadas, r rodadas de limpeza }] (até 4) · n: tragadas na água
    t: tempo da tragada em curso (−1 sem tragada) · limpa: altura da frente de limpeza (1e4 sem)
    fLimpo: 1 → 0 enquanto a água é trocada */
 function update({ camadas: cs = [], n, t, limpa = 1e4, fLimpo = 1, agita = 0, tempo, dt }) {
  const nTot = cs.reduce((a, c) => a + c.n, 0);
  const sujo = (nTot > 0 || t >= 0) && fLimpo > 0;
  if (sujo) prepara();
  camadas.forEach(m => { m.visible = sujo; });
  U.uN.value = nTot; U.uT.value = t; U.uLimpa.value = limpa;
  U.uCam.value.set(...[0, 1, 2, 3].map(i => cs[i] ? cs[i].n : 0)); U.uRod.value.set(...[0, 1, 2, 3].map(i => cs[i] ? cs[i].r : 0));
  U.uGrupoInv.value.copy(group.matrixWorld).invert();
  // a água muda junto com as bolhas e termina de misturar logo depois
  const nA = (n + (t < 0 ? 0 : suave(0.8, 5.2, t))) * fLimpo;
  const chave = Math.round(nA * 200) + '|' + fLimpo;
  if (chave !== ultimo) {
   ultimo = chave;
   corAgua(aguaMat, aguaLimpa, nA, D, fV);
   const k = 1 - Math.exp(-nA / 28); // fendas e furos ganham crosta
   fendaMat.color.copy(fendaCor).lerp(CROSTA, k); fendaMat.opacity = fendaOp + (0.88 - fendaOp) * k;
  }
  // bolhas agitam a água; em água suja a espuma demora a sumir
  const borbulha = t >= 0.5 && t <= 4.6 || agita > 0.3 ? 1 : 0; // agita: sacudindo na limpeza
  mexe += (borbulha - mexe) * Math.min(1, dt * (borbulha ? 3 : 0.6));
  espuma += ((borbulha ? 1 : 0.25) - espuma) * Math.min(1, dt * (borbulha ? 1.2 : 0.12));
  Usup.uN.value = Upt.uN.value = nA;
  Usup.uEspuma.value = espuma * suave(2, 30, nA) * fLimpo;
  Usup.uTempo.value = Upt.uTempo.value = tempo;
  Usup.uLimpo.value = Upt.uLimpo.value = fLimpo;
  Upt.uMexe.value = mexe;
  agua.forEach(o => { o.visible = nA > 0.05; });
 }
 function dispose() {
  if (tex) { tex.dispose(); C.texF.dispose(); }
  [gDentro, gFora, gCorpo].forEach(g => g.dispose()); mats.forEach(m => m.dispose()); pg.dispose(); pontos.material.dispose();
  agua.forEach(o => { if (o !== pontos) { o.geometry.dispose(); o.material.dispose(); } });
 }
 // para a nota de limpeza (limpeza.js): o campo e as películas, com o peso de cada uma
 const filmes = () => [[gDentro, 1], [gFora, 0.5], [gCorpo, 1]];
 return { agua, prepara, update, dispose, filmes };
}

/* ---------- textos ---------- */
export function estagio(n, s) {
 const via = s && s.junta.tipo === 'lateral' ? 'braço' : 'downstem';
 const perc = s && (s.percs || []).some(p => p.tipo !== 'cupula') ? ' e nos percoladores' : '';
 if (n <= 0) return 'Vidro limpo e água nova. Cada tragada deixa resina no caminho da fumaça; arraste para ver o bong depois de mais uso.';
 if (n < 3) return `Bowl já queimado e um véu âmbar dentro do ${via}. A água ainda parece limpa.`;
 if (n < 8) return `Água cor de palha. O ${via} amarela por dentro e aparecem os primeiros respingos acima da água.`;
 if (n < 15) return `Água amarela, primeiro anel na linha d'água e resina âmbar no ${via}${perc}.`;
 if (n < 30) return `Água cor de chá, respingos marrons acima dela e filme grudento no ${via}${perc}.`;
 if (n < 60) return `Água marrom, ${via} escuro com fendas contornadas de preto e escorridos na câmara.`;
 if (n < 100) return `Água turva com sedimento no fundo e resina quase preta no ${via}${perc}. Passou da hora de lavar.`;
 return `Resina preta e grudenta em todo o caminho da fumaça e água opaca. Limpeza pesada: álcool isopropílico e sal grosso.`;
}
export function estagioCurto(n) {
 return n < 3 ? 'água ainda clara' : n < 8 ? 'água cor de palha' : n < 15 ? 'água amarelando' : n < 30 ? 'água cor de chá'
  : n < 60 ? 'água marrom, resina escura' : n < 100 ? 'água turva, hora de lavar' : 'resina preta, limpeza pesada';
}
