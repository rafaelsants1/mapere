// Transições entre telas no jeito do iOS, pela View Transitions API (Safari 18+, Chrome 111+).
// O sentido vai em <html data-transicao>, e o CSS (styles/transicoes.css) escolhe a animação:
// frente/volta empurram a tela de lado, folha sobe de baixo, aba troca no lugar e a pílula da barra desliza.
// Sem suporte, ou com "reduzir movimento", a troca é seca, como antes.
import { flushSync } from 'react-dom';
import { navigate as navegarNoHistorico, useBrowserLocation } from 'wouter/use-browser-location';

export type Sentido = 'frente' | 'volta' | 'aba' | 'folha' | 'fecha-folha';

const ABAS = ['/', '/favoritos', '/alertas', '/perfil'];
// Telas que abrem como folha (sobem de baixo e fecham descendo), como os formulários do iOS.
const FOLHA = /^\/posto\/[^/]+\/(checkin|reportar)$|^\/(filtros|busca)$/;

const ehAba = (c: string) => ABAS.includes(c);
const ehFolha = (c: string) => FOLHA.test(c);
const profundidade = (c: string) => c.split('/').filter(Boolean).length;

export function sentidoEntre(de: string, para: string): Sentido | null {
  if (de === para) return null; // só a busca da URL mudou (?centro=, ?q=): sem animação
  if (ehAba(de) && ehAba(para)) return 'aba';
  if (ehFolha(para) && !ehFolha(de)) return 'folha';
  if (ehFolha(de) && !ehFolha(para)) return 'fecha-folha';
  if (ehAba(para)) return 'volta';
  if (ehAba(de)) return 'frente';
  return profundidade(para) < profundidade(de) ? 'volta' : 'frente';
}

function podeAnimar() {
  return (
    typeof document.startViewTransition === 'function' &&
    document.visibilityState === 'visible' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

let vezAtual = 0;
function comTransicao(sentido: Sentido, mudar: () => void | Promise<void>) {
  if (!podeAnimar()) return void mudar();
  const raiz = document.documentElement;
  const vez = ++vezAtual;
  raiz.dataset.transicao = sentido;
  const t = document.startViewTransition(mudar);
  // Uma transição nova pula a anterior: só a da vez limpa o atributo.
  t.finished.finally(() => {
    if (vez === vezAtual) delete raiz.dataset.transicao;
  });
}

function caminhoDe(destino: string) {
  return new URL(destino, location.href).pathname;
}

// Tela nova ainda carregando (aria-busy): espera um pouco por ela, para não deslizar uma tela vazia.
function esperarTelaPronta(limiteMs = 300) {
  return new Promise<void>((pronto) => {
    const inicio = performance.now();
    const olhar = () => {
      if (!document.querySelector('.tela[aria-busy="true"]') || performance.now() - inicio > limiteMs) pronto();
      else setTimeout(olhar, 16); // setTimeout: o rAF pode ficar parado enquanto a transição segura o desenho
    };
    olhar();
  });
}

export function navegarComTransicao(para: string, opcoes?: { replace?: boolean; state?: unknown }) {
  const sentido = sentidoEntre(location.pathname, caminhoDe(para));
  if (!sentido) return navegarNoHistorico(para, opcoes);
  // flushSync: a tela nova precisa estar no DOM quando a transição tira a foto do "depois".
  comTransicao(sentido, () => {
    flushSync(() => navegarNoHistorico(para, opcoes));
    return esperarTelaPronta();
  });
}

/** Voltar pelo histórico com a animação de volta (ou de fechar a folha). */
export function voltarComTransicao() {
  const sentido: Sentido = ehFolha(location.pathname) ? 'fecha-folha' : 'volta';
  comTransicao(
    sentido,
    () =>
      new Promise<void>((pronto) => {
        let feito = false;
        const fim = () => {
          if (feito) return;
          feito = true;
          window.removeEventListener('popstate', fim);
          // O wouter redesenha no popstate; um tique depois a tela anterior já está no DOM.
          setTimeout(pronto, 0);
        };
        window.addEventListener('popstate', fim);
        history.back();
        setTimeout(fim, 500); // se o popstate não vier, a transição não fica presa
      }),
  );
}

/** Hook de localização do wouter (<Router hook>): o do navegador, com a navegação animada. */
export function useLocalComTransicao(): [string, typeof navegarComTransicao] {
  const [local] = useBrowserLocation();
  return [local, navegarComTransicao];
}
