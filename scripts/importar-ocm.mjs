// Importação dos postos do Open Charge Map (plano, Fase 0, item 5). Gera o SQL; quem grava é o execute_sql.
//
//   node scripts/importar-ocm.mjs --api <pasta-de-saida>               (chave em OCM_KEY, variável de usuário)
//   node scripts/importar-ocm.mjs --exportacao <data> <pasta-de-saida> (cópia de github.com/openchargemap/ocm-export:
//                                                                       a pasta data, com BR/ e referencedata.json)
//
// Fica com os postos em Sergipe que estão funcionando e têm algum plugue que o app conhece. Escreve na saída:
// - ocm-postos.json: o que vai para o banco, para conferir antes;
// - importar-ocm.sql: upsert de operadora e posto (fonte 'ocm', chave id_externo) e os conectores dos postos que
//   ainda não têm nenhum (rodar de novo não apaga o status que os check-ins deram a cada conector).
// Os 4 postos fictícios não saem por aqui: com poucos postos reais, a decisão é do Rafael (ponto de controle do plano).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ARACAJU = { lat: -10.95, lng: -37.07 };
// Retângulo em volta de Sergipe só para não perguntar ao Nominatim por todo o Brasil; quem decide o estado é a
// posição (há cadastros com a cidade errada: um "Aracaju" fica em Arapiraca e um "RioMar" no Ceará).
const SERGIPE = { latMin: -11.6, latMax: -9.45, lngMin: -38.3, lngMax: -36.35 };
const SEM_OPERADORA = 'Operadora não informada';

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
  const r = await fetch(`https://api.openchargemap.io/v3/${caminho}`, {
    headers: { 'X-API-Key': chave, 'User-Agent': 'mapere-importador/1.0' },
  });
  if (!r.ok) throw new Error(`OCM ${caminho}: HTTP ${r.status}`);
  return r.json();
}

let ref;
let pois;
if (modo === '--api') {
  ref = await ocm('referencedata/');
  pois = await ocm(
    'poi/?countrycode=BR&latitude=-10.6&longitude=-37.4&distance=150&distanceunit=km&maxresults=1000&compact=true&verbose=false',
  );
  writeFileSync(join(saida, 'ocm-bruto.json'), JSON.stringify(pois));
} else {
  const dados = resto[0];
  ref = JSON.parse(readFileSync(join(dados, 'referencedata.json'), 'utf8'));
  pois = readdirSync(join(dados, 'BR')).map((f) => JSON.parse(readFileSync(join(dados, 'BR', f), 'utf8')));
}

const porId = (lista) => Object.fromEntries(lista.map((x) => [x.ID, x]));
const tipos = porId(ref.ConnectionTypes);
const operadoras = porId(ref.Operators);
const situacoes = porId(ref.StatusTypes);

const rad = (g) => (g * Math.PI) / 180;
const km = (a, b) =>
  2 *
  6371 *
  Math.asin(
    Math.sqrt(
      Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2,
    ),
  );

const limpo = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** "BR Super Carga - Pisolar Tancredo Neves - 60kW - Aracaju" → "BR Super Carga - Pisolar Tancredo Neves". */
function nomeDe(titulo, cidade) {
  const partes = limpo(titulo)
    .split(' - ')
    .filter((p) => !/^\d+([.,]\d+)?\s*kw$/i.test(p) && p.toLowerCase() !== cidade.toLowerCase());
  return (partes.join(' - ') || limpo(titulo)).slice(0, 120);
}

/** O maior "R$ x/kWh" do texto (o horário mais caro); "Gratis" é zero; sem preço por kWh, nulo. */
function precoDe(custo) {
  const t = limpo(custo);
  if (/^gr[aá]tis|^free/i.test(t)) return 0;
  const valores = [...t.matchAll(/(\d+[.,]\d{1,2})\s*\/\s*kwh/gi)].map((m) => Number(m[1].replace(',', '.')));
  return valores.length ? Math.max(...valores) : null;
}

const cacheLugar = join(saida, 'lugares-nominatim.json');
const lugaresGuardados = existsSync(cacheLugar) ? JSON.parse(readFileSync(cacheLugar, 'utf8')) : {};

/** Estado, cidade e bairro da posição, pelo Nominatim (OpenStreetMap): um pedido por segundo, com a resposta guardada. */
async function lugarDaPosicao(lat, lng) {
  const chave = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  if (chave in lugaresGuardados) return lugaresGuardados[chave];
  await new Promise((r) => setTimeout(r, 1100));
  const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&lat=${lat}&lon=${lng}`, {
    headers: { 'User-Agent': 'mapere-importador/1.0', 'Accept-Language': 'pt-BR' },
  });
  if (!r.ok) throw new Error(`Nominatim: HTTP ${r.status}`);
  const a = (await r.json()).address ?? {};
  const lugar = {
    uf: (a['ISO3166-2-lvl4'] ?? '').replace(/^BR-/, '') || null,
    cidade: a.city ?? a.town ?? a.municipality ?? a.village ?? null,
    bairro: a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? null,
  };
  lugaresGuardados[chave] = lugar;
  writeFileSync(cacheLugar, JSON.stringify(lugaresGuardados, null, 2));
  return lugar;
}

const fora = [];
const postos = [];
for (const p of pois) {
  const a = p.AddressInfo ?? {};
  const lat = Number(a.Latitude);
  const lng = Number(a.Longitude);
  const motivo = (m) => fora.push(`${p.ID} ${limpo(a.Title)}: ${m}`);
  if (!(lat >= SERGIPE.latMin && lat <= SERGIPE.latMax && lng >= SERGIPE.lngMin && lng <= SERGIPE.lngMax)) continue;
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
  const lugar = await lugarDaPosicao(lat, lng);
  if (lugar.uf !== 'SE') {
    motivo(`a posição fica em ${lugar.cidade ?? '?'}/${lugar.uf ?? '?'}, fora de Sergipe`);
    continue;
  }
  const cidade = lugar.cidade ?? limpo(a.Town);
  // "Av. Delmiro Gouveia, 400 - Coroa do Meio": o que vem depois do traço é o bairro.
  let endereco = limpo(a.AddressLine1);
  let bairro = limpo(a.AddressLine2) || null;
  const traco = endereco.split(' - ');
  if (traco.length === 2 && !/\d{5}-?\d{3}|\bSE\b/.test(traco[1])) {
    endereco = traco[0];
    bairro ??= traco[1];
  }
  // O bairro igual à cidade (Canindé de São Francisco) não ajuda a busca.
  bairro ??= lugar.bairro && lugar.bairro !== cidade ? lugar.bairro : null;
  const operadora = operadoras[p.OperatorID];
  postos.push({
    id_externo: String(p.ID),
    nome: nomeDe(a.Title, cidade),
    endereco: (endereco || cidade).slice(0, 200),
    bairro,
    cidade,
    uf: 'SE',
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    operadora: operadora && !operadora.Title.startsWith('(') ? limpo(operadora.Title).slice(0, 120) : SEM_OPERADORA,
    preco_kwh: precoDe(p.UsageCost),
    conectores,
    km_de_aracaju: Math.round(km(ARACAJU, { lat, lng }) * 10) / 10,
    atualizado_no_ocm: p.DateLastStatusUpdate ?? p.DateLastVerified ?? null,
  });
}
postos.sort((x, y) => x.km_de_aracaju - y.km_de_aracaju);

const q = (v) => (v == null ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const sql = `-- Gerado por scripts/importar-ocm.mjs (${modo === '--api' ? 'API do Open Charge Map' : 'exportação do Open Charge Map'}), ${postos.length} postos.
begin;

insert into public.operadora (nome) values
${[...new Set(postos.map((p) => p.operadora))].map((o) => `  (${q(o)})`).join(',\n')}
on conflict (nome) do nothing;

insert into public.posto (fonte, id_externo, nome, endereco, bairro, cidade, uf, latitude, longitude, operadora_id, preco_kwh)
select 'ocm', v.id_externo, v.nome, v.endereco, v.bairro, v.cidade, v.uf, v.latitude, v.longitude, o.id, v.preco_kwh
  from (values
${postos.map((p) => `    (${[p.id_externo, p.nome, p.endereco, p.bairro, p.cidade, p.uf, p.latitude, p.longitude, p.operadora, p.preco_kwh].map(q).join(', ')})`).join(',\n')}
  ) as v(id_externo, nome, endereco, bairro, cidade, uf, latitude, longitude, operadora, preco_kwh)
  join public.operadora o on o.nome = v.operadora
on conflict (fonte, id_externo) do update
   set nome = excluded.nome, endereco = excluded.endereco, bairro = excluded.bairro, cidade = excluded.cidade,
       uf = excluded.uf, latitude = excluded.latitude, longitude = excluded.longitude,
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
console.log(`${postos.length} postos em Sergipe (${postos.filter((p) => p.km_de_aracaju <= 25).length} a até 25 km de Aracaju)`);
for (const p of postos)
  console.log(
    `  ${p.id_externo} · ${p.nome} · ${p.bairro ?? '-'}, ${p.cidade} · ${p.operadora} · ${p.conectores.map((c) => `${c.tipo} ${c.kw}kW`).join(', ')} · R$/kWh ${p.preco_kwh ?? '-'} · ${p.km_de_aracaju} km`,
  );
if (fora.length) console.log(`De fora:\n  ${fora.join('\n  ')}`);
if (postos.length < 10) console.log('PONTO DE CONTROLE: menos de 10 postos. Não apague os fictícios sem falar com o Rafael.');
