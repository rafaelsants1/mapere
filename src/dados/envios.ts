// Check-in (telas 03 e 28) e relato de problema (05): gravação no banco e a fila do aparelho
// para o relato que não saiu por falta de internet (26). A fila reenvia sozinha quando a rede volta.
//
// Os ids nascem no aparelho: repetir um envio que chegou ao banco mas cuja resposta se perdeu
// dá chave repetida (23505) ou foto existente, e isso conta como enviado. Nada sai em dobro.
//
// O relato também grava um check-in "com defeito" com o mesmo motivo, como mostram a 05
// ("Seu relato ajuda a atualizar o status") e a 17 ("Agora no mapa: Com defeito").
import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { blobDaFoto } from '../lib/foto';
import { ehSemConexao } from '../lib/erros';
import type { StatusBanco } from '../lib/status';
import type { Motivo } from '../lib/motivos';
import { useToast } from '../ui/toast';
import { useOnline } from './ambiente';

export const BUCKET_FOTOS = 'fotos-report';
/** Relato que ficou na fila mais do que isso já não muda o status do posto: vai só o relato. */
const STATUS_VALE_POR_MS = 30 * 60 * 1000;

export function novoId(): string {
  return crypto.randomUUID();
}

/** Endereço público da foto (o bucket fotos-report é público para leitura). */
export function urlDaFoto(caminho: string): string {
  return supabase.storage.from(BUCKET_FOTOS).getPublicUrl(caminho).data.publicUrl;
}

function repetido(erro: { code?: string } | null): boolean {
  return erro?.code === '23505';
}

async function atualizarTelas(cliente: QueryClient, postoId: string) {
  await Promise.all([
    cliente.invalidateQueries({ queryKey: ['posto', postoId] }),
    cliente.invalidateQueries({ queryKey: ['relatos', postoId] }),
    cliente.invalidateQueries({ queryKey: ['postos'] }),
  ]);
}

// ---------- Check-in ----------
export async function gravarCheckin(
  p: { id: string; usuarioId: string; postoId: string; status: StatusBanco; motivo: Motivo | null },
  cliente: QueryClient,
) {
  const { error } = await supabase.from('checkin').insert({
    id: p.id,
    usuario_id: p.usuarioId,
    posto_id: p.postoId,
    status: p.status,
    motivo: p.status === 'defeito' ? p.motivo : null,
  });
  if (error && !repetido(error)) throw error;
  await atualizarTelas(cliente, p.postoId);
}

// ---------- Relato ----------
export interface RelatoPendente {
  /** id do report; também dá nome à foto */
  id: string;
  /** id do check-in "com defeito" que acompanha o relato */
  checkinId: string;
  usuarioId: string;
  postoId: string;
  postoNome: string;
  motivo: Motivo;
  descricao: string | null;
  /** data URL JPEG já reduzido */
  foto: string | null;
  /** relógio do aparelho, em ms */
  criadoEm: number;
}

async function enviarAoBanco(r: RelatoPendente) {
  let fotoPath: string | null = null;
  if (r.foto) {
    fotoPath = `${r.usuarioId}/${r.id}.jpg`;
    const { error } = await supabase.storage
      .from(BUCKET_FOTOS)
      .upload(fotoPath, blobDaFoto(r.foto), { contentType: 'image/jpeg', upsert: false });
    const jaSubiu =
      error && ((error as { statusCode?: string }).statusCode === '409' || /already exists|duplicate/i.test(error.message));
    if (error && !jaSubiu) throw error;
  }
  const relato = await supabase.from('report').insert({
    id: r.id,
    usuario_id: r.usuarioId,
    posto_id: r.postoId,
    motivo: r.motivo,
    descricao: r.descricao,
    foto_path: fotoPath,
  });
  if (relato.error && !repetido(relato.error)) throw relato.error;
  if (Date.now() - r.criadoEm <= STATUS_VALE_POR_MS) {
    const checkin = await supabase.from('checkin').insert({
      id: r.checkinId,
      usuario_id: r.usuarioId,
      posto_id: r.postoId,
      status: 'defeito',
      motivo: r.motivo,
    });
    if (checkin.error && !repetido(checkin.error)) throw checkin.error;
  }
}

export type ResultadoEnvio = { ok: true } | { ok: false; semConexao: boolean; erro: unknown };

// Um envio por relato de cada vez: a tela (Tentar de novo) e a fila podem pedir juntas.
const emAndamento = new Map<string, Promise<ResultadoEnvio>>();

export function enviarRelato(r: RelatoPendente, cliente: QueryClient): Promise<ResultadoEnvio> {
  const andando = emAndamento.get(r.id);
  if (andando) return andando;
  const envio = (async (): Promise<ResultadoEnvio> => {
    try {
      await enviarAoBanco(r);
      tirarPendente(r.id);
      await atualizarTelas(cliente, r.postoId);
      return { ok: true };
    } catch (erro) {
      console.error('[Mapere] enviarRelato', erro);
      return { ok: false, semConexao: ehSemConexao(erro), erro };
    } finally {
      emAndamento.delete(r.id);
    }
  })();
  emAndamento.set(r.id, envio);
  return envio;
}

// ---------- Fila no aparelho ----------
const CHAVE = 'mapere:relatos-pendentes';
const EVENTO = 'mapere:relatos-pendentes';
const VAZIA: RelatoPendente[] = [];
let lidoBruto: string | null = null;
let lidoLista: RelatoPendente[] = VAZIA;

function lerFila(): RelatoPendente[] {
  const bruto = localStorage.getItem(CHAVE);
  if (bruto !== lidoBruto) {
    lidoBruto = bruto;
    try {
      const valor: unknown = bruto ? JSON.parse(bruto) : [];
      lidoLista = Array.isArray(valor) ? (valor as RelatoPendente[]) : VAZIA;
    } catch {
      lidoLista = VAZIA;
    }
  }
  return lidoLista;
}

function escreverFila(lista: RelatoPendente[]) {
  if (lista.length > 0) localStorage.setItem(CHAVE, JSON.stringify(lista));
  else localStorage.removeItem(CHAVE);
  window.dispatchEvent(new Event(EVENTO));
}

/** Guarda o relato no aparelho. Devolve false se não coube (cota do navegador). */
export function guardarPendente(r: RelatoPendente): boolean {
  try {
    escreverFila([...lerFila().filter((x) => x.id !== r.id), r]);
    return true;
  } catch (e) {
    console.error('[Mapere] guardarPendente', e);
    return false;
  }
}

export function tirarPendente(id: string) {
  if (lerFila().some((x) => x.id === id)) escreverFila(lerFila().filter((x) => x.id !== id));
}

function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener('storage', avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener('storage', avisar);
  };
}

export function usePendentes(): RelatoPendente[] {
  return useSyncExternalStore(assinar, lerFila, () => VAZIA);
}

// O relato que está na tela 26: quando a fila o envia, a própria tela mostra a 17, sem toast.
let relatoNaTela: string | null = null;
export function marcarRelatoNaTela(id: string | null) {
  relatoNaTela = id;
}

// Recusados pelo banco nesta sessão: não insiste em loop; a 26 ainda deixa tentar ou descartar.
const recusados = new Set<string>();
let processando = false;

async function processarFila(usuarioId: string, cliente: QueryClient, aoEnviar: (r: RelatoPendente) => void) {
  if (processando) return;
  processando = true;
  const tentados = new Set<string>();
  try {
    for (;;) {
      const r = lerFila().find((x) => x.usuarioId === usuarioId && !recusados.has(x.id) && !tentados.has(x.id));
      if (!r) break;
      tentados.add(r.id);
      const res = await enviarRelato(r, cliente);
      if (res.ok) aoEnviar(r);
      else if (res.semConexao) break;
      else recusados.add(r.id);
    }
  } finally {
    processando = false;
  }
}

/** Montado no App: com conta e rede, manda o que ficou na fila e avisa. */
export function useFilaDeRelatos(usuarioId: string | null) {
  const pendentes = usePendentes();
  const online = useOnline();
  const cliente = useQueryClient();
  const toast = useToast();
  useEffect(() => {
    if (!usuarioId || !online || pendentes.length === 0) return;
    void processarFila(usuarioId, cliente, (r) => {
      if (r.id !== relatoNaTela) toast({ titulo: 'Relato enviado', texto: `Quem abrir o ${r.postoNome} já vê o aviso.` });
    });
  }, [usuarioId, online, pendentes, cliente, toast]);
}
