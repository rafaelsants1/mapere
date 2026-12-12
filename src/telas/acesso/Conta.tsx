// Telas 12 (Criar conta) e 13 (Entrar), com o seletor no topo. Também 33 (Recuperar senha),
// a tela nova "Criar senha nova" e "Reativar sua conta?".
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { ArrowRight, ChevronLeft, Info } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { AVISO_CONFIRMACAO, AVISO_JA_TEM_CONTA, mensagemDeErro } from '../../lib/erros';
import { destinoSeguro } from '../../lib/rotas';
import { Botao, BotaoRedondo } from '../../ui/controles';
import { CampoTexto, Ondulado, Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { IconeGoogle } from '../../ui/Icone';
import { marcarExplorando } from '../../dados/contextoSessao';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MINIMA = 8;

// Depois de criar a conta: escolher o carro e, no fim, as permissões.
export const DEPOIS_DO_CADASTRO = '/veiculo/modelo?depois=/permissoes/localizacao';

function Seletor({ modo, busca }: { modo: 'criar' | 'entrar'; busca: string }) {
  const sufixo = busca ? `?${busca}` : '';
  return (
    <nav className="seletor" aria-label="Acesso à conta">
      <Link href="/criar-conta" replace className="seletor-opcao" aria-current={modo === 'criar' ? 'page' : undefined}>
        Criar conta
      </Link>
      <Link href={`/entrar${sufixo}`} replace className="seletor-opcao" aria-current={modo === 'entrar' ? 'page' : undefined}>
        Entrar
      </Link>
    </nav>
  );
}

function Divisor() {
  return (
    <p className="divisor t-apoio c-secundario" aria-hidden="true">
      <span>ou</span>
    </p>
  );
}

export function Conta({ modo }: { modo: 'criar' | 'entrar' }) {
  const [, navegar] = useLocation();
  const busca = useSearch();
  // Quem chegou aqui por uma tela que pede conta (check-in, relato) volta para ela ao entrar.
  const depois = destinoSeguro(new URLSearchParams(busca).get('depois'), '/');
  const toast = useToast();
  const criando = modo === 'criar';
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<{ campo: 'nome' | 'email' | 'senha' | 'geral'; texto: string } | null>(null);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim().toLowerCase();

    if (criando && !nomeLimpo) return setErro({ campo: 'nome', texto: 'Escreva como quer ser chamado.' });
    if (!EMAIL_VALIDO.test(emailLimpo)) return setErro({ campo: 'email', texto: 'Confira o e-mail: falta o @ ou o domínio.' });
    if (criando && senha.length < SENHA_MINIMA)
      return setErro({ campo: 'senha', texto: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` });
    if (!criando && !senha) return setErro({ campo: 'senha', texto: 'Digite a senha.' });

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
        if (data.session) return navegar(DEPOIS_DO_CADASTRO);
        // Sem sessão: com a confirmação ligada, um e-mail repetido volta sem identidades.
        setErro({ campo: 'geral', texto: data.user?.identities?.length === 0 ? AVISO_JA_TEM_CONTA : AVISO_CONFIRMACAO });
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: emailLimpo, password: senha });
        if (error) throw error;
        const { data: usuario } = await supabase.from('usuario').select('desativada_em').eq('id', data.user.id).maybeSingle();
        navegar(usuario?.desativada_em ? '/reativar-conta' : depois, { replace: true });
      }
    } catch (e) {
      console.error(criando ? '[Mapere] signUp' : '[Mapere] signInWithPassword', e);
      setErro({ campo: 'geral', texto: mensagemDeErro(e, criando ? 'cadastro' : 'entrar') });
    } finally {
      setEnviando(false);
    }
  }

  function google() {
    toast({ tipo: 'erro', titulo: 'Google ainda não está ligado', texto: 'Por enquanto, use e-mail e senha.' });
  }

  const erroDe = (c: 'nome' | 'email' | 'senha') => (erro?.campo === c ? erro.texto : null);

  return (
    <div className="tela tela--acesso">
      <form className={`conta conta--${modo}`} onSubmit={enviar} noValidate>
        <div className="tela-corpo conta-corpo">
          <div className="conta-topo">
            <BotaoRedondo icone={ChevronLeft} rotulo="Voltar" onClick={() => navegar('/boas-vindas')} />
            <Seletor modo={modo} busca={busca} />
          </div>

          <header className="conta-apresentacao">
            <h1 className="t-titulo">{criando ? 'Crie sua conta' : 'Bom te ver de novo'}</h1>
            <p className="t-corpo c-secundario">
              {criando
                ? 'Salve seu carro, favorite postos e ajude outros motoristas a carregar sem fila.'
                : 'Entre para fazer check-in, favoritar postos e receber alertas.'}
            </p>
            <Ondulado />
          </header>

          <div className="conta-campos">
            {criando && (
              <CampoTexto
                rotulo="Nome"
                name="nome"
                autoComplete="name"
                maxLength={80}
                placeholder="Como quer ser chamado"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                erro={erroDe('nome')}
              />
            )}
            <CampoTexto
              rotulo="E-mail"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="seuemail@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              erro={erroDe('email')}
            />
            <CampoTexto
              rotulo="Senha"
              name="senha"
              senha
              autoComplete={criando ? 'new-password' : 'current-password'}
              placeholder={criando ? `Mínimo de ${SENHA_MINIMA} caracteres` : 'Sua senha'}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              erro={erroDe('senha')}
            />
            {!criando && (
              <Link href="/recuperar-senha" className="link-brasa conta-esqueci">
                Esqueci minha senha
              </Link>
            )}
            {erro?.campo === 'geral' && (
              <p className="aviso-erro t-apoio" role="alert">
                {erro.texto}
              </p>
            )}
          </div>
        </div>

        <footer className={`rodape-fixo${criando ? ' conta-rodape--criar' : ''}`}>
          {criando ? (
            <Botao
              type="submit"
              className="botao--quadrado"
              icone={ArrowRight}
              iconeDepois
              carregando={enviando}
              disabled={enviando}
            >
              {enviando ? 'Criando a conta…' : 'Continuar para meu veículo'}
            </Botao>
          ) : (
            <Botao type="submit" carregando={enviando} disabled={enviando}>
              {enviando ? 'Entrando…' : 'Entrar'}
            </Botao>
          )}
          <Divisor />
          <Botao
            tipo="secundario"
            className={criando ? 'botao--quadrado botao--google' : 'botao--contorno-forte'}
            icone={criando ? <IconeGoogle /> : undefined}
            onClick={google}
          >
            {criando ? 'Continuar com Google' : 'Entrar com Google'}
          </Botao>
          {criando ? (
            <p className="conta-termos">Ao continuar, você concorda com os Termos de Uso e Política de Privacidade.</p>
          ) : (
            <button
              type="button"
              className="link-texto t-corpo-forte conta-explorar"
              onClick={() => {
                marcarExplorando();
                navegar('/');
              }}
            >
              Explorar o mapa sem cadastro
            </button>
          )}
        </footer>
      </form>
    </div>
  );
}

// 33 · Recuperar senha. Ao enviar, volta para Entrar com o aviso "Link enviado" (33B).
export function RecuperarSenha() {
  const [, navegar] = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const emailLimpo = email.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(emailLimpo)) return setErro('Confira o e-mail: falta o @ ou o domínio.');
    setErro(null);
    setEnviando(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailLimpo, {
        redirectTo: `${location.origin}/nova-senha`,
      });
      if (error) throw error;
      navegar('/entrar', { replace: true });
      toast({ titulo: 'Link enviado', texto: 'Confira seu e-mail para criar a senha nova.' });
    } catch (e) {
      console.error('[Mapere] resetPasswordForEmail', e);
      setErro(mensagemDeErro(e, 'recuperar'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tela">
      <form className="conta" onSubmit={enviar} noValidate>
        <div className="tela-corpo recuperar-corpo">
          <Topo titulo="Recuperar senha" voltarPara="/entrar" />
          <header className="bloco-titulo">
            <h1 className="t-titulo">Esqueceu a senha?</h1>
            <p className="t-corpo c-secundario">Informe o e-mail da conta. Enviamos um link para você criar uma senha nova.</p>
          </header>
          <CampoTexto
            rotulo="E-mail"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="seuemail@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            erro={erro}
          />
          <p className="nota t-apoio c-secundario">
            <Info size={18} aria-hidden="true" />
            Não chegou? Confira a caixa de spam ou peça de novo.
          </p>
        </div>
        <footer className="rodape-fixo">
          <Botao type="submit" carregando={enviando} disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar link'}
          </Botao>
          <Botao tipo="secundario" className="botao--contorno-forte" onClick={() => navegar('/entrar')}>
            Voltar para Entrar
          </Botao>
        </footer>
      </form>
    </div>
  );
}

// Tela nova (fora do Figma, no padrão da 33): o link do e-mail abre aqui já com a sessão de recuperação.
// Também é a "Trocar senha" do Editar perfil (31): voltarPara e depois levam de volta para lá.
export function NovaSenha({ temSessao, voltarPara = '/entrar', depois = '/' }: { temSessao: boolean; voltarPara?: string; depois?: string }) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    if (senha.length < SENHA_MINIMA) return setErro(`A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`);
    setErro(null);
    setEnviando(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) throw error;
      navegar(depois, { replace: true });
      toast({ titulo: 'Senha nova salva', texto: 'Na próxima vez, entre com ela.' });
    } catch (e) {
      console.error('[Mapere] updateUser(password)', e);
      setErro(mensagemDeErro(e, 'senha'));
    } finally {
      setEnviando(false);
    }
  }

  if (!temSessao) {
    return (
      <div className="tela">
        <div className="tela-corpo recuperar-corpo">
          <Topo titulo="Criar senha nova" voltarPara="/entrar" />
          <header className="bloco-titulo">
            <h1 className="t-titulo">O link venceu</h1>
            <p className="t-corpo c-secundario">Peça um link novo em Entrar › Esqueci minha senha. Cada link vale uma vez.</p>
          </header>
        </div>
        <footer className="rodape-fixo">
          <Botao onClick={() => navegar('/recuperar-senha', { replace: true })}>Pedir link novo</Botao>
        </footer>
      </div>
    );
  }

  return (
    <div className="tela">
      <form className="conta" onSubmit={enviar} noValidate>
        <div className="tela-corpo recuperar-corpo">
          <Topo titulo="Criar senha nova" voltarPara={voltarPara} />
          <header className="bloco-titulo">
            <h1 className="t-titulo">Crie uma senha nova</h1>
            <p className="t-corpo c-secundario">Ela substitui a antiga em todos os aparelhos.</p>
          </header>
          <CampoTexto
            rotulo="Senha nova"
            senha
            autoComplete="new-password"
            placeholder={`Mínimo de ${SENHA_MINIMA} caracteres`}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            erro={erro}
          />
        </div>
        <footer className="rodape-fixo">
          <Botao type="submit" carregando={enviando} disabled={enviando}>
            {enviando ? 'Salvando…' : 'Salvar senha nova'}
          </Botao>
        </footer>
      </form>
    </div>
  );
}

// Conta desativada (pausa): ao entrar, a pessoa escolhe reativar ou sair.
export function ReativarConta({ usuarioId }: { usuarioId: string }) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function reativar() {
    setEnviando(true);
    setErro(null);
    try {
      const { error } = await supabase.from('usuario').update({ desativada_em: null }).eq('id', usuarioId);
      if (error) throw error;
      navegar('/', { replace: true });
      toast({ titulo: 'Conta reativada', texto: 'Seus favoritos e alertas voltaram.' });
    } catch (e) {
      console.error('[Mapere] reativar conta', e);
      setErro(mensagemDeErro(e, 'reativar'));
    } finally {
      setEnviando(false);
    }
  }

  async function sair() {
    await supabase.auth.signOut();
    navegar('/boas-vindas', { replace: true });
  }

  return (
    <div className="tela tela--acesso">
      <main className="tela-corpo reativar-corpo">
        <header className="bloco-titulo">
          <h1 className="t-titulo">Reativar sua conta?</h1>
          <p className="t-corpo c-secundario">
            Você desativou a conta. Enquanto ela estiver pausada, você não recebe alertas e seu nome não aparece nos check-ins.
            Reative para voltar a usar tudo.
          </p>
        </header>
        {erro && (
          <p className="aviso-erro t-apoio" role="alert">
            {erro}
          </p>
        )}
      </main>
      <footer className="rodape-fixo">
        <Botao onClick={reativar} carregando={enviando} disabled={enviando}>
          {enviando ? 'Reativando…' : 'Reativar conta'}
        </Botao>
        <Botao tipo="secundario" className="botao--contorno-forte" onClick={sair} disabled={enviando}>
          Agora não · Sair
        </Botao>
      </footer>
    </div>
  );
}
