/* Ficha do bong (painel), ficha comparativa (tabela) e filtros da lista de modelos. */
import { volumeFumaca, resfriamento, volTxt, brl, precoDe, precosAtualizados, tipoPerc, linhasExtras } from './ficha.js';

const fmt = n => String(Math.round(n * 10) / 10).replace('.', ',');
const kg = g => g >= 1000 ? `${fmt(g / 1000)} kg` : `${Math.round(g)} g`;
const cm = h => h >= 150 ? '1,5 m+' : `${Math.round(h)} cm`;
const pct = f => f >= 0.995 ? '99%+' : f > 0 && f < 0.005 ? '<1%' : `${Math.round(f * 100)}%`;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NOMES_PERC = { nenhum: 'sem perc', matrix: 'matrix', tree: 'tree', honeycomb: 'honeycomb', ovni: 'ovni', recycler: 'recycler' };
export const nomePercs = s => tipoPerc(s).map(t => NOMES_PERC[t] || t).join(' + ');
const dataCurta = iso => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/* junta o que cada simulação sabe do bong. P e an (queda) podem chegar depois. */
export function dados(id, spec, fx, P, an, catalogo) {
 const vol = volumeFumaca(spec, fx), r = resfriamento(spec, fx, vol), pr = precoDe(id);
 return {
  id, spec, fx, url: catalogo.anuncio, preco: pr ? pr.preco : null, disponivel: pr ? pr.disponivel !== false : true,
  ml: vol.ml, resf: r.frac, estagios: r.estagios,
  peso: P ? P.massaVidro : null, quebra: an ? an.minimo : null
 };
}

const resfClasse = f => f >= 0.9 ? 'bom' : f >= 0.65 ? 'medio' : 'fraco';
const resfNome = f => f >= 0.9 ? 'chega fria' : f >= 0.65 ? 'chega morna' : 'chega quente';

/* painel do modo um modelo */
export function htmlFicha(d, nomePiso) {
 const linhas = [];
 const preco = d.preco == null ? '—' : brl(d.preco);
 linhas.push(`<div class="fi-preco"><div><b>${preco}</b><span>${d.disponivel ? 'no Mercado Livre' : 'último preço · anúncio indisponível'} · ${dataCurta(precosAtualizados())}</span></div>`
  + `<a class="fi-ml" href="${esc(d.url)}" target="_blank" rel="noopener">Ver anúncio</a></div>`);
 const row = (k, v, sub) => `<div class="qd-row"><span>${k}${sub ? `<small>${sub}</small>` : ''}</span><b>${v}</b></div>`;
 linhas.push(row('Fumaça que cabe', volTxt(d.ml), 'câmara acima da água, até o bocal'));
 linhas.push(`<div class="qd-row fi-resf"><span>Resfriamento<small>${resfNome(d.resf)} · sem gelo</small></span><b class="${resfClasse(d.resf)}">${pct(d.resf)}</b>`
  + `<i class="fi-bar"><i style="width:${Math.round(d.resf * 100)}%" class="${resfClasse(d.resf)}"></i></i></div>`);
 linhas.push(row('Peso do vidro', d.peso == null ? '…' : kg(d.peso)));
 linhas.push(row('Altura de quebra', d.quebra == null ? '…' : cm(d.quebra), `50% de chance · ${nomePiso}`));
 linhasExtras.forEach(x => { const v = x.valor(d.id, d.spec, d); if (v != null) linhas.push(row(x.nome, v, x.sub) + (x.detalhe ? x.detalhe(d.id, d.spec, d) : '')); });
 const etapas = d.estagios.filter(e => e.tira > 0.005).map(e =>
  `<li><span>${e.nome}${e.dCm ? `<small>bolhas de ~${fmt(e.dCm)} cm, ${fmt(e.profCm)} cm de água</small>` : e.Lcm ? `<small>${fmt(e.Lcm)} cm de vidro</small>` : ''}</span><b>${pct(e.tira)}</b></li>`).join('');
 return linhas.join('') + `<details class="fi-como"><summary>Como chegamos no resfriamento</summary><ul>${etapas}</ul>`
  + `<p class="note">Porcentagem do calor que a fumaça traz acima da temperatura ambiente e perde até o bocal, numa tragada média de 0,3 L/s, com água em temperatura ambiente e sem gelo. Bolhas menores e mais fundas trocam calor mais rápido; câmara maior tem mais vidro para esfriar. É uma estimativa de modelo físico, não uma medição.</p></details>`;
}

/* tabela do modo comparar */
const COLUNAS = [
 { nome: 'Preço', v: d => d.preco, txt: d => d.preco == null ? '—' : brl(d.preco) + (d.disponivel ? '' : '<small>indisponível</small>'), melhor: 'menor' },
 { nome: 'Altura', v: d => d.spec.alturaCm, txt: d => `${fmt(d.spec.alturaCm)} cm` },
 { nome: 'Vidro', v: d => d.spec.paredeMm, txt: d => `${fmt(d.spec.paredeMm)} mm`, melhor: 'maior' },
 { nome: 'Peso', v: d => d.peso, txt: d => d.peso == null ? '…' : kg(d.peso) },
 { nome: 'Quebra (50%)', v: d => d.quebra, txt: d => d.quebra == null ? '…' : cm(d.quebra), melhor: 'maior' },
 { nome: 'Fumaça que cabe', v: d => d.ml, txt: d => volTxt(d.ml), melhor: 'maior' },
 { nome: 'Resfriamento', v: d => d.resf, txt: d => `<span class="${resfClasse(d.resf)}">${pct(d.resf)}</span>`, melhor: 'maior' },
 { nome: 'Percolador', txt: d => nomePercs(d.spec) }
];
export function htmlTabela(lista, nomePiso) {
 const cols = [...COLUNAS, ...linhasExtras.map(x => ({ nome: x.nome, v: d => x.num ? x.num(d.id, d.spec, d) : null, txt: d => x.valor(d.id, d.spec, { ...d, tabela: true }) ?? '—', melhor: x.melhor }))];
 const linhas = cols.map(c => {
  let alvo = null;
  if (c.melhor && lista.length > 1) {
   const vs = lista.map(c.v).filter(v => v != null);
   if (vs.length === lista.length) alvo = c.melhor === 'menor' ? Math.min(...vs) : Math.max(...vs);
  }
  return `<tr><th scope="row">${c.nome}</th>${lista.map(d => `<td class="${alvo != null && c.v(d) === alvo ? 'top' : ''}">${c.txt(d)}</td>`).join('')}</tr>`;
 }).join('');
 return `<div class="tb-head"><h2>Ficha comparativa</h2><button id="tb-fechar" aria-label="Fechar a tabela">Fechar</button></div>`
  + `<div class="tb-scroll"><table><thead><tr><th></th>${lista.map(d => `<th scope="col"><a href="#${d.id}">${esc(d.spec.curto)}</a></th>`).join('')}</tr></thead><tbody>${linhas}</tbody></table></div>`
  + `<p class="note">Em destaque, o melhor de cada linha. Preços do Mercado Livre em ${dataCurta(precosAtualizados())}; quebra no ${nomePiso.toLowerCase()}, no pior jeito de cair; resfriamento sem gelo.</p>`
  + `<div class="tb-links">${lista.map(d => `<a href="${esc(d.url)}" target="_blank" rel="noopener">Anúncio ${esc(d.spec.curto)}</a>`).join('')}</div>`;
}

/* ---------------- filtros ---------------- */
export const FILTRO = { precoMax: null, altMin: null, altMax: null, paredeMin: null, percs: new Set(), aVenda: false };
export function passa(id, s) {
 const p = precoDe(id), F = FILTRO;
 if (F.precoMax != null && (!p || p.preco > F.precoMax)) return false;
 if (F.aVenda && p && p.disponivel === false) return false;
 if (F.altMin != null && s.alturaCm < F.altMin) return false;
 if (F.altMax != null && s.alturaCm > F.altMax) return false;
 if (F.paredeMin != null && s.paredeMm < F.paredeMin) return false;
 if (F.percs.size && !tipoPerc(s).some(t => F.percs.has(t))) return false;
 return true;
}
export const nFiltros = () => [FILTRO.precoMax, FILTRO.altMin, FILTRO.altMax, FILTRO.paredeMin].filter(v => v != null).length + (FILTRO.percs.size ? 1 : 0) + (FILTRO.aVenda ? 1 : 0);

/* monta o painel; onMuda() redesenha a lista, onComparar() leva os filtrados para o Comparar */
export function montaFiltros(el, bongs, { onMuda, onComparar, total }) {
 const precos = Object.keys(bongs).map(id => precoDe(id)?.preco).filter(Boolean);
 const pMax = Math.ceil(Math.max(...precos) / 10) * 10, alts = Object.values(bongs).map(b => b.alturaCm);
 const aMin = Math.floor(Math.min(...alts)), aMax = Math.ceil(Math.max(...alts));
 const paredes = [...new Set(Object.values(bongs).map(b => b.paredeMm))].sort((a, b) => a - b);
 const tipos = [...new Set(Object.values(bongs).flatMap(tipoPerc))].sort((a, b) => a === 'nenhum' ? -1 : b === 'nenhum' ? 1 : a.localeCompare(b));
 const F = FILTRO;
 const desenha = () => {
  const n = total();
  el.innerHTML = `<div class="ft-head"><h2>Filtros</h2><button id="ft-limpar" ${nFiltros() ? '' : 'disabled'}>Limpar</button></div>`
   + `<label class="sl">Preço até<output>${F.precoMax == null ? 'qualquer' : brl(F.precoMax)}</output><input id="ft-preco" type="range" min="20" max="${pMax}" step="10" value="${F.precoMax ?? pMax}"></label>`
   + `<label class="tg">Só os que estão à venda <input type="checkbox" id="ft-venda" ${F.aVenda ? 'checked' : ''}></label>`
   + `<label class="sl">Altura mínima<output>${F.altMin == null ? 'qualquer' : F.altMin + ' cm'}</output><input id="ft-amin" type="range" min="${aMin}" max="${aMax}" step="1" value="${F.altMin ?? aMin}"></label>`
   + `<label class="sl">Altura máxima<output>${F.altMax == null ? 'qualquer' : F.altMax + ' cm'}</output><input id="ft-amax" type="range" min="${aMin}" max="${aMax}" step="1" value="${F.altMax ?? aMax}"></label>`
   + `<div class="ft-lbl">Espessura mínima do vidro</div><div class="ft-chips" id="ft-parede">${[null, ...paredes.filter(p => p >= 3)].map(p => `<button data-v="${p ?? ''}" class="${F.paredeMin === p ? 'on' : ''}" aria-pressed="${F.paredeMin === p}">${p == null ? 'qualquer' : fmt(p) + ' mm'}</button>`).join('')}</div>`
   + `<div class="ft-lbl">Percolador</div><div class="ft-chips" id="ft-perc">${tipos.map(t => `<button data-v="${t}" class="${F.percs.has(t) ? 'on' : ''}" aria-pressed="${F.percs.has(t)}">${NOMES_PERC[t] || t}</button>`).join('')}</div>`
   + `<p class="ft-n">${n} de ${Object.keys(bongs).length} modelos</p>`
   + `<button id="ft-cmp" class="go-queda" ${n ? '' : 'disabled'}>Comparar ${n > 10 ? 'os 10 mais baratos' : n === 1 ? 'este' : `os ${n}`}</button>`;
  const liga = (sel, ev, fn) => el.querySelector(sel).addEventListener(ev, fn);
  const range = (sel, chave, vazio, fim) => liga(sel, 'input', e => { const v = +e.target.value; F[chave] = v === vazio ? null : v; e.target.previousElementSibling.textContent = F[chave] == null ? 'qualquer' : fim(v); onMuda(); atualizaN(); });
  range('#ft-preco', 'precoMax', pMax, brl);
  range('#ft-amin', 'altMin', aMin, v => v + ' cm');
  range('#ft-amax', 'altMax', aMax, v => v + ' cm');
  ['#ft-preco', '#ft-amin', '#ft-amax'].forEach(s => liga(s, 'change', desenha));
  liga('#ft-venda', 'change', e => { F.aVenda = e.target.checked; onMuda(); desenha(); });
  el.querySelectorAll('#ft-parede button').forEach(b => b.addEventListener('click', () => { F.paredeMin = b.dataset.v === '' ? null : +b.dataset.v; onMuda(); desenha(); }));
  el.querySelectorAll('#ft-perc button').forEach(b => b.addEventListener('click', () => { const t = b.dataset.v; F.percs.has(t) ? F.percs.delete(t) : F.percs.add(t); onMuda(); desenha(); }));
  liga('#ft-limpar', 'click', () => { Object.assign(F, { precoMax: null, altMin: null, altMax: null, paredeMin: null, aVenda: false }); F.percs.clear(); onMuda(); desenha(); });
  liga('#ft-cmp', 'click', onComparar);
 };
 const atualizaN = () => { const n = total(); const p = el.querySelector('.ft-n'); if (p) p.textContent = `${n} de ${Object.keys(bongs).length} modelos`; const b = el.querySelector('#ft-cmp'); if (b) { b.disabled = !n; b.textContent = `Comparar ${n > 10 ? 'os 10 mais baratos' : n === 1 ? 'este' : `os ${n}`}`; } };
 desenha();
 return desenha;
}
