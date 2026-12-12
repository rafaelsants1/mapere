// Posição da pessoa (guardada só neste aparelho), distância, tempo estimado e link de rota.

export interface Ponto {
  lat: number;
  lng: number;
}

// Tela 25 (Sem localização): o mapa abre no centro de Aracaju.
export const CENTRO_ARACAJU: Ponto = { lat: -10.9472, lng: -37.0731 };

/** "lat,lng" da URL (?centro= do mapa, ?perto= da busca); ausente ou fora do globo, nulo. */
export function pontoDaUrl(valor: string | null): Ponto | null {
  const partes = (valor ?? '').split(',');
  // Number('') é 0: sem esta conferência, ",45" viraria o ponto (0, 45).
  if (partes.length !== 2 || partes.some((p) => p.trim() === '')) return null;
  const [lat, lng] = partes.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

const CHAVE = 'mapere:posicao';

export function guardarPosicao(lat: number, lng: number) {
  localStorage.setItem(CHAVE, JSON.stringify({ lat, lng, em: Date.now() }));
}

export function lerPosicao(): (Ponto & { em: number }) | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
    return v && typeof v.lat === 'number' && typeof v.lng === 'number' ? v : null;
  } catch {
    return null;
  }
}

export function esquecerPosicao() {
  localStorage.removeItem(CHAVE);
}

// Privacidade (22) › "Usar minha localização": desligado, o app esquece a posição e não pede mais.
// O navegador não deixa um site retirar a permissão; isto só faz o app parar de usá-la.
const CHAVE_DESLIGADA = 'mapere:sem-localizacao';
export const EVENTO_LOCALIZACAO = 'mapere:localizacao';

export function localizacaoDesligada(): boolean {
  try {
    return localStorage.getItem(CHAVE_DESLIGADA) === '1';
  } catch {
    return false;
  }
}

export function usarLocalizacao(usar: boolean) {
  if (usar) localStorage.removeItem(CHAVE_DESLIGADA);
  else {
    localStorage.setItem(CHAVE_DESLIGADA, '1');
    esquecerPosicao();
  }
  window.dispatchEvent(new Event(EVENTO_LOCALIZACAO));
}

// Haversine, em metros.
export function distanciaM(a: Ponto, b: Ponto): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const km = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

// "350 m", "1,2 km"
export function formatarDistancia(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${km.format(m / 1000)} km`;
}

// Sem rota do OSRM: linha reta a 25 km/h na cidade.
export function etaMin(m: number): number {
  return Math.max(1, Math.round((m / 1000 / 25) * 60));
}

export function formatarEta(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `${h} h ${resto} min` : `${h} h`;
}

// "Abrir rota no mapa": Apple Maps no iPhone e iPad, Google Maps nos outros.
export function linkRota(destino: Ponto, nome?: string): string {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ll = `${destino.lat},${destino.lng}`;
  if (ios) return `https://maps.apple.com/?daddr=${ll}${nome ? `&q=${encodeURIComponent(nome)}` : ''}&dirflg=d`;
  return `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=driving`;
}
