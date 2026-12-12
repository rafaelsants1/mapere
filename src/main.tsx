import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import './index.css';
import App from './App.tsx';
import { Router } from 'wouter';
import { useLocalComTransicao } from './lib/transicao';
import { clienteQuery, limparDepoisDeRestaurar, opcoesPersistencia } from './dados/cliente';
import { ProvedorSessao } from './dados/sessao';
import { ProvedorToast } from './ui/estrutura';
import { iniciarTema } from './lib/tema';

// PWA: registra o service worker (src/sw.ts). Quando sai versão nova, ela assume e a página recarrega.
registerSW({ immediate: true });

// Aparência guardada no aparelho (Perfil › Aparência), antes do primeiro desenho.
iniciarTema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={clienteQuery} persistOptions={opcoesPersistencia} onSuccess={limparDepoisDeRestaurar}>
      <ProvedorSessao>
        <ProvedorToast>
          <Router hook={useLocalComTransicao}>
            <App />
          </Router>
        </ProvedorToast>
      </ProvedorSessao>
    </PersistQueryClientProvider>
  </StrictMode>,
);
