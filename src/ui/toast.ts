// Contexto do toast (33B, 09B, 10B). O provedor e o desenho ficam em estrutura.tsx.
import { createContext, useContext } from 'react';

export interface DadosToast {
  id: number;
  titulo: string;
  texto?: string;
  tipo?: 'ok' | 'erro';
}

export const ContextoToast = createContext<(t: Omit<DadosToast, 'id'>) => void>(() => {});

export function useToast() {
  return useContext(ContextoToast);
}
