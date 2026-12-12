// Telas 05 (Formulário), 17 (Relato enviado) e 26 (Erro de conexão) · Reportar problema.
// Sem internet, o relato vai para a fila do aparelho e a 26 aparece; a fila manda sozinha quando
// a rede volta (useFilaDeRelatos no App). Abrir o relato de um posto com relato na fila mostra a 26.
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Camera, Flag, Map as IconeMapa, Trash2, WifiOff } from 'lucide-react';
import { Botao, CaixaMarcar, ChipStatus, Interruptor } from '../../ui/controles';
import { Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { useAlertaDoPosto, usePosto, useRelatos, type DetalhePosto } from '../../dados/posto';
import { useFiltros } from '../../dados/postos';
import {
  enviarRelato,
  guardarPendente,
  marcarRelatoNaTela,
  novoId,
  tirarPendente,
  usePendentes,
  type RelatoPendente,
} from '../../dados/envios';
import { reduzirFoto } from '../../lib/foto';
import { mensagemDeErro } from '../../lib/erros';
import { MOTIVOS, ORDEM_MOTIVOS, type Motivo } from '../../lib/motivos';
import { tempoRelativo } from '../../lib/status';
import { comArtigo, emNome } from '../../lib/texto';
import { useVoltarAoPosto } from '../../lib/rotas';
import { PostoIndisponivel } from './CheckIn';
import './posto.css';

const LIMITE_TEXTO = 500;
const DUAS_HORAS = 2 * 60 * 60 * 1000;

export function Reportar({ id, usuarioId }: { id: string; usuarioId: string }) {
  const posto = usePosto(id);
  const pendentes = usePendentes();
  // Relato deste posto que já estava na fila: a tela abre na 26 com ele.
  const [mostrado, setMostrado] = useState<RelatoPendente | null>(
    () => pendentes.find((r) => r.postoId === id && r.usuarioId === usuarioId) ?? null,
  );
  const [enviado, setEnviado] = useState<RelatoPendente | null>(null);
  const [descartado, setDescartado] = useState(false);

  const p = posto.data;
  if (posto.isPending) return <div className="tela" aria-busy="true" />;
  if (!p) return <PostoIndisponivel erro={posto.isError} aoTentar={() => posto.refetch()} />;

  if (enviado) return <RelatoEnviado posto={p} relato={enviado} usuarioId={usuarioId} />;
  if (mostrado) {
    const naFila = pendentes.some((r) => r.id === mostrado.id);
    // Saiu da fila sem ser descartado: a fila mandou enquanto a 26 estava aberta.
    if (!naFila && !descartado) return <RelatoEnviado posto={p} relato={mostrado} usuarioId={usuarioId} />;
    return <RelatoNaFila posto={p} relato={mostrado} aoDescartar={() => setDescartado(true)} />;
  }
  return <Formulario posto={p} usuarioId={usuarioId} aoEnviar={setEnviado} aoGuardar={setMostrado} />;
}

// ---------- 05 · Formulário ----------
function Formulario({
  posto: p,
  usuarioId,
  aoEnviar,
  aoGuardar,
}: {
  posto: DetalhePosto;
  usuarioId: string;
  aoEnviar: (r: RelatoPendente) => void;
  aoGuardar: (r: RelatoPendente) => void;
}) {
  const cliente = useQueryClient();
  const toast = useToast();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const campoFoto = useRef<HTMLInputElement>(null);

  async function escolherFoto(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    setPreparandoFoto(true);
    try {
      setFoto(await reduzirFoto(arquivo));
    } catch (e) {
      console.error('[Mapere] reduzirFoto', e);
      toast({ tipo: 'erro', titulo: 'Não deu para usar essa foto', texto: 'Tente outra, em JPEG ou PNG.' });
    } finally {
      setPreparandoFoto(false);
    }
  }

  async function enviar() {
    if (!motivo || enviando) return;
    const relato: RelatoPendente = {
      id: novoId(),
      checkinId: novoId(),
      usuarioId,
      postoId: p.id,
      postoNome: p.nome,
      motivo,
      descricao: texto.trim() || null,
      foto,
      criadoEm: Date.now(),
    };
    setEnviando(true);
    const res = await enviarRelato(relato, cliente);
    setEnviando(false);
    if (res.ok) return aoEnviar(relato);
    if (res.semConexao) {
      if (guardarPendente(relato)) return aoGuardar(relato);
      toast({
        tipo: 'erro',
        titulo: 'Sem internet',
        texto: 'E o relato não coube na memória deste celular. Tente de novo quando a internet voltar.',
      });
      return;
    }
    toast({ tipo: 'erro', titulo: 'Não deu para enviar', texto: mensagemDeErro(res.erro, 'relato') });
  }

  return (
    <div className="tela tela--envio">
      <main className="tela-corpo envio">
        <Topo titulo="Reportar problema" />
        <header className="bloco-titulo">
          <h1 className="t-titulo">O que aconteceu?</h1>
          <p className="t-corpo c-secundario">Marque o que você viu {emNome(p.nome)}. Seu relato ajuda a atualizar o status.</p>
        </header>

        <div className="relato-motivos" role="radiogroup" aria-label="O que aconteceu">
          {ORDEM_MOTIVOS.map((m) => {
            const marcado = motivo === m;
            return (
              <label key={m} className={`relato-motivo${marcado ? ' relato-motivo--marcado' : ''}`}>
                <input type="radio" name="motivo" className="sr" value={m} checked={marcado} onChange={() => setMotivo(m)} />
                <CaixaMarcar marcada={marcado} />
                <span className={marcado ? 't-corpo-forte' : 't-corpo'}>{MOTIVOS[m].nome}</span>
              </label>
            );
          })}
        </div>

        <label className="relato-texto">
          <span className="sr">Conte mais (opcional)</span>
          <textarea
            placeholder="Conte mais (opcional)"
            rows={3}
            maxLength={LIMITE_TEXTO}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>

        <input
          ref={campoFoto}
          type="file"
          accept="image/*"
          className="sr"
          tabIndex={-1}
          aria-hidden="true"
          onChange={escolherFoto}
        />
        {foto ? (
          <div className="relato-foto">
            <img src={foto} alt="Foto anexada ao relato" />
            <button type="button" className="relato-foto-tirar" onClick={() => setFoto(null)}>
              <Trash2 size={18} aria-hidden="true" />
              Tirar a foto
            </button>
          </div>
        ) : (
          <Botao
            tipo="secundario"
            className="botao--contorno-forte"
            icone={Camera}
            disabled={preparandoFoto}
            carregando={preparandoFoto}
            onClick={() => campoFoto.current?.click()}
          >
            {preparandoFoto ? 'Preparando a foto…' : 'Adicionar foto'}
          </Botao>
        )}
      </main>

      <footer className="rodape-fixo">
        <Botao icone={Flag} disabled={!motivo || enviando || preparandoFoto} carregando={enviando} onClick={enviar}>
          {motivo ? 'Enviar relato' : 'Marque o que aconteceu'}
        </Botao>
      </footer>
    </div>
  );
}

function Resumo({ relato }: { relato: RelatoPendente }) {
  return (
    <dl className="envio-resumo">
      <dt className="t-apoio c-secundario">Motivo</dt>
      <dd className="t-corpo-forte">{MOTIVOS[relato.motivo].nome}</dd>
      <dt className="t-apoio c-secundario">Foto</dt>
      <dd className="t-corpo-forte">{relato.foto ? '1 anexada' : 'Nenhuma'}</dd>
    </dl>
  );
}

// ---------- 17 · Relato enviado ----------
function RelatoEnviado({ posto: p, relato, usuarioId }: { posto: DetalhePosto; relato: RelatoPendente; usuarioId: string }) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const voltar = useVoltarAoPosto(p.id);
  const alerta = useAlertaDoPosto(usuarioId, p.id);
  const relatos = useRelatos(p.id, true);
  const [filtros, setFiltros] = useFiltros();

  const [agora] = useState(() => Date.now());
  const nasDuasHoras = (relatos.data ?? []).filter((r) => agora - new Date(r.criadoEm).getTime() <= DUAS_HORAS).length;
  const linha = ['Agora', nasDuasHoras > 0 && `${nasDuasHoras === 1 ? '1 relato' : `${nasDuasHoras} relatos`} nas últimas 2 h`]
    .filter(Boolean)
    .join(' · ');

  function mudarAlerta(ligar: boolean) {
    alerta.mudar.mutate(ligar, {
      onError: () => toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: 'Confira a internet e tente de novo.' }),
    });
  }

  function verLivres() {
    setFiltros({ ...filtros, soLivres: true });
    navegar(`/?centro=${p.lat},${p.lng}`);
  }

  return (
    <div className="tela tela--envio">
      <main className="tela-corpo envio envio--fim">
        <Topo titulo="Reportar problema" fechar aoVoltar={voltar} />
        <div className="envio-selo envio-selo--icone" aria-hidden="true">
          <Flag size={30} />
        </div>
        <header className="envio-cabeca">
          <h1 className="t-titulo-medio">Relato enviado</h1>
          <p className="t-corpo c-secundario">Obrigado. Quem abrir {comArtigo(p.nome)} agora já vê o aviso.</p>
        </header>

        <section className="cartao envio-cartao" aria-label="Seu relato">
          <p className="t-rotulo c-secundario">Seu relato</p>
          <Resumo relato={relato} />
        </section>

        <section className="cartao envio-cartao" aria-label="Agora no mapa">
          <p className="t-rotulo c-secundario">Agora no mapa</p>
          <div className="envio-agora">
            <ChipStatus status={p.status} />
            <span className="t-apoio">{p.status === 'defeito' ? linha : tempoRelativo(p.confirmadoEm)}</span>
          </div>
        </section>

        <section className="cartao envio-alerta">
          <Bell size={22} aria-hidden="true" />
          <span className="envio-alerta-texto">
            <span className="t-corpo-forte">Avisar quando voltar a funcionar</span>
            <span className="t-apoio c-secundario">Você recebe um alerta se alguém confirmar Livre.</span>
          </span>
          <Interruptor
            ligado={alerta.ligado}
            aoMudar={mudarAlerta}
            rotulo="Avisar quando voltar a funcionar"
            disabled={alerta.carregando}
          />
        </section>
      </main>

      <footer className="rodape-fixo">
        <Botao icone={IconeMapa} onClick={verLivres}>
          Ver postos livres perto
        </Botao>
        <Botao tipo="secundario" className="botao--contorno-forte" onClick={voltar}>
          Voltar ao posto
        </Botao>
      </footer>
    </div>
  );
}

// ---------- 26 · Erro de conexão ----------
function RelatoNaFila({
  posto: p,
  relato,
  aoDescartar,
}: {
  posto: DetalhePosto;
  relato: RelatoPendente;
  aoDescartar: () => void;
}) {
  const cliente = useQueryClient();
  const toast = useToast();
  const voltar = useVoltarAoPosto(p.id);
  const [tentando, setTentando] = useState(false);

  // Enquanto a 26 estiver aberta, o envio feito pela fila aparece aqui (vira a 17), sem toast.
  useEffect(() => {
    marcarRelatoNaTela(relato.id);
    return () => marcarRelatoNaTela(null);
  }, [relato.id]);

  async function tentarDeNovo() {
    setTentando(true);
    const res = await enviarRelato(relato, cliente);
    setTentando(false);
    if (res.ok) return;
    toast(
      res.semConexao
        ? { tipo: 'erro', titulo: 'Ainda sem internet', texto: 'O relato continua guardado neste celular.' }
        : { tipo: 'erro', titulo: 'Não deu para enviar', texto: mensagemDeErro(res.erro, 'relato') },
    );
  }

  function descartar() {
    aoDescartar();
    tirarPendente(relato.id);
    toast({ titulo: 'Relato descartado' });
    voltar();
  }

  return (
    <div className="tela tela--envio">
      <main className="tela-corpo envio envio--fim">
        <Topo titulo="Reportar problema" fechar aoVoltar={voltar} />
        <div className="envio-selo envio-selo--icone" aria-hidden="true">
          <WifiOff size={30} />
        </div>
        <header className="envio-cabeca">
          <h1 className="t-titulo-medio">Não deu para enviar</h1>
          <p className="t-corpo c-secundario">
            A conexão caiu no meio do envio. Seu relato ficou guardado neste celular e nada se perdeu.
          </p>
        </header>

        <section className="envio-pendente" aria-label="Aguardando envio">
          <div className="envio-pendente-topo">
            <p className="t-rotulo c-secundario">Aguardando envio</p>
            <p className="t-apoio c-secundario">{tempoRelativo(new Date(relato.criadoEm).toISOString())}</p>
          </div>
          <p className="t-subtitulo">{relato.postoNome}</p>
          <Resumo relato={relato} />
        </section>

        <p className="t-apoio c-secundario">Se preferir, ele é enviado sozinho quando a internet voltar, e a gente avisa.</p>
      </main>

      <footer className="rodape-fixo">
        <Botao disabled={tentando} carregando={tentando} onClick={tentarDeNovo}>
          Tentar de novo
        </Botao>
        <Botao tipo="secundario" className="botao--contorno-forte" onClick={voltar}>
          Enviar quando a internet voltar
        </Botao>
        <button type="button" className="link-texto link-brasa envio-descartar t-botao" onClick={descartar}>
          Descartar relato
        </button>
      </footer>
    </div>
  );
}
