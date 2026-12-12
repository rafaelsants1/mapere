// Navegação curva a curva (Rota.tsx e Navegacao.tsx): onde a pessoa está na rota (GPS ou a prévia simulada),
// a próxima manobra, o que falta e a tela acesa enquanto navega.
import { useEffect, useRef, useState } from 'react';
import { Navigation, type LucideIcon } from 'lucide-react';
import type { Ponto } from '../../lib/geo';
import type { Passo } from '../../lib/instrucoesRota';
import { encaixar, metros, pontoEm, proximaManobra, rumoEm, type Coord, type Linha } from '../../lib/navegacao';

export type ModoNavegacao = 'gps' | 'previa';

export interface Progresso {
  /** onde a seta fica: na rota, ou onde a pessoa está, se ela saiu da rota */
  pos: Coord;
  percorridoM: number;
  foraM: number;
  rumo: number;
}

// Fora da rota a mais de 30 m, a seta deixa de ser presa à rua e mostra a posição de verdade.
const PRESA_ATE_M = 30;

function progressoDe(l: Linha, pos: Coord, dica?: number, rumoGps?: number | null): Progresso {
  const e = encaixar(l, pos, dica);
  const naRota = e.foraM <= PRESA_ATE_M;
  return {
    pos: naRota ? e.ponto : pos,
    percorridoM: e.percorridoM,
    foraM: e.foraM,
    rumo: rumoGps ?? rumoEm(l, e.percorridoM),
  };
}

/**
 * Onde a pessoa está na rota. No GPS, cada posição nova é encaixada na rota (com a direção do aparelho
 * quando ele anda a mais de 7 km/h). Na prévia, a seta percorre a rota sozinha, mais rápido que o normal,
 * depois da câmera descer (1,9 s).
 */
export function useProgresso(
  modo: ModoNavegacao | null,
  linha: Linha | null,
  inicio: Ponto | null,
  velocidadePrevia: number,
  /** GPS a mais de 50 m da rota em duas posições seguidas: hora de recalcular a partir dali */
  aoSairDaRota: (pos: Coord) => void,
): Progresso | null {
  const [progresso, setProgresso] = useState<Progresso | null>(null);
  const linhaAtual = useRef(linha);
  const anterior = useRef<Progresso | null>(null);
  const foraSeguidas = useRef(0);
  const sair = useRef(aoSairDaRota);

  useEffect(() => {
    sair.current = aoSairDaRota;
    // Rota nova (recalculada): o progresso da anterior não vale para ela.
    if (linhaAtual.current !== linha) {
      anterior.current = null;
      foraSeguidas.current = 0;
    }
    linhaAtual.current = linha;
  });

  useEffect(() => {
    if (modo !== 'gps' || !('geolocation' in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const l = linhaAtual.current;
        if (!l) return;
        const { latitude, longitude, heading, speed } = p.coords;
        const rumoGps = speed != null && speed > 2 && heading != null && !Number.isNaN(heading) ? heading : null;
        // Sem posição anterior, a navegação está no começo da rota (que sai de onde a pessoa estava).
        const novo = progressoDe(l, [longitude, latitude], anterior.current?.percorridoM ?? 0, rumoGps);
        anterior.current = novo;
        setProgresso(novo);
        foraSeguidas.current = novo.foraM > 50 ? foraSeguidas.current + 1 : 0;
        if (foraSeguidas.current === 2) sair.current([longitude, latitude]);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
    return () => {
      navigator.geolocation.clearWatch(id);
      anterior.current = null;
      setProgresso(null);
    };
  }, [modo]);

  useEffect(() => {
    if (modo !== 'previa') return;
    let feito = 0;
    let tique = 0;
    const espera = window.setTimeout(() => {
      tique = window.setInterval(() => {
        const l = linhaAtual.current;
        if (!l) return;
        feito = Math.min(l.total, feito + velocidadePrevia);
        setProgresso({ pos: pontoEm(l, feito), percorridoM: feito, foraM: 0, rumo: rumoEm(l, feito) });
        if (feito >= l.total) window.clearInterval(tique);
      }, 1000);
    }, 1900);
    return () => {
      window.clearTimeout(espera);
      window.clearInterval(tique);
      setProgresso(null);
    };
  }, [modo, velocidadePrevia]);

  if (!modo || !linha) return null;
  if (progresso) return progresso;
  // Antes da primeira posição: a prévia sai do começo da rota; o GPS, da última posição conhecida.
  if (modo === 'previa' || !inicio) return { pos: linha.pts[0], percorridoM: 0, foraM: 0, rumo: rumoEm(linha, 0) };
  return progressoDe(linha, [inicio.lng, inicio.lat], 0);
}

export interface Guia {
  chegou: boolean;
  icone: LucideIcon;
  instrucao: string;
  /** metros até a próxima manobra */
  ateManobraM: number;
  depois: string | null;
  restanteM: number;
  restanteS: number;
}

export function calcularGuia(
  p: Progresso,
  l: Linha,
  passos: Passo[],
  marcos: number[],
  duracaoS: number,
  destino: Ponto,
  icones: Record<Passo['manobra'], LucideIcon>,
): Guia {
  const restanteM = Math.max(0, l.total - p.percorridoM);
  const chegou = restanteM < 20 || metros(p.pos, [destino.lng, destino.lat]) < 25;
  const restanteS = l.total > 0 ? (duracaoS * restanteM) / l.total : 0;
  const i = proximaManobra(marcos, p.percorridoM);
  if (i == null) {
    // Sem o passo a passo (rota em linha reta) ou depois da última manobra: segue até o posto.
    return {
      chegou,
      icone: Navigation,
      instrucao: 'Siga até o posto',
      ateManobraM: restanteM,
      depois: null,
      restanteM,
      restanteS,
    };
  }
  const passo = passos[i];
  const seguinte = passos[i + 1];
  return {
    chegou,
    icone: icones[passo.manobra],
    instrucao: passo.instrucao,
    ateManobraM: Math.max(0, marcos[i] - p.percorridoM),
    // A manobra seguinte logo depois desta (menos de 150 m): avisa já, como os apps de mapa.
    depois: seguinte && marcos[i + 1] - marcos[i] < 150 ? seguinte.instrucao : null,
    restanteM,
    restanteS,
  };
}

/** Mantém a tela acesa enquanto navega (onde o navegador deixa). */
export function useTelaAcesa(ativo: boolean) {
  useEffect(() => {
    if (!ativo || !('wakeLock' in navigator)) return;
    let trava: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () =>
      navigator.wakeLock
        .request('screen')
        .then((t) => {
          if (vivo) trava = t;
          else void t.release();
        })
        .catch(() => {});
    // A trava cai quando a aba some; ao voltar, pede de novo.
    const aoVoltar = () => document.visibilityState === 'visible' && pedir();
    void pedir();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', aoVoltar);
      void trava?.release().catch(() => {});
    };
  }, [ativo]);
}
