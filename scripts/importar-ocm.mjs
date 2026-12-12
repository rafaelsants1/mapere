// Importação dos postos do Open Charge Map (plano, Fase 0, item 5). Gera o SQL; quem grava é o execute_sql.
//
//   node scripts/importar-ocm.mjs --api <pasta-de-saida>               (chave em OCM_KEY, variável de usuário)
//   node scripts/importar-ocm.mjs --exportacao <data> <pasta-de-saida> (cópia de github.com/openchargemap/ocm-export:
//                                                                       a pasta data, com BR/ e referencedata.json)
//
// Fica com os postos do Brasil que estão funcionando e têm algum plugue que o app conhece. O estado e a cidade saem
// da posição, pelas fronteiras dos municípios do IBGE (baixadas uma vez para a pasta de saída): o cadastro do OCM
// erra a cidade (um "Aracaju" fica em Arapiraca) e o Nominatim não aceita milhares de consultas seguidas.
// Escreve na saída:
// - ocm-postos.json: o que vai para o banco, para conferir antes;
// - importar-ocm.sql: upsert de operadora e posto (fonte 'ocm', chave id_externo) e os conectores dos postos que
//   ainda não têm nenhum (rodar de novo não apaga o status que os check-ins deram a cada conector).
// Os 4 postos fictícios da demo saíram do banco em 12/12, por decisão do Rafael: o mapa só tem postos reais.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SEM_OPERADORA = 'Operadora não informada';
const AGENTE = { 'User-Agent': 'mapere-importador/1.0' };
// Um posto na beira da praia pode cair fora do contorno simplificado do IBGE: vale o município mais perto, até aqui.
const TOLERANCIA_KM = 3;

// ConnectionTypes do OCM → tipo_plugue do banco. Os outros (tomadas, Tesla, NACS) ficam de fora.
const PLUGUE = [
  [/^CCS \(Type 2\)/i, 'ccs2'],
  [/^CCS \(Type 1\)/i, 'ccs1'],
  [/^CHAdeMO$/i, 'chademo'],
  [/^Type 2 \(/i, 'tipo_2'],
  [/^Type 1 \(J1772\)/i, 'tipo_1'],
  [/^GB-T/i, 'gbt'],
];

const [modo, ...resto] = process.argv.slice(2);
if (!['--api', '--exportacao'].includes(modo) || resto.length < (modo === '--api' ? 1 : 2)) {
  console.error('uso: --api <saida>  ou  --exportacao <pasta data> <saida>');
  process.exit(2);
}
const saida = resto.at(-1);
mkdirSync(saida, { recursive: true });

async function ocm(caminho) {
  const chave = process.env.OCM_KEY;
  if (!chave) throw new Error('OCM_KEY não está no ambiente');
  const r = await fetch(`https://api.openchargemap.io/v3/${caminho}`, { headers: { 'X-API-Key': chave, ...AGENTE } });
  if (!r.ok) throw new Error(`OCM ${caminho}: HTTP ${r.status}`);
  return r.json();
}

/** Baixa do IBGE uma vez e guarda na pasta de saída. */
async function ibge(arquivo, url) {
  const caminho = join(saida, arquivo);
  if (!existsSync(caminho)) {
    const r = await fetch(url, { headers: AGENTE });
    if (!r.ok) throw new Error(`IBGE ${arquivo}: HTTP ${r.status}`);
    writeFileSync(caminho, await r.text());
  }
  return JSON.parse(readFileSync(caminho, 'utf8'));
}

let ref;
let pois;
if (modo === '--api') {
  ref = await ocm('referencedata/');
  // O Brasil tinha ~1.300 cadastros em 2026. Resposta cheia pode ter sido cortada: aí é preciso paginar por área.
  const LIMITE = 5000;
  pois = await ocm(`poi/?countrycode=BR&maxresults=${LIMITE}&compact=true&verbose=false`);
  if (pois.length >= LIMITE) throw new Error(`o OCM devolveu ${pois.length} postos, o limite pedido: pode faltar posto`);
  writeFileSync(join(saida, 'ocm-bruto.json'), JSON.stringify(pois));
} else {
  const dados = resto[0];
  ref = JSON.parse(readFileSync(join(dados, 'referencedata.json'), 'utf8'));
  pois = readdirSync(join(dados, 'BR')).map((f) => JSON.parse(readFileSync(join(dados, 'BR', f), 'utf8')));
}

const malha = await ibge(
  'ibge-municipios-malha.json',
  'https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo%2Bjson&qualidade=minima&intrarregiao=municipio',
);
const nomesIbge = await ibge(
  'ibge-municipios-nomes.json',
  'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado',
);
const municipioPorId = Object.fromEntries(
  nomesIbge.map((m) => [String(m['municipio-id']), { cidade: m['municipio-nome'], uf: m['UF-sigla'] }]),
);

// Cada município: seus anéis ([lng, lat]) e a caixa que os contém, para descartar rápido.
const municipios = malha.features.map((f) => {
  const poligonos = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  // Laço, e não Math.min(...): a malha detalhada tem municípios com vértices demais para virarem argumentos.
  const caixa = { lngMin: Infinity, lngMax: -Infinity, latMin: Infinity, latMax: -Infinity };
  for (const [lng, lat] of poligonos.flat(2)) {
    caixa.lngMin = Math.min(caixa.lngMin, lng);
    caixa.lngMax = Math.max(caixa.lngMax, lng);
    caixa.latMin = Math.min(caixa.latMin, lat);
    caixa.latMax = Math.max(caixa.latMax, lat);
  }
  return { id: String(f.properties.codarea), poligonos, caixa };
});

/** Ponto dentro do anel (raio cruzando as arestas). */
function dentroDoAnel(lng, lat, anel) {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i];
    const [xj, yj] = anel[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// O primeiro anel é o contorno; os outros são buracos.
const dentroDoPoligono = (lng, lat, [contorno, ...buracos]) =>
  dentroDoAnel(lng, lat, contorno) && !buracos.some((b) => dentroDoAnel(lng, lat, b));

/** Distância aproximada (km) do ponto ao segmento, num plano local; serve para a tolerância de poucos km. */
function kmAoSegmento(lng, lat, [x1, y1], [x2, y2]) {
  const k = Math.cos((lat * Math.PI) / 180);
  const [px, py, ax, ay, bx, by] = [lng * k, lat, x1 * k, y1, x2 * k, y2];
  const dx = bx - ax;
  const dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) * 111.32;
}

/** Município da posição: o que a contém ou, na beira, o mais perto até TOLERANCIA_KM. */
function municipioDa(lat, lng) {
  const folga = TOLERANCIA_KM / 100; // ~3 km em graus, com sobra
  const perto = municipios.filter(
    (m) => lng >= m.caixa.lngMin - folga && lng <= m.caixa.lngMax + folga && lat >= m.caixa.latMin - folga && lat <= m.caixa.latMax + folga,
  );
  const dentro = perto.find((m) => m.poligonos.some((p) => dentroDoPoligono(lng, lat, p)));
  if (dentro) return { ...municipioPorId[dentro.id], aproximado: false };
  let melhor = null;
  for (const m of perto)
    for (const anel of m.poligonos.flat(1))
      for (let i = 1; i < anel.length; i++) {
        const d = kmAoSegmento(lng, lat, anel[i - 1], anel[i]);
        if (d <= TOLERANCIA_KM && (!melhor || d < melhor.d)) melhor = { d, id: m.id };
      }
  return melhor ? { ...municipioPorId[melhor.id], aproximado: true } : null;
}

const porId = (lista) => Object.fromEntries(lista.map((x) => [x.ID, x]));
const tipos = porId(ref.ConnectionTypes);
const operadoras = porId(ref.Operators);
const situacoes = porId(ref.StatusTypes);

const limpo = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const semAcento = (s) =>
  limpo(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** "BR Super Carga - Pisolar Tancredo Neves - 60kW - Aracaju" → "BR Super Carga - Pisolar Tancredo Neves". */
function nomeDe(titulo, cidade) {
  const partes = limpo(titulo)
    .replace(/^\[\s*\d+([.,]\d+)?\s*kw\s*\]\s*/i, '')
    .split(' - ')
    .filter((p) => !/^\d+([.,]\d+)?\s*kw$/i.test(p) && semAcento(p) !== semAcento(cidade));
  return (partes.join(' - ') || limpo(titulo)).slice(0, 120);
}

/** O maior "R$ x/kWh" do texto (o horário mais caro); "Gratis" é zero; sem preço por kWh, nulo. */
function precoDe(custo) {
  const t = limpo(custo);
  if (/^gr[aá]tis|^free/i.test(t)) return 0;
  const valores = [...t.matchAll(/(\d+[.,]\d{1,2})\s*\/\s*kwh/gi)].map((m) => Number(m[1].replace(',', '.')));
  return valores.length ? Math.max(...valores) : null;
}

/** Se o pedaço do endereço parece um bairro: sem CEP, sem "Cidade/UF", sem UF solta e diferente da cidade. */
const pareceBairro = (s, cidade) =>
  Boolean(s) && !/\d{5}-?\d{3}|\/|\b[A-Z]{2}$/.test(s) && semAcento(s) !== semAcento(cidade) && s.length <= 60;

const UFS = 'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO';
/**
 * Endereço no formato do Google ("R. X, 410 - Termal, Caldas Novas - GO, 75680-074, Brasil") sem país, CEP e
 * "Cidade - UF" do fim: a cidade o app já mostra, e o que sobra cabe na folha.
 */
function enderecoSemCidade(s) {
  let t = limpo(s).replace(/,?\s*(brasil|brazil)$/i, '');
  t = t.replace(/,?\s*(cep:?\s*)?\d{2}\.?\d{3}-?\d{3}$/i, '');
  t = t.replace(new RegExp(`,\\s*(?!km\\b)[^,\\d][^,]*?\\s*[-/,]\\s*(${UFS})$`, 'i'), '');
  return t.replace(/[\s,-]+$/, '');
}

const fora = [];
const aproximados = [];
const postos = [];
for (const p of pois) {
  const a = p.AddressInfo ?? {};
  const lat = Number(a.Latitude);
  const lng = Number(a.Longitude);
  const motivo = (m) => fora.push(`${p.ID} ${limpo(a.Title)}: ${m}`);
  if (situacoes[p.StatusTypeID]?.IsOperational === false) {
    motivo(`fora de operação (${situacoes[p.StatusTypeID].Title})`);
    continue;
  }
  const conectores = [];
  for (const c of p.Connections ?? []) {
    if (c.StatusTypeID && situacoes[c.StatusTypeID]?.IsOperational === false) continue;
    const plugue = PLUGUE.find(([re]) => re.test(tipos[c.ConnectionTypeID]?.Title ?? ''))?.[1];
    const kw = c.PowerKW || (c.Amps && c.Voltage ? (c.Amps * c.Voltage) / 1000 : 0);
    if (!plugue || !(kw > 0)) continue;
    for (let i = 0; i < Math.min(Math.max(c.Quantity ?? 1, 1), 8); i++)
      conectores.push({ tipo: plugue, kw: Math.round(kw * 10) / 10 });
  }
  if (!conectores.length) {
    motivo('nenhum plugue conhecido com potência');
    continue;
  }
  const lugar = Number.isFinite(lat) && Number.isFinite(lng) ? municipioDa(lat, lng) : null;
  if (!lugar) {
    motivo(`a posição (${lat}, ${lng}) não fica em nenhum município do Brasil`);
    continue;
  }
  if (lugar.aproximado) aproximados.push(`${p.ID} ${limpo(a.Title)} → ${lugar.cidade}/${lugar.uf}`);
  const { cidade, uf } = lugar;
  // "Av. Delmiro Gouveia, 400 - Coroa do Meio": o que vem depois do traço é o bairro.
  let endereco = enderecoSemCidade(a.AddressLine1);
  let bairro = pareceBairro(limpo(a.AddressLine2), cidade) ? limpo(a.AddressLine2) : null;
  const traco = endereco.split(' - ');
  if (traco.length === 2 && pareceBairro(traco[1], cidade)) {
    endereco = traco[0];
    bairro ??= traco[1];
  }
  const operadora = operadoras[p.OperatorID];
  postos.push({
    id_externo: String(p.ID),
    nome: nomeDe(a.Title, cidade),
    endereco: (endereco || cidade).slice(0, 200),
    bairro,
    cidade,
    uf,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    operadora: operadora && !operadora.Title.startsWith('(') ? limpo(operadora.Title).slice(0, 120) : SEM_OPERADORA,
    preco_kwh: precoDe(p.UsageCost),
    conectores,
    atualizado_no_ocm: p.DateLastStatusUpdate ?? p.DateLastVerified ?? null,
    cidade_no_ocm: limpo(a.Town) || null,
  });
}

// Postos no mesmo ponto (~10 m) com cidades diferentes no cadastro: é uma coordenada genérica (15 da BR Super Carga, de
// Maceió a Mossoró, estão num ponto de Caucaia). Saem todos.
const pontoDe = (p) => `${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`;
const genericos = new Set();
for (const grupo of Object.values(Object.groupBy(postos, pontoDe))) {
  const cidadesOcm = new Set(grupo.map((p) => p.cidade_no_ocm && semAcento(p.cidade_no_ocm)).filter(Boolean));
  if (grupo.length < 2 || cidadesOcm.size < 2) continue;
  for (const p of grupo) {
    genericos.add(p);
    fora.push(`${p.id_externo} ${p.nome}: posição genérica (${grupo.length} postos de cidades diferentes no mesmo ponto)`);
  }
}
const validos = postos.filter((p) => !genericos.has(p));

// O mesmo lugar cadastrado mais de uma vez (às vezes um cadastro por plugue): no mesmo ponto, ou a até 30 m com a
// mesma operadora. Vira um posto só, com o nome do cadastro mais novo e, de cada plugue e potência, a maior quantidade
// entre os cadastros (repetir o mesmo carregador não dobra os conectores). A chave é o menor ID do OCM, para a
// próxima importação achar o mesmo posto.
const metros = (x, y) =>
  Math.hypot((x.latitude - y.latitude) * 111_320, (x.longitude - y.longitude) * 111_320 * Math.cos((x.latitude * Math.PI) / 180));
const pai = validos.map((_, i) => i);
const raiz = (i) => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
const celula = (p) => [Math.floor(p.latitude / 0.0005), Math.floor(p.longitude / 0.0005)];
const grade = Object.groupBy(validos.map((p, i) => i), (i) => celula(validos[i]).join());
validos.forEach((p, i) => {
  const [a, b] = celula(p);
  for (let da = -1; da <= 1; da++)
    for (let db = -1; db <= 1; db++)
      for (const j of grade[`${a + da},${b + db}`] ?? []) {
        if (j <= i) continue;
        const q = validos[j];
        if (pontoDe(p) === pontoDe(q) || (metros(p, q) <= 30 && p.operadora === q.operadora)) pai[raiz(j)] = raiz(i);
      }
});
const unicos = [];
let fundidos = 0;
for (const indices of Object.values(Object.groupBy(validos.map((_, i) => i), raiz))) {
  const grupo = indices.map((i) => validos[i]);
  if (grupo.length === 1) {
    unicos.push(grupo[0]);
    continue;
  }
  const maisNovo = grupo.toSorted((x, y) => (y.atualizado_no_ocm ?? '').localeCompare(x.atualizado_no_ocm ?? ''))[0];
  const quantos = {};
  for (const p of grupo) {
    const deste = Object.groupBy(p.conectores, (c) => `${c.tipo}|${c.kw}`);
    for (const [chave, lista] of Object.entries(deste)) quantos[chave] = Math.max(quantos[chave] ?? 0, lista.length);
  }
  unicos.push({
    ...maisNovo,
    id_externo: grupo.map((p) => p.id_externo).toSorted((x, y) => Number(x) - Number(y))[0],
    bairro: maisNovo.bairro ?? grupo.find((p) => p.bairro)?.bairro ?? null,
    preco_kwh: maisNovo.preco_kwh ?? grupo.find((p) => p.preco_kwh != null)?.preco_kwh ?? null,
    conectores: Object.entries(quantos).flatMap(([chave, n]) => {
      const [tipo, kw] = chave.split('|');
      return Array.from({ length: n }, () => ({ tipo, kw: Number(kw) }));
    }),
    juntou: grupo.map((p) => p.id_externo),
  });
  fundidos += grupo.length - 1;
}
postos.length = 0;
postos.push(...unicos);
postos.sort((x, y) => x.uf.localeCompare(y.uf) || x.cidade.localeCompare(y.cidade) || x.nome.localeCompare(y.nome));

const q = (v) => (v == null ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const sql = `-- Gerado por scripts/importar-ocm.mjs (${modo === '--api' ? 'API do Open Charge Map' : 'exportação do Open Charge Map'}), ${postos.length} postos.
begin;

insert into public.operadora (nome) values
${[...new Set(postos.map((p) => p.operadora))].map((o) => `  (${q(o)})`).join(',\n')}
on conflict (nome) do nothing;

-- O bairro só é trocado quando o OCM traz um: os de Sergipe vieram do Nominatim na primeira importação.
insert into public.posto (fonte, id_externo, nome, endereco, bairro, cidade, uf, latitude, longitude, operadora_id, preco_kwh)
select 'ocm', v.id_externo, v.nome, v.endereco, v.bairro, v.cidade, v.uf, v.latitude, v.longitude, o.id, v.preco_kwh
  from (values
${postos.map((p) => `    (${[p.id_externo, p.nome, p.endereco, p.bairro, p.cidade, p.uf, p.latitude, p.longitude, p.operadora, p.preco_kwh].map(q).join(', ')})`).join(',\n')}
  ) as v(id_externo, nome, endereco, bairro, cidade, uf, latitude, longitude, operadora, preco_kwh)
  join public.operadora o on o.nome = v.operadora
on conflict (fonte, id_externo) do update
   set nome = excluded.nome, endereco = excluded.endereco, bairro = coalesce(excluded.bairro, public.posto.bairro),
       cidade = excluded.cidade, uf = excluded.uf, latitude = excluded.latitude, longitude = excluded.longitude,
       operadora_id = excluded.operadora_id, preco_kwh = excluded.preco_kwh;

insert into public.conector (posto_id, tipo_plugue, potencia_kw)
select p.id, v.tipo::public.tipo_plugue, v.kw
  from (values
${postos.flatMap((p) => p.conectores.map((c) => `    (${q(p.id_externo)}, ${q(c.tipo)}, ${c.kw})`)).join(',\n')}
  ) as v(id_externo, tipo, kw)
  join public.posto p on p.fonte = 'ocm' and p.id_externo = v.id_externo
 where not exists (select 1 from public.conector c where c.posto_id = p.id);

commit;
`;

writeFileSync(join(saida, 'ocm-postos.json'), JSON.stringify(postos, null, 2));
writeFileSync(join(saida, 'importar-ocm.sql'), sql);
const porUf = Object.entries(Object.groupBy(postos, (p) => p.uf))
  .map(([uf, lista]) => [uf, lista.length])
  .sort((x, y) => y[1] - x[1]);
console.log(`${postos.length} postos em ${porUf.length} estados: ${porUf.map(([uf, n]) => `${uf} ${n}`).join(', ')}`);
console.log(
  `Com bairro: ${postos.filter((p) => p.bairro).length}. Com preço: ${postos.filter((p) => p.preco_kwh != null).length}. Cadastros repetidos juntados: ${fundidos}.`,
);
for (const p of postos.filter((x) => x.uf === 'SE'))
  console.log(`  SE · ${p.id_externo} · ${p.nome} · ${p.bairro ?? '-'}, ${p.cidade} · ${p.conectores.map((c) => `${c.tipo} ${c.kw}kW`).join(', ')}`);
if (aproximados.length) console.log(`Na beira do contorno (município mais perto):\n  ${aproximados.join('\n  ')}`);
const resumoFora = Object.entries(Object.groupBy(fora, (f) => f.replace(/^.*?: /, '').replace(/\(.*\)/, '()')));
console.log(`De fora (${fora.length}): ${resumoFora.map(([m, l]) => `${l.length} × ${m}`).join('; ')}`);
for (const f of fora.filter((x) => /nenhum município|posição genérica/.test(x))) console.log(`  ${f}`);
if (postos.length < 10) console.log('Aviso: menos de 10 postos importados.');
