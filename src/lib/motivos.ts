// Motivos de problema (enum motivo_report): nomes das telas 05 e 16 e os curtos dos chips da 28.
import type { Database } from './database.types';

export type Motivo = Database['public']['Enums']['motivo_report'];

export const MOTIVOS: Record<Motivo, { nome: string; curto: string; detalhe: string }> = {
  carregador_nao_liga: { nome: 'Carregador não liga', curto: 'Não liga', detalhe: 'Tela apagada ou sem resposta' },
  nao_iniciou_recarga: {
    nome: 'Não iniciou a recarga',
    curto: 'Não iniciou a recarga',
    detalhe: 'Falha no app, na rede ou no pagamento',
  },
  conector_danificado: {
    nome: 'Conector ou cabo danificado',
    curto: 'Cabo danificado',
    detalhe: 'Plugue, cabo ou trava com problema',
  },
  posto_fechado: {
    nome: 'Posto fechado ou acesso bloqueado',
    curto: 'Acesso bloqueado',
    detalhe: 'Portão fechado, vaga ocupada ou fora do horário',
  },
  outro: { nome: 'Outro problema', curto: 'Outro', detalhe: 'Descrito por quem relatou' },
};

export const ORDEM_MOTIVOS: Motivo[] = [
  'carregador_nao_liga',
  'nao_iniciou_recarga',
  'conector_danificado',
  'posto_fechado',
  'outro',
];

// Chips do check-in com defeito (28): o "outro" fica só no relato, que tem campo de texto.
export const MOTIVOS_DO_CHECKIN: Motivo[] = [
  'carregador_nao_liga',
  'nao_iniciou_recarga',
  'conector_danificado',
  'posto_fechado',
];
