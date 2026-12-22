import '@fontsource/sora/500.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './style.css';
import { IMPORTADOS } from './importados.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { makeSmoke, smokeMaterial } from './fumaca.js';
import { propriedades, analisar, limiteNaPose, energiaLimite, chanceQuebra, razaoPara, CorpoRigido, Estilhacos, PISOS, texturaPiso, mascaraRedonda } from './queda.js';
import { makeOndas, aguaViva, makeAgua } from './agua.js';
import { makeCubos, efeitoGelo, duracaoGelo, restaGelo, grausTxt, nTragadas } from './gelo.js';
import './puxada.js';
import { makeMao, MAO } from './escala.js';
import { CENARIOS, makeCenarios } from './cenarios.js';
import { makeSom } from './som.js';
import { lerHash, montarLink, interpretar, entregarLink, EXIBIR } from './compartilhar.js';
import { dados, htmlFicha, htmlTabela, FILTRO, passa, nFiltros, montaFiltros } from './ficha-ui.js';
import { precoDe } from './ficha.js';
import { telaPequena, criaQualidade, criaEnquadre } from './celular.js';
import { makeResina, filmeTorno, uniformesSujeira, vidroSujo, estagio, estagioCurto, FIM_DEPOSITO, MAX_TRAGADAS, pontosUH } from './resina.js';
import { V, V3, bezier, arc, amassar, furar, tunel, aro, bastao, encaixe, bolha, capsulaOca, gargalo, cogumelo, tijolos, peSino, perfilBowl } from './pecas.js';
import { notaLimpeza, balanco, novaSujeira, somaTragada, somaRodada, comRodada, makeSal, textoNota, textoBalanco } from './limpeza.js';

/* ============================================================
   CATÁLOGO — tudo em centímetros (1 unidade = 1 cm).
   Para um bong novo, copie um bloco e troque as medidas.
   base.formato: 'beaker' | 'camara' (pé + câmara + pescoço) | 'bulbo'
   junta.tipo:   'removivel' (braço inclinado) | 'lateral' (braço em L, por caminho)
                 | 'borracha' (downstem preso por anel de borracha)
   percs:        [{ tipo: 'matrix' | 'tree', ... }]
   cor + colorir: vidro colorido nas partes listadas
   ============================================================ */
const MANUAIS = {
 'gosesh-prime-ice-32': {
  nome: 'Ice Bong Gosesh Prime GS301', curto: 'Gosesh Prime',
  descricao: 'Beaker com pinças de gelo · vidro borossilicato',
  alturaCm: 32, paredeMm: 5,
  base: { formato: 'beaker', diametroCm: 12, alturaCm: 13 },
  tubo: { diametroCm: 5 },
  bocal: { diametroCm: 6.1, alturaCm: 2 },
  gelo: { alturaCm: 14.2, pincas: 3 },
  junta: { tipo: 'removivel', alturaCm: 9.2, anguloGraus: 49, comprimentoCm: 3.5, diametroMm: 14.5 },
  downstem: { diametroCm: 1.3, folgaFundoCm: 3.5 },
  percs: [],
  bowl: { diametroCm: 3, alturaCm: 3 },
  agua: { nivelCm: 6 },
  fonte: 'Do anúncio: altura 32 cm e vidro 5 mm. Base, tubo, pinças e junta medidos por proporção na foto principal.',
  anuncio: 'https://www.mercadolivre.com.br/ice-bong-de-vidro-gelo-32cm-grosso-5mm-gosesh-prime/p/MLB74827139'
 },
 'micro-nano-8': {
  nome: 'Micro Bong Nano RedFire', curto: 'Micro Nano',
  descricao: 'Portátil de viagem · downstem com bowl preso por anel de borracha',
  alturaCm: 8.3, paredeMm: 2,
  base: { formato: 'bulbo', diametroCm: 2.5 },
  tubo: { diametroCm: 1.8 },
  bocal: { diametroCm: 1.9, alturaCm: 0.4 },
  gelo: null,
  junta: { tipo: 'borracha', alturaCm: 1.7, anguloGraus: 34, comprimentoCm: 1.7, diametroMm: 6 },
  downstem: { diametroCm: 0.6, folgaFundoCm: 0.5 },
  percs: [],
  bowl: { diametroCm: 1.1, alturaCm: 0.9 },
  agua: { nivelCm: 1.4 },
  escala: true,
  fonte: 'Do anúncio: 8,3 cm de altura e 2,5 cm de largura. Espessura do vidro e posição do downstem estimadas pela foto.',
  anuncio: 'https://www.mercadolivre.com.br/micro-bong-de-vidro-nano-8cm-portatil-de-viagem-para-tabaco/up/MLBU3247426321'
 },
 'matrix-barrel-5mm': {
  nome: 'Bong Matrix Barrel Gosesh GS03', curto: 'Matrix Barrel',
  descricao: 'Percolador matrix barrel · bocal curvado · vidro fumê',
  alturaCm: 25, paredeMm: 5,
  cor: '#3a4044', colorir: ['pe', 'pescoco', 'anel', 'tampa'],
  base: { formato: 'camara', diametroCm: 5.2, topoCm: 15.4, pe: { diametroCm: 10.8, alturaCm: 1.6, formato: 'conico' } },
  tubo: { diametroCm: 2.4, curvaGraus: 40 },
  bocal: { diametroCm: 3.2, alturaCm: 0.5 },
  gelo: null,
  divisores: [6.6],
  junta: { tipo: 'lateral', caminho: [[1.2, 3.6], [3.95, 3.6], [3.95, 11.8]], raioTuboCm: 1.2, diametroMm: 14, suporteCm: 10.5 },
  downstem: null,
  percs: [{ tipo: 'matrix', yCm: 6.6, alturaCm: 2.4, diametroCm: 3.6, hasteCm: 13.6, hasteDiametroCm: 2 }],
  bowl: { diametroCm: 2.6, alturaCm: 2.4 },
  agua: { nivelCm: 0 },
  fonte: 'Do anúncio: altura 25 cm, vidro 5 mm, bowl 14 mm (a descrição também cita 18 mm). Larguras medidas por proporção na foto.',
  anuncio: 'https://www.mercadolivre.com.br/ice-bong-cachimbo-vidro-percolator-matrix-barrel-grosso-5mm/up/MLBU4190628278'
 },
 'tree-duplo-31': {
  nome: 'Bong Duplo Tree Gosesh GS273', curto: 'Duplo Tree',
  descricao: 'Dois percoladores tree de 10 braços · vidro azul',
  alturaCm: 31, paredeMm: 6,
  cor: '#1f53c4', colorir: ['pe', 'pescoco', 'cupula', 'divisor'],
  base: { formato: 'camara', diametroCm: 6.5, topoCm: 21, pe: { diametroCm: 11, alturaCm: 1.4, formato: 'disco' } },
  tubo: { diametroCm: 2.8 },
  bocal: { diametroCm: 3.8, alturaCm: 1.2 },
  gelo: null,
  junta: { tipo: 'lateral', caminho: [[0.9, 9.8], [5.4, 9.8], [5.4, 15.8]], raioTuboCm: 0.85, diametroMm: 14, suporteCm: 12.6 },
  downstem: null,
  percs: [
   { tipo: 'tree', yCm: 3.2, alturaCm: 6, bracos: 10, divisor: false, cupula: 2.3 },
   { tipo: 'tree', yCm: 12.4, alturaCm: 4.8, bracos: 10, cupula: 2.3 }
  ],
  bowl: { diametroCm: 2.8, alturaCm: 2.6 },
  agua: { nivelCm: 7 },
  fonte: 'Do anúncio: altura 31 cm, vidro 6 mm, bowl 14 mm, percolador duplo de 10 braços. Larguras medidas por proporção na foto.',
  anuncio: 'https://produto.mercadolivre.com.br/MLB-4019754923-ice-bong-vidro-duplo-percolator-tree-31cm-6mm-grosso-gosesh-_JM'
 }
};
const BONGS = { ...MANUAIS, ...IMPORTADOS };
// perfil livre: o diâmetro da base (cotas, painel, sombra) é o maior raio do contorno
Object.values(BONGS).forEach(b => { if (b.base.perfil && !b.base.diametroCm) b.base.diametroCm = 2 * Math.max(...b.base.perfil.map(p => p[0])); });
const IDS = Object.keys(BONGS);
let mode = 'single';
const hash0 = lerHash().rota.replace(/^queda\/?/, '');
let currentId = IDS.includes(hash0) ? hash0 : IDS[0];
let spec = structuredClone(BONGS[currentId]);
const selected = new Set(); // no Comparar começa com a categoria do modelo aberto
const startView = 'iso';

/* ---------------- renderer, cena, câmera ---------------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
const quali = criaQualidade(renderer);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
stage.appendChild(labels.domElement);

const scene = new THREE.Scene();
scene.background = gradientTexture();
function criaAmbiente() {
 const pmrem = new THREE.PMREMGenerator(renderer);
 scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
 pmrem.dispose();
}
criaAmbiente();
scene.environmentIntensity = 1.1;

const camera = new THREE.PerspectiveCamera(32, 1, 0.2, 9000);
quali.liga(camera);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.52;
controls.screenSpacePanning = true;
controls.autoRotateSpeed = 1.2;

const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(30, 50, 25); scene.add(key);
const rim = new THREE.DirectionalLight(0xbfe9ff, 1.6); rim.position.set(-35, 25, -30); scene.add(rim);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x05070a, 0.3); scene.add(hemi);

// chão sem fim: disco grande que acompanha a câmera, e a grade é desenhada no shader
// (1 cm, com linha mais forte a cada 10 cm) e some aos poucos num horizonte escuro
const FLOOR_R = 6000;
const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_R, 128),
 new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 1, metalness: 0, envMapIntensity: 0.12,
  // o chão recua no teste de profundidade para grade, piso e sombras ficarem por cima dele ao longe. Puxar essas
  // camadas para a frente tem o mesmo efeito no chão, mas tampa o que está deitado nele (os cacos da queda)
  polygonOffset: true, polygonOffsetFactor: 5, polygonOffsetUnits: 10 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const grid = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_R, 128), new THREE.ShaderMaterial({
 transparent: true, depthWrite: false,
 uniforms: {
  uMinor: { value: new THREE.Color(0x1b242b) }, uMajor: { value: new THREE.Color(0x2b3a44) },
  uHaze: { value: new THREE.Color(0x151b20) }, uOpacity: { value: 0.55 }, uFade: { value: 200 }
 },
 vertexShader: `varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
 fragmentShader: `uniform vec3 uMinor, uMajor, uHaze; uniform float uOpacity, uFade; varying vec3 vW;
  float lines(vec2 p, float cell) {
   vec2 c = p / cell, d = fwidth(c), g = abs(fract(c - 0.5) - 0.5) / d;
   float l = 1.0 - min(min(g.x, g.y), 1.0);
   return l * (1.0 - smoothstep(0.12, 0.3, max(d.x, d.y))); // some antes de virar moiré
  }
  void main() {
   float minor = lines(vW.xz, 1.0), major = lines(vW.xz, 10.0);
   float dist = length(vW - cameraPosition);
   float fade = 1.0 - smoothstep(uFade * 0.15, uFade, dist);
   float a = max(minor, major) * uOpacity * fade;
   float haze = smoothstep(uFade * 0.4, uFade * 2.2, dist); // o chão escurece rumo ao horizonte
   float alpha = a + haze * (1.0 - a);
   if (alpha < 0.003) discard;
   gl_FragColor = vec4(mix(mix(uMinor, uMajor, major), uHaze, haze * (1.0 - a) / alpha), alpha);
   #include <colorspace_fragment>
  }`
}));
grid.rotation.x = -Math.PI / 2; grid.position.y = 0.01; scene.add(grid);
function followFloor() {
 floor.position.x = grid.position.x = Math.round(camera.position.x / 10) * 10;
 floor.position.z = grid.position.z = Math.round(camera.position.z / 10) * 10;
 grid.material.uniforms.uFade.value = Math.max(160, camera.position.distanceTo(controls.target) * 3);
}
const blobMap = blobTexture();

/* ---------------- desenhar só quando algo muda (bateria e calor no celular) ---------------- */
// qualquer toque, clique ou ajuste acorda o desenho; animação que roda sozinha entra em `vivos`
let acordadoAte = 0;
const acorda = (ms = 1200) => { acordadoAte = Math.max(acordadoAte, performance.now() + ms); };
const vivos = []; // () => true enquanto a cena se mexe em repouso (água suja com cinza boiando etc.)
['pointerdown', 'pointermove', 'pointerup', 'wheel', 'input', 'change', 'click', 'keydown', 'focusin', 'hashchange'].forEach(ev =>
 addEventListener(ev, e => { if (ev !== 'pointermove' || e.buttons) acorda(); }, { capture: true, passive: true }));
controls.addEventListener('change', () => acorda(300)); // inclui o amortecimento depois de soltar
// o celular pode derrubar o contexto WebGL em segundo plano: o three refaz quase tudo, menos o ambiente
renderer.domElement.addEventListener('webglcontextrestored', () => { criaAmbiente(); cenarios.refaz(scene.environment); acorda(); });

/* ---------------- materiais ---------------- */
// corpo: FrontSide. Peças internas: DoubleSide, para aparecerem através do corpo.
const glass = new THREE.MeshPhysicalMaterial({
 color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.5,
 ior: 1.47, attenuationColor: new THREE.Color(0xe6fbf3), attenuationDistance: 6,
 specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25,
 side: THREE.FrontSide
});
glass.userData.vidro = true; // as cópias herdam: só peças de vidro ganham película de resina
const innerGlass = glass.clone(); innerGlass.side = THREE.DoubleSide; innerGlass.thickness = 0.3;
const percGlass = innerGlass.clone(); percGlass.userData.aresta = 0.5; // borda clara: peças finas não somem dentro do corpo
const frosted = innerGlass.clone(); frosted.roughness = 0.45; frosted.clearcoat = 0.2;
const water = new THREE.MeshPhysicalMaterial({
 color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 3, ior: 1.33,
 attenuationColor: new THREE.Color(0x8fd8ee), attenuationDistance: 9, side: THREE.DoubleSide
});
const iceMat = new THREE.MeshPhysicalMaterial({
 color: 0xffffff, roughness: 0.18, transmission: 1, thickness: 2, ior: 1.31,
 attenuationColor: new THREE.Color(0xd8f3ff), attenuationDistance: 4, side: THREE.DoubleSide
});
const rubber = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.75 });
// fendas: mistura na lista opaca (como a fumaça), senão o corpo de vidro as esconde
const slitMat = new THREE.MeshBasicMaterial({ color: 0x0b1115, opacity: 0.6, blending: THREE.CustomBlending, depthWrite: false });
const tracoMat = new THREE.MeshBasicMaterial({ color: 0x16150c, side: THREE.DoubleSide });
const furoClaro = new THREE.MeshBasicMaterial({ color: 0x5d6a73 }); // furos sobre vidro preto
const dimLine = new THREE.LineBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.8 });
const tints = {};
function tint(hex, inner, opaco) {
 const k = hex + (inner ? 'i' : 'o') + (opaco ? 'x' : '');
 if (!tints[k]) {
  const m = (inner ? innerGlass : glass).clone(), c = new THREE.Color(hex);
  if (opaco) { // vidro leitoso ou preto: cor cheia, sem transparência
   m.color = c.clone().multiplyScalar(0.8); m.transmission = 0; m.roughness = 0.14; m.envMapIntensity = 0.4; m.clearcoat = 0.6;
  } else { // transparente, com um pouco de cor própria: só com transmissão ela some no fundo escuro
   m.color = c; m.transmission = 0.6; m.envMapIntensity = 0.8;
   m.attenuationColor = c.clone().lerp(new THREE.Color(0xffffff), 0.1); m.attenuationDistance = 1.6; m.thickness = 0.6;
   m.emissive = c; m.emissiveIntensity = 0.06;
  }
  m.userData.aresta = opaco ? 0.08 : 0.3;
  tints[k] = m;
 }
 return tints[k];
}

/* ---------------- helpers de geometria ---------------- */
/* Perfil externo do corpo (raio, altura), de baixo para cima */
function outerProfile(s) {
 const H = s.alturaCm, rt = s.tubo.diametroCm / 2, rm = s.bocal.diametroCm / 2;
 const hm = s.bocal.alturaCm, w = s.paredeMm / 10, b = s.base;
 let pts;
 if (b.formato === 'perfil') { // contorno livre [raio, altura], suavizado
  let q = b.perfil.map(([x, y]) => V(x, y));
  for (let k = 0; k < 2; k++) { // Chaikin: arredonda os cantos sem sair do contorno
   const o = [q[0]];
   for (let i = 0; i < q.length - 1; i++) { o.push(q[i].clone().lerp(q[i + 1], 0.25), q[i].clone().lerp(q[i + 1], 0.75)); }
   o.push(q[q.length - 1]); q = o;
  }
  pts = [V(0, q[0].y), ...q];
  const top = q[q.length - 1];
  if (Math.abs(top.x - rt) > 0.01 && !s.tubo.lateral) pts.push(V(rt, top.y + 0.4));
 } else if (b.formato === 'coracao') { // coração (o corpo é extrudado; este perfil só dá as larguras)
  const e = b.pe ? b.pe.alturaCm : 0, hh = b.alturaCm, ys = heartHalfWidths(b.diametroCm, hh);
  pts = [V(0, e), ...ys.map(([x, y]) => V(Math.max(0.05, x), e + y))];
  pts.push(V(rt, e + hh - 0.2), V(rt, e + hh + 0.6));
 } else if (b.formato === 'beaker') { // cone reto até o pescoço
  const R = b.diametroCm / 2, hb = b.alturaCm, f = 1.2;
  pts = [V(0, 0), V(R - f, 0), ...arc(R - f, f, f, -Math.PI / 2, 0, 10)];
  const t = (hb - 1.2 - f) / (hb - f);
  const pA = V(R + (rt - R) * t, f + (hb - f) * t);
  pts.push(pA, ...bezier(pA, V(rt + (R - rt) * 0.04, hb - 0.3), V(rt, hb - 0.1), V(rt, hb + 0.5), 10));
  if (b.pe) pts = pts.map(p => V(p.x, p.y + b.pe.alturaCm)); // beaker sobre um pé
 } else if (b.formato === 'camara') { // pé + câmara reta + ombro + pescoço
  const e = b.pe.alturaCm, rc = b.diametroCm / 2, yT = b.topoCm, f = b.raioCantoCm || 0.9, g = Math.min(0.6, f);
  pts = [V(0, e), V(rc - f, e), ...arc(rc - f, e + f, f, -Math.PI / 2, 0, 8), V(rc, yT - f),
   ...arc(rc - f, yT - f, f, 0, Math.PI / 2, 8), V(rt + g, yT), ...arc(rt + g, yT + g, g, -Math.PI / 2, -Math.PI, 8)];
  if (s.tubo.curvaGraus) { pts.push(V(rt, yT + 1.1)); return pts; } // o resto do pescoço é um tubo curvo
 } else { // bulbo (opcionalmente sobre um pé)
  const e = b.pe ? b.pe.alturaCm : 0;
  const Rb = b.diametroCm / 2, yc = Rb * (b.achatado || 0.9), rb0 = Math.sqrt(Rb * Rb - yc * yc);
  const a0 = Math.asin(-yc / Rb), a1 = Math.acos(Math.min(0.95, (rt + 0.4) / Rb));
  pts = [V(0, e), V(rb0, e), ...arc(0, e + yc, Rb, a0, a1, 30)];
  const p0 = pts[pts.length - 1], tx = -Math.sin(a1), ty = Math.cos(a1), L = b.transicaoCm || Math.min(1.4, Rb);
  pts.push(...bezier(p0, V(p0.x + tx * L * 0.4, p0.y + ty * L * 0.4), V(rt, p0.y + L * 0.4), V(rt, p0.y + L), 12));

 }
 if (s.tubo.curvaGraus || s.tubo.lateral) return pts; // o resto do pescoço é um tubo curvo (ou o bocal lateral)
 const yA = H - hm;
 // anéis (bolhas) no tubo, de baixo para cima
 (s.tubo.aneis || []).slice().sort((a, b) => a - b).forEach(y => {
  const last = pts[pts.length - 1];
  if (y - 0.8 <= last.y || y + 0.8 >= yA) return;
  const g = 0.38;
  pts.push(V(rt, y - 0.8), ...bezier(V(rt, y - 0.8), V(rt, y - 0.3), V(rt + g, y - 0.35), V(rt + g, y), 6),
   ...bezier(V(rt + g, y), V(rt + g, y + 0.35), V(rt, y + 0.3), V(rt, y + 0.8), 6));
 });
 if (s.gelo) for (let y = s.gelo.alturaCm - rt; y <= s.gelo.alturaCm + rt; y += rt * 0.05) // malha fina onde o tubo é amassado
  if (y > pts[pts.length - 1].y + 0.01 && y < yA - 0.01) pts.push(V(rt, y));
 pts.push(V(rt, yA));
 pts.push(...bezier(V(rt, yA), V(rt, yA + hm * 0.45), V(rm, yA + hm * 0.45), V(rm, H - w / 2), 14));
 return pts;
}

/* coração: contorno paramétrico, escalado para largura W e altura h, ponta em y = 0 */
function heartPoints(W, h, n = 96) {
 const raw = Array.from({ length: n }, (_, i) => {
  const t = i / n * Math.PI * 2;
  return [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)];
 });
 const minY = Math.min(...raw.map(p => p[1])), maxY = Math.max(...raw.map(p => p[1]));
 return raw.map(([x, y]) => V(x / 32 * W, (y - minY) / (maxY - minY) * h));
}
function heartHalfWidths(W, h) {
 const P = heartPoints(W, h, 240), out = [];
 for (let k = 1; k <= 20; k++) {
  const y = h * k / 21; let m = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length];
   if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) m = Math.max(m, Math.abs(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y))); }
  out.push([m, y]);
 }
 return out;
}

function offsetIn(outer, w) {
 const inner = outer.map((p, i) => {
  const a = outer[Math.max(0, i - 1)], b = outer[Math.min(outer.length - 1, i + 1)];
  const d = b.clone().sub(a).normalize();
  return V(Math.max(0, p.x - d.y * w), p.y + d.x * w);
 });
 inner[0] = V(0, outer[0].y + w);
 return inner;
}
/* corpo sólido com parede; com split, devolve [parte de baixo, parte de cima] */
function bodyProfiles(outer, w, split) {
 const inner = offsetIn(outer, w);
 const top = outer[outer.length - 1];
 const lip = arc(top.x - w / 2, top.y, w / 2, 0, Math.PI, 12).slice(0, -1);
 if (!split) return [[...outer, ...lip, ...inner.slice().reverse()]];
 const i = outer.findIndex(p => p.y >= split);
 return [
  [...outer.slice(0, i + 1), ...inner.slice(0, i + 1).reverse()],
  [...outer.slice(i), ...lip, ...inner.slice(i).reverse(), outer[i]]
 ];
}

function radiusAt(outer, y) {
 for (let i = 1; i < outer.length; i++) {
  const a = outer[i - 1], b = outer[i];
  if (a.y <= y && b.y >= y && b.y !== a.y) return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y);
 }
 return outer[outer.length - 1].x;
}

function glassTube(L, r, w, opts = {}) {
 const p = [];
 if (opts.closedBottom) { const f = Math.min(0.3, r); p.push(V(0, 0), V(r - f, 0), ...arc(r - f, f, f, -Math.PI / 2, 0, 8)); }
 else p.push(V(r, 0));
 p.push(V(r, L - w / 2), ...arc(r - w / 2, L - w / 2, w / 2, 0, Math.PI, 8));
 if (opts.closedBottom) p.push(V(r - w, w + 0.3), V(0, w));
 else p.push(V(r - w, 0), V(r, 0));
 return new THREE.LatheGeometry(p, 40);
}
function disc(r, y, t, f = 0.12) {
 return new THREE.LatheGeometry([V(0, y), V(r - f, y), ...arc(r - f, y + f, f, -Math.PI / 2, 0, 4), V(r, y + t - f), ...arc(r - f, y + t - f, f, 0, Math.PI / 2, 4), V(0, y + t)], 64);
}
function footGeo(pe, rc) {
 if (pe.formato === 'sino') return peSino(pe, rc);
 const R = pe.diametroCm / 2, e = pe.ateCm || pe.alturaCm, f = Math.min(0.4, e / 3);
 if (pe.formato === 'taca') { // disco fino + haste que sobe até o bulbo
  const t = pe.discoCm || Math.min(0.5, e * 0.3), rs = pe.hasteCm ? pe.hasteCm / 2 : Math.max(0.6, rc * 0.32);
  return new THREE.LatheGeometry([V(0, 0), V(R - f, 0), ...arc(R - f, f, f, -Math.PI / 2, 0, 5), V(R, t * 0.6),
   ...bezier(V(R, t * 0.6), V(R * 0.7, t), V(rs + 0.2, t + 0.2), V(rs, t + 0.6), 10), V(rs, e - 0.4),
   ...bezier(V(rs, e - 0.4), V(rs, e - 0.1), V(rs + 0.12, e + 0.05), V(rs + 0.3, e + 0.12), 6), V(0, e + 0.12)], 96);
 }
 if (pe.formato !== 'conico') return disc(R, 0, e - 0.01, f);
 const h1 = Math.min(0.6, e * 0.4), rT = rc + 0.9;
 return new THREE.LatheGeometry([V(0, 0), V(R - f, 0), ...arc(R - f, f, f, -Math.PI / 2, 0, 5), V(R, h1),
  ...bezier(V(R, h1), V(R - (R - rT) * 0.5, h1 + 0.1), V(rT + 0.3, e - 0.2), V(rT, e - 0.01), 10), V(0, e - 0.01)], 96);
}
/* polilinha com cantos arredondados, para tubos dobrados */
function bentPath(points, rc) {
 const cp = new THREE.CurvePath();
 let prev = points[0];
 for (let i = 1; i < points.length - 1; i++) {
  const p = points[i], a = p.clone().sub(points[i - 1]).normalize(), b = points[i + 1].clone().sub(p).normalize();
  const p1 = p.clone().addScaledVector(a, -rc), p2 = p.clone().addScaledVector(b, rc);
  cp.add(new THREE.LineCurve3(prev, p1)); cp.add(new THREE.QuadraticBezierCurve3(p1, p, p2)); prev = p2;
 }
 cp.add(new THREE.LineCurve3(prev, points[points.length - 1]));
 return cp;
}
function orientAlong(obj, dir, from = V3(0, 1, 0)) { obj.quaternion.setFromUnitVectors(from, dir.clone().normalize()); }
function label(text, cls) { const d = document.createElement('div'); d.className = 'lbl' + (cls ? ' ' + cls : ''); d.textContent = text; return new CSS2DObject(d); }
const fmt = n => String(Math.round(n * 10) / 10).replace('.', ',');

/* ---------------- montagem de um bong ---------------- */
function makeBong(s) {
 const group = new THREE.Group(), core = new THREE.Group();
 const parts = { water: new THREE.Group(), cubes: new THREE.Group(), dims: new THREE.Group(), tags: new THREE.Group() };
 group.add(core, parts.water, parts.cubes, parts.dims, parts.tags);
 const sujo = uniformesSujeira(), vidros = new Map(); // cada bong tem seu vidro, que perde o brilho onde suja
 const meu = mat => { if (!mat.userData.vidro) return mat; if (!vidros.has(mat)) { const v = vidroSujo(mat, sujo); v.userData.base = mat; vidros.set(mat, v); } return vidros.get(mat); };
 const add = (geo, mat, fn) => { const m = new THREE.Mesh(geo, meu(mat)); fn && fn(m); core.add(m); return m; };
 const w = s.paredeMm / 10, H = s.alturaCm;
 const col = p => !!s.cor && (s.colorir || []).includes(p);
 const cor = inner => tint(s.cor, inner, s.corOpaca);
 const gelar = g => s.gelo ? amassar(g, s.gelo, s.tubo.diametroCm / 2) : g;
 const outer = outerProfile(s);
 const floorY = outer[0].y;
 const rIn = y => radiusAt(outer, y) - w;
 const rt = s.tubo.diametroCm / 2;
 const camara = s.base.formato === 'camara';
 const Rb = Math.max(s.base.pe ? s.base.pe.diametroCm / 2 : 0, camara ? 0 : s.base.diametroCm / 2);
 const yT = camara ? s.base.topoCm : outer[outer.length - 1].y - 0.6; // onde começa o pescoço curvo
 const fx = { rIn, rt, w, H, percs: [], cadeias: [], aguas: [], geloY: s.gelo ? s.gelo.alturaCm : null }; // geometria da fumaça e da resina
 // caminho da fumaça para a resina: cadeias de cápsulas { p, r (raio da cavidade), R (resina/tragada), u (0 bowl → 1 bocal), G (carvão) }
 const no = (p, r, R, u, G = 0) => ({ p, r, R, u, G });
 // limpeza (limpeza.js): E = facilidade de a resina sair numa rodada de álcool e sal; nome = onde fica presa
 const cadeia = (pts, o = {}) => fx.cadeias.push({ pts, ...o });
 fx.divisores = [...(s.divisores || []), ...(s.percs || []).filter(p => p.tipo === 'tree' && p.divisor !== false).map(p => p.yCm)];
 const ondas = makeOndas(), aguaMat = aguaViva(water.clone(), ondas), fenda = slitMat.clone(); // por bong: cada um suja no seu ritmo
 const agua = (y0, y1, rFn, zMeia) => { fx.aguas.push({ y0, y1, r: rFn }); return new THREE.Mesh(ondas.geometria(y0, y1, rFn, zMeia), aguaMat); };

 // corpo (com pescoço colorido, se houver)
 const heart = s.base.formato === 'coracao';
 let bodyMat = glass;
 if (col('corpo')) { // vidro todo colorido: mais claro, senão o volume maciço fica escuro
  bodyMat = tint(s.cor).clone(); bodyMat.transmission = 0.94; bodyMat.attenuationDistance = 14; bodyMat.emissiveIntensity = 0.05;
  bodyMat.color = new THREE.Color(s.cor).lerp(new THREE.Color(0xffffff), s.corIntensa ? 0 : 0.35);
  if (s.corIntensa) { bodyMat.attenuationDistance = 2.5; bodyMat.emissiveIntensity = 0.12; } // vidro azul forte, como na foto
 }
 if (s.iridescente) { // vidro furta-cor (película metálica fina): o reflexo muda de cor com o ângulo
  bodyMat = glass.clone(); Object.assign(bodyMat, { iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 720] });
 }
 const eB = s.base.pe ? s.base.pe.alturaCm : 0;
 const split = heart ? eB + s.base.alturaCm - 0.1
  : s.base.lados ? eB + s.base.alturaCm + 0.2
  : s.base.corteCorCm && col('pescoco') ? s.base.corteCorCm
  : camara && col('pescoco') && !s.tubo.curvaGraus ? yT + 0.3 : 0;
 const prof = bodyProfiles(outer, w, split);
 // base facetada: o perfil dá a distância do eixo até a face; o torno de `lados` lados vai até as arestas
 const facetar = pts => s.base.lados ? pts.map(p => V(p.y <= split ? p.x / Math.cos(Math.PI / s.base.lados) : p.x, p.y)) : pts;
 const FB = s.base.furoCm ? { rh: s.base.furoCm / 2, yc: eB + s.base.diametroCm / 2 * (s.base.achatado || 0.9) } : null;
 const furado = g => FB ? furar(g, FB.yc, FB.rh) : g;
 if (FB) { // furo de frente a fundo no bulbo, com a beirada fundida
  const meia = Math.sqrt((s.base.diametroCm / 2) ** 2 - FB.rh ** 2);
  add(tunel(FB.rh, meia, w * 0.7), percGlass, m => { m.rotation.x = Math.PI / 2; m.position.y = FB.yc; });
  [1, -1].forEach(k => add(new THREE.TorusGeometry(FB.rh + w * 0.2, w * 0.55, 12, 56), percGlass, m => { m.position.set(0, FB.yc, k * meia); }));
 }
 if (heart) { // coração extrudado, com bisel
  const bz = 1.1, hp = heartPoints(s.base.diametroCm - 2 * bz, s.base.alturaCm - 2 * bz), D = s.base.diametroCm * 0.42 + 1 - 2 * bz; // lados bem arredondados
  const sh = new THREE.Shape(hp);
  const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: bz, bevelSize: bz, bevelSegments: 12, curveSegments: 48 });
  g.translate(0, eB + bz, -D / 2);
  add(g, bodyMat, m => { m.userData.paredeIn = w; }); // película na face interna, recuada pela parede
  const y0 = eB + s.base.alturaCm * 0.62; // o tubo nasce no vão entre os lóbulos
  add(glassTube(H - y0, rt, w), glass, m => { m.position.y = y0; });
 } else add(furado(gelar(new THREE.LatheGeometry(facetar(prof[0]), s.base.lados || 160))), bodyMat, m => { if (FB) m.userData.espessuraCm = w / 2; // duas faces abertas pelo furo
  if (s.base.lados) m.rotation.y = Math.PI / s.base.lados; m.userData.semFilme = true; });
 if (prof[1] && !heart) add(gelar(new THREE.LatheGeometry(prof[1], 160)), col('pescoco') ? cor() : glass, m => { m.userData.semFilme = true; });
 if (s.base.pe) add(footGeo(s.base.pe, s.base.diametroCm / 2), col('pe') ? cor() : glass, m => { m.userData.semFilme = true; });
 // cavidade da câmara: o corpo por dentro (no coração, uma placa de espessura fixa)
 fx.camara = { y0: floorY + w, y1: camara && s.tubo.curvaGraus ? yT + 1.1 : s.tubo.lateral ? outer[outer.length - 1].y : H, r: y => Math.max(0, rIn(y)) };
 if (heart) Object.assign(fx.camara, { zMeia: s.base.diametroCm * 0.21 + 0.5 - w, yCoracao: eB + s.base.alturaCm });
 const filmeCorpo = heart ? [] : [furado(gelar(filmeTorno(facetar(offsetIn(outer, w)), s.base.lados || 160, s.base.lados ? Math.PI / s.base.lados : 0)))];
 // borda do bocal: anel grosso, colorido ou não (altura e diâmetro do anúncio ou da foto)
 const rBoca = s.bocal.diametroCm / 2, hBoca = s.bocal.alturaCm, bordaMat = col('bocal') ? cor() : glass;
 const bordaGeo = () => aro(Math.min(rt - w * 0.5, rBoca - 0.3), rBoca + 0.03, hBoca, s.bocal.formato === 'disco' ? 0.12 : hBoca * 0.45);
 if ((col('bocal') || s.bocal.formato === 'disco') && !s.tubo.curvaGraus && !s.tubo.lateral) add(bordaGeo(), bordaMat, m => { m.position.y = H - hBoca + 0.02; });
 if (s.bocal.anelCm) add(new THREE.TorusGeometry(rt + 0.12, 0.2, 12, 56), glass, m => { m.rotation.x = Math.PI / 2; m.position.y = H - hBoca - s.bocal.anelCm; });

 // bocal lateral (hidropipe): tubo reto e inclinado no ombro da câmara; o centro fica com a junta
 if (s.tubo.lateral) {
  const T = s.tubo.lateral, a = THREE.MathUtils.degToRad(T.anguloGraus), d = V3(Math.sin(a), Math.cos(a), 0);
  const p0 = V3(T.x, T.y, 0), end = p0.clone().addScaledVector(d, T.comprimentoCm);
  const pts = [V3(T.x * 0.5, T.y - 0.6, 0), p0, p0.clone().lerp(end, 0.5), end];
  fx.neck = { pts: pts.map(p => p.clone()), end: end.clone(), dir: d.clone(), r: rt };
  cadeia(pts.map((p, i) => no(p, rt * 0.9, 0.06, 0.86 + 0.11 * i / 3)), { parede: 0.12, E: 0.7, nome: 'bocal lateral' });
  add(glassTube(T.comprimentoCm + 0.4, rt, 0.15), innerGlass, m => { m.position.copy(p0).addScaledVector(d, -0.4); orientAlong(m, d); m.userData.peca = 'o bocal'; });
  add(new THREE.TorusGeometry(rt, 0.09, 10, 32), innerGlass, m => { m.position.copy(end); orientAlong(m, d, V3(0, 0, 1)); });
 }
 // pescoço curvo (bocal anatômico)
 if (s.tubo.curvaGraus) {
  const a = THREE.MathUtils.degToRad(s.tubo.curvaGraus), Rc = s.tubo.raioCurvaCm || 4, Le = s.tubo.retaFinalCm || 0.8, y0 = yT + 0.6;
  const yA = H - Rc * Math.sin(a) - Le * Math.cos(a) - 0.3;
  const pts = [V3(0, y0, 0), V3(0, (y0 + yA) / 2, 0), V3(0, yA, 0)];
  for (let i = 1; i <= 16; i++) { const t = a * i / 16; pts.push(V3(-Rc + Rc * Math.cos(t), yA + Rc * Math.sin(t), 0)); }
  const d = V3(-Math.sin(a), Math.cos(a), 0), end = pts[pts.length - 1].clone().addScaledVector(d, Le);
  pts.push(end);
  fx.neck = { pts: pts.map(p => p.clone()), end: end.clone(), dir: d.clone(), r: rt };
  cadeia(pts.map((p, i) => no(p, rt * 0.97, i === pts.length - 1 ? 0.1 : 0.05 - 0.02 * i / pts.length, 0.86 + 0.11 * i / (pts.length - 1))), { parede: 0.12, E: 0.7, nome: 'pescoço curvo' }); // pescoço curvo: fumaça já fria e diluída
  const mat = col('pescoco') ? cor(true) : innerGlass;
  add(gelar(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), s.gelo ? 220 : 96, rt, s.gelo ? 72 : 32)), mat);
  if (col('bocal') || s.bocal.formato === 'disco') add(bordaGeo(), col('bocal') ? cor(true) : mat, m => { m.position.copy(end).addScaledVector(d, -hBoca * 0.8); orientAlong(m, d); });
  else add(new THREE.TorusGeometry(rBoca - 0.25, 0.28, 14, 48), mat, m => { m.position.copy(end); orientAlong(m, d, V3(0, 0, 1)); });
  if (col('anel')) add(glassTube(1.1, rt + 0.5, 0.5), cor(), m => { m.position.y = yT + 0.15; });
 }

 // água da base
 if (s.agua.nivelCm > floorY + w) parts.water.add(agua(floorY + w + 0.03, s.agua.nivelCm, y => radiusAt(outer, y) - w * 1.15 - 0.04, heart ? fx.camara.zMeia - 0.04 : 0)); // no coração a água preenche a placa
 if (col('fundo')) add(disc(radiusAt(outer, floorY + 0.5) - 0.12, floorY + 0.12, w - 0.14), cor(true));
 if (s.mandala) for (let i = 0, R = s.mandala.diametroCm / 4; i < s.mandala.petalas; i++) { // desenho do fundo: círculos em roda
  const a = i / s.mandala.petalas * Math.PI * 2;
  add(new THREE.RingGeometry(R - 0.035, R + 0.035, 48), tracoMat, m => { m.rotation.x = -Math.PI / 2; m.position.set(Math.cos(a) * R, floorY + w + 0.02, Math.sin(a) * R); });
 }

 // divisores (pisos de vidro dentro da câmara)
 (s.divisores || []).forEach(y => add(disc(rIn(y) - 0.04, y, 0.35), innerGlass));

 // pinças de gelo + cubos
 if (s.gelo) {
  const gy = s.gelo.alturaCm;
  const c = Math.min(2.2, (rt - w) * 1.05);
  const cube = new RoundedBoxGeometry(c, c, c, 3, c * 0.16);
  const ac = THREE.MathUtils.degToRad(s.tubo.curvaGraus || 0);
  const topo = ac ? H - (s.tubo.raioCurvaCm || 4) * Math.sin(ac) - (s.tubo.retaFinalCm || 0.8) * Math.cos(ac) - 0.5 : H - s.bocal.alturaCm * 0.6;
  const n = Math.max(1, Math.min(3, Math.floor((topo - gy) / (c * 1.15))));
  const folga = Math.max(0, rt - w - c * 0.62) / 0.7; // em tubo estreito os cubos ficam no centro
  parts.gelo = makeCubos(cube, iceMat, { c, y: gy, lista: [[0.15, 0, 0.3, 0.2], [-0.2, 1.1, -0.1, 0.9], [0.1, 2.2, 0.15, 1.7]].slice(0, n).map(([x, k, z, r]) => [x * Math.min(1, folga), k, z * Math.min(1, folga), r]) });
  parts.cubes.add(parts.gelo.obj);
  fx.cubos = { n, c, y: gy };
 }

 // junta, downstem e bowl
 const J = s.junta;
 let mouth, dir, sr;
 if (J.tipo === 'lateral') {
  const nos = J.caminho.map(([x, y]) => V3(x, y, 0));
  const tr = J.raioTuboCm || J.diametroMm / 20 + 0.15;
  const curva = J.suave ? new THREE.CatmullRomCurve3(nos, false, 'centripetal') : bentPath(nos, J.dobraCm || tr * 1.15);
  const pts = J.suave ? curva.getSpacedPoints(8) : nos;
  const peca = m => { m.userData.peca = 'o braço da junta'; };
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  dir = J.suave ? V3(0, 1, 0) : last.clone().sub(prev).normalize();
  if (J.copo) { // braço reto fechado embaixo, ligado à câmara por um tubo curto
   add(glassTube(last.y - J.copo.baseCm, J.copo.raioCm, 0.18, { closedBottom: true }), percGlass, m => { m.position.set(last.x, J.copo.baseCm, 0); peca(m); });
   add(new THREE.TubeGeometry(new THREE.LineCurve3(nos[0], nos[1].clone().add(V3(-J.copo.raioCm * 0.8, 0, 0))), 12, tr, 24), percGlass, peca);
  } else add(new THREE.TubeGeometry(curva, 120, tr, 24), J.corBraco ? tint(J.corBraco, true) : percGlass, peca);
  fx.arm = { pts: pts.map(p => p.clone()), r: tr };
  if (J.inline) { // cilindro horizontal cheio de água, com o tubo de fendas dentro
   const I = J.inline, yI = nos[0].y, L = I.x1 - I.x0, ga = I.gargaloCm / 2, yB = eB + 0.35;
   add(capsulaOca(L, I.raioCm, w), glass, m => { m.rotation.z = -Math.PI / 2; m.position.set(I.x0, yI, 0); });
   add(new THREE.SphereGeometry(tr, 24, 16), percGlass, m => { m.position.copy(nos[0]); });
   const y1 = yI + I.raioCm - 0.25;
   add(gargalo(ga, yB - y1, 0.35, w * 0.8), glass, m => { m.position.y = y1; });
   const cheio = new THREE.CapsuleGeometry(I.raioCm - w - 0.03, L - 2 * I.raioCm, 12, 48); cheio.rotateZ(Math.PI / 2);
   const mA = new THREE.Mesh(cheio, aguaMat); mA.position.set((I.x0 + I.x1) / 2, yI, 0); parts.water.add(mA);
   fx.inline = { y: yI, x0: I.x0, x1: I.x1, r: I.raioCm - w, ri: tr, gargalo: ga - w * 0.8, yTopo: yB };
   cadeia([no(V3(I.x0 + I.raioCm, yI, 0), I.raioCm - w, 0.35, 0.17), no(V3(I.x1 - I.raioCm, yI, 0), I.raioCm - w, 0.45, 0.18)], { parede: w, E: 0.35, nome: 'tubo inline' });
  }
  if (J.fendas) { // percolador inline: fendas no trecho indicado, viradas para os dois lados
   const [a, b] = [nos[J.fendas[0]], nos[J.fendas[1]]], n = 9, k = J.inline ? 0.62 : 1;
   for (let i = 1; i < n; i++) [1, -1].forEach(z => add(new THREE.BoxGeometry(0.09, tr * 1.1, tr * 0.12), fenda, m => { m.position.lerpVectors(a, b, i / n * k).add(V3(0, 0, z * tr * 0.92)); }));
  }
  if (J.espiral) { // serpentina de vidro enrolada no braço (hidropipe)
   const E = J.espiral, c = new THREE.Curve();
   c.getPoint = (t, o = V3(0, 0, 0)) => o.set(Math.cos(t * E.voltas * Math.PI * 2) * E.raioCm, E.yCm + t * E.alturaCm, Math.sin(t * E.voltas * Math.PI * 2) * E.raioCm);
   add(new THREE.TubeGeometry(c, E.voltas * 48, E.tuboCm / 2, 14), col('espiral') ? cor(true) : percGlass, m => { m.userData.peca = 'a serpentina'; });
  }
  // flanges onde o braço e o apoio encontram a parede da câmara
  (J.flanges || []).forEach(([x, y, r]) => add(new THREE.TorusGeometry(r * 0.72, r * 0.34, 14, 40), col('flange') ? cor(true) : percGlass, m => { m.rotation.y = Math.PI / 2; m.position.set(x, y, 0); }));
  const Lj = J.encaixeCm || 1.8, rj = J.diametroMm / 20 + 0.3, hB = J.bolha ? J.bolha.alturaCm / 2 : 0;
  if (J.boca) last.set(J.boca[0], J.boca[1], 0); // encaixe ao lado da ponta do braço
  if (J.bolha) add(bolha(J.bolha.diametroCm, J.bolha.alturaCm, 0.2), col('junta') ? cor(true) : percGlass, m => { m.position.copy(last); m.userData.peca = 'a junta'; });
  last.addScaledVector(dir, hB * 0.85);
  add(encaixe(Lj, rj, 0.3), J.polida ? percGlass : frosted, m => { m.position.copy(last); orientAlong(m, dir); m.userData.peca = 'a junta'; });
  mouth = last.clone().addScaledVector(dir, Lj);
  // resina no braço: da junta até a câmara, mais escura logo depois de cada curva (impacto)
  const ap = pts.slice().reverse(), braco = [no(mouth, J.diametroMm / 20, 0.7, 0.03)];
  ap.forEach((p, i) => {
   const u = 0.05 + 0.11 * i / (ap.length - 1);
   if (i === 0 || i === ap.length - 1) { braco.push(no(p, tr * 0.97, i ? 0.55 : 0.65, u)); return; }
   const k = d => Math.min(1.2, p.distanceTo(d) * 0.45);
   braco.push(no(p.clone().lerp(ap[i - 1], k(ap[i - 1]) / p.distanceTo(ap[i - 1])), tr * 0.97, 0.6, u - 0.01),
    no(p, tr * 0.97, 0.88, u), no(p.clone().lerp(ap[i + 1], k(ap[i + 1]) / p.distanceTo(ap[i + 1])), tr * 0.97, 0.78, u + 0.01));
  });
  cadeia(braco, { parede: 0.12, E: J.fendas ? 0.3 : 0.4, nome: 'braço da junta' }); // tubo longo e curvo, fixo no corpo
  if (J.suporteCm) { // apoio entre o braço e a câmara
   const xa = radiusAt(outer, J.suporteCm) - w * 0.5, xb = Math.abs(last.x) - (J.copo ? J.copo.raioCm : tr) * 0.8;
   add(new THREE.CylinderGeometry(0.35, 0.35, xb - xa, 16), glass, m => {
    m.rotation.z = Math.PI / 2; m.position.set(Math.sign(last.x) * (xa + xb) / 2, J.suporteCm, 0); m.userData.peca = 'o suporte do braço';
   });
  }
  sr = J.diametroMm / 20 * 0.8;
 } else {
  const ang = THREE.MathUtils.degToRad(J.anguloGraus);
  dir = V3(Math.cos(ang), Math.sin(ang), 0);
  const jy = J.alturaCm, rj = radiusAt(outer, jy);
  const dsR = s.downstem.diametroCm / 2;
  if (J.tipo === 'borracha') {
   const P = V3(rj, jy, 0);
   add(new THREE.CylinderGeometry(dsR + 0.22, dsR + 0.26, 0.45, 32), rubber, m => { m.position.copy(P); orientAlong(m, dir); });
   add(new THREE.TorusGeometry(dsR + 0.24, 0.1, 10, 32), rubber, m => { m.position.copy(P).addScaledVector(dir, 0.22); orientAlong(m, dir, V3(0, 0, 1)); });
   mouth = P.clone().addScaledVector(dir, J.comprimentoCm);
   sr = dsR;
  } else {
   const jointR = J.diametroMm / 20 + w;
   const start = V3(rj - w * 0.6, jy, 0);
   add(glassTube(J.comprimentoCm, jointR, w), glass, m => { m.position.copy(start); orientAlong(m, dir); m.userData.peca = 'a junta'; });
   mouth = start.clone().addScaledVector(dir, J.comprimentoCm);
   if (J.tipo !== 'fixa') add(glassTube(1.6, jointR - w * 0.15, w * 0.6), frosted, m => { m.position.copy(mouth).addScaledVector(dir, -1.6); orientAlong(m, dir); m.userData.peca = 'a junta'; });
   sr = dsR * 0.8;
  }
  // downstem reto até perto do fundo
  const tEnd = (mouth.y - floorY - s.downstem.folgaFundoCm) / dir.y, len = tEnd + 0.2;
  const ds = new THREE.Group();
  ds.add(new THREE.Mesh(glassTube(len, dsR, Math.min(0.18, dsR * 0.3), { closedBottom: true }), meu(innerGlass)));
  if (J.tipo === 'removivel') { const c = new THREE.Mesh(glassTube(2, J.diametroMm / 20, 0.15), meu(frosted)); c.position.y = len - 2; ds.add(c); }
  const sh = Math.min(0.9, len * 0.15);
  for (let i = 0; i < 6; i++) {
   const a = i / 6 * Math.PI * 2;
   const sl = new THREE.Mesh(new THREE.BoxGeometry(0.08, sh, dsR * 0.4), fenda);
   sl.position.set(Math.cos(a) * dsR, sh, Math.sin(a) * dsR); sl.rotation.y = -a; ds.add(sl);
  }
  ds.position.copy(mouth).addScaledVector(dir, -tEnd); orientAlong(ds, dir); core.add(ds);
  fx.ds = { bottom: ds.position.clone(), dir: dir.clone(), r: dsR, sh };
  // resina no downstem: escurece rumo à ponta, onde a fumaça quente encontra a água (fendas)
  const dsIn = dsR - Math.min(0.18, dsR * 0.3), pd = k => ds.position.clone().addScaledVector(dir, k);
  cadeia([no(mouth, dsIn, 0.72, 0.04), no(pd(sh * 2.4), dsIn, 0.84, 0.1), no(pd(sh * 1.2), dsIn, 1, 0.12), no(pd(0.05), dsIn, 1, 0.12)], { parede: Math.min(0.18, dsR * 0.3),
   E: J.tipo === 'fixa' ? 0.4 : 0.8, nome: J.tipo === 'fixa' ? 'downstem fixo' : 'downstem' }); // removível: sai e fica de molho
 }
 parts.mouth = mouth;

 // percoladores (etiquetas à direita, além da junta)
 const percLabels = [], xP = (J.caminho ? J.caminho[J.caminho.length - 1][0] + 1.2 : rt) + 3.4;
 (s.percs || []).forEach(p => {
  if (p.tipo === 'matrix') {
   const y0 = p.yCm ? p.yCm + 0.35 : floorY + w, h = p.alturaCm, r = p.diametroCm / 2;
   const pMat = col('perc') ? cor(true) : percGlass;
   if (p.grade) { // fileiras de tijolos de vidro com frestas entre eles
    add(glassTube(h, r - 0.32, 0.12, { closedBottom: true }), pMat, m => { m.rotation.x = Math.PI; m.position.y = y0 + h; });
    add(tijolos(r - 0.15, h, p.grade[0], p.grade[1]), pMat, m => { m.position.y = y0; });
    [y0 - 0.02, y0 + h - 0.14].forEach(y => add(disc(r - 0.05, y, 0.16, 0.06), pMat));
   } else {
   add(glassTube(h, r, 0.2, { closedBottom: true }), pMat, m => { m.rotation.x = Math.PI; m.position.y = y0 + h; });
   [0.3, 0.62].forEach(f => {
    for (let i = 0; i < 14; i++) {
     const a = i / 14 * Math.PI * 2;
     add(new THREE.BoxGeometry(0.08, h * 0.22, 0.3), fenda, m => { m.position.set(Math.cos(a) * r, y0 + h * f, Math.sin(a) * r); m.rotation.y = -a; });
    }
   });
   [0.15, 0.46, 0.78].forEach(f => add(new THREE.TorusGeometry(r, 0.05, 6, 64), fenda, m => { m.rotation.x = Math.PI / 2; m.position.y = y0 + h * f; }));
   }
   if (p.pesCm) [0, 1, 2].forEach(i => { const a = i / 3 * Math.PI * 2 + 0.5; add(new THREE.CylinderGeometry(0.16, 0.2, p.pesCm, 14), percGlass, m => { m.position.set(Math.cos(a) * r * 0.55, y0 - p.pesCm / 2, Math.sin(a) * r * 0.55); }); });
   const top = y0 + h, uP = 0.16 + 0.14 * fx.percs.length, ri = r - 0.2;
   cadeia([0.04, 0.3, 0.46, 0.62, 0.96].map((f, i) => no(V3(0, y0 + h * f, 0), ri, [0.7, 0.95, 0.7, 0.95, 0.65][i], uP)), { parede: 0.2, E: 0.3, nome: 'percolador matrix' });
   if (p.hasteCm) cadeia([no(V3(0, top + 0.2, 0), p.hasteDiametroCm / 2 - 0.18, 0, 0), no(V3(0, p.hasteCm, 0), p.hasteDiametroCm / 2 - 0.18, 0, 0)], { excl: true, parede: 0.18 });
   if (p.hasteCm) { // haste vertical fechada sobre o barril
    const hr = p.hasteDiametroCm / 2;
    add(glassTube(p.hasteCm - top, hr, 0.18, { closedBottom: true }), innerGlass, m => { m.rotation.x = Math.PI; m.position.y = p.hasteCm; });
    if (col('tampa')) add(new THREE.TorusGeometry(hr, 0.22, 12, 40), cor(true), m => { m.rotation.x = Math.PI / 2; m.position.y = p.hasteCm - 0.35; });
    parts.water.add(agua(y0 + 0.01, top + 1.3, y => rIn(y) - 0.06));
   } else if (J.tipo !== 'lateral') { // alimentado pela junta, sentado no fundo
    const start = V3(radiusAt(outer, J.alturaCm) - w * 0.6, J.alturaCm, 0);
    const curve = new THREE.CatmullRomCurve3([start, V3(start.x * 0.45, start.y - 0.4, 0), V3(0.15, top + 1.6, 0), V3(0, top - 0.3, 0)]);
    add(new THREE.TubeGeometry(curve, 64, 0.6, 16, false), innerGlass);
    cadeia(curve.getPoints(12).map((q, i) => no(q, 0.58, 0.75, 0.06 + 0.1 * i / 12)), { parede: 0.12, E: 0.4, nome: 'tubo do matrix' });
   }
   fx.percs.push({ tipo: 'matrix', y: y0, h, r, top: top + 1.3 });
   percLabels.push(['percolador matrix', V3(xP, y0 + h * 0.5, 0)]);
  } else if (p.tipo === 'tree') {
   const y = p.yCm, h = p.alturaCm, ri = rIn(y + 1) - 0.04, t = 0.35, n = p.bracos || 8;
   const rd = p.cupula ? Math.min(p.cupula, ri - 0.2) : 0;
   const ra = rd ? rd * 0.66 : Math.min(1.25, ri - 0.6);
   const armBottom = y + (p.divisor === false ? 0 : t) + 0.5;
   if (p.divisor !== false) add(disc(ri, y, t), col('divisor') ? cor(true) : innerGlass);
   if (rd) {
    const mat = col('cupula') ? cor(true) : innerGlass;
    add(cogumelo(rd, p.cupulaAlturaCm || rd * 0.85), mat, m => { m.position.y = y + h; });
    add(disc(rd * 0.9, y + h - 0.25, 0.2), mat);
    if (p.divisor !== false) add(glassTube(h - t - 0.25, p.hasteCm || 0.42, 0.12), mat, m => { m.position.y = y + t; }); // haste central: a fumaça sobe por ela
   } else {
    add(glassTube(h - t, 0.5, 0.12), innerGlass, m => { m.position.y = y + t; });
    add(new THREE.LatheGeometry([V(0, y + h - 0.05), V(ra + 0.35, y + h - 0.05), ...arc(ra + 0.35, y + h + 0.17, 0.22, -Math.PI / 2, Math.PI / 2, 8), V(0, y + h + 0.39)], 64), innerGlass);
   }
   const armLen = y + h - armBottom, uP = 0.16 + 0.14 * fx.percs.length;
   if (rd) cadeia([no(V3(0, y + h + 0.05, 0), rd * 0.9, 0.62, uP), no(V3(0, y + h + rd * 0.45, 0), rd * 0.6, 0.55, uP)], { parede: 0.15, E: 0.35, nome: 'cúpula do tree' });
   else cadeia([no(V3(0, y + t, 0), 0.38, 0.6, uP), no(V3(0, y + h + 0.2, 0), 0.38, 0.6, uP)], { parede: 0.12, E: 0.35, nome: 'haste do tree' });
   for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + 0.2;
    const braco = k => V3(Math.cos(a) * ra, k, Math.sin(a) * ra);
    cadeia([no(braco(y + h - 0.15), 0.22, 0.55, uP), no(braco(armBottom + 1.2), 0.22, 0.75, uP + 0.02), no(braco(armBottom + 0.2), 0.22, 1, uP + 0.03)], { parede: 0.08, E: 0.3, nome: 'braços do tree' });
    add(glassTube(armLen, 0.3, 0.08, { closedBottom: true }), col('bracos') ? cor(true) : percGlass, m => { m.position.set(Math.cos(a) * ra, armBottom, Math.sin(a) * ra); });
    [0.35, 0.65, 0.95].forEach(k => add(new THREE.BoxGeometry(0.05, 0.07, 0.42), fenda, m => { m.position.set(Math.cos(a) * (ra + 0.29), armBottom + k, Math.sin(a) * (ra + 0.29)); m.rotation.y = -a; }));
   }
   if (p.divisor !== false) parts.water.add(agua(y + t + 0.01, y + t + Math.max(1.4, armLen * 0.5), () => ri - 0.02));
   fx.percs.push({ tipo: 'tree', y, h, ra, armBottom, n, divisor: p.divisor !== false,
    top: p.divisor !== false ? y + t + Math.max(1.4, armLen * 0.5) : s.agua.nivelCm });
   percLabels.push(['percolador tree', V3(xP, y + h * 0.5, 0)]);
  } else if (p.tipo === 'honeycomb') { // disco cheio de furos
   const y = p.yCm, ri = rIn(y) - 0.04, t = p.espessuraCm || 0.35;
   add(disc(ri, y, t), col('perc') ? cor(true) : percGlass);
   if (p.fundido) add(aro(ri - 0.1, radiusAt(outer, y) + 0.05, t, 0.1), col('perc') ? cor() : glass, m => { m.position.y = y; }); // o disco aparece na parede de fora
   const furoMat = s.corOpaca && col('perc') ? furoClaro : fenda;
   cadeia([no(V3(0, y - 0.8, 0), ri, 0.3, 0.16 + 0.14 * fx.percs.length), no(V3(0, y + t + 0.05, 0), ri, 0.85, 0.18 + 0.14 * fx.percs.length)], { parede: 0.2, E: 0.3, nome: 'furos do honeycomb' });
   const dot = new THREE.CircleGeometry(0.14, 10);
   for (let r = 0.35; r < ri - 0.25; r += 0.45) {
    const n = Math.max(1, Math.round(2 * Math.PI * r / 0.45));
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2;
     [y + t + 0.005, y - 0.005].forEach((yy, k) => add(dot, furoMat, m => { m.rotation.x = k ? Math.PI / 2 : -Math.PI / 2; m.position.set(Math.cos(a) * r, yy, Math.sin(a) * r); })); }
   }
   parts.water.add(agua(y + t + 0.01, y + t + 1.2, () => ri - 0.02));
   fx.percs.push({ tipo: 'matrix', y: y - 0.1, h: 0.5, r: ri * 0.7, top: y + t + 1.2 });
   percLabels.push(['percolador honeycomb', V3(xP, y, 0)]);
  } else if (p.tipo === 'ovni') { // divisor + anel com fendas + haste fechada por cúpula
   const y = p.yCm, ri = rIn(y) - 0.04, t = 0.35, ra = p.anelDiametroCm / 2, hr = (p.hasteDiametroCm || 1.4) / 2;
   const mat = col('perc') ? cor(true) : percGlass;
   add(disc(ri, y, t), mat);
   add(glassTube(0.9, ra, 0.2), mat, m => { m.position.y = y + t; });
   add(disc(ra, y + t + 0.9, 0.2), mat);
   for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2;
    add(new THREE.BoxGeometry(0.07, 0.6, 0.22), fenda, m => { m.position.set(Math.cos(a) * ra, y + t + 0.45, Math.sin(a) * ra); m.rotation.y = -a; }); }
   add(glassTube(p.topoCm - y - t - 1.1, hr, 0.15, { closedBottom: true }), percGlass, m => { m.rotation.x = Math.PI; m.position.y = p.topoCm; });
   const uO = 0.16 + 0.14 * fx.percs.length;
   cadeia([no(V3(0, y + t + 0.05, 0), ra - 0.2, 0.8, uO), no(V3(0, y + t + 0.85, 0), ra - 0.2, 0.85, uO)], { parede: 0.2, E: 0.3, nome: 'percolador ovni' });
   cadeia([no(V3(0, y + t + 1.3, 0), hr - 0.15, 0, 0), no(V3(0, p.topoCm, 0), hr - 0.15, 0, 0)], { excl: true, parede: 0.15 });
   parts.water.add(agua(y + t + 0.01, y + t + 1.6, () => ri - 0.02));
   fx.percs.push({ tipo: 'matrix', y: y + t, h: 0.9, r: ra, top: y + t + 1.6 });
   percLabels.push(['percolador ovni', V3(xP, y + 0.8, 0)]);
  } else if (p.tipo === 'cupula') { // cúpula anti-respingo no tubo, aberta embaixo
   const r = p.diametroCm / 2;
   add(glassTube(p.alturaCm, r, 0.15, { closedBottom: true }), percGlass, m => { m.rotation.x = Math.PI; m.position.y = p.yCm + p.alturaCm; });
   add(glassTube(0.3, rIn(p.yCm) - 0.04, 0.3), innerGlass, m => { m.position.y = p.yCm - 0.3; });
  }
 });

 // bowl
 const bw = s.bowl.diametroCm / 2, bh = s.bowl.alturaCm;
 const stem = Math.min(1.6, bh * 0.6), hole = Math.min(0.4, bw * 0.25), lip = Math.min(0.15, bw * 0.1), wb = Math.min(0.3, bw * 0.2);
 const bp = s.bowl.tipo ? perfilBowl(s.bowl.tipo, { sr, stem, bw, bh, hole, lip, wb }) : [V(sr, -stem), V(sr, 0.2),
  ...bezier(V(sr, 0.2), V(sr * 1.2, bh * 0.4), V(bw, bh * 0.55), V(bw, bh), 12),
  ...arc(bw - lip, bh, lip, 0, Math.PI, 8),
  ...bezier(V(bw - 2 * lip, bh), V(bw - wb, bh * 0.6), V(hole + 0.1, bh * 0.45), V(hole, bh * 0.25), 10),
  V(hole, Math.min(0.4, bh * 0.2)), V(Math.max(0.05, sr - wb * 0.8), Math.min(0.3, bh * 0.15)), V(Math.max(0.05, sr - wb * 0.8), -stem), V(sr, -stem)];
 const inset = J.tipo === 'borracha' ? 0 : Math.min(0.8, bh * 0.25);
 let bowl;
 if (s.bowl.tipo === 'oleo') { // queimador de óleo: haste reta, curva para o lado e bola oca na ponta
  const lado = V3(s.bowl.lado || 1, 0, 0), p0 = mouth.clone().addScaledVector(dir, -stem), p1 = mouth.clone().addScaledVector(dir, bh);
  const p2 = p1.clone().addScaledVector(dir, s.bowl.curvaCm * 0.45).addScaledVector(lado, s.bowl.curvaCm * 0.55);
  const fim = p1.clone().addScaledVector(lado, s.bowl.curvaCm).addScaledVector(dir, -s.bowl.quedaCm || 0);
  const curva = new THREE.CatmullRomCurve3([p0, mouth.clone(), p1, p2, fim], false, 'centripetal');
  add(new THREE.TubeGeometry(curva, 64, s.bowl.hasteDiametroCm ? s.bowl.hasteDiametroCm / 2 : sr, 18), glass, m => { m.userData.peca = 'o bowl'; });
  bowl = add(new THREE.SphereGeometry(bw, 32, 22), glass, m => { m.position.copy(fim).addScaledVector(curva.getTangent(1), bw * 0.85); m.userData.peca = 'o bowl'; });
  add(new THREE.CircleGeometry(bw * 0.32, 20), slitMat, m => { m.position.copy(bowl.position).add(V3(0, bw * 1.002, 0)); m.rotation.x = -Math.PI / 2; }); // furo de cima
 } else bowl = add(new THREE.LatheGeometry(bp, 64), glass, m => { m.position.copy(mouth).addScaledVector(dir, inset); orientAlong(m, dir); m.userData.peca = 'o bowl'; });
 const alcaMat = s.bowl.corAlca ? tint(s.bowl.corAlca) : glass, deLado = V3(dir.y, -dir.x, 0).multiplyScalar(J.caminho && mouth.x < 0 ? -1 : 1), naHaste = m => { m.userData.peca = 'o bowl'; };
 if (s.bowl.tipo === 'funil') add(bastao(bw * 1.5, 0.26), alcaMat, m => { m.position.copy(bowl.position).addScaledVector(dir, bh * 0.14).addScaledVector(deLado, sr * 0.7); orientAlong(m, deLado); naHaste(m); });
 else if (s.bowl.tipo === 'xicara') [1, -1].forEach(k => add(new THREE.SphereGeometry(bw * 0.24, 20, 14), alcaMat, m => { m.position.copy(bowl.position).addScaledVector(dir, bh * 0.76).addScaledVector(deLado, k * bw * 1.08); naHaste(m); }));
 else if (s.bowl.tipo === 'oleo') { /* sem alça */ }
 else if (s.bowl.corAlca) add(bastao(bw * 1.4, bw * 0.3, bw * 0.1), alcaMat, m => { const d = deLado.clone().addScaledVector(dir, 0.75).normalize(); m.position.copy(bowl.position).addScaledVector(dir, bh * 0.5).addScaledVector(deLado, bw * 0.6); orientAlong(m, d); naHaste(m); });
 else { const kr = Math.min(0.55, bw * 0.3); add(new THREE.SphereGeometry(kr, 24, 16), glass, m => { m.position.copy(bowl.position).addScaledVector(dir, bh * 0.55).add(V3(0, 0, bw + kr * 0.6)); naHaste(m); }); }
 // bolinhas decorativas fundidas na câmara [x, y, z, raio]
 (s.bolinhas || []).forEach(([x, y, z, r]) => add(new THREE.SphereGeometry(r, 28, 20), cor(), m => { m.position.set(x, y, z); }));
 // óleo: a fumaça nasce na bola e vem em linha reta até a junta (aproximação)
 const oleo = s.bowl.tipo === 'oleo', dB = oleo ? bowl.position.clone().sub(mouth) : null;
 const B0 = oleo ? mouth.clone() : bowl.position.clone(), dirB = oleo ? dB.clone().normalize() : dir.clone(), bhB = oleo ? dB.length() / 1.3 : bh;
 fx.bowl = { pos: B0, dir: dirB, bw, bh: bhB, stem, hole, sr };
 { // bowl: carvão e resina densa do fogo até o furo e a haste
  const O = B0, dir = dirB, bh = bhB, pb = k => O.clone().addScaledVector(dir, k), rh = Math.max(0.05, sr - wb * 0.8);
  const dentro = [V(bw - 2 * lip, bh), ...bezier(V(bw - 2 * lip, bh), V(bw - wb, bh * 0.6), V(hole + 0.1, bh * 0.45), V(hole, bh * 0.25), 4)];
  cadeia([...dentro.map((q, i) => no(pb(q.y), Math.max(0.05, q.x), i ? 1 : 0.85, 0, i ? 1 : 0.55)),
   no(pb(0.1), rh, 1, 0.02, 0.35), no(pb(-stem), rh, 0.95, 0.03, 0)], { parede: wb, E: 0.95, nome: 'bowl' }); // sai e fica de molho
 }
 parts.smoke = makeSmoke(s, fx);
 group.add(parts.smoke.obj);
 parts.agua = makeAgua({ s, fx, ondas, fontes: parts.smoke.fontes, aguaMat });
 parts.water.add(parts.agua.obj);

 // sombra suave
 const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobMap, transparent: true, depthWrite: false }));
 shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; shadow.scale.set(Rb * 4.4, Rb * 4.4, 1); group.add(shadow); parts.sombra = shadow;

 // cotas (modo um modelo)
 const box = new THREE.Box3().setFromObject(core);
 parts.resina = makeResina({ s, fx, core, group, extras: filmeCorpo, box, aguaMat, fendaMat: fenda, ondas, U: sujo });
 parts.resina.agua.forEach(o => parts.water.add(o));
 parts.sal = makeSal(fx, pontosUH); group.add(parts.sal.obj); // limpeza: sal grosso sacudindo
 const xL = Math.min(-Rb, box.min.x) - 1.8;
 addDim(parts.dims, V(xL, 0), V(xL, H), `${fmt(H)} cm`, 'v');
 addDim(parts.dims, V(-Rb, 0), V(Rb, 0), `Ø ${fmt(Rb * 2)} cm`, 'h', Rb + 1.5);
 const yTube = camara ? (s.base.pe.alturaCm + yT) / 2 + 2.2 : (H - s.bocal.alturaCm + (s.gelo ? s.gelo.alturaCm : H * 0.5)) / 2 + 1.5;
 const rTube = camara ? s.base.diametroCm / 2 : rt;
 addDim(parts.dims, V(-rTube, yTube), V(rTube, yTube), `Ø ${fmt(rTube * 2)} cm`, 'h');
 const pin = (t, p) => { const l = label(t); l.position.copy(p); parts.dims.add(l); };
 if (s.gelo) pin(`pinças de gelo · ${fmt(s.gelo.alturaCm)} cm`, V3(rt + 3.2, s.gelo.alturaCm, 0));
 pin(J.tipo === 'borracha' ? 'anel de borracha' : `junta ${fmt(J.diametroMm)} mm`, mouth.clone().add(V3(1.6, -1.2, 0)));
 pin(`vidro ${fmt(s.paredeMm)} mm`, V3(-rt - 2.6, H - 1.2, 0));
 percLabels.forEach(([t, p]) => pin(t, p));
 // etiquetas do modo comparação
 const tn = label(s.curto, 'name'); tn.position.set(0, 0, Rb + 3); parts.tags.add(tn);
 const th = label(`${fmt(H)} cm`); th.position.set(0, H + 1.4, 0); parts.tags.add(th);
 return { group, core, parts, box, spec: s, fx };
}

function addDim(g, a, b, text, kind, floorZ = 0) {
 let pts, at;
 if (kind === 'v') {
  pts = [V3(a.x, a.y, 0), V3(b.x, b.y, 0), V3(a.x - .5, a.y, 0), V3(a.x + .5, a.y, 0), V3(b.x - .5, b.y, 0), V3(b.x + .5, b.y, 0)];
  at = V3(a.x - .6, (a.y + b.y) / 2, 0);
 } else if (floorZ) {
  const y = .05, z = floorZ;
  pts = [V3(a.x, y, z), V3(b.x, y, z), V3(a.x, y, z - .5), V3(a.x, y, z + .5), V3(b.x, y, z - .5), V3(b.x, y, z + .5)];
  at = V3(0, .1, z + 1.3);
 } else {
  pts = [V3(a.x, a.y, 0), V3(b.x, b.y, 0), V3(a.x, a.y - .4, 0), V3(a.x, a.y + .4, 0), V3(b.x, b.y - .4, 0), V3(b.x, b.y + .4, 0)];
  at = V3(0, a.y + 1, 0);
 }
 g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), dimLine));
 const lb = label(text); lb.position.copy(at); g.add(lb);
}

/* isqueiro de referência (8,1 × 2,5 × 1,4 cm) */
const lighter = new THREE.Group();
{
 const lb = new THREE.Mesh(new RoundedBoxGeometry(2.5, 6.6, 1.4, 4, 0.55), new THREE.MeshStandardMaterial({ color: 0xd8432f, roughness: 0.4 }));
 lb.position.y = 3.3; lighter.add(lb);
 const lh = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.5, 1.2, 3, 0.2), new THREE.MeshStandardMaterial({ color: 0xbfc5ca, metalness: 0.9, roughness: 0.3 }));
 lh.position.y = 7.35; lighter.add(lh);
 const l = label('isqueiro · 8 cm'); l.position.set(0, 9.4, 0); lighter.add(l);
 lighter.rotation.y = 0.4; scene.add(lighter);
}
/* mão adulta de referência (src/escala.js), deitada do outro lado do bong */
const mao = makeMao(label(`mão adulta · ${MAO.comprimentoCm} cm`));
mao.visible = false; scene.add(mao);

/* ---------------- cena: um modelo ou vários lado a lado ---------------- */
const stageGroup = new THREE.Group(); scene.add(stageGroup);
const som = makeSom();
let cenarios = null; // criado depois do piso da queda, que ele também ilumina
let bongs = [], focus = { cx: 0, cy: 16, H: 32, W: 20 };

let ajustaCenario = () => {};
function rebuild() {
 stageGroup.traverse(o => { if (o.isCSS2DObject) o.element.remove(); });
 if (limpeza) fimLimpeza();
 stageGroup.clear();
 cacos.limpar(); Q.corpo = null; Q.P = null; Q.an = null; Q.segura = null; Q.estado = 'parado';
 const ids = mode === 'compare' ? IDS.filter(id => selected.has(id)) : [currentId];
 const list = mode === 'compare' ? ids.map(id => structuredClone(BONGS[id])) : [spec];
 // no Comparar, incluir ou tirar um modelo reaproveita os outros
 const prontos = new Map(mode === 'compare' ? bongs.filter(b => b.comparado && selected.has(b.id)).map(b => [b.id, b]) : []);
 bongs.filter(b => prontos.get(b.id) !== b).forEach(b => {
  b.parts.resina.dispose(); b.parts.sal.dispose(); b.parts.agua.dispose(); if (b.parts.gelo) b.parts.gelo.dispose();
  b.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); // sem isso cada troca deixa a malha na GPU
 });
 bongs = list.map((s, i) => prontos.get(ids[i]) || Object.assign(makeBong(s), { id: ids[i], comparado: mode === 'compare' }));
 const gap = 6;
 let x = 0;
 bongs.forEach(b => {
  const minX = Math.min(b.box.min.x, -footD(b.spec) / 2 - 2.5), maxX = b.box.max.x;
  if (mode === 'compare') { b.group.position.x = x - minX; x += maxX - minX + gap; }
  stageGroup.add(b.group);
 });
 if (mode === 'compare') { const shift = -(x - gap) / 2; bongs.forEach(b => { b.group.position.x += shift; }); }
 const all = new THREE.Box3();
 bongs.forEach(b => { b.group.updateMatrixWorld(true); all.union(new THREE.Box3().setFromObject(b.core)); });
 const maxH = Math.max(...bongs.map(b => b.spec.alturaCm));
 focus = { cx: mode === 'compare' ? (all.min.x + all.max.x) / 2 : 0, cy: maxH * (mode === 'compare' ? 0.72 : 0.48), H: maxH, W: all.max.x - all.min.x };
 lighter.position.set(all.min.x - (mode === 'compare' ? 4 : 5), 0, 2.5);
 // na frente e à esquerda, dedos apontando para o bong, sem encostar no isqueiro
 mao.position.set(all.min.x - MAO.comprimentoCm - 1, 0, 14); mao.rotation.y = Math.PI / 2 + 0.3;
 controls.minDistance = Math.max(3, maxH * 0.3);
 controls.maxDistance = Math.max(maxH, focus.W) * 6 + 40;
 if (mode === 'queda') { // enquadra do chão até umas 3 alturas do bong, para ter espaço de levantar
  const Hv = Math.max(90, maxH * 2.7);
  focus = { cx: 0, cy: Hv * 0.4, H: Hv * 0.62, W: 40 };
  controls.maxDistance = 900;
 }
 patch.visible = sombraQ.visible = mode === 'queda';
 regua.visible = false;
 bongs.forEach(b => { b.parts.sombra.visible = mode !== 'queda'; });
 ajustaCenario = () => cenarios.ajusta({ min: all.min.x, max: all.max.x, fundo: all.max.z - all.min.z, H: maxH, bongs, referencias: [lighter, mao], queda: mode === 'queda' });
 ajustaCenario();
 applyToggles();
 renderInfo();
 renderSujeira();
 agendaAnalise();
 acorda();
}

/* ---------------- painéis ---------------- */
const T = id => document.getElementById(id);
const baseName = s => s.base.pe ? 'Pé' : ({ camara: 'Pé', bulbo: 'Bulbo', coracao: 'Coração' })[s.base.formato] || 'Base';
const footD = s => s.base.pe ? s.base.pe.diametroCm : s.base.diametroCm;

/* categorias por altura: a lista inteira não cabe na tela */
const CATS = [
 { id: 'pequenos', nome: 'Pequenos', faixa: 'até 18 cm', ok: h => h < 18 },
 { id: 'medios', nome: 'Médios', faixa: '18 a 30 cm', ok: h => h >= 18 && h < 30 },
 { id: 'grandes', nome: 'Grandes', faixa: '30 cm ou mais', ok: h => h >= 30 }
];
const catOf = id => CATS.find(c => c.ok(BONGS[id].alturaCm)).id;
const idsOf = (cat, todos) => IDS.filter(id => catOf(id) === cat && (todos || passa(id, BONGS[id]))).sort((a, b) => BONGS[a].alturaCm - BONGS[b].alturaCm);
let openCat = catOf(currentId);

function renderModels() {
 const nav = T('models'), cmp = mode === 'compare';
 T('cats').innerHTML = CATS.map(c => {
  const ids = idsOf(c.id), n = ids.filter(id => selected.has(id)).length, on = c.id === openCat;
  const has = !cmp && ids.includes(currentId);
  return `<button data-cat="${c.id}" class="${on ? 'on' : ''}${has ? ' has' : ''}" aria-expanded="${on}" title="${c.faixa}"><b>${c.nome}</b><span>${cmp ? `${n}/${ids.length}` : ids.length}</span></button>`;
 }).join('') + `<button class="cmp ${cmp ? 'on' : ''}" id="cmp" aria-pressed="${cmp}"><b>Comparar</b><span>lado a lado</span></button>`
  + `<button class="cmp qd ${mode === 'queda' ? 'on' : ''}" id="qbtn" aria-pressed="${mode === 'queda'}"><b>Queda</b><span>quebra ou não?</span></button>`
  + `<button class="cmp ft ${T('filtros').hidden ? '' : 'on'}" id="fbtn" aria-expanded="${!T('filtros').hidden}"><b>Filtros</b><span>${nFiltros() ? nFiltros() + ' ativo' + (nFiltros() > 1 ? 's' : '') : 'preço, tamanho…'}</span></button>`;
 nav.classList.toggle('multi', cmp);
 nav.setAttribute('aria-label', 'Modelos ' + CATS.find(c => c.id === openCat).nome.toLowerCase());
 nav.innerHTML = idsOf(openCat).map(id => {
  const b = BONGS[id], on = cmp ? selected.has(id) : id === currentId;
  const pr = precoDe(id);
  return `<button data-id="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}"><b>${b.curto}</b><span>${fmt(b.alturaCm)} cm · ${fmt(b.paredeMm)} mm${pr ? ' · R$ ' + Math.round(pr.preco) : ''}</span></button>`;
 }).join('') || '<p class="vazio">Nenhum modelo desta categoria passa nos filtros.</p>';
 const sel = !cmp && nav.querySelector('.on'); // o modelo aberto fica à vista na lista
 nav.scrollLeft = sel ? sel.offsetLeft - nav.offsetLeft - (nav.clientWidth - sel.offsetWidth) / 2 : 0;
 T('cats').querySelectorAll('button[data-cat]').forEach(b => b.addEventListener('click', () => { openCat = b.dataset.cat; renderModels(); }));
 nav.querySelectorAll('button[data-id]').forEach(b => b.addEventListener('click', () => {
  const id = b.dataset.id;
  if (cmp) {
   if (selected.has(id)) { if (selected.size > 1) selected.delete(id); } else selected.add(id);
   renderModels(); rebuild(); view('iso');
  } else location.hash = mode === 'queda' ? 'queda/' + id : id;
 }));
 T('cmp').addEventListener('click', () => { location.hash = cmp ? currentId : 'comparar'; });
 T('qbtn').addEventListener('click', () => { location.hash = mode === 'queda' ? currentId : 'queda/' + currentId; });
 T('fbtn').addEventListener('click', () => { T('filtros').hidden = !T('filtros').hidden; if (!T('filtros').hidden) { desenhaFiltros(); if (telaPequena.matches) abrePainel(false); } renderModels(); });
}

/* ---------------- ficha, tabela comparativa e filtros (src/ficha-ui.js) ---------------- */
const desenhaFiltros = montaFiltros(T('filtros'), BONGS, {
 total: () => IDS.filter(id => passa(id, BONGS[id])).length,
 onMuda: () => renderModels(),
 onComparar: () => {
  const ok = IDS.filter(id => passa(id, BONGS[id])).sort((a, b) => (precoDe(a)?.preco ?? 1e9) - (precoDe(b)?.preco ?? 1e9)).slice(0, 10);
  selected.clear(); ok.forEach(id => selected.add(id));
  T('filtros').hidden = true; tabelaAberta = true;
  if (mode === 'compare') { renderModels(); rebuild(); view('iso'); } else location.hash = 'comparar';
 }
});
const quedaCache = {}; // id|piso → { P, an } dos modelos do catálogo (no Comparar)
let tabelaAberta = !telaPequena.matches, fichaTimer = 0;
function renderFicha() {
 const pisoNome = PISOS[Q.piso].nome.toLowerCase();
 if (mode === 'single' && bongs[0]) {
  T('ficha').innerHTML = htmlFicha(dados(currentId, spec, bongs[0].fx, Q.P, Q.an, BONGS[currentId]), pisoNome);
 }
 const tb = T('tabela'), cmp = mode === 'compare';
 T('tab-btn').hidden = !cmp;
 T('tab-btn').classList.toggle('on', cmp && tabelaAberta); T('tab-btn').setAttribute('aria-pressed', String(cmp && tabelaAberta));
 tb.hidden = !(cmp && tabelaAberta);
 T('specs').hidden = cmp && tabelaAberta; // a tabela já mostra o mesmo
 if (!cmp || !tabelaAberta) return;
 const lista = bongs.map(b => { const c = quedaCache[b.id + '|' + Q.piso]; return dados(b.id, b.spec, b.fx, c && c.P, c && c.an, BONGS[b.id]); });
 tb.innerHTML = htmlTabela(lista, PISOS[Q.piso].nome);
 T('tb-fechar').addEventListener('click', () => { tabelaAberta = false; renderFicha(); });
 // peso e quebra custam alguns ms por bong: um por vez, sem travar a animação
 clearTimeout(fichaTimer);
 const falta = bongs.find(b => !quedaCache[b.id + '|' + Q.piso]);
 if (falta) fichaTimer = setTimeout(() => {
  if (mode !== 'compare' || !bongs.includes(falta)) return;
  const k = falta.id + '|' + Q.piso, P = (Object.entries(quedaCache).find(([c]) => c.startsWith(falta.id + '|')) || [])[1]?.P || propriedades(falta, false);
  quedaCache[k] = { P, an: analisar(P, Q.piso) };
  renderFicha();
 }, 30);
}
T('tab-btn').addEventListener('click', () => { tabelaAberta = !tabelaAberta; renderFicha(); });

function renderInfo() {
 const cmp = mode === 'compare', qd = mode === 'queda';
 T('adj').hidden = cmp;
 T('v-close').hidden = cmp || qd;
 T('puff').hidden = T('clean').hidden = T('sec-resina').hidden = qd;
 T('fix').hidden = T('rec').hidden = T('row-ang').hidden = T('q-ultima').hidden = !qd;
 T('sec-queda').hidden = cmp;
 T('sec-ficha').hidden = cmp || qd;
 renderFicha();
 renderGelo();
 ['t-dims', 't-ref', 't-mao', 't-spin'].forEach(id => { T(id).closest('label').hidden = qd; });
 T('ar').hidden = qd;
 T('go-queda').hidden = qd;
 T('hint').textContent = qd ? 'Arraste o bong para levantar e solte · arraste o fundo para girar a câmera · role para zoom'
  : 'Arraste para girar · role para zoom · botão direito ou dois dedos para mover';
 if (qd && puff) stopPuff(true);
 T('row-ice').style.display = bongs.some(b => b.spec.gelo) ? '' : 'none';
 if (cmp) {
  T('title').textContent = 'Comparação lado a lado';
  T('subtitle').textContent = `${bongs.length} ${bongs.length > 1 ? 'modelos' : 'modelo'} na mesma escala real · escolha a categoria e toque nos modelos para incluir ou tirar`;
  T('specs').innerHTML = bongs.length > 5 ? '' : bongs.map(({ spec: s }) =>
   `<div class="chip"><b>${fmt(s.alturaCm)} cm</b><span>${s.curto} · vidro ${fmt(s.paredeMm)} mm · ${baseName(s).toLowerCase()} Ø ${fmt(footD(s))} cm</span></div>`).join('');
  T('note').textContent = 'Todos os modelos estão na mesma escala: 1 unidade da cena é 1 cm. Ligue o isqueiro ou a mão para ter uma referência do dia a dia.';
  return;
 }
 const s = spec;
 T('title').textContent = qd ? 'Teste de queda' : s.nome;
 T('subtitle').textContent = qd ? `${s.nome} · arraste para cima e solte. Gravidade da Terra, 9,81 m/s²` : s.descricao;
 const percs = s.percs || [];
 const rows = [
  ['Altura', `${fmt(s.alturaCm)} cm`], ['Vidro', `${fmt(s.paredeMm)} mm`],
  [baseName(s), `Ø ${fmt(footD(s))} cm`],
  [s.base.formato === 'camara' ? 'Câmara' : 'Tubo', `Ø ${fmt(s.base.formato === 'camara' ? s.base.diametroCm : s.tubo.diametroCm)} cm`]
 ];
 if (percs.length) rows.push(['Percolador', (percs.length > 1 ? percs.length + '× ' : '') + percs[0].tipo]);
 rows.push(['Junta', s.junta.tipo === 'borracha' ? 'borracha' : `${fmt(s.junta.diametroMm)} mm`]);
 T('specs').innerHTML = rows.map(([k, v]) => `<div class="chip"><b>${v}</b><span>${k}</span></div>`).join('');
 const o = BONGS[currentId];
 if (qd) { T('note').textContent = 'Cada impacto sorteia o resultado com a chance calculada: perto do limite, às vezes aguenta e às vezes quebra, como na vida real.'; return; }
 T('note').textContent = o.fonte + ' ';
 const a = document.createElement('a'); a.href = o.anuncio; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Ver anúncio';
 T('note').append(a);
}

const SLIDERS = [
 ['alturaCm', () => 'Altura', 'cm'],
 ['paredeMm', () => 'Espessura do vidro', 'mm'],
 ['base.diametroCm', s => ({ beaker: 'Diâmetro da base', camara: 'Diâmetro da câmara', bulbo: 'Diâmetro do bulbo', coracao: 'Largura do coração' })[s.base.formato], 'cm', s => s.base.formato !== 'perfil'],
 ['base.alturaCm', () => 'Altura da base', 'cm', s => s.base.formato === 'beaker'],
 ['tubo.diametroCm', s => s.base.formato === 'camara' ? 'Diâmetro do pescoço' : 'Diâmetro do tubo', 'cm'],
 ['gelo.alturaCm', () => 'Altura das pinças', 'cm', s => !!s.gelo],
 ['agua.nivelCm', () => 'Nível da água', 'cm', s => s.agua.nivelCm > 0]
];
const getP = (o, p) => p.split('.').reduce((a, k) => a[k], o);
const setP = (o, p, v) => { const k = p.split('.'); const last = k.pop(); k.reduce((a, x) => a[x], o)[last] = v; };
function renderSliders() {
 const o = BONGS[currentId];
 const list = SLIDERS.filter(([, , , ok]) => !ok || ok(spec));
 T('sliders').innerHTML = list.map(([p, name, u], i) => {
  const v0 = getP(o, p), st = v0 < 4 ? 0.1 : 0.5;
  const mn = Math.max(st, Math.round(v0 * 0.6 / st) * st), mx = Math.round(v0 * 1.6 / st) * st;
  return `<label class="sl" for="s${i}">${name(spec)}<output id="o${i}">${fmt(getP(spec, p))} ${u}</output><input id="s${i}" type="range" min="${mn}" max="${mx}" step="${st}" value="${getP(spec, p)}"></label>`;
 }).join('');
 list.forEach(([p, , u], i) => {
  const el = T('s' + i);
  el.addEventListener('input', () => {
   const v = parseFloat(el.value); setP(spec, p, v);
   T('o' + i).textContent = `${fmt(v)} ${u}`;
   if (p === 'alturaCm') { // mantém as alturas internas proporcionais
    const k = v / o.alturaCm;
    if (spec.gelo) spec.gelo.alturaCm = o.gelo.alturaCm * k;
    if (spec.base.topoCm) spec.base.topoCm = o.base.topoCm * k;
    if (spec.base.perfil) spec.base.perfil = o.base.perfil.map(([x, y]) => [x, y * k]);
    if (spec.base.corteCorCm) spec.base.corteCorCm = o.base.corteCorCm * k;
    spec.percs.forEach((q, j) => { if (q.yCm) q.yCm = o.percs[j].yCm * k; if (q.hasteCm) q.hasteCm = o.percs[j].hasteCm * k; });
    if (spec.divisores) spec.divisores = o.divisores.map(y => y * k);
    if (spec.junta.caminho) spec.junta.caminho = o.junta.caminho.map(([x, y]) => [x, y * k]);
    if (spec.junta.suporteCm) spec.junta.suporteCm = o.junta.suporteCm * k;
    if (spec.junta.copo) spec.junta.copo.baseCm = o.junta.copo.baseCm * k;
    if (spec.junta.flanges) spec.junta.flanges = o.junta.flanges.map(([x, y, r]) => [x, y * k, r]);
    if (spec.bolinhas) spec.bolinhas = o.bolinhas.map(([x, y, z, r]) => [x, y * k, z, r]);
    if (spec.tubo.lateral) spec.tubo.lateral.y = o.tubo.lateral.y * k;
    if (spec.junta.espiral) Object.assign(spec.junta.espiral, { yCm: o.junta.espiral.yCm * k, alturaCm: o.junta.espiral.alturaCm * k });
    if (spec.junta.inline || spec.base.perfil && spec.base.pe) ['alturaCm', 'ateCm'].forEach(c => { if (o.base.pe[c]) spec.base.pe[c] = o.base.pe[c] * k; }); // o corpo apoia no pé
   }
   if (spec.base.formato === 'beaker') spec.base.alturaCm = Math.min(spec.base.alturaCm, spec.alturaCm * 0.5);
   if (spec.gelo) spec.gelo.alturaCm = Math.min(spec.gelo.alturaCm, spec.alturaCm - spec.bocal.alturaCm - 2);
   rebuild();
  });
 });
}

/* ---------------- toggles, modos e vistas ---------------- */
function applyToggles() {
 const on = id => T(id).checked;
 const show = (g, v) => { g.visible = v; g.traverse(o => { if (o.isCSS2DObject) o.element.style.display = v ? '' : 'none'; }); };
 bongs.forEach(({ parts }) => {
  parts.water.visible = on('t-water');
  parts.cubes.visible = on('t-ice');
  show(parts.dims, on('t-dims') && mode === 'single');
  show(parts.tags, on('t-dims') && mode === 'compare');
 });
 show(lighter, on('t-ref') && mode !== 'queda');
 show(mao, on('t-mao') && mode !== 'queda');
 controls.autoRotate = on('t-spin');
}
['t-water', 't-ice', 't-dims', 't-ref', 't-mao', 't-spin'].forEach(id => T(id).addEventListener('change', applyToggles));
T('t-water').addEventListener('change', () => { Q.P = null; agendaAnalise(true); }); // a água muda o peso
T('reset-dims').addEventListener('click', () => { spec = structuredClone(BONGS[currentId]); renderSliders(); rebuild(); });
function abrePainel(v) {
 T('panel').classList.toggle('open', v);
 T('menu').textContent = v ? 'Fechar' : 'Opções'; T('menu').setAttribute('aria-expanded', String(v));
 document.body.classList.toggle('painel', v);
 if (v && telaPequena.matches && !T('filtros').hidden) { T('filtros').hidden = true; renderModels(); } // uma folha por vez
}
T('menu').addEventListener('click', () => abrePainel(!T('panel').classList.contains('open')));

function route(instant) {
 const { rota: h, params } = lerHash(), L = interpretar(params);
 if (L.selecionados && L.selecionados.some(id => BONGS[id])) { selected.clear(); L.selecionados.filter(id => BONGS[id]).forEach(id => selected.add(id)); }
 if (h === 'comparar') { mode = 'compare'; if (!selected.size) (idsOf(openCat).length ? idsOf(openCat) : idsOf(openCat, true)).forEach(id => selected.add(id)); }
 else { const qd = h.startsWith('queda'), id = qd ? h.slice(6) : h; mode = qd ? 'queda' : 'single'; if (BONGS[id]) currentId = id; openCat = catOf(currentId); spec = structuredClone(BONGS[currentId]); T('t-ref').checked = !!spec.escala; renderSliders(); }
 renderModels(); rebuild(); view('iso', instant);
 if (params) aplicaLink(L);
}
addEventListener('hashchange', () => route());

let anim = null;
function view(name, instant) {
 const { cx, H, W } = focus;
 const aspect = Math.max(0.5, camera.aspect);
 const cmp = mode === 'compare';
 // tela pequena: o bong enche a área livre entre o cabeçalho e os botões (src/celular.js)
 const L = telaPequena.matches && enquadre.base;
 const cy = L && cmp ? H * 0.48 : focus.cy;
 const vis = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
 const d = L ? Math.max((H * (cmp ? 1.45 : 1.38) + 3) / (vis * L.h / innerHeight), (W * (cmp ? 1.18 : 1.35) + 6) / (vis * L.w / innerHeight))
  : cmp ? Math.max(H * 3.3 + 12, W * 2.9 / aspect + 10) : Math.max(H * 2.4 + 12, W * 1.9 / aspect + 10);
 if (L) enquadre.alturaPx = (H * (cmp ? 1.45 : 1.38) + 3) / (vis * d) * innerHeight; // o que precisa caber quando uma folha abre
 enquadre.mede();
 const P = {
  iso: cmp ? [d * 0.3, cy + d * 0.2, d * 0.95, cy] : [d * 0.62, cy + d * 0.28, d * 0.72, cy],
  front: [0, cy, d, cy],
  side: [d, cy, 0, cy],
  top: [0.01, d * 1.05, 0.01, cy * 0.6]
 }[name];
 const from = { p: camera.position.clone(), t: controls.target.clone() };
 let to;
 if (name === 'close' && bongs[0]) {
  const m = bongs[0].parts.mouth;
  to = { p: m.clone().add(V3(H * 0.3 + 4, H * 0.12 + 2.5, H * 0.5 + 6)), t: V3(m.x * 0.6, m.y - 0.5, 0) };
 } else to = { p: V3(cx + P[0], P[1], P[2]), t: V3(cx, P[3], 0) };
 const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
 acorda();
 anim = { from, to, t0: performance.now(), dur: instant || reduce ? 1 : 900 };
 document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === name));
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => view(b.dataset.view)));
controls.addEventListener('start', () => { anim = null; });

/* ---------------- simular tragada ---------------- */
// linha do tempo (s): puxada com fogo no bowl → pausa com a câmara cheia → puxada final que limpa
const PUFF = { draw: 4, pause: 4.2, clear: 5, fim: 6.6 };
const forca = t => t < 0.25 ? t / 0.25 : t < PUFF.pause ? 1 : t < PUFF.clear ? 0.1 : t < PUFF.fim ? 2.6 : 1.4;
let puff = null;
const puffBtn = T('puff'), puffCap = T('puff-cap');
function puffSteps() {
 const percs = bongs.some(b => (b.spec.percs || []).length), lateral = bongs.every(b => b.spec.junta.tipo === 'lateral');
 const ice = bongs.some(b => comGelo(b) && geloEm(b) > 0.004);
 return [
  [0, 'Fogo no bowl · a fumaça entra escura'],
  [1, lateral ? 'Desce pelo braço e borbulha nos percoladores' : percs ? 'Desce, borbulha na água e nos percoladores' : 'Desce pelo downstem e borbulha na água'],
  [2.6, ice ? 'Sobe pela câmara e esfria no gelo' : 'Sobe filtrada pela câmara'],
  [PUFF.pause, 'Pausa · a câmara fica cheia'],
  [PUFF.clear, 'Puxada final · sai pelo bocal, mais clara']
 ];
}
function startPuff() {
 if (limpeza) fimLimpeza();
 if (deposito) concluiDeposito();
 bongs.forEach(b => { b.parts.smoke.reset(); b.parts.smoke.obj.visible = true; b.parts.resina.prepara(); });
 puff = { t: 0, steps: puffSteps(), cap: -1 };
 deposito = { t: 0, ids: bongs.map(b => b.id), rapido: false };
 legenda = null; legendaAte = 0;
 som.comecaTragada(bongs);
 puffBtn.classList.add('run'); puffBtn.setAttribute('aria-pressed', 'true');
 puffCap.hidden = false;
 renderSujeira(); // já dá para limpar no meio da primeira tragada
}
function stopPuff(descarta) {
 som.paraTragada();
 bongs.forEach(b => { b.parts.smoke.reset(); b.parts.smoke.obj.visible = false; });
 puff = null; renderGelo();
 puffBtn.classList.remove('run'); puffBtn.setAttribute('aria-pressed', 'false');
 puffBtn.style.setProperty('--p', 0);
 // tragada interrompida: se a fumaça já passou, a resina termina de assentar depressa
 if (deposito) { if (descarta || deposito.t < 0.4) deposito = null; else deposito.rapido = true; }
 if (legenda && !descarta) { mostraLegenda(legenda); legenda = null; return; }
 escondeLegenda();
}
function escondeLegenda() { puffCap.classList.remove('on'); setTimeout(() => { if (!puff && !legendaAte) puffCap.hidden = true; }, 400); }
let legenda = null, legendaAte = 0;
function mostraLegenda(txt) {
 puffCap.hidden = false; puffCap.textContent = txt;
 puffCap.classList.remove('on'); void puffCap.offsetWidth; puffCap.classList.add('on');
 legendaAte = performance.now() + 4200;
}
function stepPuff(dt) {
 if (!puff) return;
 puff.t += dt;
 const t = puff.t, S = forca(t);
 let live = 0;
 bongs.forEach(b => { b.parts.smoke.obj.visible = true; live += b.parts.smoke.update(dt, t, S, t < PUFF.draw); });
 som.atualizaTragada(t < PUFF.fim ? S : S * Math.max(0, 1 - (t - PUFF.fim) / 1.2), t < PUFF.draw, bongs); // o fôlego acaba antes da última fumaça sair
 puffBtn.style.setProperty('--p', Math.min(1, t / (PUFF.fim + 1.5)));
 let k = 0; puff.steps.forEach(([t0], i) => { if (t >= t0) k = i; });
 if (k !== puff.cap) { puff.cap = k; puffCap.textContent = puff.steps[k][1]; puffCap.classList.remove('on'); void puffCap.offsetWidth; puffCap.classList.add('on'); }
 if ((t > PUFF.draw && live === 0) || t > 16) stopPuff();
}
puffBtn.addEventListener('click', () => (puff ? stopPuff() : startPuff()));

/* ---------------- água viva e gelo (src/agua.js, src/gelo.js) ---------------- */
const gelo = {}; // id → tragadas desde que o gelo foi reposto
const duraGelo = b => b.duraGelo || (b.duraGelo = duracaoGelo(b.spec, b.fx));
const comGelo = b => !!b.parts.gelo && T('t-ice').checked;
const geloEm = b => restaGelo((gelo[b.id] || 0), duraGelo(b));
// ar atravessando a água: a puxada, a pausa e a puxada final que limpa a câmara
const vazao = t => t < PUFF.draw ? Math.min(1, t / 0.4) : t < PUFF.pause ? (PUFF.pause - t) / (PUFF.pause - PUFF.draw) : t < PUFF.clear ? 0 : t < PUFF.fim ? 1.5 : 0;
function stepAgua(dt, now) {
 const vaz = puff ? vazao(puff.t) : 0, orc = bongs.length > 6 ? 0.35 : bongs.length > 2 ? 0.6 : 1;
 bongs.forEach(b => {
  if (comGelo(b)) {
   // o gelo derrete ao longo da tragada; a conta já inclui o minuto até a próxima
   if (puff && puff.t < PUFF.fim) gelo[b.id] = Math.min(duraGelo(b), (gelo[b.id] || 0) + Math.min(dt, PUFF.fim - puff.t) / PUFF.fim);
   const r = geloEm(b), e = b.parts.gelo; e.atualiza(r);
   b.parts.agua.soma((1 - r) * b.fx.cubos.n * b.fx.cubos.c ** 3 * 0.87, b.fx.cubos.y);
   b.pingo = (b.pingo ?? 1.5) - dt * (puff ? 2.2 : 0.35);
   if (b.pingo < 0 && r > 0.004) { b.pingo = 0.7 + Math.random() * 1.6; const a = Math.random() * 6.28, q = (b.fx.rt - b.fx.w) * 0.45 * Math.random(); b.parts.agua.pinga(Math.cos(a) * q, e.ponta.y, Math.sin(a) * q); }
  }
  b.parts.agua.update(dt, { tempo: now / 1000, vaz, t: puff ? puff.t : 9, sujo: nDe(b.id), orc, camY: camera.position.y, grupo: b.group });
 });
 if (puff && (tGelo += dt) > 0.4) { tGelo = 0; renderGelo(); }
}
let tGelo = 0;
function renderGelo() {
 const lista = mode === 'queda' ? [] : bongs.filter(comGelo), box = T('gelo-info');
 T('sec-gelo').hidden = !lista.length;
 if (!lista.length) return;
 T('refill').disabled = !lista.some(b => gelo[b.id] > 0);
 const barra = r => `<i class="fi-bar"><i style="width:${Math.round(r * 100)}%" class="gelo"></i></i>`, ml = v => v < 10 ? fmt(v) : Math.round(v);
 if (lista.length > 1) {
  box.innerHTML = lista.map(b => { const r = geloEm(b), e = efeitoGelo(b.spec, b.fx, r);
   return `<div class="qd-row fi-resf"><span>${b.spec.curto}<small>dura ${nTragadas(duraGelo(b))}</small></span><b>${r > 0.004 ? '−' + grausTxt(e.menos).replace('menos de ', '') : 'derreteu'}</b>${barra(r)}</div>`; }).join('');
  return;
 }
 const b = lista[0], r = geloEm(b), e = efeitoGelo(b.spec, b.fx, r), Q = b.fx.cubos, n = Math.round(gelo[b.id] || 0), falta = duraGelo(b) - (gelo[b.id] || 0);
 box.innerHTML = (r > 0.004
  ? `<div class="qd-big"><b>−${grausTxt(e.menos).replace('menos de ', '')}</b><span>a fumaça chega à boca mais fria do que sem gelo${n ? ', com o que sobrou dele' : ''}</span></div>`
  : '<div class="qd-big"><b>0 °C</b><span>o gelo derreteu todo: a fumaça chega como se não tivesse gelo</span></div>')
  + `<div class="qd-row fi-resf"><span>Gelo que resta<small>${Q.n} ${Q.n > 1 ? 'cubos' : 'cubo'} de ${fmt(Q.c)} cm no começo</small></span><b>${Math.round(r * 100)}%</b>${barra(r)}</div>`
  + `<div class="qd-row"><span>${r > 0.004 ? 'Ainda dura' : 'Durou'}<small>uma tragada por minuto</small></span><b>${nTragadas(r > 0.004 ? falta : duraGelo(b))}</b></div>`
  + `<div class="qd-row"><span>Água que derreteu<small>pinga no bong e sobe o nível</small></span><b>${ml((1 - r) * e.m0)} ml</b></div>`;
}
T('refill').addEventListener('click', () => { bongs.forEach(b => { delete gelo[b.id]; }); renderGelo(); });
T('t-ice').addEventListener('change', renderGelo);

/* ---------------- resina: tragadas acumuladas por modelo ---------------- */
// id → { camadas: [{ n tragadas, r rodadas de limpeza }], agua: tragadas desde a última limpeza } (limpeza.js)
const sujeira = {};
const sujDe = id => sujeira[id] || (sujeira[id] = novaSujeira());
const nDe = id => sujeira[id] ? sujeira[id].agua : 0;
const restoDe = id => sujeira[id] ? sujeira[id].camadas.length > 0 : false;
let deposito = null; // tragada assentando: { t, ids, rapido }
let limpeza = null;  // rodada de álcool e sal em curso: { t0, dur, ids, agua0, alcool }
const limparBtn = T('clean'), sHits = T('s-hits');
// uma rodada: água sai, álcool e sal entram, sacode, enxágue (frações de limpeza.dur)
const RODADA = { troca: 0.12, sacode: [0.16, 0.84], enxague: 0.9 };
function concluiDeposito() {
 deposito.ids.forEach(id => { const S = sujDe(id); somaTragada(S, MAX_TRAGADAS); S.rodadas = 0; });
 const n = Math.max(...deposito.ids.map(nDe));
 deposito = null;
 legenda = `${n}ª tragada · ${estagioCurto(n)}`;
 if (!puff) { mostraLegenda(legenda); legenda = null; }
 renderSujeira();
}
function limpar() {
 if (puff) stopPuff(true);
 if (limpeza) fimLimpeza();
 if (deposito) concluiDeposito();
 const ids = bongs.map(b => b.id).filter(restoDe);
 if (!ids.length) return;
 const alcool = {};
 ids.forEach(id => { // o álcool escurece com a resina que dissolve nesta rodada
  const b = bongs.find(x => x.id === id), S = sujDe(id), a = balanco(b, S.camadas), d = balanco(b, comRodada(S, 1));
  alcool[id] = Math.min(60, (a.sobra - d.sobra) / Math.max(a.total, 1e-9) * S.camadas.reduce((x, c) => x + c.n, 0) * 0.8);
 });
 const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
 limpeza = { t0: performance.now(), dur: reduz ? 400 : 4200, ids, agua0: Object.fromEntries(ids.map(id => [id, nDe(id)])), alcool, reduz };
 const r = Math.max(...ids.map(id => (sujDe(id).rodadas || 0) + 1));
 mostraLegenda(`${r}ª rodada · álcool isopropílico e sal grosso, sacudindo`);
}
function fimLimpeza() {
 const L = limpeza; limpeza = null;
 L.ids.forEach(id => { const S = sujDe(id); somaRodada(S); S.rodadas = (S.rodadas || 0) + 1; });
 bongs.forEach(b => { b.group.rotation.set(0, 0, 0); b.group.position.y = 0; b.parts.sal.update(0, 0); });
 const b = bongs.find(x => L.ids.includes(x.id));
 if (b && bongs.length === 1) { // conta o total desde que a sujeira começou a sair
  const S = sujDe(b.id), base = S.camadas.map(c => ({ n: c.n, r: 0 }));
  const B = balanco(b, S.camadas), B0 = balanco(b, base);
  mostraLegenda(textoBalanco({ ...B, sai: B0.total > 0 ? 1 - B.sobra / B0.total : 1 }, S.rodadas || 1));
 } else mostraLegenda('Rodada concluída · compare onde a resina ficou em cada um');
 renderSujeira();
}
function renderSujeira() {
 const n = bongs.length ? Math.max(...bongs.map(b => nDe(b.id))) : 0;
 const badge = T('puff-n');
 badge.hidden = !n; badge.textContent = n;
 limparBtn.disabled = !bongs.some(b => restoDe(b.id)) && !deposito;
 sHits.value = n;
 T('o-hits').textContent = n === 1 ? '1 tragada' : `${n} tragadas`;
 const b0 = bongs[0], resto = b0 && !n && restoDe(b0.id);
 T('dirt-note').textContent = resto ? 'Água trocada. A resina que a limpeza não tirou continua no vidro; a próxima rodada tira mais um pouco.' : estagio(n, b0 && b0.spec);
 renderLimpeza();
}
function atualizaResina(dt, now) {
 let k = null;
 if (limpeza) { k = Math.min(1, (now - limpeza.t0) / limpeza.dur); if (k >= 1) { fimLimpeza(); k = null; } }
 if (deposito) {
  deposito.t = puff && !deposito.rapido ? puff.t : deposito.t + dt * 4;
  if (deposito.t >= FIM_DEPOSITO) concluiDeposito();
 }
 if (legendaAte && now > legendaAte && !puff && !limpeza) { legendaAte = 0; escondeLegenda(); }
 const e = x => x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
 const sv = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
 const tempo = now / 1000;
 bongs.forEach(b => {
  const S = sujDe(b.id), L = k != null && limpeza.ids.includes(b.id);
  let camadas = S.camadas, n = S.agua, agita = 0;
  if (L) {
   const [s0, s1] = RODADA.sacode;
   camadas = comRodada(S, e(sv(s0, s1, k)));
   // a água suja sai, o álcool entra e escurece com a resina dissolvida, o enxágue deixa água nova
   n = limpeza.agua0[b.id] * (1 - sv(0, RODADA.troca, k)) + limpeza.alcool[b.id] * sv(s0, s1, k) * (1 - sv(RODADA.enxague, 1, k));
   agita = limpeza.reduz ? 0 : sv(s0, s0 + 0.06, k) * (1 - sv(s1 - 0.06, s1, k));
   // sacudir com a boca e a junta tampadas: balança em volta da base
   b.group.rotation.z = 0.16 * agita * Math.sin(tempo * 2 * Math.PI * 2.6);
   b.group.rotation.x = 0.07 * agita * Math.sin(tempo * 2 * Math.PI * 1.9 + 1);
   b.group.position.y = 0.5 * agita * Math.abs(Math.sin(tempo * 2 * Math.PI * 2.6));
   b.parts.sal.update(agita > 0 ? 0.3 + 0.7 * agita : sv(RODADA.troca, s0, k) * (1 - sv(s1, RODADA.enxague, k)) * 0.3, tempo);
  }
  b.parts.resina.update({ camadas, n, agita, t: deposito && deposito.ids.includes(b.id) ? deposito.t : -1, tempo, dt });
 });
}
limparBtn.addEventListener('click', limpar);
sHits.addEventListener('input', () => {
 if (puff) stopPuff(true);
 if (limpeza) fimLimpeza();
 deposito = null;
 const n = parseInt(sHits.value, 10);
 bongs.forEach(b => { sujeira[b.id] = novaSujeira(n); });
 renderSujeira();
});
T('wash').addEventListener('click', () => { // lavagem completa: molho longo e escova
 if (limpeza) fimLimpeza();
 bongs.forEach(b => { sujeira[b.id] = novaSujeira(); });
 renderSujeira();
});

/* nota de facilidade de limpar (limpeza.js): calculada depois que a cena aparece */
let timerLimpeza = 0;
function renderLimpeza() {
 const box = T('limpeza-info');
 T('wash').hidden = !bongs.some(b => restoDe(b.id));
 const prontos = bongs.filter(b => b.limpeza);
 if (prontos.length < bongs.length) {
  box.innerHTML = '<p class="note">Calculando…</p>';
  clearTimeout(timerLimpeza);
  timerLimpeza = setTimeout(() => { bongs.forEach(notaLimpeza); renderLimpeza(); renderFicha(); }, 250);
  return;
 }
 const nf = v => v.toFixed(1).replace('.', ',');
 if (bongs.length > 1) {
  box.innerHTML = bongs.slice().sort((a, b) => b.limpeza.nota - a.limpeza.nota).map(b => {
   const L = b.limpeza, t = textoNota(L);
   return `<div class="qd-row"><span>${b.spec.curto}<small>${t.presa}</small></span><b>${nf(L.nota)}</b><small>${L.rotulo}</small></div>`;
  }).join('');
  return;
 }
 const L = bongs[0].limpeza, t = textoNota(L);
 box.innerHTML = `<div class="qd-big lp"><b>${nf(L.nota)}<small>/10</small></b><span>${L.rotulo} de limpar com álcool isopropílico e sal grosso</span></div>`
  + `<div class="qd-row"><span>1 rodada de 1 min<small>sacudindo, com a boca e a junta tampadas</small></span><b>${Math.round(L.saiPrimeira * 100)}%</b><small>da resina sai</small></div>`
  + `<div class="qd-row"><span>${t.rod}</span><b>${L.rodadas95 > 12 ? '12+' : L.rodadas95}</b><small>${L.rodadas95 === 1 ? 'rodada' : 'rodadas'}</small></div>`
  + `<p class="note">${t.presa}.</p>`;
}
const Q = { piso: 'porcelanato', P: null, an: null, corpo: null, estado: 'parado', ang: 0, segura: null, ultima: null, timer: 0, alturaSolta: 0, primeiro: false, home: null };
const cacos = new Estilhacos(scene);
const fixBtn = T('fix'), recBtn = T('rec');
const reduzMov = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// área de queda com o piso escolhido, sumindo nas bordas
const PATCH = 110, texPiso = {};
const patch = new THREE.Mesh(new THREE.CircleGeometry(PATCH, 96), new THREE.MeshStandardMaterial({
 transparent: true, alphaMap: mascaraRedonda(), depthWrite: false
}));
patch.rotation.x = -Math.PI / 2; patch.position.y = 0.015; patch.visible = false; scene.add(patch);
cenarios = makeCenarios({ scene, renderer, key, rim, hemi, floor, grid, patch });
function aplicaPiso() {
 const m = patch.material;
 m.map = texPiso[Q.piso] || (texPiso[Q.piso] = texturaPiso(Q.piso, PATCH * 2));
 m.roughness = { porcelanato: 0.8, madeira: 0.85, tapete: 1 }[Q.piso];
 m.envMapIntensity = { porcelanato: 0.12, madeira: 0.08, tapete: 0.02 }[Q.piso];
 m.needsUpdate = true;
}
aplicaPiso();
const sombraQ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobMap, transparent: true, depthWrite: false }));
sombraQ.rotation.x = -Math.PI / 2; sombraQ.position.y = 0.03; sombraQ.visible = false; scene.add(sombraQ);
// régua: do ponto mais baixo até o chão, e a altura em que a chance de quebrar chega a 50%
const regua = new THREE.Group(); regua.visible = false; scene.add(regua);
const reguaMat = new THREE.LineDashedMaterial({ color: 0x7fe3ff, dashSize: 1.4, gapSize: 0.9, transparent: true, opacity: 0.9 });
const reguaLinha = new THREE.Line(new THREE.BufferGeometry(), reguaMat);
const limMat = new THREE.LineBasicMaterial({ color: 0xff8a73, transparent: true, opacity: 0.9 });
const limLinha = new THREE.LineSegments(new THREE.BufferGeometry(), limMat);
const lblAltura = label('');
const lblLimite = new CSS2DObject(Object.assign(document.createElement('div'), { className: 'limwrap', innerHTML: '<span class="lbl lim"></span>' }));
regua.add(reguaLinha, limLinha, lblAltura, lblLimite);
const COR = { ok: new THREE.Color(0x7fe3ff), alerta: new THREE.Color(0xffc56b), perigo: new THREE.Color(0xff6f5e) };

const cm = h => h >= 150 ? 'mais de 1,5 m' : `${Math.round(h)} cm`;
const pct = p => p < 0.01 ? 'menos de 1%' : p > 0.99 ? 'mais de 99%' : `${Math.round(p * 100)}%`;
const kg = g => g >= 1000 ? `${fmt(g / 1000)} kg` : `${Math.round(g)} g`;

vivos.push(() => mode !== 'queda' && T('t-water').checked && bongs.some(b => nDe(b.id) > 0)); // cinza boiando na água suja
vivos.push(() => !!(anim || puff || deposito || limpeza || legendaAte || controls.autoRotate));
vivos.push(() => T('t-water').checked && bongs.some(b => b.parts.agua.vivo)); // ondas, bolhas e gotas até assentar
vivos.push(() => mode === 'queda' && Q.estado !== 'parado');
function agendaAnalise(novoCorpo) {
 clearTimeout(Q.timer);
 if (mode === 'compare' || !bongs[0]) { Q.an = null; renderQueda(); return; }
 Q.timer = setTimeout(() => {
  const b = bongs[0];
  const trocou = !Q.P;
  if (trocou) Q.P = propriedades(b, T('t-water').checked && b.spec.agua.nivelCm > 0);
  Q.an = analisar(Q.P, Q.piso);
  if (mode === 'queda' && (trocou || novoCorpo || !Q.corpo)) preparaCorpo();
  acorda();
  renderQueda();
 }, 120);
}

function preparaCorpo() {
 cacos.limpar();
 const b = bongs[0]; if (!b || !Q.P) return;
 b.group.visible = true;
 Q.corpo = new CorpoRigido(Q.P);
 Q.corpo.pousar(new THREE.Quaternion(), 0, 0); Q.corpo.dorme = true;
 Q.corpo.aoImpacto = aoImpacto;
 Q.corpo.aplicar(b.group);
 const o = new THREE.Object3D(); Q.corpo.aplicar(o); o.updateMatrix(); Q.home = o.matrix.clone();
 Q.estado = 'parado'; Q.segura = null;
 renderBotoesQueda();
}

function renderBotoesQueda() {
 const quebrado = Q.estado === 'quebrado';
 fixBtn.disabled = !quebrado; fixBtn.classList.toggle('pulse', quebrado);
 recBtn.disabled = quebrado || Q.estado === 'consertando';
}

let timerSom = 0;
function renderQueda() {
 clearTimeout(timerSom);
 if (mode === 'queda') timerSom = setTimeout(() => som.prepara(vidroDaQueda()), 400);
 T('pisos').innerHTML = Object.entries(PISOS).map(([k, p]) => `<button data-piso="${k}" class="${k === Q.piso ? 'on' : ''}" aria-pressed="${k === Q.piso}">${p.nome}</button>`).join('');
 T('pisos').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
  Q.piso = b.dataset.piso; aplicaPiso();
  if (Q.P) Q.an = analisar(Q.P, Q.piso);
  renderQueda();
 }));
 const box = T('queda-info'), an = Q.an, P = Q.P;
 if (!an) { box.innerHTML = '<p class="note">Calculando…</p>'; return; }
 const lo = razaoPara(0.1), hi = razaoPara(0.9), piso = PISOS[Q.piso].nome.toLowerCase();
 box.innerHTML = `<div class="qd-big"><b>${cm(an.minimo)}</b><span>de queda já dão 50% de chance de quebrar, no pior jeito de cair, em ${piso}</span></div>`
  + an.casos.map(c => `<div class="qd-row"><span>${c.nome}<small>bate ${c.zona.nome}</small></span><b>${cm(c.h50)}</b><small>${cm(c.h50 * lo)} a ${cm(c.h50 * hi)}</small></div>`).join('')
  + `<div class="qd-row"><span>Tombar parado<small>${an.tombar.zona ? 'bate ' + an.tombar.zona.nome : 'de pé, sem queda'}</small></span><b>${pct(an.tombar.p)}</b><small>de chance de quebrar</small></div>`
  + `<p class="note">Peso estimado: ${kg(P.massaVidro)} de vidro${P.massaAgua > 1 ? ` + ${kg(P.massaAgua)} de água` : ''}. Os números são uma estimativa de um modelo físico simplificado de impacto no vidro borossilicato, não um ensaio de laboratório. A faixa vai de 10% a 90% de chance de quebrar.</p>`;
 if (mode === 'queda') {
  const s = spec;
  T('specs').innerHTML = [['Altura', `${fmt(s.alturaCm)} cm`], ['Vidro', `${fmt(s.paredeMm)} mm`], ['Peso', kg(P.massa)], ['Limite (50%)', cm(an.minimo)], ['Piso', PISOS[Q.piso].nome]]
   .map(([k, v]) => `<div class="chip"><b>${v}</b><span>${k}</span></div>`).join('');
 }
 renderFicha();
}

function corAgua() { return new THREE.Color(0xa9dcef).lerp(new THREE.Color(0x8c5a22), Math.min(1, nDe(currentId) / 80)); }

const vidroDaQueda = () => ({ w: spec.paredeMm, H: spec.alturaCm, piso: Q.piso });
function aoImpacto(E, c, ponto, vn) {
 const U = energiaLimite(c.zona, Q.piso, Q.corpo.q), p = chanceQuebra(E, U);
 const vidro = vidroDaQueda();
 if (p < 0.005 && !Q.primeiro) { som.toque(vidro, vn / 500); return false; } // quiques leves não contam
 const quebra = Math.random() < p;
 if (quebra) som.quebra(vidro, E); else som.toque(vidro, vn / 300);
 const r = { altura: Q.alturaSolta, v: vn / 100, E, p, zona: c.zona.nome, quebra, quique: !Q.primeiro };
 Q.primeiro = false; Q.ultima = r;
 mostraLegenda(quebra ? `Quebrou! Bateu ${r.zona} a ${fmt(r.v)} m/s · a chance era de ${pct(p)}`
  : `${r.quique ? 'Quicou e aguentou' : 'Aguentou'} · bateu ${r.zona} a ${fmt(r.v)} m/s · chance de quebrar: ${pct(p)}`);
 renderUltima();
 if (quebra) quebrar(E, ponto);
 return quebra;
}
function renderUltima() {
 const r = Q.ultima, el = T('q-ultima');
 if (!r) { el.innerHTML = ''; return; }
 el.innerHTML = `<h2>Última queda</h2><div class="qd-res ${r.quebra ? 'mal' : 'bem'}"><b>${r.quebra ? 'Quebrou' : 'Aguentou'}</b><span>${r.quique ? 'num quique' : 'de ' + cm(r.altura)}</span></div>`
  + `<div class="qd-row"><span>Impacto</span><b>${fmt(r.v)} m/s</b><small>${fmt(r.v * 3.6)} km/h</small></div>`
  + `<div class="qd-row"><span>Energia<small>bateu ${r.zona}</small></span><b>${fmt(r.E)} J</b><small>chance ${pct(r.p)}</small></div>`;
}

function quebrar(E, ponto) {
 const b = bongs[0], c = Q.corpo;
 b.group.updateMatrixWorld(true);
 const agua = Q.P.massaAgua > 1 ? { volume: Q.P.massaAgua, centro: c.x.clone().setY(Math.max(1, ponto.y)), cor: corAgua() } : null;
 cacos.quebrar({ core: b.core, group: b.group, impacto: ponto, energia: E, corpo: c, w: spec.paredeMm / 10, H: spec.alturaCm, agua });
 b.group.visible = false;
 Q.estado = 'quebrado'; Q.segura = null;
 renderBotoesQueda();
}
function consertar() {
 if (Q.estado !== 'quebrado') return;
 Q.estado = 'consertando'; renderBotoesQueda();
 mostraLegenda('Consertando · cada caco volta para o seu lugar');
 cacos.consertar(Q.home, () => { preparaCorpo(); mostraLegenda('Inteiro de novo'); }, reduzMov());
}
fixBtn.addEventListener('click', consertar);
recBtn.addEventListener('click', () => { if (Q.estado !== 'quebrado' && Q.estado !== 'consertando') preparaCorpo(); });
T('go-queda').addEventListener('click', () => { location.hash = 'queda/' + currentId; });
const sAng = T('s-ang');
const nomeAng = a => a === 0 ? '0° · em pé' : a === 90 ? '90° · deitado' : a === 180 ? '180° · de cabeça para baixo' : `${a}°`;
sAng.addEventListener('input', () => { Q.ang = parseInt(sAng.value, 10); T('o-ang').textContent = nomeAng(Q.ang); });

// pegar, levantar e soltar
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function raioDe(e) {
 const r = renderer.domElement.getBoundingClientRect();
 ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
 ray.setFromCamera(ndc, camera); return ray;
}
stage.addEventListener('pointerdown', e => {
 if (mode !== 'queda' || !Q.corpo || e.button !== 0 || !(Q.estado === 'parado' || Q.estado === 'caindo')) return;
 const hit = raioDe(e).intersectObject(bongs[0].core, true)[0];
 if (!hit) return;
 e.stopPropagation(); e.preventDefault(); // não deixa o OrbitControls girar a câmera
 const c = Q.corpo, n = camera.position.clone().sub(hit.point).setY(0).normalize();
 Q.segura = {
  plano: new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit.point), eixo: n, id: e.pointerId,
  local: hit.point.clone().sub(c.x).applyQuaternion(c.q.clone().invert()), alvo: hit.point.clone(), vel: new THREE.Vector3()
 };
 c.dorme = true; Q.estado = 'segurando'; anim = null;
 stage.setPointerCapture(e.pointerId);
 stage.classList.add('pegando');
}, true);
stage.addEventListener('pointermove', e => {
 const S = Q.segura; if (!S || e.pointerId !== S.id) return;
 const p = raioDe(e).ray.intersectPlane(S.plano, new THREE.Vector3());
 if (p) S.alvo.copy(p);
});
const soltar = e => {
 const S = Q.segura; if (!S || (e && e.pointerId !== S.id)) return;
 Q.segura = null; stage.classList.remove('pegando');
 if (Q.estado !== 'segurando') return;
 const c = Q.corpo;
 c.v.copy(S.vel).clampLength(0, 350); c.w.set(0, 0, 0);
 Q.alturaSolta = c.x.y + c.baixo();
 c.dorme = false; c.parado = 0; c.emContato.clear();
 Q.primeiro = Q.alturaSolta > 0.5;
 Q.estado = 'caindo';
};
stage.addEventListener('pointerup', soltar);
stage.addEventListener('pointercancel', soltar);

function segurar(dt) {
 const S = Q.segura, c = Q.corpo;
 const qAlvo = new THREE.Quaternion().setFromAxisAngle(S.eixo, -THREE.MathUtils.degToRad(Q.ang));
 c.q.slerp(qAlvo, 1 - Math.exp(-9 * dt));
 const des = S.alvo.clone().sub(S.local.clone().applyQuaternion(c.q)), prev = c.x.clone();
 c.x.lerp(des, 1 - Math.exp(-20 * dt));
 const low = c.baixo();
 c.x.y = THREE.MathUtils.clamp(c.x.y, -low, 400 - low); // do chão até 4 m
 if (dt > 0) S.vel.lerp(c.x.clone().sub(prev).divideScalar(dt), 1 - Math.exp(-12 * dt));
 c.aplicar(bongs[0].group);
}

function atualizaRegua() {
 const c = Q.corpo, mostra = Q.estado === 'segurando' || (Q.estado === 'caindo' && Q.primeiro);
 regua.visible = mostra;
 [lblAltura, lblLimite].forEach(l => { l.element.style.display = mostra ? '' : 'none'; });
 if (!mostra) return;
 let low = null, ly = Infinity; const r = new THREE.Vector3();
 Q.P.contato.forEach(k => { r.copy(k.r).applyQuaternion(c.q).add(c.x); if (r.y < ly) { ly = r.y; low = r.clone(); } });
 const h = Math.max(0, ly), lim = limiteNaPose(Q.P, c.q, Q.piso).h50;
 reguaLinha.geometry.setFromPoints([V3(low.x, 0, low.z), V3(low.x, h, low.z)]); reguaLinha.computeLineDistances();
 const cor = h < lim * razaoPara(0.1) ? COR.ok : h < lim ? COR.alerta : COR.perigo;
 reguaMat.color.copy(cor);
 lblAltura.position.set(low.x + 1.2, h / 2, low.z);
 lblAltura.element.textContent = `${Math.round(h)} cm`;
 lblAltura.element.style.color = '#' + cor.getHexString(); lblAltura.element.style.borderColor = `#${cor.getHexString()}66`;
 const vis = lim < 420 && Q.estado === 'segurando';
 limLinha.visible = vis; lblLimite.element.style.display = vis ? '' : 'none';
 if (vis) {
  limLinha.geometry.setFromPoints([V3(low.x - 6, lim, low.z), V3(low.x + 6, lim, low.z)]);
  lblLimite.position.set(low.x - 6.5, lim, low.z); // o texto fica à esquerda do traço (CSS)
  lblLimite.element.firstChild.textContent = `${telaPequena.matches ? 'limite 50%' : '50% de chance de quebrar'} · ${Math.round(lim)} cm`;
 }
}
function atualizaSombra() {
 const c = Q.corpo; if (!c) return;
 const b = bongs[0], h = Math.max(0, c.x.y + c.baixo()), R = footD(b.spec) / 2;
 sombraQ.visible = b.group.visible;
 sombraQ.position.set(c.x.x, 0.03, c.x.z);
 sombraQ.scale.setScalar(R * 4.4 * (1 + h / 60));
 sombraQ.material.opacity = 1 / (1 + h / 25);
}
function stepQueda(dt) {
 if (mode !== 'queda') return;
 cacos.update(dt);
 if (!Q.corpo) return;
 if (Q.estado === 'segurando' && Q.segura) segurar(dt);
 else if (Q.estado === 'caindo') {
  Q.corpo.passo(dt, Q.piso);
  if (Q.estado === 'caindo') {
   Q.corpo.aplicar(bongs[0].group);
   if (Q.corpo.dorme) {
    Q.estado = 'parado';
    if (Q.primeiro) { Q.primeiro = false; mostraLegenda('Aguentou · a queda foi curta demais para machucar o vidro'); }
   }
  }
 }
 atualizaRegua(); atualizaSombra();
}

/* ---------------- link compartilhável (src/compartilhar.js) ---------------- */
function aplicaLink(L) {
 if (L.cenario) mudaCenario(L.cenario);
 if (L.ligados) { Object.entries(L.ligados).forEach(([id, v]) => { T(id).checked = v; }); applyToggles(); }
 if (L.tragadas != null && mode !== 'queda') {
  deposito = null; limpeza = null;
  bongs.forEach(b => { sujeira[b.id] = novaSujeira(Math.min(MAX_TRAGADAS, L.tragadas)); });
  renderSujeira();
 }
 if (mode === 'queda') {
  if (L.piso && PISOS[L.piso]) { Q.piso = L.piso; aplicaPiso(); if (Q.P) Q.an = analisar(Q.P, Q.piso); renderQueda(); }
  if (L.angulo != null) { Q.ang = Math.round(L.angulo / 5) * 5; sAng.value = Q.ang; T('o-ang').textContent = nomeAng(Q.ang); }
 }
 if (L.camera) {
  anim = null;
  camera.position.fromArray(L.camera.p); controls.target.fromArray(L.camera.t);
  document.querySelectorAll('[data-view]').forEach(b => b.classList.remove('on'));
  controls.update();
 }
 if (L.ar) T('ar').classList.add('pulse');
}
function linkAtual(extra) {
 const rota = mode === 'compare' ? 'comparar' : mode === 'queda' ? 'queda/' + currentId : currentId;
 const ligados = Object.fromEntries(Object.values(EXIBIR).map(id => [id, T(id).checked]));
 const n = bongs.length ? Math.max(...bongs.map(b => nDe(b.id))) : 0;
 return montarLink({
  rota, camera: camera.position, alvo: controls.target, ligados,
  tragadas: mode === 'queda' ? 0 : n,
  selecionados: mode === 'compare' ? IDS.filter(id => selected.has(id)) : null,
  cenario: cenarios.atual, piso: mode === 'queda' ? Q.piso : null, angulo: mode === 'queda' ? Q.ang : 0, ...extra
 });
}
T('share').addEventListener('click', async () => {
 const url = linkAtual();
 history.replaceState(null, '', url); // a barra de endereço também passa a ter o estado
 const r = await entregarLink(url, document.title);
 mostraLegenda(r === 'copiado' ? 'Link copiado · abre com este ângulo, sujeira e modelos'
  : r === 'compartilhado' ? 'Link compartilhado' : r === 'cancelado' ? 'Compartilhamento cancelado' : 'O link está na barra de endereço');
});

/* ---------------- cenários e som (src/cenarios.js, src/som.js) ---------------- */
const lembra = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
function mudaCenario(id, guarda) {
 if (!CENARIOS[id]) id = 'estudio';
 cenarios.aplica(id); som.lugar(id); acorda();
 dimLine.color.set(cenarios.claro ? 0x0b5a72 : 0x7fe3ff);
 T('cenarios').querySelectorAll('button').forEach(b => { const on = b.dataset.cenario === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
 if (guarda) lembra('cenario', id);
}
T('cenarios').innerHTML = Object.entries(CENARIOS).map(([id, c]) => `<button data-cenario="${id}" aria-pressed="false"><i></i>${c.nome}</button>`).join('');
T('cenarios').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
 if (b.dataset.cenario === cenarios.atual) return;
 stage.classList.add('trocando'); // escurece enquanto o cenário é montado
 setTimeout(() => { mudaCenario(b.dataset.cenario, true); requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('trocando'))); }, reduzMov() ? 0 : 180);
}));
const somBtn = T('som');
function renderSom() {
 somBtn.setAttribute('aria-pressed', String(som.ligado)); somBtn.classList.toggle('mudo', !som.ligado);
 somBtn.title = somBtn.ariaLabel = som.ligado ? 'Desligar o som' : 'Ligar o som';
}
somBtn.addEventListener('click', () => { som.liga(!som.ligado); if (som.ligado && puff) som.comecaTragada(bongs); renderSom(); });
renderSom();

/* ---------------- AR: tamanho real na mesa (src/ar.js) ---------------- */
let arOcupado = false;
T('ar').addEventListener('click', async () => {
 if (arOcupado || mode === 'queda') return;
 T('ar').classList.remove('pulse');
 arOcupado = true;
 try {
  // o exportador USDZ e o QR só baixam quando alguém pede o AR
  const { suportaQuickLook, suportaWebXR, modeloAR, abrirQuickLook, abrirWebXR, mostrarQR } = await import('./ar.js');
  const fazModelo = () => modeloAR(stageGroup, bongs.flatMap(b => [[b.parts.water, 'agua'], [b.parts.cubes, 'gelo']]));
  if (suportaQuickLook()) {
   mostraLegenda('Preparando o modelo em tamanho real…');
   await abrirQuickLook(fazModelo());
  } else if (await suportaWebXR()) {
   if (puff) stopPuff(true);
   await abrirWebXR(fazModelo(), {
    aoComecar: () => renderer.setAnimationLoop(null),
    aoTerminar: () => { acorda(); last = performance.now(); renderer.setAnimationLoop(frame); }
   });
  } else if (matchMedia('(pointer: coarse)').matches) {
   mostraLegenda('Este navegador não abre AR · no Android use o Chrome, no iPhone o Safari');
  } else mostrarQR(linkAtual({ ar: true }));
 } catch (e) {
  console.error(e);
  mostraLegenda('Não deu para abrir o AR neste aparelho');
 } finally { arOcupado = false; }
});

/* ---------------- texturas auxiliares ---------------- */
function gradientTexture() {
 const c = document.createElement('canvas'); c.width = 16; c.height = 512;
 const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
 gr.addColorStop(0, '#1d262e'); gr.addColorStop(0.55, '#0f1418'); gr.addColorStop(1, '#090b0d');
 g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function blobTexture() {
 const c = document.createElement('canvas'); c.width = c.height = 256;
 const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
 gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.35, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
 g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------------- loop ---------------- */
const enquadre = criaEnquadre(camera, () => acorda(500));
function resize() {
 const w = stage.clientWidth, h = stage.clientHeight;
 renderer.setSize(w, h, false); labels.setSize(w, h);
 smokeMaterial.uniforms.uH.value = pontosUH.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
 camera.aspect = w / h; camera.updateProjectionMatrix();
 enquadre.mede(); acorda();
}
quali.aoMudar = resize;
const ro = new ResizeObserver(resize); ro.observe(stage);
const ease = t => 1 - Math.pow(1 - t, 3);
let last = performance.now();
function frame(now) {
 const ativo = now < acordadoAte;
 if (!ativo && !vivos.some(f => f())) { last = now; quali.pausa(); return; }
 if (!ativo && telaPequena.matches && !puff && !anim && now - last < 30) return; // em repouso, 30 quadros por segundo bastam
 quali.mede(now);
 const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
 stepPuff(dt);
 atualizaResina(dt, now);
 stepQueda(dt);
 stepAgua(dt, now);
 if (anim) {
  const k = ease(Math.min(1, (now - anim.t0) / anim.dur));
  camera.position.lerpVectors(anim.from.p, anim.to.p, k);
  controls.target.lerpVectors(anim.from.t, anim.to.t, k);
  if (k >= 1) anim = null;
 }
 controls.update();
 enquadre.passo(dt);
 followFloor();
 renderer.render(scene, camera);
 labels.render(scene, camera);
 if (mode === 'compare') separaEtiquetas();
}
// no Comparar, o nome que cairia em cima do vizinho desce uma linha; sem lugar nas duas, some até aproximar
function separaEtiquetas() {
 const p = new THREE.Vector3(), W = stage.clientWidth;
 [0, 1].forEach(i => {
  const linhas = i ? [-Infinity] : [-Infinity, -Infinity]; // borda direita já ocupada em cada linha (nomes têm duas)
  bongs.map(b => b.parts.tags.children[i]).filter(Boolean).map(l => {
   p.setFromMatrixPosition(l.matrixWorld).project(camera);
   if (!l.userData.larg) l.userData.larg = l.element.offsetWidth;
   return { l, x: (p.x + 1) * W / 2, w: l.userData.larg };
  }).sort((a, b) => a.x - b.x).forEach(({ l, x, w }) => {
   const k = linhas.findIndex(fim => x - w / 2 > fim + 2);
   l.element.style.opacity = k < 0 ? '0' : '';
   if (k >= 0) { linhas[k] = x + w / 2; l.element.style.marginTop = k ? '22px' : ''; }
  });
 });
}

resize();
mudaCenario(lembra('cenario') || 'estudio');
route(true);
enquadre.salta();
if (startView !== 'iso') view(startView, true);
renderer.setAnimationLoop(frame);
const ld = T('load'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 700);
