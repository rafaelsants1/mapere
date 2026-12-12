// Aparência (Perfil › Aparência): escuro, claro ou automático (segue o celular).
// O claro troca o painel e a navegação sobre o mapa (tela 29), para ler no sol; as outras telas
// continuam escuras, como no Figma. Fica no aparelho (`mapere:tema`) e vai para <html data-tema>.
import { useSyncExternalStore } from 'react';

export type Tema = 'escuro' | 'claro' | 'auto';

export const NOME_TEMA: Record<Tema, string> = { escuro: 'Escuro', claro: 'Claro', auto: 'Automático' };

const CHAVE = 'mapere:tema';
const EVENTO = 'mapere:tema';

function midia() {
  return window.matchMedia('(prefers-color-scheme: light)');
}

export function lerTema(): Tema {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === 'claro' || v === 'auto' ? v : 'escuro';
  } catch {
    return 'escuro';
  }
}

function aplicar() {
  const t = lerTema();
  const claro = t === 'claro' || (t === 'auto' && midia().matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
}

export function mudarTema(t: Tema) {
  try {
    if (t === 'escuro') localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, t);
  } catch {
    // sem armazenamento: vale só até fechar o app
  }
  aplicar();
  window.dispatchEvent(new Event(EVENTO));
}

/** Chamado uma vez no main.tsx, antes do primeiro desenho. */
export function iniciarTema() {
  aplicar();
  midia().addEventListener('change', aplicar);
  window.addEventListener('storage', (e) => e.key === CHAVE && aplicar());
}

function assinar(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener('storage', aviso);
  };
}

export function useTema(): Tema {
  return useSyncExternalStore(assinar, lerTema, () => 'escuro');
}
