// Postos perto de um ponto (RPC postos_proximos, pública) e os filtros do mapa (telas 01, 06, 15, 21).
import { useSyncExternalStore } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { statusDe, type Status } from '../lib/status';
import type { Ponto } from '../lib/geo';
import type { TipoPlugue } from '../lib/tipos';
import type { Database } from '../lib/database.types';

type LinhaPosto = Database['public']['Functions']['postos_proximos']['Returns'][number];
import type { Faixa } from './veiculo';

export const RAIO_KM = 10;

export interface Posto {
  id: string;
  nome: string;
  bairro: string;
  cidade: string;
  endereco: string;
  operadora: string;
  lat: number;
  lng: number;
  distanciaM: number;
  plugues: TipoPlugue[];
  potenciaKw: number;
  precoKwh: number | null;
  /** status já com a validade de 24 h aplicada */
  status: Status;
  confirmadoEm: string | null;
  confirmacoes: number;
}

// Arredonda o centro (~110 m) para o cache e o SW reaproveitarem a mesma consulta.
const arredondar = (v: number) => Math.round(v * 1000) / 1000;

export function usePostosProximos(centro: Ponto | null, raioKm = RAIO_KM) {
  const lat = centro ? arredondar(centro.lat) : null;
  const lng = centro ? arredondar(centro.lng) : null;
  return useQuery({
    queryKey: ['postos', lat, lng, raioKm],
    enabled: lat != null && lng != null,
    // Arrastar o mapa para longe ou o GPS andar ~110 m muda a chave: enquanto a lista nova não chega, fica a de
    // antes. Sem isso os pinos e a rota sumiam e a folha voltava para "Procurando postos" (o mapa piscava).
    placeholderData: keepPreviousData,
    meta: { guardar: true },
    refetchInterval: 60_000,
    queryFn: async (): Promise<Posto[]> => {
      // GET: o service worker guarda a resposta (NetworkFirst) e o mapa abre sem rede.
      const { data, error } = await supabase.rpc(
        'postos_proximos',
        { p_lat: lat!, p_lng: lng!, p_raio_km: raioKm },
        { get: true },
      );
      if (error) throw error;
      return ((data ?? []) as LinhaPosto[]).map((p) => ({
        id: p.id,
        nome: p.nome,
        bairro: p.bairro,
        cidade: p.cidade,
        endereco: p.endereco,
        operadora: p.operadora,
        lat: p.latitude,
        lng: p.longitude,
        distanciaM: p.distancia_m,
        plugues: p.plugues ?? [],
        potenciaKw: Number(p.potencia_max_kw),
        precoKwh: p.preco_kwh,
        status: statusDe(p.status, p.status_confirmado_em),
        confirmadoEm: p.status_confirmado_em,
        confirmacoes: p.confirmacoes ?? 0,
      }));
    },
  });
}

// ---------- Filtros (06), guardados no aparelho e lidos pelo mapa, pela busca e pela 06 ----------
export interface Filtros {
  soLivres: boolean;
  ultimaHora: boolean;
  cargaRapida: boolean;
  /** null = os conectores do carro salvo; [] = qualquer conector; lista = escolha da 06 */
  plugues: TipoPlugue[] | null;
  potencia: 'qualquer' | Faixa;
}

export const FILTROS_PADRAO: Filtros = {
  soLivres: false,
  ultimaHora: false,
  cargaRapida: false,
  plugues: null,
  potencia: 'qualquer',
};
export const FILTROS_LIMPOS: Filtros = { ...FILTROS_PADRAO, plugues: [] };
const CHAVE = 'mapere:filtros';
const EVENTO = 'mapere:filtros';
export const KW_CARGA_RAPIDA = 40;

let cache: { bruto: string | null; valor: Filtros } = { bruto: null, valor: FILTROS_PADRAO };
function ler(): Filtros {
  const bruto = localStorage.getItem(CHAVE);
  if (bruto !== cache.bruto) {
    let valor = FILTROS_PADRAO;
    try {
      valor = bruto ? { ...FILTROS_PADRAO, ...JSON.parse(bruto) } : FILTROS_PADRAO;
    } catch {
      /* valor padrão */
    }
    cache = { bruto, valor };
  }
  return cache.valor;
}

export function guardarFiltros(f: Filtros) {
  localStorage.setItem(CHAVE, JSON.stringify(f));
  window.dispatchEvent(new Event(EVENTO));
}

function assinar(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener('storage', aviso);
  };
}

export function useFiltros(): [Filtros, (f: Filtros) => void] {
  return [useSyncExternalStore(assinar, ler, () => FILTROS_PADRAO), guardarFiltros];
}

/** Quantos filtros a pessoa ligou (rótulo do botão de filtros). Os conectores do carro (null) são o padrão, não contam. */
export function filtrosAtivos(f: Filtros): number {
  return (
    Number(f.soLivres) +
    Number(f.ultimaHora) +
    Number(f.cargaRapida) +
    Number(f.plugues !== null && f.plugues.length > 0) +
    Number(f.potencia !== 'qualquer')
  );
}

/** Conectores que o filtro usa agora (null = sem filtro de conector). */
export function pluguesDoFiltro(f: Filtros, doCarro: TipoPlugue[] | null): TipoPlugue[] | null {
  if (f.plugues === null) return doCarro && doCarro.length > 0 ? doCarro : null;
  return f.plugues.length > 0 ? f.plugues : null;
}

const HORA = 60 * 60 * 1000;

export function passaNoFiltro(p: Posto, f: Filtros, doCarro: TipoPlugue[] | null, agora = Date.now()): boolean {
  if (f.soLivres && p.status !== 'livre') return false;
  if (f.ultimaHora && (!p.confirmadoEm || agora - new Date(p.confirmadoEm).getTime() > HORA)) return false;
  if (f.cargaRapida && p.potenciaKw < KW_CARGA_RAPIDA) return false;
  const plugues = pluguesDoFiltro(f, doCarro);
  if (plugues && !p.plugues.some((t) => plugues.includes(t))) return false;
  if (f.potencia === 'ate22' && p.potenciaKw > 22) return false;
  if (f.potencia === 'ate60' && p.potenciaKw > 60) return false;
  if (f.potencia === 'acima60' && p.potenciaKw <= 60) return false;
  return true;
}

// Conectores do posto que servem no carro ("Compatível" ou "Serve só pelo Tipo 2").
export function pluguesEmComum(p: Pick<Posto, 'plugues'>, doCarro: TipoPlugue[]): TipoPlugue[] {
  return p.plugues.filter((t) => doCarro.includes(t));
}
