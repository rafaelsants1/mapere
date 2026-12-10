import type { TipoPlugue } from './tipos';

// Rótulos de tela do enum tipo_plugue.
export const rotuloPlugue: Record<TipoPlugue, string> = {
  tipo_1: 'Tipo 1',
  tipo_2: 'Tipo 2',
  ccs1: 'CCS1',
  ccs2: 'CCS2',
  chademo: 'CHAdeMO',
  gbt: 'GB/T',
};

// Recarga rápida (DC) antes da tomada (AC), para ler "CCS2 e Tipo 2".
const ordem: TipoPlugue[] = ['ccs2', 'ccs1', 'chademo', 'gbt', 'tipo_2', 'tipo_1'];

export function ordenarPlugues(tipos: TipoPlugue[]): TipoPlugue[] {
  return [...tipos].sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
}

const lista = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });

// ['tipo_2', 'ccs2'] -> "CCS2 e Tipo 2"
export function juntarPlugues(tipos: TipoPlugue[]): string {
  if (tipos.length === 0) return 'sem conectores';
  return lista.format(ordenarPlugues(tipos).map((t) => rotuloPlugue[t]));
}

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function formatarKw(valor: number): string {
  return `${numero.format(Number(valor))} kW`;
}
