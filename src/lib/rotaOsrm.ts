// Rota de carro pelo servidor público do OSRM (decisão 11 do plano). Tempo-limite de 3 s: se falhar,
// a tela usa a linha reta e o tempo estimado a 25 km/h (geo.ts).
import type { Ponto } from './geo';
import { passosDaRota, type Passo, type PassoOsrm } from './instrucoesRota';

export interface Rota {
  /** [lng, lat] em GeoJSON */
  linha: [number, number][];
  distanciaM: number;
  duracaoMin: number;
  passos: Passo[];
}

export async function rotaOsrm(origem: Ponto, destino: Ponto, sinal?: AbortSignal): Promise<Rota | null> {
  const coords = `${origem.lng},${origem.lat};${destino.lng},${destino.lat}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`;
  const tempo = AbortSignal.timeout(3000);
  const junto = sinal ? AbortSignal.any([sinal, tempo]) : tempo;
  try {
    const r = await fetch(url, { signal: junto });
    if (!r.ok) return null;
    const json = (await r.json()) as {
      code: string;
      routes?: {
        geometry: { coordinates: [number, number][] };
        distance: number;
        duration: number;
        legs?: { steps: PassoOsrm[] }[];
      }[];
    };
    const rota = json.code === 'Ok' ? json.routes?.[0] : undefined;
    if (!rota) return null;
    return {
      linha: rota.geometry.coordinates,
      distanciaM: rota.distance,
      duracaoMin: Math.max(1, Math.round(rota.duration / 60)),
      passos: passosDaRota(rota.legs?.[0]?.steps ?? []),
    };
  } catch {
    return null;
  }
}
