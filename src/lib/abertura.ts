// Abertura do app (#abertura no index.html): a marca anima enquanto o JS, o mapa e os postos chegam, e sai quando
// a primeira tela pede. O mapa espera a saída para soltar os pinos e aproximar a câmera.

// A animação da marca (M sobe, o ponto cai e pulsa) fica completa por volta disso, contado do início da página.
const MINIMO_MS = 1150;
// Se nenhuma tela pedir (erro, rede lenta), sai sozinha.
const MAXIMO_MS = 4000;
const SAIDA_MS = 520;

let fechando = false; // alguém pediu para fechar (ela ainda pode estar esperando o mínimo)
let saindo = false; // a saída começou
let avisar: () => void = () => {};
const terminou = new Promise<void>((resolve) => (avisar = resolve));

const elemento = () => document.getElementById('abertura');

/** A abertura ainda está na tela (a primeira tela desta visita pode animar a entrada). */
export function aberturaNaTela(): boolean {
  return elemento() != null && !saindo;
}

/** Resolve quando a abertura começa a sair (ou na hora, se ela já saiu). */
export function quandoAberturaSair(): Promise<void> {
  return elemento() && !saindo ? terminou : Promise.resolve();
}

export function fecharAbertura() {
  const el = elemento();
  if (!el) {
    avisar();
    return;
  }
  if (fechando) return;
  fechando = true;
  window.setTimeout(
    () => {
      saindo = true;
      el.classList.add('abertura--sai');
      avisar();
      window.setTimeout(() => el.remove(), SAIDA_MS);
    },
    Math.max(0, MINIMO_MS - performance.now()),
  );
}

export function iniciarAbertura() {
  window.setTimeout(fecharAbertura, Math.max(0, MAXIMO_MS - performance.now()));
}
