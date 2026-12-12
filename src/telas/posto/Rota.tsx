// Rota até o posto dentro do app: o mapa traça o caminho de carro (OSRM) e a lista mostra cada manobra.
// A navegação com voz, curva a curva, fica com o app de mapas do aparelho ("Abrir no app de mapas").
import { Suspense, useMemo, useRef } from 'react';
import { MapaBase } from '../mapa/mapaPreguicoso';
import { useLocation } from 'wouter';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  ChevronLeft,
  CornerUpLeft,
  CornerUpRight,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCw,
  Undo2,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { Botao, BotaoRedondo, ChipStatus } from '../../ui/controles';
import { usePosto } from '../../dados/posto';
import { useLocalizacao, useOnline } from '../../dados/ambiente';
import type { Posto } from '../../dados/postos';
import { distanciaM, etaMin, formatarDistancia, formatarEta, linkRota, type Ponto } from '../../lib/geo';
import { rotaOsrm, type Rota as RotaOsrm } from '../../lib/rotaOsrm';
import type { Manobra } from '../../lib/instrucoesRota';
import { voltarComTransicao } from '../../lib/transicao';
import type { ControleMapa } from '../mapa/MapaBase';
import { PostoIndisponivel } from './CheckIn';
import './posto.css';

const ICONE_MANOBRA: Record<Manobra, LucideIcon> = {
  partida: Navigation,
  chegada: MapPin,
  reto: ArrowUp,
  esquerda: CornerUpLeft,
  direita: CornerUpRight,
  'leve-esquerda': ArrowUpLeft,
  'leve-direita': ArrowUpRight,
  'acentuada-esquerda': CornerUpLeft,
  'acentuada-direita': CornerUpRight,
  retorno: Undo2,
  rotatoria: RotateCw,
};

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
// Margens do mapa: o botão de voltar em cima e a borda arredondada do painel embaixo.
const MARGENS = { topo: 72, baixo: 28 };

export function Rota({ id }: { id: string }) {
  const [, navegar] = useLocation();
  const posto = usePosto(id);
  const local = useLocalizacao();
  const online = useOnline();
  const controle = useRef<ControleMapa>(null);
  const p = posto.data;
  const destino = useMemo<Ponto | null>(() => (p ? { lat: p.lat, lng: p.lng } : null), [p]);
  const origem = local.pos;

  // Mesma chave do mapa (telas/mapa/Mapa.tsx): vindo da folha do mapa, a rota já está pronta.
  const rota = useQuery<RotaOsrm | null>({
    queryKey: ['rota', origem?.lat.toFixed(4), origem?.lng.toFixed(4), id],
    enabled: Boolean(origem && destino && online),
    // A rota que falhou (null) não fica guardada: ao abrir de novo, tenta outra vez.
    staleTime: (q) => (q.state.data ? 5 * 60_000 : 0),
    gcTime: 10 * 60_000,
    // A posição muda a cada 25 m andados: a rota anterior fica na tela até a nova chegar.
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => rotaOsrm(origem!, destino!, signal),
  });

  // Sem a rota do OSRM (falhou ou sem internet), a linha reta mostra pelo menos a direção.
  const linha = useMemo<[number, number][] | null>(() => {
    if (rota.data?.linha) return rota.data.linha;
    if (!origem || !destino || (online && rota.isPending)) return null;
    return [
      [origem.lng, origem.lat],
      [destino.lng, destino.lat],
    ];
  }, [rota.data, rota.isPending, online, origem, destino]);

  const pino = useMemo<Posto[]>(
    () =>
      p
        ? [
            {
              id: p.id,
              nome: p.nome,
              bairro: p.bairro,
              cidade: p.cidade,
              endereco: p.endereco,
              operadora: p.operadora,
              lat: p.lat,
              lng: p.lng,
              distanciaM: origem ? distanciaM(origem, p) : 0,
              plugues: p.plugues,
              potenciaKw: Math.max(0, ...p.conectores.map((c) => c.potenciaKw)),
              precoKwh: p.precoKwh,
              status: p.status,
              confirmadoEm: p.confirmadoEm,
              confirmacoes: p.confirmacoes,
            },
          ]
        : [],
    [p, origem],
  );

  if (posto.isPending) return <div className="tela" aria-busy="true" />;
  if (!p || !destino) return <PostoIndisponivel erro={posto.isError} aoTentar={() => posto.refetch()} />;

  const voltar = () => (history.length > 1 ? voltarComTransicao() : navegar(`/posto/${p.id}`, { replace: true }));
  const passos = rota.data?.passos ?? [];
  const calculando = Boolean(origem) && online && rota.isPending;
  const aproximada = Boolean(origem) && !rota.data && !calculando;
  const distancia = rota.data?.distanciaM ?? (origem ? distanciaM(origem, destino) : null);
  const minutos = rota.data?.duracaoMin ?? (distancia != null ? etaMin(distancia) : null);

  return (
    <div className="tela tela--rota">
      <div className="rota-mapa">
        <Suspense fallback={<div className="mapa-base mapa-base--carregando" />}>
          <MapaBase
            ref={controle}
            inicio={destino}
            usuario={origem}
            postos={pino}
            selecionadoId={p.id}
            rota={linha}
            raio={null}
            margens={MARGENS}
            enquadrarComUsuario
            enquadrarPostos={false}
            enquadrarRota
            aoSelecionar={() => {}}
          />
        </Suspense>
        <div className="rota-mapa-topo">
          <BotaoRedondo icone={ChevronLeft} rotulo="Voltar" fundo="claro" onClick={voltar} />
        </div>
        {origem && (
          <BotaoRedondo
            className="rota-centrar"
            icone={LocateFixed}
            rotulo="Centralizar em mim"
            fundo="claro"
            onClick={() => controle.current?.centrar(origem, 16)}
          />
        )}
      </div>

      <main className="rota-painel" aria-labelledby="rota-titulo">
        <span className="rota-alca" aria-hidden="true" />
        <header className="rota-cabeca">
          <p className="t-rotulo c-secundario">Rota de carro até</p>
          <h1 id="rota-titulo" className="t-titulo-medio">
            {p.nome}
          </h1>
          <ChipStatus status={p.status} />
        </header>

        {!origem ? (
          <section className="cartao rota-aviso">
            <LocateFixed size={22} aria-hidden="true" />
            <div className="rota-aviso-texto">
              <p className="t-corpo-forte">Ligue a localização para traçar a rota</p>
              <p className="t-apoio c-secundario">
                {local.estado === 'negada'
                  ? 'A localização está bloqueada para o Mapere. Libere nos ajustes do navegador ou do aparelho.'
                  : 'A rota sai de onde você está até o posto.'}
              </p>
              {local.estado !== 'negada' && (
                <Botao
                  className="rota-aviso-botao"
                  icone={LocateFixed}
                  carregando={local.estado === 'pedindo'}
                  onClick={local.pedir}
                >
                  Ligar localização
                </Botao>
              )}
            </div>
          </section>
        ) : (
          <section className="rota-resumo" aria-live="polite">
            {calculando ? (
              <p className="t-corpo c-secundario">Calculando a rota…</p>
            ) : (
              <>
                <p className="rota-tempo numero">
                  <span className="t-titulo">{minutos != null ? formatarEta(minutos) : '—'}</span>
                  {minutos != null && (
                    <span className="t-corpo c-secundario">chegada às {hora.format(Date.now() + minutos * 60_000)}</span>
                  )}
                </p>
                <p className="t-corpo-forte numero">
                  {distancia != null ? formatarDistancia(distancia) : ''}
                  {aproximada && <span className="c-secundario"> em linha reta</span>}
                </p>
                {!online ? (
                  <p className="rota-nota t-apoio c-secundario">
                    <WifiOff size={16} aria-hidden="true" />
                    Sem internet: o caminho pelas ruas aparece quando a conexão voltar.
                  </p>
                ) : (
                  aproximada && (
                    <div className="rota-nota-erro">
                      <p className="rota-nota t-apoio c-secundario">
                        O serviço de rotas não respondeu. O tempo é uma estimativa.
                      </p>
                      <Botao
                        tipo="secundario"
                        className="rota-tentar"
                        icone={RotateCw}
                        carregando={rota.isFetching}
                        onClick={() => rota.refetch()}
                      >
                        Tentar de novo
                      </Botao>
                    </div>
                  )
                )}
              </>
            )}
          </section>
        )}

        {passos.length > 0 && (
          <section className="rota-passos-bloco" aria-label="Passo a passo">
            <h2 className="t-rotulo c-secundario">Passo a passo</h2>
            <ol className="rota-passos">
              {passos.map((s, i) => {
                const I = ICONE_MANOBRA[s.manobra];
                return (
                  <li key={i} className={`rota-passo${s.manobra === 'chegada' ? ' rota-passo--fim' : ''}`}>
                    <span className="rota-passo-icone" aria-hidden="true">
                      <I size={20} />
                    </span>
                    <span className="rota-passo-texto">
                      <span className="t-corpo-forte">{s.instrucao}</span>
                      {s.manobra !== 'chegada' && s.distanciaM >= 10 && (
                        <span className="t-apoio c-secundario numero">por {formatarDistancia(s.distanciaM)}</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </main>

      <footer className="rodape-fixo">
        <a
          className="botao botao--secundario botao--contorno-forte"
          href={linkRota(p, p.nome)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={20} aria-hidden="true" />
          Abrir no app de mapas
        </a>
      </footer>
    </div>
  );
}
