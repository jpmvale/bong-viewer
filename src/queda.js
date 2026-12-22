/* ============================================================
   QUEDA — física de impacto do vidro, corpo rígido e estilhaços.
   Unidades da simulação: cm, g, s (gravidade 981 cm/s²). Energias em joules.
   O modelo está explicado em docs-tec/fisica-queda.md.
   ============================================================ */
import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';

export const G = 981; // cm/s², gravidade da Terra

/* vidro borossilicato 3.3 (Schott Duran/Borofloat, Corning Pyrex) */
export const VIDRO = {
 E: 64e9,          // módulo de Young, Pa
 rho: 2.23,        // g/cm³
 sigma: 45e6,      // resistência à tração de vidro já manuseado, com riscos de uso (Pa, mediana)
 dinamico: 1.6,    // num impacto a carga dura milissegundos: o vidro aguenta mais que na carga lenta
 weibull: 7        // dispersão da resistência (vidro recozido com riscos: m entre 5 e 10)
};
/* Calibração: a forma da lei (energia ∝ σ²·t²·R/E) vem da casca sob carga concentrada; a constante
   é empírica, ajustada para que um bong de 2 a 3 mm passe de 50% de chance de quebrar por volta de
   10 a 15 cm de queda no porcelanato e um de 5 a 6 mm por volta de 25 a 30 cm (o pior jeito de cair).
   Ver docs-tec/fisica-queda.md. */
const CAL = 16;

export const PISOS = {
 porcelanato: { nome: 'Porcelanato', fator: 1, e: 0.35, mu: 0.4, rolar: 0.6 },
 madeira: { nome: 'Madeira', fator: 1.8, e: 0.3, mu: 0.5, rolar: 1.2 },
 tapete: { nome: 'Tapete', fator: 4.5, e: 0.1, mu: 0.9, rolar: 4 }
};

/* energia (J) que o vidro aguenta no ponto do impacto, com 50% de chance. Com a orientação q:
   batida de topo (na borda de um tubo ou da base, no sentido do eixo) põe a parede em compressão,
   e não em flexão, e aguenta até 3× mais que a batida de lado. */
const _ax = new THREE.Vector3();
export function energiaLimite(zona, piso, q) {
 const t = zona.t / 100, R = zona.R / 100, s = VIDRO.sigma * VIDRO.dinamico;
 const c = zona.eixo && q ? _ax.copy(zona.eixo).applyQuaternion(q).y : 0;
 return CAL * s * s * t * t * R / VIDRO.E * PISOS[piso].fator * (1 + 2 * c * c);
}
/* chance de quebrar com energia E: Weibull na resistência, e energia ∝ σ² */
export const chanceQuebra = (E, U50) => 1 - Math.exp(-Math.LN2 * Math.pow(Math.max(0, E) / U50, VIDRO.weibull / 2));
/* razão de energia para uma dada chance (para a faixa 10%–90%) */
export const razaoPara = p => Math.pow(Math.log(1 / (1 - p)) / Math.LN2, 2 / VIDRO.weibull);

/* ---------------- massa, centro de massa, inércia e pontos de contato ---------------- */
const fechada = g => {
 const p = g.parameters || {};
 switch (g.type) {
  case 'LatheGeometry': { const a = p.points[0], b = p.points[p.points.length - 1]; return a.distanceTo(b) < 1e-6 || (a.x < 1e-6 && b.x < 1e-6); }
  case 'SphereGeometry': return p.phiLength >= Math.PI * 2 - 1e-6 && p.thetaLength >= Math.PI - 1e-6;
  case 'CylinderGeometry': return !p.openEnded;
  case 'TorusGeometry': case 'ExtrudeGeometry': case 'BoxGeometry': return true;
  default: return false;
 }
};

/* b: o objeto de makeBong (core, spec, fx). Devolve tudo no referencial do grupo do bong. */
export function propriedades(b, comAgua) {
 const { core, spec: s, fx } = b;
 core.updateWorldMatrix(true, true);
 const inv = core.matrixWorld.clone().invert(), w = s.paredeMm / 10, H = s.alturaCm;
 let M = 0;
 const S = new THREE.Vector3(), C = new THREE.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0).elements; // ∫ x xᵀ dm
 const somaC = (e, k) => { for (let i = 0; i < 9; i++) C[i] += e[i] * k; };
 const ext = (p, m) => [p.x * p.x * m, p.y * p.x * m, p.z * p.x * m, p.x * p.y * m, p.y * p.y * m, p.z * p.y * m, p.x * p.z * m, p.y * p.z * m, p.z * p.z * m];
 const pontos = [];
 const a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), soma = new THREE.Vector3(), n = new THREE.Vector3();
 core.traverse(o => {
  if (!o.isMesh || !o.material || !o.material.userData.vidro) return;
  const g = o.geometry, pos = g.attributes.position, idx = g.index, mt = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  const fe = fechada(g), tubo = g.type === 'TubeGeometry' || (g.type === 'SphereGeometry' && !fe);
  const tP = o.userData.espessuraCm || (tubo ? Math.min(w, 0.4) : w);
  const vert = (i, v) => v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mt);
  // fechada: soma de tetraedros (origem, a, c, d), com sinal; aberta: casca de espessura tP
  let mV = 0; const sV = new THREE.Vector3(), cV = new Array(9).fill(0);
  const cnt = idx ? idx.count : pos.count;
  for (let i = 0; i + 2 < cnt; i += 3) {
   vert(i, a); vert(i + 1, c); vert(i + 2, d);
   if (fe) {
    const V = a.dot(n.copy(c).cross(d)) / 6;
    if (!V) continue;
    soma.copy(a).add(c).add(d);
    mV += V; sV.addScaledVector(soma, V / 4);
    const k = V / 20;
    [a, c, d].forEach(p => { const e = ext(p, k); for (let j = 0; j < 9; j++) cV[j] += e[j]; });
    const e = ext(soma, k); for (let j = 0; j < 9; j++) cV[j] += e[j];
   } else {
    const area = n.copy(c).sub(a).cross(d.clone().sub(a)).length() / 2, m = area * tP * VIDRO.rho;
    soma.copy(a).add(c).add(d).divideScalar(3);
    M += m; S.addScaledVector(soma, m); somaC(ext(soma, 1), m);
   }
  }
  if (fe) { const sg = Math.sign(mV) * VIDRO.rho; M += mV * sg; S.addScaledVector(sV, sg); somaC(cV, sg); }
  // pontos candidatos a contato, com a zona de vidro de cada um
  const nrm = g.attributes.normal, p = g.parameters || {};
  const maxX = g.type === 'LatheGeometry' ? Math.max(...p.points.map(q => q.x)) : 0;
  const passo = Math.max(1, Math.ceil(pos.count / 2500));
  const peca = o.userData.peca;
  // eixo da peça (torno: Y da geometria; toro: Z), para saber se a batida é de topo ou de lado
  const eixo = g.type === 'LatheGeometry' ? new THREE.Vector3(0, 1, 0) : g.type === 'TorusGeometry' ? new THREE.Vector3(0, 0, 1) : null;
  if (eixo) eixo.transformDirection(mt);
  for (let i = 0; i < pos.count; i += passo) {
   const loc = new THREE.Vector3().fromBufferAttribute(pos, i), P = loc.clone().applyMatrix4(mt);
   let R;
   switch (g.type) {
    case 'LatheGeometry': R = Math.hypot(loc.x, loc.z); if (nrm && Math.abs(nrm.getY(i)) > 0.85) R = Math.max(R, maxX); break; // face plana: placa apoiada na borda
    case 'TubeGeometry': case 'SphereGeometry': R = p.radius; break;
    case 'TorusGeometry': R = p.radius; break;
    default: R = 3;
   }
   P.zona = {
    t: tP, R: THREE.MathUtils.clamp(R, 0.4, 12), eixo,
    nome: peca || (P.y < Math.min(4, H * 0.15) ? 'a base' : P.y > H * 0.86 ? 'o bocal' : 'o corpo')
   };
   pontos.push(P);
  }
 });
 const mVidro = M;
 // água, em fatias de disco
 let mAgua = 0;
 if (comAgua) (fx.aguas || []).forEach(({ y0, y1, r }) => {
  for (let y = y0; y < y1; y += 0.2) {
   const h = Math.min(0.2, y1 - y), yc = y + h / 2, rr = Math.max(0, r(yc)), m = Math.PI * rr * rr * h;
   mAgua += m; M += m; S.y += m * yc;
   C[0] += m * rr * rr / 4; C[8] += m * rr * rr / 4; C[4] += m * yc * yc;
  }
 });
 const com = S.clone().divideScalar(M);
 // inércia em torno do centro de massa: I = tr(Cc)·1 − Cc
 const Cc = C.slice(), cc = ext(com, M);
 for (let i = 0; i < 9; i++) Cc[i] -= cc[i];
 const tr = Cc[0] + Cc[4] + Cc[8];
 const I = new THREE.Matrix3().fromArray(Cc.map((v, i) => (i % 4 === 0 ? tr : 0) - v));
 // só os vértices do fecho convexo podem tocar o chão (hull.vertices guarda todos os pontos)
 const hull = new ConvexHull().setFromPoints(pontos), noFecho = new Set();
 hull.faces.forEach(f => { let e = f.edge; do { noFecho.add(e.head().point); e = e.next; } while (e !== f.edge); });
 const contato = [...noFecho].map(p => ({ r: p.clone().sub(com), zona: p.zona }));
 return { massa: M, massaVidro: mVidro, massaAgua: mAgua, com, I, Iinv: I.clone().invert(), contato };
}

/* massa efetiva no ponto r (relativo ao CM, no mundo) para um impulso na direção n */
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();
function kEfetivo(m, IwInv, r, n) {
 _t1.copy(r).cross(n).applyMatrix3(IwInv);
 return 1 / m + n.dot(_t2.copy(_t1).cross(r));
}
const UP = new THREE.Vector3(0, 1, 0);
const invMundo = (Iinv, q) => { const R = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); return R.clone().multiply(Iinv).multiply(R.transpose()); };

/* ponto mais baixo e altura de queda que dá 50% de chance de quebrar, numa orientação q */
export function limiteNaPose(P, q, piso) {
 let low = null, ly = Infinity;
 const rw = new THREE.Vector3();
 P.contato.forEach(c => { rw.copy(c.r).applyQuaternion(q); if (rw.y < ly - 1e-6) { ly = rw.y; low = { c, rw: rw.clone() }; } });
 const k = kEfetivo(P.massa, invMundo(P.Iinv, q), low.rw, UP), mEf = 1 / k;
 const U = energiaLimite(low.c.zona, piso, q);
 return { h50: U / (mEf / 1000 * 9.81) * 100, U, mEf, zona: low.c.zona, alturaCM: -ly };
}

/* análise para o painel: em pé, deitado e bocal primeiro, e tombar.
   Para cada giro em torno do eixo do bong vale a pior inclinação; entre os giros, a mediana
   (cair deitado bem em cima do bowl é possível, mas não é o caso típico). */
export function analisar(P, piso) {
 const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), qx = new THREE.Quaternion();
 const caso = tilts => {
  const giros = [];
  for (let i = 0; i < 12; i++) {
   let best = null;
   tilts.forEach(t => {
    qy.setFromAxisAngle(UP, i / 12 * Math.PI * 2); qx.setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(t));
    const r = limiteNaPose(P, q.multiplyQuaternions(qx, qy), piso);
    if (!best || r.h50 < best.h50) best = r;
   });
   giros.push(best);
  }
  giros.sort((a, b) => a.h50 - b.h50);
  return { ...giros[6], pior: giros[0] };
 };
 const casos = [
  { id: 'pe', nome: 'Em pé', ...caso([3, -3]) },
  { id: 'lado', nome: 'Deitado', ...caso([84, 90, 96]) },
  { id: 'cabeca', nome: 'Bocal primeiro', ...caso([165, 180]) }
 ];
 const tomb = tombar(P, piso);
 return { casos, tombar: tomb, minimo: Math.min(...casos.map(c => c.h50)) };
}

/* simula o bong tombando de pé (sem quebrar) e devolve a pior chance de quebra nos impactos */
function tombar(P, piso) {
 let pior = { p: 0 };
 for (let k = 0; k < 4; k++) {
  const corpo = new CorpoRigido(P);
  const eixo = new THREE.Vector3(Math.cos(k * Math.PI / 2 + 0.3), 0, Math.sin(k * Math.PI / 2 + 0.3));
  // inclina até passar do ponto de equilíbrio e solta parado
  let ang = 0; const q = new THREE.Quaternion();
  for (; ang < Math.PI / 2; ang += 0.01) { q.setFromAxisAngle(eixo, ang); if (corpo.passouEquilibrio(q)) break; }
  q.setFromAxisAngle(eixo, ang + 0.02);
  corpo.pousar(q, 0, 0);
  corpo.aoImpacto = (E, c) => { const U = energiaLimite(c.zona, piso, corpo.q), p = chanceQuebra(E, U); if (p > pior.p) pior = { p, E, zona: c.zona }; return false; };
  for (let i = 0; i < 240 && !corpo.dorme; i++) corpo.passo(1 / 60, piso);
 }
 return pior;
}

/* ---------------- corpo rígido com contatos pontuais no chão (y = 0) ---------------- */
export class CorpoRigido {
 constructor(P) {
  this.P = P; this.m = P.massa;
  this.x = new THREE.Vector3(); this.q = new THREE.Quaternion();
  this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
  this.dorme = true; this.parado = 0; this.aoImpacto = null;
  this.emContato = new Set(); // contatos do passo anterior: não contam como impacto novo
  this._acc = new Float32Array(P.contato.length);
 }
 /* coloca o bong apoiado no chão com orientação q, centro (x, z) */
 pousar(q, x, z) {
  this.q.copy(q); this.x.set(x, 0, z);
  this.x.y = -this.baixo(); this.v.set(0, 0, 0); this.w.set(0, 0, 0);
  this.dorme = false; this.parado = 0; this.emContato.clear();
 }
 baixo(q = this.q) { let ly = Infinity; const r = new THREE.Vector3(); this.P.contato.forEach(c => { ly = Math.min(ly, r.copy(c.r).applyQuaternion(q).y); }); return ly; }
 passouEquilibrio(q) { // CM fora da área de apoio: o ponto mais baixo já não fica embaixo do CM
  let low = null, ly = Infinity; const r = new THREE.Vector3();
  this.P.contato.forEach(c => { r.copy(c.r).applyQuaternion(q); if (r.y < ly) { ly = r.y; low = r.clone(); } });
  return Math.hypot(low.x, low.z) < 0.05;
 }
 /* transforma o grupo do bong (origem do grupo = origem do modelo) */
 aplicar(group) {
  group.quaternion.copy(this.q);
  group.position.copy(this.P.com).applyQuaternion(this.q).negate().add(this.x);
 }
 velocidadeNo(rw, out = new THREE.Vector3()) { return out.copy(this.w).cross(rw).add(this.v); }
 passo(dt, piso) {
  if (this.dorme) return;
  const pz = PISOS[piso], n = 8, h = dt / n, P = this.P;
  const rw = P.contato.map(() => new THREE.Vector3()), vp = new THREE.Vector3(), tmp = new THREE.Vector3();
  for (let s = 0; s < n; s++) {
   this.v.y -= G * h;
   this.x.addScaledVector(this.v, h);
   const wq = new THREE.Quaternion(this.w.x * h / 2, this.w.y * h / 2, this.w.z * h / 2, 0).multiply(this.q);
   this.q.set(this.q.x + wq.x, this.q.y + wq.y, this.q.z + wq.z, this.q.w + wq.w).normalize();
   let minY = Infinity; const ativos = [];
   P.contato.forEach((c, i) => { rw[i].copy(c.r).applyQuaternion(this.q); const y = this.x.y + rw[i].y; if (y < minY) minY = y; if (y < 0.02) ativos.push(i); });
   if (!ativos.length) { this.emContato.clear(); continue; }
   if (minY < 0) this.x.y -= minY;
   const Iw = invMundo(P.Iinv, this.q);
   // impacto: o contato novo que chega mais rápido
   let imp = null;
   const alvo = new Map();
   ativos.forEach(i => {
    const vn = this.velocidadeNo(rw[i], vp).y;
    alvo.set(i, vn < -40 ? -pz.e * vn : 0);
    if (vn < -25 && !this.emContato.has(i)) {
     const E = 0.5 * vn * vn / kEfetivo(this.m, Iw, rw[i], UP) * 1e-7; // erg → J
     if (!imp || E > imp.E) imp = { E, i, vn };
    }
   });
   if (imp && this.aoImpacto && this.aoImpacto(imp.E, P.contato[imp.i], rw[imp.i].clone().add(this.x), -imp.vn)) return; // quebrou: para aqui
   this.emContato = new Set(ativos);
   // impulsos sequenciais: normal com restituição e atrito de Coulomb
   ativos.forEach(i => { this._acc[i] = 0; });
   for (let it = 0; it < 6; it++) ativos.forEach(i => {
    const r = rw[i];
    this.velocidadeNo(r, vp);
    const k = kEfetivo(this.m, Iw, r, UP);
    const jn = (alvo.get(i) - vp.y) / k, novo = Math.max(0, this._acc[i] + jn), dj = novo - this._acc[i];
    this._acc[i] = novo;
    this.impulso(r, tmp.set(0, dj, 0), Iw);
    this.velocidadeNo(r, vp); vp.y = 0;
    const vt = vp.length();
    if (vt > 1e-4) {
     const t = vp.divideScalar(vt), kt = kEfetivo(this.m, Iw, r, t);
     const jt = Math.min(vt / kt, pz.mu * this._acc[i]);
     this.impulso(r, tmp.copy(t).multiplyScalar(-jt), Iw);
    }
   });
   // resistência ao rolamento e um pouco de amortecimento
   const f = Math.exp(-pz.rolar * h);
   this.w.multiplyScalar(f); this.v.x *= f; this.v.z *= f;
  }
  const lento = this.v.length() < 3 && this.w.length() < 0.15;
  this.parado = lento && this.emContato.size ? this.parado + dt : 0;
  if (this.parado > 0.4) { this.dorme = true; this.v.set(0, 0, 0); this.w.set(0, 0, 0); }
 }
 impulso(r, J, Iw) {
  this.v.addScaledVector(J, 1 / this.m);
  this.w.add(_t1.copy(r).cross(J).applyMatrix3(Iw));
 }
}

/* ---------------- estilhaços ---------------- */
function geoCaco(lados, seed) {
 let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
 const pts = [];
 for (let i = 0; i < lados; i++) {
  const a = (i + rnd() * 0.6) / lados * Math.PI * 2, r = 0.55 + rnd() * 0.45;
  pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
 }
 const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 1, bevelEnabled: false });
 g.translate(0, 0, -0.5); g.computeVertexNormals();
 return g;
}
const GEOS = [geoCaco(3, 7), geoCaco(4, 11), geoCaco(5, 23)];

const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

export class Estilhacos {
 constructor(scene) {
  this.scene = scene; this.obj = new THREE.Group(); scene.add(this.obj);
  this.cacos = []; this.malhas = []; this.mats = new Map(); this.poeira = null; this.gotas = null; this.poca = null;
  this.volta = null; this.ativo = false;
 }
 material(base, w) {
  const k = base.uuid + w.toFixed(2);
  if (!this.mats.has(k)) {
   const m = base.clone(); m.side = THREE.DoubleSide; m.thickness = Math.max(0.2, w);
   m.transmission = 0.93; m.envMapIntensity = 1.5; // a borda quebrada espalha luz
   m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'caco';
   this.mats.set(k, m);
  }
  return this.mats.get(k);
 }
 /* quebra o bong: amostra a superfície do vidro e solta os cacos a partir do ponto de impacto */
 quebrar({ core, group, impacto, energia, corpo, w, H, agua }) {
  this.limpar();
  group.updateWorldMatrix(true, true);
  const invG = group.matrixWorld.clone().invert();
  const tris = []; let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  core.traverse(o => {
   if (!o.isMesh || !o.visible || !o.material || !o.material.userData.vidro) return;
   const g = o.geometry, pos = g.attributes.position, idx = g.index, cnt = idx ? idx.count : pos.count;
   const base = this.material(o.material.userData.base || o.material, w);
   for (let i = 0; i + 2 < cnt; i += 3) {
    const v = j => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(o.matrixWorld);
    a.copy(v(0)); b.copy(v(1)); c.copy(v(2));
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    if (area < 1e-5) continue;
    total += area; tris.push({ a: a.clone(), b: b.clone(), c: c.clone(), area, acc: total, mat: base });
   }
  });
  if (!tris.length) return;
  const sMed = THREE.MathUtils.clamp(0.9 + 2.2 * w, 0.6, H / 7);
  const N = THREE.MathUtils.clamp(Math.round(total / (sMed * sMed * 2.2)), 70, 380);
  const porMat = new Map();
  const vB = Math.min(500, 40 + 140 * Math.sqrt(energia));
  for (let i = 0; i < N; i++) {
   const u = Math.random() * total;
   let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m].acc < u) lo = m + 1; else hi = m; }
   const t = tris[lo];
   let r1 = Math.random(), r2 = Math.random(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
   const p = t.a.clone().addScaledVector(t.b.clone().sub(t.a), r1).addScaledVector(t.c.clone().sub(t.a), r2);
   const nrm = t.b.clone().sub(t.a).cross(t.c.clone().sub(t.a)).normalize();
   const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6.28));
   const s = sMed * (0.35 + Math.pow(Math.random(), 1.6) * 1.5), alon = 0.6 + Math.random() * 1.2;
   const esc = new THREE.Vector3(s * alon, s / alon, w);
   // velocidade: a do corpo naquele ponto + estouro que nasce no impacto e cai com a distância
   const d = p.clone().sub(impacto), dist = d.length();
   const dir = d.normalize().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 1.2)).normalize();
   const vel = corpo.velocidadeNo(p.clone().sub(corpo.x)).multiplyScalar(0.35);
   vel.y = Math.abs(vel.y) * 0.25;
   vel.addScaledVector(dir, vB * (0.25 + Math.random() * 0.9) * Math.exp(-dist / (H * 0.7)) + 25 * Math.random());
   const caco = {
    p, q, esc, v: vel, eixo: new THREE.Vector3().randomDirection(), giro: 6 + Math.random() * 26, parado: false,
    geo: (i % 3), mat: t.mat,
    local: { p: p.clone().applyMatrix4(invG), q: new THREE.Quaternion().setFromRotationMatrix(invG).multiply(q) } // para consertar
   };
   const key = t.mat.uuid + caco.geo;
   if (!porMat.has(key)) porMat.set(key, []);
   porMat.get(key).push(caco);
   this.cacos.push(caco);
  }
  porMat.forEach(lista => {
   const im = new THREE.InstancedMesh(GEOS[lista[0].geo], lista[0].mat, lista.length);
   im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   im.frustumCulled = false; im.castShadow = true;
   lista.forEach((cc, j) => { cc.im = im; cc.j = j; });
   this.obj.add(im); this.malhas.push(im);
  });
  // pó de vidro: faíscas que somem
  const nP = 260, pp = new Float32Array(nP * 3), vv = [];
  for (let i = 0; i < nP; i++) {
   pp.set([impacto.x, impacto.y + 0.3, impacto.z], i * 3);
   vv.push(new THREE.Vector3().randomDirection().setY(Math.random() * 0.9 + 0.1).normalize().multiplyScalar(40 + Math.random() * vB * 0.6));
  }
  const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  this.poeira = new THREE.Points(gP, new THREE.PointsMaterial({ color: 0xe9fbff, size: 0.35, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  this.poeira.userData = { v: vv, t: 0 }; this.poeira.frustumCulled = false; this.obj.add(this.poeira);
  // água: gotas e uma poça que se espalha
  if (agua && agua.volume > 1) {
   const nG = 220, gp = new Float32Array(nG * 3), gv = [];
   for (let i = 0; i < nG; i++) {
    gp.set([agua.centro.x + (Math.random() - 0.5) * 3, agua.centro.y, agua.centro.z + (Math.random() - 0.5) * 3], i * 3);
    gv.push(new THREE.Vector3((Math.random() - 0.5) * 2, 0.4 + Math.random(), (Math.random() - 0.5) * 2).normalize().multiplyScalar(80 + Math.random() * 260));
   }
   const gG = new THREE.BufferGeometry(); gG.setAttribute('position', new THREE.BufferAttribute(gp, 3));
   this.gotas = new THREE.Points(gG, new THREE.PointsMaterial({ color: agua.cor, size: 0.5, transparent: true, opacity: 0.85, depthWrite: false }));
   this.gotas.userData = { v: gv }; this.gotas.frustumCulled = false; this.obj.add(this.gotas);
   const R = THREE.MathUtils.clamp(Math.sqrt(agua.volume / (Math.PI * 0.18)), 4, 70);
   this.poca = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({
    color: agua.cor.clone().multiplyScalar(0.12), roughness: 0.12, metalness: 0, transparent: true, opacity: 0.55, envMapIntensity: 0.25, depthWrite: false
   }));
   this.poca.rotation.x = -Math.PI / 2; this.poca.position.set(agua.centro.x, 0.04, agua.centro.z);
   this.poca.userData = { R, t: 0 }; this.poca.scale.setScalar(0.01); this.obj.add(this.poca);
  }
  this.ativo = true; this.volta = null;
  this.sincroniza();
 }
 sincroniza() {
  const m = new THREE.Matrix4();
  this.cacos.forEach(c => c.im.setMatrixAt(c.j, m.compose(c.p, c.q, c.esc)));
  this.malhas.forEach(im => { im.instanceMatrix.needsUpdate = true; });
 }
 update(dt) {
  if (!this.ativo) return;
  if (this.volta) return this.updateVolta(dt);
  const up = new THREE.Vector3(0, 0, 1), flat = new THREE.Quaternion(), dq = new THREE.Quaternion();
  this.cacos.forEach(c => {
   if (c.parado) return;
   c.v.y -= G * dt;
   c.p.addScaledVector(c.v, dt);
   dq.setFromAxisAngle(c.eixo, c.giro * dt); c.q.premultiply(dq);
   const nz = up.clone().applyQuaternion(c.q), half = 0.5 * (c.esc.z * Math.abs(nz.y) + Math.max(c.esc.x, c.esc.y) * Math.sqrt(Math.max(0, 1 - nz.y * nz.y)));
   if (c.p.y < half) {
    c.p.y = half;
    if (c.v.y < 0) c.v.y *= -0.22;
    c.v.x *= 0.6; c.v.z *= 0.6; c.giro *= 0.55;
    // deita sobre a face mais próxima
    flat.setFromUnitVectors(nz, new THREE.Vector3(0, Math.sign(nz.y) || 1, 0)).multiply(c.q);
    c.q.slerp(flat, 0.25);
    if (c.v.length() < 6 && c.giro < 1.5) { c.parado = true; c.q.copy(flat); c.p.y = c.esc.z / 2 + 0.01; }
   }
  });
  if (this.poeira) {
   const u = this.poeira.userData, p = this.poeira.geometry.attributes.position;
   u.t += dt;
   u.v.forEach((v, i) => { v.y -= G * 0.5 * dt; v.multiplyScalar(1 - 1.5 * dt); p.setXYZ(i, p.getX(i) + v.x * dt, Math.max(0.05, p.getY(i) + v.y * dt), p.getZ(i) + v.z * dt); });
   p.needsUpdate = true; this.poeira.material.opacity = Math.max(0, 1 - u.t / 1.4);
   if (u.t > 1.5) { this.obj.remove(this.poeira); this.poeira.geometry.dispose(); this.poeira = null; }
  }
  if (this.gotas) {
   const p = this.gotas.geometry.attributes.position; let vivas = 0;
   this.gotas.userData.v.forEach((v, i) => {
    if (p.getY(i) <= 0.05 && v.y <= 0) return;
    vivas++; v.y -= G * dt; p.setXYZ(i, p.getX(i) + v.x * dt, Math.max(0.05, p.getY(i) + v.y * dt), p.getZ(i) + v.z * dt);
    if (p.getY(i) <= 0.05) v.set(0, 0, 0);
   });
   p.needsUpdate = true;
   if (!vivas) { this.obj.remove(this.gotas); this.gotas.geometry.dispose(); this.gotas = null; }
  }
  if (this.poca && this.poca.userData.t < 1) {
   const u = this.poca.userData; u.t = Math.min(1, u.t + dt / 1.6);
   this.poca.scale.setScalar(u.R * (1 - Math.pow(1 - u.t, 3)));
  }
  this.sincroniza();
 }
 /* consertar: cada caco volta para o seu lugar no bong em pé; fim() quando o último encaixa */
 consertar(home, fim, rapido) {
  if (!this.ativo) return fim();
  if (this.poeira) { this.obj.remove(this.poeira); this.poeira = null; }
  if (this.gotas) { this.obj.remove(this.gotas); this.gotas = null; }
  const hq = new THREE.Quaternion().setFromRotationMatrix(home);
  let maxT = 0;
  this.cacos.forEach(c => {
   c.de = { p: c.p.clone(), q: c.q.clone() };
   c.para = { p: c.local.p.clone().applyMatrix4(home), q: hq.clone().multiply(c.local.q) };
   c.atraso = rapido ? 0 : Math.random() * 0.45 + Math.min(0.35, c.de.p.distanceTo(c.para.p) / 300);
   c.dur = rapido ? 0.01 : 0.8 + Math.random() * 0.4;
   maxT = Math.max(maxT, c.atraso + c.dur);
  });
  this.volta = { t: 0, maxT, fim, poca: this.poca ? this.poca.scale.x : 0 };
 }
 updateVolta(dt) {
  const V = this.volta; V.t += dt;
  this.cacos.forEach(c => {
   const k = ease(THREE.MathUtils.clamp((V.t - c.atraso) / c.dur, 0, 1));
   c.p.lerpVectors(c.de.p, c.para.p, k);
   c.p.y += Math.sin(Math.PI * k) * (6 + c.de.p.distanceTo(c.para.p) * 0.25);
   c.q.slerpQuaternions(c.de.q, c.para.q, k);
  });
  if (this.poca) { const k = Math.min(1, V.t / (V.maxT * 0.8)); this.poca.scale.setScalar(Math.max(0.01, V.poca * (1 - ease(k)))); this.poca.material.opacity = 0.6 * (1 - k); }
  this.sincroniza();
  if (V.t >= V.maxT) { const f = V.fim; this.limpar(); f(); }
 }
 limpar() {
  this.malhas.forEach(im => { this.obj.remove(im); im.dispose(); });
  [this.poeira, this.gotas, this.poca].forEach(o => { if (o) { this.obj.remove(o); o.geometry.dispose(); } });
  if (this.poca) this.poca.material.dispose();
  this.malhas = []; this.cacos = []; this.poeira = this.gotas = this.poca = null; this.volta = null; this.ativo = false;
 }
}

/* ---------------- piso da área de queda (textura feita em canvas) ---------------- */
export function texturaPiso(tipo, tamCm) {
 const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
 const g = c.getContext('2d'), px = N / tamCm;
 let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
 if (tipo === 'porcelanato') {
  g.fillStyle = '#0d0f11'; g.fillRect(0, 0, N, N);
  const L = 60 * px;
  for (let y = 0; y < N; y += L) for (let x = 0; x < N; x += L) {
   const v = 22 + rnd() * 6; g.fillStyle = `rgb(${v},${v + 4},${v + 7})`; g.fillRect(x + 1.5, y + 1.5, L - 3, L - 3);
   for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.035})`; g.beginPath(); g.ellipse(x + rnd() * L, y + rnd() * L, rnd() * 30 + 6, rnd() * 4 + 1, rnd() * 3, 0, 7); g.fill(); }
  }
  g.strokeStyle = '#08090a'; g.lineWidth = 3;
  for (let k = 0; k <= N; k += L) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, N); g.moveTo(0, k); g.lineTo(N, k); g.stroke(); }
 } else if (tipo === 'madeira') {
  const L = 14 * px;
  for (let y = 0, row = 0; y < N; y += L, row++) {
   let x = -rnd() * 120 * px;
   while (x < N) {
    const len = (70 + rnd() * 80) * px, base = 46 + rnd() * 14;
    g.fillStyle = `rgb(${base + 22},${base},${base - 18})`; g.fillRect(x, y, len, L);
    for (let k = 0; k < 14; k++) { // veios
     g.strokeStyle = `rgba(20,10,4,${0.12 + rnd() * 0.14})`; g.lineWidth = 0.8 + rnd() * 1.6; g.beginPath();
     const yy = y + rnd() * L; g.moveTo(x, yy);
     for (let t = 0; t <= 1; t += 0.1) g.lineTo(x + len * t, yy + Math.sin(t * 6 + k) * (1 + rnd() * 2));
     g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, 2, L);
    x += len;
   }
   g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, y, N, 2);
  }
 } else {
  g.fillStyle = '#2b2730'; g.fillRect(0, 0, N, N);
  for (let k = 0; k < 90000; k++) { const v = 30 + rnd() * 34; g.fillStyle = `rgba(${v + 6},${v},${v + 10},.5)`; g.fillRect(rnd() * N, rnd() * N, 1.6, 1.6); }
  g.strokeStyle = 'rgba(190,160,120,.18)'; g.lineWidth = 6;
  g.strokeRect(N * 0.12, N * 0.12, N * 0.76, N * 0.76); g.lineWidth = 2; g.strokeRect(N * 0.15, N * 0.15, N * 0.7, N * 0.7);
 }
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
 return t;
}
export function mascaraRedonda() {
 const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
 const g = c.getContext('2d'), gr = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N / 2);
 gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000');
 g.fillStyle = gr; g.fillRect(0, 0, N, N);
 return new THREE.CanvasTexture(c);
}
