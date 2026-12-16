/* ============================================================
   PILOTO DE IMPORTAÇÃO — 10 bongs de vidro mais vendidos do Mercado Livre
   (categoria "Bongs para Narguilés", ranking de 16/12/2026).

   Processo: ranking + título + atributos + descrição lidos da página do anúncio;
   formato e peças classificados pelas fotos; larguras estimadas por proporção
   contra a altura do anúncio. Nada aqui foi conferido com o produto físico.
   Campos novos do gerador usados aqui:
     base.pe em bulbo/beaker (formato 'taca' = disco + haste)
     base.achatado (altura do centro do bulbo / raio; padrão 0,9)
     tubo.aneis [yCm]  · tubo.raioCurvaCm · tubo.retaFinalCm
     junta.tipo 'fixa' (braço soldado, sem esmerilhado)
     colorir 'bocal' (borda colorida)
   ============================================================ */
const ML = 'https://www.mercadolivre.com.br/';

export const IMPORTADOS = {
 'redfire-15': {
  nome: 'Bong de Vidro RedFire 15 cm', curto: 'RedFire 15', importado: 1,
  descricao: 'Bulbo com pinças de gelo · downstem com anel de borracha',
  alturaCm: 15, paredeMm: 2.5,
  base: { formato: 'bulbo', diametroCm: 5.4 },
  tubo: { diametroCm: 2.7 },
  bocal: { diametroCm: 2.9, alturaCm: 0.4 },
  gelo: { alturaCm: 6.5, pincas: 3 },
  junta: { tipo: 'borracha', alturaCm: 3.3, anguloGraus: 54, comprimentoCm: 3.3, diametroMm: 7 },
  downstem: { diametroCm: 0.7, folgaFundoCm: 0.6 },
  percs: [],
  bowl: { diametroCm: 1.9, alturaCm: 1.6 },
  agua: { nivelCm: 2.5 },
  escala: true,
  fonte: 'Importado (1º mais vendido): altura 15 cm e vidro 2,5 mm do anúncio. Bulbo, tubo e downstem estimados pela foto.',
  anuncio: ML + 'bong-de-vidro-15cm-portatil-viagem-custo-beneficio-p-tabaco/up/MLBU1966013628'
 },
 'goldie-30': {
  nome: 'Bong de Vidro Goldie 30 cm', curto: 'Goldie 30', importado: 2,
  descricao: 'Bulbo sobre pé em taça · pinças de gelo · anel de borracha',
  alturaCm: 30, paredeMm: 4,
  base: { formato: 'bulbo', diametroCm: 7.2, pe: { diametroCm: 7.8, alturaCm: 2.6, formato: 'taca' } },
  tubo: { diametroCm: 4.2 },
  bocal: { diametroCm: 4.6, alturaCm: 0.6 },
  gelo: { alturaCm: 14.5, pincas: 3 },
  junta: { tipo: 'borracha', alturaCm: 8.4, anguloGraus: 50, comprimentoCm: 2.6, diametroMm: 8 },
  downstem: { diametroCm: 0.8, folgaFundoCm: 1 },
  percs: [],
  bowl: { diametroCm: 2.6, alturaCm: 2 },
  agua: { nivelCm: 6 },
  fonte: 'Importado (2º mais vendido): altura 30 cm e fornilho 8 × 70 mm do anúncio. Espessura do vidro não informada (4 mm é chute); larguras pela foto.',
  anuncio: ML + 'bong-vidro-30cm-alta-qualidade-suporte-gelo/up/MLBU3781025474'
 },
 'bongo-27': {
  nome: 'Bong de Vidro Bongo 27 cm', curto: 'Bongo 27', importado: 4,
  descricao: 'Bulbo sobre pé · anel no tubo · anel de borracha',
  alturaCm: 27, paredeMm: 3,
  base: { formato: 'bulbo', diametroCm: 6.1, pe: { diametroCm: 6.5, alturaCm: 1.6, formato: 'taca' } },
  tubo: { diametroCm: 3.5, aneis: [13.8] },
  bocal: { diametroCm: 3.9, alturaCm: 0.5 },
  gelo: null,
  junta: { tipo: 'borracha', alturaCm: 6.8, anguloGraus: 50, comprimentoCm: 3, diametroMm: 8 },
  downstem: { diametroCm: 0.8, folgaFundoCm: 0.8 },
  percs: [],
  bowl: { diametroCm: 2.2, alturaCm: 1.8 },
  agua: { nivelCm: 5 },
  fonte: 'Importado (4º mais vendido): altura 27 cm e pé 6,5 cm do anúncio (que avisa ±2 cm, peça artesanal). Espessura não informada; o resto pela foto.',
  anuncio: ML + 'bong-vidro-27cm-bowl-filtragem-resistente-alta-qualidade/up/MLBU4034478007'
 },
 'sadhu-micro': {
  nome: 'Micro Bong Sadhu', curto: 'Sadhu Micro', importado: 5,
  descricao: 'Micro bong de bolso · anel de borracha',
  alturaCm: 8.3, paredeMm: 2,
  base: { formato: 'bulbo', diametroCm: 2.5, achatado: 0.6 },
  tubo: { diametroCm: 1.9 },
  bocal: { diametroCm: 2, alturaCm: 0.3 },
  gelo: null,
  junta: { tipo: 'borracha', alturaCm: 1.5, anguloGraus: 35, comprimentoCm: 1.6, diametroMm: 6 },
  downstem: { diametroCm: 0.6, folgaFundoCm: 0.4 },
  percs: [],
  bowl: { diametroCm: 1.1, alturaCm: 0.9 },
  agua: { nivelCm: 1.2 },
  escala: true,
  fonte: 'Importado (5º mais vendido): 8,3 cm de altura e 2,5 cm de largura do anúncio. Mesmo formato e medidas do Micro Nano, de outra marca.',
  anuncio: ML + 'p/MLB45384348'
 },
 'redfire-29-curvo': {
  nome: 'Bong de Vidro RedFire 29 cm Curvado', curto: 'RedFire 29 curvo', importado: 6,
  descricao: 'Câmara em pera sobre pé · pescoço curvado · junta 18 mm',
  alturaCm: 29, paredeMm: 3,
  base: { formato: 'beaker', diametroCm: 7.2, alturaCm: 10, pe: { diametroCm: 7.6, alturaCm: 1.8, formato: 'taca' } },
  tubo: { diametroCm: 3.2, curvaGraus: 30, raioCurvaCm: 2, retaFinalCm: 13 },
  bocal: { diametroCm: 3.6, alturaCm: 0.5 },
  gelo: { alturaCm: 14.6, pincas: 3 },
  junta: { tipo: 'removivel', alturaCm: 8.5, anguloGraus: 45, comprimentoCm: 3, diametroMm: 18.8 },
  downstem: { diametroCm: 1.3, folgaFundoCm: 2 },
  percs: [],
  bowl: { diametroCm: 3, alturaCm: 2.5 },
  agua: { nivelCm: 5 },
  fonte: 'Importado (6º mais vendido): altura 29 cm e junta 18 mm do anúncio. Espessura não informada; câmara aproximada por um cone.',
  anuncio: ML + 'bong-de-vidro-29cm-ice-curvado-18mm-p-tabaco-custo-beneficio/up/MLBU1966017390'
 },
 'redfire-16-curvo': {
  nome: 'Bong de Vidro RedFire 16 cm Curvado', curto: 'RedFire 16 curvo', importado: 7,
  descricao: 'Bulbo · pescoço curvado · pinças de gelo · anel de borracha',
  alturaCm: 16, paredeMm: 2,
  base: { formato: 'bulbo', diametroCm: 5 },
  tubo: { diametroCm: 1.9, curvaGraus: 30, raioCurvaCm: 1.5, retaFinalCm: 4 },
  bocal: { diametroCm: 2.3, alturaCm: 0.3 },
  gelo: { alturaCm: 9.5, pincas: 3 },
  junta: { tipo: 'borracha', alturaCm: 3.7, anguloGraus: 39, comprimentoCm: 3.5, diametroMm: 8 },
  downstem: { diametroCm: 0.8, folgaFundoCm: 0.6 },
  percs: [],
  bowl: { diametroCm: 1.6, alturaCm: 1.4 },
  agua: { nivelCm: 2.5 },
  escala: true,
  fonte: 'Importado (7º mais vendido; o 17º é o mesmo produto em outro anúncio): altura 16 cm e vidro 2 mm do anúncio. O resto pela foto.',
  anuncio: ML + 'bong-de-vidro-16cm-curvado-para-tabaco-portatil-seda-vidro/up/MLBU1969253154'
 },
 'redfire-cubs-20': {
  nome: 'Ice Bong de Vidro RedFire Cubs 20 cm', curto: 'Cubs 20', importado: 8,
  descricao: 'Bulbo · anel no tubo · pinças de gelo · anel de borracha',
  alturaCm: 20, paredeMm: 2.5,
  base: { formato: 'bulbo', diametroCm: 6.5 },
  tubo: { diametroCm: 3.3, aneis: [10.6] },
  bocal: { diametroCm: 3.6, alturaCm: 0.5 },
  gelo: { alturaCm: 8.9, pincas: 3 },
  junta: { tipo: 'borracha', alturaCm: 4.3, anguloGraus: 55, comprimentoCm: 3.2, diametroMm: 8 },
  downstem: { diametroCm: 0.8, folgaFundoCm: 0.8 },
  percs: [],
  bowl: { diametroCm: 2.2, alturaCm: 1.7 },
  agua: { nivelCm: 3.5 },
  fonte: 'Importado (8º mais vendido): altura 20 cm e vidro 2,5 mm do anúncio (o título diz 19 cm). O resto pela foto.',
  anuncio: ML + 'ice-bong-de-vidro-cubs-suporte-de-gelo-19cm-telinha-p-tabaco/up/MLBU1966055718'
 },
 'redfire-conico-20': {
  nome: 'Ice Bong de Vidro RedFire Cônico 20 cm', curto: 'Cônico 20', importado: 10,
  descricao: 'Beaker cônico · pinças de gelo · junta 14 mm',
  alturaCm: 20, paredeMm: 2,
  base: { formato: 'beaker', diametroCm: 7, alturaCm: 9 },
  tubo: { diametroCm: 3 },
  bocal: { diametroCm: 3.4, alturaCm: 0.6 },
  gelo: { alturaCm: 11.5, pincas: 3 },
  junta: { tipo: 'removivel', alturaCm: 6.8, anguloGraus: 55, comprimentoCm: 2.5, diametroMm: 14.5 },
  downstem: { diametroCm: 1.1, folgaFundoCm: 1.5 },
  percs: [],
  bowl: { diametroCm: 2.4, alturaCm: 2 },
  agua: { nivelCm: 3.5 },
  fonte: 'Importado (10º mais vendido): altura 20 cm, vidro 2 mm e junta 14 mm do anúncio. O resto pela foto.',
  anuncio: ML + 'ice-bong-de-vidro-20cm-conico-cone-14mm-trava-gelo-p-tabaco/up/MLBU1970296386'
 },
 'andura-1103': {
  nome: 'Ice Bong de Vidro Tradicional Andurá 1103', curto: 'Andurá 20', importado: 13,
  descricao: 'Beaker · pinças de gelo · borda azul · junta 14 mm',
  alturaCm: 20, paredeMm: 3,
  cor: '#1f3fbf', colorir: ['bocal'],
  base: { formato: 'beaker', diametroCm: 9, alturaCm: 7.7 },
  tubo: { diametroCm: 4.1 },
  bocal: { diametroCm: 4.6, alturaCm: 0.8 },
  gelo: { alturaCm: 9.7, pincas: 3 },
  junta: { tipo: 'removivel', alturaCm: 5.8, anguloGraus: 50, comprimentoCm: 3, diametroMm: 14.5 },
  downstem: { diametroCm: 1.2, folgaFundoCm: 1.8 },
  percs: [],
  bowl: { diametroCm: 2.6, alturaCm: 2.2 },
  agua: { nivelCm: 3.5 },
  fonte: 'Importado (13º mais vendido): altura 20 cm, base 9 cm, vidro 3 mm, bocal 3,5 cm por dentro e junta 14 mm do anúncio. O resto pela foto.',
  anuncio: 'https://produto.mercadolivre.com.br/MLB-2718142440-andura-ice-bong-de-vidro-tradicional-cachimbo-agua-gelo-_JM'
 },
 'andura-mini': {
  nome: 'Mini Bong de Vidro Andurá sem Borracha', curto: 'Andurá Mini', importado: 19,
  descricao: 'Bulbo · pescoço dobrado · braço do bowl soldado',
  alturaCm: 10.8, paredeMm: 2.5,
  base: { formato: 'bulbo', diametroCm: 4, achatado: 0.8 },
  tubo: { diametroCm: 1.4, curvaGraus: 80, raioCurvaCm: 1.2, retaFinalCm: 1.2 },
  bocal: { diametroCm: 1.7, alturaCm: 0.3 },
  gelo: null,
  junta: { tipo: 'fixa', alturaCm: 3.2, anguloGraus: 50, comprimentoCm: 3.5, diametroMm: 9 },
  downstem: { diametroCm: 0.7, folgaFundoCm: 0.6 },
  percs: [],
  bowl: { diametroCm: 2, alturaCm: 1.6 },
  agua: { nivelCm: 1.8 },
  escala: true,
  fonte: 'Importado (19º mais vendido): altura 10,8 cm e vidro 2,5 mm do anúncio. Formato do pescoço e do braço pela foto.',
  anuncio: ML + 'mini-bong-de-vidro-sem-borracha-cachimbo-pipe-andura/up/MLBU1375919201'
 }
};
