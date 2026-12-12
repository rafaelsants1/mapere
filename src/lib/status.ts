import type { Database } from './database.types';

export type StatusBanco = Database['public']['Enums']['status_posto'];
// "seminfo" não existe no banco: é o status nulo ou vencido (a view posto_com_status zera depois de 24 h).
export type Status = StatusBanco | 'seminfo';

export const STATUS: Record<Status, { nome: string; cor: string; frase: string }> = {
  livre: { nome: 'Livre', cor: 'var(--c-livre)', frase: 'está livre' },
  ocupado: { nome: 'Ocupado', cor: 'var(--c-ocupado)', frase: 'está ocupado' },
  defeito: { nome: 'Com defeito', cor: 'var(--c-defeito)', frase: 'está com defeito' },
  seminfo: { nome: 'Sem informação', cor: 'var(--c-sem-info)', frase: 'está sem informação' },
};

const VALIDADE_MS = 24 * 60 * 60 * 1000;

// Status que a tela mostra: sem status ou confirmado há mais de 24 h vira "Sem informação".
export function statusDe(status: string | null | undefined, confirmadoEm?: string | null, agora = Date.now()): Status {
  if (status !== 'livre' && status !== 'ocupado' && status !== 'defeito') return 'seminfo';
  if (confirmadoEm && agora - new Date(confirmadoEm).getTime() > VALIDADE_MS) return 'seminfo';
  return status;
}

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

// "agora", "há 4 min", "há 2 h", "ontem", "há 3 dias"
export function tempoRelativo(iso: string | null | undefined, agora = Date.now()): string {
  if (!iso) return '';
  const seg = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 1000));
  if (seg < 60) return 'agora';
  const min = Math.round(seg / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.round(h / 24);
  return dias === 1 ? 'ontem' : relativo.format(-dias, 'day');
}

export function horaCurta(iso: string): string {
  return hora.format(new Date(iso));
}

export function confirmacoesTexto(n: number | null | undefined): string {
  const q = n ?? 0;
  return q === 1 ? '1 confirmação' : `${q} confirmações`;
}

// "Confirmado há 4 min · 2 confirmações" / "Sem confirmação recente"
export function linhaConfirmacao(
  status: Status,
  confirmadoEm: string | null | undefined,
  confirmacoes: number | null | undefined,
): string {
  if (status === 'seminfo') {
    return confirmadoEm ? `Última confirmação ${tempoRelativo(confirmadoEm)}` : 'Sem confirmação recente';
  }
  return `Confirmado ${tempoRelativo(confirmadoEm)} · ${confirmacoesTexto(confirmacoes)}`;
}

// "Confirmado há 4 min por 2 pessoas" (folha do mapa, tela 01)
export function confirmadoPor(
  status: Status,
  confirmadoEm: string | null | undefined,
  confirmacoes: number | null | undefined,
): string {
  if (status === 'seminfo') {
    return confirmadoEm ? `Última confirmação ${tempoRelativo(confirmadoEm)}` : 'Sem confirmação recente';
  }
  const n = Math.max(1, confirmacoes ?? 1);
  return `Confirmado ${tempoRelativo(confirmadoEm)} por ${n === 1 ? '1 pessoa' : `${n} pessoas`}`;
}
