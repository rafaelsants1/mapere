// Sessão do Supabase para o app todo. A tela 34 (Carregando) aparece enquanto ela não volta.
import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { configOk, supabase } from '../lib/supabase';
import { removerOutrasContas } from './cliente';
import { ContextoSessao } from './contextoSessao';

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const cliente = useQueryClient();
  const [sessao, setSessao] = useState<Session | null>(null);
  const [iniciando, setIniciando] = useState(configOk);
  const [recuperando, setRecuperando] = useState(false);

  useEffect(() => {
    if (!configOk) return;
    let ativo = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!ativo) return;
      if (error) console.error('[Mapere] getSession', error);
      setSessao(data.session);
      setIniciando(false);
    });
    // Não chamar o Supabase dentro do callback (trava o cliente): só estado.
    const { data } = supabase.auth.onAuthStateChange((evento, nova) => {
      setSessao(nova);
      if (evento === 'PASSWORD_RECOVERY') setRecuperando(true);
      if (evento === 'USER_UPDATED') setRecuperando(false);
      if (evento === 'SIGNED_OUT') setRecuperando(false);
      // Os dados de quem saiu (ou de outra conta, se alguém entrou por cima) não ficam na memória nem no disco.
      removerOutrasContas(cliente, nova?.user.id ?? null);
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, [cliente]);

  return (
    <ContextoSessao.Provider value={{ sessao, usuarioId: sessao?.user.id ?? null, iniciando, recuperando }}>
      {children}
    </ContextoSessao.Provider>
  );
}
