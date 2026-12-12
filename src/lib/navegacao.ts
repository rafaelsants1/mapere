// Geometria da navegação curva a curva sobre a linha da rota do OSRM ([lng, lat]): onde a pessoa está na
// rota, para onde a rota segue e qual a próxima manobra. Sem dependências: também roda direto no Node
// (scripts/testar-navegacao.ts).
export type Coord = [number, number];

export interface Linha {
  pts: Coord[];
  /** distância do início até cada ponto, em metros */
  acum: number[];
  total: number;
}

export interface Encaixe {
  /** ponto da rota mais perto da posição */
  ponto: Coord;
  /** metros da rota já feitos até esse ponto */
  percorridoM: number;
  /** distância da posição até a rota */
  foraM: number;
  segmento: number;
}

const RAIO_TERRA = 6_371_000;
const RAD = Math.PI / 180;

export function metros(a: Coord, b: Coord): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * RAIO_TERRA * Math.asin(Math.sqrt(h));
}

/** rumo de a para b em graus, 0 = norte, no sentido do relógio */
export function rumo(a: Coord, b: Coord): number {
  const f1 = a[1] * RAD;
  const f2 = b[1] * RAD;
  const dl = (b[0] - a[0]) * RAD;
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export function prepararLinha(pts: Coord[]): Linha {
  const acum = [0];
  for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + metros(pts[i - 1], pts[i]));
  return { pts, acum, total: acum[acum.length - 1] };
}

/** o ponto a d metros do início da rota (antes do início, o início; depois do fim, o fim) */
export function pontoEm(l: Linha, d: number): Coord {
  const { pts, acum, total } = l;
  if (pts.length < 2 || d <= 0) return pts[0];
  if (d >= total) return pts[pts.length - 1];
  let lo = 0;
  let hi = acum.length - 1;
  while (hi - lo > 1) {
    const meio = (lo + hi) >> 1;
    if (acum[meio] <= d) lo = meio;
    else hi = meio;
  }
  const seg = acum[hi] - acum[lo];
  const t = seg > 0 ? (d - acum[lo]) / seg : 0;
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t];
}

/** para onde a rota segue a partir de d: o rumo até o ponto `adiante` metros à frente (suaviza as quinas) */
export function rumoEm(l: Linha, d: number, adiante = 25): number {
  const a = pontoEm(l, d);
  const b = pontoEm(l, Math.min(l.total, d + adiante));
  if (metros(a, b) >= 1) return rumo(a, b);
  // No fim da rota: o rumo do último trecho com comprimento.
  for (let i = l.pts.length - 1; i > 0; i--) {
    if (l.acum[i] - l.acum[i - 1] >= 1) return rumo(l.pts[i - 1], l.pts[i]);
  }
  return 0;
}

// Entre uma posição e a seguinte, o encaixe só procura de 30 m atrás a 400 m à frente da anterior, e cada
// metro além de 20 m de avanço pesa como 10 cm a mais de distância da rua.
const RECUO_M = 30;
const AVANCO_M = 400;
const PESO_AVANCO = 0.1;

/**
 * O ponto da rota mais perto da posição. Com a dica (metros já feitos no encaixe anterior), fica perto dela:
 * num retorno, a ida e a volta correm lado a lado, e o GPS puxado para a outra pista não pode nem voltar
 * para a ida já feita nem pular o retorno. Se nada perto da dica fica a até 40 m da posição, vale o mais
 * perto de todos (a pessoa saiu da rota).
 */
export function encaixar(l: Linha, p: Coord, dica?: number): Encaixe {
  const kx = 111_320 * Math.cos(p[1] * RAD);
  const ky = 110_574;
  let melhor: Encaixe | null = null;
  let melhorPerto: Encaixe | null = null;
  let notaPerto = Infinity;
  for (let i = 0; i < l.pts.length - 1; i++) {
    const ax = (l.pts[i][0] - p[0]) * kx;
    const ay = (l.pts[i][1] - p[1]) * ky;
    const dx = (l.pts[i + 1][0] - p[0]) * kx - ax;
    const dy = (l.pts[i + 1][1] - p[1]) * ky - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2)) : 0;
    const px = ax + t * dx;
    const py = ay + t * dy;
    const e: Encaixe = {
      ponto: [p[0] + px / kx, p[1] + py / ky],
      percorridoM: l.acum[i] + t * (l.acum[i + 1] - l.acum[i]),
      foraM: Math.hypot(px, py),
      segmento: i,
    };
    if (!melhor || e.foraM < melhor.foraM) melhor = e;
    if (dica != null && e.percorridoM >= dica - RECUO_M && e.percorridoM <= dica + AVANCO_M) {
      const nota = e.foraM + PESO_AVANCO * Math.max(0, e.percorridoM - dica - 20);
      if (nota < notaPerto) {
        notaPerto = nota;
        melhorPerto = e;
      }
    }
  }
  if (melhorPerto && melhorPerto.foraM <= 40) return melhorPerto;
  return melhor ?? { ponto: l.pts[0], percorridoM: 0, foraM: metros(l.pts[0], p), segmento: 0 };
}

/** a rota a partir de `desde` metros até o fim (sempre com 2 pontos ou mais, para virar uma linha) */
export function trecho(l: Linha, desde: number): Coord[] {
  const fim = l.pts[l.pts.length - 1];
  if (desde >= l.total) return [fim, fim];
  if (desde <= 0) return l.pts.slice();
  const inicio = pontoEm(l, desde);
  let j = 1;
  while (j < l.acum.length && l.acum[j] <= desde) j++;
  return [inicio, ...l.pts.slice(j)];
}

/** onde começa cada passo, em metros desde o início da rota */
export function marcosDosPassos(passos: { distanciaM: number }[]): number[] {
  const marcos: number[] = [];
  let soma = 0;
  for (const p of passos) {
    marcos.push(soma);
    soma += p.distanciaM;
  }
  return marcos;
}

/** o próximo passo cuja manobra ainda está à frente (a partida, o passo 0, já foi); a menos de `folga` metros, já conta como feita */
export function proximaManobra(marcos: number[], percorridoM: number, folga = 3): number | null {
  for (let i = 1; i < marcos.length; i++) if (marcos[i] > percorridoM + folga) return i;
  return null;
}

const km = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** distância da faixa de navegação: de 10 em 10 m até 100 m, de 50 em 50 m até 1 km, depois em km */
export function distanciaNav(m: number): string {
  if (m < 95) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  const r = Math.round(m / 50) * 50;
  if (r < 1000) return `${r} m`;
  return `${km.format(m / 1000)} km`;
}
