import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { AVISO_CONFIRMACAO, AVISO_JA_TEM_CONTA, mensagemDeErro } from '../lib/erros';
import { Logo } from '../marca/Logo';
import { TituloTela } from './TituloTela';

type Modo = 'criar' | 'entrar';

interface Props {
  aoEntrar: (destino: 'veiculo' | 'perfil') => void;
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Tela A · Criar conta (e a versão "Entrar", para quem já tem conta).
export function CriarConta({ aoEntrar }: Props) {
  const [modo, setModo] = useState<Modo>('criar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const criando = modo === 'criar';

  function trocarModo(novo: Modo) {
    setModo(novo);
    setErro(null);
    setSenha('');
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;

    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim().toLowerCase();

    if (criando && nomeLimpo.length === 0) return setErro('Escreva seu nome.');
    if (!EMAIL_VALIDO.test(emailLimpo)) return setErro('Confira o e-mail: falta o @ ou o domínio.');
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.');

    setErro(null);
    setEnviando(true);
    try {
      if (criando) {
        const { data, error } = await supabase.auth.signUp({
          email: emailLimpo,
          password: senha,
          options: { data: { nome: nomeLimpo } },
        });
        if (error) throw error;
        if (data.session) {
          aoEntrar('veiculo');
          return;
        }
        // Sem sessão: com a confirmação ligada, um e-mail repetido volta sem identidades.
        console.warn('[Mapere] signUp sem sessão', { user: data.user?.id, identities: data.user?.identities?.length });
        setErro(data.user?.identities?.length === 0 ? AVISO_JA_TEM_CONTA : AVISO_CONFIRMACAO);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: emailLimpo, password: senha });
        if (error) throw error;
        if (data.session) {
          aoEntrar('perfil');
          return;
        }
        setErro(mensagemDeErro(null, 'entrar'));
      }
    } catch (e) {
      console.error(criando ? '[Mapere] signUp' : '[Mapere] signInWithPassword', e);
      setErro(mensagemDeErro(e, criando ? 'cadastro' : 'entrar'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <header className="topo">
        <Logo />
      </header>

      <TituloTela key={modo}>{criando ? 'Criar conta' : 'Entrar'}</TituloTela>
      <p className="apoio">
        {criando ? 'Leva um minuto. Depois você escolhe o seu carro.' : 'Use o e-mail e a senha do cadastro.'}
      </p>

      <form className="formulario" onSubmit={enviar} noValidate>
        {criando && (
          <div className="campo">
            <label htmlFor="nome">Nome</label>
            <input
              id="nome"
              name="nome"
              type="text"
              autoComplete="name"
              maxLength={80}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
        )}

        <div className="campo">
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <input
            id="senha"
            name="senha"
            type="password"
            autoComplete={criando ? 'new-password' : 'current-password'}
            aria-describedby={criando ? 'senha-dica' : undefined}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          {criando && (
            <p id="senha-dica" className="dica">
              Mínimo de 6 caracteres.
            </p>
          )}
        </div>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button className="botao" type="submit" disabled={enviando} aria-busy={enviando}>
          {enviando ? (criando ? 'Salvando…' : 'Entrando…') : criando ? 'Criar conta' : 'Entrar'}
        </button>
      </form>

      <p className="alternar">
        {criando ? 'Já tem conta?' : 'Ainda não tem conta?'}{' '}
        <button className="link" type="button" onClick={() => trocarModo(criando ? 'entrar' : 'criar')} disabled={enviando}>
          {criando ? 'Entrar' : 'Criar conta'}
        </button>
      </p>
    </>
  );
}
