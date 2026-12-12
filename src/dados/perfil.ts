// Perfil (09), Editar (31), Privacidade (22) e Contribuições (30): a linha da conta em `usuario`,
// os check-ins e relatos da própria conta e as ações da conta (baixar dados, desativar, excluir).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { StatusBanco } from '../lib/status';
import { BUCKET_FOTOS, urlDaFoto } from './envios';

export interface Perfil {
  nome: string;
  email: string;
  mostrarNome: boolean;
  criadoEm: string;
}

export function usePerfil(usuarioId: string | null) {
  return useQuery({
    queryKey: ['conta', usuarioId, 'perfil'],
    enabled: Boolean(usuarioId),
    meta: { guardar: true },
    queryFn: async (): Promise<Perfil> => {
      const { data, error } = await supabase
        .from('usuario')
        .select('nome, email, mostrar_nome_checkin, criado_em')
        .eq('id', usuarioId!)
        .single();
      if (error) throw error;
      return { nome: data.nome, email: data.email, mostrarNome: data.mostrar_nome_checkin, criadoEm: data.criado_em };
    },
  });
}

/** 31: grava o nome; e-mail novo vai pelo Auth, que manda a confirmação para o endereço novo. */
export function useSalvarPerfil(usuarioId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async ({ nome, email, emailAtual }: { nome: string; email: string; emailAtual: string }) => {
      const r = await supabase.from('usuario').update({ nome }).eq('id', usuarioId);
      if (r.error) throw r.error;
      if (email === emailAtual) return { emailPendente: false };
      const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${location.origin}/perfil` });
      if (error) throw error;
      return { emailPendente: true };
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'perfil'] }),
  });
}

/** 22: "Mostrar meu nome nos check-ins". */
export function useMostrarNome(usuarioId: string) {
  const cliente = useQueryClient();
  const chave = ['conta', usuarioId, 'perfil'];
  return useMutation({
    mutationFn: async (mostrar: boolean) => {
      const { error } = await supabase.from('usuario').update({ mostrar_nome_checkin: mostrar }).eq('id', usuarioId);
      if (error) throw error;
    },
    onMutate: async (mostrar) => {
      await cliente.cancelQueries({ queryKey: chave });
      const antes = cliente.getQueryData<Perfil>(chave);
      if (antes) cliente.setQueryData(chave, { ...antes, mostrarNome: mostrar });
      return { antes };
    },
    onError: (_e, _v, ctx) => cliente.setQueryData(chave, ctx?.antes),
  });
}

// ---------- 09 e 30 · Contribuições ----------
export interface Contribuicao {
  id: string;
  postoId: string;
  postoNome: string;
  status: StatusBanco;
  criadoEm: string;
  comRelato: boolean;
}

export interface Contribuicoes {
  /** primeiro dia do mês, 00:00 no fuso do aparelho, em ISO (o cache vai para o localStorage como JSON) */
  mes: string;
  total: number;
  porStatus: Record<StatusBanco, number>;
  relatos: number;
  recentes: Contribuicao[];
}

// O relato grava o report e logo depois o check-in de defeito (envios.ts): um report no mesmo posto até 2 min
// antes de um check-in de defeito (ou 5 s depois, pela diferença de relógio) marca "com relato".
const JANELA_RELATO_MS = 2 * 60 * 1000;
const FOLGA_RELOGIO_MS = 5_000;

export function useContribuicoes(usuarioId: string | null) {
  return useQuery({
    queryKey: ['conta', usuarioId, 'contribuicoes'],
    enabled: Boolean(usuarioId),
    meta: { guardar: true },
    queryFn: async (): Promise<Contribuicoes> => {
      const mes = new Date();
      mes.setDate(1);
      mes.setHours(0, 0, 0, 0);
      const [doMes, recentes, relatos] = await Promise.all([
        supabase.from('checkin').select('status').eq('usuario_id', usuarioId!).gte('criado_em', mes.toISOString()).limit(5000),
        supabase
          .from('checkin')
          .select('id, posto_id, status, criado_em, posto(nome)')
          .eq('usuario_id', usuarioId!)
          .order('criado_em', { ascending: false })
          .limit(4),
        supabase
          .from('report')
          .select('posto_id, criado_em')
          .eq('usuario_id', usuarioId!)
          .order('criado_em', { ascending: false })
          .limit(200),
      ]);
      if (doMes.error) throw doMes.error;
      if (recentes.error) throw recentes.error;
      if (relatos.error) throw relatos.error;

      const porStatus: Record<StatusBanco, number> = { livre: 0, ocupado: 0, defeito: 0 };
      for (const c of doMes.data as { status: StatusBanco }[]) porStatus[c.status] += 1;
      const listaRelatos = relatos.data.map((r) => ({ postoId: r.posto_id, t: Date.parse(r.criado_em) }));

      return {
        mes: mes.toISOString(),
        total: doMes.data.length,
        porStatus,
        relatos: listaRelatos.filter((r) => r.t >= mes.getTime()).length,
        recentes: recentes.data.map((c) => {
          const t = Date.parse(c.criado_em);
          const embed = c.posto as unknown;
          const posto = (Array.isArray(embed) ? embed[0] : embed) as { nome?: string } | null;
          return {
            id: c.id,
            postoId: c.posto_id,
            postoNome: posto?.nome ?? 'Posto',
            status: c.status,
            criadoEm: c.criado_em,
            comRelato:
              c.status === 'defeito' &&
              listaRelatos.some((r) => r.postoId === c.posto_id && r.t <= t + FOLGA_RELOGIO_MS && r.t >= t - JANELA_RELATO_MS),
          };
        }),
      };
    },
  });
}

// ---------- 22 · Ações da conta ----------
/** "Baixar meus dados": as linhas da própria conta em JSON, baixadas no aparelho (nada sai para terceiros). */
export async function baixarMeusDados(usuarioId: string) {
  const [usuario, veiculo, favoritos, checkins, relatos, alertas, aparelhos] = await Promise.all([
    supabase.from('usuario').select('*').eq('id', usuarioId).maybeSingle(),
    supabase.from('veiculo').select('*, veiculo_plugue(tipo_plugue)').eq('usuario_id', usuarioId),
    supabase.from('favorito').select('*').eq('usuario_id', usuarioId),
    supabase.from('checkin').select('*').eq('usuario_id', usuarioId).order('criado_em'),
    supabase.from('report').select('*').eq('usuario_id', usuarioId).order('criado_em'),
    supabase.from('alerta').select('*').eq('usuario_id', usuarioId).order('criado_em'),
    // As chaves da inscrição de push não entram: só servem para o servidor mandar o aviso.
    supabase.from('push_inscricao').select('user_agent, criado_em').eq('usuario_id', usuarioId),
  ]);
  const erro = [usuario, veiculo, favoritos, checkins, relatos, alertas, aparelhos].find((r) => r.error)?.error;
  if (erro) throw erro;

  const dados = {
    gerado_em: new Date().toISOString(),
    conta: usuario.data,
    veiculo: veiculo.data,
    favoritos: favoritos.data,
    checkins: checkins.data,
    relatos: (relatos.data ?? []).map((r) => ({ ...r, foto_url: r.foto_path ? urlDaFoto(r.foto_path) : null })),
    alertas: alertas.data,
    aparelhos_com_notificacao: aparelhos.data,
    neste_aparelho: 'A posição, o tema e os filtros ficam só neste aparelho e não estão aqui.',
  };
  const arquivo = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mapere-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Desativar: some do app até entrar de novo (a 13 leva para "Reativar conta"). */
export async function desativarConta(usuarioId: string) {
  const { error } = await supabase.from('usuario').update({ desativada_em: new Date().toISOString() }).eq('id', usuarioId);
  if (error) throw error;
  await supabase.auth.signOut();
}

/**
 * Excluir: apaga as fotos da própria pasta em fotos-report (o bucket é público e o report fica, sem dono)
 * e depois a conta no Auth (RPC excluir_minha_conta, que leva usuario, carro, favoritos e alertas em cascata).
 */
export async function excluirConta(usuarioId: string) {
  const pasta = await supabase.storage.from(BUCKET_FOTOS).list(usuarioId, { limit: 1000 });
  if (pasta.error) throw pasta.error;
  const fotos = (pasta.data ?? []).map((f) => `${usuarioId}/${f.name}`);
  if (fotos.length > 0) {
    const r = await supabase.storage.from(BUCKET_FOTOS).remove(fotos);
    if (r.error) throw r.error;
  }
  const { error } = await supabase.rpc('excluir_minha_conta');
  if (error) throw error;
  // A sessão já não vale no servidor; o signOut local limpa o aparelho e o cache da conta.
  await supabase.auth.signOut({ scope: 'local' });
}
