/* ============================================================
   AR — o bong em tamanho real em cima da mesa, pela câmera do celular.

   iPhone/iPad: Quick Look. Exporta a cena para USDZ no próprio navegador e abre num <a rel="ar">;
                `allowsContentScaling=0` trava o tamanho real (sem pinça para aumentar).
   Android:     WebXR immersive-ar com hit-test no Chrome. Um anel marca a mesa, um toque põe o bong.
   Computador:  QR code com o link do estado atual, para abrir no celular.

   O vidro com transmissão não existe nem no USDZ nem num celular com folga de GPU, então a cópia
   para AR troca o vidro por material padrão translúcido. A cena é em cm; o AR é em metros (×0,01).
   ============================================================ */
import * as THREE from 'three';
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import qrcode from 'qrcode-generator';

export const suportaQuickLook = () => {
 const a = document.createElement('a');
 return !!(a.relList && a.relList.supports && a.relList.supports('ar'));
};
export async function suportaWebXR() {
 try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch { return false; }
}

/* ---------- cópia da cena pronta para AR ---------- */
function materialAR(m, tag, cache) {
 const k = m.uuid + (tag || '');
 if (cache.has(k)) return cache.get(k);
 let n;
 if (m.transmission > 0) { // vidro, água, gelo
  const op = tag === 'agua' ? 0.5 : tag === 'gelo' ? 0.55 : m.roughness > 0.3 ? 0.4 : 0.2;
  n = new THREE.MeshStandardMaterial({
   color: tag === 'agua' ? new THREE.Color(0x8fcde6) : m.color.clone(), roughness: Math.min(0.25, m.roughness + 0.05),
   metalness: 0, transparent: true, opacity: op, depthWrite: false, side: m.side, envMapIntensity: 1.4
  });
 } else {
  n = new THREE.MeshStandardMaterial({
   color: m.color.clone(), roughness: m.roughness, metalness: m.metalness, map: m.map || null,
   transparent: m.transparent, opacity: m.opacity, side: m.side
  });
 }
 cache.set(k, n);
 return n;
}

/* `origem`: o grupo com os bongs. `marcas`: grupos cujas malhas recebem um rótulo (água, gelo). */
export function modeloAR(origem, marcas = []) {
 marcas.forEach(([g, tag]) => g.traverse(o => { o.userData.ar = tag; }));
 const copia = origem.clone(true);
 copia.position.set(0, 0, 0); copia.rotation.set(0, 0, 0); copia.scale.set(1, 1, 1);
 const fora = [], cache = new Map();
 copia.traverse(o => {
  if (!o.visible || o.userData.semAR || o.isCSS2DObject || o.isLine || o.isPoints || o.isSprite) { fora.push(o); return; }
  if (o.isMesh) {
   const m = o.material;
   if (!m || Array.isArray(m) || !m.isMeshStandardMaterial) { fora.push(o); return; } // fumaça, resina, sombra
   o.material = materialAR(m, o.userData.ar, cache);
  }
 });
 fora.forEach(o => o.removeFromParent());
 const caixa = new THREE.Box3().setFromObject(copia);
 copia.position.set(-(caixa.min.x + caixa.max.x) / 2, -caixa.min.y, -(caixa.min.z + caixa.max.z) / 2);
 const raiz = new THREE.Group();
 raiz.add(copia);
 raiz.scale.setScalar(0.01);
 raiz.userData.cm = { altura: caixa.max.y - caixa.min.y, largura: caixa.max.x - caixa.min.x, fundo: caixa.max.z - caixa.min.z };
 return raiz;
}

/* ---------- iPhone: Quick Look ---------- */
let usdzUrl = null;
export async function abrirQuickLook(raiz) {
 raiz.updateMatrixWorld(true);
 const buf = await new USDZExporter().parseAsync(raiz, { quickLookCompatible: true });
 if (usdzUrl) URL.revokeObjectURL(usdzUrl);
 usdzUrl = URL.createObjectURL(new Blob([buf], { type: 'model/vnd.usdz+zip' }));
 const a = document.createElement('a');
 a.rel = 'ar';
 a.href = usdzUrl + '#allowsContentScaling=0';
 a.appendChild(document.createElement('img')); // o Safari só abre o Quick Look se o link tiver uma imagem
 document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Android: WebXR ---------- */
function sombraTextura() {
 const c = document.createElement('canvas'); c.width = c.height = 128;
 const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
 gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(0.5, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
 g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
 return new THREE.CanvasTexture(c);
}

function montarInterface(cm) {
 const ui = document.createElement('div');
 ui.id = 'ar-ui';
 ui.innerHTML = `<p class="ar-dica" id="ar-dica">Aponte para a mesa até aparecer o anel e toque para colocar</p>
  <div class="ar-botoes"><button id="ar-girar">Girar 45°</button><button id="ar-sair">Sair</button></div>`;
 document.body.appendChild(ui);
 // toques nos botões não contam como "colocar aqui"
 ui.querySelectorAll('button').forEach(b => b.addEventListener('beforexrselect', e => e.preventDefault()));
 const dica = ui.querySelector('#ar-dica');
 return {
  ui, dica,
  posto: () => { dica.textContent = `Tamanho real · ${Math.round(cm.altura)} cm de altura. Toque em outro ponto para mudar de lugar`; }
 };
}

export async function abrirWebXR(raiz, { aoComecar, aoTerminar } = {}) {
 const cm = raiz.userData.cm;
 const I = montarInterface(cm);
 const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
 renderer.setPixelRatio(Math.min(2, devicePixelRatio));
 renderer.setSize(innerWidth, innerHeight);
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
 renderer.xr.enabled = true;
 renderer.xr.setReferenceSpaceType('local');

 const scene = new THREE.Scene();
 const pmrem = new THREE.PMREMGenerator(renderer);
 scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
 scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
 const sol = new THREE.DirectionalLight(0xffffff, 1.5); sol.position.set(0.5, 1, 0.3); scene.add(sol);

 const lugar = new THREE.Group(); lugar.visible = false; scene.add(lugar);
 lugar.add(raiz);
 const r = Math.max(cm.largura, cm.fundo) / 100;
 const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sombraTextura(), transparent: true, depthWrite: false }));
 sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.001; sombra.scale.setScalar(r * 1.8); lugar.add(sombra);

 const anel = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.085, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fe3ff }));
 anel.matrixAutoUpdate = false; anel.visible = false; scene.add(anel);
 const camera = new THREE.PerspectiveCamera();

 let session;
 try {
  session = await navigator.xr.requestSession('immersive-ar', {
   requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: I.ui }
  });
 } catch (e) { I.ui.remove(); renderer.dispose(); throw e; }
 aoComecar && aoComecar();
 await renderer.xr.setSession(session);
 const viewer = await session.requestReferenceSpace('viewer');
 const fonte = await session.requestHitTestSource({ space: viewer });

 let giro = 0;
 const p = new THREE.Vector3();
 session.addEventListener('select', () => {
  if (!anel.visible) return;
  p.setFromMatrixPosition(anel.matrix);
  lugar.position.copy(p);
  const cam = renderer.xr.getCamera().position; // o bong vira de frente para quem está olhando
  lugar.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z) + giro;
  lugar.visible = true;
  I.posto();
 });
 I.ui.querySelector('#ar-girar').addEventListener('click', () => { giro += Math.PI / 4; lugar.rotation.y += Math.PI / 4; });
 I.ui.querySelector('#ar-sair').addEventListener('click', () => session.end());

 renderer.setAnimationLoop((t, frame) => {
  if (frame) {
   const hits = frame.getHitTestResults(fonte);
   if (hits.length) {
    anel.visible = true;
    anel.matrix.fromArray(hits[0].getPose(renderer.xr.getReferenceSpace()).transform.matrix);
   } else anel.visible = false;
  }
  renderer.render(scene, camera);
 });

 session.addEventListener('end', () => {
  fonte.cancel();
  renderer.setAnimationLoop(null);
  pmrem.dispose(); renderer.dispose();
  I.ui.remove();
  aoTerminar && aoTerminar();
 });
}

/* ---------- computador: QR code para abrir no celular ---------- */
export function mostrarQR(url) {
 document.getElementById('ar-qr')?.remove();
 const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
 const box = document.createElement('div');
 box.id = 'ar-qr'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Ver na mesa pelo celular');
 box.innerHTML = `<div class="ar-cartao">
  <h2>Ver na sua mesa</h2>
  <div class="ar-codigo">${qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
  <p>Aponte a câmera do celular para o código. O link abre este bong no mesmo ponto; depois toque em <b>Ver na mesa</b> para colocá-lo em tamanho real em cima de uma superfície.</p>
  <p class="note">iPhone e iPad: Safari (Quick Look). Android: Chrome com ARCore.</p>
  <button id="ar-qr-fechar">Fechar</button></div>`;
 document.body.appendChild(box);
 const fechar = () => { box.remove(); removeEventListener('keydown', esc); };
 const esc = e => { if (e.key === 'Escape') fechar(); };
 box.addEventListener('click', e => { if (e.target === box) fechar(); });
 box.querySelector('#ar-qr-fechar').addEventListener('click', fechar);
 addEventListener('keydown', esc);
 box.querySelector('#ar-qr-fechar').focus();
}
