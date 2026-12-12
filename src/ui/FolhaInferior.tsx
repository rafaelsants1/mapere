// Folha inferior do mapa (01, 20, 21, 25): arrasta para recolher, abrir ou tirar da tela. No painel
// largo (≥ 720 px) vira a coluna da direita e não arrasta nem some.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useMedia } from '../dados/ambiente';

// Recolhida, a folha mostra a alça, o rótulo e o título acima da navegação (tela 01: título termina
// em 88 px e a navegação ocupa os últimos 112 px). O resto (.folha-extra) some.
const VISIVEL_RECOLHIDA = 208;
// Escondida, desce toda (mais um pouco, para a sombra sair junto) e sobra só a pílula acima da navegação.
const SOBRA_SOMBRA = 16;
const MOLA = { type: 'spring', stiffness: 420, damping: 42 } as const;

type Estado = 'aberta' | 'recolhida' | 'escondida';

// Como a pessoa deixou a folha: volta igual ao sair do mapa e voltar (detalhe do posto, filtros, outra aba).
let estadoGuardado: Estado = 'aberta';

export function FolhaInferior({
  children,
  rotulo,
  resumo,
  abrir = 0,
  ausente = false,
  aoMudarAltura,
  className = '',
}: {
  children: ReactNode;
  rotulo: string;
  /** texto da pílula que traz a folha de volta (o nome do posto, quando há um) */
  resumo?: string;
  /** muda a cada pedido de mostrar a folha (toque num pino): escondida, ela volta aberta */
  abrir?: number;
  /** sem nada para mostrar (nenhum posto escolhido): sai toda da tela, sem a pílula; no painel largo fica */
  ausente?: boolean;
  /** altura visível acima da borda de baixo da tela, para o mapa e os botões se ajustarem */
  aoMudarAltura?: (visivel: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const alca = useRef<HTMLButtonElement>(null);
  const pilula = useRef<HTMLButtonElement>(null);
  const [altura, setAltura] = useState(0);
  // Escondida, a área de baixo que o mapa não usa: navegação e pílula.
  const [reserva, setReserva] = useState(0);
  const [estado, setEstadoLocal] = useState<Estado>(() => (abrir && estadoGuardado === 'escondida' ? 'aberta' : estadoGuardado));
  // Toque num pino com a folha fora da tela: ela volta aberta, com o posto escolhido.
  const [abrirVisto, setAbrirVisto] = useState(abrir);
  if (abrir !== abrirVisto) {
    setAbrirVisto(abrir);
    if (estado === 'escondida') setEstadoLocal('aberta');
  }
  const painel = useMedia('(min-width: 720px)');
  // Montada já ausente, começa fora da tela (sem subir e descer na primeira pintura).
  const y = useMotionValue(ausente ? window.innerHeight : 0);
  const curso = Math.max(0, altura - VISIVEL_RECOLHIDA);
  const atual: Estado = painel ? 'aberta' : estado;
  const escondida = atual === 'escondida';
  const fora = ausente && !painel;
  const alvo = fora || escondida ? altura + SOBRA_SOMBRA : atual === 'recolhida' ? curso : 0;
  const antes = useRef<Estado>(estado === 'escondida' ? 'recolhida' : estado);

  const setEstado = (novo: Estado) => {
    if (novo === 'escondida' && estado !== 'escondida') antes.current = estado;
    setEstadoLocal(novo);
  };
  useEffect(() => {
    estadoGuardado = estado;
  }, [estado]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAltura(el.offsetHeight);
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);

  // A pílula fica acima da navegação (posição no CSS, com a área segura): a reserva vai até o topo dela.
  useLayoutEffect(() => {
    const p = pilula.current;
    const tela = p?.offsetParent as HTMLElement | null;
    if (!p || !tela) return;
    const medir = () => setReserva(Math.max(0, tela.clientHeight - p.offsetTop));
    const ro = new ResizeObserver(medir);
    ro.observe(tela);
    medir();
    return () => ro.disconnect();
  }, [painel]);

  useEffect(() => {
    const anim = animate(y, alvo, MOLA);
    return () => anim.stop();
  }, [alvo, y]);

  useEffect(() => {
    aoMudarAltura?.(painel || fora ? 0 : escondida ? reserva : altura - alvo);
  }, [altura, alvo, painel, fora, escondida, reserva, aoMudarAltura]);

  const esconder = () => {
    setEstado('escondida');
    requestAnimationFrame(() => pilula.current?.focus({ preventScroll: true }));
  };
  const mostrar = () => {
    setEstado(antes.current);
    requestAnimationFrame(() => alca.current?.focus({ preventScroll: true }));
  };

  return (
    <>
      <motion.section
        ref={ref}
        className={`folha${painel ? '' : ' folha--escondivel'} ${className}`}
        aria-label={rotulo}
        aria-hidden={escondida || fora || undefined}
        inert={escondida || fora}
        data-recolhida={atual === 'recolhida'}
        data-escondida={escondida}
        data-ausente={fora}
        style={{ y }}
        drag={painel || fora ? false : 'y'}
        dragConstraints={{ top: 0, bottom: altura + SOBRA_SOMBRA }}
        dragElastic={0.06}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          const desce = info.offset.y > 48 || info.velocity.y > 500;
          const sobe = info.offset.y < -48 || info.velocity.y < -500;
          let novo = estado;
          // Desce um degrau por vez; aberta e solta já abaixo da altura recolhida (ou sem degrau no meio), sai da tela.
          if (desce) novo = estado === 'aberta' && curso > 24 && y.get() <= curso + 48 ? 'recolhida' : 'escondida';
          else if (sobe) novo = 'aberta';
          if (novo === estado) animate(y, alvo, MOLA);
          else setEstado(novo);
        }}
      >
        <button
          ref={alca}
          type="button"
          className="folha-alca"
          onClick={() => setEstado(estado === 'recolhida' ? 'aberta' : 'recolhida')}
          aria-expanded={atual === 'aberta'}
          aria-label={atual === 'recolhida' ? 'Abrir o painel' : 'Recolher o painel'}
        >
          <span />
        </button>
        {!painel && (
          <button type="button" className="folha-esconder" onClick={esconder} aria-label="Tirar o painel da tela">
            <ChevronDown size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
        {children}
      </motion.section>

      {!painel && (
        <button
          ref={pilula}
          type="button"
          className="folha-pilula"
          data-visivel={escondida && !fora}
          inert={!escondida || fora}
          aria-hidden={!escondida || fora || undefined}
          aria-label={`Mostrar o painel: ${resumo ?? rotulo}`}
          onClick={mostrar}
        >
          <ChevronUp size={18} strokeWidth={2.2} aria-hidden="true" />
          <span className="t-corpo-forte">{resumo ?? rotulo}</span>
        </button>
      )}
    </>
  );
}
