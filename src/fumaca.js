/* ============================================================
   SIMULAÇÃO DE TRAGADA — fumaça em partículas (as bolhas ficam em agua.js).
   Cada bong ganha um "roteiro" montado a partir da própria geometria (em cm):
   bowl → downstem ou braço lateral → água/percoladores (bolhas) → câmara → gelo → bocal.
   A fumaça começa escura e vai clareando a cada filtragem.

   Truque de render: o material não é `transparent`, então o three.js desenha as partículas
   na lista opaca, que também entra na textura de transmissão do vidro. Assim a fumaça aparece
   por trás do vidro, refratada. A mistura é alfa pré-multiplicada (CustomBlending), que o
   three.js aplica mesmo fora da lista transparente.
   ============================================================ */
import * as THREE from 'three';
import { diamBolha, furosPerc, alimentaPerc } from './ficha.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const MAX = 720;      // partículas de fumaça por bong
const EMBERS = 14;    // brasas no bowl
const TAXA = 125;     // partículas por segundo durante a puxada

export const smokeMaterial = new THREE.ShaderMaterial({
 uniforms: { uH: { value: 800 } },
 vertexShader: /* glsl */`
  uniform float uH;
  attribute float aSize; attribute float aAlpha; attribute float aShade; attribute float aKind;
  varying float vA; varying float vS; varying float vK;
  void main() {
   vec4 mv = modelViewMatrix * vec4(position, 1.0);
   gl_Position = projectionMatrix * mv;
   gl_PointSize = aSize * uH * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z);
   vA = aAlpha; vS = aShade; vK = aKind;
  }`,
 fragmentShader: /* glsl */`
  varying float vA; varying float vS; varying float vK;
  void main() {
   vec2 q = gl_PointCoord * 2.0 - 1.0;
   float d2 = dot(q, q);
   if (d2 > 1.0 || vA <= 0.0) discard;
   vec3 col; float a;
   if (vK < 0.5) {            // fumaça: nuvem macia, escura → clara
    a = exp(-d2 * 3.0) * (1.0 - d2) * vA;
    col = mix(vec3(0.30, 0.24, 0.19), vec3(0.94, 0.96, 0.98), vS);
   } else {                   // brasa: soma luz, não cobre
    a = 0.0;
    col = vec3(1.0, 0.42, 0.1) * exp(-d2 * 3.5) * vA * 2.2;
   }
   gl_FragColor = vec4(col, a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   if (vK < 1.5) gl_FragColor.rgb *= gl_FragColor.a;
  }`,
 blending: THREE.CustomBlending,
 blendEquation: THREE.AddEquation,
 blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
 blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
 transparent: false, depthWrite: false, depthTest: true
});

/* base perpendicular a uma direção: para vertical dá X e Z, para horizontal dá Y e Z */
function frame(t) {
 const n1 = new THREE.Vector3().crossVectors(t, V3(0, 0, 1));
 if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0);
 n1.normalize();
 return [n1, new THREE.Vector3().crossVectors(n1, t).normalize()];
}

/* trecho em que a fumaça escoa por um caminho (com variantes, ex.: um braço do tree por partícula) */
function flow(paths, c0, c1) {
 return {
  k: 'flow', c0, c1,
  paths: paths.map(pts => {
   const cum = [0], fr = [];
   for (let i = 1; i < pts.length; i++) {
    const seg = pts[i].p.clone().sub(pts[i - 1].p);
    cum.push(cum[i - 1] + seg.length());
    fr.push(frame(seg.normalize()));
   }
   fr.push(fr[fr.length - 1]);
   return { pts, cum, fr, len: cum[cum.length - 1] };
  })
 };
}
function sample(path, d, out) {
 const { pts, cum, fr } = path;
 let i = 1;
 while (i < pts.length - 1 && cum[i] < d) i++;
 const a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1] || 1;
 const t = clamp((d - cum[i - 1]) / L, 0, 1);
 out.p.lerpVectors(a.p, b.p, t);
 out.r = a.r + (b.r - a.r) * t;
 out.v = a.v + (b.v - a.v) * t;
 out.f = fr[i - 1];
 return out;
}

/* monta o roteiro da fumaça a partir da geometria do modelo. Cada trecho 'bub' é uma passagem pela
   água: a fumaça some dentro das bolhas (desenhadas em agua.js) e volta quando elas estouram */
function route(s, fx) {
 const scl = clamp(s.alturaCm / 30, 0.35, 1);
 const st = [];
 const pt = (p, r, v = 1) => ({ p, r, v });
 const at = (o, d, k) => o.clone().addScaledVector(d, k);
 const rCh = y => Math.max(0.15, fx.rIn(y) * 0.8);
 const corpoEm = y => fx.aguas.findIndex(a => y >= a.y0 - 0.4 && y <= a.y1 - 0.05);
 const B = fx.bowl;
 const A = [pt(at(B.pos, B.dir, B.bh * 1.3), B.bw * 0.85, 0.7), pt(at(B.pos, B.dir, B.bh * 0.6), B.bw * 0.55),
  pt(at(B.pos, B.dir, B.bh * 0.22), Math.max(0.08, B.hole * 0.8)), pt(at(B.pos, B.dir, -B.stem), B.sr * 0.6)];
 let c = 0, top = 0, pre = A, cIn = 0, prof = 0;
 /* emite(p, dir, vi): ponto e direção de uma bolha; furos: orifícios que dividem o ar; y: altura deles */
 const bubble = (emite, y, furos, trilho) => {
  const corpo = corpoEm(y); if (corpo < 0) return false;
  const a = fx.aguas[corpo], x = { k: 'bub', emite, corpo, top: a.y1, dCm: diamBolha(furos, 2 * a.r(clamp(y, a.y0, a.y1))), atraso: 0.12 + 0.16 * prof++, trilho, fumaca: 0, tom: 0 };
  st.push(x); top = a.y1; return true;
 };
 const ds = fx.ds, tipos = (s.percs || []).filter(p => p.tipo !== 'cupula');

 if (ds) { // downstem: desce reto e borbulha pelos cortes da ponta
  const [n1, n2] = frame(ds.dir);
  A.push(pt(at(ds.bottom, ds.dir, ds.sh * 1.3), ds.r * 0.55));
  st.push(flow([A], 0, 0.06));
  bubble((p, dir) => {
   const a = Math.random() * Math.PI * 2;
   dir.set(0, 0, 0).addScaledVector(n1, Math.cos(a)).addScaledVector(n2, Math.sin(a));
   p.copy(ds.bottom).addScaledVector(ds.dir, ds.sh * (0.5 + Math.random())).addScaledVector(dir, ds.r);
  }, ds.bottom.y + ds.sh, s.junta.tipo === 'borracha' ? 1 : 6);
  c = cIn = 0.55; pre = [];
 } else {
  fx.arm.pts.slice().reverse().forEach(p => A.push(pt(p, fx.arm.r * 0.6)));
  if (!alimentaPerc(s)) { // o braço termina na água da câmara: borbulha na saída dele
   const P = fx.arm.pts, I = fx.inline, fim = P[0], V = P[1] || fim;
   st.push(flow([A], 0, 0.06));
   const ok = I ? bubble((p, dir) => { // tubo inline com fendas: a bolha corre pelo cilindro até o gargalo
    p.lerpVectors(fim, V, 0.05 + 0.9 * Math.random()); p.y += I.ri * 0.8; p.z += (Math.random() < 0.5 ? -1 : 1) * I.ri * 0.7; dir.set(0, 0, 0);
   }, fx.aguas.length ? Math.max(I.yTopo, fx.aguas[0].y0 + 0.1) : 0, 9, p => {
    const z = (Math.random() - 0.5) * I.r * 0.8, g = I.gargalo * 0.5 * (Math.random() * 2 - 1);
    return [p.clone(), new THREE.Vector3(p.x, I.y + I.r * 0.72, z), new THREE.Vector3(g, I.y + I.r * 0.78, z * 0.4), new THREE.Vector3(g, I.yTopo + 0.2, z * 0.2)];
   }) : bubble((p, dir) => {
    const a = Math.random() * Math.PI * 2, r = fx.arm.r * 0.6 * Math.sqrt(Math.random());
    dir.subVectors(fim, V).normalize();
    p.copy(fim).addScaledVector(dir, 0.1); p.y += Math.sin(a) * r * 0.6; p.z += Math.cos(a) * r;
   }, fim.y, s.junta.fendas ? 9 : 1);
   if (ok) c = cIn = 0.5; else { top = fim.y; c = cIn = 0.06; }
   pre = [];
  }
 }
 // percoladores, de baixo para cima
 fx.percs.map((P, i) => [P, (tipos[i] || P).tipo]).sort((a, b) => a[0].y - b[0].y).forEach(([P, tipo]) => {
  const c1 = Math.min(0.85, cIn + 0.06), furos = furosPerc(tipo, P);
  if (P.tipo === 'matrix') {
   const end = pre.length ? pre[pre.length - 1].p : V3(0, top, 0);
   const path = [...pre, pt(V3(end.x * 0.3, end.y, 0), 0.5), pt(V3(0, P.y - 0.2, 0), 0.6), pt(V3(0, P.y + P.h * 0.45, 0), P.r * 0.6)];
   st.push(flow([path], cIn, c1));
   bubble((p, dir) => {
    const a = Math.random() * Math.PI * 2, disco = tipo === 'honeycomb', R = disco ? P.r / 0.7 * 0.88 * Math.sqrt(Math.random()) : P.r + 0.08;
    dir.set(Math.cos(a), 0, Math.sin(a));
    p.set(dir.x * R, disco ? P.y + 0.5 : P.y + P.h * (Math.random() < 0.5 ? 0.3 : 0.62) + (Math.random() - 0.5) * P.h * 0.2, dir.z * R);
    if (disco) dir.set(0, 0, 0);
   }, tipo === 'honeycomb' ? P.y + 0.5 : P.y + P.h * 0.46, furos);
  } else {
   const yd = P.y + P.h - 0.3, arms = [];
   const head = P.divisor // com divisor: a fumaça converge e sobe pelo centro até a cúpula
    ? [...pre, ...[0.15, 0.55, 0.85].map(k => { const y = top + (P.y - 0.4 - top) * k; return pt(V3(0, y, 0), rCh(y) * (1 - k * 0.7), 0.8); }),
       pt(V3(0, P.y, 0), 0.3), pt(V3(0, yd, 0), 0.3)]
    : [...pre, pt(V3(0, yd, 0), 0.5)];
   for (let i = 0; i < P.n; i++) {
    const a = i / P.n * Math.PI * 2 + 0.2, cx = Math.cos(a), cz = Math.sin(a);
    arms.push([...head, pt(V3(cx * P.ra, yd - 0.2, cz * P.ra), 0.18), pt(V3(cx * P.ra, P.armBottom + 0.6, cz * P.ra), 0.18)]);
   }
   st.push(flow(arms, cIn, c1));
   bubble((p, dir) => {
    const a = Math.floor(Math.random() * P.n) / P.n * Math.PI * 2 + 0.2, R = P.ra + 0.34;
    dir.set(Math.cos(a), 0, Math.sin(a));
    p.set(dir.x * R, P.armBottom + 0.6 + (Math.random() - 0.5) * 0.6, dir.z * R);
   }, P.armBottom + 0.6, furos);
  }
  cIn = c = Math.min(0.85, Math.max(c, c + 0.5 - cIn * 0.55));
  pre = [];
 });

 // câmara → (gelo) → bocal
 const H = s.alturaCm;
 const yEnd = fx.neck ? fx.neck.pts[0].y : H - 0.3;
 const ice = s.gelo ? [s.gelo.alturaCm - 0.6, s.gelo.alturaCm + Math.min(2.2, fx.rt * 2) * 3] : null;
 const n = Math.max(2, Math.ceil((yEnd - top) / 0.8)), up = [];
 for (let i = 0; i <= n; i++) {
  const y = top + 0.05 + (yEnd - top - 0.05) * i / n;
  up.push(pt(V3(0, y, 0), rCh(y), ice && y > ice[0] && y < ice[1] ? 0.4 : 1));
 }
 let out, dir;
 if (fx.neck) {
  fx.neck.pts.slice(1).forEach(p => up.push(pt(p, fx.neck.r * 0.75)));
  out = fx.neck.end; dir = fx.neck.dir;
 } else { out = V3(0, H, 0); dir = V3(0, 1, 0); }
 st.push(flow([up], c, 0.96));
 st.push({ k: 'exit', p: out, dir, f: frame(dir), r: fx.rt * 0.75, len: 6 * scl });
 return { st, scl, bowl: B };
}

/* sistema de partículas de um bong */
export function makeSmoke(s, fx) {
 const R = route(s, fx), { st, scl } = R;
 const N = MAX + EMBERS;
 const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
 const shade = new Float32Array(N), kind = new Float32Array(N);
 const geo = new THREE.BufferGeometry();
 const attr = (name, arr, k) => { const a = new THREE.BufferAttribute(arr, k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
 const aPos = attr('position', pos, 3), aSize = attr('aSize', size, 1), aAlpha = attr('aAlpha', alpha, 1);
 const aShade = attr('aShade', shade, 1), aKind = attr('aKind', kind, 1);
 const obj = new THREE.Points(geo, smokeMaterial);
 obj.frustumCulled = false; obj.renderOrder = 5; obj.visible = false;

 // brasas fixas no fundo do bowl
 const B = R.bowl, [b1, b2] = frame(B.dir), embers = [];
 for (let i = 0; i < EMBERS; i++) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * B.bw * 0.42;
  const p = B.pos.clone().addScaledVector(B.dir, B.bh * (0.45 + Math.random() * 0.15)).addScaledVector(b1, Math.cos(a) * r).addScaledVector(b2, Math.sin(a) * r);
  pos.set([p.x, p.y, p.z], (MAX + i) * 3); kind[MAX + i] = 2; size[MAX + i] = B.bw * (0.3 + Math.random() * 0.3);
  embers.push(Math.random() * 10);
 }

 const P = Array.from({ length: MAX }, () => ({ on: false }));
 const tmp = { p: new THREE.Vector3(), r: 0, v: 1, f: null }, q = new THREE.Vector3();
 const vBase = 15 * scl, rRef = 0.9 * scl;
 const eP = new THREE.Vector3(), eD = new THREE.Vector3(), fontes = st.filter(q => q.k === 'bub');
 let acc = 0, live = 0;

 function enter(p, i) {
  p.st = i;
  const S = st[i];
  if (!S) { p.on = false; return; }
  if (S.k === 'flow') {
   const prev = st[i - 1];
   p.vi = Math.floor(Math.random() * S.paths.length);
   p.d = 0;
   p.kind = 0;
   if (prev && prev.k === 'bub') { // começa a nuvem onde a bolha estourou
    const path = S.paths[p.vi], [n1, n2] = path.fr[0], r0 = Math.max(0.1, path.pts[0].r);
    q.set(p.x, p.y, p.z).sub(path.pts[0].p);
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()); // metade onde estourou, metade espalhada
    p.ox = (q.dot(n1) / r0 + Math.cos(a) * rr) / 2; p.oy = (q.dot(n2) / r0 + Math.sin(a) * rr) / 2;
    const m = Math.hypot(p.ox, p.oy); if (m > 0.95) { p.ox *= 0.95 / m; p.oy *= 0.95 / m; }
   }
  } else if (S.k === 'bub') { // viaja escondida na bolha e reaparece num ponto da superfície
   S.emite(eP, eD);
   const lim = Math.max(0.1, fx.aguas[S.corpo].r(S.top) * 0.85), a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * lim * 0.5;
   p.x = eP.x + eD.x * 0.6 + Math.cos(a) * r; p.y = S.top; p.z = eP.z + eD.z * 0.6 + Math.sin(a) * r;
   const m = Math.hypot(p.x, p.z); if (m > lim) { p.x *= lim / m; p.z *= lim / m; }
   p.d = 0; p.dur = 0.12 + Math.max(0, S.top - eP.y) / 14 + 0.35 * Math.random() ** 2;
   p.c = st[i - 1] ? st[i - 1].c1 : 0;
  } else { p.d = 0; p.kind = 0; }
 }

 function spawn() {
  const p = P.find(o => !o.on);
  if (!p) return;
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
  Object.assign(p, { on: true, age: 0, ox: Math.cos(a) * r, oy: Math.sin(a) * r, sf: 0.75 + Math.random() * 0.7, seed: Math.random(), c: 0 });
  enter(p, 0);
 }

 function update(dt, t, S, emitting) {
  if (emitting) { acc += TAXA * (0.45 + 0.55 * scl) * dt * Math.min(1, S); while (acc >= 1) { spawn(); acc -= 1; } } else acc = 0;
  live = 0; fontes.forEach(q => { q.n = 0; });
  for (let i = 0; i < MAX; i++) {
   const p = P[i];
   if (!p.on) { size[i] = 0; alpha[i] = 0; continue; }
   p.age += dt;
   const stg = st[p.st];
   let x, y, z, sz, al, sh = p.c; const k = 0;
   if (stg.k === 'flow') {
    const path = stg.paths[p.vi];
    sample(path, p.d, tmp);
    const sp = vBase * clamp(rRef / Math.max(0.05, tmp.r), 0.22, 1.5) * tmp.v * Math.max(S, 0.03);
    p.d += sp * dt;
    const w = (p.seed - 0.5) * 2.4 * dt, cw = Math.cos(w), sw = Math.sin(w); // redemoinho leve
    [p.ox, p.oy] = [p.ox * cw - p.oy * sw, p.ox * sw + p.oy * cw];
    const [n1, n2] = tmp.f, j = 1 + Math.sin(p.age * 3 + p.seed * 20) * 0.12;
    x = tmp.p.x + (n1.x * p.ox + n2.x * p.oy) * tmp.r * j;
    y = tmp.p.y + (n1.y * p.ox + n2.y * p.oy) * tmp.r * j;
    z = tmp.p.z + (n1.z * p.ox + n2.z * p.oy) * tmp.r * j;
    const u = clamp(p.d / path.len, 0, 1);
    p.c = sh = stg.c0 + (stg.c1 - stg.c0) * u;
    sz = (tmp.r * 1.35 + 0.3 * scl) * p.sf;
    al = (0.8 - 0.55 * sh) * clamp(0.8 * scl / sz, 0.22, 1) * Math.min(1, p.age / 0.3);
    if (p.d >= path.len) { p.x = x; p.y = y; p.z = z; enter(p, p.st + 1); }
   } else if (stg.k === 'bub') {
    p.d += dt; stg.n++; stg.tom = p.c;
    if (p.d >= p.dur) enter(p, p.st + 1);
    x = p.x; y = p.y; z = p.z; sz = 0; al = 0;
   } else { // saindo pelo bocal: abre e some
    p.d += vBase * 0.9 * Math.max(S, 0.35) * dt;
    const u = p.d / stg.len, [n1, n2] = stg.f, spread = stg.r * (1 + u * 2.2);
    x = stg.p.x + stg.dir.x * p.d + (n1.x * p.ox + n2.x * p.oy) * spread;
    y = stg.p.y + stg.dir.y * p.d + (n1.y * p.ox + n2.y * p.oy) * spread;
    z = stg.p.z + stg.dir.z * p.d + (n1.z * p.ox + n2.z * p.oy) * spread;
    sh = 1; sz = stg.r * (1.4 + u * 2.5) * p.sf; al = 0.2 * (1 - u) * (1 - u);
    if (u >= 1) p.on = false;
   }
   if (!p.on) { size[i] = 0; alpha[i] = 0; continue; }
   live++;
   pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
   size[i] = sz; alpha[i] = al; shade[i] = sh; kind[i] = k;
  }
  fontes.forEach(q => { q.fumaca += (Math.min(1, q.n / 9) - q.fumaca) * Math.min(1, dt * 6); }); // quanto de fumaça as bolhas carregam
  // brasas: acendem na puxada e apagam devagar
  const glow = t < 4.2 ? Math.min(1, t / 0.4) : Math.exp(-(t - 4.2) * 1.2);
  for (let i = 0; i < EMBERS; i++) alpha[MAX + i] = glow * (0.55 + 0.45 * Math.sin(t * 11 + embers[i] * 7)) * (0.6 + 0.4 * Math.sin(t * 3.1 + embers[i]));
  aPos.needsUpdate = aSize.needsUpdate = aAlpha.needsUpdate = aShade.needsUpdate = aKind.needsUpdate = true;
  return live;
 }
 function reset() { P.forEach(p => { p.on = false; }); acc = 0; size.fill(0, 0, MAX); alpha.fill(0); aSize.needsUpdate = aAlpha.needsUpdate = true; fontes.forEach(q => { q.fumaca = 0; }); }
 return { obj, update, reset, fontes };
}
