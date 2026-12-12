// Testa o texto das instruções e o filtro dos passos com o exemplo real do OSRM e casos sintéticos.
// Roda direto: node scripts/testar-instrucoes.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { instrucao, manobra, passosDaRota, type PassoOsrm } from '../src/lib/instrucoesRota.ts';

let verificacoes = 0;
function igual<T>(recebido: T, esperado: T) {
  assert.deepEqual(recebido, esperado);
  verificacoes++;
}

function passo(
  type: string,
  opts: {
    name?: string;
    ref?: string;
    modifier?: string;
    exit?: number;
    distance?: number;
    duration?: number;
    location?: [number, number];
  } = {},
): PassoOsrm {
  return {
    name: opts.name ?? '',
    ref: opts.ref,
    distance: opts.distance ?? 10,
    duration: opts.duration ?? 5,
    maneuver: {
      type,
      modifier: opts.modifier,
      exit: opts.exit,
      location: opts.location ?? [-37.073, -10.947],
    },
  };
}

// ---------- exemplo real: rota de carro no OSRM (9 passos) ----------
const caminhoExemplo = process.env.EXEMPLO_OSRM ?? new URL('./osrm-exemplo.json', import.meta.url);
const exemplo = JSON.parse(readFileSync(caminhoExemplo, 'utf8'));
const passosExemplo = passosDaRota(exemplo.routes[0].legs[0].steps);

igual(passosExemplo.length, 9);
igual(passosExemplo[0].instrucao, 'Comece a rota');
igual(passosExemplo[0].manobra, 'partida');
igual(passosExemplo[1].instrucao, 'Vire levemente à esquerda');
igual(passosExemplo[2].instrucao, 'Continue na Avenida Adélia Franco');
igual(passosExemplo[3].instrucao, 'Vire à direita na Avenida Deputado Sílvio Teixeira');
igual(passosExemplo[5].instrucao, 'Na rotatória, pegue a 1ª saída');
igual(passosExemplo[6].instrucao, 'Saia da rotatória');
igual(passosExemplo[8].instrucao, 'O posto fica à direita');
igual(passosExemplo[8].manobra, 'chegada');
assert.match(passosExemplo[8].instrucao, /^(Você chegou|O posto fica)/);
verificacoes++;

// ---------- partida e chegada ----------
igual(instrucao(passo('depart', { name: 'Avenida Beira Mar' })), 'Siga pela Avenida Beira Mar');
igual(instrucao(passo('depart', { name: '  ' })), 'Comece a rota');
igual(instrucao(passo('arrive')), 'Você chegou ao posto');
igual(instrucao(passo('arrive', { modifier: 'left' })), 'O posto fica à esquerda');
igual(instrucao(passo('arrive', { modifier: 'right' })), 'O posto fica à direita');
igual(manobra(passo('arrive')), 'chegada');

// ---------- conversões (turn, end of road, continue) ----------
igual(instrucao(passo('turn', { modifier: 'left', name: 'Rua da Frente' })), 'Vire à esquerda na Rua da Frente');
igual(instrucao(passo('turn', { modifier: 'right' })), 'Vire à direita');
igual(instrucao(passo('turn', { modifier: 'slight right' })), 'Vire levemente à direita');
igual(instrucao(passo('turn', { modifier: 'sharp left', name: 'Rua A' })), 'Vire acentuadamente à esquerda na Rua A');
igual(instrucao(passo('turn', { modifier: 'uturn', name: 'Rua B' })), 'Faça o retorno na Rua B');
igual(instrucao(passo('turn', { modifier: 'straight', name: 'Rua C' })), 'Siga em frente na Rua C');
igual(instrucao(passo('turn', { name: 'Rua C' })), 'Siga em frente na Rua C');
igual(instrucao(passo('end of road', { modifier: 'right', name: 'Rua D' })), 'Vire à direita na Rua D');
igual(instrucao(passo('continue', { modifier: 'slight left', name: 'Rua E' })), 'Vire levemente à esquerda na Rua E');

// ---------- new name, fork, merge ----------
igual(instrucao(passo('new name', { name: 'Avenida Adélia Franco' })), 'Continue na Avenida Adélia Franco');
igual(instrucao(passo('new name')), 'Siga em frente');
igual(instrucao(passo('fork', { modifier: 'left', name: 'Rua F' })), 'Mantenha-se à esquerda na Rua F');
igual(instrucao(passo('fork', { modifier: 'slight right' })), 'Mantenha-se à direita');
igual(instrucao(passo('merge', { name: 'Rua G' })), 'Entre na Rua G');
igual(instrucao(passo('merge')), 'Siga em frente');

// ---------- acessos e saídas ----------
igual(instrucao(passo('on ramp', { name: 'Avenida H' })), 'Pegue o acesso para Avenida H');
igual(instrucao(passo('on ramp')), 'Pegue o acesso');
igual(instrucao(passo('off ramp', { name: 'Rua I' })), 'Pegue a saída para Rua I');
igual(instrucao(passo('off ramp')), 'Pegue a saída');

// ---------- rotatórias ----------
igual(instrucao(passo('roundabout', { exit: 2, name: 'Rua J' })), 'Na rotatória, pegue a 2ª saída para a Rua J');
igual(instrucao(passo('roundabout', { exit: 2 })), 'Na rotatória, pegue a 2ª saída');
igual(instrucao(passo('rotary', { exit: 1 })), 'Na rotatória, pegue a 1ª saída');
igual(instrucao(passo('roundabout turn')), 'Entre na rotatória');
igual(instrucao(passo('exit roundabout', { name: 'Rua K' })), 'Saia da rotatória na Rua K');
igual(instrucao(passo('exit rotary')), 'Saia da rotatória');
igual(manobra(passo('roundabout', { exit: 2 })), 'rotatoria');
igual(manobra(passo('exit rotary')), 'rotatoria');

// ---------- via pelo ref e sem via ----------
igual(instrucao(passo('turn', { modifier: 'left', ref: 'SE-100' })), 'Vire à esquerda na SE-100');
igual(instrucao(passo('depart', { ref: 'SE-100' })), 'Siga pela SE-100');
igual(instrucao(passo('turn', { modifier: 'right', name: '', ref: '' })), 'Vire à direita');

// ---------- tipo desconhecido cai na regra do modifier ----------
igual(instrucao(passo('tipo estranho', { modifier: 'sharp right', name: 'Rua L' })), 'Vire acentuadamente à direita na Rua L');
igual(instrucao(passo('tipo estranho', { modifier: 'uturn' })), 'Faça o retorno');
igual(instrucao(passo('tipo estranho')), 'Siga em frente');

// ---------- manobra como ícone ----------
igual(manobra(passo('depart')), 'partida');
igual(manobra(passo('turn', { modifier: 'left' })), 'esquerda');
igual(manobra(passo('turn', { modifier: 'right' })), 'direita');
igual(manobra(passo('turn', { modifier: 'slight left' })), 'leve-esquerda');
igual(manobra(passo('turn', { modifier: 'slight right' })), 'leve-direita');
igual(manobra(passo('turn', { modifier: 'sharp left' })), 'acentuada-esquerda');
igual(manobra(passo('turn', { modifier: 'sharp right' })), 'acentuada-direita');
igual(manobra(passo('turn', { modifier: 'uturn' })), 'retorno');
igual(manobra(passo('turn', { modifier: 'straight' })), 'reto');
igual(manobra(passo('turn')), 'reto');

// ---------- filtro de passos e dados copiados ----------
// Passo de menos de 1 m só sai quando segue reto; curva colada na próxima manobra fica.
const filtrados = passosDaRota([
  passo('turn', { modifier: 'left', distance: 0.5 }),
  passo('new name', { modifier: 'straight', distance: 0.4 }),
  passo('continue', { distance: 0.2 }),
  passo('turn', { modifier: 'right', distance: 1 }),
  passo('depart', { distance: 0 }),
  passo('arrive', { distance: 0, location: [-37.1, -10.9] }),
]);
igual(filtrados.length, 4);
igual(filtrados[0].manobra, 'esquerda');
igual(filtrados[0].distanciaM, 0.5);
igual(filtrados[1].distanciaM, 1);
igual(filtrados[2].manobra, 'partida');
igual(filtrados[3].manobra, 'chegada');
igual(filtrados[3].local, [-37.1, -10.9]);
igual(filtrados[3].duracaoS, 5);

console.log(`OK: ${verificacoes} verificações passaram`);
