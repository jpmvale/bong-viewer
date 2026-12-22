/* ============================================================
   SOM — tudo sintetizado na hora, sem arquivo de áudio (a CSP só aceita a própria origem).

   Bolhas: cada bolha é um seno que cai rápido e sobe um pouco de tom, na frequência de Minnaert
   (f ≈ 3,26 / raio em metros: 3 mm ≈ 1,1 kHz). Percolador = furos finos = bolhas menores, mais
   agudas e em maior número. O tubo acima da água ressoa como um cano fechado embaixo (c / 4L),
   então bong alto borbulha mais grave que bong baixo.

   Vidro: estalo de banda larga + pancada do piso + cacos que tocam modos inarmônicos agudos e
   quicam no chão, rareando. Vidro grosso soa mais grave; no tapete quase não há tilintar.

   As funções sintetiza* devolvem amostras puras (Float32Array) e rodam sem AudioContext, o que
   permite conferir o espectro no Node.
   ============================================================ */
const SR = 44100, TAU = Math.PI * 2;
const entre = (a, b) => a + (b - a) * Math.random();
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

function normaliza(x, pico) {
 let m = 0; for (const v of x) m = Math.max(m, Math.abs(v));
 if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= pico / m;
 return x;
}
/* filtro ressonante de 2ª ordem (passa-banda, ganho 1 no pico) */
function ressoa(x, sr, f, Q) {
 const w = TAU * f / sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
 const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
 for (let i = 0; i < x.length; i++) { const v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
 return y;
}
function bolha(x, ini, sr, raioCm, amp, circular) {
 const f = 326 / raioCm, tau = 0.0035 + 0.02 * raioCm, n = Math.min(Math.floor(tau * 7 * sr), circular ? x.length : x.length - ini);
 const sobe = entre(0.4, 3) / tau * 0.03; let fase = 0;
 for (let i = 0; i < n; i++) {
  const t = i / sr; fase += TAU * f * (1 + sobe * t) / sr;
  x[(ini + i) % x.length] += amp * Math.min(1, t / 0.0012) * Math.exp(-t / tau) * Math.sin(fase);
 }
}
/* laço de borbulho sem emenda. O ar não sai liso: vem em golfadas, umas 9 a 14 por segundo */
export function sintetizaBolhas({ sr = SR, dur = 3.2, colunaCm = 20, percs = 0, escala = 1 }) {
 const N = Math.floor(sr * dur), x = new Float32Array(N);
 const golfadas = Math.round(dur * lim(13 - escala * 4 + percs * 1.5, 8, 18)), porGolfada = Math.round(9 + percs * 9);
 const rMin = percs ? 0.09 : 0.13, rMax = (percs ? 0.42 : 0.85) * Math.sqrt(lim(escala, 0.3, 1.2));
 for (let g = 0; g < golfadas; g++) {
  const t0 = (g + entre(-0.3, 0.3)) / golfadas * dur + dur, forte = entre(0.45, 1);
  for (let k = 0; k < porGolfada; k++) {
   const r = rMin + (rMax - rMin) * Math.random() ** 1.7;
   bolha(x, Math.floor((t0 + Math.random() ** 1.4 * 0.075) % dur * sr), sr, r, forte * entre(0.3, 1) * (r / rMax) ** 0.8, true);
  }
 }
 // coluna de ar: fundamental e terceiro harmônico do cano fechado
 const f0 = 34300 / (4 * Math.max(4, colunaCm + 1)), a = ressoa(x, sr, f0, 2.2), b = ressoa(x, sr, Math.min(f0 * 3, 5000), 3);
 for (let i = 0; i < N; i++) x[i] = x[i] * 0.55 + a[i] * 3 + b[i] * 1.3;
 // o filtro começa do zero: cruza os primeiros 40 ms com o fim para o laço não estalar
 const X = Math.floor(sr * 0.04), y = x.slice(0, N - X);
 for (let i = 0; i < X; i++) { const k = i / X; y[i] = x[i] * k + x[N - X + i] * (1 - k); }
 return normaliza(y, 0.8);
}
export function sintetizaSopro({ sr = SR, dur = 2.5 }) { // ar passando: ruído rosado
 const N = Math.floor(sr * dur), x = new Float32Array(N); let a = 0, b = 0, c = 0;
 for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + 0.03 * w; b = 0.96 * b + 0.08 * w; c = 0.6 * c + 0.2 * w; x[i] = a + b + c; }
 const X = Math.floor(sr * 0.1), y = x.slice(0, N - X);
 for (let i = 0; i < X; i++) { const k = i / X; y[i] = x[i] * Math.sqrt(k) + x[N - X + i] * Math.sqrt(1 - k); }
 return normaliza(y, 0.6);
}
/* um pedaço de vidro tocando: placa livre, modos inarmônicos */
const MODOS = [1, 1.73, 2.33, 3.91, 4.6, 6.27];
function tinido(x, ini, sr, f, tau, amp) {
 MODOS.forEach((m, k) => {
  const fk = f * m * entre(0.985, 1.015); if (fk > sr * 0.42) return;
  const tk = tau / (1 + k * 0.55), n = Math.min(Math.floor(tk * 6 * sr), x.length - ini), ak = amp * entre(0.4, 1) / (1 + k * 0.7);
  // seno amortecido por recorrência: sai de zero e custa duas multiplicações por amostra
  const q = Math.exp(-1 / sr / tk), wk = TAU * fk / sr, c1 = 2 * q * Math.cos(wk), c2 = -q * q;
  let y2 = 0, y1 = ak * Math.sin(wk);
  for (let i = 0; i < n; i++) { x[ini + i] += y1; const y = c1 * y1 + c2 * y2; y2 = y1; y1 = y; }
 });
}
// quanto o piso devolve de tilintar, e a pancada surda dele (Hz, força)
const CHAO = { porcelanato: { vivo: 1, baque: 190, peso: 0.35 }, madeira: { vivo: 0.65, baque: 120, peso: 0.7 }, tapete: { vivo: 0.16, baque: 75, peso: 0.6 } };
function baque(x, sr, f, amp, tau = 0.045) {
 for (let i = 0, n = Math.min(x.length, Math.floor(tau * 7 * sr)); i < n; i++) { const t = i / sr; x[i] += amp * Math.min(1, t / 0.001) * Math.exp(-t / tau) * Math.sin(TAU * f * t * (1 - t)); }
}
/* vidro quebrando: E energia (J), w espessura (mm), H altura do bong (cm) */
export function sintetizaQuebra({ sr = SR, energia = 1, w = 4, H = 25, piso = 'porcelanato' }) {
 const dur = 2.2, x = new Float32Array(Math.floor(sr * dur)), P = CHAO[piso] || CHAO.porcelanato;
 const forca = lim(Math.sqrt(energia), 0.4, 2.5), tam = lim(H / 25, 0.4, 1.6);
 // estalo: o vidro se rompe em poucos milissegundos, em dois ou três trancos
 for (let s = 0, t0 = 0; s < 3; s++) {
  let ant = 0; const i0 = Math.floor(t0 * sr), a = 1.5 / (1 + s * 0.8);
  for (let i = 0; i < sr * 0.05; i++) { const r = Math.random() * 2 - 1, alto = r - ant * 0.55; ant = r; x[i0 + i] += alto * a * Math.exp(-i / sr / (s ? 0.008 : 0.005)); }
  t0 += entre(0.008, 0.028);
 }
 baque(x, sr, P.baque, P.peso * 1.6 * Math.min(1.4, tam));
 const fBase = () => 9000 / Math.sqrt(w) * entre(0.42, 1.5) / Math.sqrt(tam); // caco menor e mais fino, mais agudo
 for (let k = 0, n = Math.round(22 + 16 * tam); k < n; k++) tinido(x, Math.floor(sr * Math.random() ** 2 * 0.11), sr, fBase(), entre(0.02, 0.07), entre(0.1, 0.34));
 // cacos caindo e quicando: rareiam e enfraquecem
 for (let k = 0, n = Math.round((34 + 30 * forca * tam) * (0.35 + 0.65 * P.vivo)); k < n; k++) {
  let t = 0.09 + -Math.log(1 - Math.random() * 0.97) * 0.23 * Math.sqrt(forca), v = entre(0.05, 0.24) * P.vivo;
  const f = fBase() * entre(0.8, 1.5), tau = entre(0.015, 0.06) * (0.35 + 0.65 * P.vivo);
  let passo = entre(0.05, 0.13);
  for (let q = 0; q < 4 && t < dur - 0.2; q++) { tinido(x, Math.floor(t * sr), sr, f, tau, v); t += passo; passo *= 0.62; v *= 0.5; }
 }
 for (let i = 0, F = Math.floor(sr * 0.25); i < F; i++) x[x.length - 1 - i] *= i / F;
 return normaliza(x, 0.95);
}
/* bateu e aguentou: um toque de vidro inteiro, oco, com o baque do piso */
export function sintetizaToque({ sr = SR, w = 4, H = 25, piso = 'porcelanato', dur = 0.9 }) {
 const x = new Float32Array(Math.floor(sr * dur)), P = CHAO[piso] || CHAO.porcelanato, tam = lim(H / 25, 0.35, 1.6);
 tinido(x, 0, sr, 1150 * Math.sqrt(w / 4) / tam * entre(0.96, 1.04), 0.05 + 0.11 * P.vivo, 0.5 * (0.25 + 0.75 * P.vivo));
 tinido(x, 0, sr, 3100 / Math.sqrt(tam), 0.035 * P.vivo + 0.004, 0.25 * P.vivo);
 baque(x, sr, P.baque, P.peso * 1.5);
 return normaliza(x, 0.8);
}
export function sintetizaIsqueiro({ sr = SR }) { // pedra raspando e a chama pegando
 const x = new Float32Array(Math.floor(sr * 0.45)); let a = 0;
 for (let i = 0; i < x.length; i++) {
  const t = i / sr, r = Math.random() * 2 - 1; a = 0.93 * a + 0.07 * r;
  const raspa = t < 0.05 ? (0.4 + 0.6 * Math.abs(Math.sin(t * 900))) * Math.sin(t / 0.05 * Math.PI) : 0;
  x[i] = r * raspa * 0.6 + a * 3 * (t > 0.045 ? Math.min(1, (t - 0.045) / 0.02) * Math.exp(-(t - 0.065) / 0.09) : 0);
 }
 return normaliza(x, 0.5);
}

/* ---------------- tocador ---------------- */
// eco do lugar: duração (s) e quanto dele se ouve
const ECO = { estudio: [0.5, 0.14], sala: [0.45, 0.18], dia: [0.18, 0.05], neon: [1.2, 0.26] };
const guarda = { le: () => { try { return localStorage.getItem('som'); } catch { return null; } }, poe: v => { try { localStorage.setItem('som', v); } catch { /* navegação privada */ } } };

export function makeSom() {
 const Ctx = window.AudioContext || window.webkitAudioContext;
 let ctx = null, mestre = null, eco = null, ecoGanho = null, lugar = 'estudio', ligado = guarda.le() !== '0';
 let tragada = null, ultimo = 0; // { fontes, gBolhas, gSopro, filtro }
 const cache = new Map();

 // o navegador só libera áudio depois de um gesto
 function acorda() {
  if (!Ctx || !ligado) return null;
  if (!ctx) {
   ctx = new Ctx();
   const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.connect(ctx.destination);
   mestre = ctx.createGain(); mestre.gain.value = 0.75; mestre.connect(comp);
   eco = ctx.createConvolver(); ecoGanho = ctx.createGain(); mestre.connect(eco); eco.connect(ecoGanho); ecoGanho.connect(comp);
   poeEco();
  }
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
  return ctx;
 }
 ['pointerup', 'click', 'keydown'].forEach(e => addEventListener(e, acorda, { capture: true, passive: true }));
 document.addEventListener('visibilitychange', () => { if (ctx && document.hidden) ctx.suspend(); else if (ctx && ligado) ctx.resume().catch(() => {}); });

 function poeEco() {
  if (!ctx) return;
  const [dur, k] = ECO[lugar] || ECO.estudio, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 0; for (let i = 0; i < n; i++) { a = 0.45 * a + 0.55 * (Math.random() * 2 - 1); d[i] = a * Math.exp(-5 * i / n); } }
  eco.buffer = b; ecoGanho.gain.value = k;
 }
 function amostras(chave, faz) { // guarda as amostras, não o AudioBuffer: dá para calcular antes do primeiro gesto
  if (!cache.has(chave)) { if (cache.size > 24) cache.delete(cache.keys().next().value); cache.set(chave, faz(SR)); }
  return cache.get(chave);
 }
 function buffer(chave, faz) {
  const x = amostras(chave, faz), b = ctx.createBuffer(1, x.length, SR); b.copyToChannel(x, 0);
  return b;
 }
 function toca(b, ganho = 1, vel = 1) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = vel; g.gain.value = ganho;
  s.connect(g); g.connect(mestre); s.start(); return s;
 }

 function comecaTragada(bongs) {
  if (!acorda()) return;
  paraTragada();
  const gBolhas = ctx.createGain(), gSopro = ctx.createGain(), filtro = ctx.createBiquadFilter(), fontes = [];
  gBolhas.gain.value = gSopro.gain.value = 0; filtro.type = 'bandpass'; filtro.frequency.value = 900; filtro.Q.value = 0.6;
  gBolhas.connect(mestre); filtro.connect(gSopro); gSopro.connect(mestre);
  const lista = bongs.slice(0, 4); // no Comparar, quatro borbulhando juntos já enchem
  lista.forEach((b, i) => {
   const s = b.spec, percs = (s.percs || []).length, coluna = Math.max(3, s.alturaCm - (s.agua.nivelCm || (percs ? s.percs[0].yCm + s.percs[0].alturaCm : 0)));
   const f = ctx.createBufferSource(); f.loop = true;
   f.buffer = buffer(`b|${coluna.toFixed(1)}|${percs}|${s.alturaCm}`, sr => sintetizaBolhas({ sr, colunaCm: coluna, percs, escala: s.alturaCm / 30 }));
   const g = ctx.createGain(); g.gain.value = 1 / Math.sqrt(lista.length); f.connect(g); g.connect(gBolhas); f.start(0, i * 0.37); fontes.push(f);
  });
  const ar = ctx.createBufferSource(); ar.loop = true; ar.buffer = buffer('ar', sr => sintetizaSopro({ sr })); ar.connect(filtro); ar.start(); fontes.push(ar);
  tragada = { fontes, gBolhas, gSopro, filtro };
  toca(buffer('isqueiro', sr => sintetizaIsqueiro({ sr })), 0.35);
 }
 /* por quadro: forca da puxada, puxando (fogo no bowl) e os bongs, que podem dizer quanto borbulham (parts.agua) */
 function atualizaTragada(forca, puxando, bongs) {
  if (!tragada || !ctx) return;
  const aguas = bongs.map(b => b.parts.agua).filter(a => a && typeof a.borbulho === 'number');
  const k = aguas.length ? Math.max(...aguas.map(a => a.borbulho)) : lim(forca, 0, 1.3) * (forca > 0.2 ? 1 : 0);
  const t = ctx.currentTime;
  tragada.gBolhas.gain.setTargetAtTime(0.6 * k, t, 0.06);
  tragada.gSopro.gain.setTargetAtTime(forca > 0.2 ? 0.06 + 0.09 * Math.min(2.6, forca) : 0, t, 0.09);
  tragada.filtro.frequency.setTargetAtTime(500 + 520 * Math.min(2.6, forca), t, 0.12);
  // bolhas grandes que estouram neste quadro, uma a uma, em sincronia com a imagem
  if (t - ultimo > 0.06 + Math.random() * 0.05) { // mais que isso vira zumbido
   const raios = aguas.flatMap(a => a.estouros || []).sort((a, b) => b - a).slice(0, 1);
   raios.forEach(r => toca(buffer('estouro', sr => { const x = new Float32Array(Math.floor(sr * 0.08)); bolha(x, 0, sr, 0.3, 1); return normaliza(x, 0.8); }), 0.14 * lim(r / 0.4, 0.3, 1.2), lim(0.3 / r, 0.4, 3)));
   if (raios.length) ultimo = t;
  }
 }
 function paraTragada() {
  if (!tragada) return;
  const T = tragada, t = ctx.currentTime; tragada = null;
  T.gBolhas.gain.setTargetAtTime(0, t, 0.05); T.gSopro.gain.setTargetAtTime(0, t, 0.12);
  T.fontes.forEach(f => f.stop(t + 0.8));
  setTimeout(() => { T.gBolhas.disconnect(); T.gSopro.disconnect(); }, 1000);
 }
 const VARIANTES = [0, 1], chaveVidro = (k, o, v = 0) => [k, o.w, o.H, o.piso, v].join('|');
 const pronto = () => ligado && acorda();
 return {
  comecaTragada, atualizaTragada, paraTragada,
  /* calcula os sons da queda com antecedência: na hora do impacto não sobra tempo */
  prepara(o) {
   if (!ligado) return;
   VARIANTES.forEach(v => amostras(chaveVidro('q', o, v), sr => sintetizaQuebra({ sr, ...o })));
   amostras(chaveVidro('t', o), sr => sintetizaToque({ sr, ...o }));
  },
  quebra(o, energia) {
   if (pronto()) toca(buffer(chaveVidro('q', o, VARIANTES[Math.floor(Math.random() * 2)]), sr => sintetizaQuebra({ sr, ...o })), lim(0.6 + 0.2 * Math.sqrt(energia), 0.6, 1), entre(0.93, 1.08));
  },
  toque(o, vol) { if (pronto()) toca(buffer(chaveVidro('t', o), sr => sintetizaToque({ sr, ...o })), lim(vol, 0.05, 0.8), entre(0.96, 1.05)); },
  lugar: id => { lugar = id; poeEco(); },
  get ligado() { return ligado; },
  liga(v) { ligado = v; guarda.poe(v ? '1' : '0'); if (v) acorda(); else { paraTragada(); if (ctx) ctx.suspend(); } }
 };
}
