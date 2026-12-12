// Tela 01 · Mapa, com os estados 25 (sem localização), 20 (sem conexão) e 21 (nenhum posto).
import { Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { MapaBase } from './mapaPreguicoso';
import { useLocation, useSearch } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  LocateFixed,
  MapPinOff,
  Navigation,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
  WifiOff,
} from 'lucide-react';
import { CENTRO_ARACAJU, distanciaM, etaMin, formatarDistancia, formatarEta, type Ponto } from '../../lib/geo';
import { rotaOsrm } from '../../lib/rotaOsrm';
import { confirmadoPor, tempoRelativo } from '../../lib/status';
import { Botao, BotaoRedondo, ChipStatus } from '../../ui/controles';
import { NavegacaoInferior } from '../../ui/estrutura';
import { FolhaInferior } from '../../ui/FolhaInferior';
import { useSessao } from '../../dados/contextoSessao';
import { useVeiculo } from '../../dados/veiculo';
import { useLocalizacao, useOnline } from '../../dados/ambiente';
import {
  FILTROS_LIMPOS,
  FILTROS_PADRAO,
  pluguesDoFiltro,
  RAIO_KM,
  filtrosAtivos,
  passaNoFiltro,
  useFiltros,
  usePostosProximos,
  type Posto,
} from '../../dados/postos';
import { usePreCarregarPosto } from '../../dados/posto';
import type { ControleMapa } from './MapaBase';
import { ChipsRapidos } from './ChipsRapidos';
import './mapa.css';

// Margens do mapa: abaixo da busca e dos chips (o centro útil fica entre eles e a folha).
const TOPO_MAPA = 172;

function lerCentroDaUrl(valor: string | null): Ponto | null {
  const [lat, lng] = (valor ?? '').split(',').map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) && valor ? { lat, lng } : null;
}

export function Mapa() {
  const [, navegar] = useLocation();
  const busca = new URLSearchParams(useSearch());
  const centroUrl = lerCentroDaUrl(busca.get('centro'));
  // ?posto= vem do "Ver no mapa" do check-in (04): o posto já abre escolhido.
  const postoUrl = busca.get('posto');
  const { usuarioId } = useSessao();
  const veiculo = useVeiculo(usuarioId);
  const doCarro = veiculo.data?.plugues.length ? veiculo.data.plugues : null;
  const [filtros, setFiltros] = useFiltros();
  const local = useLocalizacao();
  const online = useOnline();
  const controle = useRef<ControleMapa>(null);

  // Onde a consulta é feita: o bairro da busca, a pessoa ou o centro de Aracaju. Muda ao arrastar longe.
  const [centroArrastado, setCentroArrastado] = useState<Ponto | null>(null);
  // Ponto que a pessoa escolheu ver (bairro da busca ou mapa arrastado); sem ele, a referência é ela mesma.
  const centroEscolhido = centroArrastado ?? centroUrl;
  const centroConsulta = centroEscolhido ?? local.pos ?? CENTRO_ARACAJU;
  const postos = usePostosProximos(centroConsulta);
  const [escolhido, setEscolhido] = useState<string | null>(postoUrl);
  const [folha, setFolha] = useState(320);
  // Muda a cada toque num pino: a folha, se estiver fora da tela, volta. O "Ver no mapa" (?posto=) já abre com ela.
  const [abrirFolha, setAbrirFolha] = useState(postoUrl ? 1 : 0);
  const aoSelecionar = useCallback((id: string) => {
    setEscolhido(id);
    setAbrirFolha((n) => n + 1);
  }, []);
  // Se algum pino cabe na área útil do mapa; o MapaBase avisa a cada movimento da câmera.
  const [postoAVista, setPostoAVista] = useState(true);

  // Ordem pela proximidade do centro da consulta; a distância exibida é a partir da pessoa, quando se sabe onde ela está.
  const latC = centroConsulta.lat;
  const lngC = centroConsulta.lng;
  const visiveis = useMemo(() => {
    const centro = { lat: latC, lng: lngC };
    return (postos.data ?? [])
      .filter((p) => passaNoFiltro(p, filtros, doCarro))
      .map((p) => ({
        ...p,
        status: online ? p.status : ('seminfo' as const),
        distanciaM: distanciaM(local.pos ?? centro, p),
        ordem: distanciaM(centro, p),
      }))
      .sort((a, b) => a.ordem - b.ordem);
  }, [postos.data, filtros, doCarro, online, latC, lngC, local.pos]);

  const semLocal = !local.pos && !centroEscolhido;
  // Um filtro pode esconder o posto que a pessoa tocou: aí ele deixa de valer como escolhido.
  const escolhidoVisivel = escolhido && visiveis.some((p) => p.id === escolhido) ? escolhido : null;
  const selecionado: Posto | null = visiveis.find((p) => p.id === escolhidoVisivel) ?? (semLocal ? null : (visiveis[0] ?? null));

  const rota = useQuery({
    queryKey: ['rota', local.pos?.lat.toFixed(4), local.pos?.lng.toFixed(4), selecionado?.id],
    enabled: Boolean(local.pos && selecionado && online),
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    queryFn: ({ signal }) => rotaOsrm(local.pos!, selecionado!, signal),
  });

  const aoMover = useCallback(
    (c: Ponto) => {
      // Só busca de novo quando o mapa vai para longe do centro da última consulta.
      if (distanciaM(c, centroConsulta) > (RAIO_KM * 1000) / 2) setCentroArrastado(c);
    },
    [centroConsulta],
  );

  const carregou = postos.isSuccess || postos.data !== undefined;
  const vazio = carregou && visiveis.length === 0;
  const totalSemFiltro = postos.data?.length ?? 0;
  const raio = useMemo(() => (vazio ? { centro: { lat: latC, lng: lngC }, km: RAIO_KM } : null), [vazio, latC, lngC]);
  const ativos = filtrosAtivos(filtros);
  // O número no botão conta só o que os chips não mostram (potência e conectores escolhidos na 06).
  const escondidos =
    Number(filtros.potencia !== 'qualquer') + Number(Array.isArray(filtros.plugues) && filtros.plugues.length > 0);

  // Sem rede, a folha avisa e o mapa não destaca posto nem rota (o status pode ter mudado).
  const mostrandoPosto = selecionado != null && online && (escolhidoVisivel != null || !semLocal);
  usePreCarregarPosto(mostrandoPosto ? selecionado.id : null);
  let conteudo;
  let rotuloFolha = 'Posto mais próximo';
  if (mostrandoPosto) {
    const dist = rota.data?.distanciaM ?? selecionado.distanciaM;
    const tempo = rota.data?.duracaoMin ?? etaMin(selecionado.distanciaM);
    const rotulo =
      escolhidoVisivel && (escolhidoVisivel !== visiveis[0]?.id || escolhidoVisivel === postoUrl)
        ? 'Posto escolhido'
        : centroEscolhido
          ? 'Mais perto desta área'
          : 'Mais próximo de você';
    rotuloFolha = rotulo;
    conteudo = (
      <div className="folha-posto">
        <p className="t-corpo c-secundario">{rotulo}</p>
        <h2 className="t-titulo-medio folha-titulo">{selecionado.nome}</h2>
        <div className="folha-extra">
          <div className="folha-linha">
            <p className="t-botao numero">
              {/* Sem a posição da pessoa, a distância seria a partir do centro da busca: mostra o bairro. */}
              {local.pos ? `${formatarDistancia(dist)} · ${formatarEta(tempo)}` : selecionado.bairro || selecionado.endereco}
            </p>
            <ChipStatus status={selecionado.status} />
          </div>
          <p className="folha-confirmacao t-corpo c-secundario">
            <Users size={16} aria-hidden="true" />
            {online
              ? confirmadoPor(selecionado.status, selecionado.confirmadoEm, selecionado.confirmacoes)
              : 'Status desatualizado: sem internet'}
          </p>
          <div className="folha-acoes">
            <Botao icone={ArrowRight} onClick={() => navegar(`/posto/${selecionado.id}`)}>
              Ver posto
            </Botao>
            {local.pos && (
              <BotaoRedondo
                icone={Navigation}
                rotulo={`Ver rota até ${selecionado.nome}`}
                fundo="claro"
                className="folha-rota"
                onClick={() => navegar(`/posto/${selecionado.id}/rota`)}
              />
            )}
          </div>
        </div>
      </div>
    );
  } else if (!online) {
    rotuloFolha = 'Sem conexão';
    conteudo = (
      <div className="folha-estado">
        <h2 className="t-titulo-medio">Você está sem conexão</h2>
        <div className="folha-extra">
          <p className="t-corpo c-secundario">
            Os postos aparecem como Sem informação porque o status pode ter mudado. Um check-in feito agora fica guardado e vai
            quando a conexão voltar.
          </p>
          <Botao onClick={() => postos.refetch()}>Tentar de novo</Botao>
        </div>
      </div>
    );
  } else if (semLocal) {
    rotuloFolha = 'Sem localização';
    conteudo = (
      <div className="folha-estado">
        <p className="t-rotulo c-secundario">Mostrando o centro de Aracaju</p>
        <h2 className="t-titulo-medio">Não sabemos onde você está</h2>
        <div className="folha-extra">
          <p className="t-corpo c-secundario">
            Ligue a localização para ver a distância e o tempo até cada posto, ou busque um bairro.
          </p>
          <Botao icone={LocateFixed} onClick={local.pedir} carregando={local.estado === 'pedindo'}>
            {local.estado === 'negada' ? 'Tentar ligar de novo' : 'Ligar localização'}
          </Botao>
          <Botao tipo="secundario" className="botao--contorno-forte" icone={Search} onClick={() => navegar('/busca')}>
            Buscar bairro
          </Botao>
          {local.estado === 'negada' && (
            <p className="t-apoio c-secundario">
              A localização está bloqueada. Libere nas configurações do navegador para este site.
            </p>
          )}
        </div>
      </div>
    );
  } else if (postos.isError && !carregou) {
    rotuloFolha = 'Erro';
    conteudo = (
      <div className="folha-estado">
        <h2 className="t-titulo-medio">Não deu para carregar os postos</h2>
        <div className="folha-extra">
          <p className="t-corpo c-secundario">Confira a internet e tente de novo.</p>
          <Botao icone={RefreshCw} onClick={() => postos.refetch()}>
            Tentar de novo
          </Botao>
        </div>
      </div>
    );
  } else if (vazio) {
    rotuloFolha = 'Nenhum posto';
    // Quantos postos o filtro de status escondeu (os que passam em todo o resto: conector, potência, carga rápida).
    const semStatus = { ...filtros, soLivres: false, ultimaHora: false };
    const escondidosPeloStatus = (postos.data ?? []).filter((p) => passaNoFiltro(p, semStatus, doCarro)).length;
    const filtroDeStatus = filtros.soLivres || filtros.ultimaHora;
    // "Limpar filtros" volta ao padrão (conectores do carro); se ainda assim não sobra nada, tira o conector também.
    const padraoMostra = (postos.data ?? []).some((p) => passaNoFiltro(p, FILTROS_PADRAO, doCarro));
    const n = filtroDeStatus ? escondidosPeloStatus : totalSemFiltro;
    const plural = n === 1 ? '1 posto' : `${n} postos`;
    const compat = doCarro && pluguesDoFiltro(filtros, doCarro) ? (n === 1 ? ' compatível' : ' compatíveis') : '';
    let texto = `Ainda não há postos cadastrados num raio de ${RAIO_KM} km.`;
    if (filtroDeStatus && n > 0)
      texto = `Num raio de ${RAIO_KM} km, ${plural}${compat} ${n === 1 ? 'está' : 'estão'} ${
        filtros.soLivres
          ? 'ocupado' + (n === 1 ? '' : 's') + ', com defeito ou sem confirmação recente'
          : 'sem confirmação na última hora'
      }.`;
    else if (n > 0) texto = `Num raio de ${RAIO_KM} km, ${plural} ${n === 1 ? 'fica' : 'ficam'} de fora com esses filtros.`;
    conteudo = (
      <div className="folha-estado">
        <h2 className="t-titulo-medio">
          {filtros.soLivres ? 'Nenhum posto livre com esses filtros' : 'Nenhum posto com esses filtros'}
        </h2>
        <div className="folha-extra">
          <p className="t-corpo c-secundario">{texto}</p>
          {filtroDeStatus && escondidosPeloStatus > 0 && (
            <Botao onClick={() => setFiltros(semStatus)}>Mostrar todos os status</Botao>
          )}
          {totalSemFiltro > 0 && (
            <Botao
              tipo={filtroDeStatus && escondidosPeloStatus > 0 ? 'secundario' : 'principal'}
              className="botao--contorno-forte"
              onClick={() => setFiltros(padraoMostra ? FILTROS_PADRAO : FILTROS_LIMPOS)}
            >
              Limpar filtros
            </Botao>
          )}
        </div>
      </div>
    );
  } else {
    conteudo = (
      <div className="folha-estado" aria-busy="true">
        <p className="t-corpo c-secundario">Procurando postos perto de você…</p>
      </div>
    );
  }

  return (
    <div className={`mapa-tela${online ? '' : ' mapa-tela--offline'}`} style={{ '--folha': `${folha}px` } as React.CSSProperties}>
      <Suspense fallback={<div className="mapa-base mapa-base--carregando" />}>
        <MapaBase
          ref={controle}
          inicio={centroConsulta}
          usuario={local.pos}
          postos={visiveis}
          selecionadoId={mostrandoPosto ? selecionado.id : null}
          rota={mostrandoPosto ? (rota.data?.linha ?? null) : null}
          raio={raio}
          margens={{ topo: TOPO_MAPA, baixo: folha }}
          enquadrarComUsuario={!centroEscolhido}
          enquadrarPostos={semLocal}
          aoSelecionar={aoSelecionar}
          aoMover={aoMover}
          aoVerPostos={setPostoAVista}
        />
      </Suspense>

      <header className={`mapa-topo${online ? '' : ' mapa-topo--offline'}`}>
        <div className="mapa-busca-linha">
          <button type="button" className="mapa-busca" onClick={() => navegar('/busca')}>
            <Search size={18} aria-hidden="true" />
            <span>Buscar endereço ou bairro</span>
          </button>
          <span className="mapa-filtros">
            <BotaoRedondo
              icone={SlidersHorizontal}
              rotulo={ativos ? `Filtros, ${ativos} ${ativos === 1 ? 'ligado' : 'ligados'}` : 'Filtros'}
              fundo="noite"
              onClick={() => navegar('/filtros')}
            />
            {escondidos > 0 && (
              <span className="mapa-filtros-conta numero" aria-hidden="true">
                {escondidos}
              </span>
            )}
          </span>
        </div>
        {!online && (
          <p className="mapa-aviso t-corpo-forte" role="status">
            <WifiOff size={18} aria-hidden="true" />
            Sem internet · mapa salvo {postos.dataUpdatedAt ? tempoRelativo(new Date(postos.dataUpdatedAt).toISOString()) : ''}
          </p>
        )}
        {online && (
          <ChipsRapidos
            fundo="claro"
            filtros={filtros}
            aoMudar={setFiltros}
            doCarro={doCarro}
            kwDoCarro={veiculo.data?.potenciaKw ?? null}
            temConta={Boolean(usuarioId)}
          />
        )}
        {/* Há postos na área buscada, mas nenhum cabe na vista (mapa arrastado ou longe deles). */}
        {online && !vazio && visiveis.length > 0 && !postoAVista && (
          <p className="mapa-aviso mapa-aviso--vista t-corpo-forte" role="status">
            <MapPinOff size={18} aria-hidden="true" />
            <span className="mapa-aviso-texto">Nenhum posto à vista</span>
            <button type="button" className="link-brasa mapa-aviso-acao" onClick={() => controle.current?.mostrarMaisPerto()}>
              Ver o mais perto
            </button>
          </p>
        )}
      </header>

      {online && (
        <div className="mapa-controles">
          <BotaoRedondo icone={Plus} rotulo="Aproximar" fundo="claro" onClick={() => controle.current?.aproximar()} />
          <BotaoRedondo
            icone={LocateFixed}
            rotulo="Mostrar onde estou"
            fundo="claro"
            onClick={() => {
              if (local.pos) {
                setCentroArrastado(null);
                setEscolhido(null);
                if (centroUrl || postoUrl) navegar('/', { replace: true });
                controle.current?.centrar(local.pos, 15);
              } else local.pedir();
            }}
          />
        </div>
      )}

      <FolhaInferior
        rotulo={rotuloFolha}
        resumo={mostrandoPosto ? selecionado.nome : undefined}
        abrir={abrirFolha}
        aoMudarAltura={setFolha}
      >
        {conteudo}
      </FolhaInferior>

      <NavegacaoInferior ativa="mapa" semFundo />
    </div>
  );
}
