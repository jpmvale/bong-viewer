/* ============================================================
   CENÁRIOS — onde o bong está: estúdio (o fundo escuro de sempre), mesa de sala à noite,
   mesa ao ar livre com sol, e neon.

   Cada cenário é uma salinha de verdade, em cm, feita de primitivas e texturas de canvas (nada
   baixado: a CSP só aceita a própria origem). A salinha é fotografada uma vez, do tampo da mesa,
   num cubemap HDR que vira duas coisas: o fundo desfocado e o reflexo do vidro. Por isso o que
   aparece refletido no bong é o mesmo cômodo que está atrás dele. Só o tampo, os objetos e o
   chão em volta da mesa são geometria viva na cena.

   O tampo é y = 0, igual ao chão do estúdio. No teste de queda a mesa some e entra um piso.
   ============================================================ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const CENARIOS = {
 estudio: { nome: 'Estúdio' },
 sala: {
  nome: 'Sala', monta: montaSala, olho: 78, borrao: 0.1, fundo: 1, reflexo: 1.35, exposicao: 1.1, vidro: 0.9,
  sol: { cor: 0xffe0bd, forca: 2.2, dir: [-26, 46, 20], sombra: 0.6 },
  contra: { cor: 0x9db9e8, forca: 0.9, dir: [38, 22, -28] }, ceu: [0xffe6cc, 0x2a1a10, 0.35],
  mancha: 0.75, piso: { cor: 0x4b4038, nevoa: 0xa07f5c }, pisoTeste: 1.2,
  mesa: { raio: 7, alto: 3.4, material: madeira }, objetos: objetosSala, chao: 0x3a2a1e
 },
 dia: {
  nome: 'Luz do dia', monta: montaDia, olho: 60, borrao: 0.09, fundo: 0.95, reflexo: 1, exposicao: 0.85, vidro: 0.86, claro: true,
  sol: { cor: 0xfff1d8, forca: 3.6, dir: [34, 36, 14], sombra: 0.62 },
  contra: { cor: 0xcfe6ff, forca: 0.7, dir: [-35, 25, -30] }, ceu: [0xdcecff, 0x9aa37c, 0.3],
  mancha: 0.45, piso: { cor: 0x8f8b82, nevoa: 0x98a886 }, pisoTeste: 3.2,
  mesa: { raio: 14, alto: 3, material: granilite }, objetos: objetosDia, chao: 0x8a8272
 },
 neon: {
  nome: 'Neon', monta: montaNeon, olho: 70, borrao: 0.06, fundo: 1, reflexo: 1.2, exposicao: 1.15,
  sol: { cor: 0xff6fd0, forca: 3.2, dir: [-34, 34, 22], sombra: 0.5 },
  contra: { cor: 0x35d6ff, forca: 4, dir: [36, 26, -26] }, ceu: [0x7a5dff, 0x1a0f30, 1.1],
  mancha: 0.9, piso: { cor: 0x2a2142, nevoa: 0x5a1c86 }, pisoTeste: 3.5,
  mesa: { raio: 5, alto: 2.4, material: laca, fita: true }, objetos: null, chao: 0x0c0914
 }
};

/* ---------------- texturas ---------------- */
function sorteador(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/* ruído de valor que se repete a cada n células */
function ruido(n, semente) {
 const r = sorteador(semente), g = Float32Array.from({ length: n * n }, r), m = v => ((v % n) + n) % n;
 return (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = g[m(yi) * n + m(xi)], b = g[m(yi) * n + m(xi + 1)], c = g[m(yi + 1) * n + m(xi)], d = g[m(yi + 1) * n + m(xi + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
 };
}
function tela(w, h, pinta) {
 const c = document.createElement('canvas'); c.width = w; c.height = h;
 pinta(c.getContext('2d'), w, h);
 return c;
}
function textura(c, cm, cor = true) {
 const t = new THREE.CanvasTexture(c);
 t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(1 / cm, 1 / cm); t.anisotropy = 8;
 if (cor) t.colorSpace = THREE.SRGBColorSpace;
 return t;
}
/* nogueira: anéis esticados ao longo do tampo, poros finos */
function madeira() {
 const N = 1024, n1 = ruido(16, 11), n2 = ruido(64, 29), n3 = ruido(256, 53);
 const claro = [158, 118, 84], escuro = [84, 57, 40];
 const c = tela(N, N, g => {
  const im = g.createImageData(N, N), d = im.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
   const u = x / N, v = y / N;
   const curva = n1(u * 3, v * 7) * 2.2 + n2(u * 5, v * 22) * 0.35;
   const anel = 0.5 + 0.5 * Math.sin((v * 13 + curva) * 6.283);
   const poro = n3(u * 34, v * 256), fio = n3(u * 9, v * 170);
   let k = 0.3 + 0.3 * anel * anel + 0.28 * fio - (poro > 0.72 ? (poro - 0.72) * 1.1 : 0);
   k = Math.min(1, Math.max(0, k));
   const i = (y * N + x) * 4;
   for (let j = 0; j < 3; j++) d[i + j] = escuro[j] + (claro[j] - escuro[j]) * k;
   d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
 });
 const map = textura(c, 90);
 return new THREE.MeshPhysicalMaterial({ map, bumpMap: map, bumpScale: 0.6, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.8 });
}
/* granilite claro: pedrinhas de vários tons no cimento */
function granilite() {
 const N = 1024, r = sorteador(77), cores = ['#8d8578', '#b9a78e', '#5f625f', '#c98f6c', '#efe9de', '#a5aca6'];
 const c = tela(N, N, g => {
  g.fillStyle = '#b9b1a4'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) {
   const x = r() * N, y = r() * N, t = 2 + r() ** 3 * 15, k = 5 + Math.floor(r() * 3), a0 = r() * 6.3;
   g.globalAlpha = 0.55 + r() * 0.4; g.fillStyle = cores[Math.floor(r() * cores.length)]; g.beginPath();
   for (let j = 0; j < k; j++) { const a = a0 + j / k * 6.283, q = t * (0.6 + r() * 0.5); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
   g.fill();
  }
 });
 return new THREE.MeshStandardMaterial({ map: textura(c, 60), roughness: 0.55, envMapIntensity: 0.55 });
}
/* laca preta quase espelhada: reflete os tubos de neon */
function laca() {
 return new THREE.MeshPhysicalMaterial({ color: 0x4a3f66, metalness: 0.75, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1 });
}

/* ---------------- peças das salinhas ---------------- */
const luz = (cor, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(k) }); // acima de 1 = fonte de luz (HDR)
const fosco = (cor, rugoso = 0.9) => new THREE.MeshStandardMaterial({ color: cor, roughness: rugoso });
function peca(g, geo, mat, x, y, z, gira = 0) {
 const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = gira; g.add(m); return m;
}
const caixa = (g, w, h, d, mat, x, y, z, gira) => peca(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z, gira);
const almofada = (g, w, h, d, r, mat, x, y, z, gira) => peca(g, new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z, gira);
function ponto(g, cor, forca, x, y, z) { const l = new THREE.PointLight(cor, forca, 0, 2); l.position.set(x, y, z); g.add(l); return l; }
function comodo(g, w, h, d, y0, parede, chao, teto) {
 const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [parede, parede, teto, chao, parede, parede]);
 m.material.forEach(k => { k.side = THREE.BackSide; });
 m.position.y = y0 + h / 2; g.add(m);
}

function montaSala() {
 const g = new THREE.Scene(), Y = -44, r = sorteador(5);
 comodo(g, 620, 270, 560, Y, fosco(0xb59f88), fosco(0x7d5d43, 0.6), fosco(0xb8a48e));
 g.add(new THREE.HemisphereLight(0xfff0de, 0x6b5442, 1.5));
 // sofá na parede do fundo
 const tec = fosco(0x4d6a68), tec2 = fosco(0x5b7a77);
 almofada(g, 250, 40, 92, 9, tec, -20, Y + 25, -205);
 almofada(g, 250, 50, 26, 10, tec, -20, Y + 62, -244);
 [-1, 1].forEach(s => almofada(g, 26, 60, 92, 10, tec, -20 + s * 125, Y + 34, -205));
 [-1, 0, 1].forEach(i => almofada(g, 74, 44, 20, 9, tec2, -20 + i * 76, Y + 66, -224));
 peca(g, new THREE.CylinderGeometry(150, 150, 1.5, 64), fosco(0xcfc0a8), -60, Y + 1, -90);
 almofada(g, 42, 42, 14, 6, fosco(0xc9793f), -92, Y + 66, -204, 0.25);
 almofada(g, 42, 42, 14, 6, fosco(0xe6d3b4), 55, Y + 66, -204, -0.3);
 // quadros
 [[-110, 0xd9b38a, 0x3b5a66], [-20, 0xe7dcc8, 0xb5533a], [70, 0x2f4650, 0xe0a052]].forEach(([x, a, b]) => {
  caixa(g, 62, 84, 3, fosco(0x1d1712), x, Y + 160, -277); caixa(g, 54, 76, 3, fosco(a), x, Y + 160, -276);
  peca(g, new THREE.CircleGeometry(17, 32), fosco(b), x, Y + 154, -274);
 });
 // abajur de chão e luminária: as luzes quentes que brilham no vidro
 const abajur = (x, z, h, R, k) => {
  peca(g, new THREE.CylinderGeometry(1.2, 1.2, h, 10), fosco(0x2a211a, 0.4), x, Y + h / 2, z);
  peca(g, new THREE.CylinderGeometry(R * 0.72, R, R * 1.3, 32, 1, true), Object.assign(luz(0xffb56b, k), { side: THREE.DoubleSide }), x, Y + h, z);
  ponto(g, 0xffc48c, 46000, x, Y + h, z + (z < 0 ? 28 : -28));
 };
 abajur(-196, -215, 128, 24, 7); abajur(150, -205, 155, 25, 8); abajur(-262, 90, 130, 20, 8);
 // estante com livros à esquerda
 const mad = fosco(0x4b3322, 0.6), capas = [0xa8462f, 0x31525c, 0xd6b27a, 0x5c6b45, 0xe5ddcf, 0x7a3b4b, 0x23303a];
 for (let i = 0; i < 6; i++) {
  caixa(g, 34, 3, 190, mad, -290, Y + 20 + i * 38, -90);
  for (let z = -180; z < -4 && i < 5;) { const e = 3 + r() * 5, h = 20 + r() * 10; if (r() < 0.86) caixa(g, 20, h, e, fosco(capas[Math.floor(r() * 7)], 0.7), -290, Y + 22 + i * 38 + h / 2, z); z += e + 0.4 + (r() < 0.07 ? 20 : 0); }
 }
 // janela à direita, com o azul do fim de tarde
 caixa(g, 4, 178, 214, fosco(0xe8ddcd), 308, Y + 140, -20);
 [-1, 1].forEach(s => caixa(g, 5, 164, 96, luz(0x5f86c9, 2.1), 306, Y + 140, -20 + s * 51));
 [-1, 1].forEach(s => { for (let i = 0; i < 5; i++) peca(g, new THREE.CylinderGeometry(7, 7, 210, 12), fosco(0xd9c6ac), 298, Y + 130, -20 + s * (112 + i * 11)); });
 // planta
 peca(g, new THREE.CylinderGeometry(20, 15, 34, 24), fosco(0xd8cbb8), 232, Y + 17, -215);
 folhas(g, 232, Y + 60, -215, 34, 60, 0x3f6b3c, r);
 // atrás da câmera: aparador, luz de teto suave (o reflexo principal na frente do vidro)
 caixa(g, 190, 50, 40, mad, 30, Y + 25, 255);
 caixa(g, 128, 74, 4, fosco(0x0b0c0e, 0.3), 30, Y + 98, 268);
 caixa(g, 120, 3, 34, luz(0xffdcb0, 5.5), -40, Y + 262, 120);
 caixa(g, 46, 3, 46, luz(0xffdcb0, 8), 130, Y + 262, -40);
 ponto(g, 0xffe0bd, 42000, 0, Y + 220, 60);
 return g;
}
function folhas(g, x, y, z, n, R, cor, r) {
 const geo = new THREE.SphereGeometry(1, 10, 8), a = fosco(cor), b = fosco(new THREE.Color(cor).multiplyScalar(0.6));
 for (let i = 0; i < n; i++) {
  const m = peca(g, geo, i % 2 ? a : b, x + (r() - 0.5) * R, y + r() * R, z + (r() - 0.5) * R);
  m.scale.set(4, 16 + r() * 8, 1.5); m.rotation.set((r() - 0.5) * 2, r() * 6, (r() - 0.5) * 2);
 }
}

function montaDia() {
 const g = new THREE.Scene(), Y = -74, r = sorteador(19);
 // céu com nuvens leves: gradiente em HDR
 g.add(new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vD;
   float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
   float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
   void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0);
    vec3 c = mix(vec3(0.86, 0.95, 1.02), vec3(0.16, 0.38, 0.82), pow(y, 0.55));
    vec2 p = d.xz / (y + 0.18) * 1.4; float f = n(p) * 0.55 + n(p * 2.3) * 0.3 + n(p * 5.1) * 0.15;
    c = mix(c, vec3(1.35), smoothstep(0.52, 0.8, f) * smoothstep(0.02, 0.25, y) * 0.85);
    gl_FragColor = vec4(c, 1.0); }`
 })));
 const sol = new THREE.DirectionalLight(0xfff0d4, 3.2); sol.position.set(30, 44, 22); g.add(sol);
 g.add(new THREE.HemisphereLight(0xdcecff, 0x7f9455, 2.6));
 const disco = peca(g, new THREE.SphereGeometry(190, 24, 16), luz(0xfff2dc, 38), 0, 0, 0);
 disco.position.set(30, 44, 22).setLength(3000);
 // gramado, deque e copas de árvore em volta
 peca(g, new THREE.CircleGeometry(3600, 64), fosco(0x6d8a45), 0, Y - 14, 0).rotation.x = -Math.PI / 2;
 for (let i = -9; i <= 9; i++) caixa(g, 700, 6, 21, fosco([0xb08a62, 0xa57f58, 0xb9946c][(i + 9) % 3]), 0, Y - 3, i * 22);
 const copa = new THREE.IcosahedronGeometry(1, 3), verdes = [0x6f9448, 0x8bab55, 0x567d42, 0xa9bd66, 0x4b7043].map(c => fosco(c));
 for (let i = 0; i < 520; i++) {
  const a = r() * Math.PI * 2, R = 430 + r() * 900, t = 30 + r() * 62;
  const m = peca(g, copa, verdes[Math.floor(r() * 5)], Math.cos(a) * R, Y + t * 0.4 + r() * r() * (R - 380) * 0.3, Math.sin(a) * R);
  m.scale.set(t, t * (0.7 + r() * 0.4), t);
 }
 // muro branco e vasos: dão bordas claras e escuras para o vidro refletir
 caixa(g, 16, 120, 420, fosco(0xe9e3d8), -400, Y + 50, 140);
 [[300, -240, 0xc26a42], [-250, -150, 0xd9d2c5], [-120, -290, 0xc26a42], [330, 190, 0xb75f3b]].forEach(([x, z, c]) => {
  peca(g, new THREE.CylinderGeometry(30, 22, 50, 24), fosco(c), x, Y + 25, z); folhas(g, x, Y + 62, z, 40, 70, 0x4f7a3a, r);
 });
 return g;
}

function montaNeon() {
 const g = new THREE.Scene(), Y = -74, r = sorteador(41);
 comodo(g, 640, 300, 640, Y, fosco(0x5a4a80, 0.7), fosco(0x2c2444, 0.35), fosco(0x1a1526));
 g.add(new THREE.HemisphereLight(0x7a5cff, 0x2a1450, 0.9));
 const tubo = (pts, cor, k, fechado) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!fechado, 'catmullrom', fechado ? 0.5 : 0), 160, 2.6, 8, !!fechado), luz(cor, k)));
 const V = (x, y, z) => new THREE.Vector3(x, y, z);
 const aro = (cx, cy, z, R, cor, k) => tubo(Array.from({ length: 24 }, (_, i) => V(cx + Math.cos(i / 24 * 6.283) * R, cy + Math.sin(i / 24 * 6.283) * R, z)), cor, k, true);
 // parede do fundo: aro magenta com raio ciano; laterais com barras
 aro(-190, Y + 96, -312, 74, 0xff2fa8, 11); aro(-190, Y + 96, -312, 60, 0x7a3bff, 8);
 tubo([V(-4, Y + 206, -312), V(-44, Y + 122, -312), V(2, Y + 122, -312), V(-40, Y + 24, -312)], 0x1fe0ff, 13);
 for (let i = 0; i < 4; i++) caixa(g, 2, 150, 5, luz([0x1fe0ff, 0x4d6bff, 0x9b3bff, 0xff2fa8][i], 9), 316, Y + 130, -190 + i * 52);
 for (let i = 0; i < 3; i++) caixa(g, 2, 5, 230 - i * 50, luz([0xff2fa8, 0xff6a3d, 0xffb03b][i], 9), -316, Y + 40 + i * 34, -90);
 // janela com a cidade atrás da câmera: pontinhos que viram bokeh
 for (let i = 0; i < 260; i++) {
  const t = 1.5 + r() * 2.5; caixa(g, t, t, 1, luz([0xffc27a, 0xff7fc8, 0x7fd8ff, 0xfff0d0][Math.floor(r() * 4)], 4 + r() * 9), (r() - 0.5) * 480, Y + 40 + r() ** 1.6 * 190, 316);
 }
 caixa(g, 150, 2, 14, luz(0xc9a4ff, 7), 0, Y + 296, 110); caixa(g, 14, 2, 130, luz(0x8fe8ff, 6), 150, Y + 296, 20);
 ponto(g, 0xff2fa8, 90000, -190, Y + 96, -262); ponto(g, 0x1fe0ff, 80000, -20, Y + 120, -262);
 ponto(g, 0x5a6bff, 40000, 270, Y + 130, -110); ponto(g, 0xff5a7a, 60000, -262, Y + 80, -90); ponto(g, 0x9a7bff, 26000, 0, Y + 220, 120);
 return g;
}

/* ---------------- objetos em cima da mesa: dão noção de tamanho ---------------- */
function objetosSala() {
 const g = new THREE.Group();
 const livro = (w, h, d, cor, y, gira) => { // capa e miolo
  const L = new THREE.Group(), c = fosco(cor, 0.6);
  caixa(L, w, 0.25, d, c, 0, 0.125, 0); caixa(L, w, 0.25, d, c, 0, h - 0.125, 0); caixa(L, 0.3, h, d, c, -w / 2 + 0.15, h / 2, 0);
  caixa(L, w - 0.7, h - 0.5, d - 0.6, fosco(0xe9dfca), 0, h / 2, 0); L.position.y = y; L.rotation.y = gira; g.add(L);
 };
 livro(15, 2.6, 22, 0x2f4d57, 0, 0.35); livro(13.5, 1.8, 20, 0xb4552f, 2.6, 0.12);
 const p = [[0, 0], [3.4, 0], [3.9, 0.4], [4.1, 9], [4, 9.3], [3.75, 9.1], [3.55, 1], [0, 0.8]].map(q => new THREE.Vector2(...q));
 const cer = new THREE.MeshPhysicalMaterial({ color: 0xe8dcc8, roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
 const x = 0.5, y = 4.4;
 peca(g, new THREE.LatheGeometry(p, 48), cer, x, y, 1);
 peca(g, new THREE.CircleGeometry(3.7, 40), fosco(0x2a150b, 0.2), x, y + 7.6, 1).rotation.x = -Math.PI / 2;
 peca(g, new THREE.TorusGeometry(2.5, 0.55, 12, 32), cer, x + 4.7, y + 4.8, 1).scale.set(0.8, 1.15, 1);
 g.userData.raio = 14;
 return g;
}
function objetosDia() { // suculenta num vaso de barro
 const g = new THREE.Group();
 const p = [[0, 0], [3.6, 0], [4.9, 7], [5.4, 7], [5.5, 8.6], [4.9, 8.6], [4.7, 7.6], [0, 7.6]].map(q => new THREE.Vector2(...q));
 peca(g, new THREE.LatheGeometry(p, 48), Object.assign(fosco(0xb9623c), { side: THREE.DoubleSide }), 0, 0, 0);
 const geo = new THREE.SphereGeometry(1, 16, 12);
 { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const z = q.getZ(i), k = z > 0 ? Math.pow(Math.max(0, 1 - z), 0.35) / Math.pow(Math.max(1e-3, 1 - z * z), 0.12) : 1; q.setX(i, q.getX(i) * Math.min(1, k)); } geo.computeVertexNormals(); }
 [[13, 0.35, 5, 0x6f9a72], [11, 0.75, 4.4, 0x82ad80], [8, 1.1, 3.4, 0x9cc295], [5, 1.35, 2.3, 0xb9d6a8]].forEach(([n, sobe, comp, cor], k) => {
  const m = fosco(cor, 0.55);
  for (let i = 0; i < n; i++) {
   const f = new THREE.Mesh(geo, m), a = (i + k * 0.37) / n * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a) * Math.cos(sobe), Math.sin(sobe), Math.sin(a) * Math.cos(sobe));
   f.scale.set(comp * 0.36, comp * 0.13, comp * 0.55); f.up.set(0, 1, 0);
   f.position.set(0, 8.2 + k * 0.45, 0).addScaledVector(dir, comp * 0.55); f.lookAt(f.position.clone().add(dir)); g.add(f);
  }
 });
 g.userData.raio = 8;
 return g;
}

/* ---------------- controle ---------------- */
function tampo(w, d, raio, alto, mat) {
 const s = new THREE.Shape(), x = w / 2, y = d / 2, q = Math.min(raio, y - 1), b = 0.35;
 s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0); s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2);
 s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
 const g = new THREE.ExtrudeGeometry(s, { depth: alto - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 24 });
 g.rotateX(-Math.PI / 2); g.translate(0, -alto + b, 0);
 return { malha: new THREE.Mesh(g, mat), contorno: s.getPoints(24) };
}
function mascaraChao() {
 const t = new THREE.CanvasTexture(tela(256, 256, g => {
  const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
 }));
 return t;
}

/* base: { scene, renderer, key, rim, hemi, floor, grid, patch } do main.js.
   O estúdio é o estado em que a cena chega aqui: guardado e devolvido igual. */
export function makeCenarios(base) {
 const { scene, renderer, key, rim, hemi, floor, grid, patch } = base;
 const comSombra = !matchMedia('(pointer: coarse)').matches; // no celular fica só a mancha de contato
 const Ug = grid.material.uniforms;
 const estudio = {
  fundo: scene.background, reflexo: scene.environment, kReflexo: scene.environmentIntensity, exposicao: renderer.toneMappingExposure,
  key: [key.color.clone(), key.intensity, key.position.clone()], rim: [rim.color.clone(), rim.intensity, rim.position.clone()],
  hemi: [hemi.color.clone(), hemi.groundColor.clone(), hemi.intensity],
  piso: floor.material.color.clone(), nevoa: Ug.uHaze.value.clone(), menor: Ug.uMinor.value.clone(), maior: Ug.uMajor.value.clone()
 };
 const prontos = {}; // id → { cubo, env, mat, objetos }: montado no primeiro uso
 const movel = new THREE.Group(); movel.visible = false; scene.add(movel);
 let atual = 'estudio', medida = null, chaveMesa = '';

 key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05;
 scene.add(key.target);

 function prepara(id) {
  if (prontos[id]) return prontos[id];
  const C = CENARIOS[id], sala = C.monta();
  const cubo = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
  const cam = new THREE.CubeCamera(1, 9000, cubo); cam.position.y = C.olho; // mais alto que a mesa: a câmera olha para baixo, e assim os móveis (não só o chão) ficam atrás do bong
  cam.update(renderer, sala);
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromCubemap(cubo.texture).texture; pmrem.dispose();
  const mats = new Set();
  sala.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => mats.add(m)); } });
  mats.forEach(m => m.dispose());
  const objetos = C.objetos && C.objetos();
  if (objetos) objetos.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return (prontos[id] = { cubo, env, mat: C.mesa.material(), objetos });
 }

 function montaMovel() {
  const C = CENARIOS[atual], P = prontos[atual], { min, max, fundo } = medida;
  const Rob = P.objetos ? P.objetos.userData.raio : 0;
  const x0 = min - 27, x1 = max + 8 + Rob * 2 + 6, w = Math.max(104, x1 - x0), d = Math.max(62, fundo + 44);
  const cx = max - min > 60 ? (x0 + x1) / 2 : 0; // vários lado a lado: a mesa acompanha a fila
  const chave = [atual, Math.round(w), Math.round(d), Math.round(cx), Math.round(max)].join();
  if (chave === chaveMesa) return;
  chaveMesa = chave;
  movel.traverse(o => { if (o.userData.descarta) { o.geometry.dispose(); o.material.dispose(); } });
  movel.clear();
  const { malha, contorno } = tampo(w, d, C.mesa.raio, C.mesa.alto, P.mat);
  malha.position.x = cx; malha.receiveShadow = true; movel.add(malha);
  malha.userData.descarta = false;
  const alto = atual === 'sala' ? 44 : 74, perna = fosco(atual === 'dia' ? 0xe7e2d8 : 0x17120e, 0.5);
  [-1, 1].forEach(a => [-1, 1].forEach(b => {
   const p = peca(movel, new THREE.CylinderGeometry(1.7, 1.2, alto - C.mesa.alto, 16), perna, cx + a * (w / 2 - 12), -C.mesa.alto - (alto - C.mesa.alto) / 2, b * (d / 2 - 11));
   p.userData.descarta = true;
  }));
  const R = Math.max(w, d) * 1.5;
  const chao = peca(movel, new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ color: C.chao, roughness: 0.9, transparent: true, alphaMap: P.mascara || (P.mascara = mascaraChao()), depthWrite: false, envMapIntensity: 0.4 }), cx, -alto, 0);
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; chao.userData.descarta = true;
  if (C.mesa.fita) { // fita de LED sob a borda do tampo, do magenta ao ciano
   const pts = contorno.map(p => new THREE.Vector3(p.x * 0.985 + cx, -C.mesa.alto - 0.25, p.y * 0.985));
   const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0), 400, 0.3, 6, true);
   const q = g.attributes.position, cor = new Float32Array(q.count * 3), a = new THREE.Color(0xff2fa8), b = new THREE.Color(0x1fd8ff), c = new THREE.Color();
   for (let i = 0; i < q.count; i++) c.copy(a).lerp(b, THREE.MathUtils.smoothstep((q.getX(i) - cx) / w + 0.5, 0.1, 0.9)).multiplyScalar(4).toArray(cor, i * 3);
   g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
   const f = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); f.userData.descarta = true; movel.add(f);
  }
  if (P.objetos) { P.objetos.position.set(max + 8 + Rob, 0, -Math.min(14, d / 2 - Rob - 3)); movel.add(P.objetos); }
 }

 /* chamado a cada cena nova: { min, max } em x, fundo em z, H altura, bongs, queda */
 function ajusta(m) {
  medida = m;
  const C = CENARIOS[atual], est = atual === 'estudio';
  movel.visible = !est && !m.queda;
  floor.visible = grid.visible = est || m.queda;
  patch.material.color.setScalar(est ? 1 : C.pisoTeste);
  if (!est && !m.queda) montaMovel();
  m.referencias.forEach(g => g.traverse(o => { if (o.isMesh) o.castShadow = !est; }));
  m.bongs.forEach(b => {
   b.parts.sombra.material.opacity = est || !comSombra ? 1 : C.mancha;
   b.core.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = !est && o.visible && !o.material.isShaderMaterial;
    const m = o.material; // contra um fundo claro o vidro some: cada parede escurece um tico, como o vidro de verdade
    if (m.userData.vidro) { m.userData.cor0 = m.userData.cor0 || m.color.getHex(); m.color.setHex(m.userData.cor0).multiplyScalar(est ? 1 : C.vidro || 1); }
   });
  });
  if (est) { key.position.copy(estudio.key[2]); key.target.position.set(0, 0, 0); return; }
  // a sombra do sol cobre a fila inteira de bongs (e o arco da queda)
  const cx = (m.min + m.max) / 2, alcance = Math.max(m.queda ? 110 : 34, (m.max - m.min) / 2 + 26, m.H * 1.15);
  key.target.position.set(cx, 0, 0);
  key.position.fromArray(C.sol.dir).setLength(alcance * 3).add(key.target.position);
  const c = key.shadow.camera; c.left = c.bottom = -alcance; c.right = c.top = alcance; c.near = alcance; c.far = alcance * 5; c.updateProjectionMatrix();
 }

 function aplica(id) {
  if (!CENARIOS[id]) id = 'estudio';
  const C = CENARIOS[id], est = id === 'estudio';
  const P = est ? null : prepara(id);
  atual = id;
  scene.background = est ? estudio.fundo : P.cubo.texture;
  scene.backgroundBlurriness = est ? 0 : C.borrao; scene.backgroundIntensity = est ? 1 : C.fundo;
  scene.environment = est ? estudio.reflexo : P.env; scene.environmentIntensity = est ? estudio.kReflexo : C.reflexo;
  renderer.toneMappingExposure = est ? estudio.exposicao : C.exposicao;
  if (est) {
   key.color.copy(estudio.key[0]); key.intensity = estudio.key[1];
   rim.color.copy(estudio.rim[0]); rim.intensity = estudio.rim[1]; rim.position.copy(estudio.rim[2]);
   hemi.color.copy(estudio.hemi[0]); hemi.groundColor.copy(estudio.hemi[1]); hemi.intensity = estudio.hemi[2];
   floor.material.color.copy(estudio.piso); Ug.uHaze.value.copy(estudio.nevoa); Ug.uMinor.value.copy(estudio.menor); Ug.uMajor.value.copy(estudio.maior);
  } else {
   key.color.set(C.sol.cor); key.intensity = C.sol.forca; key.shadow.intensity = C.sol.sombra;
   rim.color.set(C.contra.cor); rim.intensity = C.contra.forca; rim.position.fromArray(C.contra.dir);
   hemi.color.set(C.ceu[0]); hemi.groundColor.set(C.ceu[1]); hemi.intensity = C.ceu[2];
   floor.material.color.set(C.piso.cor); Ug.uHaze.value.set(C.piso.nevoa);
   Ug.uMinor.value.set(C.piso.cor).multiplyScalar(0.75); Ug.uMajor.value.set(C.piso.cor).multiplyScalar(0.55);
  }
  renderer.shadowMap.enabled = key.castShadow = !est && comSombra; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  floor.receiveShadow = patch.receiveShadow = !est;
  chaveMesa = '';
  document.body.dataset.cenario = id;
  document.body.classList.toggle('claro', !!C.claro);
  if (medida) ajusta(medida);
 }
 /* contexto WebGL perdido: fotografa as salinhas de novo. O estúdio recebe o reflexo refeito pelo main.js */
 function refaz(reflexoEstudio) {
  if (reflexoEstudio) estudio.reflexo = reflexoEstudio;
  Object.keys(prontos).forEach(k => { prontos[k].cubo.dispose(); delete prontos[k]; });
  aplica(atual);
 }
 return { aplica, ajusta, refaz, get atual() { return atual; }, get claro() { return !!CENARIOS[atual].claro; } };
}
