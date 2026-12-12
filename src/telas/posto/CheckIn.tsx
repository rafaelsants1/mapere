// Telas 03 (Livre e Ocupado), 28 (Com defeito, com o motivo opcional) e 04 (Check-in feito).
import { useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronLeft, Map as IconeMapa, MapPinCheck, Users } from 'lucide-react';
import { Botao, BotaoRedondo, ChipFiltro, ChipStatus, CirculoStatus, Interruptor, Opcao } from '../../ui/controles';
import { Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { linhaDoPosto, useAlertaDoPosto, usePosto, type DetalhePosto } from '../../dados/posto';
import { gravarCheckin, novoId } from '../../dados/envios';
import { ehSemConexao, mensagemDeErro } from '../../lib/erros';
import { STATUS, linhaConfirmacao, type StatusBanco } from '../../lib/status';
import { MOTIVOS, MOTIVOS_DO_CHECKIN, type Motivo } from '../../lib/motivos';
import { comArtigo } from '../../lib/texto';
import { useVoltarAoPosto } from '../../lib/rotas';
import './posto.css';

const OPCOES: { status: StatusBanco; texto: string }[] = [
  { status: 'livre', texto: 'Tem carregador disponível e funcionando.' },
  { status: 'ocupado', texto: 'Todos em uso ou com fila.' },
  { status: 'defeito', texto: 'Quebrado, fora do ar ou não iniciou a recarga.' },
];

export function PostoIndisponivel({ erro, aoTentar }: { erro: boolean; aoTentar: () => void }) {
  const [, navegar] = useLocation();
  return (
    <div className="tela">
      <main className="tela-corpo">
        <BotaoRedondo icone={ChevronLeft} rotulo="Voltar" onClick={() => navegar('/')} />
        <h1 className="t-titulo-medio">{erro ? 'Não deu para abrir o posto' : 'Posto não encontrado'}</h1>
        <p className="t-corpo c-secundario">
          {erro ? 'Confira a internet e tente de novo.' : 'Ele pode ter saído do mapa. Volte e escolha outro.'}
        </p>
        {erro && <Botao onClick={aoTentar}>Tentar de novo</Botao>}
      </main>
    </div>
  );
}

export function CheckIn({ id, usuarioId }: { id: string; usuarioId: string }) {
  const posto = usePosto(id);
  const cliente = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<StatusBanco | null>(null);
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<StatusBanco | null>(null);
  // O id do check-in muda a cada escolha: repetir o mesmo envio não grava em dobro.
  const idEnvio = useRef<string | null>(null);

  const p = posto.data;
  if (posto.isPending) return <div className="tela" aria-busy="true" />;
  if (!p) return <PostoIndisponivel erro={posto.isError} aoTentar={() => posto.refetch()} />;
  if (feito) return <CheckInFeito posto={p} status={feito} usuarioId={usuarioId} />;

  function escolher(s: StatusBanco) {
    setStatus(s);
    if (s !== 'defeito') setMotivo(null);
    idEnvio.current = null;
  }

  function escolherMotivo(m: Motivo) {
    setMotivo((atual) => (atual === m ? null : m));
    idEnvio.current = null;
  }

  async function confirmar() {
    if (!status || enviando || !p) return;
    idEnvio.current ??= novoId();
    setEnviando(true);
    try {
      await gravarCheckin({ id: idEnvio.current, usuarioId, postoId: p.id, status, motivo }, cliente);
      setFeito(status);
    } catch (e) {
      console.error('[Mapere] gravarCheckin', e);
      toast(
        ehSemConexao(e)
          ? {
              tipo: 'erro',
              titulo: 'Sem internet',
              texto: 'O check-in vale para a hora em que é feito, então precisa de conexão. Tente de novo em instantes.',
            }
          : { tipo: 'erro', titulo: 'Não deu para registrar', texto: mensagemDeErro(e, 'checkin') },
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tela tela--envio">
      <main className="tela-corpo envio">
        <Topo titulo="Check-in" />
        <header className="bloco-titulo">
          <h1 className="t-titulo">Como está o posto agora?</h1>
          <p className="t-corpo c-secundario">{linhaDoPosto(p)}</p>
        </header>

        <div className="checkin-opcoes" role="radiogroup" aria-label="Como está o posto">
          {OPCOES.map((o) => {
            const marcada = status === o.status;
            return (
              <div key={o.status} className={`checkin-opcao${marcada ? ' checkin-opcao--marcada' : ''}`}>
                <label className="checkin-opcao-linha">
                  <input
                    type="radio"
                    name="status"
                    className="sr"
                    value={o.status}
                    checked={marcada}
                    onChange={() => escolher(o.status)}
                  />
                  <CirculoStatus status={o.status} tamanho={44} />
                  <span className="checkin-opcao-texto">
                    <span className="t-destaque">{STATUS[o.status].nome}</span>
                    <span className="t-apoio c-secundario">{o.texto}</span>
                  </span>
                  <Opcao marcada={marcada} />
                </label>
                {o.status === 'defeito' && marcada && (
                  <div className="checkin-motivos" role="group" aria-labelledby="checkin-motivos-titulo">
                    <p id="checkin-motivos-titulo" className="t-corpo-forte">
                      O que aconteceu? (opcional)
                    </p>
                    <div className="chips">
                      {MOTIVOS_DO_CHECKIN.map((m) => (
                        <ChipFiltro key={m} ativo={motivo === m} semIcone onClick={() => escolherMotivo(m)}>
                          {MOTIVOS[m].curto}
                        </ChipFiltro>
                      ))}
                    </div>
                    <p className="t-apoio c-secundario">“Não iniciou” vale para falha no app, na rede ou no pagamento.</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="nota t-apoio c-secundario">
          <Users size={18} aria-hidden="true" />
          Sua confirmação aparece para todos na hora, com o horário.
        </p>
      </main>

      <footer className="rodape-fixo">
        <Botao icone={MapPinCheck} disabled={!status || enviando} carregando={enviando} onClick={confirmar}>
          {status ? `Confirmar: ${STATUS[status].nome}` : 'Escolha como está o posto'}
        </Botao>
      </footer>
    </div>
  );
}

// ---------- 04 · Check-in feito ----------
function CheckInFeito({ posto: p, status, usuarioId }: { posto: DetalhePosto; status: StatusBanco; usuarioId: string }) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const voltar = useVoltarAoPosto(p.id);
  const alerta = useAlertaDoPosto(usuarioId, p.id);

  function mudarAlerta(ligar: boolean) {
    alerta.mudar.mutate(ligar, {
      onError: () => toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: 'Confira a internet e tente de novo.' }),
    });
  }

  return (
    <div className="tela tela--envio">
      <main className="tela-corpo envio envio--fim">
        <Topo titulo="Check-in" fechar aoVoltar={voltar} />
        <div className="envio-selo">
          <CirculoStatus status={status} tamanho={120} />
        </div>
        <header className="envio-cabeca">
          <h1 className="t-titulo">Check-in feito</h1>
          <p className="t-corpo c-secundario">
            Obrigado. Quem vem depois já vê que {comArtigo(p.nome)} {STATUS[status].frase}.
          </p>
        </header>

        <section className="cartao envio-cartao" aria-label="Agora no mapa">
          <p className="t-rotulo c-secundario">Agora no mapa</p>
          <div className="envio-agora">
            <ChipStatus status={p.status} />
            <span className="t-apoio">{linhaConfirmacao(p.status, p.confirmadoEm, p.confirmacoes)}</span>
          </div>
        </section>

        <section className="cartao envio-alerta">
          <Bell size={22} aria-hidden="true" />
          <span className="envio-alerta-texto">
            <span className="t-corpo-forte">Avisar quando mudar</span>
            <span className="t-apoio c-secundario">O alerta chega no celular se o status deste posto mudar.</span>
          </span>
          <Interruptor ligado={alerta.ligado} aoMudar={mudarAlerta} rotulo="Avisar quando mudar" disabled={alerta.carregando} />
        </section>
      </main>

      <footer className="rodape-fixo">
        <Botao icone={IconeMapa} onClick={() => navegar(`/?centro=${p.lat},${p.lng}&posto=${p.id}`)}>
          Ver no mapa
        </Botao>
        <Botao tipo="secundario" className="botao--contorno-forte" icone={ChevronLeft} onClick={voltar}>
          Voltar ao posto
        </Botao>
      </footer>
    </div>
  );
}
