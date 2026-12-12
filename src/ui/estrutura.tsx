// Peças de estrutura das telas: topo, navegação inferior, campo de texto, toast, logotipo e o fio ondulado.
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Link, useLocation } from 'wouter';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Check, ChevronLeft, Eye, EyeOff, Heart, Map as IconeMapa, User, X, type LucideIcon } from 'lucide-react';
import { BotaoRedondo } from './controles';
import { ContextoToast, type DadosToast } from './toast';
import { useNaoLidos } from '../dados/alertas';
import { voltarComTransicao } from '../lib/transicao';

// ---------- Topo: voltar (ou fechar), título no meio e um espaço de 52 à direita ----------
export function Topo({
  titulo,
  fechar,
  voltarPara,
  aoVoltar,
  direita,
}: {
  titulo?: string;
  fechar?: boolean;
  /** destino fixo; sem ele, volta no histórico */
  voltarPara?: string;
  aoVoltar?: () => void;
  direita?: ReactNode;
}) {
  const [, navegar] = useLocation();
  function voltar() {
    if (aoVoltar) return aoVoltar();
    if (voltarPara) return navegar(voltarPara);
    if (history.length > 1) voltarComTransicao();
    else navegar('/');
  }
  return (
    <div className="topo">
      <BotaoRedondo icone={fechar ? X : ChevronLeft} rotulo={fechar ? 'Fechar' : 'Voltar'} onClick={voltar} />
      {titulo && <p className="topo-titulo t-botao">{titulo}</p>}
      <div className="topo-direita">{direita}</div>
    </div>
  );
}

// ---------- Navegação inferior: pílula flutuante com as 4 abas ----------
export type Aba = 'mapa' | 'favoritos' | 'alertas' | 'perfil';
const ABAS: { aba: Aba; nome: string; href: string; icone: LucideIcon }[] = [
  { aba: 'mapa', nome: 'Mapa', href: '/', icone: IconeMapa },
  { aba: 'favoritos', nome: 'Favoritos', href: '/favoritos', icone: Heart },
  { aba: 'alertas', nome: 'Alertas', href: '/alertas', icone: Bell },
  { aba: 'perfil', nome: 'Perfil', href: '/perfil', icone: User },
];

// Cada tela desenha a sua barra. A pílula da aba ativa fica guardada aqui quando a barra sai; se a barra
// nova entra logo em seguida (troca de aba), a pílula desliza de onde estava, como a lente do iOS 26.
let pilulaQueSaiu: { aba: Aba; x: number; largura: number; saiuEm: number } | null = null;
const TROCA_MS = 600;

function usePilulaDeslizante(ativa: Aba) {
  const nav = useRef<HTMLElement>(null);
  const pilula = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const n = nav.current;
    const el = pilula.current;
    const alvo = n?.querySelector<HTMLElement>(`[data-aba="${ativa}"]`);
    if (!n || !el || !alvo) return;
    // A posição fica guardada a cada medida: na saída da tela o elemento pode já estar fora do DOM.
    let posicao = { x: 0, largura: 0 };
    const posicionar = () => {
      posicao = { x: alvo.offsetLeft, largura: alvo.offsetWidth };
      el.style.top = `${alvo.offsetTop}px`;
      el.style.height = `${alvo.offsetHeight}px`;
      el.style.width = `${posicao.largura}px`;
      el.style.transform = `translateX(${posicao.x}px)`;
    };
    posicionar();
    const antes = pilulaQueSaiu;
    const fim = posicao;
    if (
      antes &&
      antes.aba !== ativa &&
      performance.now() - antes.saiuEm < TROCA_MS &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const meio = (antes.x + fim.x) / 2;
      el.animate(
        [
          { transform: `translateX(${antes.x}px)`, width: `${antes.largura}px` },
          { transform: `translateX(${meio}px) scale(1.06, 0.9)`, offset: 0.45 },
          { transform: `translateX(${fim.x}px)`, width: `${fim.largura}px` },
        ],
        // Mola com um leve passo além do fim, como a lente do iOS 26.
        { duration: 440, easing: 'cubic-bezier(0.34, 1.28, 0.5, 1)' },
      );
      // O rótulo da aba nova fica creme até a lente chegar embaixo dele, e só então escurece.
      const estilo = getComputedStyle(n);
      const creme = estilo.getPropertyValue('--c-creme').trim();
      const noite = estilo.getPropertyValue('--c-noite').trim();
      if (creme && noite) {
        alvo.animate([{ color: creme }, { color: creme, offset: 0.4 }, { color: noite }], { duration: 440, easing: 'ease-out' });
      }
    }
    pilulaQueSaiu = null;
    // A aba ativa também muda de largura quando a fonte do app chega (font-display: swap) e troca a do sistema.
    const aoRedimensionar = new ResizeObserver(posicionar);
    aoRedimensionar.observe(n);
    aoRedimensionar.observe(alvo);
    let viva = true;
    void document.fonts?.ready.then(() => viva && posicionar());
    return () => {
      viva = false;
      aoRedimensionar.disconnect();
      pilulaQueSaiu = { aba: ativa, ...posicao, saiuEm: performance.now() };
    };
  }, [ativa]);
  return { nav, pilula };
}

export function NavegacaoInferior({ ativa, semFundo = false }: { ativa: Aba; semFundo?: boolean }) {
  // Na aba Alertas o ponto some: abrir a 08 marca tudo como lido.
  const contagem = useNaoLidos();
  const naoLidos = ativa === 'alertas' ? 0 : contagem;
  const { nav, pilula } = usePilulaDeslizante(ativa);
  return (
    <>
      {!semFundo && <div className="nav-fundo" aria-hidden="true" />}
      <nav ref={nav} className="nav" aria-label="Seções do app">
        <span ref={pilula} className="nav-pilula" aria-hidden="true" />
        {ABAS.map(({ aba, nome, href, icone: I }) => {
          const on = aba === ativa;
          return (
            <Link
              key={aba}
              href={href}
              data-aba={aba}
              className={`nav-aba${on ? ' nav-aba--ativa' : ''}`}
              aria-current={on ? 'page' : undefined}
            >
              <span className="nav-icone">
                <I size={22} strokeWidth={2} aria-hidden="true" />
                {aba === 'alertas' && naoLidos > 0 && <span className="nav-ponto" />}
              </span>
              {on ? <span className="t-corpo-forte">{nome}</span> : <span className="sr">{nome}</span>}
              {aba === 'alertas' && naoLidos > 0 && !on && <span className="sr">, {naoLidos} novos</span>}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

// ---------- Campo de texto (telas 12, 13, 31, 32, 33) ----------
export function CampoTexto({
  rotulo,
  dica,
  erro,
  senha,
  className = '',
  ...resto
}: {
  rotulo: string;
  dica?: string;
  erro?: string | null;
  senha?: boolean;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [ver, setVer] = useState(false);
  const descricao = [dica && `${id}-dica`, erro && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`campo ${className}`}>
      <label htmlFor={id} className="campo-rotulo">
        {rotulo}
      </label>
      <div className="campo-entrada">
        <input
          id={id}
          type={senha ? (ver ? 'text' : 'password') : resto.type}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descricao}
          {...resto}
        />
        {senha && (
          <button
            type="button"
            className="campo-olho"
            onClick={() => setVer((v) => !v)}
            aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}
            aria-pressed={ver}
          >
            {ver ? <EyeOff size={22} aria-hidden="true" /> : <Eye size={22} aria-hidden="true" />}
          </button>
        )}
      </div>
      {dica && (
        <p id={`${id}-dica`} className="campo-dica t-apoio">
          {dica}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="campo-erro t-apoio" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

// ---------- Logotipo "mapere." ----------
// No Figma é texto: Bricolage ExtraBold 46/52 e o ponto brasa de 9 px colado ao fim (telas 11 e 34).
// O "M" do pacote M3 é o símbolo do rio; aqui o app usa o "m" minúsculo, como no Figma.
export function Logotipo({ className = '' }: { className?: string }) {
  return (
    <span className={`logotipo ${className}`} role="img" aria-label="Mapere.">
      <span aria-hidden="true">mapere</span>
      <span className="logotipo-ponto" aria-hidden="true" />
    </span>
  );
}

// ---------- Fio ondulado ("Lacê" e "Renda irlandesa" do Figma) ----------
export function Ondulado({
  cor = 'var(--c-borda)',
  altura = 18,
  periodo = 31.5,
  className = '',
}: {
  cor?: string;
  altura?: number;
  periodo?: number;
  className?: string;
}) {
  const meio = altura / 2;
  // O pico da curva quadrática fica na metade do ponto de controle: controle a 2 × amplitude.
  const a = altura / 2 - 1;
  let d = `M0 ${meio}`;
  for (let x = 0; x < 1200; x += periodo) {
    d += ` q ${periodo / 4} ${-2 * a} ${periodo / 2} 0 t ${periodo / 2} 0`;
  }
  return (
    <svg className={`ondulado ${className}`} height={altura} width="100%" aria-hidden="true" preserveAspectRatio="none">
      <path d={d} fill="none" stroke={cor} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

// ---------- Toast (33B, 09B, 10B): faixa creme no topo, some sozinha ----------

export function ProvedorToast({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<DadosToast | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const mostrar = useCallback((t: Omit<DadosToast, 'id'>) => {
    window.clearTimeout(espera.current);
    setToast({ ...t, id: Date.now() });
    espera.current = window.setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(() => () => window.clearTimeout(espera.current), []);
  return (
    <ContextoToast.Provider value={mostrar}>
      {children}
      <div className="toast-area" role="status" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              className="toast"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
              onClick={() => setToast(null)}
            >
              <span className={`toast-icone${toast.tipo === 'erro' ? ' toast-icone--erro' : ''}`} aria-hidden="true">
                {toast.tipo === 'erro' ? <X size={18} strokeWidth={3} /> : <Check size={18} strokeWidth={3} />}
              </span>
              <span className="toast-texto">
                <span className="t-corpo-forte">{toast.titulo}</span>
                {toast.texto && <span className="t-apoio">{toast.texto}</span>}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ContextoToast.Provider>
  );
}

// Cartão de superfície (raio 20, 16 de respiro)
export function Cartao({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'li';
}) {
  return <Tag className={`cartao ${className}`}>{children}</Tag>;
}
