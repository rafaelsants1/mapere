// Catálogo de modelos e o veículo da conta (telas 10, 24, 32 e o Perfil).
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { ordenarPlugues } from '../lib/plugues';
import type { ModeloComPlugues, ModeloVeiculo, TipoPlugue } from '../lib/tipos';

const ordem = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

export function pluguesDoModelo(m: ModeloComPlugues): TipoPlugue[] {
  return ordenarPlugues(m.modelo_veiculo_plugue.map((p) => p.tipo_plugue));
}

// "Volvo ex30" acha "Volvo EX30"; "aion" acha os quatro GAC Aion.
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR');
}

export function nomeModelo(m: Pick<ModeloVeiculo, 'modelo' | 'ano'>): string {
  return m.ano ? `${m.modelo} (${m.ano})` : m.modelo;
}

// Catálogo (leitura pública), ordenado por marca e modelo. Muda quase nunca.
export function useModelos() {
  return useQuery({
    queryKey: ['catalogo', 'modelos'],
    staleTime: Infinity,
    meta: { guardar: true },
    queryFn: async () => {
      const { data, error } = await supabase
        .from('modelo_veiculo')
        .select('id, marca, modelo, ano, potencia_max_kw, categoria, modelo_veiculo_plugue(tipo_plugue)')
        .eq('categoria', 'carro');
      if (error) throw error;
      return (data as ModeloComPlugues[]).toSorted(
        (a, b) => ordem.compare(a.marca, b.marca) || ordem.compare(a.modelo, b.modelo),
      );
    },
  });
}

export function marcasDe(modelos: ModeloComPlugues[]): string[] {
  return [...new Set(modelos.map((m) => m.marca))];
}

export interface VeiculoDaConta {
  id: string;
  modeloId: string | null;
  potenciaKw: number;
  modelo: ModeloVeiculo | null;
  plugues: TipoPlugue[];
}

export function useVeiculo(usuarioId: string | null) {
  return useQuery({
    queryKey: ['conta', usuarioId, 'veiculo'],
    enabled: Boolean(usuarioId),
    meta: { guardar: true },
    queryFn: async (): Promise<VeiculoDaConta | null> => {
      const { data, error } = await supabase
        .from('veiculo')
        .select(
          'id, modelo_id, potencia_max_kw, modelo_veiculo(id, marca, modelo, ano, potencia_max_kw, categoria), veiculo_plugue(tipo_plugue)',
        )
        .eq('usuario_id', usuarioId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const linha = data as unknown as {
        id: string;
        modelo_id: string | null;
        potencia_max_kw: number;
        modelo_veiculo: ModeloVeiculo | null;
        veiculo_plugue: { tipo_plugue: TipoPlugue }[];
      };
      return {
        id: linha.id,
        modeloId: linha.modelo_id,
        potenciaKw: Number(linha.potencia_max_kw),
        modelo: linha.modelo_veiculo,
        plugues: ordenarPlugues(linha.veiculo_plugue.map((p) => p.tipo_plugue)),
      };
    },
  });
}

// ---------- Faixas de potência (telas 10 e 32) ----------
export type Faixa = 'ate22' | 'ate60' | 'acima60';
export const FAIXAS: { id: Faixa; rotulo: string }[] = [
  { id: 'ate22', rotulo: 'Até 22 kW' },
  { id: 'ate60', rotulo: 'Até 60 kW' },
  { id: 'acima60', rotulo: 'Acima de 60 kW' },
];
// Valor gravado quando a pessoa escolhe a faixa sem modelo (ou troca a faixa do modelo).
const KW_DA_FAIXA: Record<Faixa, number> = { ate22: 22, ate60: 60, acima60: 150 };

export function faixaDe(kw: number): Faixa {
  if (kw <= 22) return 'ate22';
  if (kw <= 60) return 'ate60';
  return 'acima60';
}

// Mantém o número exato do modelo quando a faixa escolhida é a dele.
export function kwParaGravar(faixa: Faixa, kwDoModelo: number | null): number {
  if (kwDoModelo != null && faixaDe(kwDoModelo) === faixa) return kwDoModelo;
  return KW_DA_FAIXA[faixa];
}

// Plugues que as telas oferecem como chip (os do Brasil). Tipo 1 e CCS1 aparecem só se o modelo tiver.
export const PLUGUES_DO_SELETOR: TipoPlugue[] = ['ccs2', 'tipo_2', 'chademo', 'gbt'];

// Um veículo por pessoa: upsert pelo usuario_id e troca dos plugues.
export async function salvarVeiculo(p: {
  usuarioId: string;
  modeloId: string | null;
  potenciaKw: number;
  plugues: TipoPlugue[];
}): Promise<void> {
  const { data: veiculo, error } = await supabase
    .from('veiculo')
    .upsert({ usuario_id: p.usuarioId, modelo_id: p.modeloId, potencia_max_kw: p.potenciaKw }, { onConflict: 'usuario_id' })
    .select('id')
    .single();
  if (error) throw error;

  // Primeiro acrescenta os novos, depois tira os que saíram: se a rede cair no meio, o carro fica com
  // plugues a mais (e a pessoa tenta de novo), nunca sem nenhum.
  if (p.plugues.length > 0) {
    const { error: erroInserir } = await supabase.from('veiculo_plugue').upsert(
      p.plugues.map((tipo_plugue) => ({ veiculo_id: veiculo.id, tipo_plugue })),
      { onConflict: 'veiculo_id,tipo_plugue', ignoreDuplicates: true },
    );
    if (erroInserir) throw erroInserir;
  }
  let apagar = supabase.from('veiculo_plugue').delete().eq('veiculo_id', veiculo.id);
  if (p.plugues.length > 0) apagar = apagar.not('tipo_plugue', 'in', `(${p.plugues.join(',')})`);
  const { error: erroApagar } = await apagar;
  if (erroApagar) throw erroApagar;
}

// "Nome do carro (opcional)" da tela 32. O banco não tem coluna para ele: fica neste aparelho.
export function apelidoDoCarro(usuarioId: string): string {
  return localStorage.getItem(`mapere:apelido:${usuarioId}`) ?? '';
}
export function guardarApelido(usuarioId: string, apelido: string) {
  const limpo = apelido.trim();
  if (limpo) localStorage.setItem(`mapere:apelido:${usuarioId}`, limpo);
  else localStorage.removeItem(`mapere:apelido:${usuarioId}`);
}
