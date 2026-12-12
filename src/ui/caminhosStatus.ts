// Traços (Lucide, viewBox 24) dos ícones de status. Usados pelo IconeStatus e pelos pinos do mapa (DOM puro).
import type { Status } from '../lib/status';

export const CAMINHOS_STATUS: Record<Status, string[]> = {
  livre: ['M20 6 9 17l-5-5'],
  ocupado: ['M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Z', 'M12 6v6l4 2'],
  defeito: ['M18 6 6 18', 'm6 6 12 12'],
  seminfo: ['M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
};

export function svgStatus(status: Status, tamanho: number): string {
  const caminhos = CAMINHOS_STATUS[status].map((d) => `<path d="${d}"/>`).join('');
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${caminhos}</svg>`;
}
