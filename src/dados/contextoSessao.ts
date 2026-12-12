// Contexto da sessão e o "explorar sem cadastro". O provedor fica em sessao.tsx.
import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';

export interface EstadoSessao {
  sessao: Session | null;
  usuarioId: string | null;
  iniciando: boolean;
  /** veio do link de "Esqueci minha senha": a tela Criar senha nova assume */
  recuperando: boolean;
}

export const ContextoSessao = createContext<EstadoSessao>({ sessao: null, usuarioId: null, iniciando: true, recuperando: false });

export function useSessao() {
  return useContext(ContextoSessao);
}

// Quem escolheu "Explorar mapa sem cadastro" não volta para as Boas-vindas a cada abertura.
const CHAVE_EXPLORAR = 'mapere:explorar';
export function marcarExplorando() {
  localStorage.setItem(CHAVE_EXPLORAR, '1');
}
export function estaExplorando() {
  return localStorage.getItem(CHAVE_EXPLORAR) === '1';
}
