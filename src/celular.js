/* Telas pequenas: qualidade adaptativa do desenho e enquadre na área livre da tela. */
import { Vector2, Vector4 } from 'three';

// a mesma condição do style.css: celular em pé (largura) ou deitado (altura)
export const telaPequena = matchMedia('(max-width:820px),(max-height:500px)');
const toque = matchMedia('(pointer: coarse)');

/* No vidro, o caro é a passada de transmissão (a cena inteira de novo, com 4 amostras e mipmaps).
   No celular ela roda em resolução menor, e se os quadros demorarem o conjunto desce um degrau. */
const DEGRAUS = [ // [pixel ratio máximo, escala da transmissão]
 [2, 0.7], [1.75, 0.6], [1.5, 0.5], [1.25, 0.5], [1, 0.5]
];
const LENTO = 27; // ms por quadro: abaixo de ~37 quadros por segundo
export function criaQualidade(renderer) {
 const Q = { nivel: 0, aoMudar: null };
 let camera = null, antes = 0, soma = 0, n = 0;
 const tam = new Vector2();
 const aplica = () => {
  const [dpr, escala] = toque.matches ? DEGRAUS[Q.nivel] : [2, 1];
  renderer.setPixelRatio(Math.min(devicePixelRatio, dpr));
  Q.escala = escala;
 };
 aplica();
 // o three 0.170 não expõe a resolução da transmissão, mas usa camera.viewport como tamanho dela
 // (fora de ArrayCamera, o viewport não afeta mais nada)
 Q.liga = c => { camera = c; if (Q.escala < 1) camera.viewport = new Vector4(); };
 Q.pausa = () => { antes = 0; };
 Q.mede = now => {
  if (camera.viewport) { renderer.getDrawingBufferSize(tam).multiplyScalar(Q.escala).round(); camera.viewport.set(0, 0, tam.x, tam.y); }
  if (!toque.matches) return;
  const ms = now - antes; antes = now;
  if (ms > 250 || ms <= 0) return; // volta da pausa ou troca de modelo (compila shader)
  soma += ms; n++;
  if (n < 40) return;
  const media = soma / n; soma = n = 0;
  if (media > LENTO && Q.nivel < DEGRAUS.length - 1) { Q.nivel++; aplica(); Q.aoMudar?.(); }
 };
 return Q;
}

/* A cena ocupa a tela toda, mas cabeçalho, dock e folhas cobrem parte dela. O enquadre desloca o centro
   óptico para o meio da área livre e, com uma folha aberta, encolhe a imagem para o bong continuar à vista. */
export function criaEnquadre(camera, acorda) {
 const E = { base: null, alturaPx: 0 }; // alturaPx: altura da cena na tela, vinda da vista escolhida
 const el = s => document.querySelector(s);
 const header = el('header'), dock = el('.dock'), folhas = ['#panel', '#filtros', '#tabela'].map(el);
 const alvo = { x: 0, y: 0, z: 1 }, atual = { x: 0, y: 0, z: 1 };
 E.mede = () => {
  const W = innerWidth, H = innerHeight, d = dock.getBoundingClientRect(), topo = header.getBoundingClientRect().bottom;
  const raiz = document.documentElement.style;
  raiz.setProperty('--dock', Math.round(H - d.top) + 'px');
  raiz.setProperty('--topo', Math.round(el('#models').getBoundingClientRect().bottom) + 'px');
  if (!telaPequena.matches) { E.base = null; Object.assign(alvo, { x: 0, y: 0, z: 1 }); acorda(); return; }
  const livre = { x0: 0, x1: W, y0: topo, y1: d.top };
  E.base = { w: W, h: Math.max(120, livre.y1 - livre.y0) };
  folhas.forEach(f => {
   const r = f.getBoundingClientRect();
   if (!r.height) return;
   if (r.width > W * 0.6) livre.y1 = Math.min(livre.y1, r.top); else livre.x1 = Math.min(livre.x1, r.left);
  });
  const h = Math.max(80, livre.y1 - livre.y0);
  alvo.x = W / 2 - (livre.x0 + livre.x1) / 2;
  alvo.y = H / 2 - (livre.y0 + h / 2);
  alvo.z = Math.min(1, Math.max(0.35, h / Math.min(E.base.h, E.alturaPx || E.base.h)));
  acorda();
 };
 const aplica = () => {
  const W = innerWidth, H = innerHeight;
  camera.zoom = atual.z;
  if (Math.abs(atual.x) + Math.abs(atual.y) < 0.5) camera.clearViewOffset();
  else camera.setViewOffset(W, H, atual.x, atual.y, W, H);
  camera.updateProjectionMatrix();
 };
 E.passo = dt => {
  const falta = Math.abs(alvo.x - atual.x) + Math.abs(alvo.y - atual.y) + Math.abs(alvo.z - atual.z) * 300;
  if (falta < 0.01) return;
  const k = falta < 0.5 ? 1 : 1 - Math.exp(-10 * dt);
  for (const c of ['x', 'y', 'z']) atual[c] += (alvo[c] - atual[c]) * k;
  aplica();
 };
 E.salta = () => { E.mede(); Object.assign(atual, alvo); aplica(); };
 const ro = new ResizeObserver(E.mede);
 [header, dock, ...folhas].forEach(x => ro.observe(x));
 return E;
}
