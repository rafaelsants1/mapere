// Ícones de status do Figma (Lucide, traço 2). O "?" do Sem informação é o help do Lucide sem o círculo,
// que não existe pronto no lucide-react. Os demais ícones do app vêm do lucide-react.
import type { Status } from '../lib/status';
import { CAMINHOS_STATUS as CAMINHOS } from './caminhosStatus';

export function IconeStatus({ status, tamanho = 16, traco = 2.4 }: { status: Status; tamanho?: number; traco?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={traco}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {CAMINHOS[status].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

// "G" do Google em uma cor (tela 12)
export function IconeGoogle({ tamanho = 18 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M21.35 11.1H12v2.9h5.35c-.5 2.5-2.6 3.9-5.35 3.9a5.9 5.9 0 1 1 3.9-10.3l2.1-2.1A8.9 8.9 0 1 0 21 12c0-.3 0-.6-.05-.9Z" />
    </svg>
  );
}
