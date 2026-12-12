// Dados do detalhe do posto (telas 02, 16, 27): posto, conectores, relatos e favorito.
import { useEffect } from 'react';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { statusDe, type Status, type StatusBanco } from '../lib/status';
import type { Motivo } from '../lib/motivos';
import type { TipoPlugue } from '../lib/tipos';
import { distanciaM, formatarDistancia, type Ponto } from '../lib/geo';

export interface Conector {
  tipo: TipoPlugue;
  potenciaKw: number;
  status: StatusBanco | null;
}

export interface DetalhePosto {
  id: string;
  nome: string;
  endereco: string;
  bairro: string;
  cidade: string;
  uf: string;
  operadora: string;
  lat: number;
  lng: number;
  precoKwh: number | null;
  status: Status;
  /** o último status confirmado, mesmo vencido (para a 27: "a última confirmação dizia Livre") */
  ultimoStatus: StatusBanco | null;
  confirmadoEm: string | null;
  confirmacoes: number;
  plugues: TipoPlugue[];
  conectores: Conector[];
}

/** Endereço curto do subtítulo (03, 05): "Posto Via Expressa · Av. Beira Mar, Aracaju". */
export function linhaDoPosto(p: DetalhePosto) {
  return [p.nome, [p.endereco, p.cidade].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
}

function consultaPosto(id: string) {
  return queryOptions({
    queryKey: ['posto', id],
    meta: { guardar: true },
    refetchInterval: 60_000,
    queryFn: async (): Promise<DetalhePosto | null> => {
      const [vista, bruto, conectores] = await Promise.all([
        supabase.from('posto_com_status').select('*').eq('id', id).maybeSingle(),
        supabase.from('posto').select('status_atual').eq('id', id).maybeSingle(),
        supabase.from('conector').select('tipo_plugue, potencia_kw, status').eq('posto_id', id),
      ]);
      if (vista.error) throw vista.error;
      if (conectores.error) throw conectores.error;
      const v = vista.data;
      if (!v || !v.id) return null;
      return {
        id: v.id,
        nome: v.nome ?? 'Posto',
        endereco: v.endereco ?? '',
        bairro: v.bairro ?? '',
        cidade: v.cidade ?? '',
        uf: v.uf ?? '',
        operadora: v.operadora ?? '',
        lat: v.latitude ?? 0,
        lng: v.longitude ?? 0,
        precoKwh: v.preco_kwh,
        status: statusDe(v.status, v.status_confirmado_em),
        ultimoStatus: bruto.data?.status_atual ?? null,
        confirmadoEm: v.status_confirmado_em,
        confirmacoes: v.confirmacoes ?? 0,
        plugues: v.plugues ?? [],
        conectores: (conectores.data ?? []).map((c) => ({
          tipo: c.tipo_plugue,
          potenciaKw: Number(c.potencia_kw),
          status: c.status,
        })),
      };
    },
  });
}

export function usePosto(id: string) {
  return useQuery(consultaPosto(id));
}

/** Busca o detalhe antes de abrir: a tela do posto já entra pronta na transição. */
export function usePreCarregarPosto(id: string | null) {
  const cliente = useQueryClient();
  useEffect(() => {
    if (id) void cliente.prefetchQuery({ ...consultaPosto(id), staleTime: 30_000 });
  }, [cliente, id]);
}

export interface Relato {
  id: string;
  motivo: Motivo;
  descricao: string | null;
  fotoPath: string | null;
  criadoEm: string;
}

// Relatos de problema (RPC só para quem tem conta). Janela longa para achar também a última foto.
export function useRelatos(postoId: string, comConta: boolean) {
  return useQuery({
    queryKey: ['relatos', postoId],
    enabled: comConta,
    queryFn: async (): Promise<Relato[]> => {
      const { data, error } = await supabase.rpc('relatos_recentes', { p_posto_id: postoId, p_horas: 24 * 120 }, { get: true });
      if (error) throw error;
      return (data ?? [])
        .map((r: { id: string; motivo: Motivo; descricao: string; foto_path: string; criado_em: string }) => ({
          id: r.id,
          motivo: r.motivo,
          descricao: r.descricao,
          fotoPath: r.foto_path,
          criadoEm: r.criado_em,
        }))
        .sort((a: Relato, b: Relato) => b.criadoEm.localeCompare(a.criadoEm));
    },
  });
}

/** Agrupa os conectores iguais (tipo e potência): cada linha do banco é um plugue. */
export function agruparConectores(
  lista: Conector[],
): { tipo: TipoPlugue; potenciaKw: number; plugues: (StatusBanco | null)[] }[] {
  const grupos = new Map<string, { tipo: TipoPlugue; potenciaKw: number; plugues: (StatusBanco | null)[] }>();
  for (const c of lista) {
    const chave = `${c.tipo}|${c.potenciaKw}`;
    const g = grupos.get(chave) ?? { tipo: c.tipo, potenciaKw: c.potenciaKw, plugues: [] };
    g.plugues.push(c.status);
    grupos.set(chave, g);
  }
  return [...grupos.values()].sort((a, b) => b.potenciaKw - a.potenciaKw);
}

// ---------- Favorito ----------
export function useFavorito(usuarioId: string | null, postoId: string) {
  const cliente = useQueryClient();
  const chave = ['conta', usuarioId, 'favorito', postoId];
  const consulta = useQuery({
    queryKey: chave,
    enabled: Boolean(usuarioId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('favorito')
        .select('posto_id')
        .eq('usuario_id', usuarioId!)
        .eq('posto_id', postoId)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
  const alternar = useMutation({
    mutationFn: async (ligar: boolean) => {
      if (ligar) {
        const { error } = await supabase.from('favorito').insert({ usuario_id: usuarioId!, posto_id: postoId });
        if (error && error.code !== '23505') throw error;
      } else {
        const { error } = await supabase.from('favorito').delete().eq('usuario_id', usuarioId!).eq('posto_id', postoId);
        if (error) throw error;
      }
      return ligar;
    },
    onMutate: async (ligar) => {
      await cliente.cancelQueries({ queryKey: chave });
      const antes = cliente.getQueryData<boolean>(chave);
      cliente.setQueryData(chave, ligar);
      return { antes };
    },
    onError: (_e, _v, ctx) => cliente.setQueryData(chave, ctx?.antes),
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'favoritos'] });
      // Desfavoritar apaga a linha e, com ela, o sino deste posto (04 e 17).
      void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'alerta', postoId] });
    },
  });
  return { favorito: consulta.data ?? false, alternar };
}

// ---------- Alerta do posto (telas 04 e 17) ----------
// Ligar faz upsert em favorito com alerta_ligado = true (o posto vira favorito); desligar só apaga o sino.
export function useAlertaDoPosto(usuarioId: string | null, postoId: string) {
  const cliente = useQueryClient();
  const chave = ['conta', usuarioId, 'alerta', postoId];
  const consulta = useQuery({
    queryKey: chave,
    enabled: Boolean(usuarioId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('favorito')
        .select('alerta_ligado')
        .eq('usuario_id', usuarioId!)
        .eq('posto_id', postoId)
        .maybeSingle();
      if (error) throw error;
      return data?.alerta_ligado ?? false;
    },
  });
  const mudar = useMutation({
    mutationFn: async (ligar: boolean) => {
      const { error } = ligar
        ? await supabase.from('favorito').upsert({ usuario_id: usuarioId!, posto_id: postoId, alerta_ligado: true })
        : await supabase.from('favorito').update({ alerta_ligado: false }).eq('usuario_id', usuarioId!).eq('posto_id', postoId);
      if (error) throw error;
      return ligar;
    },
    onMutate: async (ligar) => {
      await cliente.cancelQueries({ queryKey: chave });
      const antes = cliente.getQueryData<boolean>(chave);
      cliente.setQueryData(chave, ligar);
      return { antes };
    },
    onError: (_e, _v, ctx) => cliente.setQueryData(chave, ctx?.antes),
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'favorito', postoId] });
      void cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'favoritos'] });
    },
  });
  return { ligado: consulta.data ?? false, carregando: consulta.isPending, mudar };
}

// ---------- 07 · Favoritos e 19 · Postos com alerta ----------
export interface Favorito {
  postoId: string;
  alertaLigado: boolean;
  nome: string;
  endereco: string;
  bairro: string;
  lat: number;
  lng: number;
  status: Status;
  confirmadoEm: string | null;
  confirmacoes: number;
}

export function useFavoritos(usuarioId: string | null) {
  return useQuery({
    queryKey: ['conta', usuarioId, 'favoritos'],
    enabled: Boolean(usuarioId),
    meta: { guardar: true },
    queryFn: async (): Promise<Favorito[]> => {
      const favs = await supabase.from('favorito').select('posto_id, alerta_ligado').eq('usuario_id', usuarioId!);
      if (favs.error) throw favs.error;
      const lista = favs.data ?? [];
      if (lista.length === 0) return [];
      const postos = await supabase
        .from('posto_com_status')
        .select('id, nome, endereco, bairro, latitude, longitude, status, status_confirmado_em, confirmacoes')
        .in(
          'id',
          lista.map((f) => f.posto_id),
        );
      if (postos.error) throw postos.error;
      const porId = new Map((postos.data ?? []).map((p) => [p.id, p]));
      return lista.flatMap((f) => {
        const p = porId.get(f.posto_id);
        if (!p) return [];
        return [
          {
            postoId: f.posto_id,
            alertaLigado: f.alerta_ligado,
            nome: p.nome ?? 'Posto',
            endereco: p.endereco ?? '',
            bairro: p.bairro ?? '',
            lat: p.latitude ?? 0,
            lng: p.longitude ?? 0,
            status: statusDe(p.status, p.status_confirmado_em),
            confirmadoEm: p.status_confirmado_em,
            confirmacoes: p.confirmacoes ?? 0,
          },
        ];
      });
    },
  });
}

/** "3,4 km · Jardins" (07 e 19): o bairro cabe numa linha; sem a distância quando não se sabe onde a pessoa está. */
export function linhaLocal(f: Pick<Favorito, 'lat' | 'lng' | 'endereco' | 'bairro'>, pos: Ponto | null) {
  return [pos ? formatarDistancia(distanciaM(pos, f)) : null, f.bairro || f.endereco].filter(Boolean).join(' · ');
}

/** Mais perto primeiro; sem localização, em ordem de nome (07 e 19 na mesma ordem). */
export function ordenarFavoritos(lista: Favorito[] | undefined, pos: Ponto | null): Favorito[] {
  const l = [...(lista ?? [])];
  return pos
    ? l.sort((a, b) => distanciaM(pos, a) - distanciaM(pos, b))
    : l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Sino de um favorito (07 e 19): liga e desliga alerta_ligado, com a lista atualizada na hora. */
export function useSino(usuarioId: string | null) {
  const cliente = useQueryClient();
  const chave = ['conta', usuarioId, 'favoritos'];
  return useMutation({
    mutationFn: async ({ postoId, ligar }: { postoId: string; ligar: boolean }) => {
      const { error } = await supabase
        .from('favorito')
        .update({ alerta_ligado: ligar })
        .eq('usuario_id', usuarioId!)
        .eq('posto_id', postoId);
      if (error) throw error;
    },
    onMutate: async ({ postoId, ligar }) => {
      await cliente.cancelQueries({ queryKey: chave });
      const antes = cliente.getQueryData<Favorito[]>(chave);
      if (antes)
        cliente.setQueryData(
          chave,
          antes.map((f) => (f.postoId === postoId ? { ...f, alertaLigado: ligar } : f)),
        );
      return { antes };
    },
    onError: (_e, _v, ctx) => cliente.setQueryData(chave, ctx?.antes),
    onSettled: (_d, _e, { postoId }) => cliente.invalidateQueries({ queryKey: ['conta', usuarioId, 'alerta', postoId] }),
  });
}
