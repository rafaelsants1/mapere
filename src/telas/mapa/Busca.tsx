// Tela 15 · Busca: bairros e nomes dos postos em volta do ponto do mapa (plano: sem geocodificação externa), com a
// lista ou o mapa.
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { ArrowRight, ChevronLeft, Map as IconeMapa, Search } from 'lucide-react';
import { BotaoRedondo, ChipStatus } from '../../ui/controles';
import { NavegacaoInferior } from '../../ui/estrutura';
import { useSessao } from '../../dados/contextoSessao';
import { normalizar, useVeiculo } from '../../dados/veiculo';
import { useLocalizacao } from '../../dados/ambiente';
import { passaNoFiltro, pluguesDoFiltro, useFiltros, usePostosProximos, type Posto } from '../../dados/postos';
import { CENTRO_ARACAJU, distanciaM, formatarDistancia, pontoDaUrl, type Ponto } from '../../lib/geo';
import { linhaConfirmacao } from '../../lib/status';
import { ChipsRapidos } from './ChipsRapidos';
import './mapa.css';

// A busca cobre a cidade toda em volta do ponto, não só o raio do mapa.
const RAIO_BUSCA_KM = 30;

interface Bairro {
  nome: string;
  cidade: string;
  centro: Ponto;
  total: number;
}

function bairrosQueBatem(postos: Posto[], termo: string): Bairro[] {
  if (!termo) return [];
  const grupos = new Map<string, Posto[]>();
  for (const p of postos) {
    if (!p.bairro || !normalizar(p.bairro).includes(termo)) continue;
    const chave = `${p.bairro}|${p.cidade}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), p]);
  }
  return [...grupos.values()]
    .map((lista) => ({
      nome: lista[0].bairro,
      cidade: lista[0].cidade,
      centro: {
        lat: lista.reduce((s, p) => s + p.lat, 0) / lista.length,
        lng: lista.reduce((s, p) => s + p.lng, 0) / lista.length,
      },
      total: lista.length,
    }))
    .sort(
      (a, b) => Number(normalizar(b.nome).startsWith(termo)) - Number(normalizar(a.nome).startsWith(termo)) || b.total - a.total,
    )
    .slice(0, 3);
}

export function Busca() {
  const [, navegar] = useLocation();
  const parametros = new URLSearchParams(useSearch());
  const [texto, setTexto] = useState(parametros.get('q') ?? '');
  // ?perto= é o que o mapa mostrava (a pessoa, o bairro escolhido ou onde ela arrastou).
  const pertoUrl = parametros.get('perto');
  const perto = useMemo(() => pontoDaUrl(pertoUrl), [pertoUrl]);
  const termo = normalizar(useDeferredValue(texto).trim());
  const { usuarioId } = useSessao();
  const veiculo = useVeiculo(usuarioId);
  const doCarro = veiculo.data?.plugues.length ? veiculo.data.plugues : null;
  const [filtros, setFiltros] = useFiltros();
  const { pos } = useLocalizacao();
  // Sem o ponto do mapa (link direto para /busca), a pessoa ou o centro de Aracaju.
  const centro = perto ?? pos ?? CENTRO_ARACAJU;
  const postos = usePostosProximos(centro, RAIO_BUSCA_KM);
  // A distância mostrada é a partir da pessoa, quando se sabe onde ela está (como no mapa).
  const origem = pos ?? centro;

  const bairros = useMemo(() => bairrosQueBatem(postos.data ?? [], termo), [postos.data, termo]);
  // Com um bairro achado, a lista são os postos perto dele (como na 15); sem bairro, os que batem pelo nome ou endereço.
  const bairro = bairros[0] ?? null;
  const resultados = useMemo(() => {
    const lista = (postos.data ?? []).filter((p) => {
      if (!passaNoFiltro(p, filtros, doCarro)) return false;
      if (!termo || bairro) return true;
      return [p.nome, p.bairro, p.endereco, p.operadora].some((campo) => campo && normalizar(campo).includes(termo));
    });
    const ordem = bairro?.centro ?? centro;
    return lista
      .map((p) => ({ ...p, distanciaM: distanciaM(origem, p), ordem: distanciaM(ordem, p) }))
      .sort((a, b) => a.ordem - b.ordem);
  }, [postos.data, filtros, doCarro, termo, origem, centro, bairro]);

  const compativeis = pluguesDoFiltro(filtros, doCarro) !== null;
  const contagem = `${resultados.length} ${resultados.length === 1 ? 'posto' : 'postos'}${compativeis ? (resultados.length === 1 ? ' compatível' : ' compatíveis') : ''}`;

  function escrever(v: string) {
    setTexto(v);
    const novos = new URLSearchParams();
    if (v) novos.set('q', v);
    if (pertoUrl) novos.set('perto', pertoUrl);
    const consulta = novos.toString(); // .size não existe no Safari 16
    navegar(consulta ? `/busca?${consulta}` : '/busca', { replace: true });
  }

  function verNoMapa() {
    const alvo = bairro?.centro ?? (resultados[0] ? { lat: resultados[0].lat, lng: resultados[0].lng } : null);
    navegar(alvo ? `/?centro=${alvo.lat.toFixed(5)},${alvo.lng.toFixed(5)}` : '/');
  }

  return (
    <div className="tela tela--com-nav">
      <main className="tela-corpo busca">
        <div className="busca-linha">
          <BotaoRedondo icone={ChevronLeft} rotulo="Voltar para o mapa" onClick={() => navegar('/')} />
          <label className="busca-campo">
            <Search size={18} aria-hidden="true" />
            <span className="sr">Buscar endereço ou bairro</span>
            <input
              type="search"
              className="t-corpo-forte"
              placeholder="Buscar endereço ou bairro"
              value={texto}
              onChange={(e) => escrever(e.target.value)}
              autoFocus
              enterKeyHint="search"
              autoComplete="off"
            />
          </label>
        </div>

        <ChipsRapidos
          fundo="escuro"
          cargaRapida={false}
          filtros={filtros}
          aoMudar={setFiltros}
          doCarro={doCarro}
          kwDoCarro={veiculo.data?.potenciaKw ?? null}
          temConta={Boolean(usuarioId)}
        />

        {bairros.map((b) => (
          <Link
            key={`${b.nome}|${b.cidade}`}
            href={`/?centro=${b.centro.lat.toFixed(5)},${b.centro.lng.toFixed(5)}`}
            className="busca-bairro"
          >
            <IconeMapa size={22} aria-hidden="true" />
            <span className="busca-bairro-texto">
              <span className="t-corpo-forte">
                {b.nome}, {b.cidade}
              </span>
              <span className="t-apoio c-secundario">Bairro · centralizar o mapa aqui</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ))}

        <div className="busca-cabecalho">
          <p className="t-rotulo c-secundario" aria-live="polite">
            {postos.isPending ? 'Procurando…' : contagem}
          </p>
          <div className="alternar" role="group" aria-label="Ver resultados em">
            <button type="button" className="alternar-opcao alternar-opcao--ativa" aria-pressed="true">
              Lista
            </button>
            <button type="button" className="alternar-opcao" aria-pressed="false" onClick={verNoMapa}>
              Mapa
            </button>
          </div>
        </div>

        {postos.isError && !postos.data && (
          <p className="aviso-erro" role="alert">
            Não deu para carregar os postos. Confira a internet e tente de novo.
          </p>
        )}

        {postos.data && resultados.length === 0 && (
          <div className="busca-vazia">
            <p className="t-corpo-forte">
              {termo ? `Nada encontrado para “${texto.trim()}”.` : 'Nenhum posto com esses filtros.'}
            </p>
            <p className="t-apoio c-secundario">
              {termo
                ? 'Tente outro bairro ou o nome do posto. Os filtros acima também contam.'
                : 'Desligue um filtro acima para ver mais.'}
            </p>
          </div>
        )}

        <ul className="busca-lista">
          {resultados.map((p) => (
            <li key={p.id}>
              <Link href={`/posto/${p.id}`} className="cartao busca-posto">
                <span className="t-subtitulo">{p.nome}</span>
                <span className="busca-posto-status">
                  <ChipStatus status={p.status} />
                  <span className="t-apoio c-secundario">{linhaConfirmacao(p.status, p.confirmadoEm, p.confirmacoes)}</span>
                </span>
                <span className="t-apoio c-secundario numero">
                  {formatarDistancia(p.distanciaM)}
                  {p.bairro ? ` · ${p.bairro}` : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <NavegacaoInferior ativa="mapa" />
    </div>
  );
}
