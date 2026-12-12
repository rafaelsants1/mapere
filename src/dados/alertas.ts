// Alertas (tela 08), ajustes de aviso (19), o ponto de não lidos na navegação e o tempo real.
//
// O trigger aplicar_checkin grava o alerta com o mesmo criado_em do check-in que mudou o status.
// Com isso, o histórico do posto (RPC historico_checkins) diz o motivo e quantas pessoas
// confirmaram o mesmo status depois: "Não iniciou a recarga · 2 confirmações".
import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { STATUS, type StatusBanco } from '../lib/status';
import type { Motivo } from '../lib/motivos';
import { useToast } from '../ui/toast';
import { useSessao } from './contextoSessao';

const DIA_MS = 24 * 60 * 60 * 1000;

export interface Alerta {
  id: string;
  postoId: string;
  postoNome: string;
  statusAnterior: StatusBanco | null;
  statusNovo: StatusBanco;
  criadoEm: string;
  lidoEm: string | null;
  /** motivo do check-in que mudou o status (só com defeito) */
  motivo: Motivo | null;
  /** check-ins seguidos com o mesmo status, a partir da mudança; null sem histórico */
  confirmacoes: number | null;
  /** hora do último desses check-ins */
  ultimaEm: string | null;
}

interface CheckinHistorico {
  criado_em: string;
  status: StatusBanco;
  motivo: Motivo | null;
}

// Do check-in da mudança em diante, enquanto o status se repete e sem buraco de 24 h.
function detalhar(criadoEm: string, status: StatusBanco, historico: CheckinHistorico[]) {
  const t0 = Date.parse(criadoEm);
  const seguintes = historico
    .map((c) => ({ ...c, t: Date.parse(c.criado_em) }))
    .filter((c) => c.t >= t0 - 1)
    .sort((a, b) => a.t - b.t);
  if (seguintes.length === 0 || Math.abs(seguintes[0].t - t0) > 1000) return { motivo: null, confirmacoes: null, ultimaEm: null };
  let n = 0;
  let anterior = t0;
  let motivo: Motivo | null = null;
  let ultimaEm = criadoEm;
  for (const c of seguintes) {
    if (c.status !== status || c.t - anterior > DIA_MS) break;
    n += 1;
    motivo ??= c.motivo;
    anterior = c.t;
    ultimaEm = c.criado_em;
  }
  return { motivo: status === 'defeito' ? motivo : null, confirmacoes: n, ultimaEm };
}

// O embed posto(nome) vem como objeto (FK muitos-para-um); os tipos gerados o veem como lista.
function nomeDoPosto(embed: unknown): string {
  const p = (Array.isArray(embed) ? embed[0] : embed) as { nome?: string } | null | undefined;
  return p?.nome ?? 'Posto';
}

export function useAlertas(usuarioId: string | null) {
  return useQuery({
    queryKey: ['conta', usuarioId, 'alertas'],
    enabled: Boolean(usuarioId),
    meta: { guardar: true },
    queryFn: async (): Promise<Alerta[]> => {
      const { data, error } = await supabase
        .from('alerta')
        .select('id, posto_id, status_anterior, status_novo, criado_em, lido_em, posto(nome)')
        .eq('usuario_id', usuarioId!)
        .order('criado_em', { ascending: false })
        .limit(60);
      if (error) throw error;
      const linhas = data ?? [];

      // Histórico de cada posto da lista; se falhar, o alerta sai sem motivo e sem contagem.
      const ids = [...new Set(linhas.map((l) => l.posto_id))];
      const historicos = new Map<string, CheckinHistorico[]>();
      await Promise.all(
        ids.map(async (id) => {
          const r = await supabase.rpc('historico_checkins', { p_posto_id: id, p_limite: 100 }, { get: true });
          if (r.error) console.warn('[Mapere] historico_checkins', r.error);
          else historicos.set(id, (r.data ?? []) as CheckinHistorico[]);
        }),
      );

      return linhas.map((l) => ({
        id: l.id,
        postoId: l.posto_id,
        postoNome: nomeDoPosto(l.posto),
        statusAnterior: l.status_anterior,
        statusNovo: l.status_novo,
        criadoEm: l.criado_em,
        lidoEm: l.lido_em,
        ...detalhar(l.criado_em, l.status_novo, historicos.get(l.posto_id) ?? []),
      }));
    },
  });
}

/** Quantos alertas não lidos: consulta leve, só a contagem, para o ponto da aba Alertas. */
export function useNaoLidos(): number {
  const { usuarioId } = useSessao();
  const consulta = useQuery({
    queryKey: ['conta', usuarioId, 'alertas', 'nao-lidos'],
    enabled: Boolean(usuarioId),
    queryFn: async () => {
      const { count, error } = await supabase
        .from('alerta')
        .select('id', { count: 'exact', head: true })
        .eq('usuario_id', usuarioId!)
        .is('lido_em', null);
      if (error) throw error;
      return count ?? 0;
    },
  });
  return usuarioId ? (consulta.data ?? 0) : 0;
}

/** Marca todos os não lidos da conta como lidos (ao abrir a 08). */
export function useMarcarLidos(usuarioId: string | null) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!usuarioId) return;
      const { error } = await supabase
        .from('alerta')
        .update({ lido_em: new Date().toISOString() })
        .eq('usuario_id', usuarioId)
        .is('lido_em', null);
      if (error) throw error;
    },
    onSuccess: () => {
      cliente.setQueryData(['conta', usuarioId, 'alertas', 'nao-lidos'], 0);
      // A lista traz o lido_em novo; a 08 segue destacando os desta visita (lido há menos de 5 s da abertura).
      void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'alertas'], exact: true });
    },
  });
}

// ---------- 19 · Avisar quando o posto… ----------
export interface AjustesAviso {
  avisar_livre: boolean;
  avisar_ocupado: boolean;
  avisar_defeito: boolean;
}

export function useAjustesAviso(usuarioId: string) {
  const cliente = useQueryClient();
  const chave = ['conta', usuarioId, 'ajustes-aviso'];
  const consulta = useQuery({
    queryKey: chave,
    meta: { guardar: true },
    queryFn: async (): Promise<AjustesAviso> => {
      const { data, error } = await supabase
        .from('usuario')
        .select('avisar_livre, avisar_ocupado, avisar_defeito')
        .eq('id', usuarioId)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const mudar = useMutation({
    mutationFn: async (parte: Partial<AjustesAviso>) => {
      const { error } = await supabase.from('usuario').update(parte).eq('id', usuarioId);
      if (error) throw error;
    },
    onMutate: async (parte) => {
      await cliente.cancelQueries({ queryKey: chave });
      const antes = cliente.getQueryData<AjustesAviso>(chave);
      if (antes) cliente.setQueryData(chave, { ...antes, ...parte });
      return { antes };
    },
    onError: (_e, _v, ctx) => cliente.setQueryData(chave, ctx?.antes),
  });
  return { ajustes: consulta.data, carregando: consulta.isPending, erro: consulta.isError, mudar };
}

// ---------- Tempo real ----------
/** Montado no App: mudança de posto atualiza mapa, detalhe e favoritos; alerta novo atualiza a 08 e avisa. */
export function useTempoReal(usuarioId: string | null) {
  const cliente = useQueryClient();
  const toast = useToast();
  useEffect(() => {
    // Nome único por montagem: o cliente devolve o canal de mesmo nome enquanto ele ainda está saindo
    // (StrictMode monta duas vezes; sair e entrar de novo também), e o .on() não pega mais.
    const canal = supabase
      .channel(`mapere-tempo-real-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'posto' }, (mudanca) => {
        const id = (mudanca.new as { id?: string }).id;
        void cliente.invalidateQueries({ queryKey: ['postos'] });
        if (id) void cliente.invalidateQueries({ queryKey: ['posto', id] });
        if (usuarioId) void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'favoritos'] });
      });
    if (usuarioId) {
      canal.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'alerta', filter: `usuario_id=eq.${usuarioId}` },
        (mudanca) => {
          void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'alertas'] });
          if (mudanca.eventType !== 'INSERT') return;
          const novo = mudanca.new as { posto_id: string; status_novo: StatusBanco };
          void supabase
            .from('posto')
            .select('nome')
            .eq('id', novo.posto_id)
            .maybeSingle()
            .then(({ data }) =>
              toast({ titulo: `${data?.nome ?? 'Um favorito'} ${STATUS[novo.status_novo].frase}`, texto: 'Veja em Alertas.' }),
            );
        },
      );
    }
    canal.subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [usuarioId, cliente, toast]);
}
