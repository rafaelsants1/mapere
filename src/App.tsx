import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { configOk, supabase } from './lib/supabase';
import { CriarConta } from './telas/CriarConta';
import { EscolherModelo } from './telas/EscolherModelo';
import { Perfil } from './telas/Perfil';

type Tela = 'conta' | 'veiculo' | 'perfil';

// Três telas com useState, sem roteador.
export default function App() {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [iniciando, setIniciando] = useState(configOk);
  const [tela, setTela] = useState<Tela>('conta');
  const [modeloAtual, setModeloAtual] = useState<string | null>(null);
  const [veioDoPerfil, setVeioDoPerfil] = useState(false);

  // Sessão restaurada ao recarregar a página.
  useEffect(() => {
    if (!configOk) return;
    let ativo = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!ativo) return;
      if (error) console.error('[Mapere] getSession', error);
      setSessao(data.session);
      setTela(data.session ? 'perfil' : 'conta');
      setIniciando(false);
    });

    // Não chamar o Supabase aqui dentro: o callback só atualiza o estado.
    const { data } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      setSessao(novaSessao);
      if (evento === 'SIGNED_OUT') {
        setTela('conta');
        setModeloAtual(null);
        setVeioDoPerfil(false);
      }
    });

    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Sem sessão é sempre a Tela A.
  const telaAtual: Tela = sessao ? tela : 'conta';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [telaAtual]);

  return (
    <div className="palco">
      <main className="app tema-noite">
        {!configOk ? (
          <p className="erro" role="alert">
            Falta o arquivo .env com VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Copie o .env.example e
            preencha.
          </p>
        ) : iniciando ? (
          <p className="carregando">Carregando…</p>
        ) : telaAtual === 'conta' || !sessao ? (
          <CriarConta
            aoEntrar={(destino) => {
              setVeioDoPerfil(false);
              setTela(destino);
            }}
          />
        ) : telaAtual === 'veiculo' ? (
          <EscolherModelo
            usuarioId={sessao.user.id}
            modeloAtualId={modeloAtual}
            podeVoltar={veioDoPerfil}
            aoSalvar={() => setTela('perfil')}
            aoVoltar={() => setTela('perfil')}
          />
        ) : (
          <Perfil
            usuarioId={sessao.user.id}
            aoTrocarVeiculo={(modeloId) => {
              setModeloAtual(modeloId);
              setVeioDoPerfil(true);
              setTela('veiculo');
            }}
          />
        )}
      </main>
    </div>
  );
}
