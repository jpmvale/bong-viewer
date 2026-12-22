/* ============================================================
   GELO — quanto ele esfria a fumaça e como derrete a cada tragada.
   Modelo e limites: docs-tec/gelo-e-puxada.md. Continua a conta de resfriamento de ficha.js:
   a fumaça chega ao gelo com o calor que sobrou da água e troca com cubos molhados a 0 °C.
   ============================================================ */
import * as THREE from 'three';
import { AR, resfriamento, volumeFumaca, linhasExtras } from './ficha.js';

export const GELO = {
 rho: 0.917,       // g/cm³
 fusao: 334,       // J/g
 exposta: 0.8,     // parte da área dos cubos que a fumaça alcança
 umidade: 1.6,     // a fumaça sai úmida da água e condensa no gelo: entrega ~60% a mais de calor
 folego: 1.35e-3,  // m³ por tragada (4,5 s a 0,3 L/s)
 intervalo: 60,    // s entre uma tragada e outra, com o gelo derretendo no ambiente
 hAmb: 17,         // W/(m²·K), convecção natural, radiação e umidade do ar condensando no cubo
 fim: 0.1          // com menos de 10% da massa os pedaços passam pelas pinças e caem na água
};

/* fx.cubos = { n, c (lado, cm), y (base da pilha) } vem de makeBong */
export function efeitoGelo(s, fx, resta = 1) {
 const Q = fx.cubos; if (!Q) return null;
 const vol = volumeFumaca(s, fx), r = resfriamento(s, fx, vol), mcp = AR.rho * AR.Q * AR.cp;
 // temperatura logo abaixo do gelo: tudo o que vem antes da câmara e a parte de vidro até lá
 const cam = r.estagios[r.estagios.length - 1], antes = r.estagios.slice(0, -1).reduce((x, e) => x * e.resto, 1);
 const y0 = fx.aguas.length ? Math.max(...fx.aguas.filter(a => a.y1 < Q.y).map(a => a.y1), fx.camara.y0) : fx.camara.y0;
 const f = THREE.MathUtils.clamp((Q.y - y0) / Math.max(1, fx.H - y0), 0, 1);
 const T1 = AR.Tamb + (AR.T0 - AR.Tamb) * antes * cam.resto ** f;
 const m0 = Q.n * Q.c ** 3 * GELO.rho * 0.95, k = Math.cbrt(resta), c = Q.c * k; // cm
 const area = 6 * c * c * Q.n * GELO.exposta / 1e4; // m²
 const secao = Math.PI * (fx.rt - fx.w) ** 2, livre = Math.max(0.25 * secao, secao - c * c * 0.9) / 1e4;
 const Re = AR.Q / livre * (c / 100) / 1.6e-5, h = (2 + 0.6 * Math.sqrt(Re) * 0.89) * 0.025 / Math.max(c / 100, 1e-3);
 const sobra = resta > 0 ? Math.exp(-h * area / mcp) : 1, T2 = T1 * sobra;
 const T3 = AR.Tamb + (T2 - AR.Tamb) * cam.resto ** (1 - f);
 const J = AR.rho * GELO.folego * AR.cp * (T1 - T2) * GELO.umidade + GELO.hAmb * area * AR.Tamb * GELO.intervalo;
 return { menos: r.Tsai - T3, saida: T3, massa: m0 * resta, porTragada: J / GELO.fusao, m0 };
}
/* a área encolhe junto com o cubo, então o lado diminui quase o mesmo tanto por tragada:
   massa = m0·(1 − n/M)³, com M = 3·m0/taxa inicial; dura até sobrar GELO.fim da massa */
const FIM = 1 - Math.cbrt(GELO.fim);
export function duracaoGelo(s, fx) { const e = efeitoGelo(s, fx, 1); return e ? Math.max(1, FIM * 3 * e.m0 / e.porTragada) : 0; }
/* fração da massa depois de n tragadas, para um gelo que dura N */
export const restaGelo = (n, N) => N > 0 && n < N ? (1 - FIM * n / N) ** 3 : 0;


/* ---------- cubos na cena ---------- */
const VERT_GELO = 'uniform float uDerrete, uLado; varying vec3 vPG;\n';
export function materialGelo(base, U) {
 const m = base.clone();
 m.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, U);
  // derretendo, o cubo perde as quinas e fica com a superfície ondulada
  sh.vertexShader = VERT_GELO + sh.vertexShader
   .replace('#include <beginnormal_vertex>', 'vec3 dirG = normalize(position); vec3 objectNormal = normalize(mix(vec3(normal), dirG, uDerrete * 0.75));')
   .replace('#include <begin_vertex>', `float ondG = sin(dirG.x * 5.0 + 1.3) * sin(dirG.y * 6.0) * sin(dirG.z * 4.0 + 0.7);
    vec3 transformed = mix(position, dirG * uLado * 0.58 * (1.0 + 0.10 * ondG), uDerrete * 0.8); vPG = position / uLado;`);
  // miolo leitoso, como gelo de forma: o ar dissolvido fica preso no centro
  sh.fragmentShader = 'varying vec3 vPG; uniform float uDerrete;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
   float rG = length(vPG);
   float nuvem = 0.5 + 0.5 * sin(vPG.x * 11.0 + 2.0 * sin(vPG.y * 7.0)) * sin(vPG.z * 9.0 + 2.0 * sin(vPG.x * 6.0));
   float leite = (1.0 - smoothstep(0.38, 0.78, rG)) * (0.30 + 0.75 * nuvem * nuvem);
   totalEmissiveRadiance += vec3(0.70, 0.80, 0.86) * leite * 0.30 * (1.0 - 0.6 * uDerrete);`);
 };
 m.customProgramCacheKey = () => 'gelo';
 return m;
}
/* cubos empilhados sobre as pinças; atualiza(resta) encolhe, arredonda e assenta a pilha */
export function makeCubos(geo, base, { c, y, lista }) {
 const U = { uDerrete: { value: 0 }, uLado: { value: c } }, mat = materialGelo(base, U), obj = new THREE.Group();
 lista.forEach(([x, , z, r]) => { const m = new THREE.Mesh(geo, mat); m.rotation.set(r, r * 1.3, r * 0.6); m.userData.xz = [x, z]; obj.add(m); });
 let ultimo = -1;
 function atualiza(resta) {
  if (resta === ultimo) return; ultimo = resta;
  const k = Math.cbrt(resta); U.uDerrete.value = THREE.MathUtils.smoothstep(1 - k, 0, 0.45);
  obj.children.forEach((m, i) => {
   m.visible = resta > 0.004; m.scale.setScalar(Math.max(0.05, k));
   m.position.set(m.userData.xz[0] * k, y + 0.2 * k + c * k * (0.5 + lista[i][1]), m.userData.xz[1] * k);
  });
 }
 atualiza(1);
 return { obj, atualiza, dispose() { mat.dispose(); geo.dispose(); }, ponta: new THREE.Vector3(0, y - 0.1, 0) };
}

/* ---------- ficha e tabela ---------- */
export const grausTxt = v => v < 0.5 ? 'menos de 1 °C' : `${Math.round(v)} °C`;
export const nTragadas = N => { const n = Math.max(1, Math.round(N)); return `${n} ${n === 1 ? 'tragada' : 'tragadas'}`; };
linhasExtras.push({
 chave: 'gelo', nome: 'Com gelo', melhor: 'maior', sub: 'a fumaça chega mais fria do que sem gelo',
 valor: (id, s, d) => { const e = d && efeitoGelo(s, d.fx); return e ? `−${grausTxt(e.menos).replace('menos de ', '')}` : d && d.tabela ? 'sem pinças' : null; },
 num: (id, s, d) => { const e = d && efeitoGelo(s, d.fx); return e ? e.menos : 0; }
});
