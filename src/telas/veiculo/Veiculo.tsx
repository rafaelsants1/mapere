// Fluxo 2 · Veículo: 10 (Seu veículo), 24 (Escolher modelo) e 32 (Informar plugue e potência).
// O modelo escolhido na 24 volta para a 10 pela URL (?modelo=), e ?depois= diz para onde ir ao salvar.
import { useMemo, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, Search } from 'lucide-react';
import { rotuloPlugue, juntarPlugues, ordenarPlugues } from '../../lib/plugues';
import { mensagemDeErro } from '../../lib/erros';
import { destinoSeguro } from '../../lib/rotas';
import type { ModeloComPlugues, TipoPlugue } from '../../lib/tipos';
import { Botao, ChipFiltro, Opcao } from '../../ui/controles';
import { CampoTexto, Ondulado, Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import {
  FAIXAS,
  PLUGUES_DO_SELETOR,
  apelidoDoCarro,
  faixaDe,
  guardarApelido,
  kwParaGravar,
  marcasDe,
  nomeModelo,
  normalizar,
  pluguesDoModelo,
  salvarVeiculo,
  useModelos,
  useVeiculo,
  type Faixa,
} from '../../dados/veiculo';

function useParametros() {
  const busca = new URLSearchParams(useSearch());
  return {
    modeloId: busca.get('modelo'),
    marca: busca.get('marca'),
    depois: destinoSeguro(busca.get('depois'), '/'),
  };
}

function link(caminho: string, p: Record<string, string | null | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${caminho}?${s}` : caminho;
}

function alternar<T>(lista: T[], item: T): T[] {
  return lista.includes(item) ? lista.filter((x) => x !== item) : [...lista, item];
}

// Chips de conector na ordem do Figma (CCS2, Tipo 2, CHAdeMO, GB/T), mais Tipo 1 ou CCS1 se o carro tiver.
function opcoesDePlugue(marcados: TipoPlugue[]): TipoPlugue[] {
  return [...new Set([...PLUGUES_DO_SELETOR, ...ordenarPlugues(marcados)])];
}

// Validação comum da 10 e da 32.
function problema(plugues: TipoPlugue[], faixa: Faixa | null): string | null {
  if (plugues.length === 0) return 'Escolha pelo menos um conector.';
  if (!faixa) return 'Escolha a potência máxima de carga.';
  return null;
}

function useSalvar(usuarioId: string, depois: string) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const cliente = useQueryClient();
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(dados: { modeloId: string | null; potenciaKw: number; plugues: TipoPlugue[] }) {
    setSalvando(true);
    setErro(null);
    try {
      await salvarVeiculo({ usuarioId, ...dados });
      await cliente.invalidateQueries({ queryKey: ['conta', usuarioId] });
      navegar(depois, { replace: true });
      toast({ titulo: 'Veículo salvo', texto: 'O mapa agora mostra os postos compatíveis.' });
    } catch (e) {
      console.error('[Mapere] salvar veículo', e);
      setErro(mensagemDeErro(e, 'veiculo'));
    } finally {
      setSalvando(false);
    }
  }
  return { salvar, salvando, erro, setErro };
}

function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p className="aviso-erro t-apoio" role="alert">
      {texto}
    </p>
  );
}

// Chips de potência: uma escolha só (radio).
function ChipsPotencia({ faixa, aoEscolher, suave }: { faixa: Faixa | null; aoEscolher: (f: Faixa) => void; suave?: boolean }) {
  return (
    <div className="chips" role="radiogroup" aria-label="Potência máxima de carga">
      {FAIXAS.map((f) => (
        <ChipFiltro
          key={f.id}
          ativo={faixa === f.id}
          semIcone={!suave}
          className={suave ? 'chip-filtro--suave' : ''}
          role="radio"
          aria-checked={faixa === f.id}
          aria-pressed={undefined}
          onClick={() => aoEscolher(f.id)}
        >
          <span className="numero">{f.rotulo}</span>
        </ChipFiltro>
      ))}
    </div>
  );
}

// ---------- 10 · Seu veículo ----------
export function SeuVeiculo({ usuarioId }: { usuarioId: string }) {
  const [, navegar] = useLocation();
  const { modeloId: modeloDaUrl, depois } = useParametros();
  const modelos = useModelos();
  const veiculo = useVeiculo(usuarioId);

  if (modelos.isPending || veiculo.isPending) return <div className="tela" aria-busy="true" />;

  const lista = modelos.data ?? [];
  const salvo = veiculo.data ?? null;
  const modelo = lista.find((m) => m.id === (modeloDaUrl ?? salvo?.modeloId)) ?? null;
  const doModelo = modeloDaUrl && modelo;
  return (
    // A chave recomeça os chips quando o modelo da URL muda.
    <FormularioVeiculo
      key={modelo?.id ?? 'sem-modelo'}
      usuarioId={usuarioId}
      modelo={modelo}
      inicial={
        doModelo
          ? { plugues: pluguesDoModelo(modelo), faixa: faixaDe(modelo.potencia_max_kw) }
          : salvo
            ? { plugues: salvo.plugues, faixa: faixaDe(salvo.potenciaKw) }
            : { plugues: [], faixa: null }
      }
      kwSalvo={!doModelo && salvo ? salvo.potenciaKw : null}
      depois={depois}
      aoEscolher={() => navegar(link('/veiculo/modelo', { marca: modelo?.marca, modelo: modelo?.id, depois }))}
      erroLeitura={modelos.isError || veiculo.isError}
    />
  );
}

function FormularioVeiculo({
  usuarioId,
  modelo,
  inicial,
  kwSalvo,
  depois,
  aoEscolher,
  erroLeitura,
}: {
  usuarioId: string;
  modelo: ModeloComPlugues | null;
  inicial: { plugues: TipoPlugue[]; faixa: Faixa | null };
  kwSalvo: number | null;
  depois: string;
  aoEscolher: () => void;
  erroLeitura: boolean;
}) {
  const [plugues, setPlugues] = useState<TipoPlugue[]>(inicial.plugues);
  const [faixa, setFaixa] = useState<Faixa | null>(inicial.faixa);
  const { salvar, salvando, erro, setErro } = useSalvar(usuarioId, depois);

  function enviar() {
    const p = problema(plugues, faixa);
    if (p || !faixa) return setErro(p);
    salvar({
      modeloId: modelo?.id ?? null,
      potenciaKw: kwParaGravar(faixa, modelo?.potencia_max_kw ?? kwSalvo),
      plugues: ordenarPlugues(plugues),
    });
  }

  return (
    <div className="tela tela--veiculo">
      <div className="tela-corpo veiculo-corpo">
        <Topo titulo="Seu veículo" />
        <header className="bloco-titulo">
          <h1 className="t-titulo-medio">Qual é o seu carro?</h1>
          <p className="t-corpo c-secundario">Usamos esses dados para mostrar apenas carregadores compatíveis com você.</p>
        </header>

        <Erro texto={erroLeitura ? 'Não deu para carregar os dados do carro. Confira a internet e tente de novo.' : null} />

        <div className="seletores">
          <button type="button" className="seletor-campo" onClick={aoEscolher}>
            <span className="seletor-campo-texto">
              <span className="t-apoio c-secundario">Marca</span>
              <span className="t-corpo-forte">{modelo?.marca ?? 'Escolha a marca'}</span>
            </span>
            <ChevronDown size={24} aria-hidden="true" />
          </button>
          <button type="button" className="seletor-campo" onClick={aoEscolher}>
            <span className="seletor-campo-texto">
              <span className="t-apoio c-secundario">Modelo</span>
              <span className="t-corpo-forte">{modelo ? nomeModelo(modelo) : 'Escolha o modelo'}</span>
            </span>
            <ChevronDown size={24} aria-hidden="true" />
          </button>
        </div>

        <fieldset className="grupo-chips">
          <legend className="t-subtitulo">Conectores compatíveis</legend>
          <p className="dica-pequena c-secundario">
            {modelo ? 'Preenchido automaticamente pelo modelo. Toque para ajustar.' : 'Toque nos plugues que o seu carro aceita.'}
          </p>
          <div className="chips">
            {opcoesDePlugue(plugues).map((t) => (
              <ChipFiltro
                key={t}
                ativo={plugues.includes(t)}
                className="chip-filtro--suave"
                onClick={() => setPlugues((l) => alternar(l, t))}
              >
                {rotuloPlugue[t]}
              </ChipFiltro>
            ))}
          </div>
        </fieldset>

        <fieldset className="grupo-chips">
          <legend className="t-subtitulo">Potência máxima de carga</legend>
          <ChipsPotencia faixa={faixa} aoEscolher={setFaixa} suave />
        </fieldset>

        <Erro texto={erro} />
      </div>

      <footer className="rodape-fixo rodape-fixo--16">
        <Ondulado altura={6} periodo={20} className="rodape-onda" />
        <Botao onClick={enviar} carregando={salvando} disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar veículo'}
        </Botao>
      </footer>
    </div>
  );
}

// ---------- 24 · Escolher modelo ----------
export function EscolherModelo({ usuarioId }: { usuarioId: string }) {
  const [, navegar] = useLocation();
  const { modeloId, marca: marcaDaUrl, depois } = useParametros();
  const modelos = useModelos();
  const veiculo = useVeiculo(usuarioId);
  const lista = useMemo(() => modelos.data ?? [], [modelos.data]);
  const marcas = useMemo(() => marcasDe(lista), [lista]);

  const atual = lista.find((m) => m.id === (modeloId ?? veiculo.data?.modeloId)) ?? null;
  const [marca, setMarca] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [busca, setBusca] = useState('');

  const marcaAtiva = marca ?? marcaDaUrl ?? atual?.marca ?? marcas[0] ?? '';
  const escolhidoAtivo = escolhido ?? (atual?.marca === marcaAtiva ? atual.id : null);
  const daMarca = lista.filter((m) => m.marca === marcaAtiva);
  const termo = normalizar(busca.trim());
  const visiveis = termo ? daMarca.filter((m) => normalizar(m.modelo).includes(termo)) : daMarca;
  const repetidos = new Set(daMarca.filter((m, i, a) => a.findIndex((x) => x.modelo === m.modelo) !== i).map((m) => m.modelo));
  const selecionado = lista.find((m) => m.id === escolhidoAtivo) ?? null;

  function usar() {
    if (selecionado) navegar(link('/veiculo', { modelo: selecionado.id, depois }));
  }

  return (
    <div className="tela">
      <div className="tela-corpo modelo-corpo">
        <Topo titulo="Seu veículo" />
        <header className="bloco-titulo">
          <h1 className="t-titulo-medio">Escolha o modelo</h1>
          <p className="t-corpo c-secundario">Os conectores do carro são preenchidos sozinhos.</p>
        </header>

        <label className="seletor-campo seletor-campo--nativo">
          <span className="seletor-campo-texto">
            <span className="t-apoio c-secundario">Marca</span>
            <span className="t-corpo-forte">{marcaAtiva || 'Carregando…'}</span>
          </span>
          <ChevronDown size={24} aria-hidden="true" />
          <select
            aria-label="Marca"
            value={marcaAtiva}
            onChange={(e) => {
              setMarca(e.target.value);
              setEscolhido(null);
              setBusca('');
            }}
          >
            {marcas.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>

        <div className="modelo-busca">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label={`Buscar modelo ${marcaAtiva}`}
            placeholder="Buscar modelo"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            enterKeyHint="search"
          />
        </div>

        <fieldset className="lista-modelos-grupo">
          <legend className="t-rotulo c-secundario">Modelos {marcaAtiva}</legend>
          {modelos.isError ? (
            <Erro texto={mensagemDeErro(modelos.error, 'modelos')} />
          ) : modelos.isPending ? (
            <p className="t-apoio c-secundario">Carregando os modelos…</p>
          ) : visiveis.length === 0 ? (
            <p className="lista-modelos-vazia t-corpo c-secundario">
              Nenhum modelo {marcaAtiva} com “{busca.trim()}”.
            </p>
          ) : (
            <ul className="lista-modelos">
              {visiveis.map((m) => {
                const marcado = m.id === escolhidoAtivo;
                return (
                  <li key={m.id}>
                    <label className="linha-modelo">
                      <input
                        type="radio"
                        name="modelo"
                        className="sr"
                        checked={marcado}
                        onChange={() => setEscolhido(m.id)}
                      />
                      <Opcao marcada={marcado} />
                      <span className="linha-modelo-texto">
                        <span className={marcado ? 't-corpo-forte' : 't-corpo'}>
                          {repetidos.has(m.modelo) ? nomeModelo(m) : m.modelo}
                        </span>
                        {marcado && (
                          <span className="t-apoio c-secundario">
                            {juntarPlugues(pluguesDoModelo(m))} · preenchido sozinho
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

        <button type="button" className="link-brasa" onClick={() => navegar(link('/veiculo/manual', { depois }))}>
          Não achei meu carro · informar plugue e potência
        </button>
      </div>

      <footer className="rodape-fixo">
        <Botao icone={Check} onClick={usar} disabled={!selecionado}>
          {selecionado ? `Usar ${selecionado.marca} ${selecionado.modelo}` : 'Escolha um modelo'}
        </Botao>
      </footer>
    </div>
  );
}

// ---------- 32 · Informar plugue e potência ----------
export function InformarPlugue({ usuarioId }: { usuarioId: string }) {
  const { depois } = useParametros();
  const veiculo = useVeiculo(usuarioId);
  if (veiculo.isPending) return <div className="tela" aria-busy="true" />;
  const manual = veiculo.data && !veiculo.data.modeloId ? veiculo.data : null;
  return (
    <FormularioManual
      usuarioId={usuarioId}
      depois={depois}
      inicial={{
        plugues: manual?.plugues ?? [],
        faixa: manual ? faixaDe(manual.potenciaKw) : null,
        kw: manual?.potenciaKw ?? null,
      }}
    />
  );
}

function FormularioManual({
  usuarioId,
  depois,
  inicial,
}: {
  usuarioId: string;
  depois: string;
  inicial: { plugues: TipoPlugue[]; faixa: Faixa | null; kw: number | null };
}) {
  const [apelido, setApelido] = useState(() => apelidoDoCarro(usuarioId));
  const [plugues, setPlugues] = useState<TipoPlugue[]>(inicial.plugues);
  const [faixa, setFaixa] = useState<Faixa | null>(inicial.faixa);
  const { salvar, salvando, erro, setErro } = useSalvar(usuarioId, depois);

  function enviar() {
    const p = problema(plugues, faixa);
    if (p || !faixa) return setErro(p);
    guardarApelido(usuarioId, apelido);
    salvar({ modeloId: null, potenciaKw: kwParaGravar(faixa, inicial.kw), plugues: ordenarPlugues(plugues) });
  }

  return (
    <div className="tela">
      <div className="tela-corpo manual-corpo">
        <Topo titulo="Seu veículo" />
        <header className="bloco-titulo">
          <h1 className="t-titulo-medio">Informe plugue e potência</h1>
          <p className="t-corpo c-secundario">
            Não achou o seu carro na lista? Use o manual ou a etiqueta perto da tomada de recarga.
          </p>
        </header>
        <CampoTexto
          rotulo="Nome do carro (opcional)"
          placeholder="Como você chama o seu carro"
          maxLength={40}
          autoComplete="off"
          value={apelido}
          onChange={(e) => setApelido(e.target.value)}
        />
        <fieldset className="grupo-chips">
          <legend className="t-subtitulo">Conector</legend>
          <div className="chips">
            {opcoesDePlugue(plugues).map((t) => (
              <ChipFiltro key={t} ativo={plugues.includes(t)} semIcone onClick={() => setPlugues((l) => alternar(l, t))}>
                {rotuloPlugue[t]}
              </ChipFiltro>
            ))}
          </div>
        </fieldset>
        <fieldset className="grupo-chips">
          <legend className="t-subtitulo">Potência máxima de carga</legend>
          <ChipsPotencia faixa={faixa} aoEscolher={setFaixa} />
        </fieldset>
        <p className="t-apoio c-secundario">Dá para mudar depois em Perfil › Trocar.</p>
        <Erro texto={erro} />
      </div>
      <footer className="rodape-fixo">
        <Botao icone={Check} onClick={enviar} carregando={salvando} disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar veículo'}
        </Botao>
      </footer>
    </div>
  );
}
