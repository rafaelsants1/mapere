// Testa a geometria da navegação: comprimento da linha, rumo, ponto a uma distância, encaixe da posição
// na rota (com a dica do progresso, para não voltar a um trecho já feito), trecho restante e próxima manobra.
// Roda direto: node scripts/testar-navegacao.ts
import assert from 'node:assert/strict';
import {
  distanciaNav,
  encaixar,
  marcosDosPassos,
  metros,
  pontoEm,
  prepararLinha,
  proximaManobra,
  rumo,
  rumoEm,
  trecho,
  type Coord,
} from '../src/lib/navegacao.ts';

let verificacoes = 0;
function perto(recebido: number, esperado: number, tolerancia: number, nome: string) {
  assert.ok(Math.abs(recebido - esperado) <= tolerancia, `${nome}: ${recebido} (esperado ${esperado} ± ${tolerancia})`);
  verificacoes++;
}
function igual<T>(recebido: T, esperado: T) {
  assert.deepEqual(recebido, esperado);
  verificacoes++;
}

// 0,009° de latitude = 1.000,75 m na esfera de 6.371 km (a mesma do geo.ts).
const SUL: Coord = [-37.06, -10.95];
const NORTE: Coord = [-37.06, -10.941];
const reta = prepararLinha([SUL, NORTE]);
perto(reta.total, 1000.75, 0.1, 'comprimento da reta');
perto(metros(SUL, NORTE), reta.total, 0.01, 'metros igual ao total');

perto(rumo(SUL, NORTE), 0, 0.5, 'rumo norte');
perto(rumo(NORTE, SUL), 180, 0.5, 'rumo sul');
perto(rumo(SUL, [-37.05, -10.95]), 90, 0.5, 'rumo leste');
perto(rumo(SUL, [-37.07, -10.95]), 270, 0.5, 'rumo oeste');

const meio = pontoEm(reta, reta.total / 2);
perto(meio[1], -10.9455, 0.00001, 'ponto no meio (lat)');
perto(pontoEm(reta, -50)[1], SUL[1], 1e-9, 'antes do início fica no início');
perto(pontoEm(reta, reta.total + 50)[1], NORTE[1], 1e-9, 'depois do fim fica no fim');

// 20 m a leste do meio: encaixa no meio, a 20 m da linha.
const lesteDoMeio: Coord = [meio[0] + 20 / (111_320 * Math.cos((meio[1] * Math.PI) / 180)), meio[1]];
const e1 = encaixar(reta, lesteDoMeio);
perto(e1.foraM, 20, 0.5, 'distância até a linha');
perto(e1.percorridoM, reta.total / 2, 1, 'progresso no meio');
perto(e1.ponto[0], meio[0], 1e-6, 'ponto encaixado na linha');

// Em L: 500 m para o norte, depois 500 m para o leste.
const CANTO: Coord = [-37.06, -10.9455];
const LESTE: Coord = [-37.06 + 500 / (111_320 * Math.cos((10.9455 * Math.PI) / 180)), -10.9455];
const ele = prepararLinha([SUL, CANTO, LESTE]);
perto(rumoEm(ele, 100), 0, 1, 'rumo no primeiro trecho');
perto(rumoEm(ele, 700), 90, 1, 'rumo no segundo trecho');
perto(rumoEm(ele, ele.total), 90, 1, 'rumo no fim usa o último trecho');

const resto = trecho(ele, 250);
perto(resto[0][1], pontoEm(ele, 250)[1], 1e-9, 'trecho começa no ponto pedido');
igual(resto[resto.length - 1], LESTE);
perto(prepararLinha(resto).total, ele.total - 250, 1, 'trecho tem o comprimento restante');
igual(trecho(ele, ele.total + 10).length, 2);

// Ida e volta pela mesma rua (retorno): sem dica, encaixa na ida; com o progresso já na volta, fica na volta.
const ALTO: Coord = [-37.06, -10.9473];
const volta = prepararLinha([SUL, ALTO, [-37.06001, -10.95]]);
const aCem: Coord = pontoEm(volta, 100);
igual(encaixar(volta, aCem).segmento, 0);
const naVolta = encaixar(volta, aCem, 450);
igual(naVolta.segmento, 1);
perto(naVolta.percorridoM, volta.total - 100, 3, 'progresso na volta');
// Longe da rota pela dica (desvio de verdade): vale o mais perto de todos.
igual(encaixar(volta, [-37.05, -10.949], 450).segmento >= 0, true);

// Avenida de mão dupla com retorno a 150 m: a pista de volta corre 15 m ao lado da de ida. Subindo, a 100 m,
// o GPS puxa 9 m para o lado da volta (fica a 6 m dela): o encaixe continua na ida, sem pular o retorno.
const kxAv = 111_320 * Math.cos((10.95 * Math.PI) / 180);
const IDA_FIM: Coord = [-37.06, -10.95 + 150 / 110_574];
const VOLTA_INI: Coord = [-37.06 + 15 / kxAv, -10.95 + 150 / 110_574];
const avenida = prepararLinha([SUL, IDA_FIM, VOLTA_INI, [-37.06 + 15 / kxAv, -10.95]]);
const puxado: Coord = [-37.06 + 9 / kxAv, -10.95 + 100 / 110_574];
const naIda = encaixar(avenida, puxado, 85);
igual(naIda.segmento, 0);
perto(naIda.percorridoM, 100, 2, 'progresso segue na ida');
// Sem dica, no começo da navegação, vale o mesmo: o progresso parte do zero.
igual(encaixar(avenida, puxado, 0).segmento, 0);
// Já na volta (dica depois do retorno), a mesma posição fica na volta.
igual(encaixar(avenida, puxado, 190).segmento, 2);

// Marcos: onde começa cada passo, somando as distâncias dos anteriores.
const marcos = marcosDosPassos([{ distanciaM: 100 }, { distanciaM: 200 }, { distanciaM: 50 }, { distanciaM: 0 }]);
igual(marcos, [0, 100, 300, 350]);
igual(proximaManobra(marcos, 0), 1);
igual(proximaManobra(marcos, 150), 2);
igual(proximaManobra(marcos, 290), 2);
igual(proximaManobra(marcos, 299), 3); // a 1 m da manobra já conta como feita
igual(proximaManobra(marcos, 400), null);

// Distância na faixa: de 10 em 10 m até 100, de 50 em 50 até 1 km, depois em km.
igual(distanciaNav(7), '10 m');
igual(distanciaNav(84), '80 m');
igual(distanciaNav(130), '150 m');
igual(distanciaNav(980), '1 km');
igual(distanciaNav(2340), '2,3 km');

console.log(`OK, ${verificacoes} verificações`);
