/* ============================================================
   ÁGUA VIVA — superfície que ondula, bolhas de ar, espuma e respingos.
   Decisões e números: docs-tec/agua.md.

   1. Ondas (makeOndas): cada corpo d'água do bong (a base e um por percolador) tem um campo de
      alturas de 40 × 40 com a equação da onda, borda que reflete na parede e amortecimento. Todos
      vão numa textura só, um ladrilho por corpo. Bolha que estoura, gota que cai e o balanço do
      bong mexem no campo. A borda sobe junto (a parede da água estica), e a água que borbulha
      fica mais alta, porque o ar ocupa lugar.
   2. O volume da água continua sendo o material físico com transmissão (resina.js cuida da cor);
      aqui ele ganha o deslocamento da superfície e uma turbulência que entorta o que se vê através
      dele enquanto borbulha.
   3. Superfície: por trás do vidro do corpo o three.js só mostra as faces de trás do que tem
      transmissão, então o tampo da água visto de cima simplesmente não aparecia. A superfície é
      uma camada própria na lista opaca (mesmo truque da fumaça), com Fresnel, reflexo do ambiente,
      menisco na parede e reflexão total vista por baixo.
   4. Bolhas: quadrados virados para a câmera com a normal de um elipsoide calculada por pixel.
      Dentro da água uma bolha é ar cercado de água: a borda reflete tudo (reflexão total acima de
      48,6°) e o miolo é transparente ou leitoso, conforme a fumaça que carrega. Na superfície
      vira cúpula de espuma, encosta nas outras e na parede, estoura e solta gotinhas, que batem
      no vidro e escorrem.
   Tamanho das bolhas: o mesmo da ficha (Davidson–Schüler por orifício, ficha.js).
   ============================================================ */
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const N = 40, UTIL = N - 3;   // células por lado; UTIL cobre o diâmetro, o resto é margem
const MAX_CORPOS = 4;
const PASSO = 1 / 240;        // s, passo da onda
const LENTO = 0.55;           // subida das bolhas em relação à real (~25 cm/s), para o olho acompanhar
const G = 620;                // cm/s², gravidade das gotas no mesmo ritmo

/* altura da superfície num ponto (cm em relação ao nível do repouso), igual em todos os shaders */
export const GLSL_ALTURA = /* glsl */`
 uniform sampler2D uAlt; uniform float uCorpos; uniform vec4 uRaio, uNivel, uMenisco, uAchata; uniform vec2 uIncl;
 float raioDe(float c) { return c < 0.5 ? uRaio.x : c < 1.5 ? uRaio.y : c < 2.5 ? uRaio.z : uRaio.w; }
 float nivelDe(float c) { return c < 0.5 ? uNivel.x : c < 1.5 ? uNivel.y : c < 2.5 ? uNivel.z : uNivel.w; }
 float meniscoDe(float c) { return c < 0.5 ? uMenisco.x : c < 1.5 ? uMenisco.y : c < 2.5 ? uMenisco.z : uMenisco.w; }
float achataDe(float c) { return c < 0.5 ? uAchata.x : c < 1.5 ? uAchata.y : c < 2.5 ? uAchata.z : uAchata.w; }
 float altura(vec2 xz, float c) { // no coração a seção é uma elipse: z é esticado até virar círculo
  vec2 p = vec2(xz.x, xz.y / achataDe(c)); float R = raioDe(c), r = min(length(p), R);
  vec2 uv = 0.5 + p / R * ${(UTIL / N / 2).toFixed(5)};
  uv = vec2(uv.x, (clamp(uv.y, 0.02, 0.98) + c) / uCorpos);
  return texture2D(uAlt, uv).r + nivelDe(c) + dot(uIncl, xz) + meniscoDe(c) * exp((r - R) / 0.13);
 }
 vec3 normalAgua(vec2 p, float c) {
  float e = raioDe(c) / ${(UTIL / 2).toFixed(1)};
  return normalize(vec3(altura(p - vec2(e, 0.0), c) - altura(p + vec2(e, 0.0), c), 2.0 * e, altura(p - vec2(0.0, e), c) - altura(p + vec2(0.0, e), c)));
 }
`;
const TURBULENCIA = /* glsl */`
 vec3 turbulencia(vec3 p, float t) { // soma barata de senos torcidos, subindo com as bolhas
  p.y -= t * 7.0;
  vec3 a = vec3(sin(p.x * 1.9 + 1.7 * sin(p.y * 1.3 + p.z)), sin(p.y * 1.7 + 1.5 * sin(p.z * 1.6 + p.x)), sin(p.z * 2.1 + 1.6 * sin(p.x * 1.4 - p.y)));
  vec3 q = p * 2.3 + a;
  return a * 0.6 + 0.4 * vec3(sin(q.y + 1.3 * q.z), sin(q.z - q.x), sin(q.x + 1.1 * q.y));
 }
`;

/* ---------- campo de ondas ---------- */
export function makeOndas() {
 const corpos = [];
 const U = {
  uAlt: { value: null }, uCorpos: { value: 1 }, uRaio: { value: new THREE.Vector4(1, 1, 1, 1) },
  uNivel: { value: new THREE.Vector4() }, uMenisco: { value: new THREE.Vector4() }, uAchata: { value: new THREE.Vector4(1, 1, 1, 1) }, uTopoY: { value: new THREE.Vector4() }, uIncl: { value: new THREE.Vector2() },
  uTempo: { value: 0 }, uMexe: { value: new THREE.Vector4() }, uEscA: { value: 1 }
 };
 let dado = null, tex = null;

 /* sólido da água: fundo, parede e tampo com anéis suficientes para ondular.
    aAgua = (quanto a altura do tampo empurra o vértice, 1 no tampo, inclinação da parede, corpo) */
 function geometria(y0, y1, rFn, zMeia) {
  const c = corpos.length, V = (x, y) => new THREE.Vector2(x, y);
  const R = Math.max(0.05, rFn(y1)), pts = [V(0, y0)], nPar = 24, nTopo = 14, info = [[0, 0, 0]];
  for (let k = 0; k <= nPar; k++) {
   const y = y0 + (y1 - y0) * k / nPar, d = 0.05;
   pts.push(V(Math.max(0.05, rFn(y)), y)); info.push([k / nPar, 0, clamp((rFn(y + d) - rFn(y - d)) / (2 * d), -1.5, 1.5)]);
  }
  const incl = info[info.length - 1][2];
  for (let k = 0; k <= nTopo; k++) { const u = 1 - k / nTopo; pts.push(V(R * u, y1)); info.push([1, 1, incl * u]); }
  const g = new THREE.LatheGeometry(pts, 72), n = g.attributes.position.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([...info[i % pts.length], c], i * 4);
  g.setAttribute('aAgua', new THREE.BufferAttribute(a, 4));
  if (zMeia) { const p = g.attributes.position; for (let i = 0; i < n; i++) { const k = i % pts.length, y = pts[k].y; p.setZ(i, p.getZ(i) * Math.min(1, zMeia / Math.max(0.05, rFn(y)))); } g.computeVertexNormals(); }
  if (c < MAX_CORPOS) corpos.push(novoCorpo(y0, y1, R, rFn, zMeia));
  return g;
 }

 function novoCorpo(y0, y1, R, r, zMeia) {
  const dentro = [], viz = [], fora = [], ok = (i, j) => i >= 0 && j >= 0 && i < N && j < N && Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) <= UTIL / 2 + 0.1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
   const id = i + j * N;
   if (ok(i, j)) {
    dentro.push(id);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => viz.push(ok(i + a, j + b) ? id + a + b * N : id)); // parede: a onda reflete
   } else { // fora do círculo repete a célula de dentro mais próxima, para a interpolação
    const x = i + 0.5 - N / 2, y = j + 0.5 - N / 2, k = (UTIL / 2 - 0.6) / Math.hypot(x, y);
    fora.push(id, Math.floor(x * k + N / 2) + Math.floor(y * k + N / 2) * N);
   }
  }
  const dx = 2 * R / UTIL;
  return {
   y0, y1, R, r, kz: zMeia ? Math.min(1, zMeia / R) : 1, prof: y1 - y0, dx, c2: (Math.min(30, 0.62 * dx / PASSO) * PASSO / dx) ** 2,
   h: new Float32Array(N * N), v: new Float32Array(N * N), dentro: Int32Array.from(dentro), viz: Int32Array.from(viz), fora: Int32Array.from(fora),
   viva: false, nivel: 0, vNivel: 0, mexe: 0, extra: 0
  };
 }

 function pronto() {
  const K = Math.max(1, corpos.length);
  dado = new Uint16Array(N * N * K);
  tex = new THREE.DataTexture(dado, N, N * K, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  U.uAlt.value = tex; U.uCorpos.value = K;
  corpos.forEach((c, i) => { U.uRaio.value.setComponent(i, c.R); U.uTopoY.value.setComponent(i, c.y1); U.uAchata.value.setComponent(i, c.kz); U.uMenisco.value.setComponent(i, 0.1 * Math.min(1, c.R / 2)); });
 }

 /* empurrão na superfície: força em cm/s, espalhada num raio em cm */
 function golpe(i, x, z, raio, forca) {
  const c = corpos[i]; if (!c) return;
  const rr = Math.max(raio, c.dx * 1.5) / c.dx, ci = x / c.dx + N / 2 - 0.5, cj = z / c.kz / c.dx + N / 2 - 0.5, m = Math.ceil(rr * 2);
  for (let j = Math.max(0, Math.round(cj) - m); j <= Math.min(N - 1, Math.round(cj) + m); j++)
   for (let k = Math.max(0, Math.round(ci) - m); k <= Math.min(N - 1, Math.round(ci) + m); k++) {
    const d2 = ((k - ci) ** 2 + (j - cj) ** 2) / (rr * rr);
    if (d2 < 4) c.v[k + j * N] += forca * Math.min(1, c.R / 3.2) * PASSO * (1 - d2 * 0.55) * Math.exp(-d2);
   }
  c.viva = true;
 }
 function alturaEm(i, x, z) {
  const c = corpos[i], a = clamp(x / c.dx + N / 2 - 0.5, 0, N - 1.001), b = clamp(z / c.kz / c.dx + N / 2 - 0.5, 0, N - 1.001);
  const i0 = Math.floor(a), j0 = Math.floor(b), u = a - i0, w = b - j0, id = i0 + j0 * N, h = c.h;
  return (h[id] * (1 - u) + h[id + 1] * u) * (1 - w) + (h[id + N] * (1 - u) + h[id + N + 1] * u) * w + c.nivel + U.uIncl.value.x * x + U.uIncl.value.y * z;
 }

 let resto = 0;
 function passo(dt) {
  resto = Math.min(resto + dt, PASSO * 12);
  const n = Math.floor(resto / PASSO); resto -= n * PASSO;
  let mudou = false;
  corpos.forEach((c, i) => {
   if (!c.viva || !n) return;
   const { h, v, dentro, viz, fora, c2 } = c, am = Math.exp(-PASSO * 4.5), lim = Math.min(0.5, c.prof * 0.3, c.R * 0.15);
   for (let s = 0; s < n; s++) {
    for (let k = 0, q = 0; k < dentro.length; k++, q += 4) { const id = dentro[k]; v[id] = (v[id] + (h[viz[q]] + h[viz[q + 1]] + h[viz[q + 2]] + h[viz[q + 3]] - 4 * h[id]) * c2) * am; }
    for (let k = 0, q = 0; k < dentro.length; k++, q += 4) { const id = dentro[k]; v[id] += (v[viz[q]] + v[viz[q + 1]] + v[viz[q + 2]] + v[viz[q + 3]] - 4 * v[id]) * 0.02; }
    for (let k = 0; k < dentro.length; k++) h[dentro[k]] += v[dentro[k]];
   }
   let media = 0, e = 0;
   for (let k = 0; k < dentro.length; k++) media += h[dentro[k]];
   media /= dentro.length;
   for (let k = 0; k < dentro.length; k++) { const id = dentro[k]; h[id] = clamp(h[id] - media, -lim, lim); e = Math.max(e, Math.abs(h[id])); }
   for (let k = 0; k < fora.length; k += 2) h[fora[k]] = h[fora[k + 1]];
   if (e < 0.0008) { h.fill(0); v.fill(0); c.viva = false; }
   const o = i * N * N;
   for (let k = 0; k < N * N; k++) dado[o + k] = THREE.DataUtils.toHalfFloat(h[k]);
   mudou = true;
  });
  if (mudou) tex.needsUpdate = true;
 }

 /* tampo separado, para a superfície e para a película de resina */
 function tampo(i, folga = 0) {
  const c = corpos[i], R = c.R - folga, na = 72, nr = 16, pos = [], idx = [], ag = [];
  for (let j = 0; j <= nr; j++) for (let a = 0; a < na; a++) { // anéis mais juntos perto da parede, onde o menisco curva
   const r = R * (1 - (1 - j / nr) ** 1.5), t = a / na * Math.PI * 2;
   pos.push(Math.cos(t) * r, c.y1, Math.sin(t) * r * c.kz); ag.push(1, 1, r / c.R, i);
  }
  for (let j = 0; j < nr; j++) for (let a = 0; a < na; a++) { const p = j * na + a, q = j * na + (a + 1) % na; idx.push(p, q + na, p + na, p, q, q + na); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => k % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('aAgua', new THREE.Float32BufferAttribute(ag, 4));
  g.setIndex(idx);
  return g;
 }
 return { U, corpos, geometria, pronto, golpe, alturaEm, passo, tampo, dispose() { if (tex) tex.dispose(); } };
}

/* o material físico do volume ganha o deslocamento e a turbulência */
export function aguaViva(mat, ondas) {
 mat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, ondas.U);
  sh.vertexShader = 'attribute vec4 aAgua; varying vec4 vAgua; varying vec3 vPA, vCam; varying vec2 vTopo; uniform vec4 uTopoY;\n' + GLSL_ALTURA + sh.vertexShader
   .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aAgua.y > 0.5 ? normalAgua(position.xz, aAgua.w) : vec3(normal);')
   .replace('#include <begin_vertex>', `vec3 transformed = position;
    { float dy = altura(position.xz, aAgua.w) * aAgua.x; float r0 = max(length(position.xz), 1e-4);
      transformed.y += dy; float k = 1.0 + dy * aAgua.z / r0; transformed.x *= k; if (achataDe(aAgua.w) > 0.999) transformed.z *= k; }
    vAgua = aAgua; vPA = transformed; vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    vTopo = vec2((aAgua.w < 0.5 ? uTopoY.x : aAgua.w < 1.5 ? uTopoY.y : aAgua.w < 2.5 ? uTopoY.z : uTopoY.w) + nivelDe(aAgua.w), raioDe(aAgua.w));`);
  sh.fragmentShader = 'varying vec4 vAgua; varying vec3 vPA, vCam; varying vec2 vTopo; uniform vec4 uAchata; float achataDe(float c) { return c < 0.5 ? uAchata.x : c < 1.5 ? uAchata.y : c < 2.5 ? uAchata.z : uAchata.w; } uniform float uTempo, uEscA; uniform vec4 uMexe;\n'
   + 'float mexeDe(float c) { return c < 0.5 ? uMexe.x : c < 1.5 ? uMexe.y : c < 2.5 ? uMexe.z : uMexe.w; }\n' + TURBULENCIA + sh.fragmentShader
   .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float mexeA = mexeDe(vAgua.w); vec3 turb = mexeA > 0.002 ? turbulencia(vPA * 1.5 / uEscA, uTempo) : vec3(0.0);
    totalEmissiveRadiance += attenuationColor * mexeA * vAgua.x * (0.035 + 0.02 * turb.x); // microbolhas clareiam a água`)
   .replace('#include <transmission_fragment>', `vec3 nLisa = normal; normal = normalize(normal + turb * mexeA * 0.1);
    // o que se vê pela superfície não passa pela lente da parede: sem isso o tampo aparece encolhido
    if (vCam.y > vTopo.x && vPA.y < vCam.y) {
     vec2 qs = mix(vCam.xz, vPA.xz, (vCam.y - vTopo.x) / (vCam.y - vPA.y));
     float cruza = 1.0 - smoothstep(1.0, 1.9, length(vec2(qs.x, qs.y / achataDe(vAgua.w))) / vTopo.y); cruza *= step(vPA.y, vTopo.x + 0.3);
     normal = normalize(mix(normal, normalize(vViewPosition) + turb * mexeA * 0.03, cruza));
    }
    #include <transmission_fragment>
    normal = nLisa;`);
 };
 mat.customProgramCacheKey = () => 'agua-viva';
 return mat;
}

/* ---------- shaders da superfície e das bolhas ---------- */
const AMBIENTE = /* glsl */`
 #include <common>
 #include <cube_uv_reflection_fragment>
 #include <envmap_common_pars_fragment>
 vec3 ambiente(vec3 d, float rug) {
  #ifdef ENVMAP_TYPE_CUBE_UV
   return textureCubeUV(envMap, envMapRotation * d, rug).rgb * envMapIntensity;
  #else
   return vec3(0.12);
  #endif
 }
 // Fresnel de um raio que sai da água para o ar: acima do ângulo crítico reflete tudo
 float fresnelSai(float c) { float s2 = 1.769 * (1.0 - c * c); if (s2 >= 1.0) return 1.0; float ct = sqrt(1.0 - s2); return 0.02 + 0.98 * pow(1.0 - ct, 5.0); }
 float fresnelEntra(float c) { return 0.02 + 0.98 * pow(1.0 - c, 5.0); }
 const vec3 LUZ = vec3(0.489, 0.815, 0.407);
`;
const SAIDA = /* glsl */`
 gl_FragColor = vec4(col / max(a, 1e-3), a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb *= a;
`;
const VERT_SUP = /* glsl */`
 attribute vec4 aAgua; varying vec3 vP; varying vec3 vW; varying vec4 vAgua;
 ${GLSL_ALTURA}
 void main() {
  vec3 p = position; p.y += altura(p.xz, aAgua.w);
  vP = p; vAgua = aAgua;
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
 }`;
const FRAG_SUP = /* glsl */`
 varying vec3 vP; varying vec3 vW; varying vec4 vAgua;
 uniform mat4 modelMatrix; uniform float uTempo, uEscA; uniform vec4 uMexe; uniform vec3 uCorAgua;
 ${AMBIENTE}
 ${GLSL_ALTURA}
 void main() {
  float c = vAgua.w, m = c < 0.5 ? uMexe.x : c < 1.5 ? uMexe.y : c < 2.5 ? uMexe.z : uMexe.w;
  vec3 n = normalAgua(vP.xz, c);
  // ondinhas capilares, menores que a malha, só enquanto borbulha
  vec2 q = vP.xz * 5.0 / uEscA; float t = uTempo * 9.0;
  n.xz += (0.012 + 0.16 * m) * vec2(sin(q.x + 1.7 * sin(q.y * 0.8 + t * 0.7) + t * 0.12), sin(q.y * 1.1 + 1.6 * sin(q.x * 0.9 - t * 0.6) - t * 0.1));
  float e = raioDe(c) / ${(UTIL / 2).toFixed(1)}, h0 = altura(vP.xz, c);
  float curva = altura(vP.xz + vec2(e, 0.0), c) + altura(vP.xz - vec2(e, 0.0), c) + altura(vP.xz + vec2(0.0, e), c) + altura(vP.xz - vec2(0.0, e), c) - 4.0 * h0;
  n = normalize(mat3(modelMatrix) * n);
  vec3 V = normalize(cameraPosition - vW);
  bool baixo = dot(n, V) < 0.0; if (baixo) n = -n;
  float cv = clamp(dot(n, V), 0.0, 1.0), F = min(baixo ? fresnelSai(cv) : fresnelEntra(cv), 0.72);
  vec3 refl = ambiente(reflect(-V, n), 0.03);
  float borda = smoothstep(0.93, 1.0, vAgua.z);
  float foco = clamp(-curva / e * 1.6, -0.6, 1.4) * (1.0 - borda); // cristas juntam luz, vales espalham
  float veu = (0.045 + 0.05 * m + 0.10 * borda) * (baixo ? 0.4 : 1.0);
  float a = clamp(F + veu * (1.0 - F), 0.0, 0.97);
  vec3 col = refl * F + uCorAgua * (0.30 + 0.5 * max(foco, -0.4)) * veu * (1.0 - F);
  col += uCorAgua * max(foco, 0.0) * 0.07;
  col += vec3(1.0) * pow(max(dot(n, normalize(LUZ + V)), 0.0), 260.0) * 1.3;
  ${SAIDA}
 }`;

const VERT_BOLHA = /* glsl */`
 attribute vec4 aPR; attribute vec4 aFx; attribute float aSeed;
 varying vec2 vQ; varying vec4 vFx; varying float vSeed; varying vec2 vAB;
 varying vec3 vU, vX, vV;
 void main() {
  vec3 c = (modelMatrix * vec4(aPR.xyz, 1.0)).xyz;
  vU = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0)); vV = normalize(cameraPosition - c);
  vX = normalize(cross(vU, vV) + vec3(1e-5, 0.0, 0.0));
  vec3 Y = cross(vV, vX);
  float a = aPR.w, b = aPR.w * aFx.x, s = dot(vU, vV);
  vQ = position.xy * 1.18;
  vec3 w = c + vX * vQ.x * a + Y * vQ.y * sqrt(b * b * (1.0 - s * s) + a * a * s * s);
  vFx = aFx; vSeed = aSeed; vAB = vec2(a, b);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
 }`;
const FRAG_BOLHA = /* glsl */`
 varying vec2 vQ; varying vec4 vFx; varying float vSeed; varying vec2 vAB;
 varying vec3 vU, vX, vV;
 uniform float uTempo; uniform vec3 uCorAgua;
 ${AMBIENTE}
 void main() {
  float ang = atan(vQ.y, vQ.x), sd = vSeed * 6.283, tipo = vFx.y;
  float bamba = tipo < 0.5 ? smoothstep(0.12, 0.7, vAB.x) * 0.13 : 0.0; // bolha grande não é redonda
  float w1 = sin(2.0 * ang + sd + uTempo * 13.0 * (0.6 + vSeed)), w2 = sin(3.0 * ang - sd * 2.0 - uTempo * 17.0);
  vec2 q = vQ / (1.0 + bamba * (w1 * 0.6 + w2 * 0.45));
  float r2 = dot(q, q); if (r2 >= 1.0) discard;
  float z = sqrt(1.0 - r2), borda = 1.0 - smoothstep(0.94, 1.0, sqrt(r2));
  // normal do elipsoide (a na horizontal, b na vertical) no pixel
  float ia = 1.0 / vAB.x, ib = 1.0 / vAB.y, vu = dot(vV, vU);
  vec3 Zl = normalize((vV - vU * vu) * ia + vU * vu * ib), Yl = cross(Zl, vX);
  vec3 p = vX * q.x + Yl * q.y + Zl * z; float pu = dot(p, vU);
  vec3 n = normalize((p - vU * pu) * ia + vU * pu * ib);
  float cv = clamp(dot(n, vV), 0.0, 1.0);
  float fum = vFx.z, a; vec3 col;
  vec3 branco = mix(vec3(0.36, 0.33, 0.30), vec3(0.80, 0.84, 0.87), clamp(fum, 0.0, 1.0));
  float luz = 0.45 + 0.55 * max(dot(n, LUZ), 0.0);
  float esp = pow(max(dot(n, normalize(LUZ + vV)), 0.0), 160.0) * 2.2;
  if (tipo < 0.5) { // ar dentro da água
   float F = fresnelSai(cv);
   vec3 fundo = normalize(reflect(-vV, normalize(n * vec3(-1.0, -1.0, -1.0) + vV * 1.6))); // reflexo na parede de trás, invertido
   col = ambiente(reflect(-vV, n), 0.06) * F * mix(vec3(1.0), uCorAgua, 0.45) + ambiente(fundo, 0.2) * 0.05 * (1.0 - F);
   a = F * 0.82 + 0.04;
   float f = min(1.0, vFx.z) * 0.62 * z; // a fumaça que ela leva
   col = col * (1.0 - f * 0.5) + branco * luz * f; a = a + f * (1.0 - a);
   col += esp;
  } else if (tipo < 1.5) { // cúpula de espuma: película fina de água, brilho duplo e fumaça presa
   float F = 0.05 + 0.75 * pow(1.0 - cv, 3.2);
   col = ambiente(reflect(-vV, n), 0.05) * F + ambiente(reflect(-vV, normalize(vV * 1.7 - n)), 0.08) * 0.05;
   float cor = 6.0 * cv + vSeed * 9.0; col *= 1.0 + 0.10 * vec3(sin(cor), sin(cor + 2.1), sin(cor + 4.2)); // interferência leve
   a = F * 0.75 + 0.03;
   float f = min(1.0, vFx.z) * 0.5 * z;
   col = col * (1.0 - f * 0.4) + branco * luz * f; a = a + f * (1.0 - a);
   col += esp * 0.9;
  } else { // gota de água no ar ou no vidro
   float F = fresnelEntra(cv);
   vec3 dentro = refract(-vV, n, 0.752), sai = normalize(dentro - n * 0.35);
   col = ambiente(reflect(-vV, n), 0.05) * F + ambiente(sai, 0.12) * uCorAgua * 0.34 * (1.0 - F) + esp;
   a = 0.5 + 0.4 * F;
  }
  float al = vFx.w * borda; a = clamp(a, 0.0, 1.0) * al; col *= al;
  ${SAIDA}
 }`;

const MISTURA = { // alfa pré-multiplicado na lista opaca (ver fumaca.js)
 blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
 blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
 blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
 transparent: false, depthWrite: false, depthTest: true
};
/* MeshStandardMaterial só para o three.js entregar o scene.environment do momento */
function material(vert, frag, U, chave) {
 const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...MISTURA });
 m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = vert; sh.fragmentShader = frag; };
 m.customProgramCacheKey = () => chave;
 return m;
}

/* ---------- a água de um bong ----------
   fontes: por onde o ar entra, montadas em fumaca.js: { emite(p, dir), corpo, dCm, atraso, trilho, fumaca (0–1), tom } */
export function makeAgua({ s, fx, ondas, fontes, aguaMat }) {
 ondas.pronto();
 const { corpos, U } = ondas, esc = Math.sqrt(clamp(s.alturaCm / 30, 0.35, 1));
 U.uEscA.value = esc;
 const Ub = { uTempo: U.uTempo, uCorAgua: { value: new THREE.Color(0.75, 0.9, 0.95) } }, Us = { ...U, uCorAgua: Ub.uCorAgua };
 const obj = new THREE.Group();
 const matSup = material(VERT_SUP, FRAG_SUP, Us, 'agua-superficie'), matB = material(VERT_BOLHA, FRAG_BOLHA, Ub, 'agua-bolha');
 const tampos = corpos.map((c, i) => { const m = new THREE.Mesh(ondas.tampo(i, 0.01), matSup); m.renderOrder = 3.45; m.userData.semAR = true; obj.add(m); return m; });

 const nuvem = (max, ordem) => {
  const g = new THREE.InstancedBufferGeometry(), at = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const pr = at('aPR', 4), fxA = at('aFx', 4), sd = at('aSeed', 1);
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, matB); m.frustumCulled = false; m.renderOrder = ordem; m.visible = false; m.userData.semAR = true; obj.add(m);
  let n = 0;
  return { m, max, zera() { n = 0; }, poe(x, y, z, r, achat, tipo, fum, al, seed) { if (n >= max) return; pr.setXYZW(n, x, y, z, r); fxA.setXYZW(n, achat, tipo, fum, al); sd.setX(n, seed); n++; },
   envia() { g.instanceCount = n; m.visible = n > 0; if (n) [pr, fxA, sd].forEach(a => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }); } };
 };
 const sub = nuvem(220, 3.42), cima = nuvem(260, 3.6);
 const MAX = 460, B = Array.from({ length: MAX }, () => ({ on: false })), livres = B.slice();
 const nova = () => { const b = livres.pop(); if (b) b.on = true; return b; };
 const solta = b => { b.on = false; livres.push(b); };
 // parede para as gotas: a cavidade da câmara (no coração, a placa)
 const rCam = y => { const C = fx.camara, r = C.r(clamp(y, C.y0, C.y1)); return C.zMeia && y < C.yCoracao ? Math.min(r, C.zMeia) : r; };
 const teto = corpos.map(c => Math.min(fx.H - 0.4, ...(fx.divisores || []).filter(y => y > c.y1), ...corpos.filter(o => o.y0 > c.y1).map(o => o.y0)) - 0.1);
 const p = new THREE.Vector3(), dir = new THREE.Vector3(), acc = fontes.map(() => 0);
 const area = corpos.map(c => Math.PI * c.r((c.y0 + c.y1) / 2) ** 2);
 let cupulas = 0, pulso = Math.random() * 9;
 const est = { vivo: false, borbulho: 0, estouros: [] };

 function sopra(F, k, dt, vaz, orc) {
  const c = corpos[F.corpo]; if (!c) return;
  const d = Math.min(F.dCm, 1.5), // tampão de ar maior que isso se parte logo que sai
    vol = Math.PI / 6 * d ** 3; // cm³; vazão da tragada: 300 cm³/s
  const glug = 0.62 + 0.38 * Math.sin(pulso * 6.283 * 5 + k * 2) * Math.sin(pulso * 6.283 * 2.3 + k); // o ar sai aos soluços
  acc[k] += Math.min(210, 300 / vol) * orc * vaz ** 0.7 * glug * dt;
  while (acc[k] >= 1) {
   acc[k] -= 1;
   const b = nova(); if (!b) { acc[k] = 0; return; }
   F.emite(p, dir);
   const r = clamp(d / 2 * (0.4 + 0.85 * Math.random() ** 1.4), 0.045, c.R * 0.45);
   const tr = F.trilho ? F.trilho(p) : null; // recycler: corre pelo tubo antes de chegar no corpo d'água
   Object.assign(b, { e: tr ? 4 : 0, tr, k: 1, c: F.corpo, x: p.x, y: tr ? p.y : Math.max(c.y0 + r * 0.6, p.y), z: p.z, r: tr ? Math.min(r, 0.32) : r, t: 0, seed: Math.random(),
    vx: dir.x * 14 * esc, vy: 2, vz: dir.z * 14 * esc, fum: F.fumaca > 0.02 ? F.fumaca * (0.55 + 0.45 * Math.random()) * (0.5 + 0.5 * F.tom) : 0 });
  }
 }
 function gota(c, x, y, z, vx, vy, vz, r) {
  const b = nova(); if (!b) return;
  Object.assign(b, { e: 2, c, x, y, z, vx, vy, vz, r, t: 0, seed: Math.random(), fum: 0 });
 }
 function estoura(b) {
  est.estouros.push(b.r);
  ondas.golpe(b.c, b.x, b.z, b.r * 1.2, -24 * Math.min(1, b.r / 0.35));
  if (b.r > 0.1 && Math.random() < 0.42 * clamp(corpos[b.c].R / 3, 0.3, 1)) { // o jato no centro da cratera solta gotinhas
   const n = 1 + Math.floor(Math.random() * 2.6);
   for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, vh = 14 * Math.random() * esc;
    gota(b.c, b.x, b.y + b.r * 0.6, b.z, Math.cos(a) * vh, (26 + 42 * Math.random()) * Math.sqrt(esc), Math.sin(a) * vh, clamp(b.r * (0.09 + 0.12 * Math.random()), 0.022, 0.08) * clamp(corpos[b.c].R / 3, 0.45, 1)); }
  }
  solta(b);
 }

 /* pinga água do gelo (gelo.js) no corpo d'água logo abaixo */
 function pinga(x, y, z) {
  let k = -1; corpos.forEach((c, i) => { if (c.y1 < y && (k < 0 || c.y1 > corpos[k].y1)) k = i; });
  if (k >= 0) gota(k, x, y, z, 0, 0, 0, 0.11 * Math.max(0.6, esc));
 }

 // balanço: a água procura ficar perpendicular à gravidade sentida dentro do bong
 const pos0 = new THREE.Vector3(), vel0 = new THREE.Vector3(), pos1 = new THREE.Vector3(), g = new THREE.Vector3(), qI = new THREE.Quaternion(), esq = new THREE.Vector3();
 const vi = new THREE.Vector2(); let quadros = 0;
 const Rmax = Math.max(0.5, ...corpos.map(c => c.R)), pMin = Math.min(9, ...corpos.map(c => c.prof)), W = Math.sqrt(500 * 1.84 / Rmax), limIncl = Math.min(0.8, pMin * 0.8 / Rmax);
 function balanca(dt, grupo) {
  grupo.updateWorldMatrix(true, false);
  grupo.matrixWorld.decompose(pos1, qI, esq); qI.invert();
  g.set(0, -981, 0);
  if (quadros > 1 && dt > 0.004 && pos1.distanceTo(pos0) < 12) {
   const vx = (pos1.x - pos0.x) / dt, vy = (pos1.y - pos0.y) / dt, vz = (pos1.z - pos0.z) / dt;
   g.x -= clamp((vx - vel0.x) / dt, -900, 900); g.y -= clamp((vy - vel0.y) / dt, -500, 900); g.z -= clamp((vz - vel0.z) / dt, -900, 900);
   vel0.set(vx, vy, vz);
  } else vel0.set(0, 0, 0);
  quadros++; pos0.copy(pos1);
  g.applyQuaternion(qI);
  const gy = Math.min(-250, g.y), ax = clamp(-g.x / gy, -limIncl, limIncl), az = clamp(-g.z / gy, -limIncl, limIncl), I = U.uIncl.value;
  const n = 4, h = dt / n;
  for (let i = 0; i < n; i++) { vi.x += (W * W * (ax - I.x) - 0.24 * W * vi.x) * h; vi.y += (W * W * (az - I.y) - 0.24 * W * vi.y) * h; I.x = clamp(I.x + vi.x * h, -limIncl, limIncl); I.y = clamp(I.y + vi.y * h, -limIncl, limIncl); }
  if (Math.hypot(I.x - ax, I.y - az) + vi.length() < 1e-4) { I.set(ax, az); vi.set(0, 0); }
  const forca = vi.length(); // sacudida forte quebra a superfície em ondas menores
  if (forca > 1.5) corpos.forEach((c, i) => { for (let k = 0; k < 3; k++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.R; ondas.golpe(i, Math.cos(a) * r, Math.sin(a) * r, c.R * 0.14, (Math.random() - 0.5) * Math.min(60, forca * 7)); } });
  return Math.min(1, forca / 12);
 }

 /* vaz: força do ar atravessando a água (0 parado, 1 puxada normal) · sujo: tragadas na água (segura espuma)
    orc: parte das bolhas a desenhar (menos no Comparar) · camY: altura da câmera */
 function update(dt, { tempo, vaz, t = 9, sujo = 0, orc = 1, camY = 99, grupo }) {
  est.estouros.length = 0;
  U.uTempo.value = tempo % 1000; pulso += dt;
  const at = aguaMat.attenuationColor; Ub.uCorAgua.value.setRGB(0.12 + 0.88 * at.r, 0.12 + 0.88 * at.g, 0.12 + 0.88 * at.b);
  const bal = dt > 0 ? balanca(dt, grupo) : 0;
  const ar = corpos.map(() => 0);
  fontes.forEach((F, k) => {
   const v = t < F.atraso ? 0 : vaz;
   if (F.corpo >= 0) ar[F.corpo] = Math.max(ar[F.corpo], v);
   if (v > 0.05) sopra(F, k, dt, v, orc);
  });
  corpos.forEach((c, i) => {
   // água com ar dentro ocupa mais espaço: fração de ar = Uar / (Uar + Usubida)
   const uar = 300 * ar[i] / area[i], alvo = Math.min(c.prof * 0.3, 0.9, c.prof * uar / (uar + 45)) + c.extra;
   c.vNivel += ((alvo - c.nivel) * 160 - c.vNivel * 17) * dt; c.nivel += c.vNivel * dt;
   if (Math.abs(alvo - c.nivel) + Math.abs(c.vNivel) < 1e-4) { c.nivel = alvo; c.vNivel = 0; }
   const m = Math.max(Math.min(1, ar[i]), bal);
   c.mexe += (m - c.mexe) * Math.min(1, dt * (m > c.mexe ? 7 : 1.8)); if (c.mexe < 0.002) c.mexe = 0;
   U.uNivel.value.setComponent(i, c.nivel); U.uMexe.value.setComponent(i, c.mexe);
   tampos[i].renderOrder = camY > c.y1 ? 3.45 : 3.41;
  });
  est.borbulho = corpos.length ? Math.max(...corpos.map(c => c.mexe)) : 0;

  const vida = 1 + 2.2 * clamp(sujo / 40, 0, 1); // resina e cinza seguram a espuma
  sub.zera(); cima.zera(); let nC = 0; const cup = [];
  for (let i = 0; i < MAX; i++) {
   const b = B[i]; if (!b.on) continue;
   const c = corpos[b.c]; b.t += dt;
   if (b.e === 0) { // subindo
    const vt = 0.71 * Math.sqrt(981 * Math.max(0.35, 2 * b.r)) * LENTO, k = Math.min(1, dt * 16), d = Math.exp(-dt * 7);
    b.vy += (vt - b.vy) * k; b.vx *= d; b.vz *= d;
    const zz = 5 * esc * Math.min(1, b.r / 0.3); // sobe em zigue-zague
    b.x += (b.vx + Math.sin(b.t * 16 + b.seed * 40) * zz) * dt; b.z += (b.vz + Math.cos(b.t * 14 + b.seed * 25) * zz) * dt; b.y += b.vy * dt;
    const lim = Math.max(0.02, c.r(Math.min(b.y, c.y1)) - b.r * 0.95), m = Math.hypot(b.x, b.z / c.kz);
    if (m > lim) { b.x *= lim / m; b.z *= lim / m; }
    const ys = c.y1 + ondas.alturaEm(b.c, b.x, b.z);
    if (b.y + b.r * 0.55 >= ys) {
     ondas.golpe(b.c, b.x, b.z, b.r * 1.3, 30 * Math.min(1, b.r / 0.35));
     if (cupulas < 120 * orc + 20 && Math.random() < 0.85) { b.e = 1; b.t = 0; b.r *= 1.04; b.vida = (0.07 + 0.55 * Math.random() ** 2.2) * vida * clamp(0.5 / Math.max(b.r, 0.1), 0.6, 2.2); b.vx *= 0.4; b.vz *= 0.4; b.y = ys; }
     else { b.y = ys; estoura(b); continue; }
    }
    const cresce = Math.min(1, 0.35 + b.t * 14);
    sub.poe(b.x, b.y, b.z, b.r * cresce * 1.06, clamp(1 - b.r * 0.55, 0.62, 0.96), 0, b.fum, 1, b.seed);
   } else if (b.e === 1) { // cúpula boiando
    if (b.t > b.vida) { estoura(b); continue; }
    nC++; cup.push(b);
   } else if (b.e === 2) { // gota no ar
    b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y > teto[b.c]) { b.y = teto[b.c]; b.vy = -Math.abs(b.vy) * 0.2; }
    const m = Math.hypot(b.x, b.z), ys = c.y1 + ondas.alturaEm(b.c, b.x, b.z), lim = Math.max(0.05, rCam(b.y) - b.r * 0.5);
    if (b.vy < 0 && b.y < ys) { ondas.golpe(b.c, b.x, b.z, b.r * 2.2, -Math.min(150, Math.abs(b.vy) * (b.r > 0.06 ? 1.1 : 0.4))); solta(b); continue; }
    if (m > lim) { b.x *= lim / m; b.z *= lim / m; b.e = 3; b.t = 0; b.vida = 2 + 4 * Math.random(); }
    cima.poe(b.x, b.y, b.z, b.r, 1, 2, 0, 1, b.seed);
   } else if (b.e === 4) { // no trilho do tubo inline
    const q = b.tr[b.k], dx = q.x - b.x, dy = q.y - b.y, dz = q.z - b.z, d = Math.hypot(dx, dy, dz), passo = (17 + 9 * b.seed) * dt;
    if (d <= passo) { b.x = q.x; b.y = q.y; b.z = q.z; if (++b.k >= b.tr.length) { b.e = 0; b.t = 0.1; b.vy = 12; } }
    else { b.x += dx / d * passo; b.y += dy / d * passo; b.z += dz / d * passo; }
    sub.poe(b.x, b.y, b.z, b.r * Math.min(1, 0.4 + b.t * 9), 0.9, 0, b.fum, 1, b.seed);
   } else { // gota presa no vidro, escorrendo aos trancos
    const v = (b.r > 0.04 ? 0.5 + b.r * 26 * Math.max(0, Math.sin(b.t * 2.3 + b.seed * 9)) : 0.05) * esc;
    b.y -= v * dt; const m = Math.hypot(b.x, b.z), lim = Math.max(0.05, rCam(b.y) - b.r * 0.4); if (m > 0) { b.x *= lim / m; b.z *= lim / m; }
    if (b.t > b.vida || b.y < c.y1 + c.nivel) { solta(b); continue; }
    cima.poe(b.x, b.y, b.z, b.r, 1.25, 2, 0, clamp((b.vida - b.t) * 1.2, 0, 1), b.seed);
   }
  }
  cupulas = nC;
  // espuma: as cúpulas não se atravessam, empurram-se para a parede e boiam na onda
  for (let i = 0; i < cup.length; i++) {
   const a = cup[i];
   for (let j = i + 1; j < cup.length; j++) {
    const b = cup[j]; if (a.c !== b.c) continue;
    const dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * 0.92, d2 = dx * dx + dz * dz;
    if (d2 < m * m && d2 > 1e-7) { const d = Math.sqrt(d2), f = (m - d) / d * 0.25; a.x -= dx * f; a.z -= dz * f; b.x += dx * f; b.z += dz * f; }
   }
   const c = corpos[a.c], m = Math.hypot(a.x, a.z) || 1e-4, foge = (c.mexe * 5 + 1.2) * esc, d = Math.exp(-dt * 4);
   a.vx *= d; a.vz *= d; a.x += (a.vx + a.x / m * foge) * dt; a.z += (a.vz + a.z / m * foge) * dt;
   const lim = Math.max(0.02, c.R - a.r * 0.96), q = Math.hypot(a.x, a.z / c.kz); if (q > lim) { a.x *= lim / q; a.z *= lim / q; }
   a.y = c.y1 + ondas.alturaEm(a.c, a.x, a.z);
   const fim = clamp((a.vida - a.t) * 14, 0, 1);
   cima.poe(a.x, a.y + a.r * 0.12, a.z, a.r * (1.12 - 0.12 * fim), 0.86, 1, a.fum * 0.8, 0.35 + 0.65 * fim, a.seed);
  }
  sub.envia(); cima.envia();
  est.vivo = livres.length < MAX || vi.lengthSq() > 1e-6 || corpos.some(c => c.viva || c.mexe > 0 || Math.abs(c.vNivel) > 1e-3);
  ondas.passo(dt);
 }
 /* água que o gelo derretido soma (ml), no corpo d'água logo abaixo dele */
 function soma(ml, y) {
  let k = -1; corpos.forEach((c, i) => { if (c.y1 < y && (k < 0 || c.y1 > corpos[k].y1)) k = i; });
  if (k >= 0) corpos[k].extra = Math.min(ml / (Math.PI * corpos[k].R ** 2), 1.2);
 }
 function reset() { B.forEach(b => { if (b.on) solta(b); }); acc.fill(0); }
 function dispose() { ondas.dispose(); tampos.forEach(t => t.geometry.dispose()); [sub, cima].forEach(n => n.m.geometry.dispose()); matSup.dispose(); matB.dispose(); }
 return { obj, update, pinga, soma, reset, dispose, get vivo() { return est.vivo; }, get borbulho() { return est.borbulho; }, get estouros() { return est.estouros; } };
}
