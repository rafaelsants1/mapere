// Tela 31 · Editar perfil: nome (usuario.nome), e-mail (Auth, com confirmação no endereço novo) e o
// atalho para trocar a senha (/perfil/senha, a mesma tela da senha nova). Ao salvar, volta para a 09 com o 09B.
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { Check, ChevronRight, Shield } from 'lucide-react';
import { Botao } from '../../ui/controles';
import { CampoTexto, Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { usePerfil, useSalvarPerfil } from '../../dados/perfil';
import { mensagemDeErro } from '../../lib/erros';
import './perfil.css';

const mesAno = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function inicial(nome: string) {
  return (nome.trim()[0] ?? '?').toLocaleUpperCase('pt-BR');
}

export function EditarPerfil({ usuarioId }: { usuarioId: string }) {
  const perfil = usePerfil(usuarioId);
  if (!perfil.data) {
    return (
      <div className="tela">
        <main className="tela-corpo perfil-sub" aria-busy={perfil.isPending}>
          <Topo titulo="Editar perfil" voltarPara="/perfil" />
          {perfil.isError && <p className="t-corpo">Não deu para carregar o perfil. Confira a internet e tente de novo.</p>}
        </main>
      </div>
    );
  }
  return (
    <Formulario
      usuarioId={usuarioId}
      nomeAtual={perfil.data.nome}
      emailAtual={perfil.data.email}
      criadoEm={perfil.data.criadoEm}
    />
  );
}

function Formulario({
  usuarioId,
  nomeAtual,
  emailAtual,
  criadoEm,
}: {
  usuarioId: string;
  nomeAtual: string;
  emailAtual: string;
  criadoEm: string;
}) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const salvar = useSalvarPerfil(usuarioId);
  const [nome, setNome] = useState(nomeAtual);
  const [email, setEmail] = useState(emailAtual);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [erroEmail, setErroEmail] = useState<string | null>(null);

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvar.isPending) return;
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim().toLowerCase();
    setErroNome(nomeLimpo ? null : 'Escreva como quer ser chamado.');
    setErroEmail(EMAIL_VALIDO.test(emailLimpo) ? null : 'Confira o e-mail.');
    if (!nomeLimpo || !EMAIL_VALIDO.test(emailLimpo)) return;

    salvar.mutate(
      { nome: nomeLimpo, email: emailLimpo, emailAtual: emailAtual.toLowerCase() },
      {
        onSuccess: ({ emailPendente }) => {
          navegar('/perfil', { replace: true });
          toast(
            emailPendente
              ? { titulo: 'Confirme o e-mail novo', texto: `Mandamos um link para ${emailLimpo}. Até lá, vale o atual.` }
              : { titulo: 'Perfil atualizado', texto: 'Suas alterações foram salvas.' },
          );
        },
        onError: (e) => {
          const codigo = (e as { code?: string }).code;
          if (codigo === 'email_exists' || codigo === 'user_already_exists')
            return setErroEmail('Esse e-mail já é de outra conta.');
          if (codigo === 'email_address_invalid') return setErroEmail('Confira o e-mail.');
          toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: mensagemDeErro(e, 'perfil') });
        },
      },
    );
  }

  return (
    <div className="tela">
      <form className="conta" onSubmit={enviar} noValidate>
        <div className="tela-corpo perfil-sub">
          <Topo titulo="Editar perfil" voltarPara="/perfil" />
          <div className="perfil-pessoa">
            <span className="perfil-avatar t-titulo-medio" aria-hidden="true">
              {inicial(nome || nomeAtual)}
            </span>
            <span className="perfil-pessoa-texto">
              <span className="t-subtitulo">{nome.trim() || nomeAtual}</span>
              <span className="t-apoio c-secundario">Membro desde {mesAno.format(new Date(criadoEm))}</span>
            </span>
          </div>
          <CampoTexto
            rotulo="Nome"
            autoComplete="name"
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            erro={erroNome}
          />
          <CampoTexto
            rotulo="E-mail"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            erro={erroEmail}
          />
          <Link href="/perfil/senha" className="cartao menu-linha perfil-senha">
            <Shield size={22} strokeWidth={2} aria-hidden="true" />
            <span className="menu-texto t-corpo-forte">Trocar senha</span>
            <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
          </Link>
          <p className="t-apoio c-secundario">Mudanças no e-mail pedem confirmação pelo novo endereço.</p>
        </div>
        <footer className="rodape-fixo">
          <Botao type="submit" icone={Check} carregando={salvar.isPending}>
            Salvar alterações
          </Botao>
        </footer>
      </form>
    </div>
  );
}
