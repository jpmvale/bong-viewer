/* ============================================================
   FICHA DO BONG — números que saem da geometria 3D montada em makeBong.

   volumeFumaca: quanto de fumaça cabe acima da água (cm³ = ml).
   resfriamento: quanto do calor que a fumaça traz acima do ambiente
                 ela perde até o bocal, sem gelo. Modelo físico simplificado,
                 explicado em docs-tec/fisica-resfriamento.md.
   ============================================================ */
import PRECOS from './precos.json';

// ---------- hipóteses do modelo (SI, salvo indicação) ----------
export const AR = {
 T0: 200,       // °C, fumaça entrando no downstem/braço, logo abaixo do bowl
 Tamb: 25,      // °C, ambiente; a água está na mesma temperatura (sem gelo)
 Q: 0.3e-3,     // m³/s, vazão de uma tragada média (0,3 L/s)
 rho: 1.18,     // kg/m³, ar a 25 °C
 cp: 1007,      // J/(kg·K)
 k: 0.03,       // W/(m·K), condutividade do ar a ~100 °C
 alfa: 2.6e-5,  // m²/s, difusividade térmica do ar a ~60 °C
 kCirc: 2.5,    // circulação interna da bolha acelera a troca (Kronig–Brink)
 Nu: 5,         // Nusselt no tubo até a água (laminar, ainda se desenvolvendo)
 hCam: 8,       // W/(m²·K), convecção + radiação na parede da câmara
 g: 9.81
};
const mcp = AR.rho * AR.Q * AR.cp; // W/K

/* fatia a cavidade: área de ar, perímetro molhado pelo ar, em cada altura */
function fatias(fx, passo = 0.1) {
 const { y0, y1, r, zMeia, yCoracao } = fx.camara;
 const out = [];
 for (let y = y0; y < y1; y += passo) {
  const dy = Math.min(passo, y1 - y), yc = y + dy / 2, rr = Math.max(0, r(yc));
  const coracao = zMeia && yc < yCoracao;
  const A = coracao ? Math.PI * rr * zMeia : Math.PI * rr * rr;
  const per = coracao ? Math.PI * (1.5 * (rr + zMeia) - Math.sqrt((1.5 * rr + 0.5 * zMeia) * (0.5 * rr + 1.5 * zMeia))) : 2 * Math.PI * rr;
  let Aag = 0;
  (fx.aguas || []).forEach(a => { if (yc >= a.y0 && yc <= a.y1) { const ra = Math.max(0, a.r(yc)); Aag += coracao ? Math.PI * ra * zMeia : Math.PI * ra * ra; } });
  out.push({ y: yc, dy, A, per, ar: Math.max(0, A - Aag), molhada: Aag > 0.5 * A });
 }
 return out;
}

const comprimento = pts => pts.reduce((L, p, i) => i ? L + p.distanceTo(pts[i - 1]) : 0, 0);

/* volume de ar (ml) e área de vidro que a fumaça toca depois da água (cm²) */
export function volumeFumaca(s, fx) {
 const F = fatias(fx);
 let V = 0, A = 0;
 F.forEach(f => { V += f.ar * f.dy; if (!f.molhada) A += f.per * f.dy; });
 if (fx.neck) { const L = comprimento(fx.neck.pts), ri = Math.max(0.1, fx.neck.r - s.paredeMm / 10); V += Math.PI * ri * ri * L; A += 2 * Math.PI * ri * L; }
 // hastes fechadas dentro da câmara (matrix barrel, ovni) ocupam espaço
 (s.percs || []).forEach(p => {
  if (p.tipo === 'matrix' && p.hasteCm) { const r = p.hasteDiametroCm / 2; V -= Math.PI * r * r * (p.hasteCm - (p.yCm + p.alturaCm)); }
  if (p.tipo === 'ovni') { const r = (p.hasteDiametroCm || 1.4) / 2; V -= Math.PI * r * r * (p.topoCm - p.yCm - 1.4); }
 });
 return { ml: Math.max(0, V), areaCm2: A };
}

/* bolha formada num orifício com vazão q (m³/s): Davidson–Schüler, V = 1,378 q^1,2 g^-0,6 */
function bolha(q, dMaxCm) {
 const V = 1.378 * Math.pow(q, 1.2) * Math.pow(AR.g, -0.6);
 const d = Math.min(Math.cbrt(6 * V / Math.PI), Math.max(0.003, dMaxCm / 100 * 0.8));
 return { d, tForm: (Math.PI / 6) * d ** 3 / q };
}
/* diâmetro (cm) da bolha que sai de cada um dos n orifícios, para a água da tragada (agua.js) */
export const diamBolha = (n, larguraCm) => bolha(AR.Q / Math.max(1, n), larguraCm).d * 100;
/* quantos furos cada percolador tem, e se o braço lateral entra direto no primeiro */
export const furosPerc = (tipo, p) => tipo === 'tree' ? p.n : tipo === 'honeycomb' ? Math.max(8, Math.round(Math.PI * (p.r / 0.7) ** 2 / 0.2)) : tipo === 'ovni' ? 18 : 28;
export function alimentaPerc(s) {
 const p = (s.percs || []).find(q => q.tipo !== 'cupula');
 return !!(s.junta.tipo === 'lateral' && p && ((p.tipo === 'matrix' && !p.hasteCm) || (p.tipo === 'tree' && p.divisor === false)));
}
/* fração do excesso de temperatura que SOBRA depois de atravessar a água */
function estagioAgua(orificios, profCm, dMaxCm) {
 if (profCm <= 0.05) return null;
 const q = AR.Q / Math.max(1, orificios), { d, tForm } = bolha(q, dMaxCm);
 const u = Math.max(0.2, 0.71 * Math.sqrt(AR.g * d)); // subida: bolha pequena ~0,2 m/s, grande ~ Davies–Taylor
 const t = tForm * 0.5 + profCm / 100 / u;
 const tau = (d / 2) ** 2 / (Math.PI ** 2 * AR.alfa * AR.kCirc);
 return { resto: Math.exp(-t / tau), dCm: d * 100, profCm, orificios };
}

/* lista os estágios que a fumaça atravessa, a partir da forma do bong */
export function estagios(s, fx) {
 const est = [];
 const J = s.junta, nivel = s.agua.nivelCm || 0;
 const larg = y => 2 * Math.max(0.3, fx.camara.r(y));
 // 1. caminho seco até a água: downstem ou braço lateral
 let L = 3;
 if (fx.ds) L = fx.bowl.pos.distanceTo(fx.ds.bottom);
 else if (fx.arm) L = comprimento(fx.arm.pts) + 1.8;
 const ntuTubo = AR.Nu * AR.k * Math.PI * (L / 100) / mcp;
 est.push({ tipo: 'tubo', nome: fx.ds ? 'Downstem' : fx.arm ? 'Braço lateral' : 'Entrada', resto: Math.exp(-ntuTubo), Lcm: L });
 // 2. água: saída do downstem ou do braço, depois cada percolador
 const pf = (s.percs || []).filter(p => p.tipo !== 'cupula');
 if (fx.ds) {
  const y = fx.ds.bottom.y + fx.ds.sh, n = J.tipo === 'borracha' ? 1 : 6;
  const e = estagioAgua(n, nivel - y, larg(y));
  if (e) est.push({ tipo: 'agua', nome: n > 1 ? 'Fendas do downstem' : 'Ponta do downstem', ...e });
 } else if (fx.arm && !alimentaPerc(s)) {
  const fim = J.ramal ? J.ramal[J.ramal.length - 1] : J.caminho[0], n = J.fendas ? 9 : 1;
  const e = estagioAgua(n, nivel - fim[1], larg(fim[1]));
  if (e) est.push({ tipo: 'agua', nome: J.fendas ? 'Fendas do recycler' : 'Saída do braço', ...e });
 }
 fx.percs.forEach((p, i) => {
  const o = pf[i] || {}, tipo = o.tipo || p.tipo;
  const n = furosPerc(tipo, p);
  const y = tipo === 'tree' ? p.armBottom + 0.6 : tipo === 'honeycomb' ? p.y : p.y + p.h * (tipo === 'ovni' ? 0.5 : 0.46);
  const e = estagioAgua(n, p.top - y, larg(y));
  if (e) est.push({ tipo: 'agua', nome: 'Percolador ' + tipo, ...e });
 });
 return est;
}

/* resfriamento completo: devolve fração do excesso removido, temperatura de saída e a conta por etapa */
export function resfriamento(s, fx, vol = volumeFumaca(s, fx)) {
 const est = estagios(s, fx);
 const ntuCam = AR.hCam * (vol.areaCm2 / 1e4) / mcp;
 est.push({ tipo: 'camara', nome: 'Câmara e pescoço', resto: Math.exp(-ntuCam), areaCm2: vol.areaCm2 });
 let ex = AR.T0 - AR.Tamb;
 est.forEach(e => { const antes = ex; ex *= e.resto; e.tira = (antes - ex) / (AR.T0 - AR.Tamb); });
 const frac = 1 - ex / (AR.T0 - AR.Tamb);
 return { frac, Tsai: AR.Tamb + ex, estagios: est };
}

/* ---------- formatação ---------- */
export const volTxt = ml => ml >= 1000 ? `${String(Math.round(ml / 100) / 10).replace('.', ',')} L` : ml >= 100 ? `${Math.round(ml / 10) * 10} ml` : `${Math.round(ml)} ml`;
export const brl = v => v == null ? '—' : 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d),)/g, '.');
export const precoDe = id => PRECOS.itens[id] || null;
export const precosAtualizados = () => PRECOS.atualizadoEm;

/* tipo de percolador para filtro e ficha */
export function tipoPerc(s) {
 const t = (s.percs || []).map(p => p.tipo).filter(t => t !== 'cupula');
 if (s.junta.fendas) t.push('recycler');
 return t.length ? [...new Set(t)] : ['nenhum'];
}

/* outras simulações podem somar linhas à ficha (ex.: nota de limpeza):
   linhasExtras.push({ chave, nome, valor: (id, spec, dados) => texto | null, melhor: 'maior' | 'menor', num: (id, spec, dados) => número,
     detalhe: (id, spec, dados) => html abaixo da linha }). dados traz fx (geometria) e tabela: true na tabela do Comparar */
export const linhasExtras = [];
