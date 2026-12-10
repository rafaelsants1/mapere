import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { supabase } from '../lib/supabase';
import { mensagemDeErro } from '../lib/erros';
import { formatarKw, juntarPlugues, ordenarPlugues, rotuloPlugue } from '../lib/plugues';
import type { CategoriaVeiculo, ModeloComPlugues, TipoPlugue, VeiculoPlugue } from '../lib/tipos';
import { Logo } from '../marca/Logo';
import { IconePlugue } from './IconePlugue';
import { TituloTela } from './TituloTela';

interface Props {
  usuarioId: string;
  modeloAtualId: string | null;
  podeVoltar: boolean;
  aoSalvar: () => void;
  aoVoltar: () => void;
}

type Estado = 'pronto' | 'salvando' | 'salvo';

const TEMPO_VEICULO_SALVO = 900;

const CATEGORIAS: { valor: CategoriaVeiculo; rotulo: string }[] = [
  { valor: 'carro', rotulo: 'Carro' },
  { valor: 'duas_rodas', rotulo: 'Duas rodas' },
];

const ordem = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

function pluguesDo(modelo: ModeloComPlugues): TipoPlugue[] {
  return ordenarPlugues(modelo.modelo_veiculo_plugue.map((p) => p.tipo_plugue));
}

// "Volvo ex30" acha "Volvo EX30"; "aion" acha os quatro GAC Aion.
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
}

interface Grupo {
  marca: string;
  modelos: ModeloComPlugues[];
}

// Recebe a lista já ordenada por marca e modelo.
function agruparPorMarca(modelos: ModeloComPlugues[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const m of modelos) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.marca === m.marca) ultimo.modelos.push(m);
    else grupos.push({ marca: m.marca, modelos: [m] });
  }
  return grupos;
}

function contarModelos(n: number): string {
  return n === 1 ? '1 modelo' : `${n} modelos`;
}

interface Lista {
  modelos: ModeloComPlugues[] | null;
  erro: string | null;
}

// Catálogo com os plugues de cada modelo (leitura pública).
async function buscarModelos(): Promise<Lista> {
  const { data, error } = await supabase
    .from('modelo_veiculo')
    .select('id, marca, modelo, ano, potencia_max_kw, categoria, modelo_veiculo_plugue(tipo_plugue)');
  if (error) {
    console.error('[Mapere] lista de modelos', error);
    return { modelos: null, erro: mensagemDeErro(error, 'modelos') };
  }
  const modelos = (data as ModeloComPlugues[]).toSorted(
    (a, b) => ordem.compare(a.marca, b.marca) || ordem.compare(a.modelo, b.modelo),
  );
  return { modelos, erro: null };
}

// Tela B · Seu veículo (Escolha o modelo).
export function EscolherModelo({ usuarioId, modeloAtualId, podeVoltar, aoSalvar, aoVoltar }: Props) {
  const [modelos, setModelos] = useState<ModeloComPlugues[] | null>(null);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<CategoriaVeiculo>('carro');
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState<string | null>(modeloAtualId);
  const [estado, setEstado] = useState<Estado>('pronto');
  const [erro, setErro] = useState<string | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const ativo = useRef(true);
  const idBusca = useId();

  const aplicarLista = useCallback(
    (lista: Lista) => {
      if (!ativo.current) return;
      setModelos(lista.modelos);
      setErroLista(lista.erro);
      // Quem volta do perfil cai na aba do veículo que já tem.
      const atual = lista.modelos?.find((m) => m.id === modeloAtualId);
      if (atual) setCategoria(atual.categoria);
    },
    [modeloAtualId],
  );

  useEffect(() => {
    ativo.current = true;
    void buscarModelos().then(aplicarLista);
    return () => {
      ativo.current = false;
      window.clearTimeout(espera.current);
    };
  }, [aplicarLista]);

  function tentarDeNovo() {
    setErroLista(null);
    void buscarModelos().then(aplicarLista);
  }

  const escolhido = modelos?.find((m) => m.id === selecionado) ?? null;
  const daCategoria = modelos?.filter((m) => m.categoria === categoria) ?? [];
  const termo = normalizar(busca.trim());
  const visiveis = termo ? daCategoria.filter((m) => normalizar(`${m.marca} ${m.modelo}`).includes(termo)) : daCategoria;
  const grupos = agruparPorMarca(visiveis);

  async function salvar() {
    if (!escolhido || estado !== 'pronto') return;
    setErro(null);
    setEstado('salvando');
    try {
      // 1. Um veículo por pessoa: grava ou atualiza pelo usuario_id.
      const { data: veiculo, error: erroVeiculo } = await supabase
        .from('veiculo')
        .upsert(
          { usuario_id: usuarioId, modelo_id: escolhido.id, potencia_max_kw: escolhido.potencia_max_kw },
          { onConflict: 'usuario_id' },
        )
        .select('id')
        .single();
      if (erroVeiculo) throw erroVeiculo;

      // 2. Apaga os plugues que o veículo tinha.
      const { data: apagados, error: erroApagar } = await supabase
        .from('veiculo_plugue')
        .delete()
        .eq('veiculo_id', veiculo.id)
        .select('tipo_plugue');
      if (erroApagar) throw erroApagar;

      // 3. Copia os plugues do catálogo.
      const linhas: VeiculoPlugue[] = pluguesDo(escolhido).map((tipo_plugue) => ({ veiculo_id: veiculo.id, tipo_plugue }));
      let gravados = 0;
      if (linhas.length > 0) {
        const { data: inseridos, error: erroInserir } = await supabase
          .from('veiculo_plugue')
          .insert(linhas)
          .select('tipo_plugue');
        if (erroInserir) throw erroInserir;
        gravados = inseridos.length;
      }

      console.info(
        `[Mapere] veículo salvo: ${escolhido.marca} ${escolhido.modelo} (veiculo ${veiculo.id}); ` +
          `veiculo_plugue: ${apagados.length} apagadas, ${gravados} gravadas`,
      );
      setEstado('salvo');
      espera.current = window.setTimeout(aoSalvar, TEMPO_VEICULO_SALVO);
    } catch (e) {
      console.error('[Mapere] salvar veículo', e);
      setErro(mensagemDeErro(e, 'veiculo'));
      setEstado('pronto');
    }
  }

  const ocupado = estado !== 'pronto';

  return (
    <>
      <header className="topo">
        <Logo />
        {podeVoltar && (
          <button className="link" type="button" onClick={aoVoltar} disabled={ocupado}>
            Voltar ao perfil
          </button>
        )}
      </header>

      <TituloTela>Escolha o modelo</TituloTela>
      <p className="apoio">Os conectores do carro são preenchidos sozinhos.</p>

      {erroLista && (
        <div className="erro" role="alert">
          <p>{erroLista}</p>
          <button className="link" type="button" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      )}

      {!modelos && !erroLista && <p className="carregando">Carregando modelos…</p>}

      {modelos && (
        <>
          <fieldset className="categorias" disabled={ocupado}>
            <legend className="sr">Tipo de veículo</legend>
            {CATEGORIAS.map((c) => (
              <label key={c.valor} className="categoria">
                <input
                  type="radio"
                  name="categoria"
                  value={c.valor}
                  checked={categoria === c.valor}
                  onChange={() => setCategoria(c.valor)}
                />
                {c.rotulo}
              </label>
            ))}
          </fieldset>

          {daCategoria.length > 0 && (
            <div className="campo busca">
              <label htmlFor={idBusca}>Buscar modelo</label>
              <input
                id={idBusca}
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Marca ou modelo"
                autoComplete="off"
                enterKeyHint="search"
                disabled={ocupado}
              />
              <p className="dica" role="status">
                {termo ? `${contarModelos(visiveis.length)} com “${busca.trim()}”` : contarModelos(daCategoria.length)}
              </p>
            </div>
          )}

          {daCategoria.length === 0 && (
            <p className="vazio">Ainda não há motos nem scooters que recarregam em posto público.</p>
          )}

          {daCategoria.length > 0 && visiveis.length === 0 && (
            <div className="vazio">
              <p>Nenhum modelo com “{busca.trim()}”.</p>
              <button className="link" type="button" onClick={() => setBusca('')}>
                Limpar busca
              </button>
            </div>
          )}

          {grupos.length > 0 && (
            <fieldset className="modelos" disabled={ocupado}>
              <legend className="sr">Modelos</legend>
              {grupos.map((g) => (
                <fieldset key={g.marca} className="marca-grupo">
                  <legend className="marca-nome">{g.marca}</legend>
                  {g.modelos.map((m) => (
                    <label key={m.id} className="modelo">
                      <input
                        type="radio"
                        name="modelo"
                        value={m.id}
                        checked={selecionado === m.id}
                        onChange={() => {
                          setSelecionado(m.id);
                          setErro(null);
                        }}
                      />
                      <span className="modelo-ponto" aria-hidden="true" />
                      <span className="modelo-texto">
                        <span className="modelo-nome">
                          <span className="sr">{m.marca} </span>
                          {m.modelo}
                        </span>
                        <span className="sr"> · </span>
                        <span className="modelo-detalhe">
                          {juntarPlugues(pluguesDo(m))} · {formatarKw(m.potencia_max_kw)}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </fieldset>
          )}
        </>
      )}

      {/* Fica preso embaixo: com a lista longa, o veículo escolhido e o botão seguem à vista. */}
      <div className="painel-salvar">
        {escolhido && (
          <section className="resumo" aria-labelledby="titulo-resumo" key={escolhido.id}>
            <h2 id="titulo-resumo" className="resumo-titulo">
              Seu veículo
            </h2>
            <p className="resumo-nome">
              {escolhido.marca} {escolhido.modelo}
              {escolhido.ano ? <span className="resumo-ano"> {escolhido.ano}</span> : null}
            </p>
            <dl className="dados">
              <div>
                <dt className="sr">Conectores</dt>
                <dd>
                  <ul className="chips">
                    {pluguesDo(escolhido).map((tipo, i) => (
                      <li key={tipo} className="chip" style={{ '--i': i } as CSSProperties}>
                        <IconePlugue />
                        {rotuloPlugue[tipo]}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div className="dados-potencia">
                <dt className="sr">Potência máxima</dt>
                <dd className="numero">{formatarKw(escolhido.potencia_max_kw)}</dd>
              </div>
            </dl>
          </section>
        )}

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button className="botao" type="button" onClick={salvar} disabled={!escolhido || ocupado} aria-busy={estado === 'salvando'}>
          {estado === 'salvando' ? 'Salvando…' : estado === 'salvo' ? 'Veículo salvo' : 'Salvar veículo'}
        </button>
        <p className="sr" role="status">
          {estado === 'salvo' ? 'Veículo salvo' : ''}
        </p>
      </div>
    </>
  );
}
