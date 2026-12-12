// Texto e ícone de cada passo da rota do OSRM. Sem dependências: também roda direto no Node (scripts/testar-instrucoes.ts).
export interface PassoOsrm {
  name: string;
  ref?: string;
  distance: number;
  duration: number;
  rotary_name?: string;
  maneuver: { type: string; modifier?: string; exit?: number; location: [number, number] };
}

export type Manobra =
  | 'partida'
  | 'chegada'
  | 'reto'
  | 'esquerda'
  | 'direita'
  | 'leve-esquerda'
  | 'leve-direita'
  | 'acentuada-esquerda'
  | 'acentuada-direita'
  | 'retorno'
  | 'rotatoria';

export interface Passo {
  instrucao: string;
  distanciaM: number;
  duracaoS: number;
  manobra: Manobra;
  local: [number, number];
}

// Nome da via para o texto: `name`; sem ele, `ref`; sem os dois, nenhum trecho de via.
function via(p: PassoOsrm): string {
  const nome = p.name?.trim();
  if (nome) return nome;
  return p.ref?.trim() ?? '';
}

// Instruções de conversão: a mesma frase serve para turn, end of road, continue e tipo desconhecido.
function porModificador(modifier: string | undefined, nome: string): string {
  const base =
    modifier === 'left'
      ? 'Vire à esquerda'
      : modifier === 'right'
        ? 'Vire à direita'
        : modifier === 'slight left'
          ? 'Vire levemente à esquerda'
          : modifier === 'slight right'
            ? 'Vire levemente à direita'
            : modifier === 'sharp left'
              ? 'Vire acentuadamente à esquerda'
              : modifier === 'sharp right'
                ? 'Vire acentuadamente à direita'
                : modifier === 'uturn'
                  ? 'Faça o retorno'
                  : 'Siga em frente';
  return nome ? `${base} na ${nome}` : base;
}

export function instrucao(p: PassoOsrm): string {
  const tipo = p.maneuver.type;
  const nome = via(p);

  if (tipo === 'depart') return nome ? `Siga pela ${nome}` : 'Comece a rota';

  if (tipo === 'arrive') {
    if (p.maneuver.modifier === 'left') return 'O posto fica à esquerda';
    if (p.maneuver.modifier === 'right') return 'O posto fica à direita';
    return 'Você chegou ao posto';
  }

  if (tipo === 'roundabout' || tipo === 'rotary' || tipo === 'roundabout turn') {
    const saida = p.maneuver.exit;
    if (saida === undefined) return 'Entre na rotatória';
    return `Na rotatória, pegue a ${saida}ª saída${nome ? ` para a ${nome}` : ''}`;
  }

  if (tipo === 'exit roundabout' || tipo === 'exit rotary') {
    return nome ? `Saia da rotatória na ${nome}` : 'Saia da rotatória';
  }

  if (tipo === 'new name') return nome ? `Continue na ${nome}` : 'Siga em frente';

  if (tipo === 'fork') {
    const lado = p.maneuver.modifier?.includes('left') ? 'esquerda' : p.maneuver.modifier?.includes('right') ? 'direita' : '';
    const base = lado ? `Mantenha-se à ${lado}` : 'Siga em frente';
    return nome ? `${base} na ${nome}` : base;
  }

  if (tipo === 'merge') return nome ? `Entre na ${nome}` : 'Siga em frente';

  if (tipo === 'on ramp') return nome ? `Pegue o acesso para ${nome}` : 'Pegue o acesso';
  if (tipo === 'off ramp') return nome ? `Pegue a saída para ${nome}` : 'Pegue a saída';

  // turn, end of road, continue e qualquer tipo desconhecido caem na regra do modifier.
  return porModificador(p.maneuver.modifier, nome);
}

export function manobra(p: PassoOsrm): Manobra {
  const tipo = p.maneuver.type;
  if (tipo === 'depart') return 'partida';
  if (tipo === 'arrive') return 'chegada';
  if (
    tipo === 'roundabout' ||
    tipo === 'rotary' ||
    tipo === 'roundabout turn' ||
    tipo === 'exit roundabout' ||
    tipo === 'exit rotary'
  ) {
    return 'rotatoria';
  }

  switch (p.maneuver.modifier) {
    case 'left':
      return 'esquerda';
    case 'right':
      return 'direita';
    case 'slight left':
      return 'leve-esquerda';
    case 'slight right':
      return 'leve-direita';
    case 'sharp left':
      return 'acentuada-esquerda';
    case 'sharp right':
      return 'acentuada-direita';
    case 'uturn':
      return 'retorno';
    default:
      return 'reto';
  }
}

export function passosDaRota(steps: PassoOsrm[]): Passo[] {
  const passos: Passo[] = [];
  for (const p of steps) {
    // Passo de menos de 1 m que só segue em frente (troca de nome da rua) não rende linha na lista.
    // Curva fica sempre, mesmo colada na próxima manobra; partida e chegada também.
    const tipo = p.maneuver.type;
    if (p.distance < 1 && tipo !== 'depart' && tipo !== 'arrive' && manobra(p) === 'reto') continue;
    passos.push({
      instrucao: instrucao(p),
      distanciaM: p.distance,
      duracaoS: p.duration,
      manobra: manobra(p),
      local: [p.maneuver.location[0], p.maneuver.location[1]],
    });
  }
  return passos;
}
