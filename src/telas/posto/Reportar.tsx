// Telas 05 (Formulário, agora em etapas), 17 (Relato enviado) e 26 (Erro de conexão) · Reportar problema.
// Sem internet, o relato vai para a fila do aparelho e a 26 aparece; a fila manda sozinha quando
// a rede volta (useFilaDeRelatos no App). Abrir o relato de um posto com relato na fila mostra a 26.
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Cable,
  Camera,
  ChevronRight,
  CircleQuestionMark,
  DoorClosed,
  Flag,
  Map as IconeMapa,
  MessageSquareText,
  Plug,
  PowerOff,
  Store,
  Trash2,
  WifiOff,
  ZapOff,
  type LucideIcon,
} from 'lucide-react';
import { Botao, ChipFiltro, ChipStatus, Interruptor } from '../../ui/controles';
import { Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { agruparConectores, useAlertaDoPosto, usePosto, useRelatos, type DetalhePosto } from '../../dados/posto';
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
import { formatarKw, rotuloPlugue } from '../../lib/plugues';
import type { TipoPlugue } from '../../lib/tipos';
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

// ---------- 05 · Formulário em etapas ----------
// O que aconteceu → (qual conector) → detalhes → revisar e enviar. Só a revisão tem "Enviar relato":
// a foto e o envio ficam em etapas diferentes, e o rodapé ignora toques logo depois da câmera fechar
// (no iPhone, o "Usar foto" fica onde fica o botão do rodapé e o toque passava para ele).
type Etapa = 'motivo' | 'conector' | 'detalhes' | 'revisao';
type Escolha = TipoPlugue | 'todos' | 'nao-sei';

const ICONE_MOTIVO: Record<Motivo, LucideIcon> = {
  carregador_nao_liga: PowerOff,
  nao_iniciou_recarga: ZapOff,
  conector_danificado: Cable,
  posto_fechado: DoorClosed,
  outro: MessageSquareText,
};

const SUGESTOES: Record<Motivo, string[]> = {
  carregador_nao_liga: ['Tela apagada', 'Não responde ao toque', 'Luz de erro acesa', 'Disjuntor desligado'],
  nao_iniciou_recarga: ['Erro no app da rede', 'Cartão ou QR não funcionou', 'Pagamento recusado', 'Começou e parou logo'],
  conector_danificado: ['Plugue quebrado', 'Cabo cortado ou exposto', 'Trava não solta', 'Cabo curto demais'],
  posto_fechado: ['Portão fechado', 'Vaga ocupada por carro a combustão', 'Fora do horário', 'Obra no local'],
  outro: ['Recarga lenta', 'Local sem iluminação', 'Sem sinal de celular', 'Preço diferente do anunciado'],
};

const TITULOS: Record<Etapa, string> = {
  motivo: 'O que aconteceu?',
  conector: 'Em qual conector?',
  detalhes: 'Conte o que você viu',
  revisao: 'Revise e envie',
};

const TRAVA_MS = 700;

function etapasDo(motivo: Motivo | null, tiposDeConector: number): Etapa[] {
  const perguntaConector = motivo !== 'posto_fechado' && tiposDeConector > 1;
  return perguntaConector ? ['motivo', 'conector', 'detalhes', 'revisao'] : ['motivo', 'detalhes', 'revisao'];
}

function rotuloEscolha(e: Escolha) {
  return e === 'todos' ? 'O posto todo' : e === 'nao-sei' ? 'Não sei' : rotuloPlugue[e];
}

// Sem coluna própria no banco: o conector e as sugestões abrem a descrição ("CCS2 · Tela apagada. texto").
function cabecaDaDescricao(escolha: Escolha | null, detalhes: string[]) {
  const conector = escolha && escolha !== 'nao-sei' ? rotuloEscolha(escolha) : null;
  return [conector, ...detalhes].filter(Boolean).join(' · ');
}

function toque() {
  navigator.vibrate?.(10);
}

// Etapa do relato e quantas entradas ela está acima da do motivo, guardadas na entrada do histórico.
function estadoDoHistorico(): Record<string, unknown> {
  return (history.state as Record<string, unknown> | null) ?? {};
}
function etapaNoHistorico(): Etapa {
  const e = estadoDoHistorico().etapaRelato;
  return typeof e === 'string' ? (e as Etapa) : 'motivo';
}
function passoNoHistorico(): number {
  const n = estadoDoHistorico().passoRelato;
  return typeof n === 'number' && n > 0 ? n : 0;
}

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
  const reduzir = useReducedMotion();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [detalhes, setDetalhes] = useState<string[]>([]);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>('motivo');
  const [sentido, setSentido] = useState(1);
  const campoFoto = useRef<HTMLInputElement>(null);
  const travadoAte = useRef(0);
  const avanco = useRef(0);

  // Um tipo por linha, com a maior potência e quantos plugues tem.
  const tipos = useMemo(() => {
    const porTipo = new Map<TipoPlugue, { tipo: TipoPlugue; potenciaKw: number; plugues: number }>();
    for (const g of agruparConectores(p.conectores)) {
      const t = porTipo.get(g.tipo) ?? { tipo: g.tipo, potenciaKw: 0, plugues: 0 };
      t.potenciaKw = Math.max(t.potenciaKw, g.potenciaKw);
      t.plugues += g.plugues.length;
      porTipo.set(g.tipo, t);
    }
    return [...porTipo.values()];
  }, [p.conectores]);

  const etapas = etapasDo(motivo, tipos.length);
  const indice = Math.max(0, etapas.indexOf(etapa));
  const cabeca = cabecaDaDescricao(escolha, detalhes);
  const limiteTexto = Math.max(100, LIMITE_TEXTO - cabeca.length - 2);

  // Cancelar a câmera também devolve o toque para a página: trava o rodapé do mesmo jeito.
  useEffect(() => {
    const campo = campoFoto.current;
    const travar = () => (travadoAte.current = performance.now() + TRAVA_MS);
    campo?.addEventListener('cancel', travar);
    return () => campo?.removeEventListener('cancel', travar);
  }, []);

  function mostrar(nova: Etapa, lista = etapas) {
    setSentido(lista.indexOf(nova) >= lista.indexOf(etapa) ? 1 : -1);
    setEtapa(nova);
    // Toque duplo em "Continuar" não pode cair no "Enviar relato", que fica no mesmo lugar.
    travadoAte.current = performance.now() + (nova === 'revisao' ? TRAVA_MS : 0);
    window.scrollTo({ top: 0 });
  }

  // Cada etapa à frente é uma entrada no histórico, na mesma URL: o voltar do sistema (botão do Android,
  // gesto do iOS) volta uma etapa em vez de sair do relato e perder o que foi preenchido.
  function irPara(nova: Etapa, lista = etapas) {
    const de = passoNoHistorico();
    const para = lista.indexOf(nova);
    if (para < 0 || (para === de && etapaNoHistorico() === nova)) return; // toque duplo no mesmo cartão
    if (para > de) {
      history.pushState({ ...estadoDoHistorico(), etapaRelato: nova, passoRelato: para }, '');
      mostrar(nova, lista);
    } else {
      history.go(para - de); // o popstate mostra a etapa
    }
  }

  function anterior() {
    irPara(etapas[indice - 1]);
  }

  // Volta e avança do sistema (e o history.go acima) chegam aqui.
  const aoMudarHistorico = useRef(() => {});
  useEffect(() => {
    aoMudarHistorico.current = () => mostrar(etapaNoHistorico());
  });
  const limpouHistorico = useRef(false);
  useEffect(() => {
    const caminho = location.pathname;
    // Recarregou a página no meio do relato: o que foi preenchido se perdeu, então as etapas também saem.
    const sobrando = passoNoHistorico();
    if (sobrando > 0 && !limpouHistorico.current) history.go(-sobrando);
    limpouHistorico.current = true;
    const ouvir = () => {
      if (location.pathname === caminho) aoMudarHistorico.current();
    };
    window.addEventListener('popstate', ouvir);
    return () => window.removeEventListener('popstate', ouvir);
  }, []);

  // Ao sair do formulário pela tela de enviado ou da fila, as entradas das etapas saem do histórico:
  // o voltar dessas telas tem de levar ao posto, e não a uma etapa que já não existe.
  function concluir(fazer: () => void) {
    const passos = passoNoHistorico();
    fazer();
    if (passos > 0) history.go(-passos);
  }

  function travado() {
    return performance.now() < travadoAte.current;
  }

  function escolherMotivo(m: Motivo) {
    toque();
    if (m !== motivo) setDetalhes([]);
    const lista = etapasDo(m, tipos.length);
    if (!lista.includes('conector')) setEscolha(m === 'posto_fechado' ? 'todos' : null);
    setMotivo(m);
    window.clearTimeout(avanco.current);
    avanco.current = window.setTimeout(() => irPara(lista[1], lista), 160);
  }

  function escolherConector(e: Escolha) {
    toque();
    setEscolha(e);
    window.clearTimeout(avanco.current);
    avanco.current = window.setTimeout(() => irPara('detalhes'), 160);
  }

  function alternarDetalhe(d: string) {
    toque();
    setDetalhes((atual) => (atual.includes(d) ? atual.filter((x) => x !== d) : [...atual, d]));
  }

  async function escolherFoto(evento: ChangeEvent<HTMLInputElement>) {
    travadoAte.current = performance.now() + TRAVA_MS;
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
      travadoAte.current = performance.now() + TRAVA_MS;
    }
  }

  async function enviar() {
    if (!motivo || enviando || travado()) return;
    const corpo = texto.trim();
    const relato: RelatoPendente = {
      id: novoId(),
      checkinId: novoId(),
      usuarioId,
      postoId: p.id,
      postoNome: p.nome,
      motivo,
      descricao: [cabeca, corpo].filter(Boolean).join('. ').slice(0, LIMITE_TEXTO) || null,
      foto,
      criadoEm: Date.now(),
    };
    toque();
    setEnviando(true);
    const res = await enviarRelato(relato, cliente);
    setEnviando(false);
    if (res.ok) return concluir(() => aoEnviar(relato));
    if (res.semConexao) {
      if (guardarPendente(relato)) return concluir(() => aoGuardar(relato));
      toast({
        tipo: 'erro',
        titulo: 'Sem internet',
        texto: 'E o relato não coube na memória deste celular. Tente de novo quando a internet voltar.',
      });
      return;
    }
    toast({ tipo: 'erro', titulo: 'Não deu para enviar', texto: mensagemDeErro(res.erro, 'relato') });
  }

  const deslize = reduzir ? 0 : 56;
  const IconeMotivo = motivo ? ICONE_MOTIVO[motivo] : Flag;

  return (
    <div className="tela tela--envio">
      <main className="tela-corpo envio">
        <Topo titulo="Reportar problema" fechar={indice === 0} aoVoltar={indice > 0 ? anterior : undefined} />
        <div
          className="relato-progresso"
          role="progressbar"
          aria-label={`Etapa ${indice + 1} de ${etapas.length}`}
          aria-valuemin={1}
          aria-valuemax={etapas.length}
          aria-valuenow={indice + 1}
        >
          {etapas.map((e, i) => (
            <span key={e} className={`relato-progresso-traco${i <= indice ? ' relato-progresso-traco--feito' : ''}`} />
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false} custom={sentido}>
          <motion.section
            key={etapa}
            className="relato-etapa"
            custom={sentido}
            variants={{
              entra: (s: number) => ({ x: s * deslize, opacity: 0 }),
              parado: { x: 0, opacity: 1 },
              sai: (s: number) => ({ x: -s * deslize, opacity: 0 }),
            }}
            initial="entra"
            animate="parado"
            exit="sai"
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            aria-labelledby="relato-titulo"
          >
            <header className="bloco-titulo">
              <p className="t-rotulo c-secundario">
                Etapa {indice + 1} de {etapas.length}
              </p>
              <h1 id="relato-titulo" className="t-titulo">
                {TITULOS[etapa]}
              </h1>
              <p className="t-corpo c-secundario">
                {etapa === 'motivo' && <>Toque no que você viu {emNome(p.nome)}.</>}
                {etapa === 'conector' && 'Assim quem chega sabe se o outro plugue ainda serve.'}
                {etapa === 'detalhes' && 'Tudo aqui é opcional. Uma foto da tela de erro ou do plugue ajuda muito.'}
                {etapa === 'revisao' && <>Confira antes de mandar. Quem abrir {comArtigo(p.nome)} vê o aviso na hora.</>}
              </p>
            </header>

            {etapa === 'motivo' && (
              <div className="relato-grade" role="radiogroup" aria-label="O que aconteceu">
                {ORDEM_MOTIVOS.map((m) => {
                  const marcado = motivo === m;
                  const I = ICONE_MOTIVO[m];
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={marcado}
                      className={`relato-cartao${marcado ? ' relato-cartao--marcado' : ''}${m === 'outro' ? ' relato-cartao--largo' : ''}`}
                      onClick={() => escolherMotivo(m)}
                    >
                      <span className="relato-cartao-icone" aria-hidden="true">
                        <I size={24} />
                      </span>
                      <span className="relato-cartao-texto">
                        <span className="t-corpo-forte">{MOTIVOS[m].nome}</span>
                        <span className="t-apoio c-secundario">
                          {m === 'outro' ? 'Recarga lenta, preço, iluminação…' : MOTIVOS[m].detalhe}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {etapa === 'conector' && (
              <div className="relato-lista" role="radiogroup" aria-label="Conector com problema">
                {[...tipos.map((t) => t.tipo), 'todos' as const, 'nao-sei' as const].map((e) => {
                  const marcado = escolha === e;
                  const t = tipos.find((x) => x.tipo === e);
                  const I = e === 'todos' ? Store : e === 'nao-sei' ? CircleQuestionMark : Plug;
                  return (
                    <button
                      key={e}
                      type="button"
                      role="radio"
                      aria-checked={marcado}
                      className={`relato-cartao relato-cartao--linha${marcado ? ' relato-cartao--marcado' : ''}`}
                      onClick={() => escolherConector(e)}
                    >
                      <span className="relato-cartao-icone" aria-hidden="true">
                        <I size={22} />
                      </span>
                      <span className="relato-cartao-texto">
                        <span className="t-corpo-forte">
                          {t ? `${rotuloPlugue[t.tipo]} · até ${formatarKw(t.potenciaKw)}` : rotuloEscolha(e)}
                        </span>
                        <span className="t-apoio c-secundario">
                          {t
                            ? t.plugues === 1
                              ? '1 plugue'
                              : `${t.plugues} plugues`
                            : e === 'todos'
                              ? 'Nenhum plugue funciona'
                              : 'Não deu para ver qual era'}
                        </span>
                      </span>
                      <ChevronRight size={20} aria-hidden="true" className="relato-cartao-seta" />
                    </button>
                  );
                })}
              </div>
            )}

            {etapa === 'detalhes' && motivo && (
              <>
                <div className="relato-sugestoes chips" role="group" aria-label="Sugestões">
                  {SUGESTOES[motivo].map((d) => (
                    <ChipFiltro key={d} ativo={detalhes.includes(d)} onClick={() => alternarDetalhe(d)}>
                      {d}
                    </ChipFiltro>
                  ))}
                </div>

                <label className="relato-texto">
                  <span className="sr">Conte mais (opcional)</span>
                  <textarea
                    placeholder="Conte mais (opcional)"
                    rows={3}
                    maxLength={limiteTexto}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                  />
                </label>

                {foto ? (
                  <div className="relato-foto">
                    <img src={foto} alt="Foto anexada ao relato" />
                    <button type="button" className="relato-foto-tirar" onClick={() => setFoto(null)}>
                      <Trash2 size={18} aria-hidden="true" />
                      Tirar a foto
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="relato-foto-vazia"
                    disabled={preparandoFoto}
                    onClick={() => campoFoto.current?.click()}
                  >
                    <span className="relato-cartao-icone" aria-hidden="true">
                      <Camera size={22} />
                    </span>
                    <span className="relato-cartao-texto">
                      <span className="t-corpo-forte">{preparandoFoto ? 'Preparando a foto…' : 'Adicionar foto'}</span>
                      <span className="t-apoio c-secundario">Da tela de erro, do plugue ou do acesso</span>
                    </span>
                  </button>
                )}
              </>
            )}

            {etapa === 'revisao' && motivo && (
              <dl className="relato-revisao cartao">
                <div className="relato-revisao-linha">
                  <dt className="t-apoio c-secundario">O que aconteceu</dt>
                  <dd className="relato-revisao-valor t-corpo-forte">
                    <IconeMotivo size={18} aria-hidden="true" />
                    {MOTIVOS[motivo].nome}
                  </dd>
                  <button type="button" className="relato-alterar link-brasa t-apoio" onClick={() => irPara('motivo')}>
                    Alterar
                  </button>
                </div>
                {etapas.includes('conector') && (
                  <div className="relato-revisao-linha">
                    <dt className="t-apoio c-secundario">Conector</dt>
                    <dd className="relato-revisao-valor t-corpo-forte">{escolha ? rotuloEscolha(escolha) : 'Não informado'}</dd>
                    <button type="button" className="relato-alterar link-brasa t-apoio" onClick={() => irPara('conector')}>
                      Alterar
                    </button>
                  </div>
                )}
                <div className="relato-revisao-linha">
                  <dt className="t-apoio c-secundario">Detalhes</dt>
                  <dd className="relato-revisao-valor relato-revisao-valor--texto t-corpo">
                    {detalhes.length > 0 && <span className="t-corpo-forte">{detalhes.join(' · ')}</span>}
                    {texto.trim() && <span>“{texto.trim()}”</span>}
                    {detalhes.length === 0 && !texto.trim() && <span className="c-secundario">Nenhum</span>}
                  </dd>
                  <button type="button" className="relato-alterar link-brasa t-apoio" onClick={() => irPara('detalhes')}>
                    Alterar
                  </button>
                </div>
                <div className="relato-revisao-linha">
                  <dt className="t-apoio c-secundario">Foto</dt>
                  <dd className="relato-revisao-valor t-corpo-forte">
                    {foto ? <img className="relato-revisao-foto" src={foto} alt="Foto anexada ao relato" /> : 'Nenhuma'}
                  </dd>
                  <button type="button" className="relato-alterar link-brasa t-apoio" onClick={() => irPara('detalhes')}>
                    {foto ? 'Trocar' : 'Adicionar'}
                  </button>
                </div>
              </dl>
            )}
          </motion.section>
        </AnimatePresence>

        <input
          ref={campoFoto}
          type="file"
          accept="image/*"
          className="sr"
          tabIndex={-1}
          aria-hidden="true"
          onChange={escolherFoto}
        />
      </main>

      {(etapa === 'detalhes' || etapa === 'revisao') && (
        <footer className="rodape-fixo">
          {etapa === 'detalhes' ? (
            <Botao
              icone={ChevronRight}
              disabled={preparandoFoto}
              onClick={() => {
                if (!travado()) irPara('revisao');
              }}
            >
              {detalhes.length > 0 || texto.trim() || foto ? 'Continuar' : 'Pular e revisar'}
            </Botao>
          ) : (
            <Botao icone={Flag} disabled={enviando} carregando={enviando} onClick={enviar}>
              Enviar relato
            </Botao>
          )}
        </footer>
      )}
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
      {relato.descricao && (
        <>
          <dt className="t-apoio c-secundario">Detalhes</dt>
          <dd className="t-corpo">{relato.descricao}</dd>
        </>
      )}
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
