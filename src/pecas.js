/* ============================================================
   PEÇAS DE VIDRO — geometrias usadas por makeBong (main.js) para chegar perto das fotos:
   pinças de gelo amassadas na parede, borda grossa do bocal, bowls, encaixe esmerilhado,
   cúpula do tree, grade do matrix, tubo inline e bulbo com furo. Tudo em centímetros.
   ============================================================ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V = (x, y) => new THREE.Vector2(x, y);
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function bezier(p0, p1, p2, p3, n) {
 const out = [];
 for (let i = 1; i <= n; i++) {
  const t = i / n, u = 1 - t;
  out.push(V(u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
             u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y));
 }
 return out;
}
export const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n }, (_, i) => {
 const a = a0 + (a1 - a0) * (i + 1) / n; return V(cx + r * Math.cos(a), cy + r * Math.sin(a));
});

/* ---------- pinças de gelo: o tubo é amassado para dentro em `pincas` pontos ---------- */
const PINCA = { fundo: 0.6, larg: 0.27 }; // profundidade e largura, em raios do tubo
export function amassar(geo, gelo, rt) {
 const p = geo.attributes.position, sg = PINCA.larg * rt, alc = sg * 3.2;
 const mexeu = new Uint8Array(p.count);
 const angs = Array.from({ length: gelo.pincas }, (_, i) => (i / gelo.pincas) * Math.PI * 2 + Math.PI / 6);
 for (let i = 0; i < p.count; i++) {
  const y = p.getY(i) - gelo.alturaCm, x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
  if (Math.abs(y) > alc || r < rt * 0.4) continue;
  let d = 0;
  for (const a of angs) {
   const s = Math.atan2(Math.sin(Math.atan2(z, x) - a), Math.cos(Math.atan2(z, x) - a)) * rt;
   d = Math.max(d, Math.exp(-(s * s + y * y) / (2 * sg * sg)));
  }
  if (d < 0.004) continue;
  const k = Math.max(0.05, r - PINCA.fundo * rt * d) / r;
  p.setXYZ(i, x * k, p.getY(i), z * k); mexeu[i] = 1;
 }
 // só as normais do amassado mudam; o resto (e a emenda do torno) fica como estava
 const antes = geo.attributes.normal.clone();
 geo.computeVertexNormals();
 const n = geo.attributes.normal;
 for (let i = 0; i < n.count; i++) if (!mexeu[i]) n.setXYZ(i, antes.getX(i), antes.getY(i), antes.getZ(i));
 return geo;
}

/* ---------- furo que atravessa o bulbo de frente a fundo (eixo Z, centro em y = yc) ---------- */
export function furar(geo, yc, rh) {
 const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, N = g.attributes.normal.array;
 const pos = [], nor = [];
 for (let t = 0; t < P.length; t += 9) {
  const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cy = (P[t + 1] + P[t + 4] + P[t + 7]) / 3 - yc;
  if (Math.hypot(cx, cy) < rh) continue;
  for (let k = t; k < t + 9; k += 3) {
   const x = P[k], y = P[k + 1] - yc, d = Math.hypot(x, y), f = d < rh && d > 1e-4 ? rh / d : 1; // encosta na beirada
   pos.push(x * f, yc + y * f, P[k + 2]); nor.push(N[k], N[k + 1], N[k + 2]);
  }
 }
 const r = new THREE.BufferGeometry();
 r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
 return r;
}
/* parede do furo: estreita no meio e abre até a superfície do bulbo (eixo Y; girar para Z) */
export function tunel(rh, meia, w) {
 const f = [], n = 24;
 for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; f.push(V(rh - 0.16 * rh * (1 - t ** 4), t * meia)); }
 return new THREE.LatheGeometry([...f, ...f.slice().reverse().map(p => V(p.x + w, p.y)), f[0].clone()], 56);
}

/* ---------- anéis, discos e tubos ---------- */
/* aro de seção retangular arredondada: borda grossa do bocal */
export function aro(rIn, rOut, h, f = 0.18) {
 f = Math.min(f, h * 0.45, (rOut - rIn) * 0.45);
 const q = Math.PI / 2;
 return new THREE.LatheGeometry([V(rIn + f, 0), V(rOut - f, 0), ...arc(rOut - f, f, f, -q, 0, 5), V(rOut, h - f), ...arc(rOut - f, h - f, f, 0, q, 5),
  V(rIn + f, h), ...arc(rIn + f, h - f, f, q, 2 * q, 5), V(rIn, f), ...arc(rIn + f, f, f, 2 * q, 3 * q, 5)], 72);
}
/* bastão maciço de ponta redonda (alça do bowl); r1 afina a ponta */
export function bastao(L, r0, r1 = r0) {
 return new THREE.LatheGeometry([V(0, 0), V(r0, 0), V(r1, L - r1), ...arc(0, L - r1, r1, 0, Math.PI / 2, 8)], 24);
}
/* encaixe fêmea esmerilhado, com a boca reforçada */
export function encaixe(L, r, w) {
 const g = 0.13, h = Math.min(0.42, L * 0.25), rb = r * 0.93;
 return new THREE.LatheGeometry([V(rb - w, 0), V(rb, 0), V(r, L - h - 0.12), V(r + g, L - h), V(r + g, L - 0.08), ...arc(r + g - 0.08, L - 0.08, 0.08, 0, Math.PI / 2, 4),
  V(r - w, L), V(rb - w, 0)], 48);
}
/* bolha achatada oca (h < d) ou esfera na base do encaixe */
export function bolha(d, h, w) {
 const e = h < d * 0.8 ? 0.62 : 1, n = 28, fora = [], dentro = [];
 for (let i = 0; i <= n; i++) {
  const a = -Math.PI / 2 + Math.PI * i / n, c = Math.max(0, Math.cos(a)) ** e, s = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (e < 1 ? 0.8 : 1);
  fora.push(V(d / 2 * c, h / 2 * s)); dentro.unshift(V((d / 2 - w) * c, (h / 2 - w) * s));
 }
 return new THREE.LatheGeometry([...fora, ...dentro], 56);
}
/* cilindro horizontal oco de pontas redondas (recycler inline), eixo Y; girar para X */
export function capsulaOca(L, r, w) {
 const q = Math.PI / 2, fora = [V(0, 0), ...arc(r, r, r, 3 * q, 3 * q, 0), ...arc(0, r, r, -q, 0, 14), V(r, L - r), ...arc(0, L - r, r, 0, q, 14)];
 const ri = r - w, dentro = [V(0, L - w), ...arc(0, L - r, ri, q, 0, 14), V(ri, r), ...arc(0, r, ri, 0, -q, 14)];
 return new THREE.LatheGeometry([...fora, ...dentro], 64);
}
/* gargalo aberto que se abre nas duas pontas (vidro fundido em outra peça) */
export function gargalo(r, L, abre, w) {
 const f = [], n = 16;
 for (let i = 0; i <= n; i++) { const t = i / n, k = Math.abs(t * 2 - 1); f.push(V(r + abre * k ** 3, L * t)); }
 return new THREE.LatheGeometry([...f, ...f.slice().reverse().map(p => V(p.x - w, p.y)), f[0].clone()], 56);
}

/* ---------- percoladores ---------- */
/* cúpula do tree: cogumelo oco, achatado, de borda bem redonda; base em y = 0 */
export function cogumelo(r, h, w = 0.15) {
 const c = (R, A, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 * i / n; return V(R * Math.max(0, Math.cos(a)) ** 0.55, A * Math.sin(a) ** 0.85); });
 const fora = [V(r * 0.86, -h * 0.16), V(r * 0.97, -h * 0.08), ...c(r, h)], dentro = c(r - w, h - w).reverse();
 return new THREE.LatheGeometry([...fora, ...dentro, V(r * 0.86 - w, -h * 0.16), fora[0].clone()], 56);
}
/* grade do matrix: fileiras de tijolinhos de vidro em volta do cilindro; base em y = 0 */
export function tijolos(r, h, fileiras, colunas) {
 const l = 2 * Math.PI * r / colunas * 0.84, a = h / fileiras * 0.84, todos = [];
 for (let j = 0; j < fileiras; j++) for (let i = 0; i < colunas; i++) {
  const g = new RoundedBoxGeometry(l, a, 0.3, 2, Math.min(l, a, 0.3) * 0.28);
  g.translate(0, h * (j + 0.5) / fileiras, r); g.rotateY(i / colunas * Math.PI * 2); todos.push(g);
 }
 return mergeGeometries(todos);
}

/* ---------- pé em sino: disco grosso que sobe curvo até a câmara ---------- */
export function peSino(pe, rc) {
 const R = pe.diametroCm / 2, t = pe.discoCm, e = pe.alturaCm, f = Math.min(0.35, t / 3), rt = rc + 0.04;
 return new THREE.LatheGeometry([V(0, 0), V(R - f, 0), ...arc(R - f, f, f, -Math.PI / 2, 0, 6), V(R, t - f), ...arc(R - f, t - f, f, 0, Math.PI / 2 - 0.12, 6),
  ...bezier(V(R - f, t), V(rc + (R - rc) * 0.45, t + (e - t) * 0.12), V(rt + 0.12, t + (e - t) * 0.25), V(rt, e), 14), V(0, e)], 96);
}

/* ---------- bowl: perfis [fora..., dentro...] com a boca em y = bh ---------- */
export function perfilBowl(tipo, { sr, stem, bw, bh, hole, lip, wb }) {
 const ri = Math.max(0.05, sr - wb * 0.8), fim = [V(ri, Math.min(0.3, bh * 0.15)), V(ri, -stem), V(sr, -stem)];
 if (tipo === 'funil') { // funil reto: haste curta e cone aberto
  const y0 = bh * 0.32;
  return [V(sr, -stem), V(sr, y0), V(bw, bh - lip), ...arc(bw - lip, bh - lip, lip, 0, Math.PI, 8), V(hole, y0 + wb * 0.8), V(ri, y0), V(ri, -stem), V(sr, -stem)];
 }
 // xícara: fundo redondo por fora e cone por dentro
 const y0 = bh * 0.1;
 return [V(sr, -stem), V(sr, y0), ...bezier(V(sr, y0), V(bw * 0.75, y0 + 0.05), V(bw, bh * 0.35), V(bw, bh * 0.75), 14), V(bw, bh - lip),
  ...arc(bw - lip, bh - lip, lip, 0, Math.PI, 8), V(bw - 2 * lip, bh * 0.85), V(hole, bh * 0.38), ...fim];
}
