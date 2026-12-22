/* ============================================================
   FORÇA DA PUXADA — quanto é preciso sugar para o ar atravessar o bong.
   Modelo e limites: docs-tec/gelo-e-puxada.md. Soma a perda de pressão de cada trecho numa
   tragada de 0,3 L/s (a mesma da ficha), com o bowl vazio. O resultado em centímetros de água é
   literal: sugar tantos cm de água por um canudo em pé.
   ============================================================ */
import { AR, estagios, furosPerc, linhasExtras } from './ficha.js';

const RHO = AR.rho, NU = 1.57e-5, AGUA = 98.1; // Pa por cm de coluna d'água
const din = areaCm2 => 0.5 * RHO * (AR.Q / (areaCm2 / 1e4)) ** 2; // pressão dinâmica, Pa
/* tubo reto (Blasius acima de Re 2300) + perdas locais K */
function tubo(Dcm, Lcm, K) {
 const A = Math.PI * Dcm * Dcm / 4, v = AR.Q / (A / 1e4), Re = v * Dcm / 100 / NU;
 return din(A) * (K + (Re > 2300 ? 0.316 / Re ** 0.25 : 64 / Re) * Lcm / Dcm);
}
const comp = pts => pts.reduce((L, p, i) => i ? L + p.distanceTo(pts[i - 1]) : 0, 0);

export function forcaPuxada(s, fx) {
 const est = [], B = fx.bowl, soma = (nome, pa, tipo) => { if (pa > 0) est.push({ nome, pa, cm: pa / AGUA, tipo }); };
 soma('Furo do bowl', din(Math.PI * B.hole ** 2) * 1.5, 'furo');
 const J = s.junta;
 if (fx.ds) {
  const di = 2 * (fx.ds.r - Math.min(0.18, fx.ds.r * 0.3));
  soma('Downstem', tubo(di, B.pos.distanceTo(fx.ds.bottom), 1.5), 'tubo');
  if (J.tipo !== 'borracha') soma('Fendas do downstem', din(6 * 0.1 * fx.ds.sh) * 2.4, 'furo');
 } else if (fx.arm) {
  const di = 2 * Math.max(0.2, fx.arm.r - 0.15);
  const P = fx.arm.pts; let voltas = 0; // cada 90° de curva custa ~0,9 de pressão dinâmica
  for (let i = 1; i < P.length - 1; i++) voltas += P[i].clone().sub(P[i - 1]).angleTo(P[i + 1].clone().sub(P[i])) / (Math.PI / 2);
  soma('Braço lateral', tubo(di, comp(P) + 1.8, 1.5 + 0.9 * voltas), 'tubo');
  if (J.fendas) soma('Fendas do tubo inline', din(9 * 0.1 * fx.arm.r * 1.1) * 2.4, 'furo');
 }
 // empurrar a água para baixo até a altura dos furos: a parte que mais pesa
 estagios(s, fx).filter(e => e.tipo === 'agua').forEach(e => soma('Água · ' + e.nome.toLowerCase(), e.profCm * AGUA, 'agua'));
 const tipos = (s.percs || []).filter(p => p.tipo !== 'cupula');
 fx.percs.forEach((p, i) => {
  const tipo = (tipos[i] || p).tipo, n = furosPerc(tipo, p);
  const A = tipo === 'tree' ? n * Math.PI * 0.22 ** 2 : tipo === 'honeycomb' ? n * Math.PI * 0.11 ** 2 : tipo === 'ovni' ? n * 0.1 * 0.6 : n * 0.1 * p.h * 0.22;
  soma('Furos do ' + tipo, din(A) * 2.4, 'furo');
 });
 const dt = 2 * Math.max(0.2, fx.rt - fx.w);
 soma('Pescoço e bocal', tubo(dt, Math.max(2, s.alturaCm * 0.4), 0.5 + (fx.neck ? 0.5 : 0)), 'tubo');
 const cm = est.reduce((x, e) => x + e.cm, 0);
 // 0 = respirar sem nada na frente; metade da escala em 6 cm de água
 const nota = Math.round(100 * cm / (cm + 6)) / 10;
 const rotulo = nota < 3 ? 'muito leve' : nota < 4.2 ? 'leve' : nota < 5.4 ? 'média' : nota < 7 ? 'pesada' : 'muito pesada';
 return { cm, nota, rotulo, estagios: est.sort((a, b) => b.pa - a.pa) };
}
const nf = v => v.toFixed(1).replace('.', ',');
export const cmTxt = v => `${v < 10 ? nf(v) : Math.round(v)} cm`;
linhasExtras.push({
 chave: 'puxada', nome: 'Força da puxada', melhor: 'menor', sub: '0 é respirar sem esforço, 10 é muito pesado',
 valor: (id, s, d) => { if (!d) return null; const F = forcaPuxada(s, d.fx); return `${nf(F.nota)}/10 · ${F.rotulo}`; },
 num: (id, s, d) => d ? forcaPuxada(s, d.fx).nota : null,
 detalhe: (id, s, d) => {
  if (!d) return ''; const F = forcaPuxada(s, d.fx);
  return `<details class="fi-como"><summary>O que pesa na puxada</summary><p class="note">Equivale a sugar água por um canudo até <b>${cmTxt(F.cm)}</b> de altura.</p><ul>`
   + F.estagios.filter(e => e.cm >= 0.05).map(e => `<li><span>${e.nome}</span><b>${cmTxt(e.cm)}</b></li>`).join('')
   + '</ul><p class="note">Estimativa física para uma tragada de 0,3 L/s com o bowl vazio. O fumo no bowl soma o mesmo em qualquer modelo, e puxar mais devagar alivia.</p></details>';
 }
});
