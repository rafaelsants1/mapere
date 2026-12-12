// Folha inferior do mapa (01, 20, 21, 25): arrasta para recolher e abrir. No painel largo (≥ 720 px)
// vira a coluna da direita e não arrasta.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { useMedia } from '../dados/ambiente';

// Recolhida, a folha mostra a alça, o rótulo e o título acima da navegação (tela 01: título termina
// em 88 px e a navegação ocupa os últimos 112 px). O resto (.folha-extra) some.
const VISIVEL_RECOLHIDA = 208;
const MOLA = { type: 'spring', stiffness: 420, damping: 42 } as const;

export function FolhaInferior({
  children,
  rotulo,
  aoMudarAltura,
  className = '',
}: {
  children: ReactNode;
  rotulo: string;
  /** altura visível acima da borda de baixo da tela, para o mapa e os botões se ajustarem */
  aoMudarAltura?: (visivel: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [altura, setAltura] = useState(0);
  const [recolhida, setRecolhida] = useState(false);
  const painel = useMedia('(min-width: 720px)');
  const y = useMotionValue(0);
  const curso = Math.max(0, altura - VISIVEL_RECOLHIDA);
  const alvo = !painel && recolhida ? curso : 0;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAltura(el.offsetHeight);
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const anim = animate(y, alvo, MOLA);
    return () => anim.stop();
  }, [alvo, y]);

  useEffect(() => {
    aoMudarAltura?.(painel ? 0 : altura - alvo);
  }, [altura, alvo, painel, aoMudarAltura]);

  return (
    <motion.section
      ref={ref}
      className={`folha ${className}`}
      aria-label={rotulo}
      data-recolhida={!painel && recolhida}
      style={{ y }}
      drag={painel ? false : 'y'}
      dragConstraints={{ top: 0, bottom: curso }}
      dragElastic={0.06}
      dragMomentum={false}
      onDragEnd={(_, info) => {
        let nova = recolhida;
        if (info.offset.y > 48 || info.velocity.y > 500) nova = true;
        else if (info.offset.y < -48 || info.velocity.y < -500) nova = false;
        if (nova === recolhida) animate(y, alvo, MOLA);
        else setRecolhida(nova);
      }}
    >
      <button
        type="button"
        className="folha-alca"
        onClick={() => setRecolhida((v) => !v)}
        aria-expanded={!recolhida}
        aria-label={recolhida ? 'Abrir o painel' : 'Recolher o painel'}
      >
        <span />
      </button>
      {children}
    </motion.section>
  );
}
