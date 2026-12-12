// Cache do react-query, guardado no localStorage: o app abre com os últimos dados mesmo sem rede
// (tela 20, "mapa salvo há 12 min"). O SW guarda as respostas das RPCs; aqui fica o estado das telas.
import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { persistQueryClientSave } from '@tanstack/react-query-persist-client';
import { configOk, supabase } from '../lib/supabase';

const DIA = 24 * 60 * 60 * 1000;

export const clienteQuery = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: DIA,
      retry: 1,
      refetchOnWindowFocus: true,
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'online' },
  },
});

const persistidor = createSyncStoragePersister({
  storage: typeof window === 'undefined' ? undefined : window.localStorage,
  key: 'mapere:cache',
  throttleTime: 1000,
});

// Só vão para o disco as consultas marcadas com meta.guardar (dados públicos e os da própria conta).
export const opcoesPersistencia = {
  persister: persistidor,
  maxAge: DIA,
  // Troque a versão quando o formato dos dados mudar: o cache antigo é descartado.
  buster: 'v1',
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { meta?: Record<string, unknown>; state: { status: string } }) =>
      q.state.status === 'success' && q.meta?.guardar === true,
  },
};

/**
 * Tira da memória as consultas de qualquer conta que não seja a atual. O persistidor regrava o disco
 * logo depois, então elas também saem do localStorage.
 */
export function removerOutrasContas(cliente: QueryClient, usuarioId: string | null) {
  cliente.removeQueries({ predicate: (q) => q.queryKey[0] === 'conta' && q.queryKey[1] !== usuarioId });
}

// O cache volta do disco sem saber quem está entrando. Se a aba fechou antes de gravar a saída de alguém,
// os dados dessa conta voltariam junto: confere a sessão, limpa e grava já (o persistidor só passa a
// acompanhar o cache depois deste passo, então a remoção sozinha não chegaria ao disco).
export async function limparDepoisDeRestaurar() {
  if (!configOk) return;
  const { data } = await supabase.auth.getSession();
  removerOutrasContas(clienteQuery, data.session?.user.id ?? null);
  await persistQueryClientSave({ queryClient: clienteQuery, ...opcoesPersistencia });
}
