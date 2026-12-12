// Ajudantes de navegação do app.
import { useLocation } from 'wouter';
import { voltarComTransicao } from './transicao';

// Destino vindo da URL (?depois=/perfil): só caminho interno do app, nunca outro site.
export function destinoSeguro(valor: string | null | undefined, padrao: string): string {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//') || valor.includes('\\')) return padrao;
  return valor;
}

/** Volta ao detalhe do posto (04, 17, 26): pelo histórico quando se veio dele, senão abre o detalhe no lugar. */
export function useVoltarAoPosto(id: string) {
  const [, navegar] = useLocation();
  return () => (history.length > 1 ? voltarComTransicao() : navegar(`/posto/${id}`, { replace: true }));
}
