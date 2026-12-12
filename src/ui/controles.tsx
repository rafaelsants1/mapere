// Biblioteca do Figma (página Componentes): botões, chips, controles e pino do mapa.
// Medidas do plugin que montou a biblioteca (design-ref/plugin-telas-1-a-9.js).
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'wouter';
import type { LucideIcon } from 'lucide-react';
import { Check } from 'lucide-react';
import { STATUS, type Status } from '../lib/status';
import { IconeStatus } from './Icone';

type BaseBotao = {
  tipo?: 'principal' | 'secundario' | 'superficie';
  icone?: LucideIcon | ReactNode;
  /** ícone depois do texto (ex.: seta) */
  iconeDepois?: boolean;
  carregando?: boolean;
  children: ReactNode;
  className?: string;
};

function conteudoBotao(icone: BaseBotao['icone'], tamanho: number, children: ReactNode, depois?: boolean) {
  const I =
    typeof icone === 'function' || (typeof icone === 'object' && icone !== null && '$$typeof' in icone && 'render' in icone)
      ? (icone as LucideIcon)
      : null;
  const elIcone = I ? <I size={tamanho} strokeWidth={2} aria-hidden="true" /> : (icone as ReactNode);
  return (
    <>
      {!depois && elIcone}
      <span>{children}</span>
      {depois && elIcone}
    </>
  );
}

// Botão · Principal (brasa, 58, raio 29) ou Secundário (contorno creme 35%, 50, raio 25)
export function Botao({
  tipo = 'principal',
  icone,
  iconeDepois,
  carregando,
  children,
  className = '',
  ...resto
}: BaseBotao & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`botao botao--${tipo} ${className}`} aria-busy={carregando || undefined} {...resto}>
      {conteudoBotao(icone, tipo === 'principal' ? 20 : 18, children, iconeDepois)}
    </button>
  );
}

export function BotaoLink({
  tipo = 'principal',
  icone,
  iconeDepois,
  children,
  className = '',
  href,
  aoClicar,
}: BaseBotao & { href: string; aoClicar?: () => void }) {
  return (
    <Link href={href} className={`botao botao--${tipo} ${className}`} onClick={aoClicar}>
      {conteudoBotao(icone, tipo === 'principal' ? 20 : 18, children, iconeDepois)}
    </Link>
  );
}

// Botão redondo 52 × 52 · Fundo: Superfície, Noite ou Claro
export function BotaoRedondo({
  icone: I,
  rotulo,
  fundo = 'superficie',
  ativo,
  className = '',
  ...resto
}: {
  icone: LucideIcon;
  rotulo: string;
  fundo?: 'superficie' | 'noite' | 'claro' | 'brasa';
  ativo?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`redondo redondo--${fundo} ${className}`}
      aria-label={rotulo}
      aria-pressed={ativo}
      {...resto}
    >
      <I size={22} strokeWidth={2} aria-hidden="true" fill={ativo ? 'currentColor' : 'none'} />
    </button>
  );
}

// Chip de status · Normal (15) ou Grande (22). Sempre ícone e texto.
export function ChipStatus({ status, grande }: { status: Status; grande?: boolean }) {
  return (
    <span className={`chip-status${grande ? ' chip-status--grande' : ''}`} style={{ background: STATUS[status].cor }}>
      <IconeStatus status={status} tamanho={grande ? 22 : 16} />
      {STATUS[status].nome}
    </span>
  );
}

// Chip de filtro · Ativo/Inativo × Fundo Escuro/Claro. É um botão de alternar.
export function ChipFiltro({
  ativo,
  fundo = 'escuro',
  icone: I,
  semIcone,
  children,
  className = '',
  ...resto
}: {
  ativo: boolean;
  fundo?: 'escuro' | 'claro';
  icone?: LucideIcon;
  semIcone?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const Icone = I ?? (ativo && !semIcone ? Check : null);
  return (
    <button
      type="button"
      className={`chip-filtro chip-filtro--${fundo}${ativo ? ' chip-filtro--ativo' : ''} ${className}`}
      aria-pressed={ativo}
      {...resto}
    >
      {Icone && <Icone size={16} strokeWidth={2.2} aria-hidden="true" />}
      {children}
    </button>
  );
}

// Interruptor 52 × 32 (verde ligado, borda desligado)
export function Interruptor({
  ligado,
  aoMudar,
  rotulo,
  disabled,
  id,
}: {
  ligado: boolean;
  aoMudar: (novo: boolean) => void;
  rotulo: string;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      className="interruptor"
      disabled={disabled}
      onClick={() => aoMudar(!ligado)}
    >
      <span className="interruptor-botao" />
    </button>
  );
}

// Caixa de marcar e Opção: só o desenho; o input de verdade fica na tela (dentro do <label>).
export function CaixaMarcar({ marcada }: { marcada: boolean }) {
  return (
    <span className={`caixa${marcada ? ' caixa--marcada' : ''}`} aria-hidden="true">
      {marcada && <Check size={16} strokeWidth={3} />}
    </span>
  );
}

export function Opcao({ marcada }: { marcada: boolean }) {
  return <span className={`opcao${marcada ? ' opcao--marcada' : ''}`} aria-hidden="true" />;
}

// Pino do mapa · Compacto (cabeça de 28) ou Selecionado (chip com o nome do status)
export function PinoMapa({ status, selecionado }: { status: Status; selecionado?: boolean }) {
  return (
    <span className={`pino${selecionado ? ' pino--selecionado' : ''}`} aria-hidden="true">
      <span className="pino-cabeca" style={{ background: STATUS[status].cor }}>
        <IconeStatus status={status} tamanho={selecionado ? 14 : 15} />
        {selecionado && <span className="t-chip">{STATUS[status].nome}</span>}
      </span>
      <span className="pino-cabo" />
      <span className="pino-ponto" />
    </span>
  );
}

// Círculo com o ícone do status (telas 03, 04 e 08). No grande da 04 o traço é fino, como no Figma.
export function CirculoStatus({ status, tamanho = 40 }: { status: Status; tamanho?: number }) {
  return (
    <span
      className="circulo-status"
      style={{ background: STATUS[status].cor, width: tamanho, height: tamanho }}
      aria-hidden="true"
    >
      <IconeStatus status={status} tamanho={Math.round(tamanho * 0.5)} traco={tamanho >= 80 ? 1.1 : undefined} />
    </span>
  );
}
